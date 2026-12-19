/**
 * Revision 3 (Dec 2026), applies from Block 5. Source: hypertrophy_program.md.
 *
 * What changed from Revision 2: about 66 working sets a week instead of 82,
 * sessions capped at 45–50 min, chest/arms/legs prioritised, no heavy spinal
 * loading (front squat, RDL, rows and the overhead press are gone), arm and
 * delt isolation run as supersets, calisthenics (chin-up, dip, push-up ladder)
 * and lower-back rehab (McGill Big 3, 45° back extension) added.
 *
 * Exercise ids are reused from Revision 2 wherever the movement is the same,
 * so history, prefill and progression carry straight over. An id can appear in
 * more than one session when it is genuinely the same exercise with the same
 * rep range (the leg extension is on both lower days).
 *
 * Extra fields used by Revision 3:
 *   superset   'A' | 'B' | 'C' — consecutive slots sharing a key are done as a
 *              pair: no rest after the first, rest after the second
 *   rest       { min, max } seconds — overrides the tier default
 *   tier       'main' | 'secondary' | 'isolation' | 'rehab'. Rehab work has no
 *              phase RIR target, a floor of 3, and only progresses after the
 *              top of the range in `requireTopSessions` sessions running
 *   firstHint  what to do the first time an exercise is logged
 *   nextRung   for bodyweight progressions: the id to move to once every set
 *              reaches the top of the range
 *   loadStepKg overrides the equipment load step
 *   replaces   Revision 2 slot ids this slot took over; your own exercises used
 *              in those slots are offered here too
 */

const MACHINE_ISO_REST = { min: 90, max: 120 };
const SUPERSET_REST = { min: 60, max: 90 };

const PUSHUP_LADDER = [
  { id: 'pushup', name: 'Push-Up' },
  { id: 'pushup-feet-elevated', name: 'Feet-Elevated Push-Up' },
  { id: 'pushup-deficit', name: 'Deficit Push-Up (handles or plates)' },
  { id: 'pushup-deficit-elevated', name: 'Deficit + Feet-Elevated Push-Up' },
  { id: 'pushup-weighted', name: 'Weighted Push-Up', beltLoaded: true, loadStepKg: 5 }
].map((rung, i, all) => ({
  ...rung,
  equipment: 'bodyweight',
  repLow: 10, repHigh: 20,
  nextRung: all[i + 1]?.id ?? null
}));

export const PROGRAM_R3 = {
  upperA: {
    name: 'Upper A',
    subtitle: 'Chest and Biceps',
    warmup: 'Band pull-apart or face pull 2 × 15–20, then 1–2 ramp-up sets on the bench.',
    exercises: [
      {
        id: 'bench', name: 'Barbell Bench Press',
        repLow: 6, repHigh: 10, listedSets: 3,
        isMainCompound: true, isAxial: false, isUpper: true,
        tier: 'main', equipment: 'barbell', rirFloor: 1,
        alternates: [
          { id: 'db-bench', name: 'Dumbbell Bench Press', equipment: 'dumbbell' },
          { id: 'machine-chest-press', name: 'Machine Chest Press', equipment: 'machine' }
        ]
      },
      {
        id: 'chinup', name: 'Weighted Chin-Up',
        repLow: 6, repHigh: 12, listedSets: 3,
        isMainCompound: true, isAxial: false, isUpper: true,
        tier: 'secondary', equipment: 'bodyweight', beltLoaded: true, rirFloor: 1,
        firstHint: 'Bodyweight gives you 12–14, so start weighted: about +5 kg on the belt, aiming for 8–10 on set 1.',
        alternates: [
          { id: 'supinated-pulldown', name: 'Supinated-Grip Lat Pulldown', equipment: 'machine' }
        ]
      },
      {
        id: 'dip', name: 'Dip (chest lean)',
        repLow: 8, repHigh: 12, listedSets: 3,
        isMainCompound: true, isAxial: false, isUpper: true,
        tier: 'secondary', equipment: 'bodyweight', beltLoaded: true, rirFloor: 1,
        firstHint: 'Start at bodyweight. Lean forward, elbows about 45°, lower to a comfortable stretch.',
        alternates: [
          { id: 'machine-dip', name: 'Machine Dip', equipment: 'machine' },
          { id: 'pushup-deficit-a', name: 'Deficit Push-Up', equipment: 'bodyweight', repLow: 10, repHigh: 20 }
        ]
      },
      {
        id: 'incline-db-curl', name: 'Incline DB Curl',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        tier: 'isolation', equipment: 'dumbbell', rirFloor: 0,
        superset: 'A', replaces: ['bicep-curl'],
        firstHint: 'Bench at 45–60°. Arms hang straight down; no swinging.',
        alternates: [
          { id: 'cable-curl', name: 'Bayesian / Cable Curl', equipment: 'machine' },
          { id: 'db-curl', name: 'Dumbbell Curl', equipment: 'dumbbell' },
          { id: 'preacher-curl', name: 'Preacher Curl (EZ or machine)', equipment: 'machine' }
        ]
      },
      {
        id: 'tricep-pushdown', name: 'Rope Tricep Pushdown',
        repLow: 12, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        tier: 'isolation', equipment: 'machine', rirFloor: 0,
        superset: 'A', rest: SUPERSET_REST,
        alternates: [
          { id: 'db-kickback', name: 'Dumbbell Kickback', equipment: 'dumbbell' },
          { id: 'bar-pushdown', name: 'Straight / V-Bar Pushdown', equipment: 'machine' },
          { id: 'cable-kickback', name: 'Cable Kickback', equipment: 'machine' }
        ]
      },
      {
        id: 'cable-lateral', name: 'Cable Lateral Raise',
        repLow: 12, repHigh: 20, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        tier: 'isolation', equipment: 'machine', rirFloor: 0,
        replaces: ['db-lateral-b'],
        alternates: [
          { id: 'db-lateral-a', name: 'Dumbbell Lateral Raise', equipment: 'dumbbell' },
          { id: 'machine-lateral', name: 'Lateral Raise Machine', equipment: 'machine' }
        ]
      }
    ]
  },

  lowerA: {
    name: 'Lower A',
    subtitle: 'Quads',
    prep: 'mcgill',
    warmup: 'McGill Big 3, then 3–5 min on the bike.',
    exercises: [
      {
        id: 'hack-squat-sub', name: 'Hack Squat',
        repLow: 8, repHigh: 12, listedSets: 3,
        isMainCompound: true, isAxial: false, isUpper: false,
        tier: 'main', equipment: 'machine', rirFloor: 1,
        firstHint: 'Depth only as far as the pelvis stays put (no tuck at the bottom). Back stays on the pad.',
        alternates: [
          { id: 'pendulum-squat', name: 'Pendulum Squat', equipment: 'machine' },
          { id: 'belt-squat', name: 'Belt Squat', equipment: 'machine' },
          { id: 'leg-press-low', name: 'Leg Press (feet low and narrow)', equipment: 'machine' }
        ]
      },
      {
        id: 'leg-extension', name: 'Leg Extension',
        repLow: 12, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: false,
        tier: 'isolation', equipment: 'machine', rirFloor: 0, rest: MACHINE_ISO_REST,
        alternates: [
          { id: 'sl-leg-extension', name: 'Single-Leg Extension', equipment: 'machine' }
        ]
      },
      {
        id: 'seated-leg-curl-a', name: 'Seated Leg Curl',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: false,
        tier: 'isolation', equipment: 'machine', rirFloor: 0, rest: MACHINE_ISO_REST,
        alternates: [
          { id: 'lying-curl-a', name: 'Lying Leg Curl', equipment: 'machine' },
          { id: 'standing-curl-a', name: 'Standing Single-Leg Curl', equipment: 'machine' }
        ]
      },
      {
        id: 'leg-press-calf', name: 'Leg-Press Calf Raise',
        repLow: 12, repHigh: 20, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: false,
        tier: 'isolation', equipment: 'machine', rirFloor: 0,
        firstHint: 'Full stretch with a 1 s pause at the bottom. Add reps to 20 before adding load.',
        alternates: [
          { id: 'seated-calf-sub', name: 'Seated Calf Raise', equipment: 'machine' },
          { id: 'standing-calf', name: 'Standing Calf Raise (only if the back feels good)', equipment: 'machine' }
        ]
      }
    ]
  },

  upperB: {
    name: 'Upper B',
    subtitle: 'Chest and Arms',
    warmup: 'Band pull-apart or face pull 2 × 15–20, then 1–2 ramp-up sets on the incline press.',
    exercises: [
      {
        id: 'incline-db', name: 'Incline Dumbbell Press',
        repLow: 8, repHigh: 12, listedSets: 3,
        isMainCompound: true, isAxial: false, isUpper: true,
        tier: 'main', equipment: 'dumbbell', rirFloor: 1,
        alternates: [
          { id: 'incline-machine', name: 'Incline Machine Press', equipment: 'machine' },
          { id: 'incline-smith', name: 'Incline Smith Press', equipment: 'machine' },
          { id: 'incline-barbell', name: 'Incline Barbell Press', equipment: 'barbell' }
        ]
      },
      {
        id: 'pullup', name: 'Pull-Up',
        repLow: 6, repHigh: 12, listedSets: 3,
        isMainCompound: true, isAxial: false, isUpper: true,
        tier: 'secondary', equipment: 'bodyweight', beltLoaded: true, rirFloor: 1,
        alternates: [
          { id: 'lat-pulldown', name: 'Lat Pulldown', equipment: 'machine' },
          { id: 'neutral-pulldown', name: 'Neutral-Grip Pulldown', equipment: 'machine' }
        ]
      },
      {
        ...PUSHUP_LADDER[0],
        listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        tier: 'secondary', rirFloor: 1,
        rest: { min: 90, max: 120 },
        firstHint: 'Pick the rung where set 1 lands at 12–15 reps.',
        alternates: [
          ...PUSHUP_LADDER.slice(1),
          { id: 'cable-fly', name: 'Cable Fly', equipment: 'machine', repLow: 10, repHigh: 15, nextRung: null },
          { id: 'pec-deck', name: 'Pec Deck', equipment: 'machine', repLow: 10, repHigh: 15, nextRung: null }
        ]
      },
      {
        id: 'hammer-curl', name: 'Hammer Curl',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        tier: 'isolation', equipment: 'dumbbell', rirFloor: 0,
        superset: 'B',
        alternates: [
          { id: 'cross-hammer', name: 'Cross-Body Hammer Curl', equipment: 'dumbbell' },
          { id: 'rope-hammer', name: 'Cable Rope Hammer Curl', equipment: 'machine' }
        ]
      },
      {
        id: 'overhead-tri', name: 'Overhead Cable Tricep Extension',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        tier: 'isolation', equipment: 'machine', rirFloor: 0,
        superset: 'B', rest: SUPERSET_REST,
        alternates: [
          { id: 'db-overhead-tri', name: 'DB Overhead Extension', equipment: 'dumbbell' },
          { id: 'ez-overhead-tri', name: 'EZ-Bar Overhead Extension', equipment: 'barbell' }
        ]
      },
      {
        id: 'zottman', name: 'Zottman Curl',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        tier: 'isolation', equipment: 'dumbbell', rirFloor: 0,
        superset: 'C',
        alternates: [
          { id: 'reverse-curl', name: 'EZ-Bar Reverse Curl', equipment: 'barbell' },
          { id: 'db-reverse-curl', name: 'DB Reverse Curl', equipment: 'dumbbell' }
        ]
      },
      {
        id: 'db-lateral-b', name: 'Dumbbell Lateral Raise',
        repLow: 12, repHigh: 20, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        tier: 'isolation', equipment: 'dumbbell', rirFloor: 0,
        superset: 'C', rest: SUPERSET_REST,
        alternates: [
          { id: 'machine-lateral-b', name: 'Lateral Raise Machine', equipment: 'machine' },
          { id: 'cable-lateral-b', name: 'Cable Lateral Raise', equipment: 'machine' }
        ]
      }
    ]
  },

  lowerB: {
    name: 'Lower B',
    subtitle: 'Glutes, Hamstrings and Quads',
    prep: 'mcgill',
    warmup: 'McGill Big 3, then 3–5 min on the bike.',
    exercises: [
      {
        id: 'leg-press', name: 'Leg Press',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: true, isAxial: false, isUpper: false,
        tier: 'main', equipment: 'machine', rirFloor: 1,
        alternates: [
          { id: 'pendulum-squat-b', name: 'Hack or Pendulum Squat', equipment: 'machine' },
          { id: 'single-leg-press', name: 'Single-Leg Leg Press', equipment: 'machine' }
        ]
      },
      {
        id: 'machine-hip-thrust', name: 'Hip Thrust Machine',
        repLow: 8, repHigh: 12, listedSets: 3,
        isMainCompound: true, isAxial: false, isUpper: false,
        tier: 'secondary', equipment: 'machine', rirFloor: 1,
        replaces: ['hip-thrust'],
        firstHint: 'Ribs down, chin tucked. Finish with the glutes, not by arching the lower back.',
        alternates: [
          { id: 'hip-thrust', name: 'Barbell Hip Thrust', equipment: 'barbell' },
          { id: 'glute-bridge', name: 'Glute Bridge', equipment: 'barbell' }
        ]
      },
      {
        id: 'lying-curl-b', name: 'Lying Leg Curl',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: false,
        tier: 'isolation', equipment: 'machine', rirFloor: 0, rest: MACHINE_ISO_REST,
        replaces: ['seated-leg-curl-b'],
        alternates: [
          { id: 'seated-leg-curl-b', name: 'Seated Leg Curl', equipment: 'machine' },
          {
            id: 'nordic', name: 'Nordic Curl (optional trial)', equipment: 'bodyweight',
            repLow: 3, repHigh: 6, maxSets: 2, unlocksAtSession: 7, rirFloor: 1,
            firstHint: 'Band-assisted or lowering only, as slowly as you can control. Expect real soreness the first two times; if hamstrings are still sore at the next lower session, go back to the lying curl.'
          }
        ]
      },
      {
        id: 'leg-extension', name: 'Leg Extension',
        repLow: 12, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: false,
        tier: 'isolation', equipment: 'machine', rirFloor: 0, rest: MACHINE_ISO_REST,
        alternates: [
          { id: 'sl-leg-extension', name: 'Single-Leg Extension', equipment: 'machine' }
        ]
      },
      {
        id: 'back-extension', name: '45° Back Extension (rehab)',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: false,
        tier: 'rehab', equipment: 'bodyweight', beltLoaded: true, rirFloor: 3,
        rest: { min: 90, max: 90 }, requireTopSessions: 2,
        firstHint: 'Bodyweight, 2 s pause at the top in a neutral spine (not arched back). Stop with 3 or more in reserve.',
        alternates: []
      },
      {
        id: 'seated-calf-b', name: 'Seated Calf Raise',
        repLow: 12, repHigh: 20, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: false,
        tier: 'isolation', equipment: 'machine', rirFloor: 0,
        alternates: [
          { id: 'leg-press-calf-b', name: 'Leg-Press Calf Raise', equipment: 'machine' },
          { id: 'db-seated-calf', name: 'DB Seated Calf Raise', equipment: 'dumbbell' }
        ]
      }
    ]
  }
};

/** McGill Big 3 — the lower-day warm-up and back prep. */
export const MCGILL_BIG_3 = [
  { name: 'Curl-up', dose: '5-3-1 reps, 10 s holds' },
  { name: 'Side plank', dose: '5-3-1 per side, 10 s holds' },
  { name: 'Bird dog', dose: '5-3-1 per side, 10 s holds' }
];

/**
 * Back stiffness bands (0–10, logged at the start of each session), from the
 * program's pain rules.
 */
export function backBand(score) {
  if (score == null || score === '') return null;
  const n = Number(score);
  if (n <= 3) return 'green';
  if (n <= 5) return 'amber';
  return 'red';
}
