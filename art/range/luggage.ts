/** Hollbach Luggage Tag. A low five-door with a long nose and two pencil slots in each corner. */
import { X, Z, mul, plus, steps } from './press.ts';
import { make, sides, body, lamps, black, chrome, dark } from './touring.ts';
import { bowl, enamel, podRail, rack } from './coach.ts';

const { sin, PI, max } = Math;
await make({
  id: 'luggage', nose: -2.286, screen: -.767, brow: -.136, peak: 1.626, tail: 2.187,
  waist: z => .837 + .032 * z - .147 * max(0, -z - 1.276) ** 2 - .029 * max(0, z - 1.243) ** 2,
  roof: z => 1.313 - .048 * (z - .635) ** 2, crown: .61, pillar: [.254, .125],
  jamb: .193, back: 1.038, base: .152, gap: .041, spokes: 5, vane: .058, dish: .037, rise: .047, inset: .208, seams: [.471, .515],
  head: [.528, .6, -2.237], brake: [.591, .768, 2.108], pods: [[.158, .614, -2.419], [.362, .611, -2.402]],
  plate: 'M95  HLB', legend: '2.2 L    •    FIVE',
  finish(p, car) {
    const out = mul(Z, -1), chin = 'bumper_F';
    rack(p, car, .01, 1.514, .5, .052, .014);
    podRail(p, car);
    const grille = (u: number, v: number, d: number) => car.nose((u - .5) * (.699 + .128 * v), .493 + v * .18, d);
    p.skin(body, chrome, 12, 4, (u, v) => grille(u, v, .012), out);
    p.skin(body, black, 12, 4, (u, v) => grille(.021 + .958 * u, .048 + .895 * v, .018), out);
    for (const t of steps(p.count(13, 8, 5), .063, .92))
      p.skin(body, dark, [t, t + .024], [.076, .927], (u, v) => grille(u, v, .025), out);
    enamel(p, car, .586, .091, .047);
    p.skin(chin, black, steps(9, -.47, .47), 3, (u, v) => car.nose(u * (1 - .079 * v), .193 + .123 * v, .034), out);
    p.skin(chin, dark, steps(14, -.96, .96), [.15, .171], (u, y) => car.nose(u, y + .035 * u ** 6, .031), out);
    for (const s of sides) {
      const mid = (u: number) => .607 + .034 * u - .043 * u ** 3, half = (u: number) => .082 - .029 * u ** 3;
      car.lens(p, -1, s, .411, .998, mid, u => half(u) + .01, black, .008);
      car.lens(p, -1, s, .428, .988, mid, half, chrome, .017);
      car.lens(p, -1, s, .441, .883, mid, u => half(u) - .009, 'lamp_head', .024);
      car.lens(p, -1, s, .895, .981, () => .603, () => .05, 'lamp_indicator', .03, 4);
      bowl(p, car.nose(s * .702, .61, .055), [s * .32, 0, -1], .061);
      for (const y of [.245, .34]) {
        const row = (u: number, v: number, depth: number) => car.nose(s * (.506 + .42 * u), y + .026 * u + .053 * v, depth);
        p.skin(chin, black, 7, 2, (u, v) => row(u, v, .044), out);
        p.skin(chin, 'lamp_reflector', 6, 1, (u, v) => row(.18 + .74 * u, .7 + .23 * v, .051), out);
      }
      // A broad red brow over a pair of smaller lamps.
      car.lens(p, 1, s, .538, .997, () => .714, () => .13, black, .011);
      car.lens(p, 1, s, .565, .991, u => .772 - .022 * u, u => .061 + .009 * sin(PI * u), 'lamp_brake', .023);
      for (const [i, m] of ['lamp_reverse', 'lamp_tail', 'lamp_indicator'].entries()) {
        const x = .561 + i * .143;
        car.lens(p, 1, s, x, x + .136, () => .646, () => .043, m, .025, 5);
      }
      if (!p.lod) for (const y of [.736, .76, .784, .808])
        p.skin(lamps, 'lamp_glass', 8, 1, (u, v) => car.tail(s * (.581 + .394 * u), y + v * .004 - .023 * u, .035), Z);
      // The blade on the side turns up just ahead of each back wheel.
      p.skin(body, dark, steps(12, -.901, .898), [.201, .235], (z, h) =>
        plus(car.flank(s, z, h + .071 * (z / .902) ** 10), X, s * .072), mul(X, s));
    }
    p.box('bootlid', black, [0, .836, 2.181], [.747, .046, .022], .008);
    p.box('bootlid', chrome, [0, .841, 2.194], [.672, .016, .013], .005);
    const pipe = plus(car.spec.pipes[0] as [number, number, number], X, .095);
    p.lathe('underbody', chrome, pipe, out, [[0, .037], [.01, .043], [.054, .041], [.1, .034]], p.count(18, 10, 7));
    p.tube('underbody', black, pipe, plus(pipe, Z, -.025), .032, 10, true);
  },
});
