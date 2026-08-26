export const SESSION_TYPES = ['upperA', 'lowerA', 'upperB', 'lowerB'];

/**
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
        id: 'barbell-row', name: 'Barbell Row',
        repLow: 8, repHigh: 12, listedSets: 4,
        isMainCompound: true, isAxial: false, isUpper: true,
        tier: 'main',
        alternates: [
          { id: 'cs-db-row', name: 'Chest-Supported DB Row' },
          { id: 'cable-row-alt', name: 'Cable Row' }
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
        // Added for Block 2: the only lower-chest-biased work in the program.
        id: 'low-cable-fly', name: 'High-to-Low Cable Fly',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        tier: 'secondary',
        alternates: [
          { id: 'pec-deck', name: 'Pec Deck' },
          { id: 'decline-db-press', name: 'Decline DB Press' },
          { id: 'chest-dip', name: 'Chest Dip' }
        ]
      },
      {
        id: 'cable-lateral', name: 'Cable Lateral Raise',
        repLow: 15, repHigh: 20, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        tier: 'isolation',
        alternates: [{ id: 'db-lateral-a', name: 'Dumbbell Lateral Raise' }]
      },
      {
        id: 'hammer-curl', name: 'Hammer Curl',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        tier: 'isolation',
        optional: true,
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
        tier: 'main',
        alternates: [
          { id: 'back-squat', name: 'Barbell Back Squat' },
          { id: 'goblet', name: 'Goblet Squat' },
          { id: 'leg-press-sub', name: 'Leg Press' }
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
        id: 'bulgarian', name: 'Bulgarian Split Squat',
        repLow: 10, repHigh: 12, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: false,
        tier: 'secondary',
        gatedUntilSession: 13,
        alternates: [{ id: 'reverse-lunge', name: 'Reverse Lunge' }]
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
        id: 'zottman', name: 'Zottman Curl',
        repLow: 10, repHigh: 12, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        tier: 'isolation',
        optional: true,
        alternates: [{ id: 'reverse-curl', name: 'Reverse Curl' }]
      }
    ]
  },

  lowerB: {
    name: 'Lower B',
    subtitle: 'Posterior Chain / Hip Hinge',
    exercises: [
      {
        id: 'rdl', name: 'Romanian Deadlift',
        repLow: 6, repHigh: 10, listedSets: 4,
        isMainCompound: true, isAxial: true, isUpper: false,
        tier: 'main',
        alternates: [{ id: 'db-rdl', name: 'Dumbbell RDL' }]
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

// Load goes up by roughly this share of the current working weight, rather than
// a flat step. A flat 2.5 kg is 4% of a 60 kg bench but 42% of a 6 kg lateral
// raise — the same rule cannot serve both.
export const LOAD_INCREMENT_PCT = 0.05;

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
  'tricep-pushdown': 'Cable Tricep Pushdown',
  'db-kickback': 'Dumbbell Kickback',
  'cable-crunch': 'Cable Crunch',
  'hanging-knee': 'Hanging Knee Raise',
  'conv-deadlift': 'Conventional Deadlift'
};
