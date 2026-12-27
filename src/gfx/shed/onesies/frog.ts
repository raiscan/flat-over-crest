import { lerp, smoothstep } from '../../../shared/mathx.ts';
import { aloft, towards } from './air.ts';
import { attach, type Habits } from './habits.ts';

const { sin, PI } = Math;
export const frog: Habits = {
  toeRoom: .029,
  helmet: [0, 1],
  before(f) {
    const { pig, chest, land, ride, phase, driver } = f, a = chest.at;
    const crouch = sin(PI * smoothstep(.29, .99, land));
    a[1] -= .102 * crouch; a[2] += .137 * crouch; pig.lean += .27 * crouch; pig.nod -= .21 * crouch;
    const t = aloft(ride);
    if (!t) return;
    const kick = sin(PI * smoothstep(.031, .316, phase)), h = driver.pose('crew_driver_chest')!.at[1];
    a[1] = lerp(a[1], h + 1.236 + .113 * kick, t);
    pig.lean = lerp(pig.lean, .42, t);
    for (let s = -1; s <= 1; s += 2) {
      towards(pig.footTarget(s), t, a[0] + s * (.871 - .589 * kick), a[1] - .359 - .536 * kick, a[2] + .22 - .18 * kick);
      pig.knee(s, s, .57, -.59);
      towards(pig.handTarget(s), t, a[0] + s * .787, a[1] + .578 + .07 * sin(phase * 9), a[2] - .427);
      towards(driver.handTarget(s), t, s * .388, h + .672, a[2] + .10);
    }
  },
  after({ parts, head, pig, parked, land, phase, spread }) {
    // One last squash after the knees are already coming up.
    for (let i = 0; i < 2; i++) {
      const s = i * 2 - 1, dip = sin(PI * smoothstep(.06, .58, land + i * .043));
      // The fingers fold into the mitts when he grabs the visor.
      if (!parked) attach(parts[i + 2], pig.pose(i ? 'crew_pig_sleeve_R' : 'crew_pig_sleeve_L')!);
      attach(parts[i], head, 0, -.065 * dip + .022 * spread * sin(phase * 17 + i), 0, 0, .041 * dip, -s * .069 * dip);
    }
  },
};
