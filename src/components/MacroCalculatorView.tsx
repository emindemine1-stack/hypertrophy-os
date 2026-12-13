import { Activity, Flame, Minus, Plus, Zap } from 'lucide-react'
import type { MacroGoal, MacroProfile } from '../types/hypertrophy'
import { calculateMacros } from '../utils/hypertrophyEngine'

interface MacroCalculatorViewProps {
  profile: MacroProfile
  onChangeProfile: (patch: Partial<MacroProfile>) => void
}

const GOALS: { id: MacroGoal; label: string; sub: string }[] = [
  { id: 'cut', label: 'DIÄT', sub: '-15 %' },
  { id: 'maintain', label: 'ERHALT', sub: '0 %' },
  { id: 'bulk', label: 'AUFBAU', sub: '+10 %' },
]

const ACTIVITIES: { value: number; label: string }[] = [
  { value: 1.35, label: 'Büro · 3× Gym' },
  { value: 1.55, label: 'Aktiv · 4× Gym' },
  { value: 1.72, label: 'Sehr aktiv · 5–6×' },
]

export function MacroCalculatorView({ profile, onChangeProfile }: MacroCalculatorViewProps) {
  const result = calculateMacros(profile)
  const totalMacroKcal = Math.max(1, result.proteinG * 4 + result.fatG * 9 + result.carbsG * 4)
  const pPct = Math.round(((result.proteinG * 4) / totalMacroKcal) * 100)
  const cPct = Math.round(((result.carbsG * 4) / totalMacroKcal) * 100)
  const fPct = Math.max(0, 100 - pPct - cPct)

  return (
    <div className="px-4 pt-safe pb-28 space-y-4">
      <header className="pt-3 space-y-1">
        <div className="font-tech text-xs tracking-[0.14em] text-[#8E8E8E]">
          SYS.03 // NUTRITION & AUTOREGULATION
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#FFFFFF]">
          Ernährungs- & Makro-Rechner
        </h1>
      </header>

      {/* Telemetry Output Card */}
      <section className="n-card p-4 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="font-tech text-xs tracking-wider text-[#8E8E8E] uppercase">
              ZIEL-KALORIEN / TAG
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span
                id="macro-final-kcal"
                className="font-tech text-3xl font-bold text-[#FFFFFF]"
              >
                {result.finalCalories.toLocaleString('de-DE')}
              </span>
              <span className="font-tech text-xs text-[#8E8E8E]">KCAL</span>
            </div>
            <div className="font-tech text-[11px] text-[#7D7D7D] mt-0.5">
              TDEE {result.tdee.toLocaleString('de-DE')} · BMR {result.bmr.toLocaleString('de-DE')}
            </div>
          </div>

          <div className="w-10 h-10 rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#FFFFFF]">
            <Flame className="w-5 h-5" />
          </div>
        </div>

        {/* 3 Macro Tiles */}
        <div className="grid grid-cols-3 gap-2">
          <div className="n-card-soft p-3 text-center">
            <div className="font-tech text-[10px] text-[#8E8E8E]">PROTEIN</div>
            <div className="font-tech text-lg font-bold text-[#FFFFFF] mt-0.5">
              {result.proteinG}g
            </div>
            <div className="font-tech text-[10px] text-[#7D7D7D]">{pPct} %</div>
          </div>
          <div className="n-card-soft p-3 text-center">
            <div className="font-tech text-[10px] text-[#8E8E8E]">CARBS</div>
            <div className="font-tech text-lg font-bold text-[#FFFFFF] mt-0.5">
              {result.carbsG}g
            </div>
            <div className="font-tech text-[10px] text-[#7D7D7D]">{cPct} %</div>
          </div>
          <div className="n-card-soft p-3 text-center">
            <div className="font-tech text-[10px] text-[#8E8E8E]">FETT</div>
            <div className="font-tech text-lg font-bold text-[#FFFFFF] mt-0.5">
              {result.fatG}g
            </div>
            <div className="font-tech text-[10px] text-[#7D7D7D]">{fPct} %</div>
          </div>
        </div>

        {/* Visual Split Bar */}
        <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-white/[0.08]">
          <div className="bg-[#FFFFFF]" style={{ width: `${pPct}%` }} />
          <div className="bg-[#8E8E8E]" style={{ width: `${cPct}%` }} />
          <div className="bg-[#D71921]" style={{ width: `${fPct}%` }} />
        </div>

        {/* 10% Plateau Adjustment Switch */}
        <div className="pt-3 n-divider space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#D71921]" />
              <div>
                <div className="text-sm font-bold text-[#FFFFFF]">
                  10-%-Plateau-Anpassung
                </div>
                <div className="font-tech text-[11px] text-[#8E8E8E]">
                  5 % KALORIEN // 5 % AKTIVITÄT
                </div>
              </div>
            </div>
            <button
              id="macro-plateau-toggle"
              type="button"
              role="switch"
              aria-checked={profile.plateau_active}
              onClick={() => onChangeProfile({ plateau_active: !profile.plateau_active })}
              className={`w-12 h-7 rounded-full p-1 transition-colors border shrink-0 ${
                profile.plateau_active
                  ? 'bg-[#D71921] border-[#D71921]'
                  : 'bg-[#1C1C1C] border-white/[0.16]'
              }`}
            >
              <span
                className={`block w-[18px] h-[18px] rounded-full bg-[#FFFFFF] transition-transform ${
                  profile.plateau_active ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {result.plateauSummary && (
            <div className="rounded-2xl bg-[#1A0809] border border-[#D71921]/70 p-3 flex items-start gap-2 text-xs text-[#FFFFFF] animate-pop">
              <Activity className="w-4 h-4 text-[#D71921] mt-0.5 shrink-0" />
              <span>{result.plateauSummary}</span>
            </div>
          )}
        </div>
      </section>

      {/* Parameter Inputs */}
      <section className="n-card p-4 space-y-4">
        <div className="font-tech text-xs tracking-wider text-[#8E8E8E] uppercase">
          PARAMETER
        </div>

        {/* Goal Selector */}
        <div className="grid grid-cols-3 gap-2">
          {GOALS.map((g) => {
            const active = profile.goal === g.id
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => onChangeProfile({ goal: g.id })}
                className={`touch-btn py-2.5 rounded-2xl border font-tech text-center ${
                  active
                    ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                    : 'bg-[#161616] border-white/[0.1] text-[#9E9E9E]'
                }`}
              >
                <div className="text-xs font-bold">{g.label}</div>
                <div className="text-[10px] opacity-75">{g.sub}</div>
              </button>
            )
          })}
        </div>

        {/* Bodyweight & Height Steppers */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <span className="font-tech text-[11px] text-[#8E8E8E]">GEWICHT (KG)</span>
            <div className="flex items-center h-11 rounded-full bg-[#000000] border border-white/[0.14] p-1">
              <button
                type="button"
                onClick={() =>
                  onChangeProfile({
                    bodyweight_kg: Math.max(40, Math.round((profile.bodyweight_kg - 0.5) * 10) / 10),
                  })
                }
                className="touch-btn w-8 h-full rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#FFFFFF]"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="flex-1 text-center font-tech text-sm font-bold text-[#FFFFFF]">
                {profile.bodyweight_kg}
              </span>
              <button
                type="button"
                onClick={() =>
                  onChangeProfile({
                    bodyweight_kg: Math.min(200, Math.round((profile.bodyweight_kg + 0.5) * 10) / 10),
                  })
                }
                className="touch-btn w-8 h-full rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#FFFFFF]"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <span className="font-tech text-[11px] text-[#8E8E8E]">GRÖSSE (CM)</span>
            <div className="flex items-center h-11 rounded-full bg-[#000000] border border-white/[0.14] p-1">
              <button
                type="button"
                onClick={() => onChangeProfile({ height_cm: Math.max(140, profile.height_cm - 1) })}
                className="touch-btn w-8 h-full rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#FFFFFF]"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="flex-1 text-center font-tech text-sm font-bold text-[#FFFFFF]">
                {profile.height_cm}
              </span>
              <button
                type="button"
                onClick={() => onChangeProfile({ height_cm: Math.min(220, profile.height_cm + 1) })}
                className="touch-btn w-8 h-full rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#FFFFFF]"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Activity Factor */}
        <div className="space-y-1.5">
          <span className="font-tech text-[11px] text-[#8E8E8E]">AKTIVITÄTSNIVEAU</span>
          <div className="grid grid-cols-3 gap-1.5">
            {ACTIVITIES.map((a) => {
              const active = Math.abs(profile.activity_factor - a.value) < 0.05
              return (
                <button
                  key={a.value}
                  type="button"
                  onClick={() => onChangeProfile({ activity_factor: a.value })}
                  className={`touch-btn px-2 py-2 rounded-2xl border text-[11px] font-semibold text-center ${
                    active
                      ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                      : 'bg-[#161616] border-white/[0.1] text-[#9E9E9E]'
                  }`}
                >
                  {a.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Protein & Fat g/kg */}
        <div className="grid grid-cols-2 gap-3 pt-2 n-divider">
          <label className="space-y-1 block">
            <div className="flex justify-between font-tech text-[11px]">
              <span className="text-[#8E8E8E]">PROTEIN</span>
              <span className="text-[#FFFFFF] font-bold">{profile.protein_per_kg} g/kg</span>
            </div>
            <input
              type="range"
              min="1.6"
              max="2.6"
              step="0.1"
              value={profile.protein_per_kg}
              onChange={(e) => onChangeProfile({ protein_per_kg: Number(e.target.value) })}
              className="w-full accent-[#FFFFFF]"
            />
          </label>
          <label className="space-y-1 block">
            <div className="flex justify-between font-tech text-[11px]">
              <span className="text-[#8E8E8E]">FETT</span>
              <span className="text-[#FFFFFF] font-bold">{profile.fat_per_kg} g/kg</span>
            </div>
            <input
              type="range"
              min="0.6"
              max="1.2"
              step="0.1"
              value={profile.fat_per_kg}
              onChange={(e) => onChangeProfile({ fat_per_kg: Number(e.target.value) })}
              className="w-full accent-[#D71921]"
            />
          </label>
        </div>
      </section>
    </div>
  )
}
