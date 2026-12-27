/** Sorak Feedbag. Narrow pillars, a high waist at the back and an almost straight rake. */
import { X, Z, mul, plus, steps } from './press.ts';
import { make, sides, body, black, chrome, dark } from './touring.ts';
import { band, enamel, podRail } from './coach.ts';

const { max } = Math;
await make({
  id: 'feedbag', nose: -1.973, screen: -.734, brow: -.231, peak: .956, tail: 1.988,
  waist: z => .794 + .044 * z - .055 * max(0, -z - 1.017) ** 2,
  roof: z => 1.293 - .095 * (z - .253) ** 2, crown: .564, pillar: [.338, .056],
  jamb: .091, back: .917, base: .167, gap: .058, narrow: true, spokes: 7, pressed: true, cap: true, rise: .038, inset: .105, seams: [.472, .558], lip: true,
  head: [.488, .549, -1.941], brake: [.536, .648, 1.946], pods: [[.253, .573, -2.091]], podScale: .86,
  plate: 'B44  SRK', legend: '1.4 L    •    FOUR',
  finish(p, car) {
    const out = mul(Z, -1), chin = 'bumper_F';
    band(p, car, .191, .047, black, .043);
    podRail(p, car);
    p.skin(body, dark, steps(16, -.999, .999), [.482, .662], (x, y) => car.nose(x, y, .012), out);
    for (const x of steps(p.count(18, 12, 8), -.494, .494))
      p.skin(body, black, [x - .015, x + .015], [.492, .645], (u, y) => car.nose(u, y, .028), out);
    enamel(p, car, .568, .085, .042);
    p.node('wing', [0, .917, 1.977]);
    p.box('wing', black, [0, .917, 1.977], [1.278, .046, .088], .014);
    for (const s of sides) {
      car.lens(p, -1, s, .535, .986, () => .562, () => .072, chrome, .022);
      car.lens(p, -1, s, .556, .944, () => .548, () => .048, 'lamp_head', .029);
      car.lens(p, -1, s, .568, .955, () => .624, () => .021, 'lamp_indicator', .035);
      p.skin(chin, 'lamp_reflector', 5, 1, (u, v) => car.nose(s * (.591 + .26 * u), .352 + .06 * v, .039), out);
      const q = (x: number) => car.tail(s * x, .747, .031);
      car.lens(p, 1, s, .608, .992, () => .633, () => .097, black, .012);
      for (const [i, m] of ['lamp_reverse', 'lamp_tail', 'lamp_brake', 'lamp_indicator'].entries()) {
        const x = .625 + .09 * i;
        car.lens(p, 1, s, x, x + .082, () => .633, () => .08, m, .022, 4);
      }
      p.tube(body, chrome, q(.607), q(.949), .006, 5);
      for (const [l, r] of [[-.748, .711], [-1.788, -1.608], [1.61, 1.859]]) {
        p.skin(body, black, steps(9, l, r), [.226, .259], (z, h) => plus(car.flank(s, z, h), X, s * .038), mul(X, s));
      }
      p.skin(body, chrome, steps(16, -.665, 1.719), [.019, .028], (z, t) =>
        plus(car.flank(s, z, car.d.waist(z) - t), X, s * .012), mul(X, s));
    }
    p.box('bootlid', chrome, [0, .792, 1.994], [.572, .013, .008]);
  },
});
