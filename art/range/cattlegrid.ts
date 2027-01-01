/** Lambkin Cattle Grid. A narrow farm gate, square windows and two eyes either side of the latch. */
import { dye, hide } from './cabin.ts';
import { X, Y, Z, mul, plus, steps, type V } from './press.ts';
import { make, body, sides, black, dark, chrome, badgeUV } from './touring.ts';
import { band, bonnetStrip, bowl, enamel, intake, podRail, rack } from './coach.ts';

const { max, sin, PI } = Math;
await make({
  cabin: {
    colours: {
      pad: '#24372d', fascia: '#c8942a', edge: '#f7bd37', roof: '#d0c29a', seat: '#47714e', side: '#182c29',
      rim: '#191d18', glove: '#d89618', stitch: '#1d412c', suit: '#344932', belt: '#f4b423',
    },
    wheel: { radius: .17, grip: .02, spokes: [7, 173, 191, 349], hub: .048, boss: [.149, .115], depth: -.213 },
    clocks: { revs: [.278, .856, -.39, .042], speed: [.394, .856, -.39, .043], ink: '#e1ff90', ground: '#111c11',
      needle: '#fbfaeb', trip: 'bars', ring: false, dots: true, counterInk: '#d1f574' },
    mirror: [.072, 1.221, -.418], roof: [.046, 1.293, -.434], width: .188, pull: true, card: [.726, .826],
    board(c) {
      // The back of the deep yellow tray carries the switch panel. A turned lip keeps the contents on board.
      c.shelf([[-.709, .861, -.546], [.138, .861, -.546], [.217, .914, -.535],
        [.489, .914, -.535], [.525, .862, -.546], [.705, .852, -.524]], .538, 'pad', 'fascia', .027);
      c.pad([0, .782, -.449], [1.406, .025, .209], 'fascia', .012);
      c.pad([0, .801, -.358], [1.403, .039, .029], 'edge', .014);
      for (const x of [.278, .394]) {
        c.pad([x, .854, -.462], [.117, .139, .116], 'side', .021, true);
        if (c.p.lod) continue;
        c.pad([x, .856, -.402], [.11, .112, .018], 'edge', .009, true);
        c.pad([x, .856, -.396], [.1, .102, .011], 0, .005, true);
      }
      c.clock('speed', null); c.clock('rpm', null);
    },
    details(c) {
      c.trip([-.026, .846, -.442], .133, 'pad');
      for (const x of [-.176, .125, .595]) c.vent([x, .845, -.458], .071, .073, 4);
      for (let j = 0; j < 9; j++) c.pad([-.124 + j * .035, .801, -.34], [.022, .011, .009], 'side', .003);
      // A cast bell on a folded green strap. The lip flares on all four sides.
      const { p, d } = c, name = 'wobble_bell', knot = plus(d.mirror, [-.047, -.021, 0]), top = plus(knot, Y, -.062);
      p.node(name, knot);
      p.box(name, 'interior', plus(knot, Y, -.032), [.019, .067, .01], .004, hide('seat'));
      p.tube(name, 'metal_bright', top, plus(top, Z, .01), .006, 8, true);
      const corner = (u: number, v: number, h: number) => plus(top, [u * (.016 + .28 * h), -.003 - h, v * (.01 + .19 * h)]);
      for (const s of sides) {
        p.skin(name, 'interior', [-1, 1], [0, .053], (u, h) => corner(u, s, h), [0, 0, s], dye(3));
        p.skin(name, 'interior', [-1, 1], [0, .053], (v, h) => corner(s, v, h), [s, 0, 0], dye(3));
      }
      p.box(name, 'interior', plus(top, Y, -.055), [.066, .006, .045], .002, dye(5));
      p.lathe(name, 'interior', top, Y, [[-.073, .002], [-.065, .01], [-.055, .009]], 11, dye(0));
    },
  },
  id: 'cattlegrid', nose: -1.886, screen: -.838, brow: -.437, peak: 1.459, tail: 1.746,
  waist: z => .984 + .055 * z - .156 * max(0, -z - 1.191) ** 2,
  roof: z => 1.509 - .039 * (z - .526) ** 2, crown: .619, pillar: [.154, .112],
  jamb: .109, back: .907, base: .222, gap: .071, floor: 3.212, narrow: true, spokes: 8, pressed: true, rise: .044, inset: .116, seams: [.552, .611], cladding: true,
  head: [.354, .715, -1.899], brake: [.602, .944, 1.677], pods: [[.143, .664, -2.037]],
  plate: 'LA17  EWE', legend: 'TWIN    •    4×4',
  finish(p, car) {
    const out = mul(Z, -1), chin = 'bumper_F';
    rack(p, car, -.244, 1.308, .458, .068);
    band(p, car, .249, .082, chrome, .047);
    podRail(p, car);
    intake(p, body, (u, v) => car.nose(u * .749, .624 + .154 * v - .026 * u ** 2, .019), 0);
    // A row of vertical pickets, folded over at the front like the gate on the farm.
    for (const u of steps(9, -.278, .278))
      p.skin(body, dark, [-.019, -.009, .009, .019], [.632, .767], (t, y) => car.nose(u + t, y, .042 - 53 * t * t), out);
    enamel(p, car, .715, .086, .053);
    for (const s of sides) {
      bowl(p, car.nose(s * .464, .718, .065), [s * .104, 0, -1], .098);
      car.lens(p, -1, s, .751, .975, u => .682 + .019 * u, () => .044, black, .019);
      car.lens(p, -1, s, .778, .961, u => .685 + .017 * u, () => .027, 'lamp_indicator', .03);
      intake(p, chin, (u, v) => car.nose(s * (.712 + .2 * u), .425 + .019 * u + v * .062, .032), 1, dark, .012);
      const eye: V = [s * .372, .284, -1.953];
      p.tube(chin, black, plus(eye, Y, .041), plus(eye, [0, .041, .112]), .016, 7);
      p.lathe(chin, 'caliper', eye, out, [[-.011, .031], [-.011, .046], [0, .055], [.012, .048],
        [.012, .032], [0, .024], [-.011, .031]], p.count(14, 9, 7));
      if (!p.lod) {
        // The shackle's threaded pin and the two rivets in the alloy rubbing strip.
        p.tube(chin, chrome, plus(eye, [-.045, .041, .007]), plus(eye, [.045, .041, .007]), .008, 6, true);
        for (const u of [.244, .777]) p.lathe(chin, dark, car.nose(s * u, .29, .056), out, [[0, .008], [.006, .008], [.006, .001]], 6);
      }
      car.lens(p, 1, s, .662, .987, () => .86, () => .21, black, .013);
      const axis: [number, number, number] = [s * .295, 0, 1];
      for (const [i, y] of [.94, .769].entries()) bowl(p, car.tail(s * .832, y, .054), axis, .073, i ? 'lamp_tail' : 'lamp_brake');
      car.lens(p, 1, s, .723, .933, () => .852, () => .013, 'lamp_indicator', .042, 4);
      p.skin('bumper_R', 'lamp_reverse', 4, 1, (u, v) => car.tail(s * (.639 + .217 * u), .448 + v * .059, .038), Z);
      // A sliding quarter light in two felt channels.
      const channel = (u: number, t: number): V => {
        const a = .941 - .119 * t, b = 1.476 - .129 * t + .045 * sin(PI * t) - .055 * t ** 5;
        const z = a + (b - a) * u;
        const w = (1 - t) * car.rimWidth(z) + t * car.d.crown + .027 * sin(PI * t);
        return [s * (w + .006), car.d.waist(z) * (1 - t) + car.d.roof(z) * t, z];
      };
      for (const t of [.096, .833]) p.tube(body, dark, channel(0, t), channel(1, t), .009, 6);
      p.skin(body, black, [.548, .598], steps(7, .096, .833), channel, mul(X, s));
      p.box(body, black, channel(.55, .427), [.022, .063, .041], .007);
      p.skin(body, dark, steps(9, -.723, .727), [.258, .286], (z, y) => plus(car.flank(s, z, y), X, s * .066), mul(X, s));
      if (!p.lod) bonnetStrip(p, car, s, chrome, [.59, .379], [.57, .843]);
    }
    p.box('bootlid', black, [0, .928, 1.748], [.525, .071, .032], .022);
    p.skin('bootlid', 'plate', 1, 1, (u, v) => [(u - .5) * .238, .928 + (.5 - v) * .062, 1.769], Z,
      badgeUV(1));
  },
});
