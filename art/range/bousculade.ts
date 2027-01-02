/** The front half is still the little saloon. The back half has a pair of cupboards. */
import { dye, hide } from './cabin.ts';
import { Press, type V, X, Y, Z, mul, plus, steps } from './press.ts';
import { body, black, chrome, dark, paint, sides, tag } from './touring.ts';
import { Sport, clamp, plan, wire, fittings } from './sport.ts';
import { rail } from './open.ts';

const { sin, PI, max, abs } = Math;
class Hips extends Sport {
  sides(p: Press, s: number) {
    const wing = p.node(body), start = wing.parts.length;
    super.sides(p, s);
    // The smaller front arch ends over a narrower tread.
    for (const { position } of wing.parts.slice(start))
      for (let i = 0; i < position.length; i += 3) {
        const x = abs(position[i]);
        if (position[i + 2] < -.698 && x > .768) position[i] = s * (.768 + .307 * (x - .768));
      }
    const fin = (u: number, t: number): V => {
      const z = .575 + u * .24 - .012 * t, y = .327 + .435 * t;
      return plus(this.flank(s, z, y), X, s * (.017 + .014 * u));
    };
    p.skin(body, fittings, 7, 5, fin, [s, 0, -.63], wire(.544, true));
    for (const t of [.147, .293, .453, .612, .772, .928]) {
      const louvre = (u: number, v: number) => plus(fin(u, t), [s * .017, -.035, -.021], v);
      p.skin(body, dark, 6, 1, louvre, [s, .43, -.37]);
      if (!p.lod) p.skin(body, black, 6, 1, (u, v) => plus(louvre(u, 1), Y, -.007 * v), [s, 0, -.52]);
    }
    if (!p.lod) for (const u of [0, 1]) {
      p.tube(body, black, fin(u, 0), fin(u, 1), .011, 6);
      for (const t of [.06, .49, .94]) p.tube(body, chrome, fin(u, t), plus(fin(u, t), X, .016 * s), .006, 6, true);
    }
    for (const t of [0, 1]) p.skin(body, paint, 7, 1, (u, v) => plus(fin(u, t), X, -s * .081 * v), mul(Y, 1 - 2 * t), plan);
    const intake = (u: number, t: number): V => [s * (.794 + u * .08 + .014 * t), .193 + .081 * t, -.067 + .722 * u + .043 * t];
    p.skin(body, black, 6, 2, intake, [s, 0, -1]);
    for (const t of [0, 1]) p.skin(body, dark, 5, 2, (u, v) => plus(intake(u, t), [s * -.206, .022 * (t * 2 - 1), -.111], v), mul(Y, t * 2 - 1));
    p.box(body, dark, [s * .728, .224, -.398], [.117, .113, .991], .024);
  }
  async cabin(p: Press, suffix: string) {
    // The standard dash and door cards reach past the doors of the narrow shell.
    const trim = p.node('interior'), start = trim.parts.length;
    await super.cabin(p, suffix);
    for (const { position } of trim.parts.slice(start)) for (let i = 0; i < position.length; i += 3) {
      const x = position[i];
      if (abs(x) > .615) position[i] = Math.sign(x) * (.615 + .14 * (abs(x) - .615));
    }
  }
  running(p: Press) {
    super.running(p);
    for (const s of sides) {
      const n = p.node('wheel_F' + tag(s));
      for (const { position } of n.parts)
        for (let i = 0; i < position.length; i += 3) position[i] *= .832;
    }
  }
}

await new Hips({
  cabin: {
    colours: {
      pad: '#202843', fascia: '#a32c1e', edge: '#fca82a', roof: '#363b5c', seat: '#ad3d23', side: '#242e58',
      rim: '#1b2041', glove: '#213678', stitch: '#f9ecd0', suit: '#203071', belt: '#f04a23',
    },
    wheel: { radius: .163, grip: .017, spokes: [5, 216], hub: .051, band: .045, depth: -.219 },
    clocks: { revs: [.382, .863, -.379, .053], speed: [.259, .855, -.381, .044], ink: '#fff2c4', ground: '#0f1425',
      needle: '#ff631d', ring: false, trip: 'drums', small: 'boost' },
    outlets: .31, apron: .95, mirror: [.053, 1.238, -.396], roof: [0, 1.288, -.49], width: .201, cage: .532, hoop: .534, head: 1.105,
    board(c) {
      // The passenger side is a long red trough. The far end has been turned up to carry the clocks.
      c.shelf([[-.637, .792, -.495], [-.218, .797, -.461], [-.125, .901, -.459], [.112, .901, -.459],
        [.191, .941, -.451], [.466, .941, -.451], [.55, .81, -.47], [.639, .81, -.47]], .48, 'pad', 'fascia', .014);
      c.pad([.335, .853, -.454], [.308, .164, .111], 'fascia', .021, true);
      c.clock('rpm', 'edge'); c.clock('speed', 0);
    },
    details(c) {
      const { p, d } = c;
      c.pad([.047, .849, -.451], [.156, .152, .073], 'side', .016, true);
      for (const [x, y, i] of [[.011, .886, 0], [.081, .886, 1], [.018, .828, 2]])
        c.dial([x, y, -.402 + (.886 - y) * .405], .0275, [768, 256 * i, 256], 0);
      c.pad([-.121, .836, -.468], [.176, .143, .08], 'fascia', .013, true);
      c.trip([-.114, .85, -.413], .123, 'pad');
      for (let i = 0; i < 5; i++) c.pad([-.164 + .028 * i, .787, -.39], [.02, .026, .028], i === 3 ? 'edge' : 0, .004, true);
      c.vent([.558, .806, -.416], .096, .073, 6);
      for (const y of [.752, .764]) c.pad([.513, y, -.418], [.225, .005, .02], 'edge');
      // Two boxing gloves. The shorter string keeps them bumping shoulders.
      const gloves = 'wobble_gloves', knot = plus(d.mirror, [-.026, -.026, .006]);
      p.node(gloves, knot);
      for (const s of sides) {
        const at = plus(knot, [.028 * s, -.074 - .009 * s, .007 * s]), colour = s > 0 ? hide('side') : dye(1);
        p.tube(gloves, 'trim', knot, plus(at, Y, .025), .0015, 4);
        p.lathe(gloves, 'interior', at, Y, [[-.024, .002], [-.021, .015], [-.01, .021], [.004, .021], [.022, .014], [.036, .016], [.037, .001]], 11, colour);
        p.lathe(gloves, 'interior', at, Y, [[.016, .017], [.023, .017]], 11, dye(6));
        p.lathe(gloves, 'interior', plus(at, [-.013 * s, -.01, .012]), [.25 * s, 1, 0], [[0, .001], [.006, .008], [.018, .01], [.026, .003]], 8, colour);
      }
    },
  },
  id: 'bousculade', nose: -1.809, tail: 1.851, inset: .119, screen: -.963, brow: -.526, peak: 1.397,
  waist: z => .874 + .019 * z - .186 * max(0, -z - .985) ** 2,
  roof: z => 1.247 - .037 * (z - .271) ** 2, crown: .536, pillar: [.378, .218],
  width: z => .699 - .042 * max(0, abs(z) - 1.11) ** 2,
  flare: (z, h) => clamp(h * 17.1) * (.174 * clamp((z - .547) / .177) + .057 * clamp((-z - .69) / .31)),
  jamb: .534, base: .188, gap: .062, spokes: 7, dish: .036, sweep: -.197, vane: .046, rise: .036, seams: [.432, .478],
  wheels: { works: [.592, .337, .091, .305, .42], road: [.319, .335, .36, .316, .69] },
  lenses: [1, .61, .089],
  head: [.592, .552, -1.845], brake: [.689, .668, 1.815], pods: [[.104, .523, -1.946], [.294, .518, -1.919]],
  plate: '82  BCL  14', legend: '1.4 L    •    TURBO',
  finish(p, car) {
    car.grille(p, -1, body, -.577, .577, .451, .157, 4);
    car.grille(p, -1, 'bumper_F', -.694, .694, .204, .071, 1, .039);
    car.badge(p, .65, .017, .072);
    for (const s of sides) {
      p.box('bumper_F', black, [s * .517, .334, -1.808], [.465, .103, .136], .026);
      car.lens(p, -1, s, .611, .976, () => .551, () => .12, black, .019);
      car.light(p, [s * .589, .552, -1.845], .094, [.28 * s, .03, -1]);
      car.lens(p, -1, s, .77, .958, () => .417, () => .022, 'lamp_indicator', .039);
      car.lens(p, 1, s, .663, .964, () => .664, () => .154, black, .016);
      for (const [mat, y, h] of [['lamp_brake', .687, .053], ['lamp_tail', .59, .028], ['lamp_indicator', .779, .027], ['lamp_reverse', .54, .013]] as const)
        car.lens(p, 1, s, .693, .933, () => y, () => h, mat, .03, 5);
      for (const z of [1.011, 1.063, 1.115, 1.167, 1.219]) {
        // They bend over the shoulder of the wing.
        rail(p, body, black, .011, steps(3).map(v => plus(car.flank(s, z, .796 + .062 * v), X, s * .009)));
      }
      p.box('bonnet', black, car.lid(s * .545, .674), [.134, .032, .203], .013);
      if (p.lod < 2) {
        for (let i = 0; i < 4; i++) {
          const at = plus(car.lid(s * .545, .601 + i * .047), Y, .019);
          p.box('bonnet', dark, at, [.116, .012, .034], .004, undefined, [X, [0, .92, -.393], [0, .393, .92]]);
        }
        // A rubber overrider and two chrome bolts on the split bumper.
        p.box('bumper_F', dark, [.408 * s, .334, -1.877], [.071, .119, .027], .01);
        for (const x of [.352, .651]) p.tube('bumper_F', chrome, [x * s, .338, -1.87], [x * s, .338, -1.885], .009, 6, true);
        p.box('bumper_R', black, [s * .621, .395, 1.938], [.071, .142, .024], .011);
        p.box('bumper_R', 'lamp_tail', [s * .482, .389, 1.94], [.147, .041, .017], .007);
      }
    }
    p.box('bumper_R', dark, [0, .395, 1.851], [1.677, .135, .171], .031);
    // The five slats follow the backlight including its curve in plan.
    for (const t of [.179, .31, .442, .571, .707]) {
      const z = car.rear * (1 - t) + car.d.peak * t + .045 * sin(PI * t);
      const w = car.rimWidth(z) * (1 - t) + car.d.crown * t + .027 * sin(PI * t);
      const y = car.d.waist(z) * (1 - t) + car.d.roof(z) * t;
      const blade = (u: number, v: number): V => [u * w, y + (.041 - t * .009) * (1 - u ** 4) - .014 * v,
        z + (car.d.inset - car.bend(u)) * (1 - t) + .056 * (1 - u * u) * t + .027 + .127 * v];
      p.skin('bootlid', dark, steps(p.count(12, 8, 5), -.949, .949), 1, blade, Y);
      p.skin('bootlid', black, steps(10, -.949, .949), 1, (u, v) => plus(blade(u, 1), Y, -.014 * v), Z);
    }
    car.rearWing(p, [0, 1.269, 1.478], 1.332, .189, .131, .48);
  },
}).build();
