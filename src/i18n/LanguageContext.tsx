import { createContext, useContext } from 'react'
import type { AppLanguage } from '../types/hypertrophy'

export interface LanguageContextValue {
  lang: AppLanguage
  locale: 'de-DE' | 'en-US'
  setLang: (lang: AppLanguage) => void
  tr: (de: string, en: string) => string
}

export const LanguageContext = createContext<LanguageContextValue>({
  lang: 'de',
  locale: 'de-DE',
  setLang: () => undefined,
  tr: (de) => de,
})

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext)
}
