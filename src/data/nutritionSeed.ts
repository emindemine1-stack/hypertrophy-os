import type {
  FoodItem,
  FoodLogEntry,
  NutrientProfile,
  NutritionState,
  WeightLog,
} from '../types/nutrition'
import { computeAdaptiveExpenditure, recomputeWeightTrends, scaleNutrients } from '../utils/nutritionEngine'

export function getTodayIso(): string {
  const n = new Date()
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`
}

function isoDaysAgo(daysAgo: number): string {
  const d = new Date(Date.now() - daysAgo * 86400000)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// ============================================================================
// Hybrid Seed Catalog: USDA Foundation Foods (analytical) + DACH OFF (branded)
// All nutrient values strictly normalized per 100g!
// ============================================================================

export const SEED_FOOD_ITEMS: FoodItem[] = [
  // --- USDA Foundation Foods / SR Legacy (analytical, CC0) ---
  {
    id: 'usda_chicken_breast',
    name: 'Hähnchenbrust (gegart)',
    fdc_id: 171477,
    default_grams: 180,
    serving_hint: '1 Portion ≈ 180 g',
    cached_at: 1734000000000,
    nutrients_per_100g: {
      kcal: 165, protein_g: 31.0, carbs_g: 0, fat_g: 3.6,
      fiber_g: 0, sodium_mg: 74, potassium_mg: 256, magnesium_mg: 29,
      iron_mg: 1.0, zinc_mg: 1.0, vitamin_d_ug: 0.1, vitamin_b12_ug: 0.3, vitamin_c_mg: 0,
      extended_micros: {
        vitamin_b3_mg: 13.7, vitamin_b5_mg: 1.0, vitamin_b6_mg: 0.6, choline_mg: 85,
        phosphorus_mg: 228, selenium_ug: 27.6, carnitine_mg: 3.9, taurine_mg: 18,
        mufa_g: 1.2, pufa_g: 0.8, omega3_ala_g: 0.03, omega3_epa_dha_mg: 35, omega6_g: 0.6,
      },
      data_source: 'analytical', source_label: 'USDA Foundation Foods (CC0)',
    },
  },
  {
    id: 'usda_salmon',
    name: 'Lachsfilet (gegart)',
    fdc_id: 175168,
    default_grams: 160,
    serving_hint: '1 Filet ≈ 160 g',
    cached_at: 1734000000000,
    nutrients_per_100g: {
      kcal: 206, protein_g: 22.1, carbs_g: 0, fat_g: 12.4,
      fiber_g: 0, sodium_mg: 61, potassium_mg: 384, magnesium_mg: 30,
      iron_mg: 0.3, zinc_mg: 0.4, vitamin_d_ug: 13.1, vitamin_b12_ug: 2.8, vitamin_c_mg: 0,
      extended_micros: {
        vitamin_b1_mg: 0.23, vitamin_b2_mg: 0.14, vitamin_b3_mg: 8.0, vitamin_b5_mg: 1.5,
        vitamin_b6_mg: 0.64, vitamin_e_mg: 1.1, choline_mg: 90, phosphorus_mg: 252,
        selenium_ug: 41.4, iodine_ug: 34, taurine_mg: 130,
        mufa_g: 4.4, pufa_g: 4.4, omega3_ala_g: 0.15, omega3_epa_dha_mg: 1820, omega6_g: 1.1,
      },
      data_source: 'analytical', source_label: 'USDA Foundation Foods (CC0)',
    },
  },
  {
    id: 'usda_basmati_cooked',
    name: 'Basmatireis (gekocht)',
    fdc_id: 169757,
    default_grams: 220,
    serving_hint: '1 Schale ≈ 220 g',
    cached_at: 1734000000000,
    nutrients_per_100g: {
      kcal: 130, protein_g: 2.7, carbs_g: 28.2, fat_g: 0.3,
      fiber_g: 0.4, sodium_mg: 1, potassium_mg: 35, magnesium_mg: 12,
      iron_mg: 0.2, zinc_mg: 0.5, vitamin_d_ug: 0, vitamin_b12_ug: 0, vitamin_c_mg: 0,
      extended_micros: { manganese_mg: 0.47, phosphorus_mg: 43, selenium_ug: 7.5 },
      data_source: 'analytical', source_label: 'USDA SR Legacy (CC0)',
    },
  },
  {
    id: 'usda_broccoli',
    name: 'Brokkoli (gedämpft)',
    fdc_id: 170379,
    default_grams: 150,
    serving_hint: '1 Portion ≈ 150 g',
    cached_at: 1734000000000,
    nutrients_per_100g: {
      kcal: 35, protein_g: 2.4, carbs_g: 7.2, fat_g: 0.4,
      fiber_g: 3.3, sodium_mg: 41, potassium_mg: 293, magnesium_mg: 21,
      iron_mg: 0.7, zinc_mg: 0.5, vitamin_d_ug: 0, vitamin_b12_ug: 0, vitamin_c_mg: 64.9,
      extended_micros: {
        vitamin_b9_ug: 108, vitamin_k_ug: 141, vitamin_e_mg: 1.5, beta_carotene_mg: 0.93,
        calcium_mg: 40, phosphorus_mg: 67, chromium_ug: 11, glutathione_mg: 9,
      },
      data_source: 'analytical', source_label: 'USDA Foundation Foods (CC0)',
    },
  },
  {
    id: 'usda_sweet_potato',
    name: 'Süßkartoffel (gebacken)',
    fdc_id: 168483,
    default_grams: 220,
    serving_hint: '1 mittelgroß ≈ 220 g',
    cached_at: 1734000000000,
    nutrients_per_100g: {
      kcal: 90, protein_g: 2.0, carbs_g: 20.7, fat_g: 0.1,
      fiber_g: 3.3, sodium_mg: 36, potassium_mg: 475, magnesium_mg: 27,
      iron_mg: 0.7, zinc_mg: 0.3, vitamin_d_ug: 0, vitamin_b12_ug: 0, vitamin_c_mg: 19.6,
      extended_micros: {
        beta_carotene_mg: 11.5, vitamin_b5_mg: 0.88, vitamin_b6_mg: 0.29,
        manganese_mg: 0.5, calcium_mg: 38, phosphorus_mg: 54,
      },
      data_source: 'analytical', source_label: 'USDA Foundation Foods (CC0)',
    },
  },
  {
    id: 'usda_spinach',
    name: 'Blattspinat (frisch)',
    fdc_id: 168462,
    default_grams: 80,
    cached_at: 1734000000000,
    nutrients_per_100g: {
      kcal: 23, protein_g: 2.9, carbs_g: 3.6, fat_g: 0.4,
      fiber_g: 2.2, sodium_mg: 79, potassium_mg: 558, magnesium_mg: 79,
      iron_mg: 2.7, zinc_mg: 0.5, vitamin_d_ug: 0, vitamin_b12_ug: 0, vitamin_c_mg: 28.1,
      extended_micros: {
        vitamin_b9_ug: 194, vitamin_k_ug: 483, vitamin_e_mg: 2.0, beta_carotene_mg: 5.6,
        calcium_mg: 99, manganese_mg: 0.9, glutathione_mg: 11,
      },
      data_source: 'analytical', source_label: 'USDA Foundation Foods (CC0)',
    },
  },
  {
    id: 'usda_banana',
    name: 'Banane',
    fdc_id: 173944,
    default_grams: 120,
    serving_hint: '1 Stück ≈ 120 g',
    cached_at: 1734000000000,
    nutrients_per_100g: {
      kcal: 89, protein_g: 1.1, carbs_g: 22.8, fat_g: 0.3,
      fiber_g: 2.6, sodium_mg: 1, potassium_mg: 358, magnesium_mg: 27,
      iron_mg: 0.3, zinc_mg: 0.2, vitamin_d_ug: 0, vitamin_b12_ug: 0, vitamin_c_mg: 8.7,
      extended_micros: { vitamin_b6_mg: 0.37, manganese_mg: 0.27, silicon_mg: 4.8 },
      data_source: 'analytical', source_label: 'USDA Foundation Foods (CC0)',
    },
  },
  {
    id: 'usda_eggs',
    name: 'Hühnerei (Vollei)',
    fdc_id: 748967,
    default_grams: 120,
    serving_hint: '2 Eier ≈ 120 g',
    cached_at: 1734000000000,
    nutrients_per_100g: {
      kcal: 143, protein_g: 12.6, carbs_g: 0.7, fat_g: 9.5,
      fiber_g: 0, sodium_mg: 142, potassium_mg: 138, magnesium_mg: 12,
      iron_mg: 1.8, zinc_mg: 1.3, vitamin_d_ug: 2.0, vitamin_b12_ug: 0.9, vitamin_c_mg: 0,
      extended_micros: {
        vitamin_b2_mg: 0.46, vitamin_b5_mg: 1.5, vitamin_h_ug: 20, vitamin_b9_ug: 47,
        choline_mg: 294, vitamin_e_mg: 1.05, calcium_mg: 56, phosphorus_mg: 198,
        selenium_ug: 30.7, iodine_ug: 49,
        mufa_g: 3.7, pufa_g: 1.9, omega3_ala_g: 0.04, omega3_epa_dha_mg: 62, omega6_g: 1.5,
      },
      data_source: 'analytical', source_label: 'USDA Foundation Foods (CC0)',
    },
  },
  {
    id: 'usda_toast_bread',
    name: 'Toastbrot (Weizen/Vollkorn)',
    fdc_id: 172687,
    default_grams: 56,
    serving_hint: '2 Scheiben ≈ 56 g',
    cached_at: 1734000000000,
    nutrients_per_100g: {
      kcal: 265, protein_g: 9.4, carbs_g: 49.0, fat_g: 3.4,
      fiber_g: 4.5, sodium_mg: 460, potassium_mg: 175, magnesium_mg: 48,
      iron_mg: 2.6, zinc_mg: 1.2, vitamin_d_ug: 0, vitamin_b12_ug: 0, vitamin_c_mg: 0,
      data_source: 'analytical', source_label: 'USDA SR Legacy (CC0)',
    },
  },
  {
    id: 'usda_gouda',
    name: 'Gouda (jung, 48 % Fett i. Tr.)',
    fdc_id: 170897,
    barcode: '4000417025005',
    default_grams: 30,
    serving_hint: '1 Scheibe ≈ 30 g',
    cached_at: 1734000000000,
    nutrients_per_100g: {
      kcal: 356, protein_g: 24.9, carbs_g: 2.2, fat_g: 27.4,
      fiber_g: 0, sodium_mg: 819, potassium_mg: 121, magnesium_mg: 29,
      iron_mg: 0.2, zinc_mg: 3.9, vitamin_d_ug: 0.5, vitamin_b12_ug: 1.5, vitamin_c_mg: 0,
      data_source: 'analytical', source_label: 'USDA SR Legacy (CC0)',
    },
  },
  {
    id: 'usda_flat_white',
    name: 'Flat White (Doppelter Espresso + Vollmilch)',
    default_grams: 180,
    serving_hint: '1 Tasse ≈ 180 ml',
    cached_at: 1734000000000,
    nutrients_per_100g: {
      kcal: 49, protein_g: 2.6, carbs_g: 3.8, fat_g: 2.6,
      fiber_g: 0, sodium_mg: 35, potassium_mg: 145, magnesium_mg: 14,
      iron_mg: 0.05, zinc_mg: 0.3, vitamin_d_ug: 0.05, vitamin_b12_ug: 0.35, vitamin_c_mg: 0,
      caffeine_mg: 72,
      data_source: 'calculated', source_label: 'USDA Kombi (Espresso + 140ml Milch)',
    },
  },
  {
    id: 'caffeine_espresso',
    name: 'Espresso',
    default_grams: 30,
    serving_hint: '1 Shot (30 ml · 65 mg Koffein)',
    cached_at: 1734000000000,
    nutrients_per_100g: {
      kcal: 9, protein_g: 0.1, carbs_g: 1.7, fat_g: 0.2,
      fiber_g: 0, sodium_mg: 14, potassium_mg: 115, magnesium_mg: 80,
      iron_mg: 0.1, zinc_mg: 0.1, vitamin_d_ug: 0, vitamin_b12_ug: 0, vitamin_c_mg: 0,
      caffeine_mg: 217,
      data_source: 'analytical', source_label: 'USDA SR Legacy (CC0)',
    },
  },
  {
    id: 'caffeine_coffee',
    name: 'Kaffee / Americano',
    default_grams: 250,
    serving_hint: '1 Tasse (250 ml · 95 mg Koffein)',
    cached_at: 1734000000000,
    nutrients_per_100g: {
      kcal: 1, protein_g: 0.1, carbs_g: 0, fat_g: 0,
      fiber_g: 0, sodium_mg: 2, potassium_mg: 49, magnesium_mg: 3,
      iron_mg: 0, zinc_mg: 0, vitamin_d_ug: 0, vitamin_b12_ug: 0, vitamin_c_mg: 0,
      caffeine_mg: 38,
      data_source: 'analytical', source_label: 'USDA SR Legacy (CC0)',
    },
  },
  {
    id: 'caffeine_energy',
    name: 'Energy Drink Zero',
    default_grams: 500,
    serving_hint: '1 Dose (500 ml · 160 mg Koffein)',
    cached_at: 1734000000000,
    nutrients_per_100g: {
      kcal: 2, protein_g: 0, carbs_g: 0.5, fat_g: 0,
      fiber_g: 0, sodium_mg: 75, potassium_mg: 0, magnesium_mg: 0,
      iron_mg: 0, zinc_mg: 0, vitamin_d_ug: 0, vitamin_b12_ug: 2.5, vitamin_c_mg: 0,
      caffeine_mg: 32,
      extended_micros: {
        vitamin_b2_mg: 0.7,
        vitamin_b3_mg: 8.5,
        vitamin_b5_mg: 4.2,
        vitamin_b6_mg: 0.8,
        taurine_mg: 400,
      },
      data_source: 'branded', source_label: 'Standard Energy (32 mg/100 ml)',
    },
  },
  {
    id: 'caffeine_preworkout',
    name: 'Pre-Workout / Booster',
    default_grams: 15,
    serving_hint: '1 Scoop (15 g · 200 mg Koffein)',
    cached_at: 1734000000000,
    nutrients_per_100g: {
      kcal: 67, protein_g: 0, carbs_g: 13.3, fat_g: 0,
      fiber_g: 0, sodium_mg: 500, potassium_mg: 0, magnesium_mg: 0,
      iron_mg: 0, zinc_mg: 0, vitamin_d_ug: 0, vitamin_b12_ug: 0, vitamin_c_mg: 0,
      caffeine_mg: 1334,
      data_source: 'calculated', source_label: 'Standard Pre-Workout (200 mg/Scoop)',
    },
  },

  // --- Open Food Facts (DACH/EU Branded Products, cached) ---
  {
    id: 'off_magerquark',
    name: 'Speisequark Magerstufe',
    brand: 'Milbona / Ja!',
    barcode: '4008400404127',
    default_grams: 250,
    serving_hint: '½ Becher = 250 g',
    cached_at: 1734000000000,
    nutrients_per_100g: {
      kcal: 68, protein_g: 12.2, carbs_g: 4.1, fat_g: 0.3,
      fiber_g: 0, sodium_mg: 40, potassium_mg: 140, magnesium_mg: 12,
      iron_mg: 0.2, zinc_mg: 0.6, vitamin_d_ug: 0, vitamin_b12_ug: 0.8, vitamin_c_mg: 0,
      data_source: 'branded', source_label: 'Open Food Facts v3 (DACH)',
    },
  },
  {
    id: 'off_oats',
    name: 'Haferflocken Kernig',
    brand: 'Kölln',
    barcode: '4056489123456',
    default_grams: 60,
    serving_hint: '1 Portion = 60 g',
    cached_at: 1734000000000,
    nutrients_per_100g: {
      kcal: 372, protein_g: 13.5, carbs_g: 58.7, fat_g: 7.0,
      fiber_g: 10.0, sodium_mg: 7, potassium_mg: 397, magnesium_mg: 139,
      iron_mg: 5.4, zinc_mg: 4.1, vitamin_d_ug: 0, vitamin_b12_ug: 0, vitamin_c_mg: 0,
      data_source: 'branded', source_label: 'Open Food Facts v3 (DACH)',
    },
  },
  {
    id: 'off_whey_iso',
    name: 'Designer Whey Isolate (Vanille)',
    brand: 'ESN',
    barcode: '4260123456789',
    default_grams: 30,
    serving_hint: '1 Scoop = 30 g',
    cached_at: 1734000000000,
    nutrients_per_100g: {
      kcal: 374, protein_g: 84.0, carbs_g: 4.2, fat_g: 1.8,
      fiber_g: 0.5, sodium_mg: 220, potassium_mg: 480, magnesium_mg: 55,
      iron_mg: 0.8, zinc_mg: 0.9, vitamin_d_ug: 0, vitamin_b12_ug: 1.2, vitamin_c_mg: 0,
      data_source: 'branded', source_label: 'Open Food Facts v3 (DACH)',
    },
  },
  {
    id: 'preset_intra_workout',
    name: 'Intra-Workout (6 g EAAs + 25 g Maltodextrin)',
    brand: 'Hypertrophy Preset',
    default_grams: 31,
    serving_hint: '1 Shaker (750 ml Wasser)',
    cached_at: 1734000000000,
    nutrients_per_100g: {
      kcal: 400, protein_g: 19.4, carbs_g: 80.6, fat_g: 0,
      fiber_g: 0, sodium_mg: 1290, potassium_mg: 484, magnesium_mg: 194,
      iron_mg: 0, zinc_mg: 0, vitamin_d_ug: 0, vitamin_b12_ug: 0, vitamin_c_mg: 0,
      data_source: 'calculated', source_label: 'Intra-Workout Preset',
    },
  },
]

// Seed 16 realistic days of scale noise + intake so EWMA trend & Adaptive TDEE work live!
export function createSeedWeightLogs(): WeightLog[] {
  const rawSeries: [number, number, number | undefined][] = [
    // [daysAgo, scaleWeightKg, loggedKcal] — includes realistic water/sodium fluctuations & 1 unlogged day!
    [15, 83.2, 2320],
    [14, 83.5, 2280],
    [13, 83.0, 2350],
    [12, 82.8, 2240],
    [11, 83.3, 2590], // Slight overshoot day — adherence-neutral!
    [10, 82.9, undefined], // Missed logging day — no punishment!
    [9, 82.7, 2310],
    [8, 82.5, 2290],
    [7, 82.9, 2340],
    [6, 82.4, 2260],
    [5, 82.2, 2300],
    [4, 82.5, 2310],
    [3, 82.1, 2270],
    [2, 82.3, 2290],
    [1, 81.9, 2280],
    [0, 82.0, undefined],
  ]

  const logs: WeightLog[] = rawSeries.map(([daysAgo, scale, kcal], idx) => ({
    id: `wlog_seed_${idx}`,
    date: isoDaysAgo(daysAgo),
    scale_weight_kg: scale,
    trend_weight_kg: scale,
    logged_kcal: kcal,
    timestamp: Date.now() - daysAgo * 86400000,
  }))

  return recomputeWeightTrends(logs)
}

export function createSeedTodayLogs(): FoodLogEntry[] {
  const today = getTodayIso()
  const quark = SEED_FOOD_ITEMS.find((f) => f.id === 'off_magerquark')!
  const oats = SEED_FOOD_ITEMS.find((f) => f.id === 'off_oats')!
  const banana = SEED_FOOD_ITEMS.find((f) => f.id === 'usda_banana')!
  const chicken = SEED_FOOD_ITEMS.find((f) => f.id === 'usda_chicken_breast')!
  const rice = SEED_FOOD_ITEMS.find((f) => f.id === 'usda_basmati_cooked')!
  const broc = SEED_FOOD_ITEMS.find((f) => f.id === 'usda_broccoli')!

  const make = (
    id: string,
    item: FoodItem,
    grams: number,
    slot: FoodLogEntry['meal_slot'],
    mode: FoodLogEntry['input_mode'],
    hoursAgo: number
  ): FoodLogEntry => ({
    id,
    date: today,
    timestamp: Date.now() - hoursAgo * 3600000,
    meal_slot: slot,
    food_item_id: item.id,
    name: item.name,
    grams,
    input_mode: mode,
    computed_nutrients: scaleNutrients(item.nutrients_per_100g, grams),
  })

  return [
    make('fl_1', quark, 250, 'fruehstueck', 'barcode', 5),
    make('fl_2', oats, 60, 'fruehstueck', 'barcode', 5),
    make('fl_3', banana, 120, 'fruehstueck', 'nlp', 5),
    make('fl_4', chicken, 200, 'mittag', 'photo', 2),
    make('fl_5', rice, 240, 'mittag', 'photo', 2),
    make('fl_6', broc, 160, 'mittag', 'photo', 2),
  ]
}

export const MICRONUTRIENT_TARGETS: {
  key: keyof Pick<
    NutrientProfile,
    | 'caffeine_mg'
    | 'fiber_g'
    | 'sodium_mg'
    | 'potassium_mg'
    | 'magnesium_mg'
    | 'iron_mg'
    | 'zinc_mg'
    | 'vitamin_d_ug'
    | 'vitamin_b12_ug'
    | 'vitamin_c_mg'
  >
  label: string
  unit: string
  target: number
}[] = [
  { key: 'caffeine_mg', label: 'Koffein', unit: 'mg', target: 400 },
  { key: 'fiber_g', label: 'Ballaststoffe', unit: 'g', target: 32 },
  { key: 'potassium_mg', label: 'Kalium', unit: 'mg', target: 3400 },
  { key: 'sodium_mg', label: 'Natrium', unit: 'mg', target: 2300 },
  { key: 'magnesium_mg', label: 'Magnesium', unit: 'mg', target: 400 },
  { key: 'iron_mg', label: 'Eisen', unit: 'mg', target: 10 },
  { key: 'zinc_mg', label: 'Zink', unit: 'mg', target: 11 },
  { key: 'vitamin_d_ug', label: 'Vitamin D', unit: 'µg', target: 20 },
  { key: 'vitamin_b12_ug', label: 'Vitamin B12', unit: 'µg', target: 4 },
  { key: 'vitamin_c_mg', label: 'Vitamin C', unit: 'mg', target: 110 },
]

export function createInitialNutritionState(): NutritionState {
  const weightLogs = createSeedWeightLogs()
  const baseExp = computeAdaptiveExpenditure({
    weightLogs,
    heightCm: 180,
    age: 28,
    sex: 'male',
    neatFactor: 1.28,
    trainingFactor: 0.24,
    targetGoal: 'cut',
    targetRatePctPerWeek: -0.5,
    existingCheckins: [
      {
        id: 'chk_seed_1',
        date: isoDaysAgo(7),
        previous_tdee_kcal: 2740,
        new_tdee_kcal: 2785,
        tdee_delta_kcal: 45,
        previous_target_kcal: 2290,
        new_target_kcal: 2335,
        trend_weight_kg: 82.8,
        weekly_rate_kg: -0.42,
        logged_days_count: 6,
        note: 'Adherence-neutraler Check-in: 1 nicht geloggter Tag ignoriert, echte Ist-Daten verarbeitet.',
      },
    ],
  })

  return {
    food_cache: [...SEED_FOOD_ITEMS],
    food_logs: createSeedTodayLogs(),
    weight_logs: weightLogs,
    expenditure: baseExp,
    nlp_cache: {},
    off_write_queue: [],
  }
}
