# HYPERTROPHY (HYPERTROPHY OS)

Minimalist, mobile-first **Gym, Hypertrophy, Food, Micronutrient & Fatty-Acid Tracking PWA** built with React 19, TypeScript, Vite, Tailwind CSS v4, and IndexedDB.

- **Live App:** https://emindemine1-stack.github.io/hypertrophy-os/
- **AI / LLM Plain-Text Overview:** https://emindemine1-stack.github.io/hypertrophy-os/llms.txt

## Features

### 1. Workout (`src/components/WorkoutView.tsx`)
- Create, rename, reorder, and delete your own custom splits & training days (no prescribed plans).
- Compact one-handed active set logging (`Set # | Previous | KG | REPS | ✓`), exercise swap, notes, and automatic floating rest timer.

### 2. Food (`src/components/FoodLogView.tsx`)
- **Non-shaming Macro Dashboard** (kcal, protein, carbs, fat; protects fat minimum first, then protein).
- **Multi-Modal Input → 1-Tap Review:** Free-text/voice NLP, live camera barcode scanner (`@zxing/browser` + Open Food Facts v2/v3 + Label-OCR fallback), and photo analysis.
- **Micros & Fatty Acids:**
  - 10 core micronutrients (Caffeine, Fiber, Potassium, Sodium, Magnesium, Iron, Zinc, Vitamin D, B12, C).
  - **`All` / `Alle` toggle:** Expands 46 additional vitamins, minerals, essential & non-essential amino acids (`src/data/extendedMicros.ts`) with tap-for-function & food sources.
  - **Fatty Acids card (`src/data/fattyAcids.ts`):** MUFA (~25–35 g/day), PUFA (~15–25 g/day), Omega-3 ALA (≥1.5 g/day), Omega-3 EPA/DHA (~250 mg/day), Omega-6, and live `Omega-6 : Omega-3` ratio (target ≤ 5:1).
- **Adaptive TDEE & EWMA Weight Trend** (`src/utils/nutritionEngine.ts`, `src/components/WeightTrendChart.tsx`) + integrated **Macro Calculator**.

### 3. Volume (`src/components/VolumeOverviewView.tsx`)
- Weekly direct & indirect working sets per muscle group.
- Monthly Training Calendar highlighting trained days with tap-for-details.

### 4. Profile (`src/components/PersonalTabView.tsx`)
- Weight & EWMA trend hub, 4/8/12-week weight & calorie forecast with custom target ETA, Coached/Collaborative modes, EN/DE language switcher (default: English).
- **1-Tap Copy for AI / Gemini** summary, JSON Backup Export/Import, and Tabula Rasa reset.

## Install on iPhone (for you & friends)
1. Open https://emindemine1-stack.github.io/hypertrophy-os/ in **Safari**.
2. Tap **Share** → **Add to Home Screen**.

## Privacy & Auto-Updates
- **100% Local & Isolated:** All workouts, food logs, weight history, and profile settings stay strictly in each device's local **IndexedDB**. No central server stores user data.
- **Automatic Updates:** Pushing to `main` deploys via GitHub Pages; installed PWAs update automatically on next launch via the Network-First Service Worker (`public/sw.js`) without wiping IndexedDB data.
