/** The Blur. A rather short nose, the roof highest over the driver's head and one long door. */
import { X, Y, Z, mul, plus, steps, type V } from './press.ts';
import { make, sides, body, lamps, black, chrome, dark } from './touring.ts';

const { max, sqrt } = Math;
await make({
  id: 'blur', nose: -2.11, screen: -.944, brow: -.152, peak: 1.367, tail: 2.016,
  waist: z => .875 + .041 * z - .17 * max(0, -z - 1.09) ** 2 + .061 * max(0, z - .586) ** 2,
  roof: z => 1.375 - .095 * (z - .534) ** 2, crown: .599, pillar: [.425, .246],
  jamb: .495, base: .184, gap: .062, spokes: 6, rise: .055, inset: .21, seams: [.488, .557],
  head: [.554, .598, -2.059], brake: [.64, .881, 1.944], pods: [[.096, .617, -2.206], [.29, .604, -2.183]],
  plate: 'WD03  BLR', legend: '2 L    •    TURBO',
  finish(p, car) {
    const { nose } = car.d, fine = !p.lod, out = mul(Z, -1), front = 'bumper_F', rear = 'bumper_R';
    // Below the small letterbox is a deeper intake with two cast lips and splitter fins.
    const slot = (v: number) => .44 + .049 * v;
    const grille = (u: number, v: number) => car.nose(u * slot(v), .51 + .137 * v, .015);
    p.skin(body, black, steps(12, -1, 1), 3, grille, out);
    for (const v of [.13, .38, .63, .88])
      p.skin(body, dark, steps(p.count(12, 6, 3), -1, 1), [0, .012], (u, t) => plus(grille(u, v), [0, t, -.017]), out);
    const badge: V = [0, .581, nose - .039];
    p.box(body, chrome, badge, [.101, .101, .012], .005);
    p.skin(body, 'plate', 1, 1, (u, v) => plus(badge, [.092 * (.5 - u), .092 * (.5 - v), -.007]), out,
      (_, u, v) => [(544 + 192 * u) / 1024, (544 + 192 * v) / 1024]);
    const intake = (u: number, v: number) => car.nose(u * (.66 - v * .07), .241 + v * .134, .034);
    p.skin(front, black, steps(16, -1, 1), 3, intake, out);
    for (const v of [.14, .91])
      p.skin(front, dark, steps(12, -1, 1), [0, .014], (u, t) => plus(intake(u, v), [0, t, -.006]), out);
    for (const s of sides) {
      const arc = (u: number) => .571 + .048 * u + .031 * u ** 3;
      const oval = (u: number) => .014 + .069 * sqrt(max(0, 4 * u * (1 - u)));
      car.lens(p, -1, s, .49, .99, arc, oval, black, .012);
      car.lens(p, -1, s, .51, .963, arc, u => oval(u) * .86, chrome, .018);
      car.lens(p, -1, s, .53, .902, arc, u => oval(u) * .78, 'lamp_head', .021);
      car.lens(p, -1, s, .906, .97, () => .639, u => oval(u) * .58, 'lamp_indicator', .022, 6);
      for (const u of [.623, .792]) {
        const pt = car.nose(u * s, u < .7 ? .59 : .608, .036), axis: V = [s * (u < .7 ? .19 : .377), 0, -1];
        p.lathe(lamps, dark, pt, axis, [[-.028, .057], [.006, .053], [.007, .044]], p.count(20, 10, 7));
        p.lathe(lamps, 'lamp_head', pt, axis, [[.005, .045], [.009, .027], [.011, .001]], p.count(20, 10, 7));
      }
      const lower = car.nose(s * .797, .336, .034);
      const axis: V = [s * .375, 0, -1];
      p.lathe(front, black, lower, axis, [[-.043, .077], [.015, .073], [.02, .052]], p.count(18, 12, 8));
      p.lathe(front, 'lamp_reflector', lower, axis, [[.016, .053], [.022, .031], [.025, .0001]], p.count(18, 12, 8));
      const stem = car.tail(.767 * s, .841, .021);
      car.lens(p, 1, s, .461, 1, u => .829 + .041 * u, u => .096 - .034 * (2 * u - 1) ** 4, black, .015);
      car.lens(p, 1, s, .482, .974, u => .863 + .041 * u, u => .054 - .019 * (2 * u - 1) ** 4, 'lamp_brake', .024);
      car.lens(p, 1, s, .47, .988, u => .795 + .041 * u, () => .017, 'lamp_tail', .024);
      for (const [l, r, material] of [[.502, .742, 'lamp_reverse'], [.75, .968, 'lamp_indicator']] as const)
        car.lens(p, 1, s, l, r, u => .759 + .041 * (l + (r - l) * u - .461) / .539, () => .014, material, .024, 5);
      if (fine) {
        for (const h of [-.029, -.004, .023]) p.tube(lamps, 'lamp_glass', plus(stem, [0, h + .02, .018]), plus(stem, [-s * .11, h + .011, .054]), .004, 4);
        const a = intake(.67 * s, 0), b = intake(.67 * s, 1);
        p.tube(front, dark, plus(a, Z, -.006), plus(b, Z, -.006), .011, 6);
      }
    }
    p.skin(rear, black, steps(16, -1, 1), 4, (u, v) => car.tail(u * (.886 - .162 * v), .202 + .105 * v, .035), Z);
    for (const x of [-.266, -.144, .144, .266]) p.box(rear, dark, [x, .241, car.d.tail + .034], [.013, .085, .053]);
    // A rubbing strip with a pair of reflectors round the corners.
    p.skin(rear, black, steps(20, -1, 1), [0, .13, .8, 1], (u, v) => car.tail(u, .433 + v * .057, .028 + .012 * (v > 0 && v < 1 ? 1 : 0)), Z);
    for (const s of sides) {
      p.skin(rear, 'lamp_tail', 5, 1, (u, v) => car.tail(s * (.69 + .219 * u), .446 + v * .032, .043), Z);
      p.skin(body, black, 3, 1, (u, v) => plus(car.flank(s, car.rear - .107 * u, .433 + v * .057), X, s * .004), mul(X, s));
    }
    p.box('lamp_pod', black, [0, .517, nose - .031], [.654, .035, .082], .011);
    if (fine) {
      for (const s of sides) for (const i of [0, 1, 2]) {
        const pos = car.lid(s * .535, .54 + i * .055);
        p.box('bonnet', black, pos, [.178, .015, .03], .006, undefined, [X, Y, Z]);
      }
    }
  },
});
