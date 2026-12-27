/** Tuppence Shortcrust. Plump shoulders, inset square lenses and a stripe across the quarter glass. */
import { X, Y, Z, mul, plus, steps, type V } from './press.ts';
import { make, sides, body, lamps, black, chrome, dark } from './touring.ts';
import { bowl, enamel, podRail, rack } from './coach.ts';

const { max, sin, cos, PI } = Math;
await make({
  id: 'shortcrust', nose: -2.083, screen: -.871, brow: -.389, peak: 1.673, tail: 1.981,
  waist: z => .98 + .028 * z - .223 * max(0, -z - 1.169) ** 2 + .038 * max(0, z - .978) ** 2,
  roof: z => 1.48 - .045 * (z - .616) ** 2, crown: .652, pillar: [.193, .151],
  jamb: .175, level: true, back: .949, base: .201, gap: .054, spokes: 9, wheelFace: dark, rise: .062, inset: .187, seams: [.54, .607], cladding: true,
  head: [.581, .771, -2.045], brake: [.639, .845, 1.904], pods: [[.163, .673, -2.232], [.369, .673, -2.214]],
  podShell: chrome, plate: 'KM13  TPN', legend: '1.6    •    TURBO',
  finish(p, car) {
    const out = mul(Z, -1), chin = 'bumper_F';
    rack(p, car, -.154, 1.458, .541, .062, .016);
    podRail(p, car);
    p.skin(body, chrome, steps(14, -.513, .513), 3, (x, v) => car.nose(x, .714 + .098 * v - .087 * x * x, .018), out);
    p.skin(body, black, steps(14, -.498, .498), 2, (x, v) => car.nose(x, .727 + .073 * v - .087 * x * x, .025), out);
    enamel(p, car, .761, .107, .04);
    p.skin(chin, dark, steps(14, -.527, .527), 4, (x, v) => car.nose(x * (.923 + .077 * v), .277 + .202 * v, .042), out);
    for (const y of [.281, .321, .361, .401, .441])
      p.skin(chin, black, steps(10, -.487, .487), [y, y + .018], (u, h) => car.nose(u, h, .054), out);
    for (const s of sides) {
      // A softly squared surround. Carry it round the corner before cutting the lens out.
      const corner = (x: number) => Math.sign(x) * Math.sqrt(Math.abs(x));
      for (const f of sides) {
        const at = (a: number, r: number, depth: number) => {
          const y = corner(sin(a)), x = corner(cos(a));
          return f < 0 ? car.nose(s * (.732 + (.192 + .013 * y) * x * r + .036 * y), .746 + .115 * y * r - .027 * x * x, depth) :
            car.tail(s * (.792 + .137 * x * r), .833 + .182 * y * r - .021 * x, depth);
        };
        const angles = steps(p.count(32, 16, 12), 0, PI * 2);
        for (const [i, m] of [black, chrome, f < 0 ? 'lamp_head' : 'lamp_tail'].entries()) {
          const radii = [[1.154, .988], [1.015, .881], [.903, .657, .009]][i];
          p.skin(lamps, m, angles, radii, (a, r) => at(a, r, .014 + i * .008), mul(Z, f));
        }
      }
      bowl(p, car.nose(s * .686, .743, .052), [s * .23, 0, -1], .086);
      car.lens(p, -1, s, .806, .887, () => .723, () => .039, 'lamp_indicator', .046, 4);
      bowl(p, car.nose(s * .742, .384, .048), [s * .269, 0, -1], .063, 'lamp_reflector', chin);
      bowl(p, car.tail(s * .787, .884, .057), [s * .367, 0, 1], .078, 'lamp_brake');
      car.lens(p, 1, s, .707, .883, () => .751, () => .021, 'lamp_indicator', .044, 4);
      car.lens(p, 1, s, .723, .856, () => .704, () => .017, 'lamp_reverse', .044, 3);
      // Join the two window posts with a narrow strip of body colour.
      const bar = (u: number, t: number): V => {
        const left = car.d.back! + .014 - .119 * t, right = car.rear - .171 - .079 * t + .045 * sin(PI * t) - .055 * t ** 5;
        const z = left + u * (right - left);
        const w = car.rimWidth(z) * (1 - t) + car.d.crown * t + .027 * sin(PI * t);
        return [s * (w + .009), car.d.waist(z) * (1 - t) + car.d.roof(z) * t, z];
      };
      p.skin(body, 'paint', 7, [.49, .62], bar, mul(X, s), ([, y, z]) => [.5 - s * .189 * z, (s > 0 ? .305 : .617) - (y - .16) * .18]);
      p.skin(body, chrome, steps(14, -.808, .831), [.008, .019], (z, t) => plus(car.flank(s, z, car.d.waist(z) - t), X, s * .018), mul(X, s));
      if (!p.lod) p.tube('bonnet', dark, plus(car.lid(.59 * s, .226), Y, .004), plus(car.lid(.571 * s, .781), Y, .012), .006, 5);
    }
    p.box('bootlid', chrome, [0, .912, 1.984], [.708, .044, .039], .016);
  },
});
