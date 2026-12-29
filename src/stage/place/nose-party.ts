import { Hit } from '../../contracts.ts';
import { dcos, dsin } from '../dmath.ts';
import type { Kit } from '../props.ts';
import type { Mason } from './masonry.ts';

/** A few vans stayed the night. Pop tops, awnings on two legs and a flag pole. */
function camp(k: Kit, m: Mason, s: number, d: number, tone: number) {
  const e = Math.sign(d), yaw = k.at(s, d).psi, v = k.add('parked', s, d, yaw, { n: 2 }, 4);
  const at = (a: number, b: number) => [v.x - a * e * dcos(yaw) - b * dsin(yaw), -v.z - a * e * dsin(yaw) + b * dcos(yaw)] as const;
  const y = v.y + 1.9;
  k.out.circle(v.x, v.z, 1.76, y + .4, Hit.Building);
  m.put(...at(0, -.33), yaw, 1.64, .73, 3.22, { stuff: 'paint', tone: .97, shape: 'wedge', up: y, level: true, solid: false });
  m.put(...at(1.92, -.3), yaw, 2.14, .105, 3.42, { stuff: 'cloth', tone, up: y, level: true, solid: false });
  for (const b of [-1.92, 1.29]) m.put(...at(2.95, b), yaw, .065, 2.67, .065, { stuff: 'steel', tone: .85, up: y - 2.65, level: true, solid: false });
  k.add('flags', s + 3.8, d, yaw, { n: 1 });
}

/** Stand well back, high on the inside of the bends. Short lengths so that the people at both ends still look towards the road. */
export function ladder(k: Kit, m: Mason) {
  for (const [s, d, tone] of [[4082, -16, .1], [4270, 16, .46], [4279, 16, .73], [4480, -16, .13], [4675, -16, .57], [4850, -16, .3], [4859, -16, .73], [4864, 16, .17]] as const) camp(k, m, s, d, tone);
  const stand = (s: number, e: number, length: number, n: number, back = 5.4) => {
    const from = s - length, to = s + length, d = (u: number) => e * (k.half(u, e) + back), yaw = k.at(s, 0).psi;
    const path = k.run(from, to, d), tape = k.run(from - 2, to + 2, u => d(u) - e * 1.7, 3);
    k.add('crowd', s, d(s), yaw + e * Math.PI / 2, { path, n });
    k.add('tape', s, d(s) - e * 1.7, yaw, { path: tape });
    k.clearRun(path, 2.1); k.clearRun(tape, 1); k.take(from - 2, to + 2, e);
  };
  stand(4039, 1, 16, 42); stand(4065, 1, 10, 17); stand(4103, -1, 17, 53);
  stand(4245, -1, 18, 47); stand(4279, 1, 12, 47);
  stand(4432, 1, 17, 44); stand(4479, -1, 12, 46); stand(4508, -1, 15, 38);
  stand(4631, -1, 13, 32); stand(4654, -1, 10, 14); stand(4683, 1, 13, 45);
  stand(4793, 1, 22, 48); stand(4830, -1, 16, 62); stand(4866, -1, 19, 55);
  stand(6686, -1, 12, 29); stand(6698, 1, 15, 35);
  // Seen from below, the bands of dark stone and the pennants pick out each flight of the ladder.
  for (const [a, end, side] of [[3942, 4064, -1], [4100, 4256, 1], [4294, 4452, -1], [4484, 4642, 1], [4682, 4820, -1]] as const) {
    for (let s = a; s < end; s += 4) {
      const d = side * (k.half(s, side) + 1.08), p = k.at(s, d), y = k.at(s, 0).y;
      m.put(p.x, -p.z, p.psi, .71, 5.47, 4.45, { stuff: 'shale', tone: .45, level: true, up: y - 5.48, solid: false });
    }
  }
  for (const [colour, s] of [4062, 4252, 4434, 4643, 4800].entries()) {
    const e = colour % 2 ? -1 : 1, d = e * (k.half(s, e) + 7.56), p = k.at(s, d);
    const tone = [.12, .41, .66, .87, .18][colour]!;
    for (const sign of [-1, 1]) {
      const q = k.at(s + sign * 6, d + 2 * e);
      m.put(q.x, -q.z, 0, .15, 9.5, .15, { stuff: 'steel', up: -.77, solid: false });
      m.put(q.x + 1.84, -q.z, .3 * sign, 3.65, 2.31, .062, { stuff: 'cloth', tone, up: 6.27, solid: false });
    }
    k.add('flags', s + 1, d, p.psi, { n: 2 });
    k.add('flare', s, d, p.psi, { n: colour });
  }
}
