import { BarChart3, Layers } from 'lucide-react'
import { useMemo } from 'react'
import type { Exercise, Program, WorkoutLog } from '../types/hypertrophy'
import { computeWeeklyMuscleVolume } from '../utils/hypertrophyEngine'

interface VolumeOverviewViewProps {
  program: Program
  exercises: Exercise[]
  activeWorkout: WorkoutLog | null
  workoutHistory: WorkoutLog[]
  nowMs: number
}

export function VolumeOverviewView({
  program,
  exercises,
  activeWorkout,
  workoutHistory,
  nowMs,
}: VolumeOverviewViewProps) {
  const rows = useMemo(
    () => computeWeeklyMuscleVolume(program, exercises, activeWorkout, workoutHistory, nowMs),
    [program, exercises, activeWorkout, workoutHistory, nowMs]
  )

  const totalPlannedDirect = useMemo(
    () => rows.reduce((sum, r) => sum + r.directPlanned, 0),
    [rows]
  )
  const totalLoggedDirect = useMemo(
    () => rows.reduce((sum, r) => sum + r.directCompleted, 0),
    [rows]
  )

  return (
    <div className="pb-28">
      {/* iOS Safe-Area Sticky Header */}
      <header className="sticky top-0 z-30 bg-[#000000]/92 backdrop-blur-md border-b border-white/[0.08] px-4 pb-3 pt-safe-header">
        <h1 className="text-xl font-extrabold tracking-tight text-[#FFFFFF]">Volumen</h1>
        <p className="text-xs text-[#8E8E8E]">Working Sets pro Muskelgruppe</p>
      </header>

      <div className="px-3.5 pt-4 space-y-4">
        {/* Compact KPI Strip */}
        <section className="grid grid-cols-3 gap-2 text-center">
          <div className="n-card p-3">
            <div className="text-[11px] text-[#8E8E8E]">Tage</div>
            <div className="font-tech text-lg font-bold text-[#FFFFFF] mt-0.5">
              {program.workouts.length}
            </div>
          </div>
          <div className="n-card p-3">
            <div className="text-[11px] text-[#8E8E8E]">Geplant / Wo</div>
            <div className="font-tech text-lg font-bold text-[#FFFFFF] mt-0.5">
              {totalPlannedDirect}
            </div>
          </div>
          <div className="n-card p-3">
            <div className="text-[11px] text-[#8E8E8E]">Geloggt (7T)</div>
            <div className="font-tech text-lg font-bold text-[#FFFFFF] mt-0.5">
              {totalLoggedDirect}
            </div>
          </div>
        </section>

        {/* Working Sets per Muscle */}
        <section className="n-card p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#8E8E8E]">
              <Layers className="w-3.5 h-3.5 text-[#FFFFFF]" />
              <span>Working Sets pro Muskel</span>
            </div>
            <div className="flex items-center gap-2.5 text-[11px] text-[#8E8E8E]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#FFFFFF]" /> Direkt
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#666666]" /> Indirekt
              </span>
            </div>
          </div>

          {rows.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <BarChart3 className="w-6 h-6 text-[#666666] mx-auto" />
              <div className="text-sm font-semibold text-[#FFFFFF]">Noch kein Volumen</div>
              <p className="text-xs text-[#8E8E8E] max-w-xs mx-auto leading-relaxed">
                Lege im Workout-Tab deine Trainingstage und Übungen an — hier siehst du automatisch
                deine direkten und indirekten Sätze pro Muskel.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {rows.map((row) => {
                const scaleMax = Math.max(row.targetMax + 2, row.totalPlanned + 2, 16)
                const directPct = Math.min(100, (row.directPlanned / scaleMax) * 100)
                const indirectPct = Math.min(100 - directPct, (row.indirectPlanned / scaleMax) * 100)

                return (
                  <div key={row.muscle} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#FFFFFF]">{row.muscle}</span>
                      <div className="font-tech text-[11px] flex items-center gap-1.5">
                        <span className="text-[#FFFFFF] font-bold">{row.totalPlanned} Sets</span>
                        <span className="text-[#7D7D7D]">
                          ({row.directPlanned}D
                          {row.indirectPlanned > 0 ? ` + ${row.indirectPlanned}I` : ''})
                        </span>
                      </div>
                    </div>

                    <div className="h-2.5 w-full rounded-full bg-white/[0.08] overflow-hidden flex">
                      <div
                        className="h-full bg-[#FFFFFF] transition-all duration-300"
                        style={{ width: `${directPct}%` }}
                      />
                      <div
                        className="h-full bg-[#666666] transition-all duration-300"
                        style={{ width: `${indirectPct}%` }}
                      />
                    </div>

                    {row.totalCompleted > 0 && (
                      <div className="text-[11px] text-[#8E8E8E]">
                        Letzte 7 Tage geloggt: {row.directCompleted} direkt
                        {row.indirectCompleted > 0 ? ` + ${row.indirectCompleted} indirekt` : ''}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
