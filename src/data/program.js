export const SESSION_TYPES = ['upperA', 'lowerA', 'upperB', 'lowerB'];

/**
 * Revision 2 (Nov 2026), applies from Block 4. Changes from the Block 2
 * revision: chest-supported row is the main Upper A pull (the bent-over row
 * loaded the lower back), the tricep pushdown is back in place of the cable
 * fly, the Bulgarian split squat is gone, the RDL is capped at 3 sets, the
 * Zottman range is 10–15, and the priority arm work is no longer optional.
 *
 * Fields the progression logic reads:
 *   equipment  barbell | dumbbell | machine | bodyweight — decides the load step
 *   rirFloor   lowest RIR any set should reach (2 for squat/RDL because of the
 *              lower back, 1 for other compounds, 0 for isolation)
 *   maxSets    hard cap on sets regardless of phase
 *
 * Block 2 revision (Aug 2026).
 *
 * Exercise ids are internal and deliberately stable even where display names
 * changed — that is what keeps Block 1's history matching up for prefill and
 * progression. 'squat' is now shown as Front Squat because that is what was
 * actually being done; 'pullup' and 'rear-delt-fly' were promoted from
 * alternates to primaries because they were substituted in every time.
 *
 * One exercise per session is flagged `optional`: it is not part of the session
 * unless you choose to add it on the day.
 */
export const PROGRAM = {
  upperA: {
    name: 'Upper A',
    subtitle: 'Horizontal Push/Pull',
    exercises: [
      {
        id: 'bench', name: 'Barbell Bench Press',
        repLow: 6, repHigh: 10, listedSets: 4,
        isMainCompound: true, isAxial: false, isUpper: true,
        tier: 'main',
        alternates: [{ id: 'db-bench', name: 'Dumbbell Bench Press' }]
      },
      {
        // Revision 2: replaces the bent-over barbell row, which held the lower
        // back isometrically for every rep — a hidden axial load.
        id: 'cs-db-row', name: 'Chest-Supported Row',
        repLow: 8, repHigh: 12, listedSets: 4,
        isMainCompound: true, isAxial: false, isUpper: true,
        tier: 'main', equipment: 'dumbbell', rirFloor: 1,
        alternates: [
          { id: 'tbar-cs-row', name: 'T-Bar Row (chest pad)', equipment: 'barbell' },
          { id: 'cable-row-alt', name: 'Cable Row', equipment: 'machine' },
          { id: 'barbell-row', name: 'Barbell Row', equipment: 'barbell' }
        ]
      },
      {
        id: 'incline-db', name: 'Incline Dumbbell Press',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        tier: 'secondary',
        alternates: []
      },
      {
        id: 'seated-cable-row', name: 'Seated Cable Row',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        tier: 'secondary',
        alternates: [{ id: 'sa-db-row', name: 'Single-Arm DB Row' }]
      },

      {
        id: 'cable-lateral', name: 'Cable Lateral Raise',
        repLow: 15, repHigh: 20, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        tier: 'isolation',
        alternates: [{ id: 'db-lateral-a', name: 'Dumbbell Lateral Raise' }]
      },
      {
        // Revision 2: restored in place of the cable fly.
        id: 'tricep-pushdown', name: 'Cable Tricep Pushdown (rope)',
        repLow: 12, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        tier: 'isolation', equipment: 'machine', rirFloor: 0,
        alternates: [{ id: 'db-kickback', name: 'Dumbbell Kickback', equipment: 'dumbbell' }]
      },
      {
        // Priority muscle — no longer optional.
        id: 'hammer-curl', name: 'Hammer Curl',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        tier: 'isolation', equipment: 'dumbbell', rirFloor: 0,
        alternates: [{ id: 'cross-hammer', name: 'Cross-Body Hammer Curl' }]
      }
    ]
  },

  lowerA: {
    name: 'Lower A',
    subtitle: 'Quad-Dominant',
    exercises: [
      {
        id: 'squat', name: 'Front Squat',
        repLow: 6, repHigh: 10, listedSets: 4,
        isMainCompound: true, isAxial: true, isUpper: false,
        tier: 'main', equipment: 'barbell', rirFloor: 2,
        alternates: [
          { id: 'back-squat', name: 'Barbell Back Squat' },
          { id: 'goblet', name: 'Goblet Squat', equipment: 'dumbbell' },
          { id: 'leg-press-sub', name: 'Leg Press', equipment: 'machine', rirFloor: 1 }
        ]
      },
      {
        id: 'leg-press', name: 'Leg Press',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: true, isAxial: false, isUpper: false,
        tier: 'main',
        alternates: [
          { id: 'single-leg-press', name: 'Single-Leg Leg Press' },
          { id: 'hack-squat', name: 'Hack Squat' }
        ]
      },
      {
        id: 'seated-leg-curl-a', name: 'Seated Leg Curl',
        repLow: 12, repHigh: 15, listedSets: 4,
        isMainCompound: false, isAxial: false, isUpper: false,
        tier: 'isolation',
        alternates: [
          { id: 'lying-curl-a', name: 'Lying Leg Curl' },
          { id: 'cable-curl-a', name: 'Cable Leg Curl' }
        ]
      },
      {
        id: 'standing-calf', name: 'Standing Calf Raise',
        repLow: 15, repHigh: 20, listedSets: 4,
        isMainCompound: false, isAxial: false, isUpper: false,
        tier: 'isolation',
        alternates: [
          { id: 'seated-calf-sub', name: 'Seated Calf Raise' },
          { id: 'db-calf', name: 'DB Calf Raise on Step' }
        ]
      },
      {
        id: 'ab-wheel', name: 'Ab Wheel Rollout',
        repLow: 8, repHigh: 12, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: false,
        tier: 'isolation',
        optional: true,
        alternates: [{ id: 'plank', name: 'Plank Hold (3×30–45 sec)' }]
      }
    ]
  },

  upperB: {
    name: 'Upper B',
    subtitle: 'Vertical Push/Pull + Arms',
    exercises: [
      {
        id: 'ohp', name: 'Overhead Press',
        repLow: 8, repHigh: 12, listedSets: 4,
        isMainCompound: true, isAxial: false, isUpper: true,
        tier: 'main',
        alternates: []
      },
      {
        // Promoted from alternate to primary — bodyweight pull-ups were being
        // used every time. Load goes on a dip belt once 12 reps are clean.
        id: 'pullup', name: 'Weighted Pull-Up',
        repLow: 8, repHigh: 12, listedSets: 4,
        isMainCompound: true, isAxial: false, isUpper: true,
        tier: 'main',
        beltLoaded: true,
        alternates: [
          { id: 'lat-pulldown', name: 'Lat Pulldown' },
          { id: 'assisted-pullup', name: 'Assisted Pull-Up' }
        ]
      },
      {
        id: 'db-lateral-b', name: 'Dumbbell Lateral Raise',
        repLow: 15, repHigh: 20, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        tier: 'isolation',
        alternates: []
      },
      {
        // Promoted from alternate to primary — face pulls were swapped out.
        id: 'rear-delt-fly', name: 'Rear Delt DB Fly',
        repLow: 15, repHigh: 20, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        tier: 'isolation',
        alternates: [{ id: 'face-pull', name: 'Face Pull' }]
      },
      {
        id: 'bicep-curl', name: 'Bicep Curl',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        tier: 'isolation',
        alternates: []
      },
      {
        id: 'overhead-tri', name: 'Overhead Tricep Extension',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        tier: 'isolation',
        alternates: [{ id: 'db-overhead-tri', name: 'DB Overhead Extension' }]
      },
      {
        // Revision 2: range widened from 10–12 (the 12.5 → 15 kg dumbbell jump is
        // 20%, which stalled it) and no longer optional.
        id: 'zottman', name: 'Zottman Curl',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        tier: 'isolation', equipment: 'dumbbell', rirFloor: 0,
        alternates: [{ id: 'reverse-curl', name: 'Reverse Curl' }]
      }
    ]
  },

  lowerB: {
    name: 'Lower B',
    subtitle: 'Posterior Chain / Hip Hinge',
    exercises: [
      {
        // Capped at 3 sets in every phase and never below RIR 2 — lower back.
        id: 'rdl', name: 'Romanian Deadlift',
        repLow: 6, repHigh: 10, listedSets: 3, maxSets: 3,
        isMainCompound: true, isAxial: true, isUpper: false,
        tier: 'main', equipment: 'barbell', rirFloor: 2,
        alternates: [
          { id: 'db-rdl', name: 'Dumbbell RDL', equipment: 'dumbbell' },
          { id: 'back-extension-swap', name: '45° Back Extension (back feels off)', equipment: 'bodyweight', repLow: 10, repHigh: 15, rirFloor: 1 },
          { id: 'pull-through', name: 'Cable Pull-Through (back feels off)', equipment: 'machine', repLow: 10, repHigh: 15, rirFloor: 1 }
        ]
      },
      {
        id: 'hip-thrust', name: 'Hip Thrust',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: true, isAxial: false, isUpper: false,
        tier: 'main',
        alternates: [{ id: 'glute-bridge', name: 'Glute Bridge' }]
      },
      {
        id: 'seated-leg-curl-b', name: 'Seated Leg Curl',
        repLow: 10, repHigh: 12, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: false,
        tier: 'isolation',
        alternates: [
          { id: 'lying-curl-b', name: 'Lying Leg Curl' },
          { id: 'nordic', name: 'Nordic Curl' }
        ]
      },
      {
        id: 'leg-extension', name: 'Leg Extension',
        repLow: 12, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: false,
        tier: 'isolation',
        alternates: [
          { id: 'spanish-squat', name: 'Spanish Squat' },
          { id: 'sissy-squat', name: 'Sissy Squat' }
        ]
      },
      {
        id: 'seated-calf-b', name: 'Seated Calf Raise',
        repLow: 15, repHigh: 20, listedSets: 4,
        isMainCompound: false, isAxial: false, isUpper: false,
        tier: 'isolation',
        alternates: [{ id: 'standing-pause', name: 'Standing Calf Raise with Pause' }]
      },
      {
        // Added for Block 2, optional so lower-back fatigue after RDLs is a
        // choice rather than something the program forces.
        id: 'reverse-hyper', name: 'Reverse Hyper',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: false,
        tier: 'secondary',
        optional: true,
        alternates: [
          { id: 'back-extension', name: 'Back Extension' },
          { id: 'cable-crunch', name: 'Cable Crunch' },
          { id: 'hanging-knee', name: 'Hanging Knee Raise' }
        ]
      }
    ]
  }
};

// Rest between sets, in seconds, by exercise tier. These are the rest periods
// the program already implies: longer for the heavy compounds, shortest for
// single-joint isolation work.
export const REST_PERIODS = {
  main: { min: 150, max: 180 },
  secondary: { min: 120, max: 150 },
  isolation: { min: 60, max: 90 }
};

// What kind of load each built-in exercise uses. It decides the size of the
// next jump (see lib/load.js). Slots and alternates can also carry their own
// `equipment` field, which wins over this table.
//
// The Block 2 rule (5% of the working weight, rounded to 0.5 kg) produced loads
// that do not exist: 12.5 kg dumbbells became 13 kg, a 65 kg bench became 68.5.
export const EXERCISE_EQUIPMENT = {
  // barbell / plate-loaded bar
  bench: 'barbell', 'back-squat': 'barbell', squat: 'barbell', rdl: 'barbell',
  ohp: 'barbell', 'barbell-row': 'barbell', 'tbar-cs-row': 'barbell',
  'hip-thrust': 'barbell', 'glute-bridge': 'barbell', 'reverse-curl': 'barbell',
  // dumbbells
  'db-bench': 'dumbbell', 'incline-db': 'dumbbell', 'cs-db-row': 'dumbbell',
  'sa-db-row': 'dumbbell', 'db-lateral-a': 'dumbbell', 'db-lateral-b': 'dumbbell',
  'hammer-curl': 'dumbbell', 'cross-hammer': 'dumbbell', 'rear-delt-fly': 'dumbbell',
  'bicep-curl': 'dumbbell', 'db-overhead-tri': 'dumbbell', zottman: 'dumbbell',
  'db-kickback': 'dumbbell', goblet: 'dumbbell', 'db-rdl': 'dumbbell', 'db-calf': 'dumbbell',
  // machines and cable stacks
  'seated-cable-row': 'machine', 'cable-row-alt': 'machine', 'cable-lateral': 'machine',
  'tricep-pushdown': 'machine', 'leg-press': 'machine', 'leg-press-sub': 'machine',
  'single-leg-press': 'machine', 'hack-squat': 'machine', 'seated-leg-curl-a': 'machine',
  'lying-curl-a': 'machine', 'cable-curl-a': 'machine', 'standing-calf': 'machine',
  'seated-calf-sub': 'machine', 'lat-pulldown': 'machine', 'assisted-pullup': 'machine',
  'face-pull': 'machine', 'overhead-tri': 'machine', 'seated-leg-curl-b': 'machine',
  'lying-curl-b': 'machine', 'leg-extension': 'machine', 'seated-calf-b': 'machine',
  'standing-pause': 'machine', 'reverse-hyper': 'machine', 'cable-crunch': 'machine',
  'pull-through': 'machine',
  // bodyweight (load added on a belt where the slot is beltLoaded)
  pullup: 'bodyweight', 'ab-wheel': 'bodyweight', plank: 'bodyweight',
  nordic: 'bodyweight', 'spanish-squat': 'bodyweight', 'sissy-squat': 'bodyweight',
  'back-extension': 'bodyweight', 'back-extension-swap': 'bodyweight',
  'hanging-knee': 'bodyweight'
};

// A jump bigger than this share of the working weight is "too big a step":
// on a narrow rep range the app asks for extra reps before taking it.
export const BIG_JUMP_PCT = 0.12;

// Belt-loaded lifts start at bodyweight, so the first jump has to be absolute.
export const FIRST_BELT_LOAD_KG = 2.5;

// IDs of exercises classified as "heavy axial" for sequencing guardrail
export const AXIAL_IDS = new Set([
  'squat', 'back-squat', 'goblet', 'rdl', 'db-rdl', 'reverse-lunge', 'leg-press-sub'
]);

/**
 * Exercises that used to be in the program. They are kept only so History can
 * still show a name for sessions that logged them, instead of a raw id.
 */
export const RETIRED_EXERCISES = {
  'low-cable-fly': 'High-to-Low Cable Fly',
  'pec-deck': 'Pec Deck',
  'decline-db-press': 'Decline DB Press',
  'chest-dip': 'Chest Dip',
  bulgarian: 'Bulgarian Split Squat',
  'reverse-lunge': 'Reverse Lunge',
  'cable-crunch': 'Cable Crunch',
  'hanging-knee': 'Hanging Knee Raise',
  'conv-deadlift': 'Conventional Deadlift'
};

/**
 * Expanded alternates (Nov 2026), so swaps come from a ready list instead of
 * custom exercises. Merged into each slot's `alternates` below.
 *
 * Each id is used in one slot only: an exercise's history is kept per id, and
 * its rep range comes from the slot it belongs to. Where the same movement
 * suits two slots with different rep ranges (hack squat for squat vs leg
 * press), it gets a separate id in each.
 *
 * `equipment` sets the load step; `repLow`/`repHigh` override the slot's range
 * where the movement needs it; `axial: true` adds it to the lower-back
 * guardrail.
 */
export const EXTRA_ALTERNATES = {
  // Upper A
  bench: [
    { id: 'smith-bench', name: 'Smith Machine Bench Press', equipment: 'machine' },
    { id: 'machine-chest-press', name: 'Machine Chest Press', equipment: 'machine' }
  ],
  'cs-db-row': [
    { id: 'seal-row', name: 'Seal Row', equipment: 'barbell' },
    { id: 'cs-machine-row', name: 'Chest-Supported Machine Row', equipment: 'machine' }
  ],
  'incline-db': [
    { id: 'incline-barbell', name: 'Incline Barbell Press', equipment: 'barbell' },
    { id: 'incline-smith', name: 'Incline Smith Press', equipment: 'machine' },
    { id: 'incline-machine', name: 'Incline Machine Press', equipment: 'machine' },
    { id: 'low-high-fly', name: 'Low-to-High Cable Fly', equipment: 'machine', repLow: 12, repHigh: 15 }
  ],
  'seated-cable-row': [
    { id: 'sa-cable-row', name: 'Single-Arm Cable Row', equipment: 'machine' },
    { id: 'hammer-row', name: 'Plate-Loaded / Hammer Strength Row', equipment: 'machine' },
    { id: 'inverted-row', name: 'Inverted Row', equipment: 'bodyweight' }
  ],
  'cable-lateral': [
    { id: 'machine-lateral', name: 'Lateral Raise Machine', equipment: 'machine' },
    { id: 'lean-away-lateral', name: 'Lean-Away DB Lateral Raise', equipment: 'dumbbell' },
    { id: 'cable-y-raise', name: 'Cable Y-Raise', equipment: 'machine' }
  ],
  'tricep-pushdown': [
    { id: 'bar-pushdown', name: 'Straight / V-Bar Pushdown', equipment: 'machine' },
    { id: 'cable-kickback', name: 'Cable Kickback', equipment: 'machine' },
    { id: 'machine-dip', name: 'Machine / Assisted Dip', equipment: 'machine', repLow: 8, repHigh: 12 },
    { id: 'close-grip-bench', name: 'Close-Grip Bench Press', equipment: 'barbell', repLow: 8, repHigh: 12, rirFloor: 1 }
  ],
  'hammer-curl': [
    { id: 'rope-hammer', name: 'Cable Rope Hammer Curl', equipment: 'machine' },
    { id: 'incline-hammer', name: 'Incline DB Hammer Curl', equipment: 'dumbbell' },
    { id: 'preacher-hammer', name: 'DB Preacher Hammer Curl', equipment: 'dumbbell' }
  ],

  // Lower A
  squat: [
    { id: 'belt-squat', name: 'Belt Squat (no spinal load)', equipment: 'machine', rirFloor: 1 },
    { id: 'hack-squat-sub', name: 'Hack Squat', equipment: 'machine', rirFloor: 1 },
    { id: 'pendulum-squat', name: 'Pendulum Squat', equipment: 'machine', rirFloor: 1 },
    { id: 'smith-squat', name: 'Smith Machine Squat', equipment: 'machine', axial: true }
  ],
  'leg-press': [
    { id: 'v-squat', name: 'V-Squat / Pendulum Squat', equipment: 'machine' },
    { id: 'belt-squat-lp', name: 'Belt Squat', equipment: 'machine' },
    { id: 'smith-split-squat', name: 'Smith Machine Split Squat (each leg)', equipment: 'machine', repLow: 10, repHigh: 12 }
  ],
  'seated-leg-curl-a': [
    { id: 'standing-curl-a', name: 'Standing Single-Leg Curl', equipment: 'machine' },
    { id: 'nordic-a', name: 'Nordic Curl (assisted)', equipment: 'bodyweight', repLow: 5, repHigh: 10 }
  ],
  'standing-calf': [
    { id: 'leg-press-calf', name: 'Leg Press Calf Raise', equipment: 'machine' },
    { id: 'smith-calf', name: 'Smith Machine Calf Raise', equipment: 'machine' },
    { id: 'sl-calf', name: 'Single-Leg DB Calf Raise', equipment: 'dumbbell', repLow: 12, repHigh: 20 }
  ],
  'ab-wheel': [
    { id: 'hanging-leg-raise', name: 'Hanging Leg Raise', equipment: 'bodyweight', repLow: 8, repHigh: 15 },
    { id: 'cable-crunch-a', name: 'Cable Crunch', equipment: 'machine', repLow: 12, repHigh: 15 },
    { id: 'dead-bug', name: 'Dead Bug (each side)', equipment: 'bodyweight', repLow: 8, repHigh: 12 },
    { id: 'pallof', name: 'Pallof Press (each side)', equipment: 'machine', repLow: 10, repHigh: 15 }
  ],

  // Upper B
  ohp: [
    { id: 'db-ohp', name: 'Seated DB Shoulder Press', equipment: 'dumbbell' },
    { id: 'machine-shoulder-press', name: 'Machine Shoulder Press', equipment: 'machine' },
    { id: 'smith-ohp', name: 'Seated Smith Shoulder Press', equipment: 'machine' },
    { id: 'landmine-press', name: 'Landmine Press (each arm)', equipment: 'barbell' }
  ],
  pullup: [
    { id: 'chinup', name: 'Weighted Chin-Up', equipment: 'bodyweight', beltLoaded: true },
    { id: 'neutral-pulldown', name: 'Neutral-Grip Pulldown', equipment: 'machine' },
    { id: 'sa-pulldown', name: 'Single-Arm Cable Pulldown', equipment: 'machine', repLow: 10, repHigh: 15 },
    { id: 'machine-pulldown', name: 'Machine Pulldown / High Row', equipment: 'machine' }
  ],
  'db-lateral-b': [
    { id: 'machine-lateral-b', name: 'Lateral Raise Machine', equipment: 'machine' },
    { id: 'seated-db-lateral', name: 'Seated DB Lateral Raise', equipment: 'dumbbell' }
  ],
  'rear-delt-fly': [
    { id: 'reverse-pec-deck', name: 'Reverse Pec Deck', equipment: 'machine' },
    { id: 'cable-rear-fly', name: 'Cable Reverse Fly', equipment: 'machine' },
    { id: 'cs-rear-fly', name: 'Chest-Supported Rear Delt Fly', equipment: 'dumbbell' }
  ],
  'bicep-curl': [
    { id: 'ez-curl', name: 'EZ-Bar Curl', equipment: 'barbell' },
    { id: 'db-curl', name: 'Dumbbell Curl', equipment: 'dumbbell' },
    { id: 'incline-db-curl', name: 'Incline DB Curl', equipment: 'dumbbell' },
    { id: 'preacher-curl', name: 'Preacher Curl (EZ or machine)', equipment: 'machine' },
    { id: 'cable-curl', name: 'Cable Curl', equipment: 'machine' }
  ],
  'overhead-tri': [
    { id: 'ez-overhead-tri', name: 'EZ-Bar Overhead Extension', equipment: 'barbell' },
    { id: 'skullcrusher', name: 'EZ-Bar Skull Crusher', equipment: 'barbell' },
    { id: 'sa-cable-overhead', name: 'Single-Arm Cable Overhead Extension', equipment: 'machine' },
    { id: 'machine-tri-ext', name: 'Machine Tricep Extension', equipment: 'machine' }
  ],
  zottman: [
    { id: 'db-reverse-curl', name: 'DB Reverse Curl', equipment: 'dumbbell' },
    { id: 'reverse-cable-curl', name: 'Reverse-Grip Cable Curl', equipment: 'machine' }
  ],

  // Lower B
  rdl: [
    { id: 'sl-rdl', name: 'Single-Leg DB RDL (each leg)', equipment: 'dumbbell', repLow: 8, repHigh: 12, rirFloor: 2 },
    { id: 'smith-rdl', name: 'Smith Machine RDL', equipment: 'machine', axial: true, rirFloor: 2 },
    { id: 'ghr', name: 'Glute-Ham Raise', equipment: 'bodyweight', repLow: 6, repHigh: 12, rirFloor: 1 }
  ],
  'hip-thrust': [
    { id: 'machine-hip-thrust', name: 'Hip Thrust Machine', equipment: 'machine' },
    { id: 'smith-hip-thrust', name: 'Smith Machine Hip Thrust', equipment: 'machine' },
    { id: 'db-hip-thrust', name: 'DB Hip Thrust', equipment: 'dumbbell' }
  ],
  'seated-leg-curl-b': [
    { id: 'standing-curl-b', name: 'Standing Single-Leg Curl', equipment: 'machine' },
    { id: 'cable-curl-b', name: 'Cable Leg Curl', equipment: 'machine' },
    { id: 'slider-curl', name: 'Slider Leg Curl', equipment: 'bodyweight', repLow: 8, repHigh: 15 }
  ],
  'leg-extension': [
    { id: 'sl-leg-extension', name: 'Single-Leg Extension', equipment: 'machine' },
    { id: 'reverse-nordic', name: 'Reverse Nordic', equipment: 'bodyweight', repLow: 8, repHigh: 12 }
  ],
  'seated-calf-b': [
    { id: 'leg-press-calf-b', name: 'Leg Press Calf Raise', equipment: 'machine' },
    { id: 'db-seated-calf', name: 'DB Seated Calf Raise', equipment: 'dumbbell' }
  ],
  'reverse-hyper': [
    { id: 'hanging-leg-raise-b', name: 'Hanging Leg Raise', equipment: 'bodyweight', repLow: 8, repHigh: 15 },
    { id: 'bird-dog', name: 'Bird Dog (each side)', equipment: 'bodyweight', repLow: 8, repHigh: 12 }
  ]
};

for (const session of Object.values(PROGRAM)) {
  for (const slot of session.exercises) {
    const extra = EXTRA_ALTERNATES[slot.id] ?? [];
    const have = new Set((slot.alternates ?? []).map(a => a.id));
    slot.alternates = [...(slot.alternates ?? []), ...extra.filter(e => !have.has(e.id))];
    for (const e of extra) if (e.axial) AXIAL_IDS.add(e.id);
  }
}
