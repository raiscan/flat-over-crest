/** A four-door cab, two air boxes and a short bed. The ribs in the tailgate go with the lid. */
import { type V, X, Y, Z, mul, plus, steps } from './press.ts';
import { body, black, dark, chrome, sides, paint } from './touring.ts';
import { Coupe } from './coupe.ts';
import { plan, clamp } from './sport.ts';

const { abs, exp, max, sin, PI } = Math;
const ridge = (u: number) => exp(-23 * u * u);
await new Coupe({
  id: 'soprabito', nose: -2.384, tail: 2.516, inset: .109, screen: -.923, brow: -.614, peak: 1.133, heel: 1.261,
  waist: z => 1.198 + .02 * z - .076 * max(0, -z - 1.38) ** 2,
  roof: z => 1.771 - .021 * (z - .31) ** 2, crown: .713, camber: .079, bow: .029, pillar: [.143, .131],
  width: z => .903 - .021 * max(0, abs(z) - 1.61),
  flare: (z, h) => clamp(h * 8.4) * .087 * clamp((abs(z) - .811) / .228),
  jamb: .193, back: .934, base: .322, gap: .084, spokes: 8, vane: .062, dish: .038, rise: .081, seams: [.647, .669],
  bonnet: (u, t) => (1 - u ** 4) * (.081 - .031 * t + ridge(u) * (.064 * sin(PI * t) + .021 * t)),
  deck: u => .041 * (1 - u ** 4),
  wheels: { works: [.301, .323, .342, .395, 0], road: [.289, .3, .315, .379, 1] },
  head: [.723, 1.016, -2.442], brake: [.789, .891, 2.484], pods: [], hub: .069,
  plate: 'V 12  DRY', legend: '5.2     •     4 × 4',
  finish(p, car) {
    car.grille(p, -1, body, -.581, .581, .71, .39, 10, .024);
    car.badge(p, 1.037, .058, .132);
    car.grille(p, -1, 'bumper_F', -.532, .532, .331, .137, 3, .046);
    const u = steps(p.count(18, 12, 6), -.634, .634);
    for (let i = 0; i < 4; i++) {
      const z = .985 + i * .051;
      p.skin('bootlid', dark, u, 1, (x, t) => car.face(1, x, z + .024 * t, .012 + .026 * t), Z);
      p.skin('bootlid', black, u, 1, (x, t) => car.face(1, x, z + .027, .038 * t), Y);
    }
    const hoop = (x: number): V => [x * .824, 1.797, 1.434];
    p.tube(body, dark, hoop(-1), hoop(1), .047, 9, true);
    for (const s of sides) {
      // A flat shelf, two folded cheeks and a slotted mouth on each side of the rib.
      const air = (u: number, t: number) => plus(car.lid(s * (.407 + .311 * u), .294 + .481 * t), Y, .119 - .108 * t);
      p.skin('bonnet', paint, 6, 6, air, Y, plan);
      for (const u of [0, 1]) p.skin('bonnet', dark, 5, 1, (t, v) => plus(air(u, t), Y, -.15 * v), mul(X, s * (2 * u - 1)));
      p.skin('bonnet', black, 6, 1, (u, v) => plus(air(u, 0), Y, -.15 * v), mul(Z, -1));
      for (const y of [-.04, -.078, -.115]) p.tube('bonnet', dark, plus(air(0, 0), Y, y), plus(air(1, 0), Y, y), .011, 5);
      p.box(body, black, [s * .722, .891, -2.348], [.267, .523, .117], .038);
      for (const [y, r, m] of [[1.016, .094, 'lamp_head'], [.835, .071, 'lamp_head'], [.706, .042, 'lamp_indicator']] as const)
        car.light(p, [s * .723, y, -2.442], r, [s * .049, .01, -.999], m);
      p.box('bumper_F', dark, [s * .612, .521, -2.364], [.697, .214, .191], .029);
      p.box('bumper_R', dark, [s * .677, .527, 2.453], [.565, .18, .185], .023);
      car.lens(p, 1, s, .711, .949, () => .918, () => .216, black, .023);
      for (const [m, y] of [['lamp_indicator', 1.057], ['lamp_brake', .945], ['lamp_tail', .848], ['lamp_reverse', .757]] as const)
        car.lens(p, 1, s, .731, .931, () => y, () => .039, m, .041, 6);
      p.box(body, dark, [s * .928, .308, -.007], [.133, .077, 1.917], .026);
      p.tube(body, chrome, [s * .974, .393, -.887], [s * .974, .393, .829], .023, 7);
      const base = car.deck(s * .905, .114);
      p.tube(body, dark, base, hoop(s), .048, 8, true);
      p.tube(body, dark, hoop(s), car.deck(s * .919, .799), .042, 8, true);
      p.tube(body, dark, base, car.deck(s * .916, .926), .036, 7);
      // The broad faces of the mudguards turn in sharply under the doors.
      for (const f of sides) {
        const top = (a: number, v: number): V => {
          const z = f * (1.51 + a * .602), y = 1.011 - .101 * a ** 8;
          return plus(car.flank(s, z, y), [s * (.028 - .114 * v), .041 * v, 0]);
        };
        const stations = steps(p.count(14, 8, 5), -1, 1);
        p.skin(body, dark, stations, 1, top, Y);
        p.skin(body, black, stations, 1, (a, v) => plus(top(a, 0), Y, -.044 * v), mul(X, s));
      }
    }
    const cap = (u: number, v: number) => plus(car.deck(u, v), Y, .016);
    p.skin('bootlid', paint, steps(10, -.664, .664), 4, cap, Y, plan);
    for (const s of sides) p.tube('bootlid', black, cap(s * .647, .083), cap(s * .647, .997), .014, 6);
  },
}).build();
