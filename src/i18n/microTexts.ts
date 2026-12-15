/** RU/TR translations for micronutrient / fatty-acid info texts (function, sources, range hints). */
type AppLanguage = 'de' | 'en' | 'ru' | 'tr'

type Row = [en: string, tr: string, ru: string]

const FOODS: Row[] = [
  ['1 tbsp flaxseed oil', '1 yemek kaşığı keten tohumu yağı', '1 ст. л. льняного масла'],
  ['chia seeds', 'chia tohumu', 'семена чиа'],
  ['walnuts', 'ceviz', 'грецкие орехи'],
  ['hemp seeds', 'kenevir tohumu', 'семена конопли'],
  ['rapeseed oil', 'kanola yağı', 'рапсовое масло'],
  ['asparagus', 'kuşkonmaz', 'спаржа'],
  ['potatoes', 'patates', 'картофель'],
  ['meat', 'et', 'мясо'],
  ['eggs', 'yumurta', 'яйца'],
  ['dairy', 'süt ürünleri', 'молочные продукты'],
  ['legumes', 'baklagiller', 'бобовые'],
  ['avocado', 'avokado', 'авокадо'],
  ['avocados', 'avokado', 'авокадо'],
  ['spinach', 'ıspanak', 'шпинат'],
  ['broccoli', 'brokoli', 'брокколи'],
  ['fresh meat', 'taze et', 'свежее мясо'],
  ['beef', 'dana eti', 'говядина'],
  ['lamb', 'kuzu eti', 'баранина'],
  ['poultry', 'kümes hayvanı eti', 'птица'],
  ['fish', 'balık', 'рыба'],
  ['bone broth', 'kemik suyu', 'костный бульон'],
  ['collagen', 'kolajen', 'коллаген'],
  ['gelatin', 'jelatin', 'желатин'],
  ['Brazil nuts', 'Brezilya cevizi', 'бразильские орехи'],
  ['whole grains', 'tam tahıllar', 'цельные злаки'],
  ['carrots', 'havuç', 'морковь'],
  ['sweet potatoes', 'tatlı patates', 'батат'],
  ['pumpkin', 'balkabağı', 'тыква'],
  ['apricots', 'kayısı', 'абрикосы'],
  ['cheese', 'peynir', 'сыр'],
  ['quark', 'lor peyniri', 'творог'],
  ['chicken', 'tavuk', 'курица'],
  ['almonds', 'badem', 'миндаль'],
  ['oats', 'yulaf', 'овсянка'],
  ['salmon', 'somon', 'лосось'],
  ['bananas', 'muz', 'бананы'],
  ['citrus fruits', 'narenciye', 'цитрусовые'],
  ['berries', 'orman meyveleri', 'ягоды'],
  ['apples', 'elma', 'яблоки'],
  ['onions', 'soğan', 'лук'],
  ['green tea', 'yeşil çay', 'зелёный чай'],
  ['kale', 'karalahana', 'кудрявая капуста'],
  ['liver', 'karaciğer', 'печень'],
  ['soybeans', 'soya fasulyesi', 'соя'],
  ['sunflower seeds', 'ay çekirdeği', 'семечки подсолнуха'],
  ['egg yolk', 'yumurta sarısı', 'яичный желток'],
  ['nuts', 'kuruyemiş', 'орехи'],
  ['mushrooms', 'mantar', 'грибы'],
  ['seafood', 'deniz ürünleri', 'морепродукты'],
  ['energy drinks', 'enerji içecekleri', 'энергетики'],
  ['flaxseed oil', 'keten tohumu yağı', 'льняное масло'],
  ['fatty sea fish', 'yağlı deniz balığı', 'жирная морская рыба'],
  ['pumpkin seeds', 'kabak çekirdeği', 'тыквенные семечки'],
  ['parsley', 'maydanoz', 'петрушка'],
  ['fermented foods', 'fermente gıdalar', 'ферментированные продукты'],
  ['leafy greens', 'yeşil yapraklı sebzeler', 'листовая зелень'],
  ['mineral water', 'maden suyu', 'минеральная вода'],
  ['black/green tea', 'siyah/yeşil çay', 'чёрный/зелёный чай'],
  ['sea fish', 'deniz balığı', 'морская рыба'],
  ['fluoridated salt', 'florürlü tuz', 'фторированная соль'],
  ['dried fruit', 'kuru meyve', 'сухофрукты'],
  ['millet', 'darı', 'просо'],
  ['barley', 'arpa', 'ячмень'],
  ['olive oil', 'zeytinyağı', 'оливковое масло'],
  ['cashews', 'kaju', 'кешью'],
  ['macadamias', 'makadamya', 'макадамия'],
  ['plant oils', 'bitkisel yağlar', 'растительные масла'],
  ['hazelnuts', 'fındık', 'фундук'],
  ['peanuts', 'yer fıstığı', 'арахис'],
  ['lentils', 'mercimek', 'чечевица'],
  ['sesame', 'susam', 'кунжут'],
  ['soy', 'soya', 'соя'],
  ['pork', 'domuz eti', 'свинина'],
  ['tomatoes', 'domates', 'помидоры'],
  ['olives', 'zeytin', 'оливки'],
  ['table salt', 'sofra tuzu', 'поваренная соль'],
  ['bread', 'ekmek', 'хлеб'],
  ['tofu', 'tofu', 'тофу'],
  ['cabbage', 'lahana', 'капуста'],
  ['whey', 'peynir altı suyu proteini', 'сыворотка'],
  ['beans', 'fasulye', 'фасоль'],
  ['seeds', 'tohumlar', 'семена'],
  ['brewer’s yeast', 'bira mayası', 'пивные дрожжи'],
  ['seaweed', 'deniz yosunu', 'морские водоросли'],
  ['iodized salt', 'iyotlu tuz', 'йодированная соль'],
  ['mackerel', 'uskumru', 'скумбрия'],
  ['herring', 'ringa balığı', 'сельдь'],
  ['sunflower oil', 'ayçiçek yağı', 'подсолнечное масло'],
  ['Salmon', 'Somon', 'Лосось'],
  ['Meat', 'Et', 'Мясо'],
]

const FULL: Row[] = [
  ['Meat, fish, eggs, dairy (also synthesized from arginine)', 'Et, balık, yumurta, süt ürünleri (arjininden de sentezlenir)', 'Мясо, рыба, яйца, молочные продукты (также синтезируется из аргинина)'],
  ['Salmon, mackerel, herring (1–2×/week) or algae oil / fish oil', 'Somon, uskumru, ringa (haftada 1–2×) veya alg yağı / balık yağı', 'Лосось, скумбрия, сельдь (1–2×/нед.) или масло водорослей / рыбий жир'],
  ['Specialized supplements / clinical formulations (alanine + glutamine)', 'Özel takviyeler / klinik formüller (alanin + glutamin)', 'Специальные добавки / клинические формулы (аланин + глутамин)'],
  ['Usually covered automatically — keep Omega-6 to Omega-3 ratio at or below 5:1.', 'Genelde otomatik karşılanır — Omega-6 / Omega-3 oranını 5:1 veya altında tut.', 'Обычно покрывается автоматически — держи соотношение Омега-6 к Омега-3 не выше 5:1.'],
  ['approx. 15–25 g/day', 'yaklaşık 15–25 g/gün', 'ок. 15–25 г/день'],
  ['approx. 25–35 g/day', 'yaklaşık 25–35 g/gün', 'ок. 25–35 г/день'],
  ['ideal ~250 mg/day', 'ideal ~250 mg/gün', 'идеально ~250 мг/день'],
  ['ideal ratio max. 5:1 vs Omega-3', 'ideal oran Omega-3’e göre en fazla 5:1', 'идеальное соотношение макс. 5:1 к Омега-3'],
  ['min. ~1.5 g/day', 'en az ~1,5 g/gün', 'мин. ~1,5 г/день'],
  ['Amino acid & protein metabolism, neurotransmitter & blood synthesis.', 'Amino asit ve protein metabolizması, nörotransmitter ve kan sentezi.', 'Обмен аминокислот и белков, синтез нейромедиаторов и крови.'],
  ['ATP energy metabolism, cell membranes, bones & teeth.', 'ATP enerji metabolizması, hücre zarları, kemikler ve dişler.', 'Энергетический обмен АТФ, клеточные мембраны, кости и зубы.'],
  ['Bioactive Omega-3 fatty acids for brain, heart, joints & recovery.', 'Beyin, kalp, eklemler ve toparlanma için biyoaktif Omega-3 yağ asitleri.', 'Биоактивные Омега-3 жирные кислоты для мозга, сердца, суставов и восстановления.'],
  ['Blood clotting, bone mineralization & vascular health.', 'Kan pıhtılaşması, kemik mineralizasyonu ve damar sağlığı.', 'Свёртывание крови, минерализация костей и здоровье сосудов.'],
  ['Blood glucose regulation, insulin sensitivity & macronutrient metabolism.', 'Kan şekeri düzenlemesi, insülin duyarlılığı ve makro besin metabolizması.', 'Регуляция глюкозы в крови, чувствительность к инсулину и обмен макронутриентов.'],
  ['Bone metabolism, mineral & steroid hormone balance.', 'Kemik metabolizması, mineral ve steroid hormon dengesi.', 'Костный обмен, баланс минералов и стероидных гормонов.'],
  ['Bones & teeth, muscle contraction & nerve transmission.', 'Kemikler ve dişler, kas kasılması ve sinir iletimi.', 'Кости и зубы, мышечное сокращение и передача нервных импульсов.'],
  ['Carbohydrate energy metabolism, nerve & muscle function.', 'Karbonhidrat enerji metabolizması, sinir ve kas fonksiyonu.', 'Углеводный энергетический обмен, функция нервов и мышц.'],
  ['Cardiovascular health, insulin sensitivity & baseline hormone support.', 'Kalp-damar sağlığı, insülin duyarlılığı ve temel hormon desteği.', 'Здоровье сердца и сосудов, чувствительность к инсулину и базовая гормональная поддержка.'],
  ['Carnosine synthesis (muscle buffer), hemoglobin & tissue repair.', 'Karnozin sentezi (kas tamponu), hemoglobin ve doku onarımı.', 'Синтез карнозина (мышечный буфер), гемоглобин и восстановление тканей.'],
  ['Cell division, DNA synthesis, red blood cell formation.', 'Hücre bölünmesi, DNA sentezi, kırmızı kan hücresi oluşumu.', 'Деление клеток, синтез ДНК, образование эритроцитов.'],
  ['Cell signaling, insulin sensitivity & nervous system support.', 'Hücre sinyallemesi, insülin duyarlılığı ve sinir sistemi desteği.', 'Клеточная сигнализация, чувствительность к инсулину и поддержка нервной системы.'],
  ['Cellular hydration, heart & muscle function, bile & nerve balance.', 'Hücresel hidrasyon, kalp ve kas fonksiyonu, safra ve sinir dengesi.', 'Гидратация клеток, работа сердца и мышц, баланс желчи и нервов.'],
  ['Cellular respiration, energy metabolism, skin & eye health.', 'Hücresel solunum, enerji metabolizması, cilt ve göz sağlığı.', 'Клеточное дыхание, энергетический обмен, здоровье кожи и глаз.'],
  ['Coenzyme A synthesis, wound healing, hormone & energy metabolism.', 'Koenzim A sentezi, yara iyileşmesi, hormon ve enerji metabolizması.', 'Синтез коэнзима А, заживление ран, гормональный и энергетический обмен.'],
  ['Cofactor for detoxifying & sulfur amino-acid enzymes.', 'Detoks ve kükürtlü amino asit enzimleri için kofaktör.', 'Кофактор детоксицирующих ферментов и ферментов серосодержащих аминокислот.'],
  ['Collagen, elastin, gut barrier & antibody synthesis.', 'Kolajen, elastin, bağırsak bariyeri ve antikor sentezi.', 'Синтез коллагена, эластина, кишечного барьера и антител.'],
  ['Collagen synthesis, connective tissue, tendons, skin & nails.', 'Kolajen sentezi, bağ dokusu, tendonlar, cilt ve tırnaklar.', 'Синтез коллагена, соединительная ткань, сухожилия, кожа и ногти.'],
  ['Collagen synthesis, immunity, calcium uptake & carnitine formation.', 'Kolajen sentezi, bağışıklık, kalsiyum emilimi ve karnitin oluşumu.', 'Синтез коллагена, иммунитет, усвоение кальция и образование карнитина.'],
  ['Connective tissue, cartilage & bone formation, antioxidant enzymes.', 'Bağ dokusu, kıkırdak ve kemik oluşumu, antioksidan enzimler.', 'Соединительная ткань, хрящи и образование костей, антиоксидантные ферменты.'],
  ['Dopamine, adrenaline & thyroid hormone precursor, stress focus.', 'Dopamin, adrenalin ve tiroid hormonu öncüsü, stres altında odak.', 'Предшественник дофамина, адреналина и гормонов щитовидной железы, фокус при стрессе.'],
  ['Energy & lipid metabolism, skin, nerve & muscle recovery.', 'Enerji ve yağ metabolizması, cilt, sinir ve kas toparlanması.', 'Энергетический и липидный обмен, кожа, восстановление нервов и мышц.'],
  ['Essential fatty acids (Omega-3 & Omega-6) for cell membranes & recovery.', 'Hücre zarları ve toparlanma için esansiyel yağ asitleri (Omega-3 ve Omega-6).', 'Незаменимые жирные кислоты (Омега-3 и Омега-6) для клеточных мембран и восстановления.'],
  ['Fat-soluble antioxidant protecting cell membranes & vessels.', 'Hücre zarlarını ve damarları koruyan yağda çözünen antioksidan.', 'Жирорастворимый антиоксидант, защищающий клеточные мембраны и сосуды.'],
  ['Fluid balance, electrolyte homeostasis & stomach acid production.', 'Sıvı dengesi, elektrolit homeostazı ve mide asidi üretimi.', 'Водный баланс, электролитный гомеостаз и выработка желудочной кислоты.'],
  ['Glutathione precursor, antioxidant defense & keratin structure.', 'Glutatyon öncüsü, antioksidan savunma ve keratin yapısı.', 'Предшественник глутатиона, антиоксидантная защита и структура кератина.'],
  ['Gut mucosa fuel, immune cells, recovery & acid-base balance.', 'Bağırsak mukozası yakıtı, bağışıklık hücreleri, toparlanma ve asit-baz dengesi.', 'Топливо для слизистой кишечника, иммунные клетки, восстановление и кислотно-щелочной баланс.'],
  ['Liver health, lipid transport, cell membranes & acetylcholine synthesis.', 'Karaciğer sağlığı, yağ taşınımı, hücre zarları ve asetilkolin sentezi.', 'Здоровье печени, транспорт липидов, клеточные мембраны и синтез ацетилхолина.'],
  ['Long-chain fatty acid transport into mitochondria for energy.', 'Enerji için uzun zincirli yağ asitlerinin mitokondriye taşınması.', 'Транспорт длинноцепочечных жирных кислот в митохондрии для энергии.'],
  ['Master endogenous antioxidant for liver & cellular defense.', 'Karaciğer ve hücre savunması için ana endojen antioksidan.', 'Главный эндогенный антиоксидант для печени и защиты клеток.'],
  ['Methylation, liver detoxification & creatine synthesis.', 'Metilasyon, karaciğer detoksu ve kreatin sentezi.', 'Метилирование, детоксикация печени и синтез креатина.'],
  ['Muscle energy supply, recovery & blood glucose regulation.', 'Kas enerji sağlanması, toparlanma ve kan şekeri düzenlemesi.', 'Энергоснабжение мышц, восстановление и регуляция глюкозы в крови.'],
  ['Muscle recovery, energy supply & nervous system function.', 'Kas toparlanması, enerji sağlanması ve sinir sistemi fonksiyonu.', 'Восстановление мышц, энергоснабжение и функция нервной системы.'],
  ['Nervous system balance, urea cycle & ammonia clearance.', 'Sinir sistemi dengesi, üre döngüsü ve amonyak temizliği.', 'Баланс нервной системы, цикл мочевины и выведение аммиака.'],
  ['Neurotransmitter metabolism, brain energy & nitrogen transport.', 'Nörotransmitter metabolizması, beyin enerjisi ve azot taşınımı.', 'Обмен нейромедиаторов, энергия мозга и транспорт азота.'],
  ['Nitric oxide (NO) synthesis, blood flow, pump & wound healing.', 'Nitrik oksit (NO) sentezi, kan akışı, pump ve yara iyileşmesi.', 'Синтез оксида азота (NO), кровоток, памп и заживление ран.'],
  ['Plant-based essential Omega-3 supporting inflammation balance.', 'Enflamasyon dengesini destekleyen bitkisel esansiyel Omega-3.', 'Растительный незаменимый Омега-3, поддерживающий баланс воспаления.'],
  ['Precursor to serotonin, melatonin (sleep) & mood regulation.', 'Serotonin, melatonin (uyku) öncüsü ve ruh hali düzenlemesi.', 'Предшественник серотонина, мелатонина (сон) и регуляция настроения.'],
  ['Precursor to tyrosine, dopamine, norepinephrine & focus.', 'Tirozin, dopamin, norepinefrin öncüsü ve odaklanma.', 'Предшественник тирозина, дофамина, норадреналина и фокус.'],
  ['Primary collagen building block, tendons, sleep & creatine synthesis.', 'Kolajenin ana yapı taşı, tendonlar, uyku ve kreatin sentezi.', 'Основной строительный блок коллагена, сухожилия, сон и синтез креатина.'],
  ['Primary trigger of muscle protein synthesis (mTOR) & retention.', 'Kas protein sentezinin (mTOR) ve korunmasının ana tetikleyicisi.', 'Главный триггер синтеза мышечного белка (mTOR) и его сохранения.'],
  ['Provitamin A, vision, antioxidant skin & immune protection.', 'Provitamin A, görme, antioksidan cilt ve bağışıklık koruması.', 'Провитамин A, зрение, антиоксидантная защита кожи и иммунитета.'],
  ['Skin, hair, nails, fatty acid & glucose metabolism.', 'Cilt, saç, tırnaklar, yağ asidi ve glikoz metabolizması.', 'Кожа, волосы, ногти, обмен жирных кислот и глюкозы.'],
  ['Stabilizes collagen fibers in tendons, cartilage, skin & bones.', 'Tendonlarda, kıkırdakta, ciltte ve kemiklerde kolajen liflerini stabilize eder.', 'Стабилизирует коллагеновые волокна в сухожилиях, хрящах, коже и костях.'],
  ['Stable dipeptide for gut barrier, cellular hydration & immune recovery.', 'Bağırsak bariyeri, hücresel hidrasyon ve bağışıklık toparlanması için kararlı dipeptit.', 'Стабильный дипептид для кишечного барьера, гидратации клеток и восстановления иммунитета.'],
  ['Thyroid function, immune defense & antioxidant protection.', 'Tiroid fonksiyonu, bağışıklık savunması ve antioksidan koruma.', 'Функция щитовидной железы, иммунная защита и антиоксидантная защита.'],
  ['Thyroid hormone synthesis, metabolic rate & energy regulation.', 'Tiroid hormonu sentezi, metabolik hız ve enerji düzenlemesi.', 'Синтез гормонов щитовидной железы, скорость метаболизма и регуляция энергии.'],
  ['Tooth enamel mineralization & bone density.', 'Diş minesi mineralizasyonu ve kemik yoğunluğu.', 'Минерализация зубной эмали и плотность костей.'],
  ['Urea cycle, post-exercise ammonia clearance & recovery.', 'Üre döngüsü, egzersiz sonrası amonyak temizliği ve toparlanma.', 'Цикл мочевины, выведение аммиака после тренировки и восстановление.'],
  ['Vascular support, antioxidant action, enhances Vitamin C uptake.', 'Damar desteği, antioksidan etki, C vitamini emilimini artırır.', 'Поддержка сосудов, антиоксидантное действие, усиливает усвоение витамина C.'],
]

const FULL_MAP: Record<'tr' | 'ru', Map<string, string>> = { tr: new Map(), ru: new Map() }
const FOOD_MAP: Record<'tr' | 'ru', Map<string, string>> = { tr: new Map(), ru: new Map() }
for (const [en, tr, ru] of FULL) {
  FULL_MAP.tr.set(en, tr)
  FULL_MAP.ru.set(en, ru)
}
for (const [en, tr, ru] of FOODS) {
  FOOD_MAP.tr.set(en, tr)
  FOOD_MAP.ru.set(en, ru)
}

/** Returns a translated micro info text for RU/TR, or null when unknown. */
export function translateMicroText(lang: AppLanguage, en: string): string | null {
  if (lang !== 'tr' && lang !== 'ru') return null
  const L: 'tr' | 'ru' = lang
  const full = FULL_MAP[L].get(en)
  if (full) return full
  const parts = en.split(', ')
  if (parts.length < 2) return FOOD_MAP[L].get(en) ?? null
  const out: string[] = []
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i]
    let t = FOOD_MAP[L].get(p)
    if (!t && i === 0) t = FOOD_MAP[L].get(p.charAt(0).toLowerCase() + p.slice(1))
    if (!t) return null
    if (i === 0) t = t.charAt(0).toLocaleUpperCase(L) + t.slice(1)
    out.push(t)
  }
  return out.join(', ')
}
