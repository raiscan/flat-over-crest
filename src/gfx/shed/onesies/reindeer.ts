import { lerp } from '../../../shared/mathx.ts';
import { attach, type Habits } from './habits.ts';
import { reach } from './move.ts';

const { sin, cos } = Math;
export const reindeer: Habits = {
  before({ pig, chest, driver, ride, phase, standing }) {
    if (!ride || standing) return;
    const p = chest.at, stride = phase * 8;
    pig.lean = lerp(pig.lean, 1.02 + .063 * sin(stride), ride);
    pig.nod = lerp(pig.nod, -.134, ride);
    for (let s = -1; s <= 1; s += 2) {
      // The second pair follow the first, with a short gather underneath before the next reach.
      const a = stride + .57 * s, b = a - 1.92;
      reach(pig.handTarget(s), ride, p, .234 * s, -.058 + .172 * cos(a), -.582 - .398 * sin(a));
      reach(pig.footTarget(s), ride, p, .249 * s, -.676 + .201 * cos(b), .139 + .51 * sin(b));
      reach(driver.handTarget(s), ride, p, .247 * s, -.69 + .151 * cos(b), .139 + .395 * sin(b));
      pig.elbow(s, (.47 - .04 * ride) * s, -1, .3 + .33 * ride).knee(s, (.38 - .136 * ride) * s, .63 - .82 * ride, -1);
    }
  },
  after({ parts, chest, phase, k, spread, roll, land, parked }) {
    if (parked) return;
    for (let i = 0; i < 2; i++) {
      const s = i * 2 - 1, ring = spread * sin((k ? k * 1.4 : phase) * 16 + i) + .7 * land * sin(land * 17);
      attach(parts[i], chest, .108 * s, .349, -.164, 0, .24 + .43 * ring, -.38 * roll + .69 * ring);
    }
  },
};
