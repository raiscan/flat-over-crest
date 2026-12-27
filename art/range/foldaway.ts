/** Tanigawa Foldaway. A long wedge, two creases along the bonnet and a split lip beneath the glass. */
import { X, Y, Z, mul, plus, steps } from './press.ts';
import { make, sides, body, lamps, black, chrome, dark } from './touring.ts';
import { band, enamel } from './coach.ts';

const { sin, PI, max } = Math;
await make({
  id: 'foldaway', nose: -2.223, screen: -.707, brow: -.239, peak: .862, tail: 2.165,
  waist: z => .813 + .063 * z - .046 * max(0, -z - 1.193) ** 2 - .033 * max(0, z - 1.228) ** 2,
  roof: z => 1.251 - .127 * (z - .293) ** 2, crown: .608, pillar: [.368, .154],
  jamb: .435, base: .149, gap: .05, spokes: 8, wheelFace: dark, dish: .028, boxArch: true, lip: true,
  rise: .038, inset: .158, seams: [.456, .569],
  head: [.553, .557, -2.177], brake: [.608, .752, 2.111], pods: [],
  plate: 'F26  TNG', legend: '2.6 L    •    TURBO',
  finish(p, car) {
    const out = mul(Z, -1), chin = 'bumper_F';
    band(p, car, .185, .043, dark);
    p.skin(body, black, steps(18, -.983, .983), [.481, .606], (u, y) => car.nose(u, y + .019 * u, .017), out);
    // The shallow brow above the grille runs flush with the tops of the fixed lights.
    p.box(body, dark, [0, .617, car.d.nose - .016], [.726, .023, .059], p.lod ? 0 : .006);
    enamel(p, car, .544, .081, .047);
    p.skin(chin, black, steps(14, -.46, .46), [.169, .227], (u, y) => car.nose(u, y, .028), out);
    // The wing is split in the middle to leave a gap for the wiper spindle.
    p.node('wing', [0, .969, car.d.tail]);
    for (const s of sides) {
      const mid = (u: number) => .549 + u * .023;
      car.lens(p, -1, s, .421, .995, mid, () => .063, black, .023);
      car.lens(p, -1, s, .431, .974, mid, () => .053, chrome, .031);
      for (const [x, y] of [[.447, .651], [.664, .86]])
        car.lens(p, -1, s, x, y, mid, () => .04, 'lamp_head', .038, 6);
      car.lens(p, -1, s, .867, .961, mid, () => .037, 'lamp_indicator', .04, 5);
      for (const y of [.517, .574])
        p.skin(body, dark, 6, 1, (u, v) => car.nose(s * (.086 + .318 * u), y + .008 * v, .025), out);
      p.skin(chin, black, 7, 1, (u, v) => car.nose(s * (.498 + .422 * u), .329 + v * .089, .04), out);
      p.skin(chin, 'lamp_reflector', 4, 1, (u, v) => car.nose(s * (.623 + .234 * u), .342 + v * .056, .046), out);
      for (const x of [.45, .687]) {
        const rise = (u: number, v: number) => plus(car.lid(s * (x + .052 * u), v), Y, .022 * (1 - u) * sin(PI * v));
        p.skin('bonnet', dark, [0, .185, 1], steps(14, .012, .987), rise, Y);
      }
      const span = steps(p.count(12, 8, 5), .093, .939);
      const lip = (u: number, v: number, h: number) =>
        car.tail(s * u, .889 + .019 * u + (.043 + .079 * v) * h, .129 * v - .057);
      p.skin('wing', black, span, [0, .124, .81, 1], (u, v) => lip(u, v, 1), Y);
      p.skin('wing', dark, span, [0, .76, 1], (u, h) => lip(u, 1, h), Z);
      p.skin('wing', black, span, 1, (u, v) => lip(u, v, 0), mul(Y, -1));
      for (const f of sides) p.skin('wing', black, 1, 1, (v, h) => lip(f > 0 ? .939 : .093, v, h), mul(X, f * s));
      car.lens(p, 1, s, .594, 1, () => .743, () => .124, black, .014);
      car.lens(p, 1, s, .612, .976, () => .811, () => .038, 'lamp_brake', .021);
      for (const [i, m] of ['lamp_reverse', 'lamp_tail', 'lamp_indicator'].entries()) {
        const x = .613 + .122 * i;
        car.lens(p, 1, s, x, x + .111, () => .695, () => .061, m, .025, 4);
      }
      if (!p.lod) for (const y of [.674, .701, .734, .796, .82])
        p.skin(lamps, 'lamp_glass', 7, 1, (u, v) => car.tail(s * (.618 + .352 * u), y + .006 * v, .038), Z);
      // Three slots above the haunches.
      for (const z of [.724, .796, .868]) {
        const a = car.flank(s, z, car.d.waist(z) - .109);
        p.tube(body, black, plus(a, X, s * .015), plus(a, [s * .015, .073, .055]), .009, 6);
      }
    }
    p.box('bootlid', black, [0, .86, 2.167], [.542, .061, .019], .009);
    p.skin('bootlid', 'plate', 1, 1, (u, v) => [(u - .5) * .243, .86 + (.5 - v) * .057, 2.179], Z,
      (_, u, v) => [(766 + 258 * u) / 1024, (850 + 78 * v) / 1024]);
  },
});
