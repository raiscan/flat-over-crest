/** The chair slides up to the knots. Every cord is drawn from the thing that pulls it back through an eye in the gutter. */
import { clamp } from '../../shared/mathx.ts';
import { Figure } from './crew.ts';
import type { Act, Place } from './index.ts';

const { sin, cos, hypot, max, min, abs } = Math;
function at(x = 0, y = 0, z = 0): Place { return { at: [x, y, z], q: [0, 0, 0, 1] }; }
function move(p: Place, x: number, y: number, z: number, pitch: number, bank: number) {
  p.at[0] = x; p.at[1] = y; p.at[2] = z;
  const a = sin(.5 * pitch), b = cos(.5 * pitch), c = sin(.5 * bank), d = cos(.5 * bank);
  p.q[0] = a * d; p.q[1] = a * c; p.q[2] = b * c; p.q[3] = b * d;
}
// Local +Y always points upwards. The free ends go on through the eyes as the chair moves.
function line(p: Place, x: number, y: number, z: number, dx: number, dy: number, dz: number) {
  p.at[0] = x; p.at[1] = y; p.at[2] = z;
  const w = hypot(dx, dy, dz) + dy, k = 1 / hypot(dz, dx, w);
  p.q[0] = dz * k; p.q[2] = -dx * k; p.q[3] = w * k;
}
class Strings {
  hand = at(); loose = at(); front = at(); back = at();
  pull(s: number, f: Figure, tension: number) {
    const grip = f.grip(s), x = grip[0], y = grip[1], z = grip[2];
    const dx = x - s * .676, dy = y - 1.265, dz = z + .055, slack = .108 * (1 - tension);
    const a = dx - s * slack, c = dz + slack * 2, k = .677 / hypot(a, dy, c);
    line(this.hand, x, y, z, a, dy, c);
    line(this.loose, x - k * a, y - k * dy, z - k * c, dx - k * a, dy * (1 - k), dz - k * c);
  }
  hold(s: number, chair: Place, pitch: number, bank: number) {
    for (let f = -1; f <= 1; f += 2) {
      const h = .457, r = f < 0 ? -.311 : .259, y = h * cos(pitch) - r * sin(pitch);
      const a = chair.at[0] + .359 * s * cos(bank) - y * sin(bank);
      const b = chair.at[1] + .359 * s * sin(bank) + y * cos(bank);
      const c = chair.at[2] + h * sin(pitch) + r * cos(pitch);
      const u = .604 * s, w = .262 + f * .426;
      line(f < 0 ? this.front : this.back, u, 1.356, w, a - u, b - 1.356, c - w);
    }
  }
}

export function act(): Act {
  const driver = new Figure('roof'), mate = new Figure('reader'), left = new Strings(), right = new Strings();
  const parts = new Map(Object.entries({
    chair: at(), bucket: at(), bear: at(), padlock: at(), aerial: at(), mop: at(), broom: at(),
    reinL: left.hand, reinR: right.hand, loopL: left.loose, loopR: right.loose,
    frontL: left.front, frontR: right.front, backL: left.back, backR: right.back,
  }));
  const chair = parts.get('chair')!;
  let inside = false;
  return {
    update(m) {
      const { car, parked } = m, state = parked ? undefined : car.shed;
      inside = m.inside;
      const side = clamp(state?.[1] ?? 0, -.109, .109), back = clamp(state?.[2] ?? 0, -.134, .241), jump = state?.[3] ?? 0;
      const pull = parked ? 0 : clamp(car.handwheel * .41, -1, 1), brake = parked ? 0 : car.brake;
      const down = (state?.[0] ?? 1) < 1 / 3 ? 1 : parked ? 0 : car.throttle * .42;
      const pitch = back * .64 - .092 * brake, bank = -.88 * side, lift = .28 * jump + .29 * abs(pitch) + .26 * abs(bank);
      move(chair, .055 + side, 1.37 + lift, .267 + back, pitch, bank);
      move(parts.get('bear')!, .332 + .39 * side, 1.647 + jump * 1.56, .874 + back * .23, back * 1.7, -2.95 * side - jump);
      move(parts.get('bucket')!, -.486 + side * .56, 1.367 + jump * 1.12, .313 + .68 * back, back * 1.6 - jump, -1.96 * side);
      move(parts.get('padlock')!, .771, .577, .389, -3.6 * back + .51 * brake, abs(side) * 2.1);
      move(parts.get('aerial')!, -.49, 1.301, .934, back * .8, -side * 1.32);
      move(parts.get('mop')!, .698, 1.256 - down * .218, -.198, .103 * down, .064 * down);
      move(parts.get('broom')!, -.698, 1.256 - brake * .235, -.198, .094 * brake, -.055 * brake);
      const x = chair.at[0] - bank * .486, y = chair.at[1] + .487 + jump * .8, z = chair.at[2] + .031 + pitch * .486;
      driver.seated(x, y, z); driver.lean = .081; driver.twist = pull * .18; driver.nod = .091;
      mate.seated(-.3, .479, .213); mate.nod = .388; mate.lean = .107;
      for (let s = -1; s <= 1; s += 2) {
        const tension = -s * pull;
        // The strings hold his hands down as he leaves the cushion.
        driver.hand(s, x + s * (.263 + .45 * jump), y + .307 + .073 * tension - .94 * jump, z - .543 + .104 * tension + .49 * jump);
        driver.foot(s, x + s * .161, 1.357 + max(0, y - 1.94), z - .576);
        mate.hand(s, -.305 + s * .166, .717, -.156).foot(s, -.302 + s * .105, .287, -.38);
      }
      driver.solve(m).turn(chair.q); mate.solve(m, false);
      left.pull(-1, driver, pull); right.pull(1, driver, -pull);
      left.hold(-1, chair, pitch, bank); right.hold(1, chair, pitch, bank);
    },
    pose(name) {
      if (inside && name === 'crew_roof_chest') return null;
      if (!name.startsWith('crew_')) return parts.get(name);
      const own = driver.pose(name); return own === undefined ? mate.pose(name) : own;
    },
  };
}
