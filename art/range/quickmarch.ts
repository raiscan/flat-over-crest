/** Long curved roof, two blades of light in each rear wing and daylight round the nose. */
import { dye, hide } from './cabin.ts';
import { make, sides, body, paint, black, dark, chrome, lamps } from './touring.ts';
import { enamel, guide, intake } from './coach.ts';
import { type V, X, Y, Z, mul, plus, steps } from './press.ts';

const { PI, sin, cos, max } = Math;

await make({
  cabin: {
    colours: {
      pad: '#191b2e', fascia: '#452c55', edge: '#db215a', roof: '#454457', seat: '#d9ddd5', side: '#332840',
      rim: '#212335', glove: '#e0e6e0', stitch: '#d4265e', suit: '#33294b', belt: '#cc2453',
    },
    wheel: { radius: .158, grip: .019, spokes: [0, 180, 252, 288], hub: .061, band: .042, flat: .81, depth: -.22 },
    clocks: { revs: [.28, .859, -.394, .049], speed: [.392, .859, -.394, .049], ink: '#6cf5e3', ground: '#080e1c',
      needle: '#f6ffff', ring: false, trip: 'bars', small: 'motor' },
    outlets: .43, mirror: [.061, 1.242, -.362], roof: [.04, 1.346, -.25], width: .231, cage: .588, card: [.86, .908],
    board(c) {
      // The pane rolls round towards the driver at both ends.
      const wave: V[] = steps(c.p.count(24, 10, 5), -.692, .692).map(x => [
        x, .859 + .089 * Math.exp(-(((x - .335) / .178) ** 4)), -.511 + .14 * x * x,
      ]);
      c.shelf(wave, .527, 'side', 'pad', .009);
      c.pad([.335, .847, -.456], [.342, .143, .07], 0, .026, true);
      c.clock('rpm', null); c.clock('speed', null);
    },
    details(c) {
      const { p } = c;
      const sweep = (u: number, v: number): V => [u, .87 + .064 * Math.exp(-(((u - .335) / .194) ** 4)) - v,
        -.474 + .099 * (u - .32) ** 2 + .402 * v];
      const span = steps(26, -.318, .657);
      for (const [a, b, col] of [[0, .004, 'edge'], [.004, .142, 0], [.142, .147, 'edge']] as const)
        p.skin('interior', 'interior', span, [a, b], sweep, Z, hide(col));
      c.trip([-.026, .834, -.393], .128, 0, false);
      c.panel([-.132, .83, -.404], .066, .102, [769, 0, 254, 464]);
      c.vent([.569, .816, -.408], .102, .065, 5);
      c.pad([.077, .849, -.46], [.14, .019, .112], 'pad', .008);
      // A drummer to set the pace. The hat and the head nod together.
      const foot: V = [.048, .859, -.48], body = 'interior', hat = 'wobble_drummer';
      const stack = (node: string, profile: number[][], ink: number) => p.lathe(node, body, foot, Y, profile, 12, dye(ink));
      stack(body, [[0, .029], [.005, .032], [.009, .025], [.009, .001]], 3);
      stack(body, [[.009, .017], [.037, .019], [.04, .013]], 1);
      const drum = plus(foot, [.007, .014, .021]);
      p.lathe(body, body, drum, Y, [[0, .018], [.019, .018], [.019, .0001]], 13, dye(2));
      p.lathe(body, body, drum, Y, [[.004, .019], [.016, .019]], 13, hide('edge'));
      p.node(hat, plus(foot, Y, .04));
      stack(hat, [[.037, .009], [.042, .017], [.058, .017], [.059, .014]], 2);
      stack(hat, [[.055, .021], [.082, .023], [.087, .018], [.089, .001]], 0);
      stack(hat, [[.056, .022], [.061, .022]], 3);
      for (const s of sides) {
        const eye = plus(foot, [.005 + s * .006, .05, .015 - .002 * s]);
        p.tube(hat, 'trim', eye, plus(eye, Z, .002), .0022, 6, true);
        const hand = plus(foot, [.025 * s, .034, .015]);
        p.tube(body, 'metal_bright', hand, plus(drum, [s * .006, .027, .011]), .0016, 5);
        p.lathe(body, body, hand, Y, [[-.006, .005], [.002, .007], [.007, .001]], 8, dye(6));
      }
    },
  },
  id: 'quickmarch', nose: -2.407, screen: -1.074, brow: -.257, peak: 1.019, deck: 2.086, tail: 2.556,
  waist: z => .883 + .019 * z - .219 * max(0, -z - 1.571) - .0685 * (z - 1.711 + Math.hypot(z - 1.711, .17)),
  roof: z => 1.309 - .181 * (z - .307) ** 2, crown: .676, pillar: [.726, .268],
  jamb: .216, back: .989, base: .174, gap: .045, spokes: 8, dish: .039, vane: .038, floor: 4.393,
  rise: .013, arch: .09, inset: .217, seams: [.452, .437],
  head: [.723, .629, -2.36], brake: [.744, .656, 2.503], pods: [],
  mirrorInk: 2, plate: 'VF22  BOX', legend: 'TWIN    •    93.4 kWh',
  wing(p, foot) {
    // The lip emerges from the boot, following the curve of the lid.
    p.skin('wing', black, steps(p.count(16, 10, 6), -1, 1), [0, .071, .731, .908, 1], (u, v) =>
      plus(foot, [.651 * u, -.031 + .058 * v - .035 * u ** 4, -.071 + .127 * v - .071 * u * u]), Y);
    p.skin('wing', dark, steps(8, -1, 1), [0, 1], (u, v) =>
      plus(foot, [.651 * u, -.047 + .074 * v - .035 * u ** 4, .056 - .071 * u * u]), Z);
  },
  finish(p, car) {
    // Seal the inboard end of the stalk on the wide door capping.
    if (!p.lod) for (const s of sides) {
      const name = s < 0 ? 'mirror_L' : 'mirror_R';
      p.box(name, 'interior', plus(p.node(name).translation, [s * .017, -.017, 0]), [.095, .111, .131], .023, hide('pad'));
    }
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
    // The narrow lower air slot sweeps up at its ends. Keep the painted bridge closed.
    intake(p, 'bumper_F', (u, v) => car.nose(u * (.493 - .026 * v), .205 + .055 * v + .02 * u ** 4, .046), 0, dark, .014);
    enamel(p, car, .563, .08, .075);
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
      guide(p, car, -1, s, .639, .948, aim, u => .009 + .014 * sin(PI * u), .042, 4);
      car.lens(p, -1, s, .722, .946, u => aim(.35 + .53 * u) - .036, () => .007, chrome, .043, 5);
      car.lens(p, -1, s, .943, .977, aim, () => .009, 'lamp_indicator', .036, 3);
      const cut = (u: number, v: number) => car.nose(s * (.548 + u * .363 + v * .033), .248 + .051 * u + .129 * v, .044);
      intake(p, 'bumper_F', (u, v) => cut(.5 + .5 * u, v), 2, dark, .022);
      p.skin('bumper_F', chrome, 6, [.073, .129], (u, v) => plus(cut(.04 + .93 * u, v), Z, -.019), out);
      // A bright leading edge curls round into the air curtain.
      p.skin('bumper_F', dark, [.894, .933, .985], 4, (u, v) => plus(cut(u - .081 * (1 - v) ** 3, v), Z, -.024), out);
      // Each of the four tail lamps has its own recess. The lower tip falls inwards.
      for (const offset of [.717, .869]) {
        const blade = (u: number, v: number, depth: number) =>
          car.tail(s * (offset + .061 * u + .039 * v), .509 + v * (.246 + .022 * u) - .027 * (offset - .717), depth);
        p.skin(lamps, black, [-1, -.8, .8, 1], 4, (u, v) => blade(u, v, .021), Z);
        p.skin(lamps, 'lamp_tail', [-.734, .73], [.07, .928], (u, v) => blade(u, v, .03), Z);
        p.skin(lamps, 'lamp_brake', [-.314, .362], [.081, .91], (u, v) => blade(u, v, .035), Z);
        p.skin(lamps, offset < .8 ? 'lamp_reverse' : 'lamp_indicator', [-.645, .639], [.071, .181], (u, v) => blade(u, v, .039), Z);
        if (!p.lod) {
          for (const v of steps(5, .261, .841))
            p.skin(lamps, dark, [-.69, .685], [v, v + .012], (u, v) => blade(u, v + .019 * u, .037), Z);
          p.skin(lamps, 'lamp_glass', [-.771, 0, .771], 3, (u, v) => blade(u, v, .046 - .009 * u * u), Z);
        }
      }
      p.skin('bumper_R', 'lamp_reflector', 6, [.341, .357], (u, y) => car.tail(s * (.609 + u * .276), y, .038), Z);
      const sill = (z: number, v: number) => plus(car.flank(s, z, .169 + .087 * v + .084 * max(0, z - .351) ** 2), X, s * (.049 - v * .012));
      p.skin(body, black, [-1.022, -.536, .351, .677, .986], [0, .273, .965, 1], sill, mul(X, s));
      p.skin(body, chrome, [-1.022, .351, .677, .986], [.668, .741], (z, v) => plus(sill(z, v), X, .01 * s), mul(X, s));
    }
  },
});
