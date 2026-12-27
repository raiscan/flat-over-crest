/** The high side gets both people's weight. One can reach the window. The other has further to go. */
import { Figure } from './crew.ts';
import type { Act, Place } from './index.ts';

export function act(): Act {
  const driver = new Figure('wheel'), mate = new Figure('mate'), cases: Place = { at: [0, 1.522, .763], q: [0, 0, 0, 1] };
  const sock: Place = { at: [.154, 1.467, 1.711], q: [0, 0, 0, 1] };
  let empty = false, inside = false;
  return {
    update(m) {
      const { car } = m, state = car.shed;
      empty = m.parked || !state; inside = m.inside;
      const lean = state?.[1] ?? 0, heave = state?.[2] ?? 0, side = state?.[3] ?? 0;
      const tilt = (side * .056 - heave * .117 - lean * .039 + car.wheels[0].steer * .084) / 2;
      cases.q[2] = Math.sin(tilt); cases.q[3] = Math.cos(tilt);
      // Gravity on the door, air on the move. Wheel angle puts the flutter in the same place on the tape.
      const q = car.quat, roll = 2 * (q[0] * q[1] + q[2] * q[3]);
      const bank = -.69 * roll + .36 * heave + .065 * lean, air = Math.min(1, Math.abs(car.speed) * .042);
      const pitch = -.075 - air * (.427 + .104 * Math.sin(car.wheels[0].spin * .69)) - .163 * Math.abs(heave);
      const a = Math.sin(pitch), b = Math.cos(pitch), c = Math.sin(bank), d = Math.cos(bank);
      sock.q[0] = a * d; sock.q[1] = a * c; sock.q[2] = b * c; sock.q[3] = b * d;
      if (empty) return;
      for (let s = -1; s <= 1; s += 2) {
        const f = s > 0 ? driver : mate, out = Math.max(0, s * lean), over = lean * .06 + heave * .102 - side * .036;
        f.seated(s * .3 + over, .54 + out * .113, .206 + (s < 0 ? .041 : 0));
        f.bank = -.58 * lean - .54 * heave + side * .135;
        f.lean = .088 + .092 * Math.abs(lean); f.look = -.21 * lean; f.nod = s < 0 ? .19 : 0;
        for (let k = -1; k <= 1; k += 2) {
          const t = Math.max(-1.17, Math.min(1.17, car.handwheel)), x = .3 + k * .141 * Math.cos(t), y = k * .141 * Math.sin(t);
          f.foot(k, s * .3 + k * .116, .343, -.393);
          if (s > 0) f.hand(k, x, .798 + y * .927, -.283 - y * .375);
          else f.hand(k, -.3 + k * .123 + over, .766, -.162);
          if (out && k === s) f.hand(k, s * (.445 + .483 * out), .812 + .178 * out, -.121).elbow(k, s, .84, .42);
        }
        f.solve(m, s > 0);
      }
    },
    pose(name) {
      if (name === 'cases') return cases;
      if (name === 'sock') return sock;
      if (empty && name.startsWith('crew_')) return null;
      // The driver leans further than the camera. A shoulder can pass straight through it.
      if (inside && (name === 'crew_wheel_chest' || name.startsWith('crew_wheel_arm'))) return null;
      const own = driver.pose(name); return own === undefined ? mate.pose(name) : own;
    },
  };
}
