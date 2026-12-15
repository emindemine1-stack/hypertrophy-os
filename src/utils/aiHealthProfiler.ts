// ============================================================================
// HYPERTROPHY OS — AI Health & Healthmaxxing Onboarding Profiler
// Uses Gemini Flash when an API key is available, and seamlessly falls back
// to an evidence-based multi-condition built-in engine so first-time users
// get immediate, safe, medically responsible calorie & micronutrient
// customization even before setting up an API key.
// ============================================================================

import { MICRONUTRIENT_TARGETS } from '../data/nutritionSeed'
import type { AppLanguage, BiologicalSex } from '../types/hypertrophy'
import type { PersonalNutritionGoal } from '../types/personal'
import {
  clampMicroOverride,
  CORE_MICRO_KEYS,
  sanitizeHealthProfile,
  type CoreMicroKey,
  type HealthCustomizationProfile,
} from './healthProfileStore'
import { computeAutoWaterTargetMl } from './waterStore'

export interface HealthProfileAnalysisInput {
  userMessage: string
  age: number
  sex: BiologicalSex
  weightKg: number
  heightCm: number
  goal: PersonalNutritionGoal
  lang: AppLanguage
  apiKey?: string
}

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models'
const HEALTH_MODELS = ['gemini-2.5-flash', 'gemini-flash-latest'] as const

const BASELINE_MICROS: Record<CoreMicroKey, number> = Object.fromEntries(
  MICRONUTRIENT_TARGETS.map((m) => [m.key, m.target])
) as Record<CoreMicroKey, number>

function getDefaultDisclaimer(lang: AppLanguage, isSeriousCondition: boolean): string {
  if (isSeriousCondition) {
    if (lang === 'de') {
      return 'Wichtiger medizinischer Hinweis: Bei schweren Erkrankungen (z. B. Krebs/Therapie) oder Medikamenten ersetzt diese Anpassung keine ärztliche oder onkologische Ernährungsberatung. Bitte stimme Kalorien, Eiweiß und insbesondere Supplemente/Antioxidantien immer mit deinem behandelnden Ärzteteam ab.'
    }
    if (lang === 'ru') {
      return 'Важное медицинское примечание: при серьезных заболеваниях (например, онкологии) или приеме лекарств эти ориентиры не заменяют консультацию врача. Обязательно согласуйте калории, белок и особенно добавки/антиоксиданты с лечащим врачом.'
    }
    if (lang === 'tr') {
      return 'Önemli tıbbi uyarı: Ciddi hastalıklarda (ör. kanser/tedavi) veya ilaç kullanımında bu hedefler doktor veya onkoloji diyetisyeni yerine geçmez. Kalori, protein ve özellikle takviyeleri/antioksidanları mutlaka doktorunuzla onaylayın.'
    }
    return 'Important medical notice: For serious conditions (e.g. cancer/active therapy) or medications, these targets do not replace medical or oncology nutrition care. Always clear calorie, protein, and especially supplement/antioxidant targets with your treating physician.'
  }

  if (lang === 'de') {
    return 'Hinweis: Diese Richtwerte dienen der allgemeinen Orientierung (Healthmaxxing) und ersetzen keine ärztliche Diagnose oder individuelle Ernährungsberatung.'
  }
  if (lang === 'ru') {
    return 'Примечание: эти значения носят ориентировочный характер и не заменяют медицинскую диагностику или консультацию врача.'
  }
  if (lang === 'tr') {
    return 'Not: Bu hedefler genel sağlık optimizasyonu (healthmaxxing) içindir; tıbbi tanı veya doktor tavsiyesi yerine geçmez.'
  }
  return 'Notice: These targets are general health-optimization guidelines and do not replace medical diagnosis or individualized clinical nutrition advice.'
}

interface BuiltinConditionRule {
  id: string
  regex: RegExp
  serious?: boolean
  kcalDelta: number
  preventDeficit?: boolean
  forceSurplus?: boolean
  proteinPerKg?: number
  waterBonusMl?: number
  micros: Partial<Record<CoreMicroKey, number>>
  tag: Record<AppLanguage, string>
  note: Record<AppLanguage, string>
}

const BUILTIN_RULES: BuiltinConditionRule[] = [
  {
    id: 'oncology',
    regex:
      /\b(krebs|cancer|chemo|tumor|onkolog|bestrahl|karzinom|leukäm|leukem|lymphom|рак|химио|опухол|онколог|kanser|kemoterapi|tümör|onkoloj)/i,
    serious: true,
    kcalDelta: 200,
    preventDeficit: true,
    proteinPerKg: 1.6,
    waterBonusMl: 500,
    micros: {
      vitamin_d_ug: 25,
      vitamin_b12_ug: 5,
      zinc_mg: 12,
      magnesium_mg: 420,
      caffeine_mg: 200,
    },
    tag: {
      de: 'Gewichts- & Muskelschutz',
      en: 'Weight & Muscle Protection',
      ru: 'Защита веса и мышц',
      tr: 'Kilo & Kas Koruması',
    },
    note: {
      de: 'Bei Krebserkrankung/Therapie vermeiden wir ein Kaloriendefizit (+200 kcal Puffer), priorisieren Muskelerhalt (Protein) sowie sanfte Mikronährstoff-Deckung (Vit D, B12, Zink, Magnesium) ohne Hochdosis-Antioxidantien.',
      en: 'During cancer/therapy we avoid a calorie deficit (+200 kcal buffer), prioritize muscle preservation (protein) and gentle micronutrient coverage (Vit D, B12, Zinc, Magnesium) without megadose antioxidants.',
      ru: 'При онкологии/терапии мы избегаем дефицита (+200 ккал буфер), делаем упор на сохранение мышц (белок) и мягкое покрытие микронутриентов (Vit D, B12, цинк, магний) без мегадоз антиоксидантов.',
      tr: 'Kanser/tedavi sürecinde kalori açığından kaçınıyoruz (+200 kcal tampon), kas korumasını (protein) ve yüksek doz antioksidan olmadan dengeli mikro besinleri (Vit D, B12, Çinko, Magnezyum) önceliklendiriyoruz.',
    },
  },
  {
    id: 'injury',
    regex:
      /\b(verletz|injury|knie|knee|schulter|shoulder|rücken|back\s*pain|bandscheib|herniat|op\b|operation|surgery|reha|sehne|tendon|bänder|ligament|bruch|fracture|травм|колен|спин|операц|плеч|sakat|diz|omuz|bel|ameliyat|kırık)/i,
    kcalDelta: 100,
    preventDeficit: true,
    proteinPerKg: 2.0,
    micros: {
      vitamin_c_mg: 200,
      zinc_mg: 14,
      vitamin_d_ug: 30,
      magnesium_mg: 450,
    },
    tag: {
      de: 'Gewebe- & Reha-Support',
      en: 'Tissue & Rehab Support',
      ru: 'Поддержка восстановления',
      tr: 'Doku & İyileşme Desteği',
    },
    note: {
      de: 'Für schnellere Heilung bei Verletzungen/OP: kein starkes Defizit, erhöhtes Protein sowie mehr Vitamin C (Kollagensynthese), Zink, Vitamin D und Magnesium.',
      en: 'To support injury/surgery healing: no aggressive deficit, elevated protein, plus higher Vitamin C (collagen synthesis), Zinc, Vitamin D, and Magnesium.',
      ru: 'Для ускорения заживления: без жесткого дефицита, повышенный белок, а также больше витамина C (синтез коллагена), цинка, витамина D и магния.',
      tr: 'Sakatlık/ameliyat iyileşmesi için: sert kalori açığı yok, yüksek protein ve daha fazla C vitamini (kolajen), Çinko, D vitamini ve Magnezyum.',
    },
  },
  {
    id: 'iron',
    regex: /\b(eisen|anämie|anemia|ferritin|iron\s*defic|желез|анем|ферритин|demir|anemi)/i,
    kcalDelta: 0,
    micros: {
      iron_mg: 18,
      vitamin_c_mg: 200,
      vitamin_b12_ug: 6,
      caffeine_mg: 200,
    },
    tag: {
      de: 'Eisen + Vit C Fokus',
      en: 'Iron + Vit C Focus',
      ru: 'Фокус: Железо + Вит C',
      tr: 'Demir + C Vitamini',
    },
    note: {
      de: 'Eisen-Ziel erhöht (18 mg) und mit Vitamin C (200 mg) kombiniert für bessere Aufnahme; Koffein-Limit auf 200 mg gesenkt.',
      en: 'Iron target raised (18 mg) paired with Vitamin C (200 mg) for better absorption; caffeine limit lowered to 200 mg.',
      ru: 'Цель по железу повышена (18 мг) в паре с витамином C (200 мг) для лучшего усвоения; лимит кофеина снижен до 200 мг.',
      tr: 'Demir hedefi artırıldı (18 mg) ve emilim için C vitamini (200 mg) ile desteklendi; kafein sınırı 200 mg’a düşürüldü.',
    },
  },
  {
    id: 'vitd',
    regex:
      /\b(vitamin\s*d|vit\s*d|vit-d|sonnenmangel|wintermüdig|müdigkeit|fatigue|устал|витамин\s*d|d\s*vitamin|yorgun)/i,
    kcalDelta: 0,
    micros: {
      vitamin_d_ug: 40,
      magnesium_mg: 450,
    },
    tag: {
      de: 'Vitamin D + Mg Boost',
      en: 'Vitamin D + Mg Boost',
      ru: 'Буст: Витамин D + Mg',
      tr: 'D Vitamini + Mg',
    },
    note: {
      de: 'Vitamin D auf 40 µg und Magnesium (Kofaktor) auf 450 mg angehoben.',
      en: 'Vitamin D raised to 40 µg alongside Magnesium (cofactor) at 450 mg.',
      ru: 'Витамин D повышен до 40 мкг вместе с магнием (кофактор) до 450 мг.',
      tr: 'D vitamini 40 µg ve kofaktör Magnezyum 450 mg seviyesine çıkarıldı.',
    },
  },
  {
    id: 'vegan',
    regex: /\b(vegan|vegetar|pflanzlich|plant.?based|веган|вегетар|bitkisel)/i,
    kcalDelta: 0,
    micros: {
      vitamin_b12_ug: 8,
      iron_mg: 15,
      zinc_mg: 14,
      vitamin_d_ug: 30,
      fiber_g: 38,
    },
    tag: {
      de: 'Plant-Based Mikros',
      en: 'Plant-Based Micros',
      ru: 'Растительный профиль',
      tr: 'Bitkisel Mikro Hedefleri',
    },
    note: {
      de: 'Bei pflanzlicher Ernährung werden B12, Eisen, Zink und Vitamin D besonders im Blick behalten.',
      en: 'For plant-based nutrition, B12, Iron, Zinc, and Vitamin D targets are prioritized.',
      ru: 'При растительном питании приоритет отдан B12, железу, цинку и витамину D.',
      tr: 'Bitkisel beslenmede B12, Demir, Çinko ve D vitamini hedefleri öne çıkarıldı.',
    },
  },
  {
    id: 'hypertension',
    regex:
      /\b(blutdruck|hyperton|herz|heart|blood\s*pressure|hypertension|давлен|гипертон|сердц|tansiyon|kalp)/i,
    serious: true,
    kcalDelta: 0,
    micros: {
      sodium_mg: 1600,
      potassium_mg: 4200,
      magnesium_mg: 450,
      fiber_g: 38,
      caffeine_mg: 150,
    },
    tag: {
      de: 'Natrium ↓ / Kalium ↑',
      en: 'Sodium ↓ / Potassium ↑',
      ru: 'Натрий ↓ / Калий ↑',
      tr: 'Sodyum ↓ / Potasyum ↑',
    },
    note: {
      de: 'Herz-Kreislauf-Fokus: Natrium-Limit auf 1600 mg gesenkt, Kalium, Magnesium und Ballaststoffe erhöht, Koffein moderat (150 mg).',
      en: 'Cardiovascular focus: Sodium capped at 1600 mg, Potassium, Magnesium & Fiber increased, caffeine moderated (150 mg).',
      ru: 'Фокус на сосуды: натрий снижен до 1600 мг, повышены калий, магний и клетчатка, кофеин ограничен (150 мг).',
      tr: 'Kalp-damar odağı: Sodyum 1600 mg ile sınırlandırıldı, Potasyum, Magnezyum ve Lif artırıldı, kafein 150 mg’a çekildi.',
    },
  },
  {
    id: 'diabetes',
    regex: /\b(diabet|blutzucker|insulin|pcos|blood\s*sugar|диабет|инсулин|сахар|diyabet|şeker)/i,
    serious: true,
    kcalDelta: 0,
    micros: {
      fiber_g: 40,
      magnesium_mg: 450,
      zinc_mg: 14,
      vitamin_d_ug: 30,
    },
    tag: {
      de: 'Blutzucker & Ballaststoffe',
      en: 'Blood Sugar & Fiber',
      ru: 'Сахар и клетчатка',
      tr: 'Kan Şekeri & Lif',
    },
    note: {
      de: 'Ballaststoffe (40 g), Magnesium und Zink erhöht zur Unterstützung stabiler Blutzuckerwerte.',
      en: 'Fiber (40 g), Magnesium, and Zinc raised to support steady blood-glucose control.',
      ru: 'Повышены клетчатка (40 г), магний и цинк для поддержки стабильного уровня сахара.',
      tr: 'Dengeli kan şekeri desteği için Lif (40 g), Magnezyum ve Çinko hedefleri artırıldı.',
    },
  },
  {
    id: 'thyroid',
    regex: /\b(schilddrüs|hashimoto|thyroid|hypothy|щитовид|гипотир|tiroid)/i,
    serious: true,
    kcalDelta: 0,
    micros: {
      vitamin_d_ug: 35,
      zinc_mg: 14,
      iron_mg: 15,
      vitamin_b12_ug: 6,
      magnesium_mg: 420,
    },
    tag: {
      de: 'Schilddrüsen-Mikros',
      en: 'Thyroid Micros',
      ru: 'Поддержка щитовидки',
      tr: 'Tiroid Mikro Desteği',
    },
    note: {
      de: 'Fokus auf Vitamin D, Zink, Eisen und B12 als wichtige Mikronährstoffe für die Schilddrüse.',
      en: 'Focused on Vitamin D, Zinc, Iron, and B12 as key micronutrients supporting thyroid health.',
      ru: 'Фокус на витамин D, цинк, железо и B12 для поддержки щитовидной железы.',
      tr: 'Tiroid sağlığı için önemli olan D vitamini, Çinko, Demir ve B12 hedefleri güçlendirildi.',
    },
  },
  {
    id: 'stress_sleep',
    regex: /\b(stress|schlaf|sleep|insomni|cortisol|burnout|angst|anxiety|стресс|сон|бессон|stres|uyku)/i,
    kcalDelta: 0,
    micros: {
      magnesium_mg: 480,
      vitamin_c_mg: 200,
      vitamin_b12_ug: 6,
      caffeine_mg: 150,
    },
    tag: {
      de: 'Schlaf & Stress-Reset',
      en: 'Sleep & Stress Reset',
      ru: 'Сон и антистресс',
      tr: 'Uyku & Stres Dengesi',
    },
    note: {
      de: 'Magnesium (480 mg) erhöht und Koffein-Limit auf 150 mg gesenkt für bessere Regeneration & Schlafqualität.',
      en: 'Magnesium raised (480 mg) and caffeine limit lowered to 150 mg for deeper recovery and sleep.',
      ru: 'Магний повышен (480 мг), лимит кофеина снижен до 150 мг для лучшего сна и восстановления.',
      tr: 'Daha iyi uyku ve toparlanma için Magnezyum 480 mg’a çıkarıldı, kafein 150 mg ile sınırlandırıldı.',
    },
  },
  {
    id: 'pregnancy',
    regex: /\b(schwanger|stillzeit|stillend|pregnan|breastfeed|беремен|кормл|hamile|emzir)/i,
    serious: true,
    kcalDelta: 250,
    forceSurplus: true,
    waterBonusMl: 500,
    micros: {
      iron_mg: 18,
      vitamin_d_ug: 25,
      vitamin_b12_ug: 6,
      magnesium_mg: 400,
      caffeine_mg: 150,
    },
    tag: {
      de: 'Schwangerschafts-Schutz',
      en: 'Prenatal Protection',
      ru: 'Защита при беременности',
      tr: 'Hamilelik Koruması',
    },
    note: {
      de: 'Kein Defizit (+250 kcal), Fokus auf Eisen, Vitamin D, B12, Hydratation und strenges Koffein-Limit (150 mg).',
      en: 'No deficit (+250 kcal), focused on Iron, Vitamin D, B12, hydration, and strict caffeine limit (150 mg).',
      ru: 'Без дефицита (+250 ккал), фокус на железо, витамин D, B12, воду и строгий лимит кофеина (150 мг).',
      tr: 'Kalori açığı yok (+250 kcal); Demir, D vitamini, B12, su ve sıkı kafein sınırı (150 mg) öncelikli.',
    },
  },
]

function buildBuiltinHealthProfile(input: HealthProfileAnalysisInput): HealthCustomizationProfile {
  const { userMessage, goal, weightKg, lang } = input
  const matched = BUILTIN_RULES.filter((r) => r.regex.test(userMessage))

  const mergedMicros: Partial<Record<CoreMicroKey, number>> = {}
  const tags: string[] = []
  const notes: string[] = []
  let kcalDelta = 0
  let preventDeficit = false
  let forceSurplus = false
  let isSerious = false
  let proteinPerKg: number | undefined
  let waterBonusMl = 0

  if (matched.length === 0) {
    // General Healthmaxxing baseline when no specific condition keyword matched
    mergedMicros.fiber_g = 36
    mergedMicros.magnesium_mg = 440
    mergedMicros.vitamin_d_ug = 30
    mergedMicros.vitamin_c_mg = 180
    mergedMicros.potassium_mg = 3800
    tags.push(
      lang === 'de'
        ? 'Healthmaxxing Basis'
        : lang === 'ru'
          ? 'База Healthmaxxing'
          : lang === 'tr'
            ? 'Healthmaxxing Temel'
            : 'Healthmaxxing Baseline',
      'Vit D · Mg · Fiber ↑'
    )
    notes.push(
      lang === 'de'
        ? 'Wir haben deine Angaben gespeichert und deine täglichen Mikronährstoff-Ziele (Vitamin D, Magnesium, Vitamin C, Kalium & Ballaststoffe) sanft für allgemeine Gesundheit & Langlebigkeit optimiert.'
        : lang === 'ru'
          ? 'Мы сохранили ваши заметки и мягко оптимизировали дневные цели по микронутриентам (витамин D, магний, витамин C, калий и клетчатка) для общего здоровья.'
          : lang === 'tr'
            ? 'Notlarınızı kaydettik ve günlük mikro besin hedeflerinizi (D vitamini, Magnezyum, C vitamini, Potasyum ve Lif) genel sağlık için nazikçe optimize ettik.'
            : 'We saved your notes and gently optimized daily micronutrient targets (Vitamin D, Magnesium, Vitamin C, Potassium & Fiber) for general health & longevity.'
    )
  } else {
    for (const rule of matched) {
      if (rule.serious) isSerious = true
      if (rule.preventDeficit) preventDeficit = true
      if (rule.forceSurplus) forceSurplus = true
      if (rule.kcalDelta > kcalDelta) kcalDelta = rule.kcalDelta
      if (rule.waterBonusMl && rule.waterBonusMl > waterBonusMl) waterBonusMl = rule.waterBonusMl
      if (rule.proteinPerKg && (!proteinPerKg || rule.proteinPerKg > proteinPerKg)) {
        proteinPerKg = rule.proteinPerKg
      }
      tags.push(rule.tag[lang])
      notes.push(rule.note[lang])

      for (const [k, v] of Object.entries(rule.micros) as Array<[CoreMicroKey, number]>) {
        const existing = mergedMicros[k]
        if (existing === undefined) {
          mergedMicros[k] = v
        } else if (k === 'caffeine_mg' || k === 'sodium_mg') {
          // For upper limits, keep the more protective (lower) value
          mergedMicros[k] = Math.min(existing, v)
        } else {
          // For beneficial targets, keep the higher value
          mergedMicros[k] = Math.max(existing, v)
        }
      }
    }
  }

  let recommendedGoal: PersonalNutritionGoal | undefined
  if (forceSurplus && goal !== 'surplus') {
    recommendedGoal = 'surplus'
  } else if (preventDeficit && goal === 'deficit') {
    recommendedGoal = 'maintenance'
  }

  const waterTargetMl =
    waterBonusMl > 0
      ? Math.min(5000, computeAutoWaterTargetMl(weightKg) + waterBonusMl)
      : undefined

  const summary = notes.slice(0, 2).join(' ')
  const focusHighlights = tags.slice(0, 5)
  const medicalDisclaimer = getDefaultDisclaimer(lang, isSerious)

  return (
    sanitizeHealthProfile({
      userNotes: userMessage,
      summary,
      kcalDelta,
      recommendedGoal,
      proteinPerKg,
      microTargetOverrides: mergedMicros,
      waterTargetMl,
      focusHighlights,
      medicalDisclaimer,
      source: 'builtin',
      lang,
      translations: { [lang]: { summary, focusHighlights, medicalDisclaimer } },
      updatedAt: new Date().toISOString(),
    }) ?? {
      userNotes: userMessage,
      summary: notes[0] ?? '',
      kcalDelta: 0,
      microTargetOverrides: {},
      focusHighlights: [],
      medicalDisclaimer,
      source: 'builtin',
      lang,
      translations: { [lang]: { summary: notes[0] ?? '', focusHighlights: [], medicalDisclaimer } },
      updatedAt: new Date().toISOString(),
    }
  )
}

function getLangDisplayName(lang: AppLanguage): string {
  return lang === 'de'
    ? 'German'
    : lang === 'ru'
      ? 'Russian'
      : lang === 'tr'
        ? 'Turkish'
        : 'English'
}

export interface HealthQuickChip {
  id: string
  label: string
  text: string
}

const HEALTH_QUICK_CHIP_DEFS: ReadonlyArray<{
  id: string
  label: Record<AppLanguage, string>
  text: Record<AppLanguage, string>
}> = [
  {
    id: 'oncology',
    label: {
      de: 'Krebs / Therapie',
      en: 'Cancer / Therapy',
      ru: 'Онкология / Терапия',
      tr: 'Kanser / Tedavi',
    },
    text: {
      de: 'Ich bin in einer Krebstherapie und möchte mein Gewicht und meine Muskulatur gesund schützen.',
      en: 'I am undergoing cancer therapy and want to protect my weight and muscle mass safely.',
      ru: 'Я прохожу онкотерапию и хочу безопасно сохранить вес и мышцы.',
      tr: 'Kanser tedavisi görüyorum ve kilom ile kas kütlemi güvenli şekilde korumak istiyorum.',
    },
  },
  {
    id: 'injury',
    label: {
      de: 'Verletzung / Reha',
      en: 'Injury / Rehab',
      ru: 'Травма / Реабилитация',
      tr: 'Sakatlık / İyileşme',
    },
    text: {
      de: 'Ich habe eine Verletzung (Knie/Schulter) und bin in der Regeneration.',
      en: 'I have an injury (knee/shoulder) and am currently recovering.',
      ru: 'У меня травма (колено/плечо), сейчас восстанавливаюсь.',
      tr: 'Bir sakatlığım var (diz/omuz) ve şu an iyileşme sürecindeyim.',
    },
  },
  {
    id: 'iron_vitd',
    label: {
      de: 'Eisen / Vit-D Mangel',
      en: 'Iron / Vit-D low',
      ru: 'Низкое железо / Вит-D',
      tr: 'Düşük Demir / D Vit.',
    },
    text: {
      de: 'Ich habe niedrige Eisen- und Vitamin-D-Werte und fühle mich oft müde.',
      en: 'I have low iron and vitamin D levels and often feel fatigued.',
      ru: 'У меня низкий уровень железа и витамина D, часто чувствую усталость.',
      tr: 'Demir ve D vitamini seviyelerim düşük, sık sık yorgun hissediyorum.',
    },
  },
  {
    id: 'stress_sleep',
    label: {
      de: 'Stress / Schlaf',
      en: 'Stress / Sleep',
      ru: 'Стресс / Сон',
      tr: 'Stres / Uyku',
    },
    text: {
      de: 'Ich habe viel Stress im Alltag und schlafe schlecht.',
      en: 'I have high daily stress and poor sleep quality.',
      ru: 'У меня высокий уровень стресса и плохой сон.',
      tr: 'Günlük stresim yüksek ve uyku kalitem düşük.',
    },
  },
  {
    id: 'vegan',
    label: {
      de: 'Vegan / Pflanzlich',
      en: 'Vegan / Plant-based',
      ru: 'Веган / Растительное',
      tr: 'Vegan / Bitkisel',
    },
    text: {
      de: 'Ich ernähre mich vegan / pflanzlich und möchte alle wichtigen Mikros abdecken.',
      en: 'I follow a vegan / plant-based diet and want to cover all key micronutrients.',
      ru: 'Я на растительном питании и хочу закрыть все важные микронутриенты.',
      tr: 'Vegan / bitkisel besleniyorum ve tüm önemli mikro besinleri karşılamak istiyorum.',
    },
  },
]

export function getHealthQuickChips(lang: AppLanguage): HealthQuickChip[] {
  return HEALTH_QUICK_CHIP_DEFS.map((c) => ({
    id: c.id,
    label: c.label[lang],
    text: c.text[lang],
  }))
}

export function localizeQuickChipInput(currentInput: string, targetLang: AppLanguage): string {
  const trimmed = currentInput.trim()
  if (!trimmed) return currentInput
  for (const def of HEALTH_QUICK_CHIP_DEFS) {
    if (Object.values(def.text).some((v) => v.trim() === trimmed)) {
      return def.text[targetLang]
    }
  }
  return currentInput
}

function buildGeminiSystemPrompt(input: HealthProfileAnalysisInput): string {
  const langName = getLangDisplayName(input.lang)

  return `You are a careful, evidence-based clinical nutrition & healthmaxxing onboarding assistant inside a fitness app.
The user is setting up their profile (age ${input.age}, sex ${input.sex}, weight ${input.weightKg} kg, height ${input.heightCm} cm, selected goal: ${input.goal}).
They will share any health conditions, illnesses (e.g., cancer, diabetes, thyroid), injuries, intolerances, or health goals.

Baseline daily micronutrient targets:
${JSON.stringify(BASELINE_MICROS)}

SAFETY & CLINICAL RULES:
1. NEVER recommend extreme or toxic micronutrient megadoses. Stay strictly within physiological daily intake ranges:
   caffeine_mg: 0..400, fiber_g: 15..50, sodium_mg: 1200..3500, potassium_mg: 2000..4700,
   magnesium_mg: 250..550, iron_mg: 8..20, zinc_mg: 8..20, vitamin_d_ug: 15..50,
   vitamin_b12_ug: 3..12, vitamin_c_mg: 90..500.
2. For serious diagnoses like CANCER / CHEMOTHERAPY / ONCOLOGY:
   - NEVER keep an aggressive calorie deficit. Set recommendedGoal to "maintenance" (or "surplus") and kcalDelta to +150 to +250 to protect against unintentional weight/muscle loss.
   - Do NOT recommend megadose antioxidants (keep vitamin_c_mg <= 150).
   - Explicitly warn in medicalDisclaimer that nutrition & supplements must be cleared with the treating oncologist.
3. Only include keys in microTargetOverrides that should genuinely differ from the baseline.
4. CRITICAL LANGUAGE RULE: Respond ONLY in ${langName} (${input.lang.toUpperCase()}). Even if the user writes in English, German, Russian, or Turkish, EVERY string in the JSON ("summary", "focusHighlights", "medicalDisclaimer") MUST be written strictly in natural ${langName}. Never leave English labels or sentences when ${langName} is not English.
5. Return ONLY valid JSON (no markdown fences) matching this exact schema:
{
  "summary": "2-3 concise sentences explaining the tailored calorie & nutrient adjustments in ${langName}",
  "kcalDelta": 0,
  "recommendedGoal": "deficit" | "maintenance" | "surplus" | null,
  "proteinPerKg": 1.8 | null,
  "microTargetOverrides": { "vitamin_d_ug": 30 },
  "waterTargetMl": 2750 | null,
  "focusHighlights": ["short tag 1 in ${langName}", "short tag 2 in ${langName}"],
  "medicalDisclaimer": "clear responsible notice in ${langName}"
}`
}

async function analyzeWithGemini(
  input: HealthProfileAnalysisInput,
  apiKey: string
): Promise<HealthCustomizationProfile | null> {
  const systemPrompt = buildGeminiSystemPrompt(input)
  const langName = getLangDisplayName(input.lang)

  for (const model of HEALTH_MODELS) {
    const endpoint = `${GEMINI_API_BASE}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [
            {
              role: 'user',
              parts: [{ text: `[Output language: ${langName}] ${input.userMessage}` }],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          },
        }),
      })
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) return null
        continue
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
      }
      const rawText =
        data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? '')
          .join('')
          .trim() ?? ''
      if (!rawText) continue

      const jsonStr = rawText.replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim()
      const parsed = JSON.parse(jsonStr) as Record<string, unknown>

      const microOverrides: Partial<Record<CoreMicroKey, number>> = {}
      const rawMicros = parsed.microTargetOverrides
      if (rawMicros && typeof rawMicros === 'object') {
        for (const key of CORE_MICRO_KEYS) {
          const val = (rawMicros as Record<string, unknown>)[key]
          if (typeof val === 'number') {
            const safe = clampMicroOverride(key, val)
            if (safe !== null && safe !== BASELINE_MICROS[key]) {
              microOverrides[key] = safe
            }
          }
        }
      }

      const summary = typeof parsed.summary === 'string' ? parsed.summary.trim() : ''
      const focusHighlights = Array.isArray(parsed.focusHighlights)
        ? (parsed.focusHighlights as string[])
        : []
      const medicalDisclaimer =
        typeof parsed.medicalDisclaimer === 'string' && parsed.medicalDisclaimer.trim()
          ? parsed.medicalDisclaimer.trim()
          : getDefaultDisclaimer(input.lang, true)

      const clean = sanitizeHealthProfile({
        userNotes: input.userMessage,
        summary,
        kcalDelta: typeof parsed.kcalDelta === 'number' ? parsed.kcalDelta : 0,
        recommendedGoal:
          parsed.recommendedGoal === 'deficit' ||
          parsed.recommendedGoal === 'maintenance' ||
          parsed.recommendedGoal === 'surplus'
            ? parsed.recommendedGoal
            : undefined,
        proteinPerKg: typeof parsed.proteinPerKg === 'number' ? parsed.proteinPerKg : undefined,
        microTargetOverrides: microOverrides,
        waterTargetMl: typeof parsed.waterTargetMl === 'number' ? parsed.waterTargetMl : undefined,
        focusHighlights,
        medicalDisclaimer,
        source: 'gemini',
        lang: input.lang,
        translations: {
          [input.lang]: { summary, focusHighlights, medicalDisclaimer },
        },
        updatedAt: new Date().toISOString(),
      })
      if (clean) return clean
    } catch {
      // try next model or fall back to built-in engine
    }
  }

  return null
}

/**
 * Translates an existing HealthCustomizationProfile's localized copy into `targetLang`
 * without altering any numeric targets, macros, kcalDelta, or overrides.
 */
export async function translateHealthProfile(
  profile: HealthCustomizationProfile,
  targetLang: AppLanguage,
  apiKey?: string
): Promise<HealthCustomizationProfile> {
  const existing = profile.translations?.[targetLang]
  if (existing) {
    return (
      sanitizeHealthProfile({
        ...profile,
        lang: targetLang,
        summary: existing.summary,
        focusHighlights: existing.focusHighlights,
        medicalDisclaimer: existing.medicalDisclaimer,
      }) ?? profile
    )
  }

  if (profile.lang === targetLang) {
    return (
      sanitizeHealthProfile({
        ...profile,
        lang: targetLang,
        translations: {
          ...profile.translations,
          [targetLang]: {
            summary: profile.summary,
            focusHighlights: profile.focusHighlights,
            medicalDisclaimer: profile.medicalDisclaimer,
          },
        },
      }) ?? profile
    )
  }

  const key = apiKey?.trim()
  if (key && profile.source === 'gemini') {
    const langName = getLangDisplayName(targetLang)
    const sourcePayload = {
      summary: profile.summary,
      focusHighlights: profile.focusHighlights,
      medicalDisclaimer: profile.medicalDisclaimer,
    }
    for (const model of HEALTH_MODELS) {
      const endpoint = `${GEMINI_API_BASE}/${model}:generateContent?key=${encodeURIComponent(key)}`
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: {
              parts: [
                {
                  text: `Translate the JSON fields ("summary", "focusHighlights", "medicalDisclaimer") accurately into natural ${langName}. Preserve all numbers, units, and meaning. Keep each string in "focusHighlights" concise (<= 35 chars). Return ONLY valid JSON with the same 3 keys.`,
                },
              ],
            },
            contents: [{ role: 'user', parts: [{ text: JSON.stringify(sourcePayload) }] }],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: 'application/json',
            },
          }),
        })
        if (!res.ok) {
          if (res.status === 401 || res.status === 403) break
          continue
        }
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
        }
        const rawText =
          data.candidates?.[0]?.content?.parts
            ?.map((p) => p.text ?? '')
            .join('')
            .trim() ?? ''
        if (!rawText) continue
        const jsonStr = rawText.replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim()
        const parsed = JSON.parse(jsonStr) as Record<string, unknown>
        const nextSummary =
          typeof parsed.summary === 'string' && parsed.summary.trim()
            ? parsed.summary.trim()
            : profile.summary
        const nextHighlights = Array.isArray(parsed.focusHighlights)
          ? (parsed.focusHighlights as string[]).filter((x) => typeof x === 'string' && x.trim())
          : profile.focusHighlights
        const nextDisclaimer =
          typeof parsed.medicalDisclaimer === 'string' && parsed.medicalDisclaimer.trim()
            ? parsed.medicalDisclaimer.trim()
            : profile.medicalDisclaimer

        const merged = sanitizeHealthProfile({
          ...profile,
          lang: targetLang,
          summary: nextSummary,
          focusHighlights: nextHighlights,
          medicalDisclaimer: nextDisclaimer,
          translations: {
            ...profile.translations,
            [targetLang]: {
              summary: nextSummary,
              focusHighlights: nextHighlights,
              medicalDisclaimer: nextDisclaimer,
            },
          },
        })
        if (merged) return merged
      } catch {
        // try next model or fall back to built-in translation
      }
    }
  }

  // Deterministic built-in localization fallback preserving all existing numeric overrides
  const builtin = buildBuiltinHealthProfile({
    userMessage: profile.userNotes || 'General healthmaxxing',
    age: 30,
    sex: 'male',
    weightKg: 75,
    heightCm: 178,
    goal: profile.recommendedGoal ?? 'maintenance',
    lang: targetLang,
  })

  return (
    sanitizeHealthProfile({
      ...profile,
      lang: targetLang,
      summary: builtin.summary,
      focusHighlights: builtin.focusHighlights,
      medicalDisclaimer: builtin.medicalDisclaimer,
      translations: {
        ...profile.translations,
        [targetLang]: {
          summary: builtin.summary,
          focusHighlights: builtin.focusHighlights,
          medicalDisclaimer: builtin.medicalDisclaimer,
        },
      },
    }) ?? profile
  )
}

/**
 * Analyzes user-provided health conditions/injuries/goals and returns
 * a safe, structured HealthCustomizationProfile.
 */
export async function analyzeHealthProfile(
  input: HealthProfileAnalysisInput
): Promise<HealthCustomizationProfile> {
  const trimmed = input.userMessage.trim()
  if (!trimmed) {
    return buildBuiltinHealthProfile({ ...input, userMessage: 'General healthmaxxing' })
  }

  const key = input.apiKey?.trim()
  if (key) {
    const aiResult = await analyzeWithGemini({ ...input, userMessage: trimmed }, key)
    if (aiResult) return aiResult
  }

  return buildBuiltinHealthProfile({ ...input, userMessage: trimmed })
}
