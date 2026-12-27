/** Curves in all three directions. A high crown down the centre and a rounded wing either side. */
import { Press, type V, X, Y, Z, mul, plus, steps } from './press.ts';
import { body, black, chrome, dark, paint, sides } from './touring.ts';
import { Coupe } from './coupe.ts';
import { plan, side } from './sport.ts';

const { abs, cos, sin, max, sqrt, PI, exp } = Math;
const rise = (t: number) => exp(-t * t);
const crown = (u: number) => (1 - u * u) * (.213 - .121 * rise((abs(u) - .583) / .137)) + .109 * u ** 6 * (1 - u ** 16);
class Loaf extends Coupe {
  pod(p: Press, at: V) {
    if (at !== this.c.searchlight) return super.pod(p, at);
    const name = 'lamp_pod', foot: V = [.605, 1.186, -.605], axis: V = [.136, .041, -.99];
    p.tube(name, chrome, foot, plus(at, Z, .061), .015, 8, true);
    p.lathe(name, chrome, at, axis, [[-.111, .012], [-.087, .06], [-.032, .082], [0, .082]], p.count(16, 10, 8));
    this.light(p, at, .073, axis, 'lamp_drive', name);
  }
  // The little oval back window is set into a single rounded pressing.
  glaze(p: Press, f: number, n: number, m: number) {
    if (f < 0) return super.glaze(p, f, n, m);
    const at = (u: number, v: number, r: number) => this.pane(1,
      u * (.725 + .029 * r - .101 * v ** 6), .551 + v * (.231 + .021 * r - .04 * u ** 8));
    const out: V = [0, .69, 1], across = steps(n, -1, 1), up = steps(m, -1, 1);
    p.skin('glass', 'glass', across, up, (u, v) => at(u, v, 0), out);
    for (const s of sides) {
      p.skin(body, black, across, 1, (u, r) => at(u, s, r), out);
      p.skin(body, black, up, 1, (v, r) => at(s, v, r), out);
      const strip = (u: number, v: number, t: number) => this.pane(1,
        u * (t + (1 - t) * (.754 - .101 * v ** 6)),
        (.551 + v * (.252 - .04 * u ** 8)) * (1 - t) + t * (.5 + .5 * v));
      p.skin(body, paint, across, 4, (u, t) => strip(u, s, t), out, plan);
      p.skin(body, paint, up, 4, (v, t) => strip(s, v, t), out, plan);
    }
  }
  sides(p: Press, s: number) {
    super.sides(p, s);
    // A pressed eyebrow, skirting the top of the tyre. The rolled lip shows through the paint.
    const r = this.rim + .009, n = p.count(20, 13, 8), a = steps(n, 0, PI);
    const edge = (u: number, v: number) => {
      const z = this.axle - r * cos(u);
      return [s * (.793 - .027 * cos(u) ** 2 - .008 * v), this.spec.radius + r * sin(u) * (.741 + .421 * v), z] as const;
    };
    p.skin(body, paint, a, 2, (u, v) => [...edge(u, v)], mul(X, s), side(s));
    for (let j = 1; j < a.length; j++) p.tube(body, chrome, [...edge(a[j - 1], 0)], [...edge(a[j], 0)], .012, 6);
    const crease = (z: number) => plus(this.flank(s, z, this.c.waist(z) - .11), X, s * .012);
    const line = steps(n, -1.691, 1.903);
    for (let j = 1; j < line.length; j++) p.tube(body, chrome, crease(line[j - 1]), crease(line[j]), .009, 6);
    p.box(body, black, [s * .671, .207, .037], [.138, .058, 1.729], .024);
    p.box(body, chrome, [s * .736, .207, .037], [.014, .038, 1.718], .006);
  }
}

await new Loaf({
  id: 'snowbun', nose: -2.131, tail: 2.314, inset: .241, screen: -.778, brow: -.427, peak: .86, heel: 1.655,
  waist: z => .961 - .024 * z + .027 * rise((z + 1.29) / .451)
    - .407 * max(0, -z - 1.226) ** 2 - .414 * max(0, z - 1.34) ** 2,
  roof: z => 1.421 - .137 * (z - .178) ** 2, crown: .525, camber: .141, bow: .212, pillar: [.494, .164],
  width: z => .691 + .05 * rise((abs(z) - 1.37) / .531) - .162 * max(0, abs(z) - 1.631),
  flare: (z, h) => (1 - exp(-h * 8)) * .047 * rise((abs(z) - 1.311) / .494),
  jamb: .429, narrow: true, base: .217, gap: .065, spokes: 9, vane: .034, dish: .012, rise: .213, seams: [.412, .357],
  bonnet: (u, t) => (1 - t) * (.213 * (1 - u ** 4) * (1 - t) ** 4 + crown(u) * (1 - (1 - t) ** 4)) + .058 * t * (1 - u * u),
  deck: (u, t) => .041 * (1 - u ** 4) + (1 - t) * .153 * (1 - u * u),
  wheels: { works: [.445, .058, .033, .359, 0], road: [.202, .209, .229, .399, 1] },
  head: [.531, .708, -2.082], brake: [.477, .52, 2.256], pods: [[.286, .493, -2.218]],
  searchlight: [.722, 1.236, -.705], hub: .104,
  plate: 'C  63  BUN', legend: '1.8 L    •    SPORT',
  finish(p, car) {
    const n = p.count(26, 14, 8);
    const lip = (a: number, v: number) => car.face(-1, .595 * cos(a), .412 + .298 * sin(a) * v, .027);
    p.skin(body, black, steps(n, 0, PI), 4, lip, mul(Z, -1));
    for (let j = 0; j < n; j++) p.tube(body, chrome, lip(j * PI / n, 1), lip((j + 1) * PI / n, 1), .016, 7);
    for (let j = -7; j <= 7; j++) {
      const u = j * .073;
      p.tube(body, chrome, car.face(-1, u, .409, .035), car.face(-1, u, .412 + .298 * sqrt(1 - (u / .595) ** 2), .035), .007, 5);
    }
    car.badge(p, .819, .034, .083);
    for (const s of sides) {
      const at = car.face(-1, s * .803, .708, .049), axis: V = [s * .529, 0, -.849];
      p.lathe(body, paint, at, axis, [[-.112, .165], [-.017, .143], [.013, .118], [.007, .105]], n, plan);
      car.light(p, at, .106, axis);
      car.light(p, car.face(-1, s * .79, .503, .021), .039, [s * .358, 0, -.934], 'lamp_indicator');
      const oval = (t: number) => sqrt(max(.004, 1 - (t * 2 - 1) ** 2));
      car.lens(p, 1, s, .708, .907, () => .517, t => .136 * oval(t), chrome, .021);
      car.lens(p, 1, s, .722, .893, () => .567, t => .071 * oval(t), 'lamp_brake', .043);
      car.lens(p, 1, s, .727, .884, () => .462, t => .037 * oval(t), 'lamp_tail', .042);
      car.lens(p, 1, s, .762, .862, () => .406, t => .017 * oval(t), 'lamp_indicator', .036);
      const nose = (v: number) => plus(car.lid(.579 * s, v), Y, .007);
      for (let i = 1; i <= n; i++) p.tube('bonnet', chrome, nose((i - 1) / n), nose(i / n), .007, 5);
    }
    for (const f of sides) {
      const part = f === 1 ? 'bumper_R' : 'bumper_F', run = steps(n, -1, 1);
      const bumper = (u: number, v: number) => car.face(f, u, .252 + .041 * v, .062 + .022 * (1 - v ** 2));
      p.skin(part, chrome, run, [-1, -.661, .669, 1], bumper, mul(Z, f));
      for (const s of sides) {
        p.skin(part, dark, run, 1, (u, v) => plus(bumper(u, s), Z, -.083 * f * v), mul(Y, s));
        p.box(part, chrome, car.face(f, .652 * s, .284, .087), [.047, .174, .07], .021);
      }
    }
  },
}).build();
