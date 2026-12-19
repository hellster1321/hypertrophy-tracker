import { sortNewestFirst } from './blocks.js';
import { gymName } from './prefill.js';
import { findExerciseDef } from './catalog.js';
import { rirFloor } from './session.js';
import { realSets } from './sets.js';
import { nextLoad, previousLoad, repTargetBeforeJump, loadLabel, equipmentOf, isGymSpecific } from './load.js';

// A set only counts if reps were actually recorded. Weight 0 is legitimate
// (bodyweight work), but 0 reps means the set was never performed.
function loggedSets(entry, def = null) {
  return realSets(entry?.sets ?? [], def);
}

// Re-entry and deload sessions are deliberately easy, so they say nothing about
// whether a lift is ready to progress.
function countsForProgression(session) {
  return !session.reentry && session.kind !== 'deload';
}

/**
 * Exposures of exactly this exercise, newest first. Each exercise has its own
 * history: a lying leg curl is not a seated leg curl, and a goblet squat's
 * numbers say nothing about a front squat. (Before Nov 2026 an alternate was
 * progressed on the slot's mixed history, which is why the hint text didn't
 * follow a swap.)
 */
export function exposures(sessions, exerciseId, { gymId, sameGymOnly = false } = {}) {
  const here = gymId ?? null;
  const def = findExerciseDef(exerciseId);
  const out = [];
  for (const session of sortNewestFirst(sessions)) {
    if (!countsForProgression(session)) continue;
    const entry = session.exercises?.find(e => e.exerciseId === exerciseId);
    const sets = loggedSets(entry, def);
    if (!sets.length) continue;
    const sameGym = (session.gymId ?? null) === here;
    if (sameGymOnly && !sameGym) continue;
    out.push({ sets, sessionNumber: session.sessionNumber, blockNumber: session.blockNumber ?? 1, gymId: session.gymId ?? null, date: session.date, sameGym });
  }
  return out;
}

// Machines: the latest session at this gym, falling back to elsewhere. Free
// weights and bodyweight: simply the latest session, wherever it was.
function findLast(sessions, exerciseId, gymId, gymSpecific = true) {
  const all = exposures(sessions, exerciseId, { gymId });
  if (!gymSpecific) return all[0] ? { ...all[0], sameGym: true } : null;
  return all.find(e => e.sameGym) ?? all[0] ?? null;
}

/**
 * The load actually being worked at: the one used most often, ties broken on
 * the heavier load (a warm-up ramp shouldn't count as the working weight).
 */
export function workingWeight(sets) {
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

function setsAt(sets, weight) {
  return sets.filter(s => (s.weight ?? 0) === weight);
}

export function formatLoad(weight) {
  if (!weight) return 'bodyweight';
  return `${weight} kg`;
}

function floorNote(sets, floor, name) {
  const below = sets.findIndex(s => s.rir != null && s.rir < floor);
  if (below < 0) return null;
  return `Set ${below + 1} hit RIR ${sets[below].rir} last time — keep every set of ${name} at RIR ${floor} or more.`;
}

/**
 * What to do today for one exercise — always an answer, never silence.
 *
 * Double progression: hold the load and add reps until every set reaches the
 * top of the range, then add one real step of load (see lib/load.js) and drop
 * back toward the bottom.
 *
 * RIR is optional. It is only used to (a) flag a load that was too heavy — set
 * 1 already below the phase target — and (b) point out a set that went below
 * the exercise's floor. It never blocks a load increase.
 *
 * `target` is the RIR target for the upcoming session ({ low, high }).
 * `mode` is 'normal', 'reentry' or 'deload'.
 */
export function getProgressionInstruction(sessions, exerciseId, {
  gymId = null, gyms = [], custom = [], setCount = null, target = null, mode = 'normal',
  holdIncrease = null
} = {}) {
  const exercise = findExerciseDef(exerciseId, custom);
  if (!exercise) return null;

  const { repLow, repHigh } = exercise;
  const targetSets = setCount ?? exercise.listedSets ?? 3;
  const floor = rirFloor(exercise);
  const last = findLast(sessions, exerciseId, gymId, isGymSpecific(exercise));
  const kind = equipmentOf(exercise);

  if (!last) {
    const bw = kind === 'bodyweight' && !exercise.beltLoaded;
    return {
      action: 'first',
      headline: bw ? `Today: ${repLow}–${repHigh} reps, stop at about RIR 3` : `Today: find a load × ${repLow}–${repHigh} reps`,
      detail: exercise.firstHint
        ? `First time logging ${exercise.name}. ${exercise.firstHint}`
        : `First time logging ${exercise.name}. Pick a weight you could manage for 3 sets of about ${repLow} with 3 reps in reserve, then build reps from there.`,
      progressNote: null
    };
  }

  const weight = workingWeight(last.sets);
  const work = setsAt(last.sets, weight);
  const lastSummary = last.sets.map(s => s.reps).join(', ');

  if (!last.sameGym) {
    const whereFrom = gymName(gyms, last.gymId);
    const loadNote = weight > 0 ? ` (${weight} kg)` : '';
    return {
      action: 'baseline',
      headline: `Today: find a load × ${repLow}–${repHigh} reps`,
      detail: gymId == null
        ? `Last logged${whereFrom ? ` at ${whereFrom}` : ''}${loadNote}. Set this session's gym so loads are compared like-for-like.`
        : whereFrom
          ? `First time here for ${exercise.name}. Last done at ${whereFrom}${loadNote} — match the effort, not the number.`
          : `No record of ${exercise.name} at this gym. Last logged${loadNote} with no gym recorded — set today's load by feel.`,
      progressNote: null
    };
  }

  if (mode === 'reentry') {
    return {
      action: 'reentry',
      headline: `Today: ${formatLoad(weight)} × ${targetSets} sets, stop at RIR 3`,
      detail: `Re-entry after a break. Same load as last time (${lastSummary}); leave 3 reps in the tank on every set.`,
      progressNote: null
    };
  }

  if (mode === 'calibration') {
    return {
      action: 'reentry',
      headline: `Today: ${formatLoad(weight)} × ${repLow}–${repHigh}, stop at RIR 3`,
      detail: `Calibration: first session of this type on the new program. Last time ${lastSummary}. Same load, leave 3 reps in the tank; this sets your baseline.`,
      progressNote: null
    };
  }

  if (mode === 'deload') {
    const light = weight ? Math.round(weight * 0.6 * 2) / 2 : 0;
    return {
      action: 'deload',
      headline: `Today: ~${formatLoad(light)} × ${repLow}–${repHigh}, 2 sets`,
      detail: `Deload: about 60% of your working load (${formatLoad(weight)}), RIR 4–5. Move well, then go home.`,
      progressNote: null
    };
  }

  const jump = nextLoad(exercise, weight);
  const { top, extended } = repTargetBeforeJump(exercise, weight);
  // Lighter back-off sets are ignored; it takes at least two working sets (or
  // every set, if fewer were done) at the top of the range.
  const allTop = work.length >= Math.min(2, last.sets.length) && work.every(s => s.reps >= top);
  const note = floorNote(last.sets, floor, exercise.name);

  // Every set at the top of the range — take a real step up.
  if (allTop) {
    // Rehab work only moves on after the top of the range in more than one
    // session running (the back extension: 3 × 15 pain-free, twice).
    const need = exercise.requireTopSessions ?? 1;
    if (need > 1) {
      const recent = exposures(sessions, exerciseId, { gymId, sameGymOnly: isGymSpecific(exercise) }).slice(0, need);
      const streak = recent.length >= need && recent.every(e => {
        const w = workingWeight(e.sets);
        const at = setsAt(e.sets, w);
        return w === weight && at.length >= Math.min(2, e.sets.length) && at.every(s => s.reps >= top);
      });
      if (!streak) {
        return {
          action: 'hold',
          headline: `Today: ${formatLoad(weight)} × ${top} on every set`,
          detail: `Last time ${lastSummary} — at the top. Do it once more pain-free before adding load.`,
          progressNote: note
        };
      }
    }
    // Amber back day: no load increases on lower-body work.
    if (holdIncrease) {
      return {
        action: 'hold',
        headline: `Today: ${formatLoad(weight)} × ${top} — hold`,
        detail: `Last time ${lastSummary} — you've earned the next step, but ${holdIncrease}`,
        progressNote: note
      };
    }
    if (!jump.step && exercise.nextRung) {
      const next = findExerciseDef(exercise.nextRung, custom);
      return {
        action: 'increase',
        headline: `Today: move up to ${next?.name ?? 'the next rung'}`,
        detail: `Last time ${lastSummary} — every set at ${top}. Pick ${next?.name ?? 'the next rung'} in the exercise menu and aim for ${repLow}–${repLow + 2}.`,
        progressNote: note
      };
    }
    if (!jump.step) {
      return {
        action: 'increase',
        headline: `Today: make ${exercise.name} harder`,
        detail: `Last time ${lastSummary} — every set at the top. Slow the lowering phase, pause at the hardest point, or move to a harder variation.`,
        progressNote: note
      };
    }
    return {
      action: 'increase',
      headline: `Today: ${loadLabel(kind, jump.load)} × ${repLow}+ reps`,
      detail: weight
        ? `Last time ${formatLoad(weight)} for ${lastSummary} — every set at the top, so up you go. Landing near ${repLow} is expected; build from there.`
        : `Last time bodyweight for ${lastSummary} — every set at the top. Add ${jump.load} kg on the belt and expect to land near ${repLow}.`,
      progressNote: note
    };
  }

  // Set 1 was already harder than the phase target: the load is too heavy.
  const first = last.sets[0];
  if (target && !target.rehab && first?.rir != null && first.rir < target.low && weight > 0) {
    const down = previousLoad(exercise, weight);
    return {
      action: 'reduce',
      headline: `Today: ${loadLabel(kind, down)} × ${repLow}+ reps`,
      detail: `Set 1 was RIR ${first.rir} last time (${formatLoad(weight)} for ${lastSummary}). The target is RIR ${target.low}–${target.high} on set 1, so go one step lighter and build back up.`,
      progressNote: note
    };
  }

  // Below the bottom of the range on every set — too heavy for the prescription.
  const bestReps = Math.max(...last.sets.map(s => s.reps));
  if (bestReps < repLow && weight > 0) {
    const down = previousLoad(exercise, weight);
    return {
      action: 'reduce',
      headline: `Today: ${loadLabel(kind, down)} × ${repLow}–${repHigh} reps`,
      detail: `Last time ${formatLoad(weight)} for ${lastSummary} — below the ${repLow}–${repHigh} range. Drop one step and build back to ${repHigh}.`,
      progressNote: note
    };
  }

  const extNote = extended
    ? `The next step (${loadLabel(kind, jump.load)}) is a big jump, so reach ${top} on every set before taking it.`
    : null;
  const atTop = work.filter(s => s.reps >= top).length;
  const done = last.sets.length;

  if (atTop > 0) {
    return {
      action: 'hold',
      headline: `Today: ${formatLoad(weight)} × ${top} on every set`,
      detail: `Last time ${lastSummary}. Same load — get ${top} on all of them.`,
      progressNote: [extNote, `${atTop} of ${done} sets at the top — ${done - atTop} more and you move up.`, note].filter(Boolean).join(' ')
    };
  }

  const lowest = Math.min(...last.sets.map(s => s.reps));
  const aim = Math.min(lowest + 1, top);
  return {
    action: 'build',
    headline: `Today: ${formatLoad(weight)} × ${aim}+ reps`,
    detail: `Last time ${lastSummary}. Same load — beat ${lowest} on every set.`,
    progressNote: [extNote ?? `Reach ${top} on all ${targetSets} sets to earn the next load.`, note].filter(Boolean).join(' ')
  };
}

/**
 * Stall check: has this exercise gone 3+ sessions at this gym without moving
 * the working weight or the average reps at that weight?
 *
 * Returns null, or { sessions, headline } where `sessions` is how many
 * exposures in a row have shown no gain.
 */
export function getStall(sessions, exerciseId, { gymId = null, custom = [] } = {}) {
  const exercise = findExerciseDef(exerciseId, custom);
  if (!exercise) return null;
  const hist = exposures(sessions, exerciseId, { gymId, sameGymOnly: isGymSpecific(exercise) });
  if (hist.length < 3) return null;

  const score = e => {
    const w = workingWeight(e.sets);
    const at = setsAt(e.sets, w);
    const avg = at.reduce((n, s) => n + s.reps, 0) / at.length;
    return { w, avg: Math.round(avg * 10) / 10 };
  };
  const beats = (a, b) => a.w > b.w || (a.w === b.w && a.avg > b.avg);

  // Walk back from the newest: the streak is how far back we can go with
  // nothing newer beating the oldest exposure in the window.
  let streak = 1;
  for (let k = 1; k < hist.length; k++) {
    const base = score(hist[k]);
    const newer = hist.slice(0, k).map(score);
    if (newer.some(s => beats(s, base))) break;
    streak = k + 1;
  }
  if (streak < 3) return null;

  const latest = score(hist[0]);
  const bestReps = Math.max(...hist[0].sets.map(st => st.reps));
  const { top } = repTargetBeforeJump(exercise, latest.w);
  let fix;
  if (latest.avg >= top) fix = 'You keep reaching the top — take the load step this time.';
  else if (bestReps < exercise.repLow) fix = 'You are below the rep range — drop one load step and rebuild.';
  else fix = 'Same load, but add one rep to set 1 only next time — small wins restart progress.';

  const where = isGymSpecific(exercise) ? ' at this gym' : '';
  return { sessions: streak, headline: `No gain in ${streak} sessions${where}. ${fix}` };
}
