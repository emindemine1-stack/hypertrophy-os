import {
  AlertTriangle,
  FolderPlus,
  Folders,
  Layers,
  Link2,
  Trash2,
  Unlink,
  X,
} from 'lucide-react'
import { useState } from 'react'
import type {
  Exercise,
  MuscleGroup,
  PeriodizationType,
  Program,
  WorkoutLog,
  WorkoutTemplate,
} from '../types/hypertrophy'
import { getEffectiveWorkingSets } from '../data/seedData'
import { computeWeeklyMuscleVolume, detectSplitOverlaps } from '../utils/hypertrophyEngine'

interface VolumeOverviewViewProps {
  program: Program
  exercises: Exercise[]
  activeWorkout: WorkoutLog
  isDeload: boolean
  weakPoints?: MuscleGroup[]
  onChangePeriodization: (type: PeriodizationType) => void
  onSelectWeek: (weekNumber: number) => void
  onToggleDeload: () => void
  onSelectWorkoutTemplate: (templateId: string) => void
  onCreateGroup: (name: string) => void
  onDeleteGroup: (groupId: string) => void
  onAssignWorkoutGroup: (workoutId: string, groupId: string | null) => void
}

const PERIODIZATION_MODES: { id: PeriodizationType; label: string; desc: string }[] = [
  { id: 'block', label: 'BLOCK', desc: 'Block 1 Technik/Volumen → Block 2 Intensität' },
  { id: 'wave', label: 'WAVE', desc: '3-Wochen-Zyklus inkl. Mini-Deload (W4)' },
  { id: 'step', label: 'STEP', desc: 'Schrittweiser Volumenaufbau (+1–2 Sets/Woche)' },
]

export function VolumeOverviewView({
  program,
  exercises,
  activeWorkout,
  isDeload,
  weakPoints = [],
  onChangePeriodization,
  onSelectWeek,
  onToggleDeload,
  onSelectWorkoutTemplate,
  onCreateGroup,
  onDeleteGroup,
  onAssignWorkoutGroup,
}: VolumeOverviewViewProps) {
  const [groupFilter, setGroupFilter] = useState<'all' | 'isolated' | string>('all')
  const [creatingGroup, setCreatingGroup] = useState(false)
  const [newGroupName, setNewGroupName] = useState('')
  const [assigningWorkout, setAssigningWorkout] = useState<WorkoutTemplate | null>(null)

  const groups = program.workout_groups ?? []
  const isolatedWorkouts = program.workouts.filter(
    (w) => !w.group_id || !groups.some((g) => g.id === w.group_id)
  )

  const rawRows = computeWeeklyMuscleVolume(program, exercises, activeWorkout, isDeload, groupFilter)
  // Prioritize Personal Tab weak-point muscles at the top of the volume tracker
  const rows = [...rawRows].sort((a, b) => {
    const aWp = weakPoints.includes(a.muscle) ? 1 : 0
    const bWp = weakPoints.includes(b.muscle) ? 1 : 0
    if (aWp !== bWp) return bWp - aWp
    return b.totalPlanned - a.totalPlanned
  })
  const overlaps = detectSplitOverlaps(program, exercises)
  const activeMode = PERIODIZATION_MODES.find((m) => m.id === program.periodization_type)

  const getWorkoutSets = (wk: WorkoutTemplate) =>
    wk.exercises.reduce((sum, te) => sum + getEffectiveWorkingSets(te.working_sets, isDeload), 0)

  const handleCreateGroupSubmit = () => {
    const trimmed = newGroupName.trim()
    if (!trimmed) return
    onCreateGroup(trimmed)
    setNewGroupName('')
    setCreatingGroup(false)
  }

  return (
    <div className="px-4 pt-safe pb-28 space-y-4">
      <header className="pt-3 space-y-1">
        <div className="font-tech text-xs tracking-[0.14em] text-[#8E8E8E]">
          SYS.02 // SPLIT-GRUPPEN & VOLUMEN
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#FFFFFF]">
          Split-Gruppen & Volumen
        </h1>
      </header>

      {/* Grouped Workouts Section */}
      <section className="n-card p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-tech text-xs tracking-wider text-[#8E8E8E] uppercase">
            <Folders className="w-3.5 h-3.5" />
            <span>WORKOUT-GRUPPEN</span>
          </div>
          <button
            id="create-workout-group-btn"
            type="button"
            onClick={() => setCreatingGroup((v) => !v)}
            className="touch-btn px-3 py-1 rounded-full bg-[#FFFFFF] text-[#000000] font-tech text-[11px] font-bold flex items-center gap-1"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>GRUPPE</span>
          </button>
        </div>

        {creatingGroup && (
          <div className="n-card-soft p-3 space-y-2.5 animate-pop">
            <label
              htmlFor="new-group-name-input"
              className="font-tech text-[11px] text-[#8E8E8E] uppercase block"
            >
              NEUE GRUPPE (Z. B. OBER-/UNTERKÖRPER, PUSH/PULL)
            </label>
            <div className="flex items-center gap-2">
              <input
                id="new-group-name-input"
                type="text"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCreateGroupSubmit()
                }}
                placeholder="Gruppenname…"
                autoFocus
                className="flex-1 h-10 px-3.5 rounded-full bg-[#000000] border border-white/[0.16] text-xs text-[#FFFFFF] placeholder:text-[#5C5C5C] focus:outline-none focus:border-[#FFFFFF]"
              />
              <button
                type="button"
                disabled={!newGroupName.trim()}
                onClick={handleCreateGroupSubmit}
                className="touch-btn h-10 px-4 rounded-full bg-[#FFFFFF] disabled:opacity-40 text-[#000000] font-tech text-xs font-bold"
              >
                OK
              </button>
            </div>
          </div>
        )}

        {/* Render each Named Group */}
        <div className="space-y-3">
          {groups.map((grp, gIdx) => {
            const members = program.workouts.filter((w) => w.group_id === grp.id)
            const groupTotalSets = members.reduce((s, w) => s + getWorkoutSets(w), 0)
            return (
              <div
                key={grp.id}
                className="rounded-2xl bg-[#161616] border border-white/[0.12] p-3 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-tech text-[10px] tracking-wider text-[#8E8E8E]">
                      <Link2 className="w-3 h-3 text-[#FFFFFF]" />
                      <span>
                        GRUPPE {String(gIdx + 1).padStart(2, '0')} // {members.length}{' '}
                        {members.length === 1 ? 'TAG' : 'TAGE'} · {groupTotalSets} SETS
                      </span>
                    </div>
                    <h2 className="text-sm font-bold text-[#FFFFFF] mt-0.5 truncate">{grp.name}</h2>
                  </div>
                  <button
                    type="button"
                    aria-label={`Gruppe ${grp.name} auflösen`}
                    title="Gruppe auflösen (Workouts werden isoliert)"
                    onClick={() => {
                      if (groupFilter === grp.id) setGroupFilter('all')
                      onDeleteGroup(grp.id)
                    }}
                    className="touch-btn w-7 h-7 rounded-full bg-[#1F1F1F] flex items-center justify-center text-[#7D7D7D] hover:text-[#D71921] shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {members.length === 0 ? (
                  <p className="font-tech text-[11px] text-[#666666] py-1">
                    Noch keine Tage zugeordnet — tippe bei einem Workout auf „GRUPPE“.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {members.map((wk) => {
                      const isCurrent = wk.id === activeWorkout.workout_template_id
                      return (
                        <div
                          key={wk.id}
                          className={`rounded-2xl border p-2.5 flex items-center justify-between gap-2 ${
                            isCurrent
                              ? 'bg-[#222222] border-white/40'
                              : 'bg-[#0F0F0F] border-white/[0.08]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onSelectWorkoutTemplate(wk.id)}
                            className="flex-1 min-w-0 text-left"
                          >
                            <div className="font-tech text-[10px] text-[#8E8E8E]">
                              {wk.day_label} · {getWorkoutSets(wk)} WORKING SETS
                            </div>
                            <div className="text-xs font-bold text-[#FFFFFF] truncate mt-0.5">
                              {wk.name}
                            </div>
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setAssigningWorkout(wk)}
                              className="touch-btn px-2.5 py-1 rounded-full bg-[#1C1C1C] border border-white/[0.12] font-tech text-[10px] font-bold text-[#CCCCCC]"
                            >
                              GRUPPE
                            </button>
                            <button
                              type="button"
                              onClick={() => onSelectWorkoutTemplate(wk.id)}
                              className={`touch-btn px-2.5 py-1 rounded-full font-tech text-[10px] font-bold ${
                                isCurrent
                                  ? 'bg-[#FFFFFF] text-[#000000]'
                                  : 'bg-white/[0.08] text-[#FFFFFF]'
                              }`}
                            >
                              {isCurrent ? 'AKTIV' : 'START'}
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}

          {/* Isolated / Standalone Days Section */}
          <div className="rounded-2xl bg-[#0D0D0D] border border-dashed border-white/[0.18] p-3 space-y-2.5">
            <div className="flex items-center gap-1.5 font-tech text-[10px] tracking-wider text-[#8E8E8E]">
              <Unlink className="w-3 h-3 text-[#D71921]" />
              <span>
                ISOLIERT // EIGENSTÄNDIGE TRAININGSTAGE ({isolatedWorkouts.length})
              </span>
            </div>

            {isolatedWorkouts.length === 0 ? (
              <p className="font-tech text-[11px] text-[#666666] py-1">
                Alle Trainingstage sind aktuell einer Gruppe zugeordnet.
              </p>
            ) : (
              <div className="space-y-1.5">
                {isolatedWorkouts.map((wk) => {
                  const isCurrent = wk.id === activeWorkout.workout_template_id
                  return (
                    <div
                      key={wk.id}
                      className={`rounded-2xl border p-2.5 flex items-center justify-between gap-2 ${
                        isCurrent
                          ? 'bg-[#222222] border-white/40'
                          : 'bg-[#141414] border-white/[0.08]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectWorkoutTemplate(wk.id)}
                        className="flex-1 min-w-0 text-left"
                      >
                        <div className="flex items-center gap-1.5 font-tech text-[10px] text-[#8E8E8E]">
                          <span className="text-[#D71921] font-bold">ISOLIERT</span>
                          <span>·</span>
                          <span>
                            {wk.day_label} · {getWorkoutSets(wk)} WORKING SETS
                          </span>
                        </div>
                        <div className="text-xs font-bold text-[#FFFFFF] truncate mt-0.5">
                          {wk.name}
                        </div>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setAssigningWorkout(wk)}
                          className="touch-btn px-2.5 py-1 rounded-full bg-[#1C1C1C] border border-white/[0.12] font-tech text-[10px] font-bold text-[#CCCCCC]"
                        >
                          GRUPPE
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectWorkoutTemplate(wk.id)}
                          className={`touch-btn px-2.5 py-1 rounded-full font-tech text-[10px] font-bold ${
                            isCurrent
                              ? 'bg-[#FFFFFF] text-[#000000]'
                              : 'bg-white/[0.08] text-[#FFFFFF]'
                          }`}
                        >
                          {isCurrent ? 'AKTIV' : 'START'}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Periodization & Deload Control Card */}
      <section className="n-card p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="font-tech text-xs tracking-wider text-[#8E8E8E] uppercase">
            PERIODISIERUNG
          </div>
          <button
            id="volume-deload-toggle"
            type="button"
            onClick={onToggleDeload}
            className={`touch-btn px-3 py-1 rounded-full font-tech text-xs font-bold border ${
              isDeload
                ? 'bg-[#D71921] border-[#D71921] text-[#FFFFFF]'
                : 'bg-[#1A1A1A] border-white/[0.15] text-[#CCCCCC]'
            }`}
          >
            {isDeload ? 'DELOAD AKTIV (-20 %)' : 'DELOAD AUS'}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {PERIODIZATION_MODES.map((m) => {
            const active = program.periodization_type === m.id
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangePeriodization(m.id)}
                className={`touch-btn h-10 rounded-full font-tech text-xs font-bold border ${
                  active
                    ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                    : 'bg-[#161616] border-white/[0.1] text-[#9E9E9E]'
                }`}
              >
                {m.label}
              </button>
            )
          })}
        </div>
        {activeMode && <p className="text-xs text-[#9E9E9E]">{activeMode.desc}</p>}

        <div className="grid grid-cols-4 gap-1.5 pt-2 n-divider">
          {program.weeks.map((w) => {
            const active = w.week_number === program.current_week_number
            return (
              <button
                key={w.week_number}
                type="button"
                onClick={() => onSelectWeek(w.week_number)}
                className={`touch-btn py-2 rounded-2xl font-tech text-xs font-bold border text-center ${
                  active
                    ? w.is_deload
                      ? 'bg-[#D71921] border-[#D71921] text-[#FFFFFF]'
                      : 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                    : 'bg-[#161616] border-white/[0.1] text-[#9E9E9E]'
                }`}
              >
                <div>W{w.week_number}</div>
                <div className="text-[9px] opacity-75">{w.is_deload ? 'DELOAD' : 'BUILD'}</div>
              </button>
            )
          })}
        </div>
      </section>

      {/* Split Overlap Warnings */}
      {overlaps.length > 0 && (
        <section aria-label="Überlappungswarnungen" className="space-y-2">
          {overlaps.map((warn, idx) => (
            <div
              key={`${warn.muscle}-${idx}`}
              className="rounded-2xl bg-[#1A0809] border border-[#D71921] p-3.5 flex items-start gap-2.5"
            >
              <AlertTriangle className="w-4 h-4 text-[#D71921] mt-0.5 shrink-0" />
              <div className="space-y-0.5 text-xs">
                <div className="font-tech font-bold text-[#FFFFFF] uppercase">
                  SPLIT-ÜBERLAPPUNG // {warn.muscle}
                </div>
                <p className="text-[#CCCCCC] leading-relaxed">{warn.detail}</p>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Muscle Group Volume Bars (Filterable by Group or Isolated) */}
      <section className="n-card p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-tech text-xs tracking-wider text-[#8E8E8E] uppercase">
            <Layers className="w-3.5 h-3.5" />
            <span>WORKING SETS PRO MUSKEL</span>
          </div>
          <div className="flex items-center gap-2 font-tech text-[10px] text-[#8E8E8E]">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#FFFFFF]" /> DIREKT
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#666666]" /> INDIREKT
            </span>
          </div>
        </div>

        {/* Group Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setGroupFilter('all')}
            className={`touch-btn px-3 py-1.5 rounded-full font-tech text-[11px] font-bold whitespace-nowrap border ${
              groupFilter === 'all'
                ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                : 'bg-[#161616] border-white/[0.12] text-[#9E9E9E]'
            }`}
          >
            ALLE ({program.workouts.length})
          </button>
          {groups.map((grp) => (
            <button
              key={grp.id}
              type="button"
              onClick={() => setGroupFilter(grp.id)}
              className={`touch-btn px-3 py-1.5 rounded-full font-tech text-[11px] font-bold whitespace-nowrap border ${
                groupFilter === grp.id
                  ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                  : 'bg-[#161616] border-white/[0.12] text-[#9E9E9E]'
              }`}
            >
              {grp.name.toUpperCase()}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setGroupFilter('isolated')}
            className={`touch-btn px-3 py-1.5 rounded-full font-tech text-[11px] font-bold whitespace-nowrap border ${
              groupFilter === 'isolated'
                ? 'bg-[#D71921] border-[#D71921] text-[#FFFFFF]'
                : 'bg-[#161616] border-white/[0.12] text-[#9E9E9E]'
            }`}
          >
            ISOLIERT ({isolatedWorkouts.length})
          </button>
        </div>

        <div className="space-y-3">
          {rows.length === 0 ? (
            <p className="font-tech text-xs text-[#6E6E6E] py-4 text-center">
              KEINE SÄTZE IN DIESER AUSWAHL
            </p>
          ) : (
            rows.map((row) => {
              const scaleMax = Math.max(row.targetMax + 2, row.totalPlanned + 2, 16)
              const directPct = Math.min(100, (row.directPlanned / scaleMax) * 100)
              const indirectPct = Math.min(100 - directPct, (row.indirectPlanned / scaleMax) * 100)
              const isOverMrv = row.totalPlanned > row.targetMax
              const isWeakPoint = weakPoints.includes(row.muscle)

              return (
                <div key={row.muscle} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#FFFFFF] flex items-center gap-1.5">
                      <span>{row.muscle}</span>
                      {isWeakPoint && (
                        <span className="font-tech text-[9px] px-1.5 py-0.5 rounded-full bg-[#FFFFFF] text-[#000000] font-bold">
                          ★ FOKUS
                        </span>
                      )}
                    </span>
                    <div className="font-tech text-[11px] flex items-center gap-2">
                      <span className={isOverMrv ? 'text-[#D71921] font-bold' : 'text-[#FFFFFF]'}>
                        {row.totalPlanned} Sets
                      </span>
                      <span className="text-[#7D7D7D]">
                        ({row.directPlanned}D + {row.indirectPlanned}I)
                      </span>
                      <span className="text-[#666666]">
                        Ziel {row.targetMin}–{row.targetMax}
                      </span>
                    </div>
                  </div>

                  <div className="h-2.5 w-full rounded-full bg-white/[0.08] overflow-hidden flex">
                    <div
                      className={`h-full transition-all duration-300 ${
                        isOverMrv ? 'bg-[#D71921]' : 'bg-[#FFFFFF]'
                      }`}
                      style={{ width: `${directPct}%` }}
                    />
                    <div
                      className="h-full bg-[#666666] transition-all duration-300"
                      style={{ width: `${indirectPct}%` }}
                    />
                  </div>

                  {row.totalCompleted > 0 && (
                    <div className="font-tech text-[10px] text-[#8E8E8E]">
                      HEUTE GELOGGT: {row.directCompleted} DIREKT
                      {row.indirectCompleted > 0 ? ` + ${row.indirectCompleted} INDIREKT` : ''}
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      </section>

      {/* Assign Workout to Group / Isolated Bottom Sheet */}
      {assigningWorkout && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm p-3"
          onClick={() => setAssigningWorkout(null)}
        >
          <div
            className="w-full max-w-md n-card p-4 space-y-3 animate-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-tech text-xs text-[#D71921] uppercase">
                  ZUGEHÖRIGKEIT // GRUPPE WÄHLEN
                </div>
                <h3 className="text-base font-bold text-[#FFFFFF] mt-0.5">
                  {assigningWorkout.name}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Schließen"
                onClick={() => setAssigningWorkout(null)}
                className="w-8 h-8 rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#CCCCCC]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              {groups.map((grp) => {
                const selected = assigningWorkout.group_id === grp.id
                return (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => {
                      onAssignWorkoutGroup(assigningWorkout.id, grp.id)
                      setAssigningWorkout(null)
                    }}
                    className={`touch-btn w-full px-4 py-3 rounded-2xl border flex items-center justify-between text-left ${
                      selected
                        ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                        : 'bg-[#161616] border-white/[0.12] text-[#FFFFFF]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Link2 className="w-4 h-4 shrink-0" />
                      <span className="text-sm font-bold truncate">{grp.name}</span>
                    </div>
                    {selected && <span className="font-tech text-[10px] font-bold">AKTIV</span>}
                  </button>
                )
              })}

              <button
                type="button"
                onClick={() => {
                  onAssignWorkoutGroup(assigningWorkout.id, null)
                  setAssigningWorkout(null)
                }}
                className={`touch-btn w-full px-4 py-3 rounded-2xl border flex items-center justify-between text-left ${
                  assigningWorkout.group_id === null
                    ? 'bg-[#D71921] border-[#D71921] text-[#FFFFFF]'
                    : 'bg-[#141414] border-dashed border-white/[0.2] text-[#CCCCCC]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Unlink className="w-4 h-4 shrink-0" />
                  <div>
                    <div className="text-sm font-bold">Isoliert (keine Gruppe)</div>
                    <div className="text-xs opacity-75">Eigenständiger Trainingstag</div>
                  </div>
                </div>
                {assigningWorkout.group_id === null && (
                  <span className="font-tech text-[10px] font-bold">AKTIV</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
