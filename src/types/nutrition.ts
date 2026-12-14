// ============================================================================
// HYPERTROPHY OS — Food, Micronutrient & Adaptive Energy Expenditure Schema
// ============================================================================

export type DataQualitySource = 'analytical' | 'branded' | 'calculated' | 'user_custom'

export type MealSlot = 'fruehstueck' | 'mittag' | 'abend' | 'snack' | 'intra_workout'

export type FoodInputMode = 'barcode' | 'ocr' | 'nlp' | 'photo' | 'preset' | 'manual'

export type ExtendedMicroKey =
  // Vitamine (additional beyond B12, C, D)
  | 'vitamin_b1_mg'
  | 'vitamin_b2_mg'
  | 'vitamin_b3_mg'
  | 'vitamin_b5_mg'
  | 'vitamin_b6_mg'
  | 'vitamin_h_ug'
  | 'vitamin_b9_ug'
  | 'choline_mg'
  | 'vitamin_e_mg'
  | 'vitamin_k_ug'
  | 'vitamin_p_mg'
  | 'inositol_mg'
  | 'beta_carotene_mg'
  // Mineralstoffe (additional beyond Eisen, Kalium, Magnesium, Natrium, Zink)
  | 'boron_mg'
  | 'calcium_mg'
  | 'chloride_mg'
  | 'chromium_ug'
  | 'fluoride_mg'
  | 'iodine_ug'
  | 'manganese_mg'
  | 'molybdenum_ug'
  | 'phosphorus_mg'
  | 'selenium_ug'
  | 'silicon_mg'
  // Essentielle Aminosäuren
  | 'leucine_g'
  | 'isoleucine_g'
  | 'valine_g'
  | 'lysine_g'
  | 'methionine_g'
  | 'phenylalanine_g'
  | 'threonine_g'
  | 'tryptophan_g'
  | 'histidine_g'
  // Nicht-essentielle / bedingt essentielle Aminosäuren
  | 'l_alanyl_l_glutamine_g'
  | 'arginine_g'
  | 'asparagine_g'
  | 'carnitine_mg'
  | 'cysteine_g'
  | 'glutamic_acid_g'
  | 'glutamine_g'
  | 'glutathione_mg'
  | 'glycine_g'
  | 'hydroxyproline_g'
  | 'ornithine_mg'
  | 'taurine_mg'
  | 'tyrosine_g'
  // Fettsäuren (MUFA, PUFA, Omega-3 ALA & EPA/DHA, Omega-6)
  | 'mufa_g'
  | 'pufa_g'
  | 'omega3_ala_g'
  | 'omega3_epa_dha_mg'
  | 'omega6_g'

export interface NutrientProfile {
  // Core Macros (always normalized per 100g on FoodItem, scaled on FoodLogEntry)
  kcal: number
  protein_g: number
  carbs_g: number
  fat_g: number

  // Key Micronutrients & Fiber
  fiber_g: number
  sodium_mg: number
  potassium_mg: number
  magnesium_mg: number
  iron_mg: number
  zinc_mg: number
  vitamin_d_ug: number
  vitamin_b12_ug: number
  vitamin_c_mg: number
  caffeine_mg?: number

  // Extended Micronutrients (Vitamins, Minerals, Amino Acids)
  extended_micros?: Partial<Record<ExtendedMicroKey, number>>

  // Provenance & Quality Tag
  data_source: DataQualitySource
  source_label: string
}

export type ServingUnit = 'g' | 'ml' | 'capsule' | 'tablet' | 'scoop' | 'piece'

export interface FoodItem {
  id: string
  name: string
  brand?: string
  barcode?: string
  fdc_id?: number
  default_grams: number
  serving_hint?: string // Secondary visual cue only; grams remain primary
  serving_unit?: ServingUnit
  serving_grams?: number // Weight/volume in g/ml of 1 unit (e.g. 0.8g per capsule, 30g per scoop, 60g per bar)
  default_servings?: number // Default count in serving_unit (e.g. 1 capsule, 2 tablets, 500 ml)
  is_supplement?: boolean
  nutrients_per_100g: NutrientProfile
  cached_at: number
}

export interface FoodLogEntry {
  id: string
  date: string // YYYY-MM-DD
  timestamp: number
  meal_slot: MealSlot
  food_item_id: string
  name: string
  grams: number
  display_amount?: string // e.g. "2 Kapseln", "500 ml", "1 Riegel (60 g)"
  input_mode: FoodInputMode
  computed_nutrients: NutrientProfile
}

export interface WeightLog {
  id: string
  date: string // YYYY-MM-DD
  scale_weight_kg: number
  trend_weight_kg: number // EWMA smoothed signal
  logged_kcal?: number
  timestamp: number
}

export interface WeeklyCheckIn {
  id: string
  date: string
  previous_tdee_kcal: number
  new_tdee_kcal: number
  tdee_delta_kcal: number
  previous_target_kcal: number
  new_target_kcal: number
  trend_weight_kg: number
  weekly_rate_kg: number
  logged_days_count: number
  note: string
}

export type ExpenditureGoal = 'cut' | 'maintain' | 'bulk'

export interface EnergyExpenditureState {
  // Initial baseline parameters (separate NEAT vs resistance training factors)
  initial_bmr_kcal: number
  neat_factor: number // e.g. 1.25 (daily non-exercise activity)
  training_factor: number // e.g. 0.22 (resistance training expenditure)
  height_cm: number
  age: number
  sex: 'male' | 'female'

  // Live adaptive state
  current_tdee_kcal: number
  trend_weight_kg: number
  weekly_rate_kg: number
  data_days_count: number
  is_adaptive_active: boolean // true once >= 14 days of data
  sustained_deficit_kcal: number // positive = daily deficit, used for gentle workout readiness cue

  // Goal & Protected Targets
  target_goal: ExpenditureGoal
  target_rate_pct_per_week: number // e.g. -0.5% cut, 0% maintain, +0.25% bulk
  target_kcal: number
  target_protein_g: number
  target_fat_g: number
  target_carbs_g: number
  fat_floor_protected: boolean
  protein_protected: boolean

  // Adherence-neutral check-in history
  last_checkin_date: string | null
  weekly_checkins: WeeklyCheckIn[]
}

// --- Multi-Modal Review & Offline Queue Types ---

export interface PrepSauceAlternative {
  id: string
  label: string
  extra_kcal: number
  extra_fat_g: number
  extra_carbs_g: number
  extra_sodium_mg: number
}

export interface ReviewFoodDraft {
  draft_id: string
  food_item: FoodItem
  grams: number
  confidence?: number // 0..100 for AI photo / NLP estimates
  input_mode: FoodInputMode
  prep_alternatives?: PrepSauceAlternative[]
  selected_prep_id?: string
  plausibility_note?: string
  needs_verification?: boolean
  expected_kcal?: number
}

export interface OfflineContributionJob {
  id: string
  barcode: string
  product_name: string
  nutrients_per_100g: NutrientProfile
  created_at: number
  retry_count: number
  next_retry_at: number
  status: 'queued' | 'synced'
}

export interface NutritionState {
  food_cache: FoodItem[]
  food_logs: FoodLogEntry[]
  weight_logs: WeightLog[]
  expenditure: EnergyExpenditureState
  nlp_cache: Record<string, { etag: string; items: ReviewFoodDraft[]; cached_at: number }>
  off_write_queue: OfflineContributionJob[]
  usda_api_key?: string
}
