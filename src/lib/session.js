import { PROGRAM, SESSION_TYPES } from '../data/program.js';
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
  }
};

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

export function getPhaseRIR(sessionNum, scheme = 'legacy36', { reentry = false } = {}) {
  const r = reentry ? REENTRY.rir : phaseFor(sessionNum, scheme).rir;
  const label = r.low === r.high ? `RIR ${r.low}` : `RIR ${r.low}–${r.high}`;
  // In b24 the target is explicitly for the first set.
  return { ...r, label: scheme === 'b24' ? `Set 1 ${label}` : label };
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
  const all = PROGRAM[sessionType].exercises;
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
export function getNextSessionContext(allSessions, blockSessions, scheme = 'legacy36', today = localDate()) {
  const counted = blockSessions.filter(s => !s.reentry).length;
  const sessionNumber = counted + 1;
  const rotationIndex = blockSessions.length + 1;
  const length = blockLength(scheme);

  const dated = allSessions.filter(s => s.date).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const last = dated[dated.length - 1] ?? null;
  const gapDays = last ? daysBetween(last.date, today) : null;

  let reentry = null;
  if (scheme === 'b24' && last) {
    if (gapDays >= REENTRY.breakDays) reentry = { index: 1, gapDays };
    else if (last.reentry && (last.reentryIndex ?? 1) < REENTRY.count) reentry = { index: (last.reentryIndex ?? 1) + 1, gapDays };
  }

  const lateBreak = scheme === 'b24' && gapDays != null && gapDays >= REENTRY.breakDays && counted >= LATE_BREAK_AFTER;

  return {
    sessionNumber,
    rotationIndex,
    ordinal: rotationIndex,
    length,
    complete: counted >= length,
    gapDays,
    reentry,
    lateBreak
  };
}
