import { SESSION_TYPES } from '../data/program.js';
import { programFor } from './programs.js';
import { localDate } from './dates.js';

/**
 * Block plans.
 *
 * 'legacy36' is the original 36-session structure (Blocks 1–3). It is kept so
 * those blocks still read correctly in History.
 *
 * 'b24' is Revision 2 (Nov 2026): Development 1–12, Intensification 13–20,
 * Deload 21–24 (one full rotation). The RIR target is for set 1; later sets
 * may drift lower, down to each exercise's floor.
 *
 * 'r3' is Revision 3 (Dec 2026): the same 24-session shape, 3 sets on every
 * exercise (2 in the deload), and separate set-1 RIR targets for compounds and
 * isolation work. It also selects the Revision 3 program (lib/programs.js).
 *
 * A block without a `scheme` field predates this and is treated as legacy36.
 */
export const SCHEMES = {
  legacy36: {
    length: 36,
    phases: [
      { name: 'Acclimatisation', from: 1, to: 12, rir: { low: 3, high: 4 } },
      { name: 'Development', from: 13, to: 24, rir: { low: 2, high: 3 } },
      { name: 'Intensification', from: 25, to: 36, rir: { low: 1, high: 2 } }
    ],
    lightWeek: [17, 20],
    deload: [35, 36]
  },
  b24: {
    length: 24,
    phases: [
      { name: 'Development', from: 1, to: 12, rir: { low: 2, high: 3 } },
      { name: 'Intensification', from: 13, to: 20, rir: { low: 1, high: 2 } },
      { name: 'Deload', from: 21, to: 24, rir: { low: 4, high: 5 } }
    ],
    lightWeek: null,
    deload: [21, 24]
  },
  r3: {
    length: 24,
    phases: [
      { name: 'Development', from: 1, to: 12, rir: { low: 2, high: 3 }, isolation: { low: 1, high: 2 } },
      { name: 'Intensification', from: 13, to: 20, rir: { low: 1, high: 2 }, isolation: { low: 0, high: 1 } },
      { name: 'Deload', from: 21, to: 24, rir: { low: 4, high: 5 }, isolation: { low: 4, high: 5 } }
    ],
    lightWeek: null,
    deload: [21, 24]
  }
};

/** Schemes with re-entry sessions, set-1 RIR targets and a 24-session block. */
export function isModern(scheme) {
  return scheme === 'b24' || scheme === 'r3';
}

export const REENTRY = { sets: 3, rir: { low: 3, high: 3 }, count: 2, breakDays: 14 };
// A break that starts after this session counts as the block's deload.
export const LATE_BREAK_AFTER = 17;

export function schemeOf(block) {
  return SCHEMES[block?.scheme] ? block.scheme : 'legacy36';
}

function plan(scheme) {
  return SCHEMES[scheme] ?? SCHEMES.legacy36;
}

export function blockLength(scheme = 'legacy36') {
  return plan(scheme).length;
}

function phaseFor(sessionNum, scheme) {
  const p = plan(scheme);
  return p.phases.find(ph => sessionNum >= ph.from && sessionNum <= ph.to) ?? p.phases[p.phases.length - 1];
}

export function getPhaseNumber(sessionNum, scheme = 'legacy36') {
  return plan(scheme).phases.indexOf(phaseFor(sessionNum, scheme)) + 1;
}

export function getPhaseName(sessionNum, scheme = 'legacy36') {
  return phaseFor(sessionNum, scheme).name;
}

function rirLabel(r) {
  return r.low === r.high ? `RIR ${r.low}` : `RIR ${r.low}–${r.high}`;
}

/**
 * Set-1 RIR target. In r3, isolation work has its own (closer to failure)
 * target; pass the exercise's tier. Rehab work has no target at all (null):
 * it is never taken near failure, whatever the phase.
 */
export function getPhaseRIR(sessionNum, scheme = 'legacy36', { reentry = false, tier = null } = {}) {
  if (tier === 'rehab' && scheme === 'r3') {
    return { low: 3, high: 5, label: 'RIR 3+', rehab: true };
  }
  const phase = phaseFor(sessionNum, scheme);
  const r = reentry ? REENTRY.rir : (tier === 'isolation' && phase.isolation ? phase.isolation : phase.rir);
  // From b24 on, the target is explicitly for the first set.
  return { ...r, label: isModern(scheme) ? `Set 1 ${rirLabel(r)}` : rirLabel(r) };
}

/** Header summary: both targets where they differ. */
export function getPhaseRIRSummary(sessionNum, scheme = 'legacy36', { reentry = false, short = false } = {}) {
  if (reentry || scheme !== 'r3') return getPhaseRIR(sessionNum, scheme, { reentry }).label;
  const phase = phaseFor(sessionNum, scheme);
  if (!phase.isolation || (phase.isolation.low === phase.rir.low && phase.isolation.high === phase.rir.high)) {
    return `Set 1 ${rirLabel(phase.rir)}`;
  }
  if (short) return `Set 1 ${rirLabel(phase.rir)} · iso ${phase.isolation.low}–${phase.isolation.high}`;
  return `Set 1: compounds ${rirLabel(phase.rir)} · isolation ${rirLabel(phase.isolation)}`;
}

export function isLightWeek(sessionNum, scheme = 'legacy36') {
  const lw = plan(scheme).lightWeek;
  return !!lw && sessionNum >= lw[0] && sessionNum <= lw[1];
}

export function isDeload(sessionNum, scheme = 'legacy36') {
  const d = plan(scheme).deload;
  return !!d && sessionNum >= d[0] && sessionNum <= d[1];
}

/**
 * Session type rotates on every session logged in the block, re-entry sessions
 * included — so after a break you carry on with the next session in the
 * rotation even though re-entry sessions don't advance the count.
 */
export function getSessionType(rotationIndex) {
  return SESSION_TYPES[((rotationIndex - 1) % 4 + 4) % 4];
}

/** Lowest RIR any set of this exercise should reach. */
export function rirFloor(exercise) {
  if (exercise?.rirFloor != null) return exercise.rirFloor;
  return exercise?.tier === 'isolation' ? 0 : 1;
}

export function getSetCount(exercise, sessionNum, indexInSession, scheme = 'legacy36', { reentry = false } = {}) {
  let n;
  if (reentry) n = REENTRY.sets;
  else if (isLightWeek(sessionNum, scheme) || isDeload(sessionNum, scheme)) n = 2;
  else if (scheme === 'r3') n = 3;
  else if (scheme === 'b24') n = (exercise.isMainCompound && indexInSession < 2) ? 4 : 3;
  else {
    const phase = getPhaseNumber(sessionNum, scheme);
    if (phase === 1) n = 3;
    else if (phase === 2) n = (exercise.isMainCompound && indexInSession < 2) ? 4 : 3;
    else n = exercise.listedSets;
  }
  return exercise.maxSets ? Math.min(n, exercise.maxSets) : n;
}

export function getActiveExercises(sessionType, sessionNum, scheme = 'legacy36', opts = {}) {
  const all = programFor(scheme)[sessionType].exercises;
  return all
    .filter(ex => !(ex.gatedUntilSession && sessionNum < ex.gatedUntilSession))
    .map((ex, idx) => ({
      ...ex,
      setCount: getSetCount(ex, sessionNum, idx, scheme, opts),
      optional: !!ex.optional
    }));
}

export function getSessionWarnings(sessionNum, scheme = 'legacy36', { reentry = false } = {}) {
  const warnings = [];
  if (reentry) {
    warnings.push({
      type: 'reentry',
      message: 'Re-entry session after a break — 3 sets per exercise at your previous loads, stop every set at RIR 3. It doesn’t count towards the block.'
    });
    return warnings;
  }
  if (isLightWeek(sessionNum, scheme)) {
    warnings.push({ type: 'lightweek', message: 'Light week — 2 sets, ~40% load reduction. Maintain movement quality.' });
  }
  if (isDeload(sessionNum, scheme)) {
    warnings.push({ type: 'deload', message: 'Deload — 2 sets at ~60% of your working loads, RIR 4–5. Active recovery.' });
  }
  return warnings;
}

/* ---------- Where am I in the block? ---------- */

function daysBetween(a, b) {
  return Math.round((new Date(b) - new Date(a)) / 86400000);
}

/**
 * Everything the dashboard and the logger need to know about the next session.
 *
 * - `sessionNumber` counts only normal sessions in the block (re-entry
 *   sessions don't advance it).
 * - `rotationIndex` counts every session in the block, and picks the type.
 * - `reentry` is suggested when the last session anywhere was 14+ days ago,
 *   and again for the session after a first re-entry session.
 * - `lateBreak` flags a break that started after session 17: that break is the
 *   deload, so the next step is a new block.
 */
export function getNextSessionContext(allSessions, blockSessions, scheme = 'legacy36', today = localDate(), { calibrate = false } = {}) {
  const counted = blockSessions.filter(s => !s.reentry).length;
  const sessionNumber = counted + 1;
  const rotationIndex = blockSessions.length + 1;
  const length = blockLength(scheme);

  const dated = allSessions.filter(s => s.date).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const last = dated[dated.length - 1] ?? null;
  const gapDays = last ? daysBetween(last.date, today) : null;

  let reentry = null;
  if (isModern(scheme) && last) {
    if (gapDays >= REENTRY.breakDays) reentry = { index: 1, gapDays };
    else if (last.reentry && (last.reentryIndex ?? 1) < REENTRY.count) reentry = { index: (last.reentryIndex ?? 1) + 1, gapDays };
  }

  const lateBreak = isModern(scheme) && gapDays != null && gapDays >= REENTRY.breakDays && counted >= LATE_BREAK_AFTER;

  // A block opened on a new program calibrates: the first session of each type
  // in it (re-entry sessions included) sets the baseline at about RIR 3.
  const type = getSessionType(rotationIndex);
  const calibration = calibrate && !blockSessions.some(s => s.type === type);

  return {
    sessionNumber,
    rotationIndex,
    calibration,
    ordinal: rotationIndex,
    length,
    complete: counted >= length,
    gapDays,
    reentry,
    lateBreak
  };
}

/* ---------- Revision 3 session helpers ---------- */

/**
 * Display numbers for a session's slots: consecutive slots sharing a superset
 * key share a number and get letters ('4a', '4b'). Optional slots are left out
 * of the numbering. Returns an array aligned with `exercises`.
 */
export function slotLabels(exercises) {
  const out = [];
  let n = 0;
  let prevKey = null;
  let letter = 0;
  for (const ex of exercises) {
    if (ex.optional) { out.push(''); prevKey = null; continue; }
    if (ex.superset && ex.superset === prevKey) {
      letter += 1;
    } else {
      n += 1;
      letter = 0;
    }
    out.push(ex.superset ? `${n}${'abcdefgh'[letter]}` : String(n));
    prevKey = ex.superset ?? null;
  }
  return out;
}

/** Superset role of slot i: 'first' (no rest after it), 'last' (rest after the pair) or null. */
export function supersetRole(exercises, i) {
  const key = exercises[i]?.superset;
  if (!key) return null;
  if (exercises[i + 1]?.superset === key) return 'first';
  return 'last';
}

const WORK_SECONDS = 40;      // a working set
const TRANSITION_SECONDS = 20; // moving from one superset exercise to its partner

/**
 * Rough session length in minutes: warm-up plus, for every set, the work and
 * the middle of its rest period. The first exercise of a superset has no rest,
 * only the walk to its partner. `restOf(slot)` returns { min, max } seconds.
 */
export function estimateMinutes(exercises, { setCountFor = ex => ex.setCount, restOf, warmupMinutes = 6 } = {}) {
  let seconds = warmupMinutes * 60;
  exercises.forEach((ex, i) => {
    if (ex.optional) return;
    const sets = setCountFor(ex);
    const role = supersetRole(exercises, i);
    const rest = role === 'first' ? TRANSITION_SECONDS : (() => {
      const r = restOf(ex);
      return (r.min + r.max) / 2;
    })();
    seconds += sets * (WORK_SECONDS + rest);
  });
  return Math.round(seconds / 60);
}

/** Warm-up minutes by session: the McGill Big 3 plus bike on lower days. */
export function warmupMinutesFor(sessionInfo) {
  return sessionInfo?.prep === 'mcgill' ? 9 : 5;
}
