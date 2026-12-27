import { lerp, smoothstep } from '../../../shared/mathx.ts';
import { angles, offset } from '../crew.ts';
import { attach, type Habits } from './habits.ts';

const { sin, PI } = Math;
export const hen: Habits = {
  helmet: [2], toeRoom: .025,
  before({ pig, chest, book, spread, phase, k }) {
    if (!spread) return;
    const [x, y, z] = chest.at, flap = sin((k ? k * 1.4 : phase) * 49) * spread;
    for (let s = -1; s <= 1; s += 2) {
      const reach = smoothstep(.03, .12, k), turn = Math.cos(pig.yaw), step = s * .23 * sin(65 * k) * smoothstep(.37, .49, k);
      pig.hand(s, lerp(lerp(book.at[0] + s * .178, x + .27 * s * turn, reach), x + s * .509, spread),
        lerp(lerp(book.at[1], y + .29 + step, reach), y + .397, spread) + .154 * flap,
        lerp(lerp(book.at[2], z - .47 * turn - step * 1.26, reach), z - .307, spread))
        .elbow(s, s * (.47 + .61 * spread), -1 + 1.19 * spread + flap * .74, .3 + .12 * spread);
    }
  },
  after({ pig, head, chest, parked, parts, phase, k, land, wind, roll, spread }) {
    const [bag, tail, comb] = parts;
    attach(comb, head, 0, .177, 0, 0, -.11 * wind, -.1 + .21 * sin(PI * land) + .08 * spread * sin(phase * 49 - .66));
    if (parked) return;
    attach(tail, chest, 0, -.062, .108, 0, .194 + .13 * sin(PI * land) + .094 * spread * sin(phase * 49 - .8), .17 * roll);
    const arm = pig.pose('crew_pig_sleeve_L')!;
    offset(bag.at, arm.at, arm.q, 0, -.117, 0);
    // One complete turn whatever the length of the flight. A second if they fall off.
    const spin = k ? smoothstep(.026, .49, k) : smoothstep(.06, .88, phase);
    angles(bag.q, .74, 2 * PI * spin + .17 * sin(PI * land) - .22 * wind, -.18 - roll);
  },
};
