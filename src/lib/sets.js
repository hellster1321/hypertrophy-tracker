import { equipmentOf } from './load.js';

/**
 * Sets that were actually performed. Reps must be recorded, and anything other
 * than bodyweight work must have a load: a 0 kg set on a machine, barbell or
 * dumbbell is a placeholder (a "skipped" stub, or a typo), not a working set.
 * Custom exercises with no recognisable equipment keep their 0 kg sets, since
 * we can't tell what they are.
 */
export function realSets(sets, def = null) {
  const needsLoad = def && !def.isCustom && equipmentOf(def) !== 'bodyweight';
  return sets.filter(s => (s.reps ?? 0) > 0 && (!needsLoad || (s.weight ?? 0) !== 0));
}
