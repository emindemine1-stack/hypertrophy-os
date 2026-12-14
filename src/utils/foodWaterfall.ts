import type { ExtendedMicroKey, FoodItem, FoodLogEntry, ServingUnit } from '../types/nutrition'

// ============================================================================
// HYPERTROPHY OS — Local DE Seed & 3-Stage Barcode / Food Lookup Waterfall
// ============================================================================

export interface SeedPayload {
  version: number
  generatedAt: string
  count: number
  items: SeedFoodItem[]
}

export interface SeedFoodItem {
  id: string
  code: string | null // EAN/UPC barcode string or null for basics
  name: string
  brand: string
  kcal: number // per 100g
  p: number // protein per 100g
  c: number // carbs per 100g
  f: number // fat per 100g
  cat: 'supp' | 'basic'
  serving?: number // optional serving size in grams (e.g. 30)
}

export interface MacroPlausibilityResult {
  expectedKcal: number
  needsVerification: boolean
}

export type BarcodeLookupStage = '0a_custom' | '0b_history' | '0b_seed' | '1_off_api' | 'not_found'

export interface BarcodeLookupResult {
  found: boolean
  code: string
  stage: BarcodeLookupStage
  item?: FoodItem
  needsVerification: boolean
  expectedKcal?: number
}

export interface LocalSearchHit {
  item: FoodItem
  source: 'custom' | 'history' | 'seed'
  usageCount: number
}

export interface OnlineSearchHit {
  item: FoodItem
  needsVerification: boolean
  expectedKcal: number
}

export interface GeminiLabelExtraction {
  name: string
  brand: string
  kcal: number
  p: number
  c: number
  f: number
  serving?: number
}

const CUSTOM_FOODS_STORAGE_KEY = 'hypertrophy_custom_barcode_foods_v1'
const GEMINI_API_KEY_STORAGE_KEY = 'hypertrophy_gemini_api_key'

interface SeedSearchEntry {
  item: SeedFoodItem
  normName: string
  compactName: string
  normFull: string
  compactFull: string
}

// In-memory caches
let seedItemsCache: SeedFoodItem[] = []
let seedByCodeMap: Map<string, SeedFoodItem> = new Map()
let seedSearchIndex: SeedSearchEntry[] = []
let seedLoaded = false
let seedLoadPromise: Promise<void> | null = null

let customFoodsMemCache: Record<string, FoodItem> | null = null

export function normalizeBarcode(raw: string): string {
  return raw.replace(/\D/g, '').trim()
}

/**
 * Normalize text for German food & supplement search:
 * - lowercase
 * - fold German umlauts/digraphs consistently (ß -> ss, ä/ae -> a, ö/oe -> o, ü/ue -> u)
 * - strip other diacritics, replace punctuation/hyphens/slashes with spaces, collapse spaces
 */
export function normalizeText(str: string): string {
  return str
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ae/g, 'a')
    .replace(/oe/g, 'o')
    .replace(/ue/g, 'u')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/**
 * Compact normalized text with all spaces removed
 * (e.g. "Hafer Flocken" -> "haferflocken", "Omega-3" -> "omega3", "Pre-Workout" -> "preworkout").
 */
export function compactText(str: string): string {
  return normalizeText(str).replace(/ /g, '')
}

/**
 * Macro Plausibility Check:
 * expectedKcal = 4*p + 4*c + 9*f
 * needsVerification = (p + c + f > 105) || (kcal > 0 && Math.abs(kcal - expectedKcal) > Math.max(55, kcal * 0.30))
 */
export function checkMacroPlausibility(
  kcal: number,
  p: number,
  c: number,
  f: number
): MacroPlausibilityResult {
  const expectedKcal = Math.round(4 * p + 4 * c + 9 * f)
  const needsVerification =
    p + c + f > 105 ||
    (kcal > 0 && Math.abs(kcal - expectedKcal) > Math.max(55, kcal * 0.30))
  return { expectedKcal, needsVerification }
}

// ============================================================================
// Persistent Custom Barcode Foods Store (localStorage, 0 ms offline)
// ============================================================================

export function getCustomBarcodeFoods(): Record<string, FoodItem> {
  if (customFoodsMemCache) return customFoodsMemCache
  try {
    const raw = window.localStorage.getItem(CUSTOM_FOODS_STORAGE_KEY)
    if (!raw) {
      customFoodsMemCache = {}
      return customFoodsMemCache
    }
    const parsed = JSON.parse(raw) as Record<string, FoodItem>
    customFoodsMemCache = parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    customFoodsMemCache = {}
  }
  return customFoodsMemCache
}

export function getAllCustomBarcodeFoods(): FoodItem[] {
  return Object.values(getCustomBarcodeFoods())
}

export function saveCustomBarcodeFood(item: FoodItem): FoodItem {
  const store = { ...getCustomBarcodeFoods() }
  const code = item.barcode ? normalizeBarcode(item.barcode) : ''
  const key = code || item.id
  const normalizedItem: FoodItem = {
    ...item,
    barcode: code || item.barcode,
    cached_at: Date.now(),
    nutrients_per_100g: {
      ...item.nutrients_per_100g,
      data_source: 'user_custom',
      source_label: item.nutrients_per_100g.source_label || 'Custom Local',
    },
  }
  store[key] = normalizedItem
  customFoodsMemCache = store
  try {
    window.localStorage.setItem(CUSTOM_FOODS_STORAGE_KEY, JSON.stringify(store))
  } catch {
    // Ignore quota errors
  }
  return normalizedItem
}

export interface CustomNamedFoodInput {
  name: string
  brand?: string
  per100g: {
    kcal: number
    p: number
    c: number
    f: number
  }
  microsPer100g?: {
    fiber_g?: number
    sodium_mg?: number
    potassium_mg?: number
    magnesium_mg?: number
    iron_mg?: number
    zinc_mg?: number
    vitamin_d_ug?: number
    vitamin_b12_ug?: number
    vitamin_c_mg?: number
    caffeine_mg?: number
  }
  extendedMicrosPer100g?: Partial<Record<ExtendedMicroKey, number>>
  isSupplement?: boolean
  defaultGrams?: number
  serving?: number
  sourceLabel?: string
}

/**
 * Persists a named (barcode-less) food or supplement (e.g. from AI Food Assistant)
 * into the local custom foods store so future searches in searchLocalFoods()
 * resolve in 0 ms offline without repeat AI calls.
 */
export function saveCustomNamedFood(input: CustomNamedFoodInput): FoodItem {
  const cleanName = input.name.trim()
  const cleanBrand = input.brand?.trim() || undefined
  const slugSource = cleanBrand ? `${cleanBrand} ${cleanName}` : cleanName
  const slug = compactText(slugSource).slice(0, 48) || Date.now().toString(36)
  const id = `custom_ai_${slug}`

  const rawDefault = input.serving && input.serving > 0 ? input.serving : input.defaultGrams ?? 100
  const defaultGrams =
    rawDefault < 10
      ? Math.max(0.1, Math.round(rawDefault * 10) / 10)
      : Math.max(1, Math.round(rawDefault))
  const p = Math.round(Math.max(0, input.per100g.p) * 10) / 10
  const c = Math.round(Math.max(0, input.per100g.c) * 10) / 10
  const f = Math.round(Math.max(0, input.per100g.f) * 10) / 10
  const kcal = Math.max(0, Math.round(input.per100g.kcal))

  const m = input.microsPer100g
  const cleanMicro = (v: number | undefined) =>
    typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v * 1000) / 1000 : 0

  let extendedMicros: Partial<Record<ExtendedMicroKey, number>> | undefined
  if (input.extendedMicrosPer100g) {
    const cleaned: Partial<Record<ExtendedMicroKey, number>> = {}
    for (const [k, v] of Object.entries(input.extendedMicrosPer100g) as [
      ExtendedMicroKey,
      number | undefined,
    ][]) {
      const val = cleanMicro(v)
      if (val > 0) cleaned[k] = val
    }
    if (Object.keys(cleaned).length > 0) {
      extendedMicros = cleaned
    }
  }

  const caffeine = cleanMicro(m?.caffeine_mg)

  const item: FoodItem = {
    id,
    name: cleanName,
    brand: cleanBrand,
    default_grams: defaultGrams,
    serving_unit: 'g',
    serving_grams: 1,
    default_servings: defaultGrams,
    serving_hint: input.serving && input.serving > 0 ? `${input.serving} g` : undefined,
    ...(input.isSupplement ? { is_supplement: true } : {}),
    cached_at: Date.now(),
    nutrients_per_100g: {
      kcal,
      protein_g: p,
      carbs_g: c,
      fat_g: f,
      fiber_g: cleanMicro(m?.fiber_g),
      sodium_mg: cleanMicro(m?.sodium_mg),
      potassium_mg: cleanMicro(m?.potassium_mg),
      magnesium_mg: cleanMicro(m?.magnesium_mg),
      iron_mg: cleanMicro(m?.iron_mg),
      zinc_mg: cleanMicro(m?.zinc_mg),
      vitamin_d_ug: cleanMicro(m?.vitamin_d_ug),
      vitamin_b12_ug: cleanMicro(m?.vitamin_b12_ug),
      vitamin_c_mg: cleanMicro(m?.vitamin_c_mg),
      ...(caffeine > 0 ? { caffeine_mg: caffeine } : {}),
      ...(extendedMicros ? { extended_micros: extendedMicros } : {}),
      data_source: 'user_custom',
      source_label: input.sourceLabel || 'AI Local (0 ms)',
    },
  }

  return saveCustomBarcodeFood(item)
}

export function deleteCustomBarcodeFood(codeOrId: string): void {
  const store = { ...getCustomBarcodeFoods() }
  const norm = normalizeBarcode(codeOrId)
  delete store[norm || codeOrId]
  delete store[codeOrId]
  customFoodsMemCache = store
  try {
    window.localStorage.setItem(CUSTOM_FOODS_STORAGE_KEY, JSON.stringify(store))
  } catch {
    // Ignore storage errors
  }
}

// ============================================================================
// Optional Gemini API Key Storage (for Nutrition Label OCR)
// ============================================================================

export function getGeminiApiKey(): string {
  try {
    return (window.localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY) ?? '').trim()
  } catch {
    return ''
  }
}

export function setGeminiApiKey(key: string): void {
  const trimmed = key.trim()
  try {
    if (!trimmed) {
      window.localStorage.removeItem(GEMINI_API_KEY_STORAGE_KEY)
    } else {
      window.localStorage.setItem(GEMINI_API_KEY_STORAGE_KEY, trimmed)
    }
  } catch {
    // Ignore storage errors
  }
}

// ============================================================================
// Lazy Loader for public/data/de-food-seed.json (cached in memory)
// ============================================================================

export function ensureSeedLoaded(): Promise<void> {
  if (seedLoaded) return Promise.resolve()
  if (seedLoadPromise) return seedLoadPromise

  const base = import.meta.env.BASE_URL || './'
  const normalizedBase = base.endsWith('/') ? base : `${base}/`
  const url = `${normalizedBase}data/de-food-seed.json`

  seedLoadPromise = (async () => {
    try {
      const res = await fetch(url, { headers: { Accept: 'application/json' } })
      if (!res.ok) {
        seedLoaded = true
        return
      }
      const payload = (await res.json()) as SeedPayload
      const items = Array.isArray(payload?.items) ? payload.items : []
      const byCode = new Map<string, SeedFoodItem>()
      const searchIdx: SeedSearchEntry[] = new Array(items.length)

      for (let i = 0; i < items.length; i++) {
        const it = items[i]
        if (it.code) {
          const norm = normalizeBarcode(it.code)
          if (norm) byCode.set(norm, it)
        }
        const normName = normalizeText(it.name)
        const compactName = normName.replace(/ /g, '')
        const normFull = it.brand ? normalizeText(`${it.name} ${it.brand}`) : normName
        const compactFull = normFull.replace(/ /g, '')
        searchIdx[i] = {
          item: it,
          normName,
          compactName,
          normFull,
          compactFull,
        }
      }

      seedItemsCache = items
      seedByCodeMap = byCode
      seedSearchIndex = searchIdx
      seedLoaded = true
    } catch {
      seedLoaded = true
    }
  })()

  return seedLoadPromise
}

export function isSeedLoaded(): boolean {
  return seedLoaded
}

export function getSeedItemCount(): number {
  return seedItemsCache.length
}

export function seedItemToFoodItem(seed: SeedFoodItem): FoodItem {
  const isSupp = seed.cat === 'supp'
  const servingG = seed.serving && seed.serving > 0 ? seed.serving : undefined
  const servingUnit: ServingUnit = isSupp && servingG ? 'scoop' : 'g'
  const defaultGrams = servingG ?? (isSupp ? 30 : 100)

  return {
    id: seed.id,
    name: seed.name,
    brand: seed.brand || undefined,
    barcode: seed.code ? normalizeBarcode(seed.code) : undefined,
    default_grams: defaultGrams,
    serving_unit: servingUnit,
    serving_grams: servingUnit === 'scoop' ? defaultGrams : 1,
    default_servings: servingUnit === 'scoop' ? 1 : defaultGrams,
    serving_hint: servingG
      ? isSupp
        ? `1 Scoop = ${servingG} g`
        : `${servingG} g`
      : undefined,
    ...(isSupp ? { is_supplement: true } : {}),
    cached_at: Date.now(),
    nutrients_per_100g: {
      kcal: Math.round(seed.kcal),
      protein_g: Number(seed.p.toFixed(1)),
      carbs_g: Number(seed.c.toFixed(1)),
      fat_g: Number(seed.f.toFixed(1)),
      fiber_g: 0,
      sodium_mg: 0,
      potassium_mg: 0,
      magnesium_mg: 0,
      iron_mg: 0,
      zinc_mg: 0,
      vitamin_d_ug: 0,
      vitamin_b12_ug: 0,
      vitamin_c_mg: 0,
      data_source: seed.cat === 'basic' ? 'analytical' : 'branded',
      source_label: seed.cat === 'basic' ? 'DE Basics (Offline)' : 'DE Seed (Offline)',
    },
  }
}

// ============================================================================
// Open Food Facts v2 Product Mapper (CORS-safe, no custom User-Agent header)
// ============================================================================

interface OffV2Product {
  code?: string
  product_name?: string
  product_name_de?: string
  brands?: string
  serving_size?: string
  serving_quantity?: number | string
  nutriments?: Record<string, number | string>
}

function mapOffV2ProductToFoodItem(
  code: string,
  p: OffV2Product
): { item: FoodItem; plausibility: MacroPlausibilityResult } {
  const n = p.nutriments ?? {}
  const num = (key: string): number => {
    const val = Number(n[key])
    return Number.isFinite(val) ? val : 0
  }

  const rawServingQty = Number(p.serving_quantity)
  const servingStr = `${p.serving_size ?? ''}`.trim()
  const servingGramsVal =
    Number.isFinite(rawServingQty) && rawServingQty >= 1 && rawServingQty <= 1000
      ? Math.round(rawServingQty)
      : undefined

  const kcal = Math.round(
    num('energy-kcal_100g') ||
      (num('energy-kj_100g') ? num('energy-kj_100g') / 4.184 : 0) ||
      num('energy-kcal') ||
      0
  )
  const protein = Number((num('proteins_100g') || num('proteins') || 0).toFixed(1))
  const carbs = Number((num('carbohydrates_100g') || num('carbohydrates') || 0).toFixed(1))
  const fat = Number((num('fat_100g') || num('fat') || 0).toFixed(1))
  const fiber = Number((num('fiber_100g') || 0).toFixed(1))
  const sodiumMg = Math.round((num('sodium_100g') || num('salt_100g') * 0.4) * 1000)

  const blob = `${p.product_name_de ?? ''} ${p.product_name ?? ''} ${p.brands ?? ''} ${servingStr}`.toLowerCase()
  const isLiquid = /\b\d+(?:[.,]\d+)?\s*(ml|cl|l)\b/i.test(servingStr)
  const isSupp = /whey|protein|kreatin|creatine|booster|pre[\s-]?workout|eaa|bcaa|vitamin|magnesium|zink|omega|kollagen|collagen|kapsel|capsule/.test(
    blob
  )

  const servingUnit: ServingUnit = isLiquid ? 'ml' : isSupp && servingGramsVal ? 'scoop' : 'g'
  const defaultGrams = servingGramsVal ?? (isLiquid ? 250 : 100)

  const plausibility = checkMacroPlausibility(kcal, protein, carbs, fat)

  const item: FoodItem = {
    id: `off_${code}`,
    name: (p.product_name_de || p.product_name || `Product ${code}`).trim(),
    brand: p.brands?.trim() || undefined,
    barcode: code,
    default_grams: defaultGrams,
    serving_hint: servingStr || undefined,
    serving_unit: servingUnit,
    serving_grams: servingUnit === 'scoop' ? defaultGrams : 1,
    default_servings: servingUnit === 'scoop' ? 1 : defaultGrams,
    ...(isSupp ? { is_supplement: true } : {}),
    cached_at: Date.now(),
    nutrients_per_100g: {
      kcal,
      protein_g: protein,
      carbs_g: carbs,
      fat_g: fat,
      fiber_g: fiber,
      sodium_mg: sodiumMg,
      potassium_mg: Math.round(num('potassium_100g') * 1000),
      magnesium_mg: Math.round(num('magnesium_100g') * 1000),
      iron_mg: Number((num('iron_100g') * 1000).toFixed(1)),
      zinc_mg: Number((num('zinc_100g') * 1000).toFixed(1)),
      vitamin_d_ug: Number((num('vitamin-d_100g') * 1_000_000).toFixed(1)),
      vitamin_b12_ug: Number((num('vitamin-b12_100g') * 1_000_000).toFixed(2)),
      vitamin_c_mg: Number((num('vitamin-c_100g') * 1000).toFixed(1)),
      data_source: 'branded',
      source_label: 'Open Food Facts',
    },
  }

  return { item, plausibility }
}

// ============================================================================
// 3-Stage Barcode Lookup Waterfall
// ============================================================================

export async function lookupBarcode(
  codeRaw: string,
  userHistoryFoods: FoodItem[] = []
): Promise<BarcodeLookupResult> {
  const code = normalizeBarcode(codeRaw)
  if (!code) {
    return { found: false, code: '', stage: 'not_found', needsVerification: false }
  }

  // Stage 0a: Custom user overrides (0 ms, highest priority)
  const customStore = getCustomBarcodeFoods()
  const customHit = customStore[code]
  if (customHit) {
    const p = checkMacroPlausibility(
      customHit.nutrients_per_100g.kcal,
      customHit.nutrients_per_100g.protein_g,
      customHit.nutrients_per_100g.carbs_g,
      customHit.nutrients_per_100g.fat_g
    )
    return {
      found: true,
      code,
      stage: '0a_custom',
      item: customHit,
      needsVerification: false,
      expectedKcal: p.expectedKcal,
    }
  }

  // Stage 0b (part 1): User's existing food history/cache (0 ms, offline)
  const historyHit = userHistoryFoods.find(
    (f) => f.barcode && normalizeBarcode(f.barcode) === code
  )
  if (historyHit) {
    const p = checkMacroPlausibility(
      historyHit.nutrients_per_100g.kcal,
      historyHit.nutrients_per_100g.protein_g,
      historyHit.nutrients_per_100g.carbs_g,
      historyHit.nutrients_per_100g.fat_g
    )
    return {
      found: true,
      code,
      stage: '0b_history',
      item: historyHit,
      needsVerification: p.needsVerification,
      expectedKcal: p.expectedKcal,
    }
  }

  // Stage 0b (part 2): Local DE seed Map O(1) lookup (0 ms once loaded, offline)
  await ensureSeedLoaded()
  const seedHit = seedByCodeMap.get(code)
  if (seedHit) {
    const item = seedItemToFoodItem(seedHit)
    const p = checkMacroPlausibility(seedHit.kcal, seedHit.p, seedHit.c, seedHit.f)
    return {
      found: true,
      code,
      stage: '0b_seed',
      item,
      needsVerification: false,
      expectedKcal: p.expectedKcal,
    }
  }

  // Stage 1: Fallback to Open Food Facts v2 API ONLY if not found locally
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 7500)
  try {
    const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,product_name_de,brands,nutriments,serving_size,serving_quantity`
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
    if (!res.ok) {
      return { found: false, code, stage: 'not_found', needsVerification: false }
    }
    const json = (await res.json()) as { status?: number; product?: OffV2Product }
    if (!json?.product || !json.product.nutriments) {
      return { found: false, code, stage: 'not_found', needsVerification: false }
    }
    const { item, plausibility } = mapOffV2ProductToFoodItem(code, json.product)
    return {
      found: true,
      code,
      stage: '1_off_api',
      item,
      needsVerification: plausibility.needsVerification,
      expectedKcal: plausibility.expectedKcal,
    }
  } catch {
    return { found: false, code, stage: 'not_found', needsVerification: false }
  } finally {
    window.clearTimeout(timer)
  }
}

// ============================================================================
// Instant Offline Search + Explicit Online OFF Search
// ============================================================================

function scoreFoodMatch(
  rawNameLength: number,
  normName: string,
  compactName: string,
  normQuery: string,
  compactQuery: string,
  tokens: string[]
): number {
  let score = 0

  // Highest boost: exact compact match or prefix match on name
  if (compactQuery && compactName === compactQuery) {
    score += 1000
  } else if (
    (normQuery && normName.startsWith(normQuery)) ||
    (compactQuery && compactName.startsWith(compactQuery))
  ) {
    score += 500
    if (normQuery && normName.startsWith(`${normQuery} `)) {
      score += 40
    }
  } else if (
    (normQuery && normName.includes(` ${normQuery}`)) ||
    (compactQuery.length >= 3 && compactName.includes(compactQuery))
  ) {
    score += 220
    if (normQuery && normName.includes(` ${normQuery}`)) {
      score += 40
    }
  }

  // Medium boost: all tokens match inside name (not just brand)
  if (tokens.length > 0) {
    let allInName = true
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i]
      if (!normName.includes(tok) && !compactName.includes(tok)) {
        allInName = false
        break
      }
    }
    if (allInName) {
      score += 200
    }
  }

  // Mild length penalty so clean base foods rank above long prepared recipes
  score -= Math.min(rawNameLength, 120) * 1.5

  return score
}

export function searchLocalFoods(
  query: string,
  limit = 25,
  userFoods: FoodItem[] = [],
  foodLogs: FoodLogEntry[] = []
): LocalSearchHit[] {
  const normQuery = normalizeText(query)
  const tokens = normQuery ? normQuery.split(' ') : []
  const compactQuery = compactText(query)

  // Kick off seed loading in background if not yet loaded
  if (!seedLoaded && !seedLoadPromise) {
    void ensureSeedLoaded()
  }

  // Count usage frequency by food_item_id from user's food_logs
  const freqMap = new Map<string, number>()
  for (let i = 0; i < foodLogs.length; i++) {
    const id = foodLogs[i].food_item_id
    freqMap.set(id, (freqMap.get(id) ?? 0) + 1)
  }

  const seenIds = new Set<string>()
  const seenBarcodes = new Set<string>()
  const primaryHits: Array<{ hit: LocalSearchHit; score: number }> = []

  const matchesEntry = (normFull: string, compactFull: string): boolean => {
    if (tokens.length === 0) return true
    let allTokensMatch = true
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i]
      if (!normFull.includes(tok) && !compactFull.includes(tok)) {
        allTokensMatch = false
        break
      }
    }
    if (allTokensMatch) return true
    if (compactQuery.length >= 3 && compactFull.includes(compactQuery)) return true
    return false
  }

  // 1) Custom barcode foods (highest priority)
  const customFoods = getAllCustomBarcodeFoods()
  for (const item of customFoods) {
    const normName = normalizeText(item.name)
    const compactName = normName.replace(/ /g, '')
    const normFull = normalizeText(`${item.name} ${item.brand ?? ''} ${item.barcode ?? ''}`)
    const compactFull = normFull.replace(/ /g, '')
    if (!matchesEntry(normFull, compactFull)) continue
    seenIds.add(item.id)
    if (item.barcode) seenBarcodes.add(normalizeBarcode(item.barcode))
    primaryHits.push({
      hit: {
        item,
        source: 'custom',
        usageCount: freqMap.get(item.id) ?? 0,
      },
      score:
        tokens.length > 0
          ? scoreFoodMatch(item.name.length, normName, compactName, normQuery, compactQuery, tokens)
          : 0,
    })
  }

  // 2) User history / food_cache
  for (const item of userFoods) {
    if (seenIds.has(item.id)) continue
    const normCode = item.barcode ? normalizeBarcode(item.barcode) : ''
    if (normCode && seenBarcodes.has(normCode)) continue
    const normName = normalizeText(item.name)
    const compactName = normName.replace(/ /g, '')
    const normFull = normalizeText(`${item.name} ${item.brand ?? ''} ${normCode}`)
    const compactFull = normFull.replace(/ /g, '')
    if (!matchesEntry(normFull, compactFull)) continue
    seenIds.add(item.id)
    if (normCode) seenBarcodes.add(normCode)
    primaryHits.push({
      hit: {
        item,
        source: 'history',
        usageCount: freqMap.get(item.id) ?? 0,
      },
      score:
        tokens.length > 0
          ? scoreFoodMatch(item.name.length, normName, compactName, normQuery, compactQuery, tokens)
          : 0,
    })
  }

  // Sort primary hits: usage frequency descending, then custom before history, then relevance, then name
  primaryHits.sort((a, b) => {
    if (b.hit.usageCount !== a.hit.usageCount) return b.hit.usageCount - a.hit.usageCount
    if (a.hit.source !== b.hit.source) return a.hit.source === 'custom' ? -1 : 1
    if (b.score !== a.score) return b.score - a.score
    return a.hit.item.name.localeCompare(b.hit.item.name)
  })

  const sortedPrimary = primaryHits.map((p) => p.hit)
  if (sortedPrimary.length >= limit || tokens.length === 0) {
    return sortedPrimary.slice(0, limit)
  }

  // 3) Local DE seed (normalized/compound matching + relevance ranking across all items)
  const remaining = limit - sortedPrimary.length
  const scoredSeed: Array<{ entry: SeedSearchEntry; score: number }> = []

  for (let i = 0; i < seedSearchIndex.length; i++) {
    const entry = seedSearchIndex[i]
    if (!matchesEntry(entry.normFull, entry.compactFull)) continue
    const it = entry.item
    if (seenIds.has(it.id)) continue
    const normCode = it.code ? normalizeBarcode(it.code) : ''
    if (normCode && seenBarcodes.has(normCode)) continue
    scoredSeed.push({
      entry,
      score: scoreFoodMatch(
        it.name.length,
        entry.normName,
        entry.compactName,
        normQuery,
        compactQuery,
        tokens
      ),
    })
  }

  scoredSeed.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    return a.entry.item.name.localeCompare(b.entry.item.name)
  })

  const seedMatches: LocalSearchHit[] = []
  for (let i = 0; i < scoredSeed.length && seedMatches.length < remaining; i++) {
    const it = scoredSeed[i].entry.item
    if (seenIds.has(it.id)) continue
    const normCode = it.code ? normalizeBarcode(it.code) : ''
    if (normCode && seenBarcodes.has(normCode)) continue
    seenIds.add(it.id)
    if (normCode) seenBarcodes.add(normCode)
    seedMatches.push({
      item: seedItemToFoodItem(it),
      source: 'seed',
      usageCount: 0,
    })
  }

  return [...sortedPrimary, ...seedMatches]
}

/**
 * Explicit online Open Food Facts search (only triggered on Enter or "Search Online" click).
 */
export async function searchOnlineOpenFoodFacts(
  query: string,
  limit = 15
): Promise<OnlineSearchHit[]> {
  const trimmed = query.trim()
  if (!trimmed) return []

  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 8500)
  try {
    const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
      trimmed
    )}&search_simple=1&action=process&json=1&page_size=${limit}&fields=code,product_name,product_name_de,brands,nutriments,serving_size,serving_quantity`
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
    if (!res.ok) return []
    const json = (await res.json()) as { products?: OffV2Product[] }
    const products = Array.isArray(json?.products) ? json.products : []

    const results: OnlineSearchHit[] = []
    for (const p of products) {
      const code = p.code ? normalizeBarcode(p.code) : ''
      if (!code || !p.nutriments) continue
      const name = (p.product_name_de || p.product_name || '').trim()
      if (!name) continue
      const { item, plausibility } = mapOffV2ProductToFoodItem(code, p)
      results.push({
        item,
        needsVerification: plausibility.needsVerification,
        expectedKcal: plausibility.expectedKcal,
      })
    }
    return results
  } catch {
    return []
  } finally {
    window.clearTimeout(timer)
  }
}

// ============================================================================
// Optional Gemini 2.5 Flash Nutrition Label OCR
// ============================================================================

async function fileToBase64(file: File): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result ?? '')
      const commaIdx = result.indexOf(',')
      const base64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : result
      resolve({ base64, mimeType: file.type || 'image/jpeg' })
    }
    reader.onerror = () => reject(new Error('Failed to read image file'))
    reader.readAsDataURL(file)
  })
}

const OCR_GEMINI_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-flash-latest',
  'gemini-2.5-flash',
] as const

export async function extractNutritionLabelWithGemini(
  imageFile: File,
  apiKey: string
): Promise<GeminiLabelExtraction> {
  const key = apiKey.trim()
  if (!key) {
    throw new Error('Missing Gemini API key')
  }

  const { base64, mimeType } = await fileToBase64(imageFile)

  const prompt =
    'Extract the nutrition facts PER 100g (or per 100ml) from this product/nutrition label photo. ' +
    'Return ONLY a strict JSON object with keys: ' +
    '{"name": string, "brand": string, "kcal": number, "p": number, "c": number, "f": number, "serving": number|null}. ' +
    'p = protein g per 100g, c = carbs g per 100g, f = fat g per 100g, serving = serving size in grams if shown (otherwise null). ' +
    'Use 0 if a macro is not readable. No markdown, no explanation.'

  let res: Response | null = null
  for (const model of OCR_GEMINI_MODELS) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      key
    )}`
    res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              { inline_data: { mime_type: mimeType, data: base64 } },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
        },
      }),
    })
    if (res.ok || res.status !== 404) {
      break
    }
  }

  if (!res || !res.ok) {
    throw new Error(`Gemini API error (${res?.status ?? 0})`)
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
  }
  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? ''
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim()

  const parsed = JSON.parse(cleaned) as Partial<GeminiLabelExtraction>
  const toNum = (v: unknown) => {
    const n = Number(v)
    return Number.isFinite(n) && n >= 0 ? n : 0
  }

  const p = Number(toNum(parsed.p).toFixed(1))
  const c = Number(toNum(parsed.c).toFixed(1))
  const f = Number(toNum(parsed.f).toFixed(1))
  const kcalRaw = Math.round(toNum(parsed.kcal))
  const kcal = kcalRaw > 0 ? kcalRaw : Math.round(4 * p + 4 * c + 9 * f)
  const servingVal = toNum(parsed.serving)

  return {
    name: typeof parsed.name === 'string' ? parsed.name.trim() : '',
    brand: typeof parsed.brand === 'string' ? parsed.brand.trim() : '',
    kcal,
    p,
    c,
    f,
    serving: servingVal > 0 ? Math.round(servingVal) : undefined,
  }
}
