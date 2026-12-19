import { EXERCISE_EQUIPMENT, FIRST_BELT_LOAD_KG, BIG_JUMP_PCT } from '../data/program.js';

/**
 * Load steps that match real equipment, so a suggested weight is always one you
 * can actually pick up.
 *
 *   barbell    +2.5 kg upper body, +5 kg lower body (smallest plates on each side)
 *   dumbbell   +1 kg under 10 kg, +2.5 kg from 10 kg (a typical rack)
 *   machine    next stack step, assumed +2.5 kg upper / +5 kg lower
 *   bodyweight reps only; belt-loaded lifts add +2.5 kg on the belt
 */

// Custom exercises have no equipment field, so guess from the name. Anything
// unrecognised is treated as a machine/cable, the most forgiving step.
function guessFromName(name = '') {
  const n = name.toLowerCase();
  if (/\b(barbell|ez[- ]?bar|bar)\b/.test(n)) return 'barbell';
  if (/\b(dumbbell|db)\b/.test(n)) return 'dumbbell';
  if (/\b(bodyweight|push-?up|pull-?up|chin-?up|dip|plank)\b/.test(n)) return 'bodyweight';
  return 'machine';
}

export function equipmentOf(def) {
  if (!def) return 'machine';
  return def.equipment ?? EXERCISE_EQUIPMENT[def.id] ?? guessFromName(def.name);
}

/**
 * Whether loads for this exercise only make sense within one gym. Machines and
 * cable stacks differ between brands (pulleys, cams, plate sizes), so their
 * numbers aren't comparable across gyms. A barbell, dumbbell or bodyweight
 * load is the same everywhere. Custom exercises with no recognisable equipment
 * in the name count as machines, the cautious choice.
 */
export function isGymSpecific(def) {
  return equipmentOf(def) === 'machine';
}

export function loadStep(def, weight) {
  if (def?.loadStepKg) return def.loadStepKg;
  const kind = equipmentOf(def);
  const upper = def?.isUpper !== false;
  if (kind === 'barbell') return upper ? 2.5 : 5;
  if (kind === 'dumbbell') return weight < 10 ? 1 : 2.5;
  if (kind === 'bodyweight') return def?.beltLoaded ? 2.5 : 0;
  return upper ? 2.5 : 5;
}

/**
 * Next load up from `weight`. Returns { load, step, kind, pct }.
 * Bodyweight-only lifts return step 0: they progress on reps alone.
 */
export function nextLoad(def, weight) {
  const kind = equipmentOf(def);
  if (!weight) {
    if (def?.beltLoaded) {
      const first = def.loadStepKg ?? FIRST_BELT_LOAD_KG;
      return { load: first, step: first, kind, pct: null };
    }
    if (kind === 'bodyweight') return { load: 0, step: 0, kind, pct: null };
  }
  const step = loadStep(def, weight);
  const load = Math.round((weight + step) * 100) / 100;
  return { load, step, kind, pct: weight ? step / weight : null };
}

/**
 * One step down, for when the last session was too heavy. Never below zero.
 */
export function previousLoad(def, weight) {
  if (!weight) return 0;
  const step = loadStep(def, Math.max(0, weight - 0.01));
  return Math.max(0, Math.round((weight - step) * 100) / 100);
}

/**
 * Narrow rep ranges can't absorb a big percentage jump: going from the top of
 * 10–12 to a weight 20% heavier usually lands below 10. In that case the app
 * asks for a few extra reps first. Wide ranges (5+ reps) absorb the jump.
 */
export function repTargetBeforeJump(def, weight) {
  const { pct } = nextLoad(def, weight);
  const width = (def?.repHigh ?? 0) - (def?.repLow ?? 0);
  // Belt load sits on top of bodyweight, so 2.5 kg is never a big jump there.
  if (!def?.beltLoaded && pct != null && pct > BIG_JUMP_PCT && width < 5) {
    return { top: def.repHigh + 3, extended: true, pct };
  }
  return { top: def?.repHigh, extended: false, pct };
}

export function loadLabel(kind, load) {
  if (!load) return 'bodyweight';
  if (kind === 'machine') return `~${load} kg (next stack step)`;
  return `${load} kg`;
}
