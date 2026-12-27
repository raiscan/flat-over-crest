/** Everything in the front room moves except the plumbing. */
import type { Vec3 } from '../../contracts.ts';
import { clamp } from '../../shared/mathx.ts';
import { rotate } from '../mat.ts';
import { Figure } from './crew.ts';
import type { Act, Place } from './index.ts';

const { sin, cos, abs } = Math;
function place(): Place { return { at: [0, 0, 0], q: [0, 0, 0, 1] }; }
function tilt({ q }: Place, pitch: number, roll = 0) {
  const a = sin(pitch * .5), b = cos(pitch * .5), c = sin(roll * .5), d = cos(roll * .5);
  q[0] = a * d; q[1] = -a * c; q[2] = b * c; q[3] = b * d;
}

export function act(): Act {
  const driver = new Figure('cook'), passenger = new Figure('guest');
  const pan = place(), footrest = place(), lamp = place(), skirt = place(), left = place(), right = place(), middle = place(), motor = place();
  const book = place(), bucket = place(), cup = place(), channel = [place(), place(), place()];
  const headlamp = { at: [-1.077, 1.765, -.472] as Vec3, turn: -.04 };
  const cat = place(), tail = place(), pillow = place();
  let hooked = false, inside = false, parked = false, swing = 0, sway = 0, fore = 0, side = 0, rise = 0;
  return {
    headlamp,
    update(m) {
      const { car, push, time } = m, s = car.shed;
      parked = m.parked; inside = m.inside;
      const up = parked ? 0 : s?.[1] ?? 0, out = parked ? 0 : s?.[2] ?? 0, back = parked ? 0 : s?.[3] ?? 0;
      const a = parked ? 0 : car.handwheel, grip = clamp(a, -.91, .91), v = sin(.5 * a);
      pan.q[1] = v * .445; pan.q[2] = v * .896; pan.q[3] = cos(.5 * a);
      const angle = out * 1.85, y = .764 - .479 * cos(angle) + .176 * sin(angle), z = -.381 - .479 * sin(angle) - .176 * cos(angle);
      const air = parked ? 0 : car.airTime;
      const hop = Math.max(0, Math.min(1, 3 * air));
      driver.seated(.52, .795 + up, .012); passenger.seated(-.52, .795 + back, .012);
      driver.lean = .056 - .143 * out; passenger.lean = .027 - .172 * out;
      driver.bank = push[0] * .007; passenger.bank = push[0] * .012;
      driver.nod = -.55 * up; passenger.nod = .31 - .34 * out - back;
      for (let k = -1; k <= 1; k += 2) {
        const r = k * .159, high = r * sin(grip);
        driver.hand(k, .52 + r * cos(grip), 1.109 + .896 * high, -.422 - .445 * high);
        driver.knee(k, k * (.08 + 1.8 * out), .62 - .74 * out, -1);
        passenger.knee(k, k * (.08 + .9 * out), .62 - .65 * out, -1);
        driver.foot(k, .52 + k * (.132 + .035 * out), y, z); passenger.foot(k, -.52 + k * (.132 + .035 * out), y, z);
      }
      passenger.hand(-1, -.73, 1.07 + back, -.304).hand(1, -.316, 1.09 + back, -.345);
      driver.solve(m); passenger.solve(m, false);
      book.at = passenger.grip(1); bucket.at = passenger.grip(-1);
      tilt(book, -back * 1.7, -.13 + .021 * push[0]); tilt(bucket, -.13 * out + back * 2.5, .027 * push[0]);
      tilt(cup, .015 * push[2] + up * 1.4, .026 * push[0] - .4 * out);
      const speed = Math.round(abs(car.speed) * 3.6);
      for (let i = 0, div = 100; i < 3; i++, div /= 10) tilt(channel[i], Math.floor(speed / div) % 10 * Math.PI / 5);
      tilt(footrest, angle);
      rise += ((up + back) * .5 - rise) * Math.min(1, 15 * m.dt);
      right.at[1] = .595 + up; left.at[1] = .595 + back; middle.at[1] = .595 + rise;
      // A long brass stem. The shade keeps swinging after the push has gone.
      if (parked) fore = side = swing = sway = rise = 0;
      const n = Math.ceil(Math.min(m.dt, .16) * 90), dt = Math.min(.16, m.dt) / (n || 1);
      for (let i = 0; i < n && !parked; i++) {
        fore += dt * (-49 * swing - 3.2 * fore - .45 * push[2] + .32 * push[1] + 9 * (up + back));
        side += dt * (-51 * sway - 3.5 * side + .51 * push[0]);
        swing = clamp(swing + dt * fore, -.23, .22); sway = clamp(sway + dt * side, -.035, .21);
      }
      tilt(lamp, swing, sway);
      const bulb = headlamp.at;
      bulb[0] = 0; bulb[1] = 1.455; bulb[2] = -.218;
      rotate(lamp.q, bulb, bulb);
      bulb[0] -= 1.077; bulb[1] += .31; bulb[2] -= .254;
      // Asleep, facing the chase camera. Just a twitch at the tip of the tail.
      hooked = air > .025;
      tilt(cat, -.026 * sin(time * 2.1) + Math.max(0, up) * .3, Math.max(0, back) * .5);
      tilt(tail, .07 * sin(time * 2.8) - 2 * swing, .105 * cos(time * 3.4) + .7 * hop - 1.5 * sway);
      pillow.at[0] = -.008 * push[0]; pillow.at[1] = .891 + rise + .577 * Math.max(0, sin(Math.min(1, air * .87) * Math.PI));
      pillow.at[2] = .046 - .14 * hop;
      tilt(pillow, rise * 2 + swing + .49 * hop, .154 + .023 * push[0] - 1.2 * hop);
      tilt(skirt, parked ? 0 : -.009 * car.speed - .3 * sin(26 * time) * Math.min(1, abs(car.speed) / 20) - rise * 3, push[0] * .002);
      tilt(motor, parked ? 0 : (.003 + .009 * car.throttle) * sin(time * 52));
    },
    pose(name, _, at) {
      if (inside && (name === 'crew_cook_chest' || name.startsWith('crew_cook_arm_'))) return null;
      const who = driver.pose(name); if (who !== undefined) return who;
      const other = passenger.pose(name); if (other !== undefined) return other;
      if (name === 'book') return parked ? null : book;
      if (name === 'bucket') return parked ? null : bucket;
      if (name === 'claws') return hooked ? undefined : null;
      if (parked) return;
      if (name.startsWith('channel')) { const drum = channel[name.charCodeAt(7) - 48]; drum.at = at; return drum; }
      switch (name) {
        case 'cat': cat.at = at; return cat;
        case 'tail': tail.at = at; return tail;
        case 'pillow': return pillow;
        case 'footrest': footrest.at = at; return footrest;
        case 'left': left.at[0] = at[0]; left.at[2] = at[2]; return left;
        case 'right': right.at[0] = at[0]; right.at[2] = at[2]; return right;
        case 'middle': middle.at[2] = at[2]; return middle;
        case 'standard': lamp.at = at; return lamp;
        case 'hem': case 'skirt': skirt.at = at; return skirt;
        case 'pan': pan.at = at; return pan;
        case 'cup': cup.at = at; return cup;
        case 'motor': motor.at = at; return motor;
      }
    },
  };
}
