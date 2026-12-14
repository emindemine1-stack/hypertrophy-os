import type { FoodItem, FoodLogEntry, MealSlot } from '../types/nutrition'

export interface SuppStackItem {
  id: string
  name: string
  brand?: string
  grams: number
  kcal: number
  p: number
  c: number
  f: number
}

const STORAGE_KEY = 'dailySuppStack'

function round1(val: number): number {
  return Math.round(val * 10) / 10
}

export function loadDailySuppStack(): SuppStackItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (item): item is SuppStackItem =>
          item &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          typeof item.name === 'string' &&
          typeof item.grams === 'number' &&
          typeof item.kcal === 'number' &&
          typeof item.p === 'number' &&
          typeof item.c === 'number' &&
          typeof item.f === 'number'
      )
      .map((item) => ({
        id: item.id,
        name: item.name,
        brand: typeof item.brand === 'string' && item.brand.trim() ? item.brand.trim() : undefined,
        grams: Math.max(0.1, round1(item.grams)),
        kcal: Math.max(0, Math.round(item.kcal)),
        p: Math.max(0, round1(item.p)),
        c: Math.max(0, round1(item.c)),
        f: Math.max(0, round1(item.f)),
      }))
  } catch {
    return []
  }
}

export function saveDailySuppStack(items: SuppStackItem[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  } catch {
    // Ignore storage quota errors
  }
}

export function createSuppStackItemFromFood(item: FoodItem): SuppStackItem {
  const grams =
    typeof item.serving_grams === 'number' && item.serving_grams > 0
      ? round1(item.serving_grams)
      : item.is_supplement
        ? 30
        : Math.max(1, Math.round(item.default_grams || 30))
  const factor = grams / 100
  const n = item.nutrients_per_100g
  return {
    id: `ss_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: item.name,
    brand: item.brand,
    grams,
    kcal: Math.round(n.kcal * factor),
    p: round1(n.protein_g * factor),
    c: round1(n.carbs_g * factor),
    f: round1(n.fat_g * factor),
  }
}

export function rescaleSuppStackItem(item: SuppStackItem, nextGrams: number): SuppStackItem {
  const safeGrams = Math.max(0.1, round1(nextGrams))
  if (item.grams <= 0) {
    return { ...item, grams: safeGrams }
  }
  const ratio = safeGrams / item.grams
  return {
    ...item,
    grams: safeGrams,
    kcal: Math.max(0, Math.round(item.kcal * ratio)),
    p: Math.max(0, round1(item.p * ratio)),
    c: Math.max(0, round1(item.c * ratio)),
    f: Math.max(0, round1(item.f * ratio)),
  }
}

export function sumSuppStack(items: SuppStackItem[]): {
  kcal: number
  p: number
  c: number
  f: number
} {
  return items.reduce(
    (acc, item) => ({
      kcal: acc.kcal + Math.round(item.kcal),
      p: round1(acc.p + item.p),
      c: round1(acc.c + item.c),
      f: round1(acc.f + item.f),
    }),
    { kcal: 0, p: 0, c: 0, f: 0 }
  )
}

export function buildSuppStackLogEntries(
  items: SuppStackItem[],
  dateIso: string,
  mealSlot: MealSlot = 'snack'
): FoodLogEntry[] {
  const now = Date.now()
  return items.map((item, idx) => ({
    id: `fl_stack_${now.toString(36)}_${idx}`,
    date: dateIso,
    timestamp: now + idx,
    meal_slot: mealSlot,
    food_item_id: `supp_stack_${item.id}`,
    name: item.brand ? `${item.name} (${item.brand})` : item.name,
    grams: item.grams,
    display_amount: `${item.grams} g`,
    input_mode: 'preset',
    computed_nutrients: {
      kcal: Math.round(item.kcal),
      protein_g: round1(item.p),
      carbs_g: round1(item.c),
      fat_g: round1(item.f),
      fiber_g: 0,
      sodium_mg: 0,
      potassium_mg: 0,
      magnesium_mg: 0,
      iron_mg: 0,
      zinc_mg: 0,
      vitamin_d_ug: 0,
      vitamin_b12_ug: 0,
      vitamin_c_mg: 0,
      data_source: 'user_custom',
      source_label: 'Daily Supp Stack',
    },
  }))
}
