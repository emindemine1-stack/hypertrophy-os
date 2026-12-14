import type {
  ExtendedMicroKey,
  FoodItem,
  NutrientProfile,
  OfflineContributionJob,
  ReviewFoodDraft,
  ServingUnit,
} from '../types/nutrition'

// ============================================================================
// Hybrid Nutrient Database & Multi-Modal Parsing Services
// 1. Open Food Facts API v3 (DACH/EU Barcodes + Rate Limiter + Offline Queue)
// 2. USDA FoodData Central API (Foundation Foods & SR Legacy, CC0)
// 3. 3-Stage Label-OCR Parser (Preprocessing -> Regex/NLP -> Plausibility Check)
// 4. Free-Text / Voice NLP Parser with ETag/Hash Caching
// 5. Hybrid AI Photo Analyzer with Editable Confidence & Sauce Alternatives
// ============================================================================

// Token-Bucket Rate Limiter (OFF limits: 15 req/min Product Read, 10 req/min Search)
const rateBuckets = {
  offRead: [] as number[],
  offSearch: [] as number[],
  usda: [] as number[],
}

function canConsumeRateLimit(bucket: keyof typeof rateBuckets, maxPerWindow: number, windowMs: number): boolean {
  const now = Date.now()
  rateBuckets[bucket] = rateBuckets[bucket].filter((ts) => now - ts < windowMs)
  if (rateBuckets[bucket].length >= maxPerWindow) return false
  rateBuckets[bucket].push(now)
  return true
}

/**
 * 1. Open Food Facts v3 Barcode Lookup (Cache-First -> Rate-Limited OFF v3)
 */
export async function lookupBarcodeOpenFoodFacts(
  barcodeRaw: string,
  localCache: FoodItem[]
): Promise<{
  status: 'cache_hit' | 'api_hit' | 'not_found' | 'rate_limited'
  item?: FoodItem
  message: string
}> {
  const barcode = barcodeRaw.replace(/\D/g, '').trim()
  if (!barcode) return { status: 'not_found', message: 'Kein gültiger EAN/UPC-Code.' }

  // 1) Local Cache-First Lookup (re-fetch once if a cached OFF item predated unit/caffeine detection)
  const cached = localCache.find((f) => f.barcode === barcode)
  const cachedNeedsRefresh =
    cached &&
    cached.id.startsWith('off_') &&
    (!cached.serving_unit ||
      ((cached.nutrients_per_100g.caffeine_mg ?? 0) === 0 &&
        /monster|red\s*bull|redbull|rockstar|effect|gönrgy|goenrgy|energy|cola|mate|coffee|kaffee|espresso/i.test(
          `${cached.name} ${cached.brand ?? ''}`
        )))
  if (cached && !cachedNeedsRefresh) {
    return {
      status: 'cache_hit',
      item: cached,
      message: `Lokaler Cache-Treffer (${cached.nutrients_per_100g.source_label})`,
    }
  }

  // 2) Respect Open Food Facts 15 req/min/IP limit
  if (!canConsumeRateLimit('offRead', 15, 60_000)) {
    return {
      status: 'rate_limited',
      message: 'Rate Limit (15 Req/Min) aktiv — bitte kurz warten oder Label-OCR nutzen.',
    }
  }

  // 3) Live Open Food Facts API Lookup (CORS-safe for iOS Safari: no forbidden User-Agent header)
  const fetchOffJson = async (url: string) => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 7000)
    try {
      const res = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      })
      if (!res.ok) return null
      return (await res.json()) as {
        status?: number | string
        product?: {
          product_name_de?: string
          product_name?: string
          brands?: string
          serving_size?: string
          serving_quantity?: number | string
          quantity?: string
          ingredients_text_de?: string
          ingredients_text?: string
          categories_tags?: string[]
          nutriments?: Record<string, number | string>
        }
      }
    } finally {
      window.clearTimeout(timer)
    }
  }

  try {
    const fields =
      'product_name,product_name_de,brands,nutriments,serving_size,serving_quantity,quantity,ingredients_text,ingredients_text_de,categories_tags'
    const json =
      (await fetchOffJson(
        `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=${fields}`
      )) ??
      (await fetchOffJson(
        `https://world.openfoodfacts.org/api/v3/product/${encodeURIComponent(barcode)}.json`
      ))

    const p = json?.product
    if (!p || !p.nutriments) {
      return {
        status: 'not_found',
        message: 'Produkt nicht in Open Food Facts gefunden — Label-OCR-Fallback bereit.',
      }
    }
    const n = p.nutriments
    const num = (key: string) => {
      const val = Number(n[key])
      return Number.isFinite(val) ? val : 0
    }

    const searchBlob = `${p.product_name_de ?? ''} ${p.product_name ?? ''} ${p.brands ?? ''} ${(p.categories_tags ?? []).join(' ')}`.toLowerCase()
    const servingStr = `${p.serving_size ?? ''}`.trim()
    const quantityStr = `${p.quantity ?? ''}`.trim()
    const unitBlob = `${servingStr} ${quantityStr} ${p.product_name_de ?? ''} ${p.product_name ?? ''}`.toLowerCase()
    const ingredientsBlob = `${p.ingredients_text_de ?? ''} ${p.ingredients_text ?? ''}`

    // --- Smart Product Type & Serving Unit Detection (g | ml | capsule | tablet | scoop | piece) ---
    const isSupplementCategory =
      /en:dietary-supplements|en:vitamins|en:minerals|nahrungsergänzung|supplement|vitamin\s*[a-z0-9]|magnesium|zink|zinc|omega[\s-]?3|kreatin|creatine|ashwagandha|melatonin|probiot|elektrolyt|electrolyte|kollagen|collagen|eaa|bcaa|pre[\s-]?workout/.test(
        searchBlob
      )
    const isCapsule =
      /kapsel|kapseln|capsule|capsules|softgel|softgels|gelkapsel|vcaps|veg\s*caps/.test(unitBlob)
    const isTablet =
      /tablette|tabletten|tablet|tablets|pille|pillen|pill|pills|pressling|dragee|brausetablette|lutschtablette|gummy|gummies/.test(
        unitBlob
      )
    const isScoop =
      isSupplementCategory &&
      /scoop|messlöffel|pulver|powder|whey|protein|kreatin|creatine|pre[\s-]?workout|booster|eaa|bcaa|kollagen|collagen/.test(
        `${unitBlob} ${searchBlob}`
      )
    const isLiquid =
      !isCapsule &&
      !isTablet &&
      (/\b\d+(?:[.,]\d+)?\s*(ml|cl|l)\b/i.test(`${servingStr} ${quantityStr}`) ||
        /en:beverages|en:energy-drinks|en:colas|en:milks|en:waters|en:juices|en:coffee-drinks|drink|getränk|saft|milch|öl|oil|cola|mate|wasser|water/.test(
          searchBlob
        ))
    const isBarOrPiece =
      !isCapsule &&
      !isTablet &&
      !isScoop &&
      !isLiquid &&
      /riegel|bar|cookie|keks|scheibe|slice|waffel|muffin|donut|brötchen|stück|piece/.test(unitBlob)

    let servingUnit: ServingUnit = 'g'
    let isSupplement = isSupplementCategory
    if (isCapsule) {
      servingUnit = 'capsule'
      isSupplement = true
    } else if (isTablet) {
      servingUnit = 'tablet'
      isSupplement = true
    } else if (isScoop) {
      servingUnit = 'scoop'
      isSupplement = true
    } else if (isLiquid) {
      servingUnit = 'ml'
    } else if (isBarOrPiece) {
      servingUnit = 'piece'
    }

    // Parse serving weight/volume (grams per 1 serving unit) & default count
    const rawServingQty = Number(p.serving_quantity)
    const parsedServingCountMatch = servingStr.match(/^(\d+(?:[.,]\d+)?)\s*(kapsel|kapseln|capsule|tablette|tablet|pille|pill|softgel|scoop|messlöffel|riegel|bar|stück|piece|scheibe|slice)/i)
    const parsedServingCount = parsedServingCountMatch
      ? Math.max(1, Math.round(Number(parsedServingCountMatch[1].replace(',', '.'))))
      : 1

    let servingGrams = 1
    let defaultServings = 100
    let defaultGrams = 100
    let servingHint: string | undefined

    if (servingUnit === 'capsule' || servingUnit === 'tablet') {
      // Total weight of the stated serving (e.g. "2 Kapseln (1.6 g)" -> 0.8 g per capsule)
      const weightInStr = servingStr.match(/(\d+(?:[.,]\d+)?)\s*(mg|g)\b/i)
      let totalServingG =
        Number.isFinite(rawServingQty) && rawServingQty > 0 && rawServingQty <= 20
          ? rawServingQty
          : 0
      if (totalServingG === 0 && weightInStr) {
        const w = Number(weightInStr[1].replace(',', '.'))
        totalServingG = weightInStr[2].toLowerCase() === 'mg' ? w / 1000 : w
      }
      servingGrams =
        totalServingG > 0
          ? Math.max(0.1, Number((totalServingG / parsedServingCount).toFixed(2)))
          : 1
      defaultServings = parsedServingCount
      defaultGrams = Number((defaultServings * servingGrams).toFixed(2))
      servingHint =
        servingStr ||
        (servingUnit === 'capsule'
          ? `${defaultServings} Kapsel${defaultServings > 1 ? 'n' : ''} (${servingGrams} g/Kapsel)`
          : `${defaultServings} Tablette${defaultServings > 1 ? 'n' : ''} (${servingGrams} g/Tabl.)`)
    } else if (servingUnit === 'scoop') {
      const scoopG =
        Number.isFinite(rawServingQty) && rawServingQty >= 2 && rawServingQty <= 150
          ? Math.round(rawServingQty)
          : /kreatin|creatine/.test(searchBlob)
            ? 5
            : /pre[\s-]?workout|booster/.test(searchBlob)
              ? 15
              : 30
      servingGrams = scoopG
      defaultServings = 1
      defaultGrams = scoopG
      servingHint = servingStr || `1 Scoop = ${scoopG} g`
    } else if (servingUnit === 'piece') {
      const pieceG =
        Number.isFinite(rawServingQty) && rawServingQty >= 10 && rawServingQty <= 300
          ? Math.round(rawServingQty)
          : (() => {
              const qm = quantityStr.match(/(\d+(?:[.,]\d+)?)\s*g\b/i)
              if (qm) {
                const v = Math.round(Number(qm[1].replace(',', '.')))
                if (v >= 15 && v <= 150) return v
              }
              return 50
            })()
      servingGrams = pieceG
      defaultServings = 1
      defaultGrams = pieceG
      servingHint = servingStr || `1 Stück = ${pieceG} g`
    } else if (servingUnit === 'ml') {
      servingGrams = 1
      let ml =
        Number.isFinite(rawServingQty) && rawServingQty >= 10 && rawServingQty <= 1500
          ? Math.round(rawServingQty)
          : 0
      if (ml === 0 && quantityStr) {
        const qMatch = quantityStr.match(/(\d+(?:[.,]\d+)?)\s*(ml|cl|l)\b/i)
        if (qMatch) {
          const val = Number(qMatch[1].replace(',', '.'))
          const u = qMatch[2].toLowerCase()
          const asMl = u === 'l' ? Math.round(val * 1000) : u === 'cl' ? Math.round(val * 10) : Math.round(val)
          if (Number.isFinite(asMl) && asMl >= 20 && asMl <= 1000) {
            ml = asMl
          }
        }
      }
      defaultServings = ml > 0 ? ml : 250
      defaultGrams = defaultServings
      servingHint = servingStr || (quantityStr ? `${quantityStr}` : undefined)
    } else {
      // Standard grams
      servingGrams = 1
      let g =
        Number.isFinite(rawServingQty) && rawServingQty >= 5 && rawServingQty <= 1000
          ? Math.round(rawServingQty)
          : 100
      if (g === 100 && quantityStr) {
        const qMatch = quantityStr.match(/(\d+(?:[.,]\d+)?)\s*g\b/i)
        if (qMatch) {
          const qVal = Math.round(Number(qMatch[1].replace(',', '.')))
          if (Number.isFinite(qVal) && qVal >= 30 && qVal <= 500) {
            g = qVal
          }
        }
      }
      defaultServings = g
      defaultGrams = g
      servingHint = servingStr || undefined
    }

    // Helper: read per-100g value, falling back to per-serving normalized to 100g (crucial for supplements!)
    const totalServingGramsForNorm = Math.max(0.1, parsedServingCount * servingGrams)
    const num100 = (baseKey: string): number => {
      const v100 = num(`${baseKey}_100g`)
      if (v100 > 0) return v100
      const vServ = num(`${baseKey}_serving`)
      if (vServ > 0) return (vServ / totalServingGramsForNorm) * 100
      return 0
    }

    const kcal = Math.round(
      num100('energy-kcal') || (num100('energy-kj') ? num100('energy-kj') / 4.184 : 0)
    )
    const sodiumMg = Math.round((num100('sodium') || num100('salt') * 0.4) * 1000)

    // 3-tier caffeine detection per 100g/100ml:
    // (1) Explicit OFF nutriments (handles both g and mg unit quirks)
    let caffeineMg100 = 0
    const rawCaf100 = num100('caffeine')
    const rawCafVal = num('caffeine_value')
    const rawCafUnit = String(n['caffeine_unit'] ?? '').toLowerCase()
    if (rawCaf100 > 0) {
      caffeineMg100 =
        rawCafUnit === 'mg' && rawCaf100 >= 1
          ? Math.round(rawCaf100)
          : rawCaf100 < 1
            ? Math.round(rawCaf100 * 1000)
            : Math.round(rawCaf100)
    } else if (rawCafVal > 0) {
      caffeineMg100 = rawCafUnit === 'g' || rawCafVal < 1 ? Math.round(rawCafVal * 1000) : Math.round(rawCafVal)
    }

    const isDecaf = /koffeinfrei|entkoffeiniert|decaf|caffeine[\s-]?free|ohne koffein/i.test(
      `${searchBlob} ${ingredientsBlob}`
    )

    // (2) EU mandatory label text inside ingredients (e.g. "32 mg / 100 ml")
    if (caffeineMg100 === 0 && !isDecaf && ingredientsBlob) {
      const m = ingredientsBlob.match(/(\d+(?:[.,]\d+)?)\s*mg\s*(?:\/|pro|per)\s*100\s*(?:ml|g)/i)
      if (m) {
        const parsed = Math.round(Number(m[1].replace(',', '.')))
        if (Number.isFinite(parsed) && parsed > 0 && parsed <= 500) {
          caffeineMg100 = parsed
        }
      }
    }

    const isEnergyDrink =
      /en:energy-drinks|monster|red\s*bull|redbull|rockstar|effect|gönrgy|goenrgy|reign|celsius|28\s*black|relentless|energy\s*drink|energydrink/.test(
        searchBlob
      )

    // (3) Smart category/brand fallback for EU energy drinks, mate, cola & iced coffee
    if (caffeineMg100 === 0 && !isDecaf) {
      if (isEnergyDrink) {
        caffeineMg100 = 32
      } else if (/fritz[\s-]?kola|afri[\s-]?cola/.test(searchBlob)) {
        caffeineMg100 = 25
      } else if (/club[\s-]?mate|mio\s*mio|mate/.test(searchBlob)) {
        caffeineMg100 = 20
      } else if (/en:colas|coca[\s-]?cola|pepsi|spezi|mezzo\s*mix|cola/.test(searchBlob)) {
        caffeineMg100 = 10
      } else if (/en:coffee-drinks|eiskaffee|iced\s*coffee|cold\s*brew|caff[eè]\s*latte|espresso/.test(searchBlob)) {
        caffeineMg100 = 35
      }
    }

    // Extract extended micronutrients (OFF stores values in grams; falls back to *_serving for supplements)
    const extMicros: Partial<Record<ExtendedMicroKey, number>> = {}
    const putMg = (key: ExtendedMicroKey, offBaseKey: string, dec = 2) => {
      const v = num100(offBaseKey) * 1000
      if (v > 0) extMicros[key] = Number(v.toFixed(dec))
    }
    const putUg = (key: ExtendedMicroKey, offBaseKey: string, dec = 1) => {
      const v = num100(offBaseKey) * 1_000_000
      if (v > 0) extMicros[key] = Number(v.toFixed(dec))
    }
    putMg('vitamin_b1_mg', 'vitamin-b1', 2)
    putMg('vitamin_b2_mg', 'vitamin-b2', 2)
    putMg('vitamin_b3_mg', 'vitamin-pp', 1)
    putMg('vitamin_b5_mg', 'pantothenic-acid', 1)
    putMg('vitamin_b6_mg', 'vitamin-b6', 2)
    putUg('vitamin_h_ug', 'biotin', 1)
    putUg('vitamin_b9_ug', 'vitamin-b9', 0)
    putMg('vitamin_e_mg', 'vitamin-e', 1)
    putUg('vitamin_k_ug', 'vitamin-k', 1)
    putMg('calcium_mg', 'calcium', 0)
    putMg('chloride_mg', 'chloride', 0)
    putUg('iodine_ug', 'iodine', 0)
    putMg('manganese_mg', 'manganese', 2)
    putMg('phosphorus_mg', 'phosphorus', 0)
    putUg('selenium_ug', 'selenium', 1)
    putMg('taurine_mg', 'taurine', 0)
    if (!extMicros.taurine_mg && isEnergyDrink && /taurin/i.test(ingredientsBlob)) {
      extMicros.taurine_mg = 400
    }

    // Fatty acids (OFF stores fat fractions in grams per 100g)
    const putG = (key: ExtendedMicroKey, offBaseKey: string, dec = 2) => {
      const v = num100(offBaseKey)
      if (v > 0) extMicros[key] = Number(v.toFixed(dec))
    }
    putG('mufa_g', 'monounsaturated-fat', 1)
    putG('pufa_g', 'polyunsaturated-fat', 1)
    const alaG = num100('alpha-linolenic-acid') || num100('omega-3-fat')
    if (alaG > 0) extMicros.omega3_ala_g = Number(alaG.toFixed(2))
    const epaDhaMg =
      (num100('eicosapentaenoic-acid') + num100('docosahexaenoic-acid')) * 1000
    if (epaDhaMg > 0) extMicros.omega3_epa_dha_mg = Math.round(epaDhaMg)
    const o6G = num100('linoleic-acid') || num100('omega-6-fat')
    if (o6G > 0) extMicros.omega6_g = Number(o6G.toFixed(1))

    const item: FoodItem = {
      id: `off_${barcode}`,
      name: p.product_name_de || p.product_name || `Produkt ${barcode}`,
      brand: p.brands || undefined,
      barcode,
      default_grams: defaultGrams,
      serving_hint: servingHint,
      serving_unit: servingUnit,
      serving_grams: servingGrams,
      default_servings: defaultServings,
      ...(isSupplement ? { is_supplement: true } : {}),
      cached_at: Date.now(),
      nutrients_per_100g: {
        kcal,
        protein_g: Number(num100('proteins').toFixed(1)),
        carbs_g: Number(num100('carbohydrates').toFixed(1)),
        fat_g: Number(num100('fat').toFixed(1)),
        fiber_g: Number(num100('fiber').toFixed(1)),
        sodium_mg: sodiumMg,
        potassium_mg: Math.round(num100('potassium') * 1000),
        magnesium_mg: Math.round(num100('magnesium') * 1000),
        iron_mg: Number((num100('iron') * 1000).toFixed(1)),
        zinc_mg: Number((num100('zinc') * 1000).toFixed(1)),
        vitamin_d_ug: Number((num100('vitamin-d') * 1_000_000).toFixed(1)),
        vitamin_b12_ug: Number((num100('vitamin-b12') * 1_000_000).toFixed(2)),
        vitamin_c_mg: Number((num100('vitamin-c') * 1000).toFixed(1)),
        caffeine_mg: caffeineMg100,
        ...(Object.keys(extMicros).length > 0 ? { extended_micros: extMicros } : {}),
        data_source: 'branded',
        source_label: 'Open Food Facts',
      },
    }
    return { status: 'api_hit', item, message: 'Live von Open Food Facts geladen & gecacht.' }
  } catch {
    return {
      status: 'not_found',
      message: 'Offline / nicht in OFF gefunden — Label-OCR-Fallback geöffnet.',
    }
  }
}

/**
 * Offline Write Queue helper for contributing missing products to Open Food Facts
 * with Exponential Backoff (30s -> 60s -> 120s -> ...)
 */
export function createOffContributionJob(
  barcode: string,
  productName: string,
  nutrientsPer100g: NutrientProfile
): OfflineContributionJob {
  const now = Date.now()
  return {
    id: `off_job_${now.toString(36)}`,
    barcode,
    product_name: productName,
    nutrients_per_100g: nutrientsPer100g,
    created_at: now,
    retry_count: 0,
    next_retry_at: now + 30_000,
    status: 'queued',
  }
}

export function computeNextBackoffMs(retryCount: number): number {
  return Math.min(3600_000, 30_000 * Math.pow(2, retryCount))
}

/**
 * 2. USDA FoodData Central Search (prioritizing Foundation Foods & SR Legacy, CC0)
 */
export async function searchUsdaFoundationFoods(
  query: string,
  localCache: FoodItem[],
  apiKey?: string
): Promise<{ items: FoodItem[]; source: 'local_cache' | 'usda_live' }> {
  const q = query.trim().toLowerCase()
  const localMatches = localCache.filter(
    (f) =>
      f.name.toLowerCase().includes(q) ||
      (f.brand && f.brand.toLowerCase().includes(q))
  )

  if (!apiKey || localMatches.length >= 3 || !canConsumeRateLimit('usda', 1000, 3600_000)) {
    return { items: localMatches, source: 'local_cache' }
  }

  try {
    const res = await fetch(
      `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query,
          dataType: ['Foundation', 'SR Legacy'],
          pageSize: 6,
        }),
      }
    )
    if (!res.ok) return { items: localMatches, source: 'local_cache' }
    const data = (await res.json()) as {
      foods?: {
        fdcId: number
        description: string
        dataType: string
        foodNutrients?: { nutrientNumber?: string; value?: number }[]
      }[]
    }
    const getNut = (arr: { nutrientNumber?: string; value?: number }[] | undefined, num: string) =>
      arr?.find((x) => x.nutrientNumber === num)?.value ?? 0

    const mapped: FoodItem[] = (data.foods ?? []).map((f) => {
      const fn = f.foodNutrients
      const ext: Partial<Record<ExtendedMicroKey, number>> = {}
      const setIf = (key: ExtendedMicroKey, usdaNum: string, scale = 1, dec = 2) => {
        const v = getNut(fn, usdaNum) * scale
        if (v > 0) ext[key] = Number(v.toFixed(dec))
      }
      setIf('vitamin_b1_mg', '404', 1, 2)
      setIf('vitamin_b2_mg', '405', 1, 2)
      setIf('vitamin_b3_mg', '406', 1, 1)
      setIf('vitamin_b5_mg', '410', 1, 1)
      setIf('vitamin_b6_mg', '415', 1, 2)
      setIf('vitamin_b9_ug', '417', 1, 0)
      setIf('choline_mg', '421', 1, 0)
      setIf('vitamin_e_mg', '323', 1, 1)
      setIf('vitamin_k_ug', '430', 1, 1)
      setIf('beta_carotene_mg', '321', 0.001, 2)
      setIf('calcium_mg', '301', 1, 0)
      setIf('phosphorus_mg', '305', 1, 0)
      setIf('manganese_mg', '315', 1, 2)
      setIf('selenium_ug', '317', 1, 1)
      setIf('tryptophan_g', '501', 1, 2)
      setIf('threonine_g', '502', 1, 2)
      setIf('isoleucine_g', '503', 1, 2)
      setIf('leucine_g', '504', 1, 2)
      setIf('lysine_g', '505', 1, 2)
      setIf('methionine_g', '506', 1, 2)
      setIf('cysteine_g', '507', 1, 2)
      setIf('phenylalanine_g', '508', 1, 2)
      setIf('tyrosine_g', '509', 1, 2)
      setIf('valine_g', '510', 1, 2)
      setIf('arginine_g', '511', 1, 2)
      setIf('histidine_g', '512', 1, 2)
      setIf('asparagine_g', '514', 1, 2)
      setIf('glutamic_acid_g', '515', 1, 2)
      setIf('glycine_g', '516', 1, 2)
      setIf('hydroxyproline_g', '521', 1, 2)
      setIf('mufa_g', '645', 1, 1)
      setIf('pufa_g', '646', 1, 1)
      setIf('omega3_ala_g', '851', 1, 2)
      const usdaEpaDhaMg = (getNut(fn, '629') + getNut(fn, '621')) * 1000
      if (usdaEpaDhaMg > 0) ext.omega3_epa_dha_mg = Math.round(usdaEpaDhaMg)
      const usdaOmega6G = getNut(fn, '675') || getNut(fn, '618')
      if (usdaOmega6G > 0) ext.omega6_g = Number(usdaOmega6G.toFixed(1))

      return {
        id: `usda_${f.fdcId}`,
        fdc_id: f.fdcId,
        name: f.description,
        default_grams: 100,
        cached_at: Date.now(),
        nutrients_per_100g: {
          kcal: Math.round(getNut(fn, '208')),
          protein_g: Number(getNut(fn, '203').toFixed(1)),
          carbs_g: Number(getNut(fn, '205').toFixed(1)),
          fat_g: Number(getNut(fn, '204').toFixed(1)),
          fiber_g: Number(getNut(fn, '291').toFixed(1)),
          sodium_mg: Math.round(getNut(fn, '307')),
          potassium_mg: Math.round(getNut(fn, '306')),
          magnesium_mg: Math.round(getNut(fn, '304')),
          iron_mg: Number(getNut(fn, '303').toFixed(1)),
          zinc_mg: Number(getNut(fn, '309').toFixed(1)),
          vitamin_d_ug: Number(getNut(fn, '328').toFixed(1)),
          vitamin_b12_ug: Number(getNut(fn, '418').toFixed(2)),
          vitamin_c_mg: Number(getNut(fn, '401').toFixed(1)),
          ...(Object.keys(ext).length > 0 ? { extended_micros: ext } : {}),
          data_source: 'analytical',
          source_label: `USDA ${f.dataType} (CC0)`,
        },
      }
    })
    return { items: [...mapped, ...localMatches], source: 'usda_live' }
  } catch {
    return { items: localMatches, source: 'local_cache' }
  }
}

/**
 * 3. 3-Stage Label-OCR Pipeline:
 *    Stage 1: Text normalization (from Tesseract / ML Kit / Cloud Vision)
 *    Stage 2: Regex/NLP extraction of kcal/kJ, Protein, Carbs, Fat, Fiber, Salt->Sodium
 *    Stage 3: Plausibility Check (4*P + 4*C + 9*F vs stated kcal) & Normalization to 100g
 */
export interface OcrParseResult {
  draft: ReviewFoodDraft
  calculated_kcal: number
  stated_kcal: number
  discrepancy_pct: number
  is_plausible: boolean
  plausibility_message: string
}

export function parseNutritionLabelOcr(
  productName: string,
  ocrText: string,
  barcode?: string
): OcrParseResult {
  const clean = ocrText.replace(/\r/g, '\n')

  const extractNum = (patterns: RegExp[]): number | null => {
    for (const rx of patterns) {
      const m = clean.match(rx)
      if (m && m[1]) {
        const val = Number(m[1].replace(',', '.'))
        if (Number.isFinite(val)) return val
      }
    }
    return null
  }

  // Check if table is per portion (e.g. "pro 30 g") so we normalize cleanly to 100g!
  const baseGrams = extractNum([/(?:pro|per|je)\s*(\d+(?:[.,]\d+)?)\s*g/i]) ?? 100
  const normFactor = baseGrams > 0 ? 100 / baseGrams : 1

  const rawKcal = extractNum([
    /(\d+(?:[.,]\d+)?)\s*kcal/i,
    /(?:brennwert|energie|energy|kalorien)[^0-9]{0,20}(\d+(?:[.,]\d+)?)\s*kcal/i,
  ])
  const rawKj = extractNum([/(\d+(?:[.,]\d+)?)\s*kJ/i])
  const rawFat = extractNum([/(?:fett|fat)[^0-9]{0,16}(\d+(?:[.,]\d+)?)\s*g/i]) ?? 0
  const rawCarbs = extractNum([/(?:kohlenhydrate|carbohydrates|carbs)[^0-9]{0,16}(\d+(?:[.,]\d+)?)\s*g/i]) ?? 0
  const rawProtein = extractNum([/(?:eiwei[ßs]|protein)[^0-9]{0,16}(\d+(?:[.,]\d+)?)\s*g/i]) ?? 0
  const rawFiber = extractNum([/(?:ballaststoffe|fiber|fibre)[^0-9]{0,16}(\d+(?:[.,]\d+)?)\s*g/i]) ?? 0
  const rawSalt = extractNum([/(?:salz|salt)[^0-9]{0,16}(\d+(?:[.,]\d+)?)\s*g/i])
  const rawSodiumMg = extractNum([/(?:natrium|sodium)[^0-9]{0,16}(\d+(?:[.,]\d+)?)\s*mg/i])
  const rawCaffeineMg = extractNum([/(?:koffein|caffeine)[^0-9]{0,16}(\d+(?:[.,]\d+)?)\s*mg/i])

  const fat100 = Math.round(rawFat * normFactor * 10) / 10
  const carbs100 = Math.round(rawCarbs * normFactor * 10) / 10
  const protein100 = Math.round(rawProtein * normFactor * 10) / 10
  const fiber100 = Math.round(rawFiber * normFactor * 10) / 10
  const caffeine100 = rawCaffeineMg !== null ? Math.round(rawCaffeineMg * normFactor) : 0
  const sodium100 =
    rawSodiumMg !== null
      ? Math.round(rawSodiumMg * normFactor)
      : rawSalt !== null
        ? Math.round(rawSalt * 400 * normFactor)
        : 0

  const calculatedKcal = Math.round(protein100 * 4 + carbs100 * 4 + fat100 * 9)
  const statedKcal =
    rawKcal !== null
      ? Math.round(rawKcal * normFactor)
      : rawKj !== null
        ? Math.round((rawKj / 4.184) * normFactor)
        : calculatedKcal

  const discrepancyPct =
    statedKcal > 0 ? Math.round((Math.abs(statedKcal - calculatedKcal) / statedKcal) * 100) : 0
  const isPlausible = discrepancyPct <= 12

  const plausibilityMessage = isPlausible
    ? `Plausibel (Makros ${calculatedKcal} kcal vs. Angabe ${statedKcal} kcal · Δ ${discrepancyPct} %, normiert auf 100 g)`
    : `Prüfhinweis: Makro-Summe (${calculatedKcal} kcal) weicht ${discrepancyPct} % von Angabe (${statedKcal} kcal) ab — bitte Werte im Review kurz prüfen.`

  const foodItem: FoodItem = {
    id: `ocr_${Date.now().toString(36)}`,
    name: productName.trim() || 'Gescanntes Produkt (Label-OCR)',
    barcode: barcode || undefined,
    default_grams: 100,
    cached_at: Date.now(),
    nutrients_per_100g: {
      kcal: statedKcal,
      protein_g: protein100,
      carbs_g: carbs100,
      fat_g: fat100,
      fiber_g: fiber100,
      sodium_mg: sodium100,
      potassium_mg: 0,
      magnesium_mg: 0,
      iron_mg: 0,
      zinc_mg: 0,
      vitamin_d_ug: 0,
      vitamin_b12_ug: 0,
      vitamin_c_mg: 0,
      caffeine_mg: caffeine100,
      data_source: 'user_custom',
      source_label: 'Label-OCR (pro 100 g normiert)',
    },
  }

  return {
    draft: {
      draft_id: `draft_ocr_${Date.now().toString(36)}`,
      food_item: foodItem,
      grams: 100,
      confidence: isPlausible ? 94 : 74,
      input_mode: 'ocr',
      plausibility_note: plausibilityMessage,
    },
    calculated_kcal: calculatedKcal,
    stated_kcal: statedKcal,
    discrepancy_pct: discrepancyPct,
    is_plausible: isPlausible,
    plausibility_message: plausibilityMessage,
  }
}

/**
 * 4. Free-Text / Voice NLP Parser with deterministic ETag/Hash Caching
 */
export function computeInputEtag(raw: string): string {
  const normalized = raw.trim().toLowerCase().replace(/\s+/g, ' ')
  let hash = 5381
  for (let i = 0; i < normalized.length; i++) {
    hash = (hash * 33) ^ normalized.charCodeAt(i)
  }
  return `W/"nlp-${(hash >>> 0).toString(16)}"`
}

interface NlpRule {
  keywords: string[]
  foodId: string
  unitGrams?: number // grams per "Scheibe" / "Stück" / "Tasse"
}

const NLP_RULES: NlpRule[] = [
  { keywords: ['flatwhite', 'flat white', 'cappuccino', 'milchkaffee'], foodId: 'usda_flat_white', unitGrams: 180 },
  { keywords: ['espresso'], foodId: 'caffeine_espresso', unitGrams: 30 },
  { keywords: ['kaffee', 'coffee', 'americano', 'filterkaffee'], foodId: 'caffeine_coffee', unitGrams: 250 },
  { keywords: ['energy', 'monster', 'red bull', 'redbull', 'energydrink'], foodId: 'caffeine_energy', unitGrams: 500 },
  { keywords: ['pre-workout', 'preworkout', 'booster', 'pre workout'], foodId: 'caffeine_preworkout', unitGrams: 15 },
  { keywords: ['toastbrot', 'toast', 'vollkorntoast'], foodId: 'usda_toast_bread', unitGrams: 28 },
  { keywords: ['gouda', 'käse', 'kaese'], foodId: 'usda_gouda', unitGrams: 30 },
  { keywords: ['magerquark', 'quark'], foodId: 'off_magerquark', unitGrams: 250 },
  { keywords: ['haferflocken', 'hafer', 'oats'], foodId: 'off_oats', unitGrams: 50 },
  { keywords: ['banane', 'banana'], foodId: 'usda_banana', unitGrams: 120 },
  { keywords: ['hähnchen', 'haehnchen', 'hühnchen', 'chicken'], foodId: 'usda_chicken_breast', unitGrams: 180 },
  { keywords: ['lachs', 'salmon'], foodId: 'usda_salmon', unitGrams: 160 },
  { keywords: ['basmatireis', 'reis', 'rice'], foodId: 'usda_basmati_cooked', unitGrams: 220 },
  { keywords: ['brokkoli', 'broccoli'], foodId: 'usda_broccoli', unitGrams: 150 },
  { keywords: ['süßkartoffel', 'suesskartoffel'], foodId: 'usda_sweet_potato', unitGrams: 220 },
  { keywords: ['spinat'], foodId: 'usda_spinach', unitGrams: 80 },
  { keywords: ['ei', 'eier', 'spiegelei', 'rührei'], foodId: 'usda_eggs', unitGrams: 60 },
  { keywords: ['whey', 'proteinshake', 'shake', 'isolate'], foodId: 'off_whey_iso', unitGrams: 30 },
]

export function parseNaturalFoodText(
  rawText: string,
  catalog: FoodItem[],
  nlpCache: Record<string, { etag: string; items: ReviewFoodDraft[]; cached_at: number }>
): {
  etag: string
  cacheHit: boolean
  items: ReviewFoodDraft[]
} {
  const etag = computeInputEtag(rawText)
  const hit = nlpCache[etag]
  if (hit && hit.items.length > 0) {
    return {
      etag,
      cacheHit: true,
      items: hit.items.map((it, idx) => ({
        ...it,
        draft_id: `draft_nlp_c_${Date.now().toString(36)}_${idx}`,
      })),
    }
  }

  // Split natural German sentences into entity chunks (commas, "mit", "und", parentheses)
  const chunks = rawText
    .replace(/[()]/g, ', ')
    .split(/(?:,|\bund\b|\bmit\b|\+)/gi)
    .map((s) => s.trim())
    .filter(Boolean)

  const drafts: ReviewFoodDraft[] = []
  const usedIds = new Set<string>()

  for (const chunk of chunks) {
    const lower = chunk.toLowerCase()
    const rule = NLP_RULES.find((r) => r.keywords.some((k) => lower.includes(k)))
    if (!rule) continue

    const food = catalog.find((f) => f.id === rule.foodId)
    if (!food) continue

    // Extract explicit grams/ml OR unit multiplier (e.g. "2 Scheiben", "1 Banane")
    const gramMatch = chunk.match(/(\d+(?:[.,]\d+)?)\s*(?:g|gr|gramm|ml)\b/i)
    const countMatch = chunk.match(/\b(\d+(?:[.,]\d+)?)\s*(?:scheibe|scheiben|stück|stueck|scoop|scoops|tasse|tassen|eier|ei|banane|bananen)?\b/i)

    let grams = food.default_grams
    if (gramMatch) {
      grams = Math.max(5, Math.round(Number(gramMatch[1].replace(',', '.'))))
    } else if (countMatch) {
      const count = Number(countMatch[1].replace(',', '.'))
      if (Number.isFinite(count) && count > 0 && count <= 12) {
        grams = Math.round(count * (rule.unitGrams ?? food.default_grams))
      }
    }

    if (!usedIds.has(food.id)) {
      usedIds.add(food.id)
      drafts.push({
        draft_id: `draft_nlp_${Date.now().toString(36)}_${drafts.length}`,
        food_item: food,
        grams,
        confidence: gramMatch ? 95 : 86,
        input_mode: 'nlp',
      })
    }
  }

  // Graceful fallback if user types a custom meal not in seed rules
  if (drafts.length === 0 && rawText.trim().length > 1) {
    const customFood: FoodItem = {
      id: `custom_nlp_${Date.now().toString(36)}`,
      name: rawText.trim(),
      default_grams: 150,
      cached_at: Date.now(),
      nutrients_per_100g: {
        kcal: 185, protein_g: 12.0, carbs_g: 20.0, fat_g: 6.2,
        fiber_g: 2.5, sodium_mg: 320, potassium_mg: 240, magnesium_mg: 24,
        iron_mg: 1.1, zinc_mg: 1.0, vitamin_d_ug: 0.2, vitamin_b12_ug: 0.4, vitamin_c_mg: 6,
        data_source: 'calculated',
        source_label: 'NLP-Schätzung (editierbar)',
      },
    }
    drafts.push({
      draft_id: `draft_nlp_fb_${Date.now().toString(36)}`,
      food_item: customFood,
      grams: 150,
      confidence: 72,
      input_mode: 'nlp',
    })
  }

  return { etag, cacheHit: false, items: drafts }
}

/**
 * 5. Hybrid AI Photo Analysis Pipeline (Demo / Vision Endpoint Hook):
 *    Returns segmented ingredients with confidence & selectable prep/sauce alternatives!
 */
export type PhotoDemoPreset = 'chicken_bowl' | 'salmon_plate' | 'quark_bowl'

export function analyzeFoodPhoto(
  preset: PhotoDemoPreset,
  catalog: FoodItem[]
): ReviewFoodDraft[] {
  const byId = (id: string) => catalog.find((f) => f.id === id)

  if (preset === 'salmon_plate') {
    const salmon = byId('usda_salmon')
    const sp = byId('usda_sweet_potato')
    const spin = byId('usda_spinach')
    const out: ReviewFoodDraft[] = []
    if (salmon) {
      out.push({
        draft_id: `ph_1_${Date.now().toString(36)}`,
        food_item: salmon,
        grams: 170,
        confidence: 94,
        input_mode: 'photo',
        prep_alternatives: [
          { id: 'prep_plain', label: 'Im Ofen (ohne Öl)', extra_kcal: 0, extra_fat_g: 0, extra_carbs_g: 0, extra_sodium_mg: 0 },
          { id: 'prep_oil', label: 'Gebraten (+10 g Olivenöl)', extra_kcal: 88, extra_fat_g: 10, extra_carbs_g: 0, extra_sodium_mg: 0 },
          { id: 'prep_teriyaki', label: '+25 g Teriyaki-Glaze', extra_kcal: 42, extra_fat_g: 0, extra_carbs_g: 9.5, extra_sodium_mg: 780 },
        ],
        selected_prep_id: 'prep_plain',
      })
    }
    if (sp) out.push({ draft_id: `ph_2_${Date.now().toString(36)}`, food_item: sp, grams: 230, confidence: 91, input_mode: 'photo' })
    if (spin) out.push({ draft_id: `ph_3_${Date.now().toString(36)}`, food_item: spin, grams: 90, confidence: 88, input_mode: 'photo' })
    return out
  }

  if (preset === 'quark_bowl') {
    const quark = byId('off_magerquark')
    const oats = byId('off_oats')
    const banana = byId('usda_banana')
    const out: ReviewFoodDraft[] = []
    if (quark) out.push({ draft_id: `ph_q1_${Date.now().toString(36)}`, food_item: quark, grams: 250, confidence: 93, input_mode: 'photo' })
    if (oats) out.push({ draft_id: `ph_q2_${Date.now().toString(36)}`, food_item: oats, grams: 50, confidence: 89, input_mode: 'photo' })
    if (banana) out.push({ draft_id: `ph_q3_${Date.now().toString(36)}`, food_item: banana, grams: 115, confidence: 96, input_mode: 'photo' })
    return out
  }

  // Default: Chicken-Rice-Broccoli Bowl
  const chicken = byId('usda_chicken_breast')
  const rice = byId('usda_basmati_cooked')
  const broc = byId('usda_broccoli')
  const out: ReviewFoodDraft[] = []
  if (chicken) {
    out.push({
      draft_id: `ph_c1_${Date.now().toString(36)}`,
      food_item: chicken,
      grams: 190,
      confidence: 95,
      input_mode: 'photo',
      prep_alternatives: [
        { id: 'prep_airfry', label: 'Airfryer / Natur', extra_kcal: 0, extra_fat_g: 0, extra_carbs_g: 0, extra_sodium_mg: 0 },
        { id: 'prep_pan', label: 'Pfanne (+10 g Öl)', extra_kcal: 88, extra_fat_g: 10, extra_carbs_g: 0, extra_sodium_mg: 0 },
        { id: 'prep_sauce', label: '+30 g Erdnuss-Soße', extra_kcal: 78, extra_fat_g: 5.5, extra_carbs_g: 5.2, extra_sodium_mg: 340 },
      ],
      selected_prep_id: 'prep_airfry',
    })
  }
  if (rice) out.push({ draft_id: `ph_c2_${Date.now().toString(36)}`, food_item: rice, grams: 240, confidence: 92, input_mode: 'photo' })
  if (broc) out.push({ draft_id: `ph_c3_${Date.now().toString(36)}`, food_item: broc, grams: 150, confidence: 94, input_mode: 'photo' })
  return out
}
