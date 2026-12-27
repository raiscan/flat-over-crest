/** Small hardtop, big engine room. Follow the corners all the way round to the second projector. */
import { hide } from './cabin.ts';
import { type V, Y, Z, mul, plus, steps } from './press.ts';
import { body, black, chrome, dark, lamps, sides } from './touring.ts';
import { Coupe } from './coupe.ts';

const { sin, PI, max, abs, sqrt, exp } = Math;
const swell = (q: number) => exp(-q * q);
await new Coupe({
  cabin: {
    colours: {
      pad: '#1b1e2c', fascia: '#343950', edge: '#ffd124', roof: '#1f2031', seat: '#d69a1c', side: '#282e42',
      rim: '#20222a', glove: '#ffca26', stitch: '#f6c01b', suit: '#28385d', belt: '#ffe578',
    },
    wheel: { radius: .17, grip: .0175, spokes: [-8, 188, 270], hub: .061, depth: -.212 },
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
  jamb: .734, base: .168, gap: .065, spokes: 5, vane: .077, dish: .024, rise: .034, seams: [.465, .56],
  bonnet: (u, t) => (1 - u ** 4) * (.034 + .007 * t + sin(t * PI) * (.059 * swell(u / .467) - .019 * swell((abs(u) - .6) / .148))),
  deck: u => .041 * (1 - u ** 4),
  wheels: { works: [.075, .088, .106, .277, 0], road: [.361, .39, .412, .303, 0] },
  head: [.493, .585, -2.094], brake: [.586, .725, 2.008], pods: [],
  plate: 'H  90  C', legend: '2.0    •    SIX SPEED',
  finish(p, car) {
    const n = p.count(19, 11, 7);
    for (const s of sides) {
      const eye = (u: number) => .552 + .079 * u;
      const oval = (u: number) => sqrt(max(.003, 4 * u * (1 - u)));
      car.lens(p, -1, s, .506, .976, eye, u => .104 * oval(u), black, .014);
      for (const [x, y, z, r] of [[.493, .585, -2.094, .071], [.632, .609, -2.021, .052]]) {
        car.light(p, [s * x, y, z], r, [s * .441, .087, -.895]);
      }
      car.lens(p, -1, s, .527, .957, eye, u => .098 * oval(u), 'lamp_glass', .078);
      car.lens(p, -1, s, .831, .963, u => .503 + .035 * u, u => .017 * oval(u), 'lamp_indicator', .048);
      car.lens(p, 1, s, .442, .955, u => .712 + .028 * u, u => .097 * oval(u), black, .012);
      car.lens(p, 1, s, .457, .943, u => .712 + .028 * u, u => .087 * oval(u), 'lamp_tail', .026);
      for (const [u, r, mat] of [[.57, .036, 'lamp_reverse'], [.748, .067, 'lamp_brake'], [.883, .024, 'lamp_indicator']] as const) {
        const at = car.face(1, s * u, .727, .049), d: V = [.42 * s, 0, .908];
        p.lathe(lamps, chrome, at, d, [[-.041, r], [.004, r], [.007, r * .87]], n);
        p.lathe(lamps, mat, at, d, [[.006, r * .903], [.013, r * .41], [.015, .001]], n);
      }
      p.box(body, dark, [s * .791, .194, .076], [.073, .055, 1.591], .019);
      const vent = (u: number, v: number) => {
        const z = -.77 + u * .079 + v * .083;
        return plus(car.flank(s, z, .483 + v * .179), [s * .009, 0, 0]);
      };
      p.skin(body, black, 2, 4, vent, [s, 0, 0]);
      for (let j = 0; j < 3; j++) p.tube(body, chrome, vent(0, .17 + .294 * j), vent(1, .17 + .294 * j), .005, 5);
    }
    // The chin curls round the wide, shallow radiator mouth below the number.
    const mouth = (u: number, v: number) => car.face(-1, .723 * u,
      .252 + .02 * u * u + .073 * v * sqrt(max(.001, 1 - u ** 6)), .051 + .013 * (1 - v * v));
    p.skin('bumper_F', black, steps(n, -1, 1), [-1, -.69, .69, 1], mouth, mul(Z, -1));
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
  },
}).build();
