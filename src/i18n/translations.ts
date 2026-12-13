import type { AppLanguage, MuscleGroup } from '../types/hypertrophy'

export const LANG_STORAGE_KEY = 'hypertrophy_os_lang'

export function readStoredLanguage(): AppLanguage {
  try {
    const v = window.localStorage.getItem(LANG_STORAGE_KEY)
    if (v === 'en' || v === 'de') return v
  } catch {
    // ignore storage errors
  }
  return 'en'
}

export function writeStoredLanguage(lang: AppLanguage): void {
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang)
  } catch {
    // ignore
  }
}

const MUSCLE_EN: Record<MuscleGroup, string> = {
  Brust: 'Chest',
  Rücken: 'Back',
  'Schultern (Vorne)': 'Front Delts',
  'Schultern (Seite)': 'Side Delts',
  'Schultern (Hinten)': 'Rear Delts',
  Bizeps: 'Biceps',
  Trizeps: 'Triceps',
  Quads: 'Quads',
  Hamstrings: 'Hamstrings',
  Glutes: 'Glutes',
  Waden: 'Calves',
  Core: 'Core',
}

export function translateMuscle(muscle: MuscleGroup, lang: AppLanguage): string {
  return lang === 'en' ? (MUSCLE_EN[muscle] ?? muscle) : muscle
}

const MICRO_EN: Record<string, string> = {
  caffeine_mg: 'Caffeine',
  fiber_g: 'Fiber',
  sodium_mg: 'Sodium',
  potassium_mg: 'Potassium',
  magnesium_mg: 'Magnesium',
  iron_mg: 'Iron',
  zinc_mg: 'Zinc',
  vitamin_d_ug: 'Vitamin D',
  vitamin_b12_ug: 'Vitamin B12',
  vitamin_c_mg: 'Vitamin C',
}

export function translateMicroLabel(key: string, deLabel: string, lang: AppLanguage): string {
  return lang === 'en' ? (MICRO_EN[key] ?? deLabel) : deLabel
}

export function pickText(lang: AppLanguage, de: string, en: string): string {
  return lang === 'en' ? en : de
}
