/** Widths are half widths. A wheel rolls along +Z, with its two cut faces pointing across the hill. */
export const CHEESES = {
  round: { radius: .57, width: .316, kg: 76, bounce: .39, push: 5.6, drag: .026, mark: 0 },
  skip: { radius: .34, width: .198, kg: 17, bounce: .67, push: 8.8, drag: .132, mark: 1 },
  soft: { radius: .52, width: .156, kg: 25, bounce: .09, push: 6.4, drag: .074, mark: 2 },
  blue: { radius: .51, width: .344, kg: 65, bounce: .42, push: 6.1, drag: .039, mark: 3 },
  giant: { radius: 1.06, width: .618, kg: 344, bounce: .32, push: 5.38, drag: .009, mark: 4 },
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
  /** Number on the back of the shirt. A second wheel requires a second pair of hands. */
  catcher = -9;
  catchX = 0;
  bounce = 0;
  touching = false;
  side = 0;
  /** A soft wheel spreads out on the grass. */
  split = -1;
  /** Time across the chalk in steps, including the part of the last step. */
  home = 0;
}

export interface CheeseFrame {
  tick: number;
  wheels: readonly Wheel[];
  hit: number;
  when: number;
  smell: number;
  /** Where to throw the crumbs. */
  x: number; y: number; z: number;
}
