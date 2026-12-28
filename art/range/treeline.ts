/** Kitami Treeline. High floor, a stepped tail window and a vent to one side of the bonnet. */
import { dye, hide } from './cabin.ts';
import { X, Y, Z, mul, plus, steps } from './press.ts';
import { make, sides, body, lamps, black, chrome, dark } from './touring.ts';
import { band, bowl, enamel, podRail, rack } from './coach.ts';

const { max, sin, PI } = Math;
const roof = (z: number) => 1.469 - .028 * (z - .651) ** 2 + .013 * Math.tanh((z - .37) * 12);
await make({
  cabin: {
    colours: {
      pad: '#182529', fascia: '#355149', edge: '#f4a732', roof: '#797769', seat: '#345d58', side: '#222d33',
      rim: '#172421', glove: '#744322', stitch: '#ffcc59', suit: '#244c48', belt: '#e1b73a',
    },
    wheel: { radius: .168, grip: .017, spokes: [2, 178, 270], hub: .056, band: .041, depth: -.215 },
    clocks: { revs: [.388, .854, -.39, .046], speed: [.266, .862, -.394, .054], ink: '#c6f6cf', ground: '#101d1a',
      needle: '#fb8240', trip: 'bars', gauges: ['bar'], counterInk: '#ffba46' },
    mirror: [.073, 1.225, -.415], roof: [.028, 1.282, -.337], width: .205, pull: true, card: [.758, .75], outlets: .236,
    board(c) {
      c.shelf([[-.733, .841, -.455], [-.229, .841, -.438], [.067, .832, -.427], [.142, .879, -.441],
        [.234, .903, -.462], [.433, .883, -.445], [.491, .846, -.416], [.719, .83, -.454]], .518, 'pad', 'fascia');
      c.clock('rpm', 'side'); c.clock('speed', 'side');
    },
    details(c) {
      c.dial([.084, .87, -.398], .035, [768, 0, 256], 'edge');
      for (const [x, y, r] of [[.084, .87, .043], [.266, .862, .062], [.388, .854, .055]]) {
        c.p.skin('interior', 'interior', steps(16, -.45, Math.PI + .45), [-.51, -.387],
          (a, z) => [x + r * Math.cos(a), y + .005 + r * Math.sin(a), z - .04 * Math.sin(a)], (a) => [Math.cos(a), Math.sin(a), 0], hide('side'));
      }
      c.trip([-.049, .838, -.392], .137, 'side');
      for (let i = 0; i < 6; i++) {
        c.pad([-.122 + .03 * i, .788, -.365], [.023, .027, .022], 0, .005, true);
        c.pad([-.122 + .03 * i, .792, -.353], [.012, .005, .004], i === 5 ? 'edge' : 4);
      }
      c.vent([.59, .804, -.39], .124, .075, 6);
    },
    underGlass(p, at) {
      // A folded hill sheet on a non-slip mat. The contours run right across the folds.
      const panel = (a: number, b: number, top: number, bottom: number, h: number, ink: number) =>
        p.skin(body, 'interior', steps(6, a, b), [top, bottom], (u, v) => at(u, v, h), Y, dye(ink));
      panel(-.526, .237, .348, .965, .004, 0);
      const paper = (u: number, v: number) => at(u, v, .012 + .005 * Math.abs(Math.sin((u + .341) * 22)));
      p.skin(body, 'interior', steps(24, -.348, .076), [.417, .862], paper, Y, dye(2));
      for (let i = 0; i < 8; i++) {
        const track = (u: number, v: number) => plus(paper(u, .449 + .053 * i + v + .027 * Math.sin(39 * u + .447 * i)), Y, .0013);
        p.skin(body, 'interior', steps(30, -.342, .066), [0, .009], track, Y, hide(i === 3 ? 'fascia' : 'seat'));
      }
      for (const u of [-.206, -.064]) panel(u, u + .006, .416, .861, .018, 4);
      const start = at(-.22, .78, .025), end = at(.107, .532, .027), axis = plus(end, start, -1);
      p.lathe(body, 'interior', start, axis, [[0, .007], [Math.hypot(...axis), .007]], 6, dye(3));
      p.lathe(body, 'interior', start, axis, [[-.023, .0005], [0, .007]], 6, dye(5));
      p.lathe(body, 'interior', end, axis, [[0, .008], [.015, .008], [.015, .001]], 7, dye(1));
    },
  },
  id: 'treeline', nose: -2.181, screen: -.827, brow: -.299, peak: 1.894, tail: 2.247,
  waist: z => .917 + .018 * z - .088 * max(0, -z - 1.298) ** 2 - .017 * max(0, z - 1.44) ** 2,
  roof, crown: .641, pillar: [.184, .15], jamb: .15, level: true, back: 1.092, base: .245, gap: .072, step: .105,
  spokes: 7, rise: .038, inset: .145, seams: [.594, .581], cladding: true,
  head: [.557, .724, -2.151], brake: [.596, .842, 2.202], pods: [[.11, .647, -2.299], [.329, .647, -2.287]],
  plate: 'T74  KTA', legend: '2 L    •    TURBO',
  finish(p, car) {
    const out = mul(Z, -1), chin = 'bumper_F', lid = 'bonnet';
    rack(p, car, -.13, 1.756, .533, .091, .021);
    band(p, car, .315, .062, dark);
    podRail(p, car);
    const opening = (x: number, v: number, d: number) => car.nose(x * (.398 + .041 * v), .627 + .179 * v, d);
    p.skin(body, black, steps(12, -1, 1), 3, (u, v) => opening(u, v, .015), out);
    for (const v of [.025, .257, .487, .717, .94])
      p.skin(body, v > .9 ? chrome : dark, steps(10, -.995, .995), [v, v + .054], (x, t) => opening(x, t, .026), out);
    enamel(p, car, .721, .1, .044);
    // Offset scoop. Each cheek curves down to the crown of the bonnet.
    const scoop = (u: number, v: number) => plus(car.lid(-.271 + u * (.292 - .051 * v), .416 + .421 * v), Y,
      .087 * (1 - v * v) * (1 - u ** 10) - .002);
    p.skin(lid, dark, steps(18, -1, 1), 5, scoop, Y);
    p.skin(lid, black, steps(18, -1, 1), 2, (u, v) => plus(scoop(u, 0), Y, -.087 * v * (1 - u ** 10)), out);
    for (const s of sides) {
      p.skin(chin, chrome, 7, 2, (u, v) => car.nose(s * (.013 + .422 * u), .262 + .066 * v, .046), out);
      const centre = (u: number) => .713 + .019 * u - .024 * u ** 4, span = (u: number) => .096 - .02 * u ** 3;
      car.lens(p, -1, s, .431, 1, centre, u => span(u) + .01, black, .01);
      car.lens(p, -1, s, .451, .973, centre, span, chrome, .016);
      car.lens(p, -1, s, .467, .861, centre, u => span(u) - .01, 'lamp_head', .023);
      car.lens(p, -1, s, .865, .964, () => .716, () => .072, 'lamp_indicator', .023, 4);
      for (const x of [.581, .754]) bowl(p, car.nose(s * x, .721, .047), [s * (x < .7 ? .144 : .28), 0, -1], x < .7 ? .063 : .051);
      for (const y of [.398, .485]) {
        const slot = (u: number, v: number, n: number) => car.nose(s * (.529 + .393 * u), y + v * .068 - .021 * u ** 3, n);
        p.skin(chin, black, 7, 1, (u, v) => slot(u, v, .045), out);
        p.skin(chin, dark, 7, 1, (u, v) => slot(u, v * .18, .057), out);
      }
      car.lens(p, 1, s, .627, .998, () => .774, () => .174, black, .015);
      car.lens(p, 1, s, .645, .99, () => .868, u => .067 + .009 * u, 'lamp_brake', .026);
      car.lens(p, 1, s, .645, .818, () => .76, () => .031, 'lamp_reverse', .025, 5);
      car.lens(p, 1, s, .822, .99, () => .76, () => .031, 'lamp_indicator', .025, 5);
      car.lens(p, 1, s, .645, .99, () => .67, () => .049, 'lamp_tail', .025);
      const sill = steps(12, -.87, .87);
      p.skin(body, dark, sill, [0, .014], (z, v) => plus(car.flank(s, z, .322 + v), X, s * .061), mul(X, s));
      if (!p.lod) for (let i = 0; i < 8; i++) {
        const u = s * (.472 + .051 * i);
        p.tube(lamps, 'lamp_glass', car.nose(u, .647, .05), car.nose(u, .795, .05), .004, 5);
      }
    }
    p.box('bootlid', dark, [0, .855, 2.252], [.719, .041, .025], .01);
    p.skin('bootlid', 'plate', 1, 1, (u, v) => [(u - .5) * .268, .86 + (.5 - v) * .052, 2.267], Z,
      (_, u, v) => [(763 + 260 * u) / 1024, (850 + 78 * v) / 1024]);
  },
});
