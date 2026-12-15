import { translateMicroText } from './microTexts'
import type { AppLanguage, MuscleGroup } from '../types/hypertrophy'
import { RU_DICT, TR_DICT, translateDynamicEn } from './ruTrDictionaries'

export const LANG_STORAGE_KEY = 'hypertrophy_os_lang'

export const LANGUAGE_OPTIONS: ReadonlyArray<{
  id: AppLanguage
  short: string
  native: string
  locale: 'en-US' | 'de-DE' | 'ru-RU' | 'tr-TR'
}> = [
  { id: 'en', short: 'EN', native: 'English', locale: 'en-US' },
  { id: 'de', short: 'DE', native: 'Deutsch', locale: 'de-DE' },
  { id: 'ru', short: 'RU', native: 'Русский', locale: 'ru-RU' },
  { id: 'tr', short: 'TR', native: 'Türkçe', locale: 'tr-TR' },
]

export function getLocaleForLanguage(lang: AppLanguage): 'de-DE' | 'en-US' | 'ru-RU' | 'tr-TR' {
  switch (lang) {
    case 'de':
      return 'de-DE'
    case 'ru':
      return 'ru-RU'
    case 'tr':
      return 'tr-TR'
    default:
      return 'en-US'
  }
}

export function readStoredLanguage(): AppLanguage {
  try {
    const v = window.localStorage.getItem(LANG_STORAGE_KEY)
    if (v === 'en' || v === 'de' || v === 'ru' || v === 'tr') return v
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

const MUSCLE_RU: Record<MuscleGroup, string> = {
  Brust: 'Грудь',
  Rücken: 'Спина',
  'Schultern (Vorne)': 'Передние дельты',
  'Schultern (Seite)': 'Средние дельты',
  'Schultern (Hinten)': 'Задние дельты',
  Bizeps: 'Бицепс',
  Trizeps: 'Трицепс',
  Quads: 'Квадрицепс',
  Hamstrings: 'Бицепс бедра',
  Glutes: 'Ягодицы',
  Waden: 'Икры',
  Core: 'Кор',
}

const MUSCLE_TR: Record<MuscleGroup, string> = {
  Brust: 'Göğüs',
  Rücken: 'Sırt',
  'Schultern (Vorne)': 'Ön Omuz',
  'Schultern (Seite)': 'Yan Omuz',
  'Schultern (Hinten)': 'Arka Omuz',
  Bizeps: 'Biceps',
  Trizeps: 'Triceps',
  Quads: 'Ön Bacak',
  Hamstrings: 'Arka Bacak',
  Glutes: 'Kalça',
  Waden: 'Kalf',
  Core: 'Karın / Core',
}

export function translateMuscle(muscle: MuscleGroup, lang: AppLanguage): string {
  if (lang === 'de') return muscle
  if (lang === 'ru') return MUSCLE_RU[muscle] ?? MUSCLE_EN[muscle] ?? muscle
  if (lang === 'tr') return MUSCLE_TR[muscle] ?? MUSCLE_EN[muscle] ?? muscle
  return MUSCLE_EN[muscle] ?? muscle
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

const MICRO_RU: Record<string, string> = {
  caffeine_mg: 'Кофеин',
  fiber_g: 'Клетчатка',
  sodium_mg: 'Натрий',
  potassium_mg: 'Калий',
  magnesium_mg: 'Магний',
  iron_mg: 'Железо',
  zinc_mg: 'Цинк',
  vitamin_d_ug: 'Витамин D',
  vitamin_b12_ug: 'Витамин B12',
  vitamin_c_mg: 'Витамин C',
}

const MICRO_TR: Record<string, string> = {
  caffeine_mg: 'Kafein',
  fiber_g: 'Lif',
  sodium_mg: 'Sodyum',
  potassium_mg: 'Potasyum',
  magnesium_mg: 'Magnezyum',
  iron_mg: 'Demir',
  zinc_mg: 'Çinko',
  vitamin_d_ug: 'D Vitamini',
  vitamin_b12_ug: 'B12 Vitamini',
  vitamin_c_mg: 'C Vitamini',
}

export function translateMicroLabel(key: string, deLabel: string, lang: AppLanguage): string {
  if (lang === 'de') return deLabel
  if (lang === 'ru') return MICRO_RU[key] ?? MICRO_EN[key] ?? deLabel
  if (lang === 'tr') return MICRO_TR[key] ?? MICRO_EN[key] ?? deLabel
  return MICRO_EN[key] ?? deLabel
}

export function pickText(lang: AppLanguage, de: string, en: string): string {
  if (lang === 'de') return de
  if (lang === 'ru') return RU_DICT[en] ?? translateDynamicEn('ru', en) ?? translateMicroText('ru', en) ?? en
  if (lang === 'tr') return TR_DICT[en] ?? translateDynamicEn('tr', en) ?? translateMicroText('tr', en) ?? en
  return en
}
