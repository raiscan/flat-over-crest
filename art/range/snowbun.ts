/** Curves in all three directions. A high crown down the centre and a rounded wing either side. */
import { dye, hide, type Dash } from './cabin.ts';
import { Press, type V, X, Y, Z, mul, plus, steps } from './press.ts';
import { body, black, chrome, dark, paint, sides } from './touring.ts';
import { Coupe } from './coupe.ts';
import { plan, side, wire, fittings } from './sport.ts';

const { abs, cos, sin, max, sqrt, PI, exp } = Math;
const rise = (t: number) => exp(-t * t);
const crown = (u: number) => (1 - u * u) * (.213 - .121 * rise((abs(u) - .583) / .137)) + .109 * u ** 6 * (1 - u ** 16);
// The orange ribbon is a sector on the speed spindle. A lip hides the unused end as it pays out.
function ribbon({ d, p }: Dash) {
  const { speed: [x, y, z, r] } = d.clocks, turn = d.clocks.ribbon!, half = turn / 2;
  const pivot: V = [x, y, z], inside = 'interior', a = 22 * PI / 180;
  const up: V = [0, cos(a), -sin(a)], out: V = [0, sin(a), cos(a)];
  const point = (u: number, v: number, h: number) => plus(plus(plus(pivot, X, sin(u) * v), up, cos(u) * v), out, h);
  const n = p.count(24, 8, 4), tick = steps(n, -half, half);
  // Speed can run five per cent beyond the scale. The tail must still cover the first mark.
  const tail = -half - 1.05 * turn;
  p.skin(inside, 'dash', steps(n * 2, tail - .02, -tail + .02), [.0001, r], (u, v) => point(u, v, 0), out, () => [.03125, .969]);
  p.skin(inside, 'dash', steps(n, -half - .055, half + .055), [r, r + .043], (u, v) => point(u, v, 0), out,
    (_, u, v) => [(388 + (u / (turn + .11) + .5) * 376) / 1024, (78 - (v - r) * 1700) / 1024]);
  const name = 'needle_speed', tape = p.node(name);
  tape.parts = []; tape.translation = [0, 0, 0]; tape.rotation = [-sin(a / 2), 0, 0, cos(a / 2)];
  const strip = (u: number, v: number): V => [sin(u) * v, cos(u) * v, .002];
  p.skin(name, 'dash', steps(n, tail, -half), [r - .015, r], strip, Z, () => [.219, .969]);
  tape.translation = pivot;
  // The end stops extend a little beyond the printed scale, just like the round clocks.
  for (const [l, h] of [[tail - .02, -half], [half, -tail + .02]]) {
    p.skin(inside, inside, steps(n, l, h), [r - .019, r + .001], (u, v) => point(u, v, .004), out, hide(0));
  }
  if (p.lod) return;
  p.skin(inside, 'dash', [-.027, .027], [0, 1], (u, v) => plus(point(0, r - .04 + v * .019, .003), X, u), out,
    (_, u, v) => [(576 + u * 2000) / 1024, (125 - v * 38) / 1024]);
  for (const v of [r - .017, r + .044]) p.skin(inside, 'metal_bright', tick, [v, v + .003], (u, w) => point(u, w, .003), out);
}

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
      if (p.lod < 2) {
        p.skin(body, chrome, across, [.27, .51, .72], (u, r) => plus(at(u, s, r), out, .005), out);
        p.skin(body, chrome, up, [.27, .51, .72], (v, r) => plus(at(s, v, r), out, .005), out);
      }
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
    // The chrome strip stops either side of the hinged filler on the left.
    const cap = s < 0 && !p.lod;
    if (cap) this.filler(p);
    const strips = cap ? [steps(n - 3, -1.691, 1.315), steps(3, 1.471, 1.903)] : [steps(n, -1.691, 1.903)];
    for (const line of strips) for (let j = 1; j < line.length; j++)
      p.tube(body, chrome, crease(line[j - 1]), crease(line[j]), .009, 6);
    p.box(body, black, [s * .671, .207, .037], [.138, .058, 1.729], .024);
    p.box(body, chrome, [s * .736, .207, .037], [.014, .038, 1.718], .006);
  }
}

await new Loaf({
  cabin: {
    colours: {
      pad: '#332c2a', fascia: '#a53328', edge: '#f7e6be', roof: '#cdbe9f', seat: '#d1b891', side: '#893626',
      rim: '#eeddb2', glove: '#8a3026', stitch: '#ffedce', suit: '#e2d2ac', belt: '#55514d',
    },
    wheel: { radius: .183, grip: .013, spokes: [-14, 194], metal: true, ring: true, hub: .046 },
    clocks: { revs: [.05, .893, -.395, .042], speed: [.335, .681, -.342, .202], ink: '#322825', ground: '#f7e4bf',
      ribbon: 1.1, needle: '#c12e23', trip: 'drums' },
    mirror: [.05, 1.221, -.367], roof: [.027, 1.306, -.349], width: .194, outlets: .47, head: 1.046,
    post: [[.491, 1.154, -.459], [.596, .78, -.569]],
    board(c) {
      c.shelf([[-.66, .827, -.475], [-.186, .848, -.424], [.084, .848, -.424], [.164, .884, -.457],
        [.265, .934, -.488], [.396, .934, -.488], [.502, .88, -.46], [.664, .838, -.49]], .535, 'fascia', 'fascia');
      c.pad([.335, .792, -.427], [.394, .269, .056], 0, .027, true);
      c.clock('rpm'); ribbon(c);
    },
    details(c) {
      const { p } = c;
      c.trip([-.087, .826, -.407], .124, 'edge');
      for (const x of [-.178, .005]) c.knob([x, .82, -.421], .014, 2);
      for (const x of [-.388, .555]) {
        const w = x < 0 ? .405 : .169;
        c.pad([x, .793, -.412], [w, .013, .028], 'edge', .006);
        for (let i = 0; i < 3; i++) c.pad([x, .775 - i * .011, -.414], [w, .003, .021], 'pad');
      }
      // One bun left under the cover. The gilt knob and the wire rim belong to the bell.
      const plate: V = [-.168, .846, -.523], silver = 'metal_bright';
      const turn = (mat: string, profile: number[][], swatch?: number) =>
        p.lathe('interior', mat, plate, Y, profile, 22, swatch === undefined ? undefined : dye(swatch));
      turn(silver, [[0, .042], [.004, .051], [.009, .053], [.012, .049], [.007, .039], [.007, .0001]]);
      turn('interior', [[.007, .028], [.018, .037], [.029, .038], [.041, .032], [.047, .022], [.05, .001]], 5);
      turn('interior', [[.034, .037], [.045, .031], [.051, .018], [.052, .0001]], 3);
      for (const s of sides) p.lathe('interior', 'interior', plus(plate, [-.022 * s, .048, .022]), [s, 0, -1], [[0, .003], [.031, .008], [.062, .003]], 6, dye(6));
      turn('lamp_glass', [[.009, .046], [.038, .046], [.054, .041], [.063, .032], [.071, .018], [.073, .003]]);
      turn(silver, [[.07, .01], [.075, .005], [.084, .01], [.088, .006], [.089, .0001]]);
    },
  },
  id: 'snowbun', nose: -2.131, tail: 2.314, inset: .241, screen: -.778, brow: -.427, peak: .86, heel: 1.655,
  waist: z => .961 - .024 * z + .027 * rise((z + 1.29) / .451)
    - .407 * max(0, -z - 1.226) ** 2 - .414 * max(0, z - 1.34) ** 2,
  roof: z => 1.421 - .137 * (z - .178) ** 2, crown: .525, camber: .141, bow: .212, pillar: [.494, .164],
  width: z => .691 + .05 * rise((abs(z) - 1.37) / .531) - .162 * max(0, abs(z) - 1.631),
  flare: (z, h) => (1 - exp(-h * 8)) * .047 * rise((abs(z) - 1.311) / .494),
  jamb: .429, narrow: true, base: .217, gap: .065, spokes: 10, pressed: true, wheelLip: chrome,
  brightwork: true, mirrors: 'round', rise: .213, seams: [.412, .357],
  bonnet: (u, t) => (1 - t) * (.213 * (1 - u ** 4) * (1 - t) ** 4 + crown(u) * (1 - (1 - t) ** 4)) + .058 * t * (1 - u * u),
  deck: (u, t) => .041 * (1 - u ** 4) + (1 - t) * .153 * (1 - u * u),
  wheels: { works: [.445, .058, .033, .359, 0], road: [.202, .209, .229, .399, 1] },
  head: [.531, .708, -2.082], brake: [.477, .52, 2.256], pods: [[.286, .493, -2.218]],
  searchlight: [.722, 1.236, -.705], hub: .104,
  plate: 'C  63  BUN', legend: '1.8 L    •    SPORT',
  finish(p, car) {
    const n = p.count(26, 14, 8);
    const lip = (a: number, v: number) => car.face(-1, .595 * cos(a), .412 + max(.004, .298 * sin(a)) * v, .027);
    p.skin(body, fittings, steps(n, 0, PI), 4, lip, mul(Z, -1), wire(.56));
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
      if (p.lod < 2) {
        // A visor spun out from the top of the bezel.
        const brow = (a: number, t: number) => {
          const r = .114 - .005 * t;
          const over = plus(plus(at, Y, r * cos(a)), [.849, 0, s * .529], r * sin(a));
          return plus(over, axis, -.012 + t * (.016 + .043 * cos(a)));
        };
        p.skin(body, chrome, steps(n, -1.54, 1.54), 2, brow, a => [.85 * sin(a), cos(a), s * .529 * sin(a)]);
        p.skin(body, dark, steps(n, -1.54, 1.54), 1, (a, v) => plus(brow(a, v), Y, -.004), mul(Y, -1));
        const hinge = car.tail(s * .43, .516, .043);
        p.box('bootlid', chrome, hinge, [.034, .136, .039], .016);
        p.tube('bootlid', dark, plus(hinge, [-.024, .023, .021]), plus(hinge, [.024, .023, .021]), .009, 8, true);
      }
      car.light(p, car.face(-1, s * .79, .503, .021), .039, [s * .358, 0, -.934], 'lamp_indicator');
      const oval = (t: number) => sqrt(max(.004, 1 - (t * 2 - 1) ** 2));
      car.lens(p, 1, s, .708, .907, () => .517, t => .136 * oval(t), chrome, .021);
      car.lens(p, 1, s, .722, .893, () => .567, t => .071 * oval(t), 'lamp_brake', .043);
      car.lens(p, 1, s, .727, .884, () => .462, t => .037 * oval(t), 'lamp_tail', .042);
      car.lens(p, 1, s, .762, .862, () => .406, t => .017 * oval(t), 'lamp_indicator', .036);
      const nose = (v: number) => plus(car.lid(.579 * s, v), Y, .007);
      for (let i = 1; i <= n; i++) p.tube('bonnet', chrome, nose((i - 1) / n), nose(i / n), .007, 5);
      if (!p.lod) for (let i = 0; i < 5; i++) {
        const point = (u: number, v: number) => plus(car.lid(s * (.278 + .194 * u), .787 + i * .033 + v * .016), Y, .011 + v * .012);
        p.skin('bonnet', paint, 5, 1, point, Y, plan);
        p.skin('bonnet', dark, 5, 1, (u, v) => plus(point(u, 1), Y, -.025 * v), Z);
      }
    }
    for (const f of sides) {
      const part = f === 1 ? 'bumper_R' : 'bumper_F', run = steps(n, -1, 1);
      const bumper = (u: number, v: number) => car.face(f, u, (f < 0 ? .235 : .252) + .041 * v, .062 + .022 * (1 - v ** 2));
      p.skin(part, chrome, run, [-1, -.661, .669, 1], bumper, mul(Z, f));
      for (const s of sides) {
        p.skin(part, dark, run, 1, (u, v) => plus(bumper(u, s), Z, -.083 * f * v), mul(Y, s));
        p.box(part, chrome, car.face(f, .652 * s, .284, .087), [.047, .174, .07], .021);
        if (p.lod < 2) p.box(part, black, car.face(f, .652 * s, .284, .121), [.032, .139, .015], .007);
      }
    }
  },
}).build();
