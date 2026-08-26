import { sortNewestFirst } from './blocks.js';

// A set only counts as real history if reps were actually recorded.
function loggedSets(entry) {
  return (entry?.sets ?? []).filter(s => (s.reps ?? 0) > 0);
}

/**
 * Finds the most recent time this exact exercise was performed.
 *
 * Prefilling keys on the exercise actually selected (not the program slot),
 * because the question it answers is "what did I load on this machine last
 * time" — a goblet squat's numbers tell you nothing about a back squat's.
 *
 * Prefers the current gym. Different machine brands have different resistance
 * profiles, so the same exercise genuinely takes a different load at each gym.
 */
export function findLastPerformance(sessions, exerciseId, gymId) {
  const ordered = sortNewestFirst(sessions);
  // Missing and null both mean "no gym recorded" — normalise so they compare.
  const here = gymId ?? null;

  let fallback = null;
  for (const session of ordered) {
    const entry = session.exercises?.find(e => e.exerciseId === exerciseId);
    const sets = loggedSets(entry);
    if (!sets.length) continue;

    const sameGym = (session.gymId ?? null) === here;
    const performance = {
      sets,
      sameGym,
      gymId: session.gymId ?? null,
      sessionNumber: session.sessionNumber,
      blockNumber: session.blockNumber ?? 1,
      date: session.date
    };
    if (sameGym) return performance;
    if (!fallback) fallback = performance;
  }
  return fallback;
}

/**
 * Prefill values for one exercise: last time's weight and reps.
 *
 * RIR is deliberately left blank — it is a judgement about how today's set
 * felt, so carrying it over would be inventing data.
 */
export function getExercisePrefill(sessions, exerciseId, gymId, setCount) {
  const last = findLastPerformance(sessions, exerciseId, gymId);
  if (!last) return null;

  const sets = Array.from({ length: setCount }, (_, i) => {
    // If last time had fewer sets, repeat the final one rather than leaving gaps.
    const source = last.sets[Math.min(i, last.sets.length - 1)];
    return {
      weight: source.weight === 0 ? '' : String(source.weight),
      reps: String(source.reps),
      rir: '',
      prefilled: true
    };
  });

  return { sets, source: last };
}

export function gymName(gyms, gymId) {
  if (gymId == null) return null;
  return gyms.find(g => g.id === gymId)?.name ?? 'a deleted gym';
}

/**
 * Plain-language note about where a prefill's numbers came from, so a set of
 * figures from a different gym is never mistaken for this gym's baseline.
 */
export function prefillSourceLabel(source, gyms) {
  if (!source) return null;
  const where = `B${source.blockNumber} S${source.sessionNumber}`;
  if (source.sameGym) {
    return { tone: 'same', text: `Prefilled from your last session here · ${where}` };
  }
  const name = gymName(gyms, source.gymId);
  return {
    tone: 'other',
    text: name
      ? `⚠ Prefilled from ${name} — different gym · ${where}`
      : `⚠ Prefilled from a session with no gym recorded · ${where}`
  };
}

/**
 * The last N times this exercise was actually performed, newest first, for the
 * inline history shown while logging. Every gym is included — seeing that last
 * week's 80 kg was somewhere else is exactly the context needed to pick a load.
 */
export function getRecentPerformances(sessions, exerciseId, limit = 3) {
  const ordered = sortNewestFirst(sessions);
  const out = [];
  for (const session of ordered) {
    const entry = session.exercises?.find(e => e.exerciseId === exerciseId);
    const sets = loggedSets(entry);
    if (!sets.length) continue;
    out.push({
      sets,
      note: entry.note ?? null,
      date: session.date,
      gymId: session.gymId ?? null,
      sessionNumber: session.sessionNumber,
      blockNumber: session.blockNumber ?? 1
    });
    if (out.length >= limit) break;
  }
  return out;
}

// "60×10, 60×10, 57.5×8" — compact enough to read between sets.
export function summariseSets(sets) {
  return sets
    .map(s => `${s.weight === 0 ? 'BW' : s.weight}×${s.reps}`)
    .join(', ');
}
