/** Tanigawa Foldaway. A long wedge, two creases along the bonnet and a split lip beneath the glass. */
import { dye } from './cabin.ts';
import { X, Y, Z, mul, plus, steps, type V, mix } from './press.ts';
import { make, sides, body, lamps, black, chrome, dark, badgeUV } from './touring.ts';
import { band, enamel, intake, sealed } from './coach.ts';

const { sin, PI, max } = Math;
await make({
  cabin: {
    colours: {
      pad: '#271d2a', fascia: '#49284b', edge: '#eb632f', roof: '#704b54', seat: '#874353', side: '#2d1727',
      rim: '#281927', glove: '#e7b447', stitch: '#ff774a', suit: '#51243a', belt: '#d87824',
    },
    wheel: { radius: .169, grip: .016, spokes: [12, 168, 234, 306], hub: .052, boss: [.195, .079], band: .088, depth: -.212 },
    clocks: { revs: [.391, .865, -.404, .052], speed: [.274, .853, -.398, .046], ink: '#ff944d', ground: '#21111d',
      needle: '#fff0bc', trip: 'bars', ring: false, counterInk: '#ff7045', gauges: ['bar', 'water', 'oil'] },
    mirror: [.067, 1.239, -.398], width: .212, roof: [.051, 1.303, -.244], pull: true, card: [.762, .863], outlets: .48,
    board(c) {
      // The instrument hood folds twice and turns down towards the passenger.
      c.shelf([[-.729, .776, -.462], [-.241, .828, -.474], [-.159, .852, -.467],
        [-.029, .873, -.502], [.08, .936, -.471], [.451, .95, -.456],
        [.582, .901, -.423], [.692, .828, -.491]], .491, 'pad', 'fascia', .007);
      c.pad([.332, .857, -.465], [.332, .143, .101], 0, .01, true);
      c.clock('rpm', 'edge'); c.clock('speed', 0);
    },
    details(c) {
      const { p } = c;
      for (const [i, x] of [.119, .049, -.021].entries()) {
        const y = .889 - i * .023, z = -.4 - .011 * i;
        c.pad([x, y, z - .042], [.076, .081, .081], 'side', .006, true);
        c.dial([x, y, z + .005], .029, [768, i * 256, 256], 0);
      }
      c.trip([-.117, .826, -.421], .105, 0);
      for (let i = 0; i < 3; i++) {
        const x = .537 + i * .011, y = .875 - i * .039;
        c.pad([x, y, -.381], [.096, .037, .067], 0, .004, true);
        c.pad([x, y, -.346], [.059, .027, .015], 'side', .003, true);
        c.pad([x - .008, y, -.335], [.023, .006, .003], i ? 4 : 'edge');
      }
      // A folded paper crane. Sharp ridges down the spine and both wings.
      const origin: V = [-.145, .847, -.544];
      const point = (x: number, y: number, z: number): V => plus(origin, [x * .001, y * .001, z * .001]);
      const face = (a: V, b: V, d: V, ink: number) => p.skin('interior', 'interior', [0, 1], [0, .999],
        (u, v) => mix(u ? a : b, d, v), Z, dye(ink));
      const chest = point(18, 21, 0), ridge = point(-4, 53, -2), tail = point(-75, 65, -14), neck = point(39, 83, 2);
      for (const s of sides) {
        const base = point(-13, 0, s * 19), tip = point(-4 + 32 * s, 74, s * 59);
        face(base, chest, ridge, 2); face(base, ridge, tail, 6);
        face(base, tip, chest, 6); face(ridge, base, tip, 2);
        face(chest, neck, point(32, 24, 8 * s), 6);
      }
      face(neck, point(68, 67, 1), point(35, 67, 2), 3);
    },
  },
  id: 'foldaway', nose: -2.223, screen: -.707, brow: -.239, peak: .862, tail: 2.165,
  waist: z => .813 + .063 * z - .046 * max(0, -z - 1.193) ** 2 - .033 * max(0, z - 1.228) ** 2,
  roof: z => 1.251 - .127 * (z - .293) ** 2, crown: .608, pillar: [.368, .154],
  jamb: .435, base: .149, gap: .05, spokes: 8, wheelFace: dark, dish: .028, boxArch: true, lip: true,
  rise: .038, inset: .158, seams: [.456, .569],
  head: [.553, .557, -2.177], brake: [.608, .752, 2.111], pods: [],
  mirrorInk: 1, plate: 'F26  TNG', legend: '2.6 L    •    TURBO',
  finish(p, car) {
    const out = mul(Z, -1), chin = 'bumper_F';
    band(p, car, .185, .043, dark);
    p.skin(body, black, steps(18, -.983, .983), [.481, .606], (u, y) => car.nose(u, y + .019 * u, .017), out);
    // The shallow brow above the grille runs flush with the tops of the fixed lights.
    p.box(body, dark, [0, .617, car.d.nose - .016], [.726, .023, .059], p.lod ? 0 : .006);
    enamel(p, car, .544, .081, .047);
    intake(p, chin, (u, v) => car.nose(u * .46, .172 + .064 * v, .035), 1, black, .016);
    intake(p, body, (u, v) => car.nose(u * .408, .492 + v * .108, .022), 2);
    // The wing is split in the middle to leave a gap for the wiper spindle.
    p.node('wing', [0, .969, car.d.tail]);
    for (const s of sides) {
      const mid = (u: number) => .549 + u * .023;
      car.lens(p, -1, s, .421, .995, mid, () => .063, black, .023);
      car.lens(p, -1, s, .431, .974, mid, () => .053, chrome, .031);
      // Keep the same rake across both slim, rectangular headlamps.
      for (const [x, y] of [[.447, .651], [.664, .86]])
        sealed(p, car, s, x, y, u => mid((x + u * (y - x) - .421) / .574), .041, .044);
      car.lens(p, -1, s, .867, .961, mid, () => .037, 'lamp_indicator', .04, 5);
      p.skin(chin, black, 7, 1, (u, v) => car.nose(s * (.498 + .422 * u), .329 + v * .089, .04), out);
      sealed(p, car, s, .623, .857, () => .37, .029, .045, 'lamp_reflector', chin);
      for (const x of [.45, .687]) {
        // A short return on the steep side closes the crease against the bonnet.
        const rise = (u: number, v: number) =>
          plus(car.lid(s * (x + .052 * u), v), Y, .002 + .022 * Math.min(1 + 8 * u, 1 - u) * sin(PI * v));
        p.skin('bonnet', dark, [-.125, 0, .185, 1], steps(14, .012, .987), rise, Y);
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
      badgeUV(1));
  },
});
