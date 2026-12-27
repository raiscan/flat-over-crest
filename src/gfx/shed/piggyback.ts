/** A straight face at both ends. The reader lets the book hang by its cord while he is flying. */
import type { Vec3 as V } from '../../contracts.ts';
import { clamp, lerp, smoothstep } from '../../shared/mathx.ts';
import { angles, Figure, offset, turn } from './crew.ts';
import type { Act, Place } from './index.ts';

const { sin, cos, abs, atan2 } = Math, R = .1525;
const part = (): Place => ({ at: [0, 0, 0], q: [0, 0, 0, 1] });
const set = (v: V, x: number, y: number, z: number) => { v[0] = x; v[1] = y; v[2] = z; };

export function act(): Act {
  const driver = new Figure('driver'), pig = new Figure('pig');
  const boots = [part(), part()], tyre = part(), deck = part(), cap = part(), book = part(), ears = [part(), part()], wings = [part(), part()];
  const headlamp = { at: [0, 0, 0] as V, turn: 0 };
  let parked = false, inside = false, spread = 0;
  return {
    headlamp,
    update(m) {
      const { car } = m, q = car.quat, s = car.shed, front = car.wheels[0], back = car.wheels[2];
      parked = m.parked; inside = m.inside;
      const roll = atan2(2 * (q[0] * q[1] + q[2] * q[3]), 1 - 2 * (q[0] * q[0] + q[2] * q[2]));
      const pitch = Math.asin(clamp(2 * (q[0] * q[3] - q[1] * q[2]), -1, 1)), press = (front.travel + back.travel) * .5;
      const high = parked ? R : R + press + .065 * abs(sin(roll)), tip = parked ? .338 : .19 * car.brake - .048 * car.throttle;
      set(tyre.at, 0, high, 0); angles(tyre.q, 0, parked ? 0 : -(front.spin + back.spin) * .5, 0);
      set(deck.at, 0, high, 0); angles(deck.q, 0, tip, 0);
      if (parked) {
        offset(cap.at, deck.at, deck.q, 0, .198, -.255);
        angles(cap.q, -.33, tip - .13, 0);
        for (let i = 0; i < 2; i++) {
          const side = 2 * i - 1, e = ears[i];
          offset(e.at, cap.at, cap.q, side * .091, .115, .011);
          angles(e.q, 0, .16, -side * .29); turn(e.q, cap.q, e.q);
        }
        return;
      }
      spread = s?.[2] ?? 0;
      const phase = (s?.[0] ?? 1) * 3, beat = sin(phase * 31), land = abs(s?.[3] ?? 0);
      const wind = smoothstep(19, 26, car.speed), push = .16 * car.throttle - .22 * car.brake + .12 * wind;
      const dip = .17 * sin(Math.PI * smoothstep(.48, 1, land)), crouch = clamp(press * .68 + dip, -.035, .22);
      const h = high + .856 - crouch, z = -.106 * push;
      driver.seated(0, h, z); driver.yaw = -1.37; driver.twist = 1.02; driver.look = .35;
      driver.lean = push + .065 - pitch * .45; driver.bank = -.19 * roll;
      const pigY = h + .565 + .77 * spread + .08 * sin(Math.PI * land) - dip * .32;
      const pigZ = z + .167 - .36 * push - .157 * spread;
      pig.seated(.067 * roll, pigY, pigZ); pig.lean = push + .092 + wind * .22 - .18 * spread;
      pig.bank = -.33 * roll; pig.nod = .39 * (1 - spread) + .04 * sin(m.time * 3); pig.look = .18 * roll;
      const angle = (.2 + beat * .53) * spread;
      set(book.at, .02 + .067 * roll, pigY + .317 - .183 * spread, pigZ - .497 - push * .37 + .265 * spread);
      angles(book.q, .035, -.77 - .55 * spread, -.045 + .23 * spread);
      for (let i = 0; i < 2; i++) {
        const side = 2 * i - 1, x = side * .235, py = lerp(h + .253, h + .47, spread), pz = z - .356 - .33 * push + .362 * spread;
        const boot = boots[i];
        offset(boot.at, deck.at, deck.q, -.056, .04, .268 * side);
        angles(boot.q, -1.515 - .22 * side, 0, 0); turn(boot.q, deck.q, boot.q);
        driver.foot(side, boot.at[0], boot.at[1], boot.at[2]).knee(side, 1, .3, side * .44);
        driver.hand(side, x, py + .069, pz + .012).elbow(side, side * .72, -1, .1);
        pig.foot(side, x, py, pz).knee(side, .38 * side, .63, -1);
        const wing = wings[i];
        set(wing.at, .067 * roll + .17 * side, pigY + .442, pigZ - pig.lean * .39);
        angles(wing.q, 0, 0, side * angle);
        pig.hand(side, lerp(book.at[0] + .178 * side, wing.at[0] + side * .62 * cos(angle), spread),
          lerp(book.at[1], wing.at[1] + .62 * sin(angle), spread), lerp(book.at[2], wing.at[2] - .13, spread)).elbow(side, side * .47, -1, .3);
      }
      driver.solve(m); pig.solve(m, false);
      const head = pig.pose('crew_pig_head')!;
      for (let i = 0; i < 2; i++) {
        const e = ears[i], d = i * 2 - 1;
        offset(e.at, head.at, head.q, d * .091, .115, .011);
        angles(e.q, 0, .16 + .32 * wind + .23 * beat * spread, -d * (.29 + .18 * sin(phase * 31 - .72) * spread + .28 * land));
        turn(e.q, head.q, e.q);
      }
      offset(headlamp.at, head.at, head.q, 0, .109, -.185);
      headlamp.turn = front.steer * .76 + pig.look;
    },
    pose(name) {
      if (name === 'body') return deck;
      if (name === 'hub') return tyre;
      if (name === 'ear_L' || name === 'ear_R') return inside ? null : ears[+(name === 'ear_R')];
      if (parked) return name === 'crew_pig_head' ? cap : null;
      if (name === 'crew_driver_boot_L' || name === 'crew_driver_boot_R') return boots[+(name === 'crew_driver_boot_R')];
      if (inside && !name.startsWith('crew_driver_sleeve') && !name.startsWith('crew_pig_shin') && !name.startsWith('crew_driver_shin')) return null;
      if (name === 'notes') return book;
      if (name === 'wing_L' || name === 'wing_R') return spread < .55 ? null : wings[+(name === 'wing_R')];
      return driver.pose(name) ?? pig.pose(name);
    },
  };
}
