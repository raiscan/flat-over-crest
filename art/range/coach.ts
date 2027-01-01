/** Brightwork for a grille or a tailgate. The sign is cut from the same drawing as the enamel in the hall. */
import { type Press, type V, X, Z, mul, plus, steps } from './press.ts';
import { type Shell, sides, body, lamps, black, dark, chrome } from './touring.ts';

export function enamel(p: Press, car: Shell, height: number, width = .098, depth = .037) {
  const at = car.nose(0, height, depth);
  p.box(body, chrome, at, [width + .012, width + .012, .018], .006);
  p.skin(body, 'plate', 1, 1, (u, v) => plus(at, [(.5 - u) * width, (.5 - v) * width, -.01]), mul(Z, -1),
    (_, u, v) => [(544 + 192 * u) / 1024, (544 + 192 * v) / 1024]);
}

/** A lens, its reflector, the dark lip behind the glass and a bulb. */
export function bowl(p: Press, at: V, axis: V, r: number, material = 'lamp_head', name = lamps) {
  const n = p.count(22, 13, 8), ring = (z: number, w: number) => [z, r * w];
  p.lathe(name, black, at, axis, [ring(-.069, 1.04), ring(.002, 1.07), ring(.004, .89)], n);
  p.lathe(name, chrome, at, axis, [ring(.003, 1), ring(.007, .945), ring(.005, .842)], n);
  p.lathe(name, material, at, axis, [ring(.005, .87), ring(-.019, .002)], n);
  if (p.lod < 2) p.lathe(name, 'lamp_glass', at, axis, [ring(.005, .875), ring(.012, .417), ring(.013, .001)], n);
  if (!p.lod) p.tube(name, 'lamp_reflector', plus(at, axis, -.026), plus(at, axis, .004), r * .173, 8, true);
}

export function rack(p: Press, car: Shell, front: number, end: number, x: number, height: number, r = .018) {
  const roof = car.d.roof, foot = (z: number) => roof(z) + .04;
  for (const s of sides) {
    for (const z of [front, (front + end) * .5, end]) p.box(body, black, [s * x, foot(z), z], [.066, height, .148], p.lod ? 0 : .02);
    const line = (z: number) => foot(z) + height * (.5 - .17 * ((2 * z - front - end) / (end - front)) ** 12);
    p.skin(body, dark, steps(p.count(8, 6, 5), 0, 2 * Math.PI), steps(p.count(16, 10, 6), front - .052, end + .052),
      (a, z) => [s * x + r * Math.cos(a), line(z) + r * Math.sin(a), z], a => [Math.cos(a), Math.sin(a), 0]);
  }
}

/** A separate apron at the foot of the bumper, carried round to the arches at each end. */
export function band(p: Press, car: Shell, y: number, h: number, colour: string, proud = .035) {
  for (const f of sides) {
    const name = f < 0 ? 'bumper_F' : 'bumper_R', edge = f < 0 ? car.front : car.rear;
    const line = [0, .12, .82, 1], bulge = (v: number) => .009 * Math.sin(Math.PI * v);
    p.skin(name, colour, steps(p.count(20, 12, 8), -1, 1), line, (u, v) => car.face(f, u, y + h * v, proud + bulge(v)), mul(Z, f));
    for (const s of sides) {
      const z = steps(6, edge, f * (car.axle + car.rim + .033));
      p.skin(name, colour, z, line, (t, v) => plus(car.flank(s, t, y + h * v), X, s * (.009 + bulge(v))), mul(X, s));
      p.skin(name, colour, 1, line, (u, v) => plus(car.flank(s, edge, y + h * v), [s * (.009 + bulge(v)) * u, 0, f * (proud + bulge(v)) * (1 - u)]), [s, 0, f]);
    }
  }
}

export function podRail(p: Press, car: Shell) {
  const [x, y, z] = car.d.pods[0], k = car.d.podScale ?? 1;
  p.box('lamp_pod', black, [0, y - .092 * k, z + .072 * k], [2 * (car.d.pods.at(-1)![0] + .068), .032, .092], p.lod ? 0 : .012);
  for (const s of sides) p.tube('lamp_pod', dark, [s * x, y - .095 * k, z + .076 * k], [s * x, y - .134, z + .21], .017, 6);
}
