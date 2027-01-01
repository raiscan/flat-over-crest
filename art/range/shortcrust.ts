/** Tuppence Shortcrust. Plump shoulders, inset square lenses and a stripe across the quarter glass. */
import { dye, hide } from './cabin.ts';
import { X, Y, Z, mul, plus, steps, type V } from './press.ts';
import { make, sides, body, lamps, black, chrome, dark } from './touring.ts';
import { bonnetStrip, bowl, enamel, intake, podRail, rack } from './coach.ts';

const { max, sin, cos, PI } = Math;
await make({
  cabin: {
    colours: {
      pad: '#35212a', fascia: '#7c253e', edge: '#f6e7c2', roof: '#b4a386', seat: '#87434e', side: '#23504d',
      rim: '#491d29', glove: '#efe1bc', stitch: '#448676', suit: '#693345', belt: '#1d6457',
    },
    wheel: { radius: .163, grip: .017, spokes: [3, 177, 270], hub: .061, grips: 'side', band: .05, depth: -.218 },
    clocks: { revs: [.283, .854, -.377, .043], speed: [.389, .858, -.379, .049], ink: '#ffe3aa', ground: '#301223',
      needle: '#ffffe9', trip: 'bars', dots: true, counterInk: '#ffad63' },
    mirror: [.059, 1.238, -.41], roof: [.017, 1.28, -.384], width: .199, pull: true, card: [.785, .839], outlets: .64,
    board(c) {
      const shelf = steps(c.p.count(24, 10, 6), -.732, .732).map((x): V =>
        [x, .803 + .064 * Math.abs(x) + .064 * Math.exp(-((x / .159) ** 2)), -.509 + .11 * x * x]);
      c.shelf(shelf, .534, 'pad', 'fascia', .028);
      c.clock('speed'); c.clock('rpm');
    },
    details(c) {
      const { p } = c, axis: V = [0, .375, .927], middle: V = [-.019, .849, -.427];
      p.lathe('interior', 'interior', middle, axis, [[-.124, .079], [-.019, .112], [.008, .108], [.009, .001]], 36, hide('pad'));
      p.lathe('interior', 'interior', middle, axis, [[.002, .11], [.014, .107], [.017, .099], [.009, .093]], 36, hide('edge'));
      c.trip(plus(middle, axis, .022), .142, 0, false);
      for (let j = 0; j < 13; j++) {
        const a = (j - 6) * .156;
        c.pad(plus(middle, [.079 * sin(a), .073 * cos(a) + .006, .018 - .029 * cos(a)]), [.008, .015, .009], 'side', .002, true);
      }
      for (const x of [-.187, .584]) {
        const at: V = [x, .814, -.401];
        p.lathe('interior', 'interior', at, axis, [[-.118, .046], [.006, .046], [.009, .038]], 24, hide('edge'));
        c.vent(at, .067, .065, 4);
      }
      // A wedge of cherry pie on a saucer. The fluted crust sits proud of the filling.
      const plate: V = [.112, .893, -.52];
      p.lathe('interior', 'interior', plate, Y, [[-.071, .044], [-.026, .037], [-.005, .053], [0, .067], [.009, .067], [.005, .001]], 21, hide('side'));
      const slice = (u: number, v: number, y: number) => plus(plate, [-.047 + .099 * u, y, .039 * v * u]);
      for (const s of sides) p.skin('interior', 'interior', [.01, 1], [.008, .044], (u, h) => slice(u, s, h), [0, 0, s], dye(5));
      p.skin('interior', 'interior', [.01, 1], [-1, 1], (u, v) => slice(u, v, .044), Y, dye(1));
      for (const t of [.27, .55, .8]) c.pad(slice(t, 0, .047), [.009, .006, .081 * t], 3, .002);
      for (const s of sides) p.skin('interior', 'interior', [.067, 1], [.29, .52],
        (u, v) => slice(u, s * v, .051), Y, dye(2));
      for (let i = -3; i <= 3; i++) p.lathe('interior', 'interior', slice(1, i / 3, .03), Y,
        [[-.022, .009], [.018, .01], [.023, .005], [.023, .001]], 8, dye(3));
    },
  },
  id: 'shortcrust', nose: -2.083, screen: -.871, brow: -.389, peak: 1.673, tail: 1.981,
  waist: z => .98 + .028 * z - .223 * max(0, -z - 1.169) ** 2 + .038 * max(0, z - .978) ** 2,
  roof: z => 1.48 - .045 * (z - .616) ** 2, crown: .652, pillar: [.193, .151],
  jamb: .175, level: true, back: .949, base: .201, gap: .054, spokes: 9, wheelFace: dark, rise: .062, inset: .187, seams: [.54, .607], cladding: true,
  head: [.581, .771, -2.045], brake: [.639, .845, 1.904], pods: [[.163, .673, -2.232], [.369, .673, -2.214]],
  podShell: chrome, mirrorInk: 1, plate: 'KM13  TPN', legend: '1.6    •    TURBO',
  finish(p, car) {
    const out = mul(Z, -1), chin = 'bumper_F';
    rack(p, car, -.154, 1.458, .541, .062, .016);
    podRail(p, car);
    p.skin(body, chrome, steps(14, -.513, .513), 3, (x, v) => car.nose(x, .714 + .098 * v - .087 * x * x, .018), out);
    intake(p, body, (x, v) => car.nose(x * .498, .727 + .073 * v - .022 * x * x, .025), 1, dark, .009);
    enamel(p, car, .761, .107, .04);
    intake(p, chin, (x, v) => car.nose(x * (.446 + .056 * v), .277 + .202 * v, .036), 4, chrome, .024);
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
        for (const [i, m] of [black, chrome, f < 0 ? dark : 'lamp_tail'].entries()) {
          const radii = [[1.154, .988], [1.015, .881], [.903, .657, .009]][i];
          p.skin(lamps, m, angles, radii, (a, r) => at(a, r, .014 + i * .008), mul(Z, f));
        }
      }
      // Polished hoops round the main beam and the matching stop light.
      const head = car.nose(s * .686, .743, .059), tilt: V = [s * .23, 0, -1];
      bowl(p, head, tilt, .086);
      if (p.lod < 2) p.lathe(lamps, 'lamp_head', head, tilt, [[.001, .094], [.006, .092], [.007, .087]], 26);
      car.lens(p, -1, s, .806, .887, () => .723, () => .039, 'lamp_indicator', .046, 4);
      bowl(p, car.nose(s * .742, .384, .048), [s * .269, 0, -1], .063, 'lamp_reflector', chin);
      const stop = car.tail(s * .787, .884, .062), back: V = [s * .367, 0, 1];
      bowl(p, stop, back, .078, 'lamp_brake');
      if (p.lod < 2) p.lathe(lamps, dark, stop, back, [[.018, .031], [.019, .026], [.013, .023]], 20);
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
      if (!p.lod) bonnetStrip(p, car, s, dark, [.59, .226], [.571, .781]);
    }
    p.box('bootlid', chrome, [0, .912, 1.984], [.708, .044, .039], .016);
  },
});
