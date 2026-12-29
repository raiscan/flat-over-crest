/** Widths are half widths. A wheel rolls along +Z, with its two cut faces pointing across the hill. */
export const CHEESES = {
  round: { radius: .57, width: .316, kg: 76, bounce: .39 },
};
export type Cheese = keyof typeof CHEESES;
export const RACK = 12;

export class Wheel {
  kind: Cheese = 'round';
  /** Number in this try, -1 for a free place on the rack. */
  number = -1;
  /** Steps since the push. Negative while held up on the skyline. */
  age = 0;
  x = 0; y = 0; z = 0;
  vx = 0; vy = 0; vz = 0;
  spin = 0; lean = 0;
  /** Steps since someone caught it, -1 while rolling. */
  caught = -1;
  bounce = 0;
  side = 0;
}

export interface CheeseFrame {
  tick: number;
  wheels: readonly Wheel[];
  hit: number;
}
