/** Hollbach Luggage Tag. A low five-door with a long nose and two pencil slots in each corner. */
import { dye } from './cabin.ts';
import { X, Z, mul, plus, steps } from './press.ts';
import { make, sides, body, lamps, black, chrome, dark } from './touring.ts';
import { bowl, enamel, intake, rack, sealed } from './coach.ts';

const { sin, PI, max } = Math;
await make({
  cabin: {
    colours: {
      pad: '#1b2330', fascia: '#0f3e6a', edge: '#62c9d7', roof: '#777e91', seat: '#35629c', side: '#2b3447',
      rim: '#181e28', glove: '#225dab', stitch: '#67d0e8', suit: '#1c325d', belt: '#57c3d9',
    },
    wheel: { radius: .164, grip: .018, spokes: [15, 165, 268], hub: .047, metal: true, band: .034, depth: -.215 },
    clocks: { revs: [.274, .861, -.394, .051], speed: [.396, .861, -.394, .051], ink: '#172130', ground: '#eeeef1',
      needle: '#d22321', trip: 'drums', gauges: ['volts', 'water', 'oil'] },
    mirror: [.055, 1.231, -.392], roof: [.027, 1.293, -.186], width: .219, pull: true, card: [.738, .839], outlets: .246,
    board(c) {
      c.shelf([[-.717, .812, -.5], [-.163, .837, -.457], [-.127, .92, -.479], [.115, .92, -.479],
        [.169, .873, -.483], [.219, .935, -.49], [.405, .944, -.492], [.477, .915, -.507],
        [.546, .834, -.497], [.704, .81, -.49]], .511, 'pad', 'side', .038);
      c.pad([.331, .851, -.461], [.32, .155, .094], 'pad', .04, true);
      c.clock('rpm', 0); c.clock('speed', 0);
    },
    details(c) {
      const { p, d } = c;
      c.pad([-.008, .85, -.471], [.254, .172, .081], 'fascia', .012, true);
      for (let i = 0; i < 3; i++) c.dial([-.088 + i * .081, .904, -.411], .033, [768, 256 * i, 256]);
      c.trip([-.021, .828, -.391], .112, 'pad');
      for (const x of [-.116, .08]) c.knob([x, .827, -.397], .015, 1);
      c.vent([.596, .817, -.446], .117, .067, 6);
      // A buff label with two clipped corners, a reinforced eye and the bars from the left luggage office.
      const name = 'wobble_tag', knot = plus(d.mirror, [-.031, -.018, .003]);
      p.node(name, knot);
      const pt = (x: number, y: number, z = 0) => plus(knot, [x + y * .16, -.049 - y * .83, z - .23 * x]);
      for (const s of sides) p.tube(name, 'trim', plus(knot, [s * .011, 0, 0]), pt(s * .003, .008), .0016, 5);
      p.skin(name, 'interior', [-1, 1], [0, .013, .084], (u, v) => pt((v ? .028 : .014) * u, v), Z, dye(3));
      p.tube(name, 'metal_bright', pt(0, .009), pt(0, .009, .002), .006, 10, true);
      p.tube(name, 'trim', pt(0, .009, .002), pt(0, .009, .003), .0029, 7, true);
      const strip = (l: number, r: number, y: number, h: number, ink: number) =>
        p.skin(name, 'interior', [l, r], [y, y + h], (u, v) => pt(u, v, ink === 0 ? .002 : .001), Z, dye(ink));
      strip(-.028, .028, .021, .014, 1); strip(-.024, .024, .043, .035, 2);
      for (let i = 0; i < 9; i++) strip(-.022 + .005 * i, -.021 + .005 * i + (i % 3) * .0012, .048, .023, 0);
    },
  },
  id: 'luggage', nose: -2.286, screen: -.767, brow: -.136, peak: 1.626, tail: 2.187,
  waist: z => .837 + .032 * z - .147 * max(0, -z - 1.276) ** 2 - .029 * max(0, z - 1.243) ** 2,
  roof: z => 1.313 - .048 * (z - .635) ** 2, crown: .61, pillar: [.254, .125],
  jamb: .193, level: true, back: 1.038, base: .152, gap: .041, spokes: 5, vane: .062, dish: .052, wheelLip: chrome, rise: .047, inset: .208, seams: [.471, .515],
  head: [.528, .6, -2.237], brake: [.591, .768, 2.108], pods: [],
  mirrorInk: 1, plate: 'M95  HLB', legend: '2.2 L    •    FIVE',
  finish(p, car) {
    const out = mul(Z, -1), chin = 'bumper_F';
    rack(p, car, .01, 1.514, .5, .052, .014);
    const grille = (u: number, v: number, d: number) => car.nose((u - .5) * (.699 + .128 * v), .493 + v * .18, d);
    p.skin(body, chrome, 12, 4, (u, v) => grille(u, v, .012), out);
    intake(p, body, (u, v) => grille(.5 + .479 * u, .048 + .895 * v, .018), 0, dark, .011);
    for (const t of steps(p.count(13, 8, 5), .063, .92))
      p.skin(body, dark, [-.017, -.008, .008, .017], [.076, .927], (u, v) => grille(t + u, v, .039 - 44 * u * u), out);
    enamel(p, car, .586, .091, .047);
    intake(p, chin, (u, v) => car.nose(u * (.47 - .037 * v), .193 + .123 * v, .031), 2, dark, .019);
    p.skin(chin, dark, steps(14, -.96, .96), [.15, .171], (u, y) => car.nose(u, y + .035 * u ** 6, .031), out);
    for (const s of sides) {
      const mid = (u: number) => .607 + .034 * u - .043 * u ** 3, half = (u: number) => .082 - .029 * u ** 3;
      car.lens(p, -1, s, .411, .998, mid, u => half(u) + .01, black, .008);
      car.lens(p, -1, s, .428, .988, mid, half, chrome, .017);
      car.lens(p, -1, s, .441, .883, mid, u => half(u) - .009, dark, .021);
      sealed(p, car, s, .452, .59, () => .612, .054, .034);
      car.lens(p, -1, s, .895, .981, () => .603, () => .05, 'lamp_indicator', .03, 4);
      bowl(p, car.nose(s * .705, .61, .058), [s * .32, 0, -1], .066);
      if (!p.lod) car.lens(p, -1, s, .445, .883, mid, u => half(u) - .008, 'lamp_glass', .069);
      for (const y of [.245, .34]) {
        const row = (u: number, v: number, depth: number) => car.nose(s * (.506 + .42 * u), y + .026 * u + .053 * v, depth);
        intake(p, chin, (u, v) => row(.5 + .5 * u, v, .038), 0, dark, .012);
        p.skin(chin, 'lamp_reflector', 6, 1, (u, v) => row(.18 + .74 * u, .7 + .23 * v, .051), out);
      }
      // A broad red brow over a pair of smaller lamps.
      car.lens(p, 1, s, .538, .997, () => .714, () => .13, black, .011);
      car.lens(p, 1, s, .565, .991, u => .772 - .022 * u, u => .061 + .009 * sin(PI * u), 'lamp_brake', .023);
      for (const [i, m] of ['lamp_reverse', 'lamp_tail', 'lamp_indicator'].entries()) {
        const x = .561 + i * .143;
        car.lens(p, 1, s, x, x + .136, () => .646, () => .043, m, .025, 5);
      }
      if (!p.lod) for (const y of [.736, .76, .784, .808])
        p.skin(lamps, 'lamp_glass', 8, 1, (u, v) => car.tail(s * (.581 + .394 * u), y + v * .004 - .023 * u, .035), Z);
      // The blade on the side turns up just ahead of each back wheel.
      p.skin(body, dark, steps(12, -.901, .898), [.201, .235], (z, h) =>
        plus(car.flank(s, z, h + .071 * (z / .902) ** 10), X, s * .072), mul(X, s));
    }
    p.box('bootlid', black, [0, .836, 2.181], [.747, .046, .022], .008);
    p.box('bootlid', chrome, [0, .841, 2.194], [.672, .016, .013], .005);
    const pipe = plus(car.spec.pipes[0] as [number, number, number], X, .095);
    p.lathe('underbody', chrome, pipe, out, [[0, .037], [.01, .043], [.054, .041], [.1, .034]], p.count(18, 10, 7));
    p.tube('underbody', black, pipe, plus(pipe, Z, -.025), .032, 10, true);
  },
});
