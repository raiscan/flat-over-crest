/** A four-door cab, two air boxes and a short bed. The ribs in the tailgate go with the lid. */
import { hide } from './cabin.ts';
import { type V, X, Y, Z, mul, plus, steps } from './press.ts';
import { body, black, dark, chrome, sides, paint } from './touring.ts';
import { Coupe } from './coupe.ts';
import { plan, clamp, wire, fittings } from './sport.ts';

const { abs, exp, max, sin, PI } = Math;
const ridge = (u: number) => exp(-23 * u * u);
await new Coupe({
  cabin: {
    colours: {
      pad: '#382224', fascia: '#7a4228', edge: '#efba63', roof: '#77604e', seat: '#b98259', side: '#612d26',
      rim: '#713719', glove: '#93371f', stitch: '#ffd89b', suit: '#502125', belt: '#e7b87c',
    },
    wheel: { radius: .184, grip: .0155, spokes: [7, 173, 228, 312], hub: .065, depth: -.203, grips: 'pad' },
    clocks: { revs: [.265, .861, -.396, .052], speed: [.403, .861, -.396, .052], ink: '#ffe9b7', ground: '#171514',
      needle: '#f86926', trip: 'drums', small: 'terrain' },
    mirror: [.041, 1.298, -.461], roof: [.026, 1.424, -.582], width: .238, outlets: .53, head: 1.132,
    post: [[.645, 1.316, -.597], [.749, .793, -.815]], card: [.707, .808],
    board(c) {
      // The leather follows the great transmission tunnel all the way up between the seats.
      c.shelf([[-.708, .816, -.496], [-.207, .816, -.496], [-.154, .941, -.473], [.47, .941, -.473],
        [.515, .827, -.496], [.711, .827, -.496]], .414, 'pad', 'side', .029);
      c.pad([0, .569, -.152], [.299, .333, .92], 'side', .036);
      c.pad([0, .79, -.47], [.318, .303, .111], 'side', .027, true);
      c.pad([.338, .836, -.456], [.312, .181, .083], 'fascia', .012, true);
      c.clock('rpm'); c.clock('speed');
    },
    details(c) {
      const { p, d } = c;
      c.pad([.003, .851, -.43], [.266, .173, .055], 'fascia', .014, true);
      // Run the grain through both cuts of walnut before fitting the gauges.
      for (const [x, y, z, span] of [[.338, .836, -.409, .283], [.003, .851, -.398, .242]]) {
        for (const h of [-.055, -.022, .008, .042, .055]) p.skin('interior', 'interior', 19, 1, (u, v) => {
          const t = h + .002 * v + .004 * sin(28 * h + 12 * u) + .002 * sin(20 * u);
          return [x + (u - .5) * span, y + t, z - .404 * t];
        }, Z, hide('rim'));
      }
      for (const i of [0, 1, 2]) c.dial([-.078 + .081 * i, .902, -.408], .03, [768, 256 * i, 256], 'edge');
      c.trip([-.044, .836, -.384], .123, 'rim');
      for (const x of [.048, .095]) c.knob([x, .832, -.388], .018, 0);
      for (const y of [.787, .923]) {
        const z = -.396 - (y - .851) * .405;
        c.pad([.009, y, z], [.26, .003, .004], 'edge', 0, true);
        c.pad([.328, y - .012, z - .01], [.29, .003, .004], 'edge', 0, true);
      }
      c.vent([.591, .793, -.451], .17, .076, 5);
      // A short coat on a brass hanger. The lapels overlap above two rows of buttons.
      const coat = 'wobble_coat', hook = plus(d.mirror, [-.05, -.027, .005]);
      p.node(coat, hook);
      const at = (x: number, y: number, z = 0): V => plus(hook, [.88 * x + .47 * z, -y, -.47 * x + .88 * z]);
      const bar = (a: V, b: V) => p.lathe(coat, 'interior', a, plus(b, a, -1), [[0, .002], [Math.hypot(...plus(b, a, -1)), .002]], 6, hide('edge'));
      bar(hook, at(0, .024));
      const rows = [[.032, .011], [.042, .029], [.083, .021], [.128, .029]];
      for (const s of sides) {
        bar(at(0, .023), at(s * .036, .044));
        p.skin(coat, 'interior', [-1, 0, 1], [0, 1, 2, 3], (u, i) => at(u * rows[i][1], rows[i][0], s * (.012 - .006 * u * u)),
          mul(Z, s), hide('seat'));
        p.lathe(coat, 'interior', at(s * .026, .041), [.18 * s, -1, -.1 * s],
          [[0, .005], [.009, .011], [.059, .008], [.06, .001]], 8, hide('seat'));
        p.skin(coat, 'interior', [0, 1], [0, 1], (u, v) => at(s * (.016 * (1 - v) + (u - .5) * .011), .035 + v * .035 + .006 * u, .013),
          Z, hide('pad'));
        for (const y of [.077, .091, .105]) p.lathe(coat, 'interior', at(.008 * s, y, .012), Z,
          [[0, .003], [.003, .003], [.003, .001]], 7, hide('rim'));
      }
    },
  },
  id: 'soprabito', nose: -2.384, tail: 2.516, inset: .109, screen: -.923, brow: -.614, peak: 1.133, heel: 1.261,
  waist: z => 1.198 + .02 * z - .076 * max(0, -z - 1.38) ** 2,
  roof: z => 1.771 - .021 * (z - .31) ** 2, crown: .713, camber: .079, bow: .029, pillar: [.143, .131],
  width: z => .903 - .021 * max(0, abs(z) - 1.61),
  flare: (z, h) => clamp(h * 8.4) * .087 * clamp((abs(z) - .811) / .228),
  jamb: .193, back: .934, base: .322, gap: .084, spokes: 8, vane: .066, dish: .038, wheelLip: chrome,
  brightwork: true, mirrors: 'tall', rise: .081, seams: [.647, .669],
  bonnet: (u, t) => (1 - u ** 4) * (.081 - .031 * t + ridge(u) * (.064 * sin(PI * t) + .021 * t)),
  repeater: [.914, -1.056], deck: u => .041 * (1 - u ** 4),
  wheels: { works: [.301, .323, .342, .332, .46], road: [.289, .3, .315, .296, 1] },
  head: [.723, 1.016, -2.442], brake: [.789, .891, 2.484], pods: [], hub: .069,
  plate: 'V 12  DRY', legend: '5.2     •     4 × 4',
  finish(p, car) {
    car.grille(p, -1, body, -.581, .581, .71, .39, 5, .024);
    // A tall radiator behind a row of rolled stainless blades.
    const span = steps(p.count(24, 12, 7), -.586, .586);
    for (const y of [.708, 1.101])
      p.skin(body, chrome, span, [-1, 0, 1], (u, v) => car.nose(u, y + .013 * v, .063 - .015 * v ** 2), mul(Z, -1));
    for (const u of steps(16, -.567, .567)) p.skin(body, chrome, [-1, 0, 1], 2, (x, v) =>
      car.nose(u + .012 * x, .71 + .39 * v, .062 - .021 * x ** 2), mul(Z, -1));
    car.badge(p, 1.037, .074, .132);
    car.filler(p);
    car.grille(p, -1, 'bumper_F', -.532, .532, .331, .137, 3, .046);
    const u = steps(p.count(18, 12, 6), -.634, .634);
    for (let i = 0; i < 4; i++) {
      const z = .985 + i * .051;
      p.skin('bootlid', dark, u, 1, (x, t) => car.face(1, x, z + .024 * t, .012 + .026 * t), Z);
      p.skin('bootlid', black, u, 1, (x, t) => car.face(1, x, z + .027, .038 * t), Y);
    }
    const hoop = (x: number): V => [x * .824, 1.797, 1.434];
    p.tube(body, dark, hoop(-1), hoop(1), .047, 9, true);
    for (const s of sides) {
      // A flat shelf, two folded cheeks and a slotted mouth on each side of the rib.
      const air = (u: number, t: number) => plus(car.lid(s * (.407 + .311 * u), .294 + .481 * t), Y, .119 - .108 * t);
      p.skin('bonnet', paint, 6, 6, air, Y, plan);
      for (const u of [0, 1]) p.skin('bonnet', dark, 5, 1, (t, v) => plus(air(u, t), Y, -.15 * v), mul(X, s * (2 * u - 1)));
      p.skin('bonnet', fittings, 6, 1, (u, v) => plus(air(u, 0), Y, -.15 * v), mul(Z, -1), wire(1.22));
      for (const y of [-.04, -.078, -.115]) p.tube('bonnet', dark, plus(air(0, 0), Y, y), plus(air(1, 0), Y, y), .011, 5);
      p.box(body, black, [s * .722, .891, -2.348], [.267, .523, .117], .038);
      for (const [y, r, m] of [[1.016, .094, 'lamp_head'], [.835, .071, 'lamp_head'], [.706, .042, 'lamp_indicator']] as const)
        car.light(p, [s * .723, y, -2.442], r, [s * .049, .01, -.999], m);
      p.box('bumper_F', dark, [s * .612, .521, -2.364], [.697, .214, .191], .029);
      p.box('bumper_R', dark, [s * .677, .527, 2.453], [.565, .18, .185], .023);
      car.lens(p, 1, s, .711, .949, () => .918, () => .216, black, .023);
      for (const [m, y] of [['lamp_indicator', 1.057], ['lamp_brake', .945], ['lamp_tail', .848], ['lamp_reverse', .757]] as const)
        car.lens(p, 1, s, .731, .931, () => y, () => .039, m, .041, 6);
      p.box(body, dark, [s * .928, .308, -.007], [.133, .077, 1.917], .026);
      p.tube(body, chrome, [s * .974, .393, -.887], [s * .974, .393, .829], .023, 7);
      if (p.lod < 2) {
        // Step plates sit on brackets below each of the two doors.
        for (const z of [-.435, .462]) {
          p.box(body, chrome, [s * .968, .348, z], [.139, .016, .714], .007);
          for (const t of sides) p.box(body, dark, [s * .978, .368, z + .298 * t], [.033, .056, .039]);
          if (!p.lod) for (const dz of steps(14, -.321, .321))
            p.box(body, black, [s * .989, .357, z + dz], [.087, .006, .025]);
        }
        const latch = car.tail(s * .531, .851, .035);
        p.box('bootlid', dark, latch, [.093, .174, .054], .014);
        p.box('bootlid', chrome, plus(latch, Z, .031), [.051, .138, .023], .009);
        p.tube('bootlid', black, plus(latch, [-.044, .024, .05]), plus(latch, [.044, .024, .05]), .012, 9, true);
        for (const y of [.823, 1.056]) {
          const pivot: V = [s * .817, y, -2.408];
          p.tube(body, chrome, pivot, plus(pivot, Z, -.009), .011, 6, true);
        }
      }
      const base = car.deck(s * .905, .114);
      p.tube(body, dark, base, hoop(s), .048, 8, true);
      p.tube(body, dark, hoop(s), car.deck(s * .919, .799), .042, 8, true);
      p.tube(body, dark, base, car.deck(s * .916, .926), .036, 7);
      if (!p.lod) for (const t of [.181, .517, .826]) {
        const anchor = car.deck(s * .785, t);
        p.box(body, black, plus(anchor, Y, .008), [.076, .029, .123], .011);
        for (const dz of sides) p.tube(body, chrome, plus(anchor, Z, .041 * dz), plus(anchor, [0, .058, .027 * dz]), .009, 7);
        p.tube(body, chrome, plus(anchor, [0, .058, -.027]), plus(anchor, [0, .058, .027]), .009, 7);
      }
      // The broad faces of the mudguards turn in sharply under the doors.
      for (const f of sides) {
        const top = (a: number, v: number): V => {
          const z = f * (1.51 + a * .602), y = 1.011 - .101 * a ** 8;
          return plus(car.flank(s, z, y), [s * (.028 - .114 * v), .041 * v, 0]);
        };
        const stations = steps(p.count(14, 8, 5), -1, 1);
        p.skin(body, dark, stations, 1, top, Y);
        p.skin(body, black, stations, 1, (a, v) => plus(top(a, 0), Y, -.044 * v), mul(X, s));
      }
    }
    const cap = (u: number, v: number) => plus(car.deck(u, v), Y, .016);
    p.skin('bootlid', paint, steps(10, -.664, .664), 4, cap, Y, plan);
    for (const s of sides) p.tube('bootlid', black, cap(s * .647, .083), cap(s * .647, .997), .014, 6);
  },
}).build();
