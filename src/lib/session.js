import { PROGRAM, SESSION_TYPES, AXIAL_IDS } from '../data/program.js';

export function getPhaseNumber(sessionNum) {
  if (sessionNum <= 12) return 1;
  if (sessionNum <= 24) return 2;
  return 3;
}

export function getPhaseName(sessionNum) {
  return ['', 'Acclimatisation', 'Development', 'Intensification'][getPhaseNumber(sessionNum)];
}

export function getPhaseRIR(sessionNum) {
  const n = getPhaseNumber(sessionNum);
  if (n === 1) return { low: 3, high: 4, label: 'RIR 3–4' };
  if (n === 2) return { low: 2, high: 3, label: 'RIR 2–3' };
  return { low: 1, high: 2, label: 'RIR 1–2' };
}

export function isLightWeek(sessionNum) {
  return sessionNum >= 17 && sessionNum <= 20;
}

export function isDeload(sessionNum) {
  return sessionNum >= 35 && sessionNum <= 36;
}

export function getSessionType(sessionNum) {
  return SESSION_TYPES[(sessionNum - 1) % 4];
}

export function getSetCount(exercise, sessionNum, indexInSession) {
  if (isLightWeek(sessionNum) || isDeload(sessionNum)) return 2;
  const phase = getPhaseNumber(sessionNum);
  if (phase === 1) return 3;
  if (phase === 2) return (exercise.isMainCompound && indexInSession < 2) ? 4 : 3;
  return exercise.listedSets;
}

export function getActiveExercises(sessionType, sessionNum) {
  const all = PROGRAM[sessionType].exercises;
  return all
    .filter(ex => {
      if (ex.gatedUntilSession && sessionNum < ex.gatedUntilSession) return false;
      return true;
    })
    .map((ex, idx) => ({
      ...ex,
      setCount: getSetCount(ex, sessionNum, idx)
    }));
}

export function getSessionWarnings(sessionNum) {
  const warnings = [];
  if (isLightWeek(sessionNum)) {
    warnings.push({ type: 'lightweek', message: 'Light week — 2 sets, ~40% load reduction. Maintain movement quality.' });
  }
  if (isDeload(sessionNum)) {
    warnings.push({ type: 'deload', message: 'Deload — 2 sets, ~40% load reduction. Active recovery.' });
  }
  if (sessionNum === 13) {
    warnings.push({ type: 'unlock', message: 'Bulgarian Split Squat now unlocked — added to Lower A from this session.' });
  }
  if (sessionNum === 13) {
    warnings.push({ type: 'unlock', message: 'Conventional Deadlift now available as an alternate for RDL on Lower B.' });
  }
  return warnings;
}

// Check if a proposed substitution would put 2 axial exercises in the first 3 positions
export function checkAxialViolation(exercises, swapIndex, newExerciseId) {
  const proposed = exercises.map((ex, i) =>
    i === swapIndex ? { ...ex, id: newExerciseId } : ex
  );
  const first3 = proposed.slice(0, 3);
  const axialCount = first3.filter(ex => AXIAL_IDS.has(ex.id)).length;
  return axialCount >= 2;
}
