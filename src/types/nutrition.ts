// ============================================================================
// HYPERTROPHY OS — Food, Micronutrient & Adaptive Energy Expenditure Schema
// ============================================================================

export type DataQualitySource = 'analytical' | 'branded' | 'calculated' | 'user_custom'

export type MealSlot = 'fruehstueck' | 'mittag' | 'abend' | 'snack' | 'intra_workout'

export type FoodInputMode = 'barcode' | 'ocr' | 'nlp' | 'photo' | 'preset' | 'manual'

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

  // Provenance & Quality Tag
  data_source: DataQualitySource
  source_label: string
}

export interface FoodItem {
  id: string
  name: string
  brand?: string
  barcode?: string
  fdc_id?: number
  default_grams: number
  serving_hint?: string // Secondary visual cue only; grams remain primary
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
