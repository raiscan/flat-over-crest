import { saturate, smoothstep } from '../../shared/mathx.ts';
import { FOLDS, PEDAL, flaps, pedalState, seam, width } from '../../shared/secondwind.ts';
import { angles, type Figure } from './crew.ts';
import type { Moment, Place } from './index.ts';

const { sin, cos, PI } = Math;
const place = (x = 0, y = 0, z = 0): Place => ({ at: [x, y, z], q: [0, 0, 0, 1] });
const bags = Array.from({ length: FOLDS + 1 }, (_, i) => 'bag' + i);

/** The drawing of the cranks, the pedal blocks and both ankles have one clock, even on a still or going backwards through a film. */
export class Bicycle {
  private crank = place(0, PEDAL.y, PEDAL.z);
  private pedals = [place(-PEDAL.x), place(PEDAL.x)];
  private sack = place(0, .818, .71);
  private full = 0;
  private upper = place();
  private lower = place();
  private drop = place();
  private wet = false;

  ride(m: Moment, rider: Figure, slope: number) {
    const { parked, car: { shed, throttle } } = m, feet = pedalState(shed, m.hill), half = parked ? .32 : feet?.[2] ?? 0, a = half * PI;
    const air = parked ? .68 : saturate(shed?.[0] ?? 0), age = parked ? 0 : Math.max(0, feet?.[3] ?? 0);
    const lift = Math.max(smoothstep(.08, .29, slope) * throttle, smoothstep(0, .095, age));
    const rock = sin(a) * (.035 + lift * .026);
    rider.seated(rock, 1.035 + lift * .063 + .011 * sin(a) ** 2, .198 - lift * .084);
    rider.bank = 1.3 * rock; rider.lean = .24 + .14 * lift; rider.twist = -.08 * sin(a);
    angles(this.crank.q, 0, -a, 0);
    for (let i = 0; i < 2; i++) {
      const s = i * 2 - 1, o = this.pedals[i].at;
      o[1] = PEDAL.y - s * PEDAL.radius * cos(a); o[2] = PEDAL.z + s * PEDAL.radius * sin(a);
      rider.foot(s, o[0], o[1] + .012, o[2] + PEDAL.heel).knee(s, s * .145, .26, -1);
    }
    const flap = age ? sin(2 * PI * flaps(age, air)) : 0;
    const shake = age ? .022 * flap : feet ? smoothstep(.78, 1, air) * .034 * sin(m.time * 64) : 0;
    this.full = Math.round(air * FOLDS);
    angles(this.sack.q, 0, 0, shake);
    this.upper.at[1] = seam(air) + .011; this.lower.at[1] = seam(air) - .011;
    this.upper.at[2] = this.lower.at[2] = .71 + width(air) - .034;
    angles(this.upper.q, 0, age ? -.23 + flap * .35 : .06, shake);
    angles(this.lower.q, 0, age ? .24 + flap * .25 : .07, shake);
    this.wet = !!age && !m.inside;
    if (age) {
      const t = age * 4 % 1;
      this.drop.at[0] = (Math.floor(age * 4) % 2 ? 1 : -1) * (.122 + .16 * t);
      this.drop.at[1] = 1.635 - .136 * t * t; this.drop.at[2] = -.244 + .52 * t;
      angles(this.drop.q, 0, -1.35, 0);
    }
  }

  part(name: string) {
    if (name === 'cranks') return this.crank;
    if (name === 'pedal_L') return this.pedals[0];
    if (name === 'pedal_R') return this.pedals[1];
    if (name.startsWith('bag')) return name === bags[this.full] ? this.sack : null;
    if (name === 'upper') return this.upper;
    if (name === 'lower') return this.lower;
    if (name === 'watering') return this.wet ? this.drop : null;
    return undefined;
  }
}
