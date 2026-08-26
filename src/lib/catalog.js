import { PROGRAM, AXIAL_IDS, RETIRED_EXERCISES } from '../data/program.js';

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
function findBuiltIn(id) {
  for (const session of Object.values(PROGRAM)) {
    const slot = session.exercises.find(e => e.id === id);
    if (slot) return slot;
  }
  return null;
}

function findAlternateOwner(id) {
  for (const session of Object.values(PROGRAM)) {
    for (const slot of session.exercises) {
      const alt = slot.alternates?.find(a => a.id === id);
      if (alt) return { alt, slot };
    }
  }
  return null;
}

/**
 * Full definition for any exercise id — built-in slot, built-in alternate, or
 * custom. Returns null for an id we have never heard of.
 */
export function findExerciseDef(id, custom = []) {
  const builtIn = findBuiltIn(id);
  if (builtIn) return builtIn;

  const mine = custom.find(e => e.id === id);
  if (mine) return mine;

  // An alternate inherits its slot's rep range and upper/lower flag.
  const owned = findAlternateOwner(id);
  if (owned) {
    return {
      ...owned.slot,
      id: owned.alt.id,
      name: owned.alt.name,
      optional: false,
      alternates: []
    };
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
  const alternates = (slot.alternates ?? []).filter(
    a => !a.unlocksAtSession || sessionNum >= a.unlocksAtSession
  );
  // Archived exercises still resolve by name in History, but are not offered again.
  const mine = custom.filter(e => !e.archived && !!e.isUpper === !!slot.isUpper);
  return { alternates, custom: mine };
}
