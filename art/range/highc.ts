/** Small hardtop, big engine room. Follow the corners all the way round to the second projector. */
import { hide } from './cabin.ts';
import { type V, Y, Z, mul, plus, steps } from './press.ts';
import { body, black, chrome, dark, lamps, sides } from './touring.ts';
import { Coupe } from './coupe.ts';
import { wire, fittings } from './sport.ts';

const { sin, PI, max, abs, sqrt, exp } = Math;
const swell = (q: number) => exp(-q * q);
await new Coupe({
  cabin: {
    colours: {
      pad: '#1b1e2c', fascia: '#343950', edge: '#ffd124', roof: '#1f2031', seat: '#987128', side: '#202432',
      rim: '#20222a', glove: '#ffca26', stitch: '#f6c01b', suit: '#28385d', belt: '#ffe578',
    },
    wheel: { radius: .17, grip: .0175, spokes: [-8, 188, 270], hub: .061, depth: -.212, grips: 'side', band: .052 },
    clocks: { revs: [.278, .844, -.395, .046], speed: [.393, .844, -.395, .046], ink: '#ff912b', ground: '#090b12',
      needle: '#fff4ac', ring: false, trip: 'bars' },
    mirror: [.074, 1.225, -.309], roof: [.042, 1.327, -.129], width: .184, head: 1.064,
    post: [[.523, 1.213, -.095], [.666, .905, -.544]], card: [.704, .915], outlets: .34,
    board(c) {
      const brow: V[] = steps(c.p.count(18, 6, 4), -1, 1).map(t =>
        [.335 + .216 * t, .947 - .083 * t * t, -.453 + .027 * t * t]);
      c.shelf([[-.701, .86, -.481], [-.131, .866, -.472], [.064, .88, -.437], ...brow,
        [.678, .852, -.471]], .483, 'pad', 'fascia', .026);
      c.pad([.335, .851, -.456], [.317, .16, .086], 0, .032, true);
      c.clock('rpm', null); c.clock('speed', null);
    },
    details(c) {
      const { p, d } = c;
      // Mark each thousand with a tall lamp. The two live pointers sit below the arc.
      const point = (x: number, h: number): V => {
        const y = .9 - .03 * x * x + h;
        return [.335 + x * .114, y, -.392 - .404 * (y - .847)];
      };
      for (let i = 0; i <= 40; i++) {
        const t = (i - 20) / 20;
        p.skin('interior', 'dash', [-.018, .018], [0, i % 4 ? .006 : .011], (u, v) => point(t + u, v), Z,
          () => [(i < 36 ? 224 : 160) / 1024, .97]);
      }
      // Starter on the near ear of the instrument hood, with a deep ring round it.
      c.pad([-.007, .84, -.442], [.292, .132, .072], 'pad', .025, true);
      c.trip([-.006, .861, -.398], .115, 0);
      const start: V = [-.109, .862, -.417], axis: V = [.38, .34, 1];
      p.lathe('interior', 'interior', start, axis, [[-.049, .036], [.005, .036], [.01, .03], [.009, .026]], 26, hide(4));
      p.lathe('interior', 'interior', start, axis, [[0, .028], [.014, .026], [.018, .023], [.019, .001]], 26, hide(1));
      c.vent([.582, .816, -.414], .107, .058, 5);
      c.pad([.584, .855, -.423], [.145, .006, .028], 'edge');
      // A tuning fork on a loop of cord. Keep an air gap between the two tines.
      const fork = 'wobble_fork', hook = plus(d.mirror, [-.034, -.027, .003]);
      p.node(fork, hook);
      p.lathe(fork, 'interior', hook, Y, [[-.026, .002], [0, .002]], 6, hide('edge'));
      p.lathe(fork, 'interior', hook, Y, [[-.066, .005], [-.032, .005], [-.03, .009], [-.023, .009], [-.022, .001]], 10, hide(6));
      p.box(fork, 'interior', plus(hook, Y, -.067), [.044, .012, .011], .004, hide(6));
      for (const s of sides) {
        const base = plus(hook, [.017 * s, -.062, 0]);
        p.lathe(fork, 'interior', base, Y, [[-.06, .001], [-.059, .005], [0, .005]], 8, hide(6));
        p.lathe(fork, 'interior', base, Y, [[-.052, .0055], [-.045, .0055]], 8, hide('edge'));
      }
    },
  },
  id: 'highc', nose: -2.089, tail: 2.046, inset: .205, screen: -.496, brow: .117, peak: .712, heel: 1.215,
  waist: z => .832 + .034 * z + .039 * swell((z - 1.219) / .614) + .046 * swell((z + 1.23) / .461)
    - .357 * max(0, -z - 1.293) ** 2 - .231 * max(0, z - 1.521) ** 2,
  roof: z => 1.201 - .27 * (z - .423) ** 2, crown: .557, camber: .084, bow: .101, pillar: [.284, .107],
  width: z => .794 - .088 * max(0, abs(z) - 1.12) ** 2,
  flare: (z, h) => (.057 * swell((abs(z) - 1.212) / .663) + .017 * swell((h - .151) / .029)) * (1 - exp(-16 * h)),
  jamb: .734, base: .168, gap: .065, spokes: 5, vane: .062, dish: .031, sweep: .26,
  projector: true, mirrors: 'swept', rise: .034, seams: [.465, .56],
  bonnet: (u, t) => (1 - u ** 4) * (.034 + .007 * t + sin(t * PI) * (.059 * swell(u / .467) - .019 * swell((abs(u) - .6) / .148))),
  repeater: [.724, -.66], deck: u => .041 * (1 - u ** 4),
  wheels: { works: [.101, .114, .137, .266, .54], road: [.361, .39, .412, .294, .76] },
  head: [.493, .585, -2.094], brake: [.586, .725, 2.008], pods: [],
  plate: 'H  90  C', legend: '2.0    •    SIX SPEED',
  finish(p, car) {
    const n = p.count(19, 11, 7);
    for (const s of sides) {
      const eye = (u: number) => .552 + .079 * u;
      const oval = (u: number) => sqrt(max(.003, 4 * u * (1 - u)));
      const cells = p.count(28, 14, 6);
      car.lens(p, -1, s, .506, .976, eye, u => .104 * oval(u), black, .014, cells);
      for (const [x, y, z, r] of [[.493, .585, -2.094, .071], [.632, .609, -2.021, .052]]) {
        car.light(p, [s * x, y, z], r, [s * .441, .087, -.895]);
      }
      // Return the swept cover to the recess so the body colour cannot show
      // between the projector and the edge of the glass from the side.
      if (p.lod < 2) for (const q of sides)
        p.skin(lamps, black, cells, [0, .86, 1], (u, t) => car.nose(s * (.506 + .47 * u + t * (.021 - .04 * u)),
          eye(u) + q * (.104 - .006 * t) * oval(u), .014 + .064 * t), [s * .38, q, -.69]);
      car.lens(p, -1, s, .527, .957, eye, u => .098 * oval(u), 'lamp_glass', .078, cells);
      if (p.lod < 2) {
        // A polished eyebrow follows the upper edge of the two projectors.
        p.skin(lamps, chrome, steps(n, .07, .964), [.875, .936], (u, v) =>
          car.nose(s * (.506 + .47 * u), eye(u) + .104 * v * oval(u), .057), [s * .42, .31, -1]);
        p.skin(lamps, black, steps(n, .08, .942), [-1, 1], (u, v) =>
          car.tail(s * (.442 + .513 * u), .712 + .028 * u + .094 * oval(u) + .003 * v, .022), [s * .36, .45, 1]);
      }
      car.lens(p, -1, s, .831, .963, u => .503 + .035 * u, u => .017 * oval(u), 'lamp_indicator', .048);
      car.lens(p, 1, s, .442, .955, u => .712 + .028 * u, u => .097 * oval(u), black, .012, cells);
      car.lens(p, 1, s, .457, .943, u => .712 + .028 * u, u => .087 * oval(u), 'lamp_tail', .026, cells);
      for (const [u, r, mat] of [[.57, .036, 'lamp_reverse'], [.748, .067, 'lamp_brake'], [.883, .024, 'lamp_indicator']] as const) {
        const at = car.face(1, s * u, .727, .049), d: V = [.42 * s, 0, .908];
        p.lathe(lamps, chrome, at, d, [[-.041, r], [.004, r], [.007, r * .87]], n);
        p.lathe(lamps, mat, at, d, [[.006, r * .903], [.013, r * .41], [.015, .001]], n);
        if (!p.lod) {
          p.lathe(lamps, 'lamp_glass', at, d, [[.008, r * .903], [.017, r * .62], [.02, .001]], n);
          p.lathe(lamps, dark, at, d, [[.011, r * .69], [.012, r * .635]], n);
        }
      }
      p.box(body, dark, [s * .791, .194, .076], [.073, .055, 1.591], .019);
      const vent = (u: number, v: number) => {
        const z = -.77 + u * .079 + v * .083;
        return plus(car.flank(s, z, .483 + v * .179), [s * .009, 0, 0]);
      };
      p.skin(body, fittings, 2, 4, vent, [s, 0, 0], wire(.564, true));
      for (let j = 0; j < 3; j++) p.tube(body, chrome, vent(0, .17 + .294 * j), vent(1, .17 + .294 * j), .005, 5);
      if (!p.lod) {
        // A metallic strip set into the top face of each sill.
        p.box(body, chrome, [s * .829, .205, .076], [.004, .009, 1.449], .002);
        for (const t of [0, 1]) p.tube(body, dark, vent(t, 0), vent(t, 1), .008, 5);
      }
    }
    // The chin curls round the wide, shallow radiator mouth below the number.
    const mouth = (u: number, v: number) => car.face(-1, .723 * u,
      .252 + .02 * u * u + .064 * v * sqrt(max(.001, 1 - u ** 6)), .051 + .013 * (1 - v * v));
    p.skin('bumper_F', fittings, steps(n, -1, 1), [-1, -.69, .69, 1], mouth, mul(Z, -1), wire(.25), .74);
    for (const s of sides) p.skin('bumper_F', dark, steps(n, -1, 1), [0, 1], (u, v) =>
      plus(mouth(u, s), [0, .012 * s, -.008], v), [0, -s, -1]);
    for (const v of [-.52, 0, .52]) p.skin('bumper_F', dark, steps(n, -.976, .976), 1,
      (u, t) => plus(mouth(u, v), [0, .008 * (t - .5), -.007]), mul(Z, -1));
    car.badge(p, .533, .024, .074);
    for (const t of [.013, .979]) p.skin(body, black, steps(n, -1, 1), 1,
      (u, v) => plus(car.roof(u, t + v * .011), Y, .004), Y);
    const lip = (u: number, t: number) => plus(car.deck(.951 * u, .917 + t * .077), [0, .044 * t, .032 * t]);
    p.node('wing', lip(0, 1));
    p.skin('wing', dark, steps(n, -1, 1), 1, lip, Y);
    p.skin('wing', black, steps(n, -1, 1), 1, (u, v) => plus(lip(u, 1), [0, -.058, -.021], v), Z);
    car.grille(p, 1, 'bumper_R', -.471, .471, .187, .074, 2, .046);
    // The single large finisher sits inside a black oval in the valance.
    const pipe = car.spec.pipes[0] as V;
    p.lathe('underbody', dark, pipe, Z, [[-.173, .073], [-.027, .079], [-.021, .059]], n);
    p.lathe('underbody', chrome, pipe, Z, [[-.031, .056], [.007, .056], [.012, .051], [.008, .039]], n);
    if (!p.lod) p.tube('underbody', black, plus(pipe, Z, .003), plus(pipe, Z, .005), .039, 18, true);
  },
}).build();
