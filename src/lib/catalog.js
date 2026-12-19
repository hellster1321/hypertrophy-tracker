import { AXIAL_IDS, RETIRED_EXERCISES, EXERCISE_EQUIPMENT } from '../data/program.js';
import { ALL_PROGRAMS } from './programs.js';

/**
 * One place that knows about every exercise the app can talk about: the built-in
 * program slots, their built-in alternates, and the user's own exercises.
 *
 * Custom exercises carry the same fields the progression logic reads from a
 * built-in one (repLow, repHigh, isUpper, isAxial), which is what lets them be
 * used anywhere a built-in can be.
 */

// Built-in alternates only carry an id and a name in program.js. When one is
// used, the rep range and upper/lower flag come from the slot it replaced.
function slotIn(program, id) {
  for (const session of Object.values(program)) {
    const slot = session.exercises.find(e => e.id === id);
    if (slot) return slot;
  }
  return null;
}

function alternateIn(program, id) {
  for (const session of Object.values(program)) {
    for (const slot of session.exercises) {
      const alt = slot.alternates?.find(a => a.id === id);
      if (alt) return { alt, slot };
    }
  }
  return null;
}

function asAlternate({ alt, slot }) {
  // An alternate inherits its slot's rep range and upper/lower flag, unless it
  // declares its own. Equipment is never inherited blindly: a dumbbell bench is
  // not loaded like a barbell bench.
  const equipment = alt.equipment ?? EXERCISE_EQUIPMENT[alt.id] ?? slot.equipment;
  return {
    ...slot,
    ...alt,
    equipment,
    // A lat pulldown in the pull-up slot is not belt-loaded.
    beltLoaded: alt.beltLoaded ?? (equipment === 'bodyweight' ? !!slot.beltLoaded : false),
    maxSets: alt.maxSets ?? slot.maxSets,
    // Hints and ladder steps describe the slot's own exercise, not its alternates.
    firstHint: alt.firstHint ?? null,
    nextRung: alt.nextRung ?? null,
    requireTopSessions: alt.requireTopSessions ?? null,
    loadStepKg: alt.loadStepKg ?? null,
    slotId: slot.id,
    optional: false,
    alternates: []
  };
}

/**
 * Full definition for any exercise id — built-in slot, built-in alternate, or
 * custom. Returns null for an id we have never heard of.
 *
 * Programs are searched newest first, slots then alternates within each, so an
 * id resolves to its Revision 3 definition (a barbell hip thrust is now an
 * 8–12 alternate, not Revision 2's 10–15 slot).
 */
export function findExerciseDef(id, custom = []) {
  const mine = custom.find(e => e.id === id);
  if (mine) return mine;

  for (const program of ALL_PROGRAMS) {
    const slot = slotIn(program, id);
    if (slot) return slot;
    const owned = alternateIn(program, id);
    if (owned) return asAlternate(owned);
  }

  // Dropped from the program, but old sessions still reference it — resolve the
  // name so History reads properly instead of showing a raw id.
  if (RETIRED_EXERCISES[id]) {
    return { id, name: RETIRED_EXERCISES[id], retired: true, alternates: [] };
  }
  return null;
}

export function findExerciseName(id, custom = []) {
  return findExerciseDef(id, custom)?.name ?? id;
}

export function isAxialExercise(id, custom = []) {
  if (AXIAL_IDS.has(id)) return true;
  return !!custom.find(e => e.id === id)?.isAxial;
}

/**
 * The lower-back sequencing guardrail: never two heavy axial movements inside
 * the first three exercises of a session. Custom exercises flagged as axial
 * count exactly like the built-in ones.
 */
export function axialViolation(exerciseIds, swapIndex, newExerciseId, custom = []) {
  const proposed = exerciseIds.map((id, i) => (i === swapIndex ? newExerciseId : id));
  const first3 = proposed.slice(0, 3);
  return first3.filter(id => isAxialExercise(id, custom)).length >= 2;
}

/**
 * Options for one exercise slot's picker: the slot itself, its unlocked
 * built-in alternates, and every custom exercise matching the slot's half of
 * the body (an upper-body custom lift is not offered inside a leg session).
 */
export function pickerOptions(slot, sessionNum, custom = []) {
  // Note: callers pass the custom exercises worth offering (see slotKeys).
  const alternates = (slot.alternates ?? []).filter(
    a => !a.unlocksAtSession || sessionNum >= a.unlocksAtSession
  );
  // Archived exercises still resolve by name in History, but are not offered again.
  const mine = custom.filter(e => !e.archived && !!e.isUpper === !!slot.isUpper);
  return { alternates, custom: mine };
}

/**
 * The slot ids whose history counts as "used in this slot": the slot itself
 * plus any Revision 2 slots it replaced, so your own exercises (a Bayesian
 * curl logged in place of the old biceps curl) are still offered.
 */
export function slotKeys(slot) {
  return new Set([slot.id, ...(slot.replaces ?? [])]);
}
