import { PROGRAM as PROGRAM_R2 } from '../data/program.js';
import { PROGRAM_R3 } from '../data/program-r3.js';

/**
 * Which program a block runs. The block's scheme decides it: 'r3' blocks run
 * Revision 3; 'b24' (Revision 2) and the original 36-session blocks run the
 * Revision 2 definition, which is kept so Blocks 1–4 still read correctly.
 */
export function programFor(scheme) {
  return scheme === 'r3' ? PROGRAM_R3 : PROGRAM_R2;
}

/** Newest first: an id shared by both programs resolves to its Revision 3 definition. */
export const ALL_PROGRAMS = [PROGRAM_R3, PROGRAM_R2];

/** Session name and subtitle for a logged session, from its block's program. */
export function sessionInfoFor(type, scheme) {
  return programFor(scheme)[type] ?? PROGRAM_R3[type] ?? PROGRAM_R2[type];
}
