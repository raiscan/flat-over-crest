/** Sorak Feedbag. Narrow pillars, a high waist at the back and an almost straight rake. */
import { dye, hide } from './cabin.ts';
import { X, Z, mul, plus, steps, type V } from './press.ts';
import { make, sides, body, black, chrome, dark } from './touring.ts';
import { band, enamel, intake, podRail, sealed } from './coach.ts';

const { max } = Math;
await make({
  cabin: {
    colours: {
      pad: '#433428', fascia: '#e86a1f', edge: '#ebd5ac', roof: '#c8b07a', seat: '#955735', side: '#205d4d',
      rim: '#612f1b', glove: '#d6a061', stitch: '#f3d9ad', suit: '#25454a', belt: '#f08a3d',
    },
    wheel: { radius: .182, grip: .013, spokes: [213, 327], hub: .047, metal: true, boss: [.154, .064] },
    clocks: { revs: [.402, .855, -.387, .041], speed: [.284, .867, -.392, .05], ink: '#ffe58e', ground: '#171511',
      needle: '#f46f24', trip: 'drums', ring: false },
    mirror: [.072, 1.215, -.382], roof: [.017, 1.287, -.247], width: .181, pull: true, card: [.673, .824], head: 1.07,
    board(c) {
      // A turned steel edge above the heater. A dark box with two different cut-outs.
      c.shelf([[-.647, .843, -.47], [.158, .843, -.47], [.18, .927, -.462],
        [.459, .927, -.462], [.501, .843, -.47], [.661, .843, -.47]], .548, 'pad', 'fascia', .016);
      c.pad([.336, .846, -.454], [.305, .167, .118], 'pad', .013, true);
      c.clock('speed', 0); c.clock('rpm', 0);
    },
    details(c) {
      const { p } = c;
      c.pad([.333, .935, -.438], [.34, .016, .159], 'pad', .006);
      c.pad([-.226, .833, -.439], [.805, .014, .021], 'edge', .003);
      c.pad([-.227, .776, -.434], [.803, .009, .015], 'edge', .002);
      c.trip([-.079, .83, -.405], .124, 'side');
      c.vent([.064, .817, -.397], .147, .058, 4);
      c.knob([.574, .82, -.42], .024, 0);
      for (const i of [-1, 0, 1]) c.pad([.564, .771 + i * .012, -.426], [.12, .005, .037], 0);
      // Packed lunch for a pony. Cut a few rings into the carrot and leave the tops on.
      const root: V = [.083, .863, -.521], axis: V = [-1, -.07, .29];
      p.lathe('interior', 'interior', root, axis, [[-.012, .001], [-.004, .022], [.014, .027],
        [.037, .026], [.04, .024], [.043, .025], [.103, .016], [.106, .014], [.109, .015], [.166, .002]], 12, hide('fascia'));
      for (const [t, r] of [[.04, .025], [.106, .015]]) {
        p.lathe('interior', 'interior', root, axis, [[t - .002, r + .001], [t + .002, r]], 12, dye(5));
      }
      for (const s of [-1, 0, 1]) {
        const stem: V = [s * .49 + .72, .74 - .18 * s, s * .62];
        p.lathe('interior', 'interior', root, stem, [[0, .004], [.029, .005], [.045, .013], [.064, .01], [.081, .001]], 6, hide('side'));
      }
    },
  },
  id: 'feedbag', nose: -1.973, screen: -.734, brow: -.231, peak: .956, tail: 1.988,
  waist: z => .794 + .044 * z - .055 * max(0, -z - 1.017) ** 2,
  roof: z => 1.293 - .095 * (z - .253) ** 2, crown: .564, pillar: [.338, .056],
  jamb: .091, back: .917, base: .167, gap: .058, narrow: true, spokes: 7, pressed: true, cap: true, rise: .038, inset: .105, seams: [.472, .558], lip: true,
  head: [.488, .549, -1.941], brake: [.536, .648, 1.946], pods: [[.253, .573, -2.091]], podScale: .86,
  plate: 'B44  SRK', legend: '1.4 L    •    FOUR',
  finish(p, car) {
    const out = mul(Z, -1), chin = 'bumper_F';
    band(p, car, .191, .047, black, .043);
    podRail(p, car);
    p.skin(body, dark, steps(16, -.999, .999), [.482, .662], (x, y) => car.nose(x, y, .012), out);
    intake(p, body, (u, v) => car.nose(u * .503, .492 + .153 * v, .016), 0, chrome, .012);
    // Close-set black fins, with a bright strip only at the top.
    for (const x of steps(p.count(16, 10, 8), -.482, .482))
      p.skin(body, black, [-.017, -.008, .008, .017], [.493, .645], (t, y) => car.nose(x + t, y, .036 - 55 * t * t), out);
    intake(p, chin, (u, v) => car.nose(.512 * u, .251 + .073 * v, .03), 2);
    enamel(p, car, .568, .085, .042);
    p.node('wing', [0, .917, 1.977]);
    p.box('wing', black, [0, .917, 1.977], [1.278, .046, .088], .014);
    for (const s of sides) {
      car.lens(p, -1, s, .535, .986, () => .562, () => .072, chrome, .022);
      sealed(p, car, s, .548, .95, () => .548, .047, .034);
      car.lens(p, -1, s, .568, .955, () => .624, () => .021, 'lamp_indicator', .035);
      p.skin(chin, black, 6, 1, (u, v) => car.nose(s * (.573 + .294 * u), .344 + .077 * v, .035), out);
      sealed(p, car, s, .593, .851, () => .382, .029, .039, 'lamp_reflector', chin);
      const q = (x: number) => car.tail(s * x, .747, .031);
      car.lens(p, 1, s, .608, .992, () => .633, () => .097, black, .012);
      for (const [i, m] of ['lamp_reverse', 'lamp_tail', 'lamp_brake', 'lamp_indicator'].entries()) {
        const x = .625 + .09 * i;
        car.lens(p, 1, s, x, x + .082, () => .633, () => .08, m, .022, 4);
      }
      p.tube(body, chrome, q(.607), q(.949), .006, 5);
      for (const [l, r] of [[-.748, .711], [-1.788, -1.608], [1.61, 1.859]]) {
        p.skin(body, black, steps(9, l, r), [.226, .259], (z, h) => plus(car.flank(s, z, h), X, s * .038), mul(X, s));
      }
      p.skin(body, chrome, steps(16, -.665, 1.719), [.019, .028], (z, t) =>
        plus(car.flank(s, z, car.d.waist(z) - t), X, s * .012), mul(X, s));
    }
    p.box('bootlid', chrome, [0, .792, 1.994], [.572, .013, .008]);
  },
});
