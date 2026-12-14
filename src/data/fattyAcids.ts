import type { FoodLogEntry } from '../types/nutrition'

export type FattyAcidKey =
  | 'mufa_g'
  | 'pufa_g'
  | 'omega3_ala_g'
  | 'omega3_epa_dha_mg'
  | 'omega6_g'

export interface FattyAcidDef {
  key: FattyAcidKey
  labelDe: string
  labelEn: string
  rangeHintDe: string
  rangeHintEn: string
  unit: string
  target: number
  decimals: 0 | 1 | 2
  functionDe: string
  functionEn: string
  sourcesDe: string
  sourcesEn: string
}

export const FATTY_ACID_DEFS: FattyAcidDef[] = [
  {
    key: 'mufa_g',
    labelDe: 'Einfach ungesättigt (MUFA)',
    labelEn: 'Monounsaturated (MUFA)',
    rangeHintDe: 'ca. 25–35 g/Tag',
    rangeHintEn: 'approx. 25–35 g/day',
    unit: 'g',
    target: 30,
    decimals: 1,
    functionDe: 'Herz-Kreislauf-Schutz, Insulinsensitivität & hormonelle Basisversorgung.',
    functionEn: 'Cardiovascular health, insulin sensitivity & baseline hormone support.',
    sourcesDe: 'Olivenöl, Rapsöl, Avocados, Mandeln, Cashews, Macadamia',
    sourcesEn: 'Olive oil, rapeseed oil, avocados, almonds, cashews, macadamias',
  },
  {
    key: 'pufa_g',
    labelDe: 'Mehrfach ungesättigt (PUFA)',
    labelEn: 'Polyunsaturated (PUFA)',
    rangeHintDe: 'ca. 15–25 g/Tag',
    rangeHintEn: 'approx. 15–25 g/day',
    unit: 'g',
    target: 20,
    decimals: 1,
    functionDe: 'Essentielle Fettsäuren (Omega-3 & Omega-6) für Zellmembranen & Regeneration.',
    functionEn: 'Essential fatty acids (Omega-3 & Omega-6) for cell membranes & recovery.',
    sourcesDe: 'Leinöl, Walnüsse, Chiasamen, fetter Seefisch, Kürbiskerne',
    sourcesEn: 'Flaxseed oil, walnuts, chia seeds, fatty sea fish, pumpkin seeds',
  },
  {
    key: 'omega3_ala_g',
    labelDe: 'Omega-3 (ALA)',
    labelEn: 'Omega-3 (ALA)',
    rangeHintDe: 'mind. ca. 1,5 g/Tag',
    rangeHintEn: 'min. ~1.5 g/day',
    unit: 'g',
    target: 1.5,
    decimals: 2,
    functionDe: 'Pflanzliche essentielle Omega-3-Fettsäure, wirkt entzündungsregulierend.',
    functionEn: 'Plant-based essential Omega-3 supporting inflammation balance.',
    sourcesDe: '1 EL Leinöl, Chiasamen, Walnüsse, Hanfsamen, Rapsöl',
    sourcesEn: '1 tbsp flaxseed oil, chia seeds, walnuts, hemp seeds, rapeseed oil',
  },
  {
    key: 'omega3_epa_dha_mg',
    labelDe: 'Omega-3 (EPA / DHA)',
    labelEn: 'Omega-3 (EPA / DHA)',
    rangeHintDe: 'ideal ~250 mg/Tag',
    rangeHintEn: 'ideal ~250 mg/day',
    unit: 'mg',
    target: 250,
    decimals: 0,
    functionDe: 'Direkt bioaktive Omega-3-Fettsäuren für Gehirn, Herz, Gelenke & Regeneration.',
    functionEn: 'Bioactive Omega-3 fatty acids for brain, heart, joints & recovery.',
    sourcesDe: 'Lachs, Makrele, Hering (1–2×/Woche) oder Algenöl / Fischöl',
    sourcesEn: 'Salmon, mackerel, herring (1–2×/week) or algae oil / fish oil',
  },
  {
    key: 'omega6_g',
    labelDe: 'Omega-6',
    labelEn: 'Omega-6',
    rangeHintDe: 'Verhältnis max. 5:1 zu Omega-3',
    rangeHintEn: 'ideal ratio max. 5:1 vs Omega-3',
    unit: 'g',
    target: 10,
    decimals: 1,
    functionDe: 'Meist automatisch reichlich gedeckt — wichtig ist ein Verhältnis von max. 5:1 zu Omega-3.',
    functionEn: 'Usually covered automatically — keep Omega-6 to Omega-3 ratio at or below 5:1.',
    sourcesDe: 'Sonnenblumenöl, Nüsse, Samen, Geflügel, Eier, Vollkorn',
    sourcesEn: 'Sunflower oil, nuts, seeds, poultry, eggs, whole grains',
  },
]

export interface DailyFattyAcidSummary {
  values: Record<FattyAcidKey, number>
  totalOmega3G: number
  omega6To3Ratio: number | null
}

function roundTo(val: number, decimals: 0 | 1 | 2): number {
  const factor = decimals === 0 ? 1 : decimals === 1 ? 10 : 100
  return Math.round(val * factor) / factor
}

/**
 * Computes daily fatty-acid totals (MUFA, PUFA, Omega-3 ALA, Omega-3 EPA/DHA, Omega-6)
 * plus the live Omega-6 : Omega-3 ratio.
 * Uses explicit values from USDA / Open Food Facts / seeds whenever present, and falls back
 * to food-category-aware estimates from logged `fat_g` when labels omit fatty-acid breakdown.
 */
export function computeDailyFattyAcids(entries: FoodLogEntry[]): DailyFattyAcidSummary {
  const raw: Record<FattyAcidKey, number> = {
    mufa_g: 0,
    pufa_g: 0,
    omega3_ala_g: 0,
    omega3_epa_dha_mg: 0,
    omega6_g: 0,
  }

  for (const entry of entries) {
    const n = entry.computed_nutrients
    const ext = n.extended_micros ?? {}
    const hasExplicitFatBreakdown =
      (ext.mufa_g ?? 0) > 0 ||
      (ext.pufa_g ?? 0) > 0 ||
      (ext.omega3_ala_g ?? 0) > 0 ||
      (ext.omega3_epa_dha_mg ?? 0) > 0 ||
      (ext.omega6_g ?? 0) > 0

    if (hasExplicitFatBreakdown) {
      raw.mufa_g += ext.mufa_g ?? 0
      raw.pufa_g += ext.pufa_g ?? 0
      raw.omega3_ala_g += ext.omega3_ala_g ?? 0
      raw.omega3_epa_dha_mg += ext.omega3_epa_dha_mg ?? 0
      raw.omega6_g += ext.omega6_g ?? 0
      continue
    }

    if (n.fat_g <= 0) continue

    const name = entry.name.toLowerCase()
    const fat = n.fat_g

    if (/lachs|salmon|makrele|mackerel|hering|herring|sardin|forelle|trout|algenöl|algae|fischöl|fish\s*oil|omega[\s-]?3/.test(name)) {
      raw.mufa_g += fat * 0.36
      raw.pufa_g += fat * 0.34
      raw.omega3_ala_g += fat * 0.02
      raw.omega3_epa_dha_mg += fat * 150
      raw.omega6_g += fat * 0.09
    } else if (/leinöl|leinsamen|flax|chia/.test(name)) {
      raw.mufa_g += fat * 0.18
      raw.pufa_g += fat * 0.72
      raw.omega3_ala_g += fat * 0.56
      raw.omega6_g += fat * 0.16
    } else if (/walnuss|walnüsse|walnut/.test(name)) {
      raw.mufa_g += fat * 0.15
      raw.pufa_g += fat * 0.72
      raw.omega3_ala_g += fat * 0.14
      raw.omega6_g += fat * 0.58
    } else if (/olivenöl|olive|avocado|mandel|almond|cashew|macadamia|haselnuss|hazelnut|rapsöl|rapeseed|canola/.test(name)) {
      const isRapeseed = /rapsöl|rapeseed|canola/.test(name)
      raw.mufa_g += fat * 0.68
      raw.pufa_g += fat * (isRapeseed ? 0.28 : 0.14)
      raw.omega3_ala_g += fat * (isRapeseed ? 0.09 : 0.01)
      raw.omega6_g += fat * (isRapeseed ? 0.19 : 0.13)
    } else if (/sonnenblumen|sunflower|erdnuss|peanut|kürbiskern|sesam|maisöl|sojaöl/.test(name)) {
      raw.mufa_g += fat * 0.34
      raw.pufa_g += fat * 0.52
      raw.omega3_ala_g += fat * 0.01
      raw.omega6_g += fat * 0.50
    } else if (/quark|käse|cheese|gouda|milch|milk|butter|joghurt|yogurt|skyr|whey|rind|beef/.test(name)) {
      raw.mufa_g += fat * 0.28
      raw.pufa_g += fat * 0.05
      raw.omega3_ala_g += fat * 0.01
      raw.omega6_g += fat * 0.04
    } else {
      // Balanced mixed dietary fat estimate (e.g. chicken, eggs, oats, packaged snacks)
      raw.mufa_g += fat * 0.38
      raw.pufa_g += fat * 0.18
      raw.omega3_ala_g += fat * 0.015
      raw.omega6_g += fat * 0.16
    }
  }

  const values: Record<FattyAcidKey, number> = {
    mufa_g: roundTo(raw.mufa_g, 1),
    pufa_g: roundTo(raw.pufa_g, 1),
    omega3_ala_g: roundTo(raw.omega3_ala_g, 2),
    omega3_epa_dha_mg: roundTo(raw.omega3_epa_dha_mg, 0),
    omega6_g: roundTo(raw.omega6_g, 1),
  }

  const totalOmega3G = values.omega3_ala_g + values.omega3_epa_dha_mg / 1000
  const omega6To3Ratio =
    totalOmega3G >= 0.05 && values.omega6_g > 0
      ? Math.round((values.omega6_g / totalOmega3G) * 10) / 10
      : null

  return { values, totalOmega3G, omega6To3Ratio }
}
