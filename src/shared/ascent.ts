/** Lines on the face, in metres along the ground from the gate. */
import { smoothstep } from './mathx.ts';

/** The dark spine steps left and back across the dune. Its neighbours fan out either side of it. */
export function spine(s: number, side = 0) {
  return side * .27 * s + 4.9 * smoothstep(0, 55, s) - 9 * smoothstep(54, 79, s) + 7.8 * smoothstep(79, 103, s);
}

/** The breaks between three outcrops, from the bog to the crown. */
export const GAP = [[67, -4.4, 3.65], [84, 3.39, 1.56], [104, -5.45, 1.36]] as const;
export const SILL = 79.3;
export const SLAB = 65, SLAB_GATES = [56, SLAB - 1.4, 85.75, 94] as const;
export const STEP = 72, STEP_BOARDS = [STEP - 1.4, -1.2, 3.15] as const;
export const LIP = 75, DUNE_GATES = [[55, 4.3], [LIP - 1.4, 3.8], [100, 2.2]] as const;
/** Striped planks lie across each hill here. Keep the gas on and the front wheel comes up. */
export const PLANKS = { sand: LIP, grass: STEP, rock: SLAB, cheese: SILL } as const;
