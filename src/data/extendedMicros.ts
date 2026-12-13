import type { ExtendedMicroKey, FoodLogEntry } from '../types/nutrition'

export type ExtendedMicroCategory =
  | 'vitamins'
  | 'minerals'
  | 'amino_essential'
  | 'amino_non_essential'

export interface ExtendedMicroDef {
  key: ExtendedMicroKey
  category: ExtendedMicroCategory
  labelDe: string
  labelEn: string
  unit: string
  target: number
  decimals: 0 | 1 | 2
  functionDe: string
  functionEn: string
  sourcesDe: string
  sourcesEn: string
}

export const EXTENDED_MICRO_GROUPS: {
  id: ExtendedMicroCategory
  labelDe: string
  labelEn: string
}[] = [
  { id: 'vitamins', labelDe: 'Weitere Vitamine', labelEn: 'Additional Vitamins' },
  { id: 'minerals', labelDe: 'Weitere Mineralstoffe', labelEn: 'Additional Minerals' },
  {
    id: 'amino_essential',
    labelDe: 'Essentielle Aminosäuren',
    labelEn: 'Essential Amino Acids',
  },
  {
    id: 'amino_non_essential',
    labelDe: 'Nicht-essentielle Aminosäuren',
    labelEn: 'Non-essential Amino Acids',
  },
]

export const EXTENDED_MICRO_DEFS: ExtendedMicroDef[] = [
  // =========================================================================
  // 1. VITAMINE (Ergänzung zu B12, C, D)
  // =========================================================================
  {
    key: 'vitamin_b1_mg',
    category: 'vitamins',
    labelDe: 'Vitamin B1 (Thiamin)',
    labelEn: 'Vitamin B1 (Thiamin)',
    unit: 'mg',
    target: 1.2,
    decimals: 2,
    functionDe: 'Energiegewinnung aus Kohlenhydraten, Nerven- & Muskelfunktion.',
    functionEn: 'Carbohydrate energy metabolism, nerve & muscle function.',
    sourcesDe: 'Vollkorn, Schweinefleisch, Hülsenfrüchte, Sonnenblumenkerne',
    sourcesEn: 'Whole grains, pork, legumes, sunflower seeds',
  },
  {
    key: 'vitamin_b2_mg',
    category: 'vitamins',
    labelDe: 'Vitamin B2 (Riboflavin)',
    labelEn: 'Vitamin B2 (Riboflavin)',
    unit: 'mg',
    target: 1.4,
    decimals: 2,
    functionDe: 'Zellatmung, Energiestoffwechsel, Haut-, Schleimhaut- & Sehschutz.',
    functionEn: 'Cellular respiration, energy metabolism, skin & eye health.',
    sourcesDe: 'Milchprodukte, Eier, Fleisch, Fisch, Brokkoli, Mandeln',
    sourcesEn: 'Dairy, eggs, meat, fish, broccoli, almonds',
  },
  {
    key: 'vitamin_b3_mg',
    category: 'vitamins',
    labelDe: 'Vitamin B3 (Niacin)',
    labelEn: 'Vitamin B3 (Niacin)',
    unit: 'mg',
    target: 16,
    decimals: 1,
    functionDe: 'Energie- & Fettstoffwechsel, Regeneration von Haut, Nerven & Muskeln.',
    functionEn: 'Energy & lipid metabolism, skin, nerve & muscle recovery.',
    sourcesDe: 'Geflügel, Fisch, Rind, Erdnüsse, Pilze, Vollkorn',
    sourcesEn: 'Poultry, fish, beef, peanuts, mushrooms, whole grains',
  },
  {
    key: 'vitamin_b5_mg',
    category: 'vitamins',
    labelDe: 'Vitamin B5 (Pantothensäure)',
    labelEn: 'Vitamin B5 (Pantothenic acid)',
    unit: 'mg',
    target: 6,
    decimals: 1,
    functionDe: 'Coenzym-A-Bildung, Wundheilung, Steroidhormon- & Energiestoffwechsel.',
    functionEn: 'Coenzyme A synthesis, wound healing, hormone & energy metabolism.',
    sourcesDe: 'Fleisch, Fisch, Eier, Avocado, Haferflocken, Hülsenfrüchte',
    sourcesEn: 'Meat, fish, eggs, avocado, oats, legumes',
  },
  {
    key: 'vitamin_b6_mg',
    category: 'vitamins',
    labelDe: 'Vitamin B6 (Pyridoxin)',
    labelEn: 'Vitamin B6 (Pyridoxine)',
    unit: 'mg',
    target: 1.6,
    decimals: 2,
    functionDe: 'Aminosäure- & Proteinstoffwechsel, Neurotransmitter- & Blutbildung.',
    functionEn: 'Amino acid & protein metabolism, neurotransmitter & blood synthesis.',
    sourcesDe: 'Hähnchen, Lachs, Bananen, Kartoffeln, Walnüsse, Vollkorn',
    sourcesEn: 'Chicken, salmon, bananas, potatoes, walnuts, whole grains',
  },
  {
    key: 'vitamin_h_ug',
    category: 'vitamins',
    labelDe: 'Vitamin H (Biotin)',
    labelEn: 'Vitamin H (Biotin)',
    unit: 'µg',
    target: 40,
    decimals: 1,
    functionDe: 'Haut, Haare, Nägel, Fettsäure- & Glukosestoffwechsel.',
    functionEn: 'Skin, hair, nails, fatty acid & glucose metabolism.',
    sourcesDe: 'Eigelb, Haferflocken, Nüsse, Sojabohnen, Champignons',
    sourcesEn: 'Egg yolk, oats, nuts, soybeans, mushrooms',
  },
  {
    key: 'vitamin_b9_ug',
    category: 'vitamins',
    labelDe: 'Vitamin B9 (Folsäure)',
    labelEn: 'Vitamin B9 (Folate)',
    unit: 'µg',
    target: 300,
    decimals: 0,
    functionDe: 'Zellteilung, DNA-Synthese, Blutbildung & Homocystein-Abbau.',
    functionEn: 'Cell division, DNA synthesis, red blood cell formation.',
    sourcesDe: 'Spinat, Brokkoli, Hülsenfrüchte, Vollkorn, Eigelb',
    sourcesEn: 'Spinach, broccoli, legumes, whole grains, egg yolk',
  },
  {
    key: 'choline_mg',
    category: 'vitamins',
    labelDe: 'Cholin',
    labelEn: 'Choline',
    unit: 'mg',
    target: 450,
    decimals: 0,
    functionDe: 'Leberfunktion, Fetttransport, Zellmembranen & Acetylcholin-Synthese.',
    functionEn: 'Liver health, lipid transport, cell membranes & acetylcholine synthesis.',
    sourcesDe: 'Eier, Leber, Fleisch, Fisch, Sojabohnen, Brokkoli',
    sourcesEn: 'Eggs, liver, meat, fish, soybeans, broccoli',
  },
  {
    key: 'vitamin_e_mg',
    category: 'vitamins',
    labelDe: 'Vitamin E (Tocopherol)',
    labelEn: 'Vitamin E (Tocopherol)',
    unit: 'mg',
    target: 14,
    decimals: 1,
    functionDe: 'Fettlösliches Antioxidans, Zellmembran- & Gefäßschutz.',
    functionEn: 'Fat-soluble antioxidant protecting cell membranes & vessels.',
    sourcesDe: 'Weizenkeim-, Sonnenblumen- & Olivenöl, Mandeln, Haselnüsse',
    sourcesEn: 'Plant oils, almonds, hazelnuts, sunflower seeds',
  },
  {
    key: 'vitamin_k_ug',
    category: 'vitamins',
    labelDe: 'Vitamin K',
    labelEn: 'Vitamin K',
    unit: 'µg',
    target: 70,
    decimals: 1,
    functionDe: 'Blutgerinnung, Knochenmineralisierung & Gefäßgesundheit.',
    functionEn: 'Blood clotting, bone mineralization & vascular health.',
    sourcesDe: 'Grünkohl, Spinat, Brokkoli, Petersilie, fermentierte Lebensmittel',
    sourcesEn: 'Kale, spinach, broccoli, parsley, fermented foods',
  },
  {
    key: 'vitamin_p_mg',
    category: 'vitamins',
    labelDe: 'Vitamin P (Bioflavonoide)',
    labelEn: 'Vitamin P (Bioflavonoids)',
    unit: 'mg',
    target: 100,
    decimals: 0,
    functionDe: 'Gefäßschutz, antioxidative Wirkung, unterstützt Vitamin-C-Aufnahme.',
    functionEn: 'Vascular support, antioxidant action, enhances Vitamin C uptake.',
    sourcesDe: 'Zitrusfrüchte, Beeren, Äpfel, Zwiebeln, Grüntee',
    sourcesEn: 'Citrus fruits, berries, apples, onions, green tea',
  },
  {
    key: 'inositol_mg',
    category: 'vitamins',
    labelDe: 'Inositol',
    labelEn: 'Inositol',
    unit: 'mg',
    target: 500,
    decimals: 0,
    functionDe: 'Zellsignalübertragung, Insulinsensitivität & Nervensystem.',
    functionEn: 'Cell signaling, insulin sensitivity & nervous system support.',
    sourcesDe: 'Vollkorn, Zitrusfrüchte, Bohnen, Nüsse, Samen',
    sourcesEn: 'Whole grains, citrus fruits, beans, nuts, seeds',
  },
  {
    key: 'beta_carotene_mg',
    category: 'vitamins',
    labelDe: 'Beta-Carotin',
    labelEn: 'Beta-Carotene',
    unit: 'mg',
    target: 4,
    decimals: 2,
    functionDe: 'Provitamin A, Sehkraft, Zellschutz, Haut- & Immunfunktion.',
    functionEn: 'Provitamin A, vision, antioxidant skin & immune protection.',
    sourcesDe: 'Karotten, Süßkartoffeln, Spinat, Kürbis, Aprikosen',
    sourcesEn: 'Carrots, sweet potatoes, spinach, pumpkin, apricots',
  },

  // =========================================================================
  // 2. MINERALSTOFFE (Ergänzung zu Eisen, Kalium, Magnesium, Natrium, Zink)
  // =========================================================================
  {
    key: 'boron_mg',
    category: 'minerals',
    labelDe: 'Bor',
    labelEn: 'Boron',
    unit: 'mg',
    target: 3,
    decimals: 2,
    functionDe: 'Knochenstoffwechsel, Mineralien- & Hormonbalance.',
    functionEn: 'Bone metabolism, mineral & steroid hormone balance.',
    sourcesDe: 'Nüsse, Trockenobst, Avocado, Äpfel, Blattgemüse',
    sourcesEn: 'Nuts, dried fruit, avocado, apples, leafy greens',
  },
  {
    key: 'calcium_mg',
    category: 'minerals',
    labelDe: 'Calcium',
    labelEn: 'Calcium',
    unit: 'mg',
    target: 1000,
    decimals: 0,
    functionDe: 'Knochen & Zähne, Muskelkontraktion & Nervenreizleitung.',
    functionEn: 'Bones & teeth, muscle contraction & nerve transmission.',
    sourcesDe: 'Milchprodukte, Quark, Brokkoli, Grünkohl, Mineralwasser',
    sourcesEn: 'Dairy, quark, broccoli, kale, mineral water',
  },
  {
    key: 'chloride_mg',
    category: 'minerals',
    labelDe: 'Chlorid',
    labelEn: 'Chloride',
    unit: 'mg',
    target: 2300,
    decimals: 0,
    functionDe: 'Flüssigkeitshaushalt, Elektrolytbalance & Magensäurebildung.',
    functionEn: 'Fluid balance, electrolyte homeostasis & stomach acid production.',
    sourcesDe: 'Kochsalz, Brot, Käse, Oliven, Tomaten',
    sourcesEn: 'Table salt, bread, cheese, olives, tomatoes',
  },
  {
    key: 'chromium_ug',
    category: 'minerals',
    labelDe: 'Chrom',
    labelEn: 'Chromium',
    unit: 'µg',
    target: 40,
    decimals: 1,
    functionDe: 'Blutzuckerregulation, Insulinsensitivität & Makronährstoffstoffwechsel.',
    functionEn: 'Blood glucose regulation, insulin sensitivity & macronutrient metabolism.',
    sourcesDe: 'Vollkorn, Fleisch, Brokkoli, Nüsse, Bierhefe',
    sourcesEn: 'Whole grains, meat, broccoli, nuts, brewer’s yeast',
  },
  {
    key: 'fluoride_mg',
    category: 'minerals',
    labelDe: 'Fluorid',
    labelEn: 'Fluoride',
    unit: 'mg',
    target: 3.5,
    decimals: 2,
    functionDe: 'Zahnschmelz-Stabilität & Knochenfestigkeit.',
    functionEn: 'Tooth enamel mineralization & bone density.',
    sourcesDe: 'Mineralwasser, Schwarz-/Grüntee, Seefisch, fluoridiertes Salz',
    sourcesEn: 'Mineral water, black/green tea, sea fish, fluoridated salt',
  },
  {
    key: 'iodine_ug',
    category: 'minerals',
    labelDe: 'Jod',
    labelEn: 'Iodine',
    unit: 'µg',
    target: 180,
    decimals: 0,
    functionDe: 'Schilddrüsenhormon-Bildung, Stoffwechselrate & Energieregulation.',
    functionEn: 'Thyroid hormone synthesis, metabolic rate & energy regulation.',
    sourcesDe: 'Seefisch, Meeresfrüchte, Algen, Jodsalz, Milchprodukte',
    sourcesEn: 'Sea fish, seafood, seaweed, iodized salt, dairy',
  },
  {
    key: 'manganese_mg',
    category: 'minerals',
    labelDe: 'Mangan',
    labelEn: 'Manganese',
    unit: 'mg',
    target: 2.3,
    decimals: 2,
    functionDe: 'Bindegewebe, Knorpel- & Knochenaufbau, antioxidative Enzyme.',
    functionEn: 'Connective tissue, cartilage & bone formation, antioxidant enzymes.',
    sourcesDe: 'Haferflocken, Vollkorn, Nüsse, Hülsenfrüchte, Spinat',
    sourcesEn: 'Oats, whole grains, nuts, legumes, spinach',
  },
  {
    key: 'molybdenum_ug',
    category: 'minerals',
    labelDe: 'Molybdän',
    labelEn: 'Molybdenum',
    unit: 'µg',
    target: 50,
    decimals: 1,
    functionDe: 'Cofaktor für Entgiftungs- & Schwefelaminosäure-Enzyme.',
    functionEn: 'Cofactor for detoxifying & sulfur amino-acid enzymes.',
    sourcesDe: 'Hülsenfrüchte, Vollkorn, Nüsse, Blattgemüse',
    sourcesEn: 'Legumes, whole grains, nuts, leafy greens',
  },
  {
    key: 'phosphorus_mg',
    category: 'minerals',
    labelDe: 'Phosphor',
    labelEn: 'Phosphorus',
    unit: 'mg',
    target: 700,
    decimals: 0,
    functionDe: 'ATP-Energiestoffwechsel, Zellmembranen, Knochen & Zähne.',
    functionEn: 'ATP energy metabolism, cell membranes, bones & teeth.',
    sourcesDe: 'Fleisch, Fisch, Milchprodukte, Eier, Nüsse, Vollkorn',
    sourcesEn: 'Meat, fish, dairy, eggs, nuts, whole grains',
  },
  {
    key: 'selenium_ug',
    category: 'minerals',
    labelDe: 'Selen',
    labelEn: 'Selenium',
    unit: 'µg',
    target: 65,
    decimals: 1,
    functionDe: 'Schilddrüse, Immunsystem & antioxidativer Zellschutz.',
    functionEn: 'Thyroid function, immune defense & antioxidant protection.',
    sourcesDe: 'Paranüsse, Fisch, Fleisch, Eier, Vollkorn',
    sourcesEn: 'Brazil nuts, fish, meat, eggs, whole grains',
  },
  {
    key: 'silicon_mg',
    category: 'minerals',
    labelDe: 'Silizium',
    labelEn: 'Silicon',
    unit: 'mg',
    target: 25,
    decimals: 1,
    functionDe: 'Kollagenbildung, Bindegewebe, Sehnen, Haut, Haare & Nägel.',
    functionEn: 'Collagen synthesis, connective tissue, tendons, skin & nails.',
    sourcesDe: 'Hafer, Hirse, Gerste, Vollkorn, Bananen, Mineralwasser',
    sourcesEn: 'Oats, millet, barley, whole grains, bananas, mineral water',
  },

  // =========================================================================
  // 3. ESSENTIELLE AMINOSÄUREN (9)
  // =========================================================================
  {
    key: 'leucine_g',
    category: 'amino_essential',
    labelDe: 'Leucin',
    labelEn: 'Leucine',
    unit: 'g',
    target: 3.0,
    decimals: 2,
    functionDe: 'Haupttrigger der Muskelproteinsynthese (mTOR) & Muskelerhalt.',
    functionEn: 'Primary trigger of muscle protein synthesis (mTOR) & retention.',
    sourcesDe: 'Whey, Hähnchen, Rind, Lachs, Quark, Eier, Soja',
    sourcesEn: 'Whey, chicken, beef, salmon, quark, eggs, soy',
  },
  {
    key: 'isoleucine_g',
    category: 'amino_essential',
    labelDe: 'Isoleucin',
    labelEn: 'Isoleucine',
    unit: 'g',
    target: 1.5,
    decimals: 2,
    functionDe: 'Muskelenergieversorgung, Regeneration & Blutzuckerregulation.',
    functionEn: 'Muscle energy supply, recovery & blood glucose regulation.',
    sourcesDe: 'Fleisch, Fisch, Eier, Milchprodukte, Linsen, Nüsse',
    sourcesEn: 'Meat, fish, eggs, dairy, lentils, nuts',
  },
  {
    key: 'valine_g',
    category: 'amino_essential',
    labelDe: 'Valin',
    labelEn: 'Valine',
    unit: 'g',
    target: 2.0,
    decimals: 2,
    functionDe: 'Muskelregeneration, Energiebereitstellung & Nervenfunktion.',
    functionEn: 'Muscle recovery, energy supply & nervous system function.',
    sourcesDe: 'Geflügel, Fisch, Quark, Käse, Hafer, Hülsenfrüchte',
    sourcesEn: 'Poultry, fish, quark, cheese, oats, legumes',
  },
  {
    key: 'lysine_g',
    category: 'amino_essential',
    labelDe: 'Lysin',
    labelEn: 'Lysine',
    unit: 'g',
    target: 2.5,
    decimals: 2,
    functionDe: 'Kollagenaufbau, Immunfunktion, Calciumaufnahme & Carnitin-Bildung.',
    functionEn: 'Collagen synthesis, immunity, calcium uptake & carnitine formation.',
    sourcesDe: 'Fleisch, Fisch, Milchprodukte, Eier, Hülsenfrüchte',
    sourcesEn: 'Meat, fish, dairy, eggs, legumes',
  },
  {
    key: 'methionine_g',
    category: 'amino_essential',
    labelDe: 'Methionin',
    labelEn: 'Methionine',
    unit: 'g',
    target: 1.0,
    decimals: 2,
    functionDe: 'Methylierungsprozesse, Leberentgiftung & Kreatin-Synthese.',
    functionEn: 'Methylation, liver detoxification & creatine synthesis.',
    sourcesDe: 'Eier, Fisch, Fleisch, Paranüsse, Sesam, Quark',
    sourcesEn: 'Eggs, fish, meat, Brazil nuts, sesame, quark',
  },
  {
    key: 'phenylalanine_g',
    category: 'amino_essential',
    labelDe: 'Phenylalanin',
    labelEn: 'Phenylalanine',
    unit: 'g',
    target: 2.0,
    decimals: 2,
    functionDe: 'Vorstufe für Tyrosin, Dopamin, Noradrenalin & Fokus.',
    functionEn: 'Precursor to tyrosine, dopamine, norepinephrine & focus.',
    sourcesDe: 'Fleisch, Fisch, Eier, Milchprodukte, Soja, Kürbiskerne',
    sourcesEn: 'Meat, fish, eggs, dairy, soy, pumpkin seeds',
  },
  {
    key: 'threonine_g',
    category: 'amino_essential',
    labelDe: 'Threonin',
    labelEn: 'Threonine',
    unit: 'g',
    target: 1.2,
    decimals: 2,
    functionDe: 'Kollagen, Elastin, Schleimhautschutz & Antikörperbildung.',
    functionEn: 'Collagen, elastin, gut barrier & antibody synthesis.',
    sourcesDe: 'Fleisch, Fisch, Quark, Eier, Linsen, Vollkorn',
    sourcesEn: 'Meat, fish, quark, eggs, lentils, whole grains',
  },
  {
    key: 'tryptophan_g',
    category: 'amino_essential',
    labelDe: 'Tryptophan',
    labelEn: 'Tryptophan',
    unit: 'g',
    target: 0.35,
    decimals: 2,
    functionDe: 'Vorstufe für Serotonin, Melatonin (Schlaf) & Stimmung.',
    functionEn: 'Precursor to serotonin, melatonin (sleep) & mood regulation.',
    sourcesDe: 'Geflügel, Eier, Käse, Haferflocken, Cashews, Bananen',
    sourcesEn: 'Poultry, eggs, cheese, oats, cashews, bananas',
  },
  {
    key: 'histidine_g',
    category: 'amino_essential',
    labelDe: 'Histidin',
    labelEn: 'Histidine',
    unit: 'g',
    target: 0.9,
    decimals: 2,
    functionDe: 'Carnosin-Bildung (Muskelpuffer), Hämoglobin & Gewebereparatur.',
    functionEn: 'Carnosine synthesis (muscle buffer), hemoglobin & tissue repair.',
    sourcesDe: 'Fleisch, Fisch, Geflügel, Milchprodukte, Vollkorn',
    sourcesEn: 'Meat, fish, poultry, dairy, whole grains',
  },

  // =========================================================================
  // 4. NICHT-ESSENTIELLE / BEDINGT ESSENTIELLE AMINOSÄUREN (13)
  // =========================================================================
  {
    key: 'l_alanyl_l_glutamine_g',
    category: 'amino_non_essential',
    labelDe: 'L-Alanyl-L-Glutamin',
    labelEn: 'L-Alanyl-L-Glutamine',
    unit: 'g',
    target: 1.0,
    decimals: 2,
    functionDe: 'Stabiles Dipeptid für Darmbarriere, Zellhydratation & Immunregeneration.',
    functionEn: 'Stable dipeptide for gut barrier, cellular hydration & immune recovery.',
    sourcesDe: 'Spezielle Supplemente / klinische Formulierungen (aus Alanin + Glutamin)',
    sourcesEn: 'Specialized supplements / clinical formulations (alanine + glutamine)',
  },
  {
    key: 'arginine_g',
    category: 'amino_non_essential',
    labelDe: 'Arginin',
    labelEn: 'Arginine',
    unit: 'g',
    target: 3.5,
    decimals: 2,
    functionDe: 'Stickstoffmonoxid-(NO)-Bildung, Durchblutung, Pump & Wundheilung.',
    functionEn: 'Nitric oxide (NO) synthesis, blood flow, pump & wound healing.',
    sourcesDe: 'Kürbiskerne, Erdnüsse, Geflügel, Rind, Fisch, Hülsenfrüchte',
    sourcesEn: 'Pumpkin seeds, peanuts, poultry, beef, fish, legumes',
  },
  {
    key: 'asparagine_g',
    category: 'amino_non_essential',
    labelDe: 'Asparagin',
    labelEn: 'Asparagine',
    unit: 'g',
    target: 2.5,
    decimals: 2,
    functionDe: 'Nervensystem, Harnstoffzyklus & Ammoniak-Entgiftung.',
    functionEn: 'Nervous system balance, urea cycle & ammonia clearance.',
    sourcesDe: 'Spargel, Kartoffeln, Fleisch, Eier, Milchprodukte, Hülsenfrüchte',
    sourcesEn: 'Asparagus, potatoes, meat, eggs, dairy, legumes',
  },
  {
    key: 'carnitine_mg',
    category: 'amino_non_essential',
    labelDe: 'Carnitin',
    labelEn: 'Carnitine',
    unit: 'mg',
    target: 100,
    decimals: 0,
    functionDe: 'Fettsäuretransport in die Mitochondrien zur Energiegewinnung.',
    functionEn: 'Long-chain fatty acid transport into mitochondria for energy.',
    sourcesDe: 'Rindfleisch, Lamm, Geflügel, Fisch, Milchprodukte',
    sourcesEn: 'Beef, lamb, poultry, fish, dairy',
  },
  {
    key: 'cysteine_g',
    category: 'amino_non_essential',
    labelDe: 'Cystein',
    labelEn: 'Cysteine',
    unit: 'g',
    target: 0.9,
    decimals: 2,
    functionDe: 'Glutathion-Vorstufe, Zellschutz, Entgiftung & Keratin (Haare/Nägel).',
    functionEn: 'Glutathione precursor, antioxidant defense & keratin structure.',
    sourcesDe: 'Eier, Geflügel, Haferflocken, Sonnenblumenkerne, Brokkoli',
    sourcesEn: 'Eggs, poultry, oats, sunflower seeds, broccoli',
  },
  {
    key: 'glutamic_acid_g',
    category: 'amino_non_essential',
    labelDe: 'Glutaminsäure',
    labelEn: 'Glutamic Acid',
    unit: 'g',
    target: 8.0,
    decimals: 1,
    functionDe: 'Neurotransmitter-Stoffwechsel, Gehirnenergie & Stickstofftransport.',
    functionEn: 'Neurotransmitter metabolism, brain energy & nitrogen transport.',
    sourcesDe: 'Käse, Fleisch, Fisch, Eier, Hülsenfrüchte, Tomaten',
    sourcesEn: 'Cheese, meat, fish, eggs, legumes, tomatoes',
  },
  {
    key: 'glutamine_g',
    category: 'amino_non_essential',
    labelDe: 'Glutamin',
    labelEn: 'Glutamine',
    unit: 'g',
    target: 5.0,
    decimals: 1,
    functionDe: 'Darmschleimhaut, Immunzellen, Regeneration & Säure-Basen-Haushalt.',
    functionEn: 'Gut mucosa fuel, immune cells, recovery & acid-base balance.',
    sourcesDe: 'Quark, Rind, Geflügel, Eier, Tofu, Kohl',
    sourcesEn: 'Quark, beef, poultry, eggs, tofu, cabbage',
  },
  {
    key: 'glutathione_mg',
    category: 'amino_non_essential',
    labelDe: 'L-Glutathion',
    labelEn: 'L-Glutathione',
    unit: 'mg',
    target: 50,
    decimals: 0,
    functionDe: 'Zentrales körpereigenes Antioxidans, Leber- & Zellschutz.',
    functionEn: 'Master endogenous antioxidant for liver & cellular defense.',
    sourcesDe: 'Avocado, Spinat, Brokkoli, Spargel, frisches Fleisch',
    sourcesEn: 'Avocado, spinach, broccoli, asparagus, fresh meat',
  },
  {
    key: 'glycine_g',
    category: 'amino_non_essential',
    labelDe: 'Glycin',
    labelEn: 'Glycine',
    unit: 'g',
    target: 3.0,
    decimals: 2,
    functionDe: 'Kollagen-Hauptbaustein, Sehnen, Schlafqualität & Kreatin-Synthese.',
    functionEn: 'Primary collagen building block, tendons, sleep & creatine synthesis.',
    sourcesDe: 'Kollagen, Fleisch, Fisch, Gelatine, Hülsenfrüchte, Spinat',
    sourcesEn: 'Collagen, meat, fish, gelatin, legumes, spinach',
  },
  {
    key: 'hydroxyproline_g',
    category: 'amino_non_essential',
    labelDe: 'Hydroxyprolin',
    labelEn: 'Hydroxyproline',
    unit: 'g',
    target: 1.0,
    decimals: 2,
    functionDe: 'Stabilisiert Kollagenfasern in Sehnen, Gelenkknorpel, Haut & Knochen.',
    functionEn: 'Stabilizes collagen fibers in tendons, cartilage, skin & bones.',
    sourcesDe: 'Knochenbrühe, Kollagen, Gelatine, Fleisch, Fisch',
    sourcesEn: 'Bone broth, collagen, gelatin, meat, fish',
  },
  {
    key: 'ornithine_mg',
    category: 'amino_non_essential',
    labelDe: 'Ornithin',
    labelEn: 'Ornithine',
    unit: 'mg',
    target: 500,
    decimals: 0,
    functionDe: 'Harnstoffzyklus, Ammoniak-Abbau nach Belastung & Regeneration.',
    functionEn: 'Urea cycle, post-exercise ammonia clearance & recovery.',
    sourcesDe: 'Fleisch, Fisch, Eier, Milchprodukte (auch aus Arginin gebildet)',
    sourcesEn: 'Meat, fish, eggs, dairy (also synthesized from arginine)',
  },
  {
    key: 'taurine_mg',
    category: 'amino_non_essential',
    labelDe: 'Taurin',
    labelEn: 'Taurine',
    unit: 'mg',
    target: 400,
    decimals: 0,
    functionDe: 'Zellhydratation, Herz- & Muskelfunktion, Gallensäure- & Nervenbalance.',
    functionEn: 'Cellular hydration, heart & muscle function, bile & nerve balance.',
    sourcesDe: 'Fisch, Meeresfrüchte, Fleisch, Geflügel, Energy Drinks',
    sourcesEn: 'Fish, seafood, meat, poultry, energy drinks',
  },
  {
    key: 'tyrosine_g',
    category: 'amino_non_essential',
    labelDe: 'Tyrosin',
    labelEn: 'Tyrosine',
    unit: 'g',
    target: 2.0,
    decimals: 2,
    functionDe: 'Dopamin-, Adrenalin- & Schilddrüsenhormon-Vorstufe, Stressfokus.',
    functionEn: 'Dopamine, adrenaline & thyroid hormone precursor, stress focus.',
    sourcesDe: 'Käse, Quark, Hähnchen, Fisch, Eier, Mandeln, Hafer',
    sourcesEn: 'Cheese, quark, chicken, fish, eggs, almonds, oats',
  },
]

// Average amino-acid profile per 1g mixed dietary protein (used when a logged food
// does not declare individual amino-acid breakdown explicitly).
const PROTEIN_AMINO_RATIOS: Partial<Record<ExtendedMicroKey, number>> = {
  leucine_g: 0.082,
  isoleucine_g: 0.048,
  valine_g: 0.056,
  lysine_g: 0.074,
  methionine_g: 0.023,
  phenylalanine_g: 0.045,
  threonine_g: 0.042,
  tryptophan_g: 0.012,
  histidine_g: 0.026,
  arginine_g: 0.054,
  asparagine_g: 0.044,
  cysteine_g: 0.015,
  glutamic_acid_g: 0.11,
  glutamine_g: 0.058,
  glycine_g: 0.042,
  tyrosine_g: 0.036,
}

function roundTo(val: number, decimals: 0 | 1 | 2): number {
  const factor = decimals === 0 ? 1 : decimals === 1 ? 10 : 100
  return Math.round(val * factor) / factor
}

/**
 * Computes daily totals for all 46 extended micronutrients:
 * - Sums explicit `extended_micros` from USDA / Open Food Facts / seed items
 * - Derives Chloride from Sodium (NaCl physiological ratio ~1.54×) when not explicit
 * - Estimates amino-acid intake from logged protein_g for foods lacking explicit amino data
 */
export function computeDailyExtendedMicros(
  entries: FoodLogEntry[]
): Record<ExtendedMicroKey, number> {
  const raw = {} as Record<ExtendedMicroKey, number>
  for (const def of EXTENDED_MICRO_DEFS) {
    raw[def.key] = 0
  }

  for (const entry of entries) {
    const n = entry.computed_nutrients
    const ext = n.extended_micros ?? {}

    for (const def of EXTENDED_MICRO_DEFS) {
      const explicitVal = ext[def.key]
      if (typeof explicitVal === 'number' && Number.isFinite(explicitVal) && explicitVal > 0) {
        raw[def.key] += explicitVal
      }
    }

    // Derive Chloride from Sodium if not explicitly supplied on this food
    if (!(ext.chloride_mg && ext.chloride_mg > 0) && n.sodium_mg > 0) {
      raw.chloride_mg += n.sodium_mg * 1.54
    }

    // Estimate amino acids from protein_g for foods without explicit amino-acid profile
    if (n.protein_g > 0) {
      for (const [k, ratio] of Object.entries(PROTEIN_AMINO_RATIOS) as [
        ExtendedMicroKey,
        number,
      ][]) {
        if (!(ext[k] && ext[k]! > 0)) {
          raw[k] += n.protein_g * ratio
        }
      }
    }
  }

  const rounded = {} as Record<ExtendedMicroKey, number>
  for (const def of EXTENDED_MICRO_DEFS) {
    rounded[def.key] = roundTo(raw[def.key], def.decimals)
  }
  return rounded
}
