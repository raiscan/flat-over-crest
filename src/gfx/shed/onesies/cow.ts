import { lerp } from '../../../shared/mathx.ts';
import { attach, type Habits } from './habits.ts';
import { reach } from './move.ts';

const { sin, PI } = Math;
export const cow: Habits = {
  helmet: [0],
  before({ pig, driver, chest, ride, land, standing }) {
    if (standing) return;
    const p = chest.at;
    if (land) {
      // The pilot bends a little further under the weight of all that wool.
      const dip = .124 * sin(PI * land);
      driver.pose('crew_driver_chest')!.at[1] -= dip;
      p[1] -= dip;
    }
    if (!ride) return;
    pig.lean = lerp(pig.lean, 1.555, ride); pig.nod = lerp(pig.nod, .784, ride);
    for (let s = -1; s <= 1; s += 2) {
      reach(pig.handTarget(s), ride, p, .736 * s, .012, -.856);
      reach(pig.footTarget(s), ride, p, .611 * s, -.053, .808);
      reach(driver.handTarget(s), ride, p, .15 * s, -.191, -.103);
    }
  },
  after({ parts, head, roll, spread, phase, k, land, parked }) {
    const swing = -.41 * roll + .193 * sin((k ? k * 1.4 : phase) * 17) * spread + .328 * sin(land * 11) * sin(land * PI);
    attach(parts[0], head, 0, .153, 0, 0, 0, parked ? 0 : swing);
  },
};
