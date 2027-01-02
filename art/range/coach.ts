/** Brightwork for a grille or a tailgate. The sign is cut from the same drawing as the enamel in the hall. */
import { type Press, type Surface, type V, X, Y, Z, mul, plus, steps } from './press.ts';
import { type Shell, sides, body, lamps, black, dark, chrome, reflector } from './touring.ts';

export function enamel(p: Press, car: Shell, height: number, width = .098, depth = .037) {
  const at = car.nose(0, height, depth);
  p.box(body, chrome, at, [width + .012, width + .012, .018], .006);
  p.skin(body, 'plate', 1, 1, (u, v) => plus(at, [(.5 - u) * width, (.5 - v) * width, -.01]), mul(Z, -1),
    (_, u, v) => [(544 + 192 * u) / 1024, (544 + 192 * v) / 1024]);
}

/** Follow the bonnet crown from one end to the other, tapering into the panel at both ends. */
export function bonnetStrip(p: Press, car: Shell, s: number, material: string, from: [number, number], to: [number, number]) {
  p.skin('bonnet', material, [-1, -.62, 0, .62, 1], 12, (u, t) => {
    const x = from[0] + (to[0] - from[0]) * t, z = from[1] + (to[1] - from[1]) * t;
    return plus(car.lid(s * (x + .008 * u), z), Y, .002 + .008 * (1 - u * u) * Math.min(1, t * 12, (1 - t) * 12));
  }, Y);
}

/** A lens, its reflector, the dark lip behind the glass and a bulb. */
export function bowl(p: Press, at: V, axis: V, r: number, material = 'lamp_head', name = lamps) {
  const n = p.count(22, 13, 8), ring = (z: number, w: number) => [z, r * w];
  p.lathe(name, black, at, axis, [ring(-.069, 1.04), ring(.002, 1.07), ring(.004, .89)], n);
  p.lathe(name, chrome, at, axis, [ring(.003, 1), ring(.007, .945), ring(.005, .842)], n);
  reflector(p, name, plus(at, axis, .005), axis, .865 * r, material);
}

/** Expanded steel behind a rolled lip. The drawing gives the back of the opening from -1 to 1 across. */
export function intake(p: Press, name: string, at: Surface, rows: number, lip = dark, inset = .017) {
  const out = mul(Z, -1), across = steps(p.count(14, 9, 5), -1, 1);
  const edge = (u: number, v: number, t: number) => plus(at(u, v), out, inset * t);
  p.skin(name, 'mesh', across, 3, at, out, ([x, y]) => [x * 6, -y * 8], .81);
  if (p.lod === 2) return;
  for (const s of sides) {
    const end = s < 0 ? 0 : 1;
    p.skin(name, lip, across, [0, .82, 1], (u, t) => edge(u, end - .036 * s * t ** 3, t), [0, -s, -.35]);
    p.skin(name, black, [0, .82, 1], 3, (t, v) => edge(s * (1 - .024 * t ** 3), v, t), [-s, 0, -.35]);
  }
  for (let i = 1; i <= rows; i++) {
    const v = i / (rows + 1), h = .21 / (rows + 1);
    p.skin(name, dark, across, [-1, -.41, .64, 1], (u, t) => edge(.986 * u, v + h * t, .8 - .42 * t * t), out);
  }
}

/** A rectangular sealed beam. Four folds in the reflector face a capsule under a fluted cover. */
export function sealed(p: Press, car: Shell, s: number, left: number, right: number, line: (u: number) => number,
                       half: number, depth: number, light = 'lamp_head', name = lamps) {
  const out = mul(Z, -1);
  const at = (u: number, v: number, z: number) => {
    const t = .5 + .5 * u;
    return car.nose(s * (left + (right - left) * t), line(t) + half * v, depth + z);
  };
  const span = steps(p.count(8, 5, 3), -1, 1);
  if (p.lod === 2) {
    // Keep a sample on the optical axis of each driving lamp, even on the far shape.
    const rows = light === 'lamp_drive' ? [-1, 0, 1] : [-1, 1];
    p.skin(name, light, light === 'lamp_drive' ? rows : span, rows, (u, v) => at(u, v, .011), out);
    return;
  }
  p.skin(name, black, span, [-1, 1], (u, v) => at(u, v, -.004), out);
  for (const q of sides) {
    const turn = [.42, .72, .919];
    p.skin(name, 'lamp_reflector', span, turn, (u, t) => at(u * t, q * t, .023 * t * t), out);
    p.skin(name, 'lamp_reflector', [-1, 0, 1], turn, (v, t) => at(q * t, v * t, .023 * t * t), out);
  }
  p.skin(name, light, span, [-.43, .43], (u, v) => at(.43 * u, v, .005), out);
  p.skin(name, 'lamp_glass', span, [-1, 0, 1], (u, v) => at(u, v, .03 - .005 * v * v), out);
  if (!p.lod) {
    p.skin(name, dark, span, [-.11, -.025], (u, v) => at(u * .647, v, .016), out);
    for (const x of steps(6, -.81, .81))      // flutes: they rise out of the cover and follow it
      p.skin(name, 'lamp_glass', [x - .024, x, x + .024], [-.9, 0, .9], (u, v) => at(u, v, (u === x ? .0335 : .0295) - .005 * v * v), out);
  }
}

/** Light pipes are continuous when lit, with the joints in their silver backing visible by day. */
export function guide(p: Press, car: Shell, f: number, s: number, left: number, right: number,
                      line: (u: number) => number, half: (u: number) => number, depth: number, cells: number) {
  const at = (u: number, v: number, z: number) => car.face(f, s * (left + (right - left) * u), line(u) + v * half(u), depth + z);
  const out = mul(Z, f), n = p.count(20, 12, 6);
  p.skin(lamps, f < 0 ? 'lamp_head' : 'lamp_brake', n, [-1, -.72, .79, 1], (u, v) => at(u, v, .008 * (1 - v * v)), out);
  if (p.lod === 2) return;
  p.skin(lamps, 'lamp_reflector', n, [.87, 1.1], (u, v) => at(u, v, .006), out);
  if (!p.lod) for (let i = 1; i < cells; i++) {
    const x = i / cells;
    p.skin(lamps, dark, [x - .007, x + .007], [-.96, .74], (u, v) => at(u - .011 * v, v, .01), out);
  }
  p.skin(lamps, 'lamp_glass', n, [-1.14, 0, 1.14], (u, v) => at(u, v, .018 - .006 * v * v), out);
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
