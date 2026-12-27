/** Long curved roof, two blades of light in each rear wing and daylight round the nose. */
import { make, sides, body, paint, black, dark, chrome, lamps } from './touring.ts';
import { enamel, podRail } from './coach.ts';
import { X, Y, Z, mul, plus, steps } from './press.ts';

const { PI, sin, cos, max } = Math;

await make({
  id: 'quickmarch', nose: -2.407, screen: -1.074, brow: -.257, peak: 1.019, deck: 2.086, tail: 2.556,
  waist: z => .883 + .019 * z - .219 * max(0, -z - 1.571) - .137 * max(0, z - 1.711),
  roof: z => 1.309 - .181 * (z - .307) ** 2, crown: .676, pillar: [.726, .268],
  jamb: .216, back: .989, base: .174, gap: .045, spokes: 8, dish: .039, vane: .038, floor: 4.393,
  rise: .013, arch: .09, inset: .217, seams: [.452, .437],
  head: [.723, .629, -2.36], brake: [.744, .656, 2.503], pods: [[.163, .596, -2.603], [.395, .575, -2.579]],
  plate: 'VF22  BOX', legend: 'TWIN    •    93.4 kWh',
  wing(p, foot) {
    // The lip emerges from the boot, following the curve of the lid.
    p.skin('wing', black, steps(p.count(16, 10, 6), -1, 1), [0, .071, .731, .908, 1], (u, v) =>
      plus(foot, [.651 * u, -.031 + .058 * v - .035 * u ** 4, -.071 + .127 * v - .071 * u * u]), Y);
    p.skin('wing', dark, steps(8, -1, 1), [0, 1], (u, v) =>
      plus(foot, [.651 * u, -.047 + .074 * v - .035 * u ** 4, .056 - .071 * u * u]), Z);
  },
  finish(p, car) {
    const out = mul(Z, -1), span = steps(p.count(24, 14, 8), -1, 1);
    // A separate shallow panel spans the intake. Keep a dark slot above, below and at the corners.
    const bridge = (u: number, v: number) => car.nose((.512 + v * .095) * u, .482 + .153 * v - .024 * u * u, .052 + .014 * sin(PI * v));
    p.skin(body, black, span, [.455, .522, .642, .664], (u, y) => car.nose(.729 * u, y - .008 * u ** 4, .014), out);
    p.skin(body, paint, span, [0, .11, .65, .918, 1], bridge, out, ([x, y]) => [.15 - x * .155, .461 - (y - .16) * .15]);
    for (const f of sides) {
      const v = f < 0 ? 0 : 1;
      p.skin(body, dark, span, [0, 1], (u, t) => plus(bridge(u, v), Z, .033 * t), mul(Y, f));
      p.skin(body, dark, 4, 1, (v, t) => plus(bridge(f, v), Z, .033 * t), mul(X, f));
      const name = f < 0 ? 'bumper_F' : 'bumper_R';
      const chin = (u: number, v: number) => car.face(f, u, .172 + .093 * v + .055 * u ** 4, .042 - .012 * u ** 4);
      p.skin(name, black, span, [0, .32, .93, 1], chin, mul(Z, f));
      p.skin(name, dark, span, [.24, .364], (u, v) => plus(chin(u, v), Z, f * .004), mul(Z, f));
    }
    enamel(p, car, .563, .08, .075);
    podRail(p, car);
    for (const s of sides) {
      for (const f of sides) {
        const arc = (a: number, v: number): [number, number, number] => {
          const z = f * car.axle - (.411 + .039 * v) * cos(a), y = .356 + (.411 + .039 * v) * sin(a);
          return [s * (.981 - .022 * v), y, z];
        };
        p.skin(body, dark, steps(p.count(26, 14, 9), .26, PI - .26), [.083, .248], arc, mul(X, s));
      }
      const aim = (u: number) => .606 + .045 * u - .072 * (u - .5) ** 2;
      car.lens(p, -1, s, .603, .991, aim, u => .034 + .041 * sin(PI * u), black, .026);
      car.lens(p, -1, s, .639, .948, aim, u => .009 + .014 * sin(PI * u), 'lamp_head', .042);
      car.lens(p, -1, s, .722, .946, u => aim(.35 + .53 * u) - .036, () => .007, chrome, .043, 5);
      car.lens(p, -1, s, .943, .977, aim, () => .009, 'lamp_indicator', .036, 3);
      if (!p.lod) car.lens(p, -1, s, .627, .966, aim, () => .032, 'lamp_glass', .047);
      const cut = (u: number, v: number) => car.nose(s * (.548 + u * .363 + v * .033), .248 + .051 * u + .129 * v, .044);
      p.skin('bumper_F', black, 6, 3, cut, out);
      p.skin('bumper_F', dark, 5, [.366, .454], (u, v) => plus(cut(u, v), Z, -.005), out);
      // Each of the four tail lamps has its own recess. The lower tip falls inwards.
      for (const offset of [.717, .869]) {
        const blade = (u: number, v: number, depth: number) =>
          car.tail(s * (offset + .061 * u + .039 * v), .509 + v * (.246 + .022 * u) - .027 * (offset - .717), depth);
        p.skin(lamps, black, [-1, -.8, .8, 1], 4, (u, v) => blade(u, v, .021), Z);
        p.skin(lamps, 'lamp_tail', [-.734, .73], [.07, .928], (u, v) => blade(u, v, .03), Z);
        p.skin(lamps, 'lamp_brake', [-.314, .362], [.081, .91], (u, v) => blade(u, v, .035), Z);
        p.skin(lamps, offset < .8 ? 'lamp_reverse' : 'lamp_indicator', [-.645, .639], [.071, .181], (u, v) => blade(u, v, .039), Z);
        if (!p.lod) p.skin(lamps, 'lamp_glass', [-.771, 0, .771], 3, (u, v) => blade(u, v, .044 - .01 * u * u), Z);
      }
      p.skin('bumper_R', 'lamp_reflector', 6, [.341, .357], (u, y) => car.tail(s * (.609 + u * .276), y, .038), Z);
      const sill = (z: number, v: number) => plus(car.flank(s, z, .169 + .087 * v + .084 * max(0, z - .351) ** 2), X, s * (.049 - v * .012));
      p.skin(body, black, [-1.022, -.536, .351, .677, .986], [0, .273, .965, 1], sill, mul(X, s));
      p.skin(body, chrome, [-1.022, .351, .677, .986], [.668, .741], (z, v) => plus(sill(z, v), X, .01 * s), mul(X, s));
    }
  },
});
