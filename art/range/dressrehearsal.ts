/** A deep sill over a flat battery, a short bonnet and a double step above the glass. */
import { make, sides, body, black, dark, chrome } from './touring.ts';
import { enamel, podRail } from './coach.ts';
import { type V, X, Y, Z, mul, plus, steps } from './press.ts';

const { max } = Math;

await make({
  id: 'dressrehearsal', nose: -2.319, screen: -1.108, brow: -.381, peak: 1.428, tail: 2.396,
  waist: z => 1.003 + .039 * z - .132 * max(0, -z - 1.092) - .062 * max(0, z - 1.491),
  roof: z => 1.516 - .044 * (z - .474) ** 2, crown: .724, pillar: [.434, .237],
  jamb: .196, back: 1.015, base: .208, gap: .055, spokes: 7, dish: .028, vane: .071, floor: 4.235,
  rise: .026, inset: .142, seams: [.537, .515],
  head: [.624, .735, -2.321], brake: [.708, .918, 2.387], pods: [[.143, .687, -2.491], [.364, .687, -2.475]],
  plate: 'BN74  ONW', legend: '84 kWh    •    FOUR',
  wing(p, foot) {
    const at = (x: number, y: number, z: number) => plus(foot, [x, y, z]);
    // The lower blade passes through the cheeks into a short, high step at either tip.
    p.box('bootlid', black, at(0, .004, .107), [1.352, .062, .284], .014);
    p.box('bootlid', 'lamp_brake', at(0, .006, .251), [.37, .017, .008], .003);
    for (const s of sides) {
      const tilted: [V, V, V] = [X, [0, .912, -.41], [0, .41, .912]];
      p.box('wing', dark, at(s * .543, .014, .151), [.043, .186, .274], .014, undefined, tilted);
      p.box('wing', black, at(s * .634, .069, .213), [.238, .041, .226], .012);
      p.box('wing', black, at(s * .62, -.041, .046), [.113, .144, .151], .017, undefined, tilted);
    }
  },
  finish(p, car) {
    const out = mul(Z, -1), span = steps(p.count(24, 12, 8), -1, 1);
    // A recess across the nose and two folded strips, each turning back at the inner end.
    p.skin(body, black, span, [.576, .675, .777], (u, y) => car.nose(u * .99, y + .021 * u ** 2, .017), out);
    enamel(p, car, .684, .094, .045);
    podRail(p, car);
    for (const f of sides) {
      const bumper = f < 0 ? 'bumper_F' : 'bumper_R';
      const apron = (u: number, v: number) => car.face(f, u, .211 + v * (.14 + .114 * u ** 4), .041 - .017 * u ** 6);
      p.skin(bumper, black, span, [0, .13, .93, 1], apron, mul(Z, f));
      p.skin(bumper, dark, span, [.036, .145], (u, v) => plus(apron(u, v), Z, f * .006), mul(Z, f));
      for (const s of sides) {
        const lip = f < 0 ? .704 : .917;
        const fold = (u: number) => lip + (f < 0 ? 1 : -1) * (.032 * u - .076 * max(0, 1 - 5 * u));
        car.lens(p, f, s, .398, .993, fold, u => .081 - .029 * u, black, .024);
        car.lens(p, f, s, .414, .982, fold, () => .024, f < 0 ? 'lamp_head' : 'lamp_brake', .039);
        car.lens(p, f, s, .53, .922, u => fold(.2 + .68 * u) - .048, () => .011, f < 0 ? chrome : 'lamp_tail', .037, 5);
        car.lens(p, f, s, .944, .984, u => fold(.934 + u * .066) - .043, () => .017, 'lamp_indicator', .039, 2);
        if (!p.lod) car.lens(p, f, s, .409, .985, fold, () => .035, 'lamp_glass', .043);
      }
    }
    for (const s of sides) {
      // The upper half of the intake is blanked off, the lower half feeds the brakes.
      const vent = (u: number, v: number) => car.nose(s * (.589 + .347 * u + .014 * v), .25 + (.192 + .075 * u) * v, .037);
      p.skin('bumper_F', black, 6, 3, vent, out);
      p.skin('bumper_F', dark, 6, [.259, .897], (u, v) => plus(vent(.074 + .812 * u, v), Z, -.005), out);
      if (!p.lod) for (const u of steps(6, .12, .842))
        p.tube('bumper_F', black, plus(vent(u, .21), Z, -.011), plus(vent(u, .962), Z, -.011), .01, 5);
      car.lens(p, 1, s, .697, .892, u => .564 + .048 * u, () => .018, 'lamp_reverse', .021, 4);
      p.skin('bumper_R', 'lamp_reflector', 4, [.366, .389], (u, y) => car.tail(s * (.71 + u * .218), y + .064 * u, .039), Z);
      for (const x of [.207, .368, .527]) p.box('bumper_R', black, [s * x, .221, 2.349 - x ** 4], [.021, .092, .212], .008);
      const ridge = (z: number, v: number) => plus(car.flank(s, z, .233 + v * (.055 + .152 * max(0, z - .563))), X, s * (.043 - .026 * v));
      p.skin(body, black, [-1.051, -.37, .563, .966, 1.049], [0, .091, .794, 1], ridge, mul(X, s));
      p.skin(body, dark, [-1.051, .563, 1.049], [.143, .265], (z, v) => plus(ridge(z, v), X, s * .011), mul(X, s));
    }
    if (!p.lod) for (const u of [-.812, .812]) {
      const point = car.lid(u, .193);
      p.tube(body, black, plus(point, Y, -.032), plus(point, Y, .012), .009);
    }
  },
});
