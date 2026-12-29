import type { Vec3 } from '../../contracts.ts';
import { Clay } from '../loosemesh.ts';
import { box } from './shapes.ts';

const ivory = [253, 247, 227], edge = [229, 216, 190], ink = [31, 28, 33];
const colours = [ink, [210, 38, 27], ink, [24, 89, 150], [203, 29, 23], ink];
const faces = [[5, 3], [1, 4], [4, 2], [6, 1], [3, 2], [2, 6]];

export function domino(n: number) {
  const m = new Clay();
  function corners(z: number, w: number) {
    const l = .65 - w, t = 2.5 - w, b = .093;
    const p = (x: number, y: number): Vec3 => [x, y, z];
    return [p(b - l, w), p(l - b, w), p(l, w + b), p(l, t - b), p(l - b, t), p(b - l, t), p(-l, t - b), p(-l, w + b)];
  }
  const front = corners(.17, .034), back = corners(-.17, .034), a = corners(-.136, 0), b = corners(.136, 0);
  function join(l: Vec3[], r: Vec3[], colour: number[]) {
    for (let i = 0; i < l.length; i++) {
      const j = (i + 1) % l.length;
      m.face([l[i], l[j], r[j], r[i]], 0, colour);
    }
  }
  join(back, a, ivory); join(a, b, edge); join(b, front, ivory);
  m.face(front, 0, ivory); m.face(back.reverse(), 0, ivory);
  for (const side of [-1, 1]) {
    const p = (x: number, y: number): Vec3 => [side * x, y, side * .174];
    m.face([p(-.52, 1.223), p(.52, 1.223), p(.52, 1.277), p(-.52, 1.277)], 0, ink);
    const spot = (x: number, y: number) => {
      const ring: Vec3[] = [];
      for (let j = 0; j < 10; j++) ring.push(p(x + .111 * Math.cos(j * .2 * Math.PI), y + .111 * Math.sin(j * .2 * Math.PI)));
      m.face(ring, 0, colours[n]);
    };
    for (let i = 0; i < 2; i++) {
      const count = faces[n][i], h = i ? 1.84 : .66;
      if (count % 2) spot(0, h);
      if (count > 1) { spot(-.32, h - .313); spot(.32, h + .313); }
      if (count > 3) { spot(.32, h - .313); spot(-.32, h + .313); }
      if (count > 5) { spot(-.32, h); spot(.32, h); }
    }
  }
  return m.part();
}

/** A ribbed plastic box. Put the door on the long side of the row where a driver can see it. */
export function loo() {
  const m = new Clay(), blue = [29, 117, 181], dark = [20, 71, 120], light = [55, 144, 202];
  box(m, 0, 1.14, 0, 1.15, 2.16, 1.15, blue);
  box(m, 0, .08, 0, 1.19, .16, 1.19, ink);
  box(m, 0, 2.268, 0, 1.25, .15, 1.25, ivory);
  box(m, 0, 2.36, 0, 1, .058, 1, ivory);
  for (const sign of [-1,1]) {
    box(m, sign * .58, 1.15, 0, .046, 1.9, .96, dark);
    box(m, sign * .61, 1.19, 0, .03, 1.74, .805, blue);
    box(m, sign * .63, 1.13, sign * .35, .073, .26, .084, ink);
    box(m, sign * .631, 1.31, sign * .35, .036, .095, .095, [78, 207, 98]);
    for (let i = 0; i < 3; i++) box(m, sign * .63, 1.812 + i * .072, 0, .024, .036, .57, ink);
    for (let i = -2; i <= 2; i++) box(m, i * .214, 1.095, sign * .58, .066, 1.7, .03, light);
  }
  return m.part();
}
