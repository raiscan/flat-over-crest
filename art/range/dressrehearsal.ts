/** A deep sill over a flat battery, a short bonnet and a double step above the glass. */
import { make, sides, body, black, dark, chrome } from './touring.ts';
import { enamel, guide, intake } from './coach.ts';
import { hide } from './cabin.ts';
import { type V, X, Y, Z, mix, mul, plus, steps } from './press.ts';

const { max } = Math;

await make({
  cabin: {
    colours: {
      pad: '#282c42', fascia: '#a4b6df', edge: '#ff582d', roof: '#555d7e', seat: '#909fc5', side: '#343c5a',
      rim: '#23263c', glove: '#d9e3f6', stitch: '#fb5c32', suit: '#435984', belt: '#ff5127',
    },
    wheel: { radius: .164, grip: .018, spokes: [0, 180, 225, 315], hub: .066, flat: .87, band: .044, depth: -.214 },
    clocks: { revs: [.275, .85, -.417, .049], speed: [.395, .85, -.417, .049], ink: '#a5daff', ground: '#091328',
      needle: '#fff1e2', trip: 'bars', ring: false, small: 'motor' },
    outlets: .58, mirror: [.068, 1.229, -.361], roof: [.044, 1.328, -.248], width: .229, cage: .596, card: [.864, .866],
    board(c) {
      // A fold runs under both displays, then rises into the side vents.
      c.shelf([[-.69, .852, -.417], [-.56, .839, -.521], [-.34, .815, -.548],
        [.516, .815, -.548], [.629, .847, -.469], [.69, .85, -.417]], .578, 'pad', 'fascia', .017);
      c.pad([.335, .85, -.442], [.332, .142, .041], 'fascia', .014, true);
      c.clock('rpm', null); c.clock('speed', null);
    },
    details(c) {
      const { p } = c;
      for (const x of [-.008, .335]) {
        if (x < 0) c.pad([x, .85, -.442], [.332, .142, .041], 'fascia', .014, true);
        c.pad([x, .85, -.422], [.308, .121, .007], 0, .003, true);
        c.pad([x, .781, -.403], [.264, .018, .102], 'side', .008);
        c.pad([x, .775, -.347], [.236, .004, .006], 'edge');
      }
      c.trip([-.078, .857, -.419], .134, 0, false);
      c.panel([.041, .876, -.428], .046, .073, [769, 0, 254, 464]);
      c.vent([.582, .801, -.4], .112, .053, 3);
      c.vent([-.365, .793, -.448], .301, .043, 3);
      // A slim bank of four switches on each spoke.
      for (const s of sides) for (const i of [-1, 1]) for (const j of [-1, 1])
        p.box('steering_wheel', 'interior', plus(p.node('steering_wheel').translation, [s * (.097 + .009 * i), j * .009, 0]),
          [.014, .014, .01], .003, hide(i === j ? 'edge' : 'seat'));
      // Stripes on the hinged clapstick meet their partners on the slate.
      const at: V = [-.094, .934, -.422], slate = 'interior', stick = 'wobble_clap', w = .102;
      c.pad(plus(at, Y, -.017), [.077, .013, .064], 'side', .006);
      c.pad(at, [w, .062, .009], 0, .004);
      const hinge = plus(at, [-w / 2, .037, 0]);
      p.node(stick, hinge);
      for (const [node, angle, height] of [[slate, 0, -.012], [stick, .158, 0]] as const) {
        const a: V = [Math.cos(angle), Math.sin(angle), 0], b: V = [-a[1], a[0], 0];
        const edge = (u: number, v: number) => plus(plus(hinge, a, u), b, height + v);
        p.box(node, slate, edge(w / 2, 0), [w, .012, .012], 0, hide(0), [a, b, Z]);
        for (let i = 0; i < 5; i++) p.skin(node, slate, 1, 1, (u, v) =>
          plus(edge(.004 + .02 * i + u * .01 + (node === stick ? v : 1 - v) * .007, (v - .5) * .012), Z, .0065), Z, hide(6));
      }
      for (const y of [-.019, -.006, .007]) c.pad(plus(at, [0, y, .005]), [.095, .002, .001], 2);
      c.pad(plus(at, [.014, -.006, .005]), [.002, .029, .001], 2);
    },
  },
  id: 'dressrehearsal', nose: -2.319, screen: -1.108, brow: -.381, peak: 1.428, tail: 2.396,
  waist: z => 1.003 + .039 * z - .132 * max(0, -z - 1.092) - .062 * max(0, z - 1.491),
  roof: z => 1.516 - .044 * (z - .474) ** 2, crown: .724, pillar: [.434, .237],
  jamb: .196, back: 1.015, base: .208, gap: .055, spokes: 7, dish: .039, vane: .056, sweep: .39, floor: 4.235,
  rise: .026, inset: .142, seams: [.537, .515],
  head: [.624, .735, -2.321], brake: [.708, .918, 2.387], pods: [],
  mirrorInk: 2, plate: 'BN74  ONW', legend: '84 kWh    •    FOUR',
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
    // A felt insert above the demisters follows the facets of the scuttle.
    if (!p.lod) {
      const shelf = (u: number, v: number) =>
        plus(mix(car.lid(u, 1), [u * .708, .841 + car.spec.eye[1] - 1.075, -.604], v), Y, .003);
      const width = steps(8, -.8, .8);
      p.skin(body, 'interior', width, [.704, .935], shelf, Y, hide('side'));
      p.skin(body, 'interior', width, [.935, .948], shelf, Y, hide('seat'));
    }
    const out = mul(Z, -1), span = steps(p.count(24, 12, 8), -1, 1);
    // A recess across the nose and two folded strips, each turning back at the inner end.
    p.skin(body, black, span, [.576, .675, .777], (u, y) => car.nose(u * .99, y + .021 * u ** 2, .017), out);
    // A satin bridge links the black masks, with the maker's enamel proud of the upper crease.
    p.skin(body, dark, span, [.597, .619, .633], (u, y) => car.nose(.434 * u, y + .019 * u * u, .025 - .009 * u ** 4), out);
    enamel(p, car, .684, .094, .045);
    for (const f of sides) {
      const bumper = f < 0 ? 'bumper_F' : 'bumper_R';
      const apron = (u: number, v: number) => car.face(f, u, .211 + v * (.14 + .114 * u ** 4), .041 - .017 * u ** 6);
      p.skin(bumper, black, span, [0, .13, .93, 1], apron, mul(Z, f));
      p.skin(bumper, dark, span, [.036, .145], (u, v) => plus(apron(u, v), Z, f * .006), mul(Z, f));
      for (const s of sides) {
        const lip = f < 0 ? .704 : .917;
        const fold = (u: number) => lip + (f < 0 ? 1 : -1) * (.032 * u - .076 * max(0, 1 - 5 * u));
        car.lens(p, f, s, .398, .993, fold, u => .081 - .029 * u, black, .024);
        guide(p, car, f, s, .414, .982, fold, () => .024, .039, f < 0 ? 7 : 11);
        car.lens(p, f, s, .53, .922, u => fold(.2 + .68 * u) - .048, () => .011, f < 0 ? chrome : 'lamp_tail', .037, 5);
        car.lens(p, f, s, .944, .984, u => fold(.934 + u * .066) - .043, () => .017, 'lamp_indicator', .039, 2);
      }
    }
    intake(p, 'bumper_F', (u, v) => car.nose(u * (.534 - .042 * v), .25 + .089 * v, .047), 1, dark, .019);
    for (const s of sides) {
      // The upper half of the intake is blanked off, the lower half feeds the brakes.
      const vent = (u: number, v: number) => car.nose(s * (.589 + .347 * u + .014 * v), .25 + (.192 + .075 * u) * v, .049);
      intake(p, 'bumper_F', (u, v) => vent(.5 + .5 * u, v), 0, dark, .02);
      p.skin('bumper_F', dark, 6, [.61, .91], (u, v) => plus(vent(.074 + .812 * u, v), Z, -.005), out);
      if (p.lod < 2) for (const u of steps(4, .12, .842))
        p.skin('bumper_F', black, [-.029, -.012, .012, .029], [.064, .973], (t, v) =>
          plus(vent(u + t + .065 * v, v), Z, -.027 + 23 * t * t), out);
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
