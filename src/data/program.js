export const SESSION_TYPES = ['upperA', 'lowerA', 'upperB', 'lowerB'];

export const PROGRAM = {
  upperA: {
    name: 'Upper A',
    subtitle: 'Horizontal Push/Pull',
    exercises: [
      {
        id: 'bench', name: 'Barbell Bench Press',
        repLow: 6, repHigh: 10, listedSets: 4,
        isMainCompound: true, isAxial: false, isUpper: true,
        alternates: [{ id: 'db-bench', name: 'Dumbbell Bench Press' }]
      },
      {
        id: 'barbell-row', name: 'Barbell Row',
        repLow: 8, repHigh: 12, listedSets: 4,
        isMainCompound: true, isAxial: false, isUpper: true,
        alternates: [
          { id: 'cs-db-row', name: 'Chest-Supported DB Row' },
          { id: 'cable-row-alt', name: 'Cable Row' }
        ]
      },
      {
        id: 'incline-db', name: 'Incline Dumbbell Press',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        alternates: []
      },
      {
        id: 'seated-cable-row', name: 'Seated Cable Row',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        alternates: [{ id: 'sa-db-row', name: 'Single-Arm DB Row' }]
      },
      {
        id: 'cable-lateral', name: 'Cable Lateral Raise',
        repLow: 15, repHigh: 20, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        alternates: [{ id: 'db-lateral-a', name: 'Dumbbell Lateral Raise' }]
      },
      {
        id: 'tricep-pushdown', name: 'Cable Tricep Pushdown',
        repLow: 12, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        alternates: [{ id: 'db-kickback', name: 'Dumbbell Kickback' }]
      },
      {
        id: 'hammer-curl', name: 'Hammer Curl',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        alternates: [{ id: 'cross-hammer', name: 'Cross-Body Hammer Curl' }]
      }
    ]
  },

  lowerA: {
    name: 'Lower A',
    subtitle: 'Quad-Dominant',
    exercises: [
      {
        id: 'squat', name: 'Barbell Back Squat',
        repLow: 6, repHigh: 10, listedSets: 4,
        isMainCompound: true, isAxial: true, isUpper: false,
        alternates: [
          { id: 'goblet', name: 'Goblet Squat' },
          { id: 'leg-press-sub', name: 'Leg Press' }
        ]
      },
      {
        id: 'leg-press', name: 'Leg Press',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: true, isAxial: false, isUpper: false,
        alternates: [{ id: 'hack-squat', name: 'Hack Squat' }]
      },
      {
        id: 'seated-leg-curl-a', name: 'Seated Leg Curl',
        repLow: 12, repHigh: 15, listedSets: 4,
        isMainCompound: false, isAxial: false, isUpper: false,
        alternates: [
          { id: 'lying-curl-a', name: 'Lying Leg Curl' },
          { id: 'cable-curl-a', name: 'Cable Leg Curl' }
        ]
      },
      {
        id: 'bulgarian', name: 'Bulgarian Split Squat',
        repLow: 10, repHigh: 12, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: false,
        gatedUntilSession: 13,
        alternates: [{ id: 'reverse-lunge', name: 'Reverse Lunge' }]
      },
      {
        id: 'standing-calf', name: 'Standing Calf Raise',
        repLow: 15, repHigh: 20, listedSets: 4,
        isMainCompound: false, isAxial: false, isUpper: false,
        alternates: [
          { id: 'seated-calf-sub', name: 'Seated Calf Raise' },
          { id: 'db-calf', name: 'DB Calf Raise on Step' }
        ]
      },
      {
        id: 'ab-wheel', name: 'Ab Wheel Rollout',
        repLow: 8, repHigh: 12, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: false,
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
        alternates: []
      },
      {
        id: 'lat-pulldown', name: 'Lat Pulldown',
        repLow: 8, repHigh: 12, listedSets: 4,
        isMainCompound: true, isAxial: false, isUpper: true,
        alternates: [
          { id: 'assisted-pullup', name: 'Assisted Pull-Up' },
          { id: 'pullup', name: 'Bodyweight Pull-Up' }
        ]
      },
      {
        id: 'db-lateral-b', name: 'Dumbbell Lateral Raise',
        repLow: 15, repHigh: 20, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        alternates: []
      },
      {
        id: 'face-pull', name: 'Face Pull',
        repLow: 15, repHigh: 20, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        alternates: [{ id: 'rear-delt-fly', name: 'Rear Delt DB Fly' }]
      },
      {
        id: 'bicep-curl', name: 'Bicep Curl',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        alternates: []
      },
      {
        id: 'overhead-tri', name: 'Overhead Tricep Extension',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
        alternates: [{ id: 'db-overhead-tri', name: 'DB Overhead Extension' }]
      },
      {
        id: 'zottman', name: 'Zottman Curl',
        repLow: 10, repHigh: 12, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: true,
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
        alternates: [
          { id: 'conv-deadlift', name: 'Conventional Deadlift', unlocksAtSession: 13 }
        ]
      },
      {
        id: 'hip-thrust', name: 'Hip Thrust',
        repLow: 10, repHigh: 15, listedSets: 3,
        isMainCompound: true, isAxial: false, isUpper: false,
        alternates: [{ id: 'glute-bridge', name: 'Glute Bridge' }]
      },
      {
        id: 'seated-leg-curl-b', name: 'Seated Leg Curl',
        repLow: 10, repHigh: 12, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: false,
        alternates: [
          { id: 'lying-curl-b', name: 'Lying Leg Curl' },
          { id: 'nordic', name: 'Nordic Curl' }
        ]
      },
      {
        id: 'leg-extension', name: 'Leg Extension',
        repLow: 12, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: false,
        alternates: [
          { id: 'spanish-squat', name: 'Spanish Squat' },
          { id: 'sissy-squat', name: 'Sissy Squat' }
        ]
      },
      {
        id: 'seated-calf-b', name: 'Seated Calf Raise',
        repLow: 15, repHigh: 20, listedSets: 4,
        isMainCompound: false, isAxial: false, isUpper: false,
        alternates: [{ id: 'standing-pause', name: 'Standing Calf Raise with Pause' }]
      },
      {
        id: 'cable-crunch', name: 'Cable Crunch',
        repLow: 12, repHigh: 15, listedSets: 3,
        isMainCompound: false, isAxial: false, isUpper: false,
        alternates: [{ id: 'hanging-knee', name: 'Hanging Knee Raise' }]
      }
    ]
  }
};

// IDs of exercises classified as "heavy axial" for sequencing guardrail
export const AXIAL_IDS = new Set(['squat', 'rdl', 'conv-deadlift', 'goblet', 'reverse-lunge', 'leg-press-sub']);
