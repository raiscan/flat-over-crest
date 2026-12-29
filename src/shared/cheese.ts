import type { CarPose } from '../contracts.ts';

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
/** The two ends of the hedge between the hill and the green. */
export const HEDGE = 28, GAP = 9.6;
export const FLAG = 96;
export const RUNNERS: readonly (readonly [number, Cheese])[] = [[-11, 'skip'], [-8.5, 'blue'], [-6, 'round'], [-3, 'soft'], [3, 'giant'], [6, 'round'], [11, 'skip']];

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
  down: boolean;
  finish: number;
  winner: number;
  /** The shirt waiting for the rider. */ keeper: number;
  side: number;
}

/** The little numbers in a saved ghost cannot hold world coordinates. A fallen racer
 * slides with the bike, so a ghost can recover the same spot directly from its pose. */
export function slideWithBike(car: CarPose) {
  if (!car.shed || car.shed[1] <= 0) return;
  car.shed[2] = car.pos[0]; car.shed[3] = car.pos[2];
}

/** Keep the path to the goal clear until the last wheel is safely in someone's hands. */
export function presentation(race: CheeseFrame) {
  let age = race.tick - race.finish;
  for (let i = 0; i < RUNNERS.length; i++) {
    const w = race.wheels[i];
    if (w.kind !== 'soft' && w.number >= 0) age = Math.min(age, w.caught);
  }
  return age;
}

/** A heavy pulse in the bars on each turn of the giant, even when it is behind you. */
export function tremor(race: CheeseFrame, car: CarPose) {
  let pull = 0;
  for (const w of race.wheels) {
    if (w.number < 0 || w.kind !== 'giant' || w.age < 0 || w.caught >= 0) continue;
    const x = w.x - car.pos[0], y = w.y - car.pos[1], z = w.z - car.pos[2];
    const thump = .24 + .42 * Math.abs(w.spin / (Math.PI * 2) % 1 - .5);
    pull = Math.max(pull, thump / (1 + .003 * (x * x + y * y + z * z)));
  }
  return pull;
}
