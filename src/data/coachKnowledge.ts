// ============================================================================
// HYPERTROPHY OS — Built-in Evidence-Based Coaching Knowledge Base
// Original synthesized principles for hypertrophy programming, volume, splits,
// progressive overload, weak-point arm/forearm specialization, and recovery.
// ============================================================================

export interface BuiltInKnowledgeModule {
  id: string
  titleDe: string
  titleEn: string
  summaryDe: string
  summaryEn: string
  tags: string[]
  content: string
}

export const BUILTIN_COACH_KNOWLEDGE: BuiltInKnowledgeModule[] = [
  {
    id: 'core-hypertrophy-pillars',
    titleDe: 'Hypertrophie-Grundlagen & Technik',
    titleEn: 'Hypertrophy Fundamentals & Execution',
    summaryDe: 'Spannung, saubere Technik, RPE/RIR & Progressive Overload',
    summaryEn: 'Mechanical tension, execution quality, RPE/RIR & progressive overload',
    tags: ['hypertrophy', 'overload', 'rpe', 'rir', 'technique', 'sets', 'reps', 'progression'],
    content: `CORE HYPERTROPHY PRINCIPLES:
1. Execution & Mind-Muscle Connection First: Control the eccentric (2-3s), hit full joint-friendly range of motion, and direct mechanical tension onto the target muscle rather than moving weight with momentum. If an exercise causes joint pain or poor stimulus despite good form, swap to a biomechanically better alternative.
2. Proximity to Failure (Effort): Working sets should land at RPE 8-9.5 (0.5-2 RIR). Keep heavy multi-joint compounds (squats, RDLs, heavy presses, rows) around RPE 8-9 for safety and fatigue management; push stable machines and isolations (curls, pushdowns, lateral raises, leg extensions, calves) to RPE 9-10.
3. Progressive Overload (Double Progression): Pick a rep range (e.g., 6-10 for compounds, 8-12 or 10-15 for isolations). Progress reps cleanly until hitting the top of the range across working sets, then increase load by ~2.5-5% and rebuild reps.
4. Warm-Up & Feeder Sets: Before the first heavy exercise of a pattern, perform 1-2 light warm-up sets (12-20 reps) to lubricate joints and drive blood flow, followed by 1-2 low-rep feeder sets (3-6 reps at ~70-85% working load) to prime the CNS without creating fatigue. Never count warm-ups or feeders as working sets.`,
  },
  {
    id: 'volume-frequency-splits',
    titleDe: 'Volumen, Frequenz & Split-Architektur',
    titleEn: 'Volume, Frequency & Split Architecture',
    summaryDe: '10–20 Sätze/Woche, 2× Frequenz & optimale 2–6-Tage-Splits',
    summaryEn: '10–20 sets/week, 2× frequency & optimal 2–6 day splits',
    tags: ['split', 'volume', 'frequency', 'upper', 'lower', 'ppl', 'full body', 'days', 'plan'],
    content: `VOLUME, FREQUENCY & SPLIT SELECTION:
1. Weekly Working Sets per Muscle: Effective hypertrophy range is 10-20 hard working sets/week per major muscle group.
   - Beginners: 10-12 sets/week (focus on execution and load progression, not junk volume).
   - Intermediates: 12-16 sets/week (higher intensity, balanced recovery).
   - Advanced / Priority Weak Points: 16-20 sets/week temporarily while keeping non-priority muscles at maintenance (~6-10 sets/week).
   - Avoid >8-10 hard sets for a single muscle in one session (diminishing returns / junk volume).
2. Frequency: Hit each major muscle ~2x/week for superior net protein synthesis and higher set quality. Smaller or priority muscles (side delts, rear delts, biceps, triceps, calves, forearms) can handle 2-3x/week.
3. Recommended Split by Weekly Availability:
   - 2 days/week: Full Body A / Full Body B (72h+ recovery between sessions).
   - 3 days/week: Full Body A / B / C (best frequency) OR Upper / Lower / Full Body OR Push / Pull / Legs (if user prefers lower frequency).
   - 4 days/week: Upper A / Lower A / Upper B / Lower B (gold-standard balanced intermediate split, e.g. Mon/Tue/Thu/Fri) OR Torso / Limbs (great for arm emphasis).
   - 5 days/week: Upper / Lower / Push / Pull / Legs (ULPPL) OR Upper / Lower / Upper / Lower / Specialization Day (Arms & Delts).
   - 6 days/week: Push A / Pull A / Legs A / Push B / Pull B / Legs B (keep per-session volume moderate: 14-18 total working sets/day).
4. Rest Periods:
   - Heavy compounds (squat, hinge, bench, overhead press, heavy rows/pulldowns): 120-180s.
   - Secondary compounds / machine presses & rows: 90-120s.
   - Isolations (curls, triceps extensions, lateral raises, calves, abs, forearms): 60-90s.
5. Exercise Order: Always place priority / weak-point muscles or demanding technical compounds early in the workout when fresh.`,
  },
  {
    id: 'arm-forearm-specialization',
    titleDe: 'Arm- & Unterarm-Spezialisierung',
    titleEn: 'Arm & Forearm Specialization',
    summaryDe: 'Bizeps-, Trizeps- & Unterarm-Biomechanik inkl. 3-Reiz-Modell',
    summaryEn: 'Biceps, triceps & forearm biomechanics including 3-stimulus model',
    tags: ['arms', 'biceps', 'triceps', 'forearms', 'arme', 'bizeps', 'trizeps', 'unterarme', 'weak point', 'grip'],
    content: `ARM & FOREARM SPECIALIZATION GUIDELINES:
1. Biceps (Hit all resistance profiles & elbow positions):
   - Stretched / shoulder-extended position (long head): Incline Dumbbell Curl or Behind-the-Back Cable Curl (8-12 reps).
   - Mid-range / compound flexion: EZ-Bar Curl, Barbell Curl, or Supinated Cable Curl (6-10 or 8-12 reps).
   - Shortened / brachialis & brachioradialis emphasis: Preacher Curl, Spider Curl, or Hammer Curl (10-15 reps).
   - Typical specialization volume: 12-18 direct working sets/week across 2-3 sessions (accounting for ~0.5 indirect sets from heavy rows/chin-ups).
2. Triceps (Balance all 3 heads):
   - Long head (stretched overhead): Overhead Cable Triceps Extension, Incline Skullcrushers, or Overhead DB Extension (8-12 or 10-15 reps).
   - Lateral & medial heads: Cable Pushdowns (bar or rope), Dips, or Close-Grip Press (8-12 reps).
   - Typical specialization volume: 12-16 direct working sets/week across 2-3 sessions (accounting for pressing overlap).
3. Forearms (3-Pronged Stimulus Model):
   - Strength / Grip focus: Heavy Barbell Holds, Farmer Carries, or Dead Hangs (2-3 sets, 20-30s holds, RPE 8-9).
   - Hypertrophy focus: Wrist Curls (flexors), Reverse Wrist Curls (extensors), and Reverse EZ-Bar / Hammer Curls (brachioradialis) for 10-15 controlled reps.
   - Metabolic / Pump finishers: High-rep Behind-the-Back Cable Wrist Curls or Finger Curls (15-25 reps, 45-60s rest).
   - Frequency: 2-3x/week (6-12 direct sets/week) placed at the end of Pull/Upper/Arm sessions so grip fatigue never compromises heavy back work.`,
  },
  {
    id: 'recovery-deload-nutrition',
    titleDe: 'Regeneration, Deloads & Diät-Anpassung',
    titleEn: 'Recovery, Deloads & Deficit Adjustments',
    summaryDe: 'Deload-Timing, Schlafzyklen, LISS-Cardio & Cut-Volumen',
    summaryEn: 'Deload timing, sleep cycles, LISS cardio & deficit volume management',
    tags: ['deload', 'recovery', 'sleep', 'cut', 'deficit', 'bulk', 'surplus', 'cardio', 'fatigue', 'pain'],
    content: `RECOVERY, DELOADS & NUTRITION ALIGNMENT:
1. Deloading: Schedule a reactive or proactive deload every 4-8 weeks when performance stalls, joints ache, or systemic fatigue accumulates. Cut working set volume by ~20-40%, keep loads moderate, and stop 3-4 reps short of failure.
2. Sleep & Recovery: Target ~7.5 hours (~5 full 90-min sleep cycles). Only train a muscle again once local soreness and performance have sufficiently recovered.
3. Cardio & Work Capacity: If cardiovascular fatigue limits lifting sets, add 2-3x/week 30-40 min brisk walking (LISS) preferably on rest days or separated from leg sessions.
4. Training in a Caloric Deficit (Cut): Recovery capacity drops in a deficit. Maintain training intensity (load on the bar) to preserve muscle mass, trim unnecessary junk volume toward the lower-middle range (10-14 sets/muscle/week), and avoid excessive failure on axial compounds.
5. Exercise Rotation: Keep core movement patterns stable for 6-12 weeks to track real progressive overload; rotate secondary/isolation movements only when progression plateaus or joints become irritated.`,
  },
]

export function getAllBuiltInKnowledgeText(): string {
  return BUILTIN_COACH_KNOWLEDGE.map((m) => `### ${m.titleEn}\n${m.content}`).join('\n\n')
}
