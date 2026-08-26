import { getPhaseRIR } from './session.js';
import { sortNewestFirst } from './blocks.js';
import { gymName } from './prefill.js';
import { findExerciseDef } from './catalog.js';
import { LOAD_INCREMENT_PCT, FIRST_BELT_LOAD_KG } from '../data/program.js';

// A set only counts if reps were actually recorded. Weight 0 is legitimate
// (bodyweight work), but 0 reps means the set was never performed.
function loggedSets(entry) {
  return (entry?.sets ?? []).filter(s => (s.reps ?? 0) > 0);
}

/**
 * Most recent session that logged this exercise slot, preferring one at the
 * given gym. Returns { sets, sessionNumber, gymId, sameGym }.
 */
function findLastForSlot(sessions, exerciseId, gymId) {
  const ordered = sortNewestFirst(sessions);
  // Missing and null both mean "no gym recorded" — normalise so they compare.
  const here = gymId ?? null;
  let fallback = null;

  for (const session of ordered) {
    const entry = session.exercises?.find(
      e => e.exerciseId === exerciseId || e.substitutedFor === exerciseId
    );
    const sets = loggedSets(entry);
    if (!sets.length) continue;

    const sameGym = (session.gymId ?? null) === here;
    const hit = {
      sets,
      sessionNumber: session.sessionNumber,
      gymId: session.gymId ?? null,
      sameGym
    };
    if (sameGym) return hit;
    if (!fallback) fallback = hit;
  }
  return fallback;
}

/**
 * The load actually being worked at. Warm-up ramping inside a session means the
 * heaviest set is not always the working weight, so take the one used most
 * often and break ties on the heavier load.
 */
function workingWeight(sets) {
  const counts = new Map();
  for (const s of sets) {
    const w = s.weight ?? 0;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  let best = 0;
  let bestCount = -1;
  for (const [w, n] of counts) {
    if (n > bestCount || (n === bestCount && w > best)) {
      best = w;
      bestCount = n;
    }
  }
  return best;
}

/**
 * Next load up: a share of the current weight rather than a flat step, so the
 * jump stays proportionate whether the lift is 6 kg or 100 kg. Rounded to the
 * nearest half kilo — the app suggests, the plates available decide.
 */
export function nextLoad(weight, { beltLoaded = false } = {}) {
  if (!weight) {
    // Bodyweight so far. Belt-loadable lifts get their first real load here.
    return beltLoaded ? FIRST_BELT_LOAD_KG : 0;
  }
  const step = Math.max(0.5, Math.round(weight * LOAD_INCREMENT_PCT * 2) / 2);
  return Math.round((weight + step) * 2) / 2;
}

export function formatLoad(weight) {
  if (!weight) return 'bodyweight';
  return `${weight} kg`;
}

/**
 * What to do today for one exercise — always an answer, never silence.
 *
 * Double progression: hold the load and add reps until every set reaches the
 * top of the range, then add load and drop back toward the bottom. The old
 * version only spoke up when a set had already reached the top, which left the
 * most common case — mid-range, still building — with no instruction at all.
 *
 * Loads are compared within a gym. Machine brands differ enough that the same
 * exercise takes a different weight at each one, so a gym change is treated as
 * a fresh baseline rather than a stall.
 */
export function getProgressionInstruction(sessions, exerciseId, { gymId = null, gyms = [], custom = [], setCount = null } = {}) {
  const exercise = findExerciseDef(exerciseId, custom);
  if (!exercise) return null;

  const { repLow, repHigh } = exercise;
  const targetSets = setCount ?? exercise.listedSets ?? 3;
  const last = findLastForSlot(sessions, exerciseId, gymId);

  // Never done it before.
  if (!last) {
    return {
      action: 'first',
      headline: `Today: find a load × ${repLow}–${repHigh} reps`,
      detail: `First time logging this. Pick a weight you could manage about ${repLow} times, then build reps from there.`,
      progressNote: null
    };
  }

  const weight = workingWeight(last.sets);

  // Different gym: the number from elsewhere is not a baseline here.
  if (!last.sameGym) {
    const whereFrom = gymName(gyms, last.gymId);
    const loadNote = weight > 0 ? ` (${weight} kg)` : '';
    return {
      action: 'baseline',
      headline: `Today: find a load × ${repLow}–${repHigh} reps`,
      detail: gymId == null
        ? `Last logged${whereFrom ? ` at ${whereFrom}` : ''}${loadNote}. Set this session's gym so loads are compared like-for-like.`
        : whereFrom
          ? `First time here for this lift. Last done at ${whereFrom}${loadNote} — match the effort, not the number.`
          : `No record of this lift at this gym. Last logged${loadNote} with no gym recorded — set today's load by feel.`,
      progressNote: null
    };
  }

  const rir = getPhaseRIR(last.sessionNumber);
  const atTop = last.sets.filter(
    s => s.reps >= repHigh && (s.rir == null || s.rir <= rir.high)
  ).length;
  const done = last.sets.length;
  const lastSummary = last.sets.map(s => s.reps).join(', ');

  // Every set at the top of the range — earn the jump.
  if (atTop >= done && done >= 1) {
    const up = nextLoad(weight, { beltLoaded: exercise.beltLoaded });
    return {
      action: 'increase',
      headline: `Today: ${formatLoad(up)} × ${repLow}+ reps`,
      detail: weight
        ? `Last time ${formatLoad(weight)} for ${lastSummary} — every set at the top, so up you go. Landing near ${repLow} is expected; build from there.`
        : `Last time bodyweight for ${lastSummary} — every set at the top. Add ${FIRST_BELT_LOAD_KG} kg on the belt and expect to land near ${repLow}.`,
      progressNote: null
    };
  }

  // Some sets at the top — finish the job at this load.
  if (atTop > 0) {
    return {
      action: 'hold',
      headline: `Today: ${formatLoad(weight)} × ${repHigh} on every set`,
      detail: `Last time ${lastSummary}. Same load — get ${repHigh} on all of them.`,
      progressNote: `${atTop} of ${done} sets at the top — ${done - atTop} more and you move up.`
    };
  }

  // Mid-range and still building. This is the common case the app used to
  // leave blank, so it gets the most concrete instruction of the lot.
  const lowest = Math.min(...last.sets.map(s => s.reps));
  const aim = Math.min(lowest + 1, repHigh);
  return {
    action: 'build',
    headline: `Today: ${formatLoad(weight)} × ${aim}+ reps`,
    detail: `Last time ${lastSummary}. Same load — beat ${lowest} on every set.`,
    progressNote: `Reach ${repHigh} on all ${targetSets} sets to earn the next load.`
  };
}
