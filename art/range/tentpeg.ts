/** Tanigawa Tent Peg. The tailgate carries a full-size spare to the right of the latch. */
import { dye } from './cabin.ts';
import { type V, X, Y, Z, mul, plus, steps } from './press.ts';
import { make, sides, body, black, chrome, dark, badgeUV } from './touring.ts';
import { band, bowl, enamel, intake } from './coach.ts';

const { max, sin, cos, PI } = Math;
const spare: V = [.109, 1.033, 2.049];
await make({
  cabin: {
    colours: {
      pad: '#343942', fascia: '#a25b36', edge: '#ffb341', roof: '#897c68', seat: '#ba8551', side: '#514d4a',
      rim: '#24252a', glove: '#49271d', stitch: '#f1c265', suit: '#b49c75', belt: '#b43526',
    },
    wheel: { radius: .177, grip: .018, spokes: [14, 166, 224, 316], hub: .07, band: .09 },
    clocks: { revs: [.274, .857, -.38, .05], speed: [.396, .857, -.38, .05], ink: '#ffc85b', ground: '#171a20',
      needle: '#ff552d', trip: 'bars', small: 'terrain' },
    mirror: [.052, 1.235, -.36], roof: [.023, 1.393, -.322], cage: .581, head: 1.13, card: [.826, .711],
    board(c) {
      c.shelf([[-.71, .823, -.504], [-.238, .831, -.429], [.137, .831, -.425], [.7, .823, -.489]], .488, 'pad', 'side');
      c.pad([.335, .86, -.442], [.315, .154, .104], 'pad', .022, true);
      c.clock('rpm', 'side'); c.clock('speed', 'side');
    },
    details(c) {
      const { p } = c;
      c.pad([.335, .938, -.471], [.329, .018, .163], 'pad', .008);
      c.pad([-.01, .878, -.51], [.259, .12, .139], 'pad', .028, true);
      for (let i = 0; i < 3; i++) c.dial([-.094 + i * .084, .898, -.436], .034, [768, 256 * i, 256], 'side');
      c.trip([-.094, .826, -.395], .113, 0);
      for (const x of [-.177, -.011]) c.knob([x, .812, -.395], .013, 'edge');
      c.vent([.564, .794, -.463], .106, .074);
      for (const x of [-.299, .556]) c.pad([x, .733, -.474], [.139, .013, .026], 'fascia', .005);
      // A tent small enough to pitch on the dashboard. The flysheet goes over the poles.
      const tent = 'interior', floor: V = [-.229, .833, -.472], at = (x: number, y: number, z: number) => plus(floor, [.53 * x + .31 * z, 1.1 * y, -.31 * x + .53 * z]);
      for (const s of sides) {
        p.skin(tent, tent, 1, 1, (u, v) => at(.049 * s * v, .076 * (1 - v), (u - .5) * .106), [s, 1, 0], dye(3));
        p.skin(tent, tent, 1, 1, (u, v) => at(.043 * s * v * u, .072 * (1 - v), .05), Z, dye(1));
        p.tube(tent, 'metal_bright', at(.049 * s, 0, .053), at(0, .078, .053), .0018, 5);
        p.tube(tent, 'metal_bright', at(0, .075, .049), at(.069 * s, 0, .091), .001, 4);
      }
      p.skin(tent, tent, [-1, 1], 1, (u, v) => at(.022 * u * v, .058 * (1 - v), .051), Z, dye(0));
    },
  },
  id: 'tentpeg', nose: -1.945, screen: -.682, brow: -.37, peak: 1.626, tail: 1.89,
  waist: z => 1.128 + .013 * z - .125 * max(0, -z - 1.035) ** 2,
  roof: z => 1.844 - .029 * (z - .621) ** 2, crown: .693, pillar: [.22, .16],
  jamb: .495, base: .296, gap: .082, floor: 3.45, spokes: 6, vane: .067, dish: .021, rise: .053, inset: .119, seams: [.709, .671],
  head: [.648, .876, -1.902], brake: [.68, .98, 1.843], pods: [[.154, 1.975, -.31], [.457, 1.975, -.31]], podScale: .743,
  plate: 'R97  TEK', legend: '3.5 L    •    V6', spare,
  finish(p, car) {
    const out = mul(Z, -1), nose = 'bumper_F', gate = 'bootlid';
    // The four spots, bar and feet all come off together.
    p.box('lamp_pod', dark, [0, 1.899, -.251], [1.219, .038, .086], p.lod ? 0 : .011);
    for (const s of sides) p.box('lamp_pod', black, [s * .554, 1.854, -.251], [.093, .078, .132], p.lod ? 0 : .019);
    band(p, car, .326, .121, dark);
    // Three horizontal cooling slots lie behind the bright bars.
    for (const y of [.781, .877, .973])
      intake(p, body, (u, v) => car.nose(.519 * u, y + .07 * (v - .5), .013), 0, chrome, .021);
    enamel(p, car, .884, .136, .044);
    // The wide shoulders are flat at the top and turn down sharply at the outer edge.
    for (const s of sides) {
      for (const f of sides) {
        const shoulder = (a: number, v: number): V => {
          const r = car.rim + .021 + v * .102;
          const z = f * car.axle + cos(a) * r, y = car.spec.radius + sin(a) * r;
          return [s * (car.half + .002 - .052 * v ** 6), y, z];
        };
        const run = steps(p.count(23, 14, 8), .365, PI - .365);
        p.skin(body, dark, run, [0, .23, .64, .882, 1], shoulder, mul(X, s));
        p.skin(body, black, run, [0, 1], (a, v) => plus(shoulder(a, 1), X, -s * v * .114), a => [0, sin(a), cos(a)]);
      }
      const axis: V = [.269 * s, 0, -1];
      car.lens(p, -1, s, .535, .995, () => .878, () => .134, black, .014);
      bowl(p, car.nose(s * .704, .883, .053), axis, .106);
      car.lens(p, -1, s, .877, .988, () => .886, () => .103, 'lamp_indicator', .023, 5);
      p.skin(nose, black, 7, 1, (u, v) => car.nose(s * (.481 + .479 * u), .4465 + .2265 * v, .039), out);
      bowl(p, car.nose(s * .676, .565, .071), axis, .077, 'lamp_reflector', nose);
      const eye: V = [s * .359, .353, -2.002];
      p.lathe('guard', 'caliper', eye, out, [[-.024, .031], [-.024, .052], [.006, .054], [.017, .046], [.017, .028], [-.024, .031]], p.count(16, 10, 7));
      p.tube('guard', dark, plus(eye, Y, .042), plus(eye, [0, .042, .143]), .016, 7);
      if (!p.lod) {
        // Raised ribs and plated ends on the step.
        for (const z of steps(7, -.45, .45))
          p.box(body, chrome, [s * .929, .332, z], [.052, .012, .017], .003);
        for (const z of [-.729, .729]) p.lathe(body, chrome, [s * .929, .298, z], mul(Z, Math.sign(z)), [[-.042, .039], [0, .039], [.005, .032]], 10);
      }
      p.tube(body, dark, [s * .929, .298, -.729], [s * .929, .298, .729], .038, 10, true);
      for (const z of [-.58, .58]) p.tube(body, dark, [s * .681, .341, z], [s * .927, .298, z], .025);
      // Long quarter window with a sliding front section.
      p.tube(body, black, [s * .852, 1.144, 1.067], [s * .728, 1.769, 1.013], .014, 6);
      car.lens(p, 1, s, .655, .993, () => .911, () => .201, black, .014);
      car.lens(p, 1, s, .673, .986, () => 1.021, () => .078, 'lamp_brake', .022);
      car.lens(p, 1, s, .673, .986, () => .889, () => .043, 'lamp_indicator', .022);
      car.lens(p, 1, s, .673, .986, () => .778, () => .052, 'lamp_tail', .022);
      p.skin('bumper_R', 'lamp_reverse', 5, 1, (u, v) => car.tail(s * (.564 + .243 * u), .512 + .064 * v, .04), Z);
    }
    const n = p.count(38, 22, 13);
    p.lathe(gate, black, spare, Z, [[-.221, .005], [-.216, .306], [-.164, .367], [-.01, .372], [.03, .351], [.057, .271], [.052, .002]], n);
    // Keep the fasteners at the edge. There is space for the club badge on the hard spare cover.
    p.lathe(gate, dark, spare, Z, [[.037, .327], [.068, .311], [.069, .289]], n);
    p.lathe(gate, 'paint', spare, Z, [[.064, .293], [.078, .271], [.081, .002]], n,
      ([x, y]) => [.921 + (x - spare[0]) * .168, .382 - (y - spare[1]) * .168]);
    for (let i = 0; i < 6; i++) {
      const a = i * PI / 3;
      p.tube(gate, chrome, plus(spare, [.298 * sin(a), .298 * cos(a), .064]), plus(spare, [.298 * sin(a), .298 * cos(a), .079]), .011, 7, true);
    }
    p.skin(gate, 'plate', 1, 1, (u, v) => plus(spare, [(u - .5) * .24, -.211 + (.5 - v) * .043, .082]), Z, badgeUV());
    p.box(gate, black, car.tail(-.501, .945, .048), [.063, .217, .043], .012);
    p.box(gate, chrome, car.tail(-.501, .945, .073), [.031, .169, .025], .01);
    for (const z of [-.319, .52]) p.box('guard', dark, [0, .255, z], [1.268, .102, .61], .027);
    // Raised cooling louvres either side of the central rib.
    if (p.lod < 2) for (const side of sides) for (const t of [.273, .354, .435, .516])
      p.skin('bonnet', black, 6, 2, (u, v) => plus(car.lid(side * (.36 + .226 * u), t + v * .041), Y, .026 * (1 - v)), Y);
  },
});
