import { createContext, useContext } from 'react'
import type { AppLanguage } from '../types/hypertrophy'

export interface LanguageContextValue {
  lang: AppLanguage
  locale: 'de-DE' | 'en-US' | 'ru-RU' | 'tr-TR'
  setLang: (lang: AppLanguage) => void
  tr: (de: string, en: string) => string
}

export const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  locale: 'en-US',
  setLang: () => undefined,
  tr: (_de, en) => en,
})

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext)
}
