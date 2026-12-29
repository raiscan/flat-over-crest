/** Lines on the face, in metres along the ground from the gate. */
import { smoothstep } from './mathx.ts';

/** The dark spine steps left and back across the dune. Its neighbours fan out either side of it. */
export function spine(s: number, side = 0) {
  return side * .27 * s + 4.9 * smoothstep(0, 55, s) - 9 * smoothstep(54, 79, s) + 7.8 * smoothstep(79, 103, s);
}

export const LIP = 75, DUNE_GATES = [[55, 4.3], [LIP - 1.4, 3.8], [100, 2.2]] as const;
