import { PROGRAM } from '../data/program.js';
import { getPhaseRIR } from './session.js';

function findExerciseDef(id) {
  for (const session of Object.values(PROGRAM)) {
    const found = session.exercises.find(e => e.id === id);
    if (found) return found;
  }
  return null;
}

/**
 * Returns a progression instruction for an exercise based on the last logged session
 * containing it. Returns null if no prior data.
 */
export function getProgressionInstruction(sessions, exerciseId) {
  const sorted = [...sessions].sort((a, b) => b.sessionNumber - a.sessionNumber);

  let lastEntry = null;
  let lastSessionNum = null;
  for (const session of sorted) {
    const entry = session.exercises?.find(
      e => e.exerciseId === exerciseId || e.substitutedFor === exerciseId
    );
    if (entry?.sets?.length > 0) {
      lastEntry = entry;
      lastSessionNum = session.sessionNumber;
      break;
    }
  }

  if (!lastEntry) return null;

  const exercise = findExerciseDef(exerciseId);
  if (!exercise) return null;

  const rir = getPhaseRIR(lastSessionNum);
  const sets = lastEntry.sets;

  const allAtTop = sets.every(s => s.reps >= exercise.repHigh && s.rir <= rir.high);
  const someAtTop = sets.some(s => s.reps >= exercise.repHigh);

  if (allAtTop) {
    const increment = exercise.isUpper ? 2.5 : 5;
    return {
      action: 'increase',
      instruction: `Add ${increment} kg — all sets hit top of range. Start at ${exercise.repLow} reps.`
    };
  }
  if (someAtTop) {
    return {
      action: 'hold',
      instruction: 'Hold load, add reps — some sets reached top of range.'
    };
  }
  return null;
}
