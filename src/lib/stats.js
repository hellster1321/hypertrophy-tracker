import { exposures, workingWeight } from './progression.js';
import { findExerciseDef } from './catalog.js';
import { equipmentOf } from './load.js';

import { localDate } from './dates.js';

export { localDate };

function parse(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(dateStr, n) {
  const d = parse(dateStr);
  d.setDate(d.getDate() + n);
  return localDate(d);
}

export function daysBetween(a, b) {
  return Math.round((parse(b) - parse(a)) / 86400000);
}

/** Monday of the week containing dateStr. */
export function weekStart(dateStr) {
  const d = parse(dateStr);
  const offset = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - offset);
  return localDate(d);
}

function trained(sessions) {
  return sessions.filter(s => s.date && (s.exercises ?? []).some(e => (e.sets ?? []).some(st => (st.reps ?? 0) > 0)));
}

const SHORT = { upperA: 'UA', lowerA: 'LA', upperB: 'UB', lowerB: 'LB' };

/**
 * The current Monday–Sunday week, one entry per day, with what was trained.
 */
export function currentWeek(sessions, today = localDate()) {
  const start = weekStart(today);
  const done = trained(sessions);
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    const that = done.filter(s => s.date === date);
    return {
      date,
      label: 'MTWTFSS'[i],
      isToday: date === today,
      isFuture: date > today,
      sessions: that.map(s => ({ type: s.type, short: SHORT[s.type] ?? '•', reentry: !!s.reentry }))
    };
  });
}

/** Sessions per week for the last `weeks` weeks, oldest first. */
export function weeklyCounts(sessions, weeks = 12, today = localDate()) {
  const thisWeek = weekStart(today);
  const done = trained(sessions);
  return Array.from({ length: weeks }, (_, i) => {
    const start = addDays(thisWeek, -7 * (weeks - 1 - i));
    const end = addDays(start, 6);
    return {
      start,
      count: done.filter(s => s.date >= start && s.date <= end).length,
      current: start === thisWeek
    };
  });
}

export function daysSinceLast(sessions, today = localDate()) {
  const dates = trained(sessions).map(s => s.date).sort();
  if (!dates.length) return null;
  return daysBetween(dates[dates.length - 1], today);
}

/* ---------- Per-exercise progress ---------- */

// Epley estimate. Only meaningful for loaded sets; bodyweight work is tracked
// on reps instead.
export function e1rm(weight, reps) {
  return weight * (1 + reps / 30);
}

/**
 * How an exercise is charted: estimated 1-rep max for loaded lifts, best-set
 * reps for bodyweight or belt-loaded lifts (where the logged weight leaves out
 * your bodyweight, so an estimate from it would be wrong).
 */
export function metricFor(def) {
  const kind = equipmentOf(def);
  if (kind === 'bodyweight') return { key: 'reps', label: 'Best set (reps)', unit: 'reps' };
  return { key: 'e1rm', label: 'Est. 1-rep max', unit: 'kg' };
}

/**
 * Chartable history for one exercise, oldest first. Re-entry and deload
 * sessions are left out (they are deliberately easy). `gymId` undefined means
 * every gym.
 */
export function exerciseSeries(sessions, exerciseId, { gymId, custom = [] } = {}) {
  const def = findExerciseDef(exerciseId, custom);
  const metric = metricFor(def);
  const all = exposures(sessions, exerciseId, { gymId: gymId ?? null, sameGymOnly: gymId !== undefined });
  return all.reverse().map(e => {
    const w = workingWeight(e.sets);
    const best = e.sets.reduce((a, s) => (e1rm(s.weight ?? 0, s.reps) > e1rm(a.weight ?? 0, a.reps) ? s : a), e.sets[0]);
    const value = metric.key === 'reps'
      ? Math.max(...e.sets.map(s => s.reps))
      : Math.round(e1rm(best.weight ?? 0, best.reps) * 10) / 10;
    return {
      date: e.date,
      gymId: e.gymId,
      value,
      working: w,
      sets: e.sets,
      blockNumber: e.blockNumber,
      sessionNumber: e.sessionNumber
    };
  });
}

/**
 * Every exercise that has been logged, with what's needed for the overview
 * list. Grouped by session type in program order.
 */
export function loggedExercises(sessions, custom = []) {
  const byId = new Map();
  for (const s of sessions) {
    for (const e of s.exercises ?? []) {
      if (!(e.sets ?? []).some(st => (st.reps ?? 0) > 0)) continue;
      const cur = byId.get(e.exerciseId) ?? { id: e.exerciseId, type: s.type, count: 0, last: '' };
      cur.count += 1;
      if ((s.date ?? '') >= cur.last) { cur.last = s.date ?? ''; cur.type = s.type; }
      byId.set(e.exerciseId, cur);
    }
  }
  return [...byId.values()].map(x => ({ ...x, def: findExerciseDef(x.id, custom) }));
}

/* ---------- Priority muscles ---------- */

// Direct work only. Hammer and Zottman curls count for both biceps and
// forearms (brachialis/brachioradialis).
const PRIORITY = {
  biceps: new Set(['bicep-curl', 'hammer-curl', 'cross-hammer', 'zottman', 'reverse-curl']),
  forearms: new Set(['hammer-curl', 'cross-hammer', 'zottman', 'reverse-curl'])
};

// Weekly direct-set targets from the program (Intensification volume table).
export const PRIORITY_TARGETS = { biceps: 9, forearms: 6 };

function musclesOf(exerciseId, custom) {
  const out = [];
  if (PRIORITY.biceps.has(exerciseId)) out.push('biceps');
  if (PRIORITY.forearms.has(exerciseId)) out.push('forearms');
  if (!out.length) {
    // Custom exercises: go by name.
    const name = (custom.find(c => c.id === exerciseId)?.name ?? '').toLowerCase();
    if (/curl/.test(name) && !/leg/.test(name)) out.push('biceps');
    if (/(hammer|reverse|zottman|wrist|forearm)/.test(name)) out.push('forearms');
  }
  return out;
}

/** Direct sets per week for biceps and forearms, oldest first. */
export function prioritySetsByWeek(sessions, weeks = 8, custom = [], today = localDate()) {
  const buckets = weeklyCounts([], weeks, today).map(w => ({ start: w.start, current: w.current, biceps: 0, forearms: 0 }));
  for (const s of sessions) {
    if (!s.date) continue;
    const ws = weekStart(s.date);
    const b = buckets.find(x => x.start === ws);
    if (!b) continue;
    for (const e of s.exercises ?? []) {
      const n = (e.sets ?? []).filter(st => (st.reps ?? 0) > 0).length;
      for (const m of musclesOf(e.exerciseId, custom)) b[m] += n;
    }
  }
  return buckets;
}
