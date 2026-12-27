/** Norrbo Boxroom. A short cabin between a long bonnet and a full-height boot. */
import { X, Y, Z, mul, plus, steps } from './press.ts';
import { make, sides, body, lamps, black, chrome, dark } from './touring.ts';
import { band, enamel, podRail } from './coach.ts';

const { max } = Math;
await make({
  id: 'boxroom', nose: -2.257, screen: -.807, brow: -.312, peak: 1.125, deck: 1.526, tail: 2.464,
  waist: z => .882 + .012 * z - .055 * max(0, -z - .98) - .01 * max(0, z - 1.58),
  roof: z => 1.356 - .044 * (z - .473) ** 2, crown: .633, pillar: [.283, .17],
  jamb: .224, level: true, back: 1.148, base: .188, gap: .053, spokes: 4, wheelFace: dark, vane: .077, rise: .025, inset: .102, seams: [.542, .524],
  head: [.53, .667, -2.248], brake: [.652, .784, 2.438], pods: [[.262, .686, -2.416]], podScale: 1.22,
  plate: 'E98  NRB', legend: '2.3    •    TURBO',
  finish(p, car) {
    const out = mul(Z, -1), bars = steps(p.count(14, 8, 6), -.434, .434);
    band(p, car, .317, .083, black, .058);
    podRail(p, car);
    p.skin(body, chrome, bars, [.559, .775], (x, y) => car.nose(x, y, .014), out);
    p.skin(body, black, bars, [.571, .763], (x, y) => car.nose(.966 * x, y, .019), out);
    for (const h of [.586, .626, .666, .706, .746])
      p.skin(body, dark, bars, [0, .013], (x, t) => car.nose(x * .958, h + t, .033), out);
    enamel(p, car, .668, .105, .05);
    for (const s of sides) {
      const low = () => .665, half = () => .112;
      car.lens(p, -1, s, .446, 1, low, half, black, .014);
      car.lens(p, -1, s, .459, .966, low, () => .105, chrome, .019);
      for (const [a, b] of [[.477, .68], [.689, .852]]) {
        car.lens(p, -1, s, a, b, low, () => .088, 'lamp_head', .023, 6);
        if (!p.lod) for (const u of steps(5, a, b)) p.tube(lamps, 'lamp_glass', car.nose(s * u, .588, .034), car.nose(s * u, .743, .034), .004, 5);
      }
      car.lens(p, -1, s, .868, .99, low, () => .101, 'lamp_indicator', .027, 5);
      p.skin('bumper_F', black, 7, 1, (u, v) => car.nose(s * (.489 + .391 * u), .212 + .09 * v, .038), out);
      p.skin('bumper_F', 'lamp_reflector', 4, 1, (u, v) => car.nose(s * (.593 + .246 * u), .224 + .065 * v, .041), out);
      car.lens(p, 1, s, .616, .999, () => .732, () => .181, black, .01);
      for (const [j, material] of ['lamp_tail', 'lamp_reverse', 'lamp_brake', 'lamp_indicator'].entries()) {
        const y = .604 + .085 * j;
        car.lens(p, 1, s, .641, .989, () => y, () => .037, material, .022, 8);
        if (!p.lod) p.skin(lamps, 'lamp_glass', 8, 1, (u, v) => car.tail(s * (.642 + .347 * u), y + .007 * v, .034), Z);
      }
      const trim = (z: number, h: number) => plus(car.flank(s, z, h), X, s * .021);
      p.skin(body, black, steps(12, -.961, .961), [.264, .314], trim, mul(X, s));
      p.skin(body, chrome, steps(12, -.96, .96), [.291, .303], (z, h) => plus(trim(z, h), X, s * .006), mul(X, s));
      const seam = steps(14, -1.96, 2.29);
      p.skin(body, chrome, seam, [0, .011], (z, h) => trim(z, car.d.waist(z) - .08 + h), mul(X, s));
    }
    // Two raised edges at either side of the long bonnet.
    for (const s of sides) p.skin('bonnet', dark, [.573, .582], steps(11, .05, .96), (x, t) => plus(car.lid(s * x, t), Y, .003), Y);
    p.box('bootlid', chrome, [0, .844, 2.47], [.78, .014, .012]);
  },
});
