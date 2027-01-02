/** A low blue drop with four lamps. The two long pockets continue up into the wings. */
import { hide } from './cabin.ts';
import { Press, X, Y, Z, plus, mul, steps, type V } from './press.ts';
import { sides, body, black, dark, chrome, lamps, paint } from './touring.ts';
import { Coupe } from './coupe.ts';
import { clamp, plan, wire, fittings } from './sport.ts';

const { max, exp, sin, cos, PI } = Math;
const swell = (x: number) => exp(-x * x);
class Drop extends Coupe {
  pod(p: Press, at: V) {
    // The upper pair live in the nose even on the road car. Only the two low lamps unbolt.
    if (at[1] < .4) super.pod(p, at);
    else this.light(p, at, .068, [Math.sign(at[0]) * .075, .065, -1], 'lamp_drive', lamps);
  }
}

await new Drop({
  cabin: {
    colours: {
      pad: '#181d27', fascia: '#185eae', edge: '#e9ba65', roof: '#36415a', seat: '#375782', side: '#152438',
      rim: '#884925', glove: '#f2e3ba', stitch: '#f4b044', suit: '#2152a5', belt: '#f7ae2c',
    },
    wheel: { radius: .178, grip: .013, spokes: [-9, 189, 270], hub: .041, metal: true, depth: -.212 },
    clocks: { revs: [.397, .87, -.39, .051], speed: [.27, .87, -.39, .051], ink: '#152f5e', ground: '#ece9df',
      needle: '#e82d18', trip: 'drums' },
    mirror: [.061, 1.242, -.332], roof: [.024, 1.292, -.231], width: .178, outlets: .51, head: 1.066,
    post: [[.491, 1.202, -.174], [.634, .897, -.574]], card: [.677, .882],
    board(c) {
      // Drop the rear hoop under the low crown. Carry the padding down at the same slope as the rail.
      for (const { position } of c.p.node('cage').parts) for (let i = 0; i < position.length; i += 3) {
        const t = clamp((position[i + 2] + .174) / .737) * clamp((position[i + 1] - 1) / .195);
        position[i] *= 1 - .077 * t;
        position[i + 1] -= .08 * t;
      }
      // Two arches in the padded brow, a thin strip of body colour right across the car.
      const line: V[] = [[-.625, .861, -.493], [.133, .861, -.493], [.196, .88, -.461]];
      for (const x of [.27, .397]) for (const a of steps(c.p.count(6, 2, 2), -.99, .99))
        line.push([x + .074 * sin(a), .864 + .074 * cos(a), -.436]);
      line.push([.475, .88, -.461], [.525, .858, -.49], [.626, .858, -.49]);
      c.shelf(line, .46, 'pad', 'side', .03);
      c.clock('rpm'); c.clock('speed');
    },
    details(c) {
      const { p, d } = c;
      c.pad([.026, .816, -.477], [.323, .089, .061], 'fascia', .012, true);
      c.trip([-.019, .824, -.423], .138, 'side');
      for (const x of [.093, .147]) c.knob([x, .824, -.444], .017, 2);
      for (const x of [-.245, .539]) {
        c.pad([x, .813, -.481], [.214, .069, .035], 'fascia', .011);
        c.pad([x, .846, -.46], [.214, .005, .009], 6);
      }
      for (const x of [.205, .333, .461]) c.knob([x, .806, -.421], .011, 0);
      const jet: V = [.537, .825, -.437], axis: V = [-.28, .36, 1];
      p.lathe('interior', 'interior', jet, axis, [[-.056, .04], [.005, .04], [.007, .035]], 22, hide(4));
      p.lathe('interior', 'interior', jet, axis, [[0, .036], [0, .001]], 22, hide(0));
      for (const h of [-.018, -.006, .006, .018])
        p.lathe('interior', 'interior', plus(jet, [0, h, .006 - h * .36]), [1, 0, .28], [[-.032, .002], [.032, .002]], 6, hide(4));
      // A scraper for the first morning frost. The broad edge has a rubber lip.
      const tool = 'wobble_scraper', hook = plus(d.mirror, [-.041, -.026, 0]);
      p.node(tool, hook);
      for (const s of sides) p.lathe(tool, 'interior', hook, [.12 * s, -1, 0], [[0, .0013], [.036, .0013]], 5, hide('edge'));
      const at = (x: number, y: number): V => plus(hook, [x + .16 * y, -y + .16 * x, .3 * x]);
      p.lathe(tool, 'interior', at(0, .03), [.16, -1, 0], [[0, .007], [.007, .01], [.042, .008], [.05, .011]], 9, hide(3));
      for (const s of sides) p.skin(tool, 'interior', [-1, 1], 1, (u, v) =>
        plus(at(u * (.011 + .025 * v), .075 + .031 * v), Z, s * .002), mul(Z, s), hide(7));
      p.lathe(tool, 'interior', at(0, .106), [1, .16, .3], [[-.039, .0035], [.039, .0035]], 6, hide(6));
    },
  },
  id: 'givre', nose: -1.876, tail: 1.974, inset: .217, screen: -.726, brow: -.224, peak: .598, heel: 1.311,
  waist: z => .677 + .051 * swell((z - 1.13) / .548) + .047 * swell((z + 1.06) / .432)
    - .352 * max(0, -z - 1.114) ** 2 - .442 * max(0, z - 1.37) ** 2,
  roof: z => 1.056 - .19 * (z - .174) ** 2, crown: .531, camber: .074, bow: .126, pillar: [.417, .082],
  width: z => .705 + .041 * swell((z - 1.01) / .51) + .026 * swell((z + 1.066) / .519) - .148 * max(0, Math.abs(z) - 1.13) ** 2,
  flare: (z, h) => .012 * clamp(h * 8) * swell((z - 1.06) / .49),
  jamb: .442, base: .163, gap: .063, spokes: 8, dish: .031, vane: .034, wheelLip: chrome,
  brightwork: true, mirrors: 'round', rise: .018, seams: [.368, .394],
  bonnet: (u, t) => (1 - u ** 4) * (.018 + .039 * t - .102 * sin(PI * t) + .132 * swell((Math.abs(u) - .826) / .148) * sin(PI * t)),
  deck: (u, t) => (1 - u * u) * (.041 * (1 + u * u) + .063 * (1 - t) * swell(u * 4) - .033 * sin(PI * t)),
  wheels: { works: [.381, .405, .432, .276, 0], road: [.245, .258, .26, .43, 1] },
  lenses: [1, .748, .157],
  head: [.512, .562, -1.883], brake: [.505, .514, 1.912], pods: [[.261, .541, -1.897], [.365, .331, -1.947]],
  plate: '81  GVR  69', legend: '1.6 L    •    SPORT',
  finish(p, car) {
    // The pocket moulding turns into a ridge in the bonnet, behind the bright rim.
    car.grille(p, -1, body, -.397, .397, .391, .079, 2, .013);
    car.badge(p, .526, .02, .062);
    car.filler(p);
    for (const s of sides) {
      const centre: V = [s * .512, .562, -1.883], axis: V = [.186 * s, .081, -1];
      const pocket = (a: number, t: number): V => {
        const z = -.106 + .51 * t;
        return [s * (.507 + .046 * t + (.122 - .066 * t) * sin(a)), .558 + .126 * t + (.115 - .112 * t) * cos(a), -1.747 + z];
      };
      p.skin(lamps, paint, steps(p.count(24, 14, 9), 0, 2 * PI), 6, pocket,
        a => [s * sin(a), cos(a), -.2], plan, .91, true);
      p.skin(lamps, 'lamp_glass', steps(p.count(14, 8, 6), -PI / 2, PI / 2), 4, (a, t) =>
        plus(pocket(a, t), Y, .011 * (1 - t)), a => [s * sin(a), cos(a), -.28]);
      car.light(p, centre, .097, axis);
      if (p.lod < 2) {
        // The bright alloy rim continues aft in a thin bead over the wing.
        p.lathe(lamps, chrome, centre, axis, [[-.025, .109], [-.006, .11], [.001, .105]], p.count(24, 14, 8));
        p.skin(lamps, chrome, [-.033, .033], 6, (a, t) => plus(pocket(a, t), Y, .012 - .009 * t), Y);
      }
      car.lens(p, -1, s, .768, .962, () => .407, () => .023, 'lamp_indicator', .026, 6);
      for (const f of sides) {
        const bumper = f < 0 ? 'bumper_F' : 'bumper_R';
        p.skin(bumper, chrome, p.count(14, 8, 6), [0, .23, .77, 1], (u, t) =>
          car.face(f, s * (.425 + .575 * u), (f < 0 ? .289 : .33) + t * .048, .042 + .016 * sin(PI * t)), mul(Z, f));
      }
      car.lens(p, 1, s, .631, .981, () => .511, u => .07 - .023 * (2 * u - 1) ** 4, chrome, .018);
      car.lens(p, 1, s, .647, .966, () => .51, u => .059 - .02 * (2 * u - 1) ** 4, black, .022);
      for (const [a, b, mat] of [[.663, .726, 'lamp_reverse'], [.736, .853, 'lamp_brake'], [.861, .949, 'lamp_indicator']] as const)
        car.lens(p, 1, s, a, b, () => .522, () => .032, mat, .033, 5);
      car.lens(p, 1, s, .67, .946, () => .472, () => .011, 'lamp_tail', .034, 6);
      for (let j = 0; j < 4; j++) {
        const gill = (u: number, t: number) => plus(car.deck(s * (.65 + u * .271), .17 + .126 * j + t * .076), Y, .008 + t * .012);
        p.skin('bootlid', dark, 5, 1, gill, Y);
        p.skin('bootlid', black, 5, 1, (u, v) => plus(gill(u, 1), Y, -.024 * v), Z);
        if (!p.lod) p.tube('bootlid', chrome, gill(0, 1), gill(1, 1), .004, 4);
        const slit = (u: number, v: number) => plus(car.flank(s, .611 + .045 * j + .036 * v + u * .022, .536 + .118 * v), X, s * .009);
        p.skin(body, fittings, 2, 3, slit, mul(X, s), wire(.59, true));
        if (!p.lod) p.skin(body, chrome, 1, 3, (u, v) => plus(slit(1, v), [s * .009, 0, .006], u), mul(X, s));
      }
      if (p.lod < 2) {
        const over = car.face(-1, s * .648, .317, .053);
        p.box('bumper_F', chrome, over, [.048, .115, .052], .018);
        p.box('bumper_F', black, plus(over, Z, -.023), [.029, .102, .014], .006);
        for (const t of [.37, .82]) {
          const hinge = car.deck(s * .427, t);
          p.box('bootlid', chrome, plus(hinge, Y, .006), [.028, .018, .075], .007);
          p.tube('bootlid', dark, plus(hinge, [-.017, .014, 0]), plus(hinge, [.017, .014, 0]), .006, 7, true);
        }
      }
    }
    car.grille(p, 1, 'bumper_R', -.648, .648, .226, .077, 2);
    // A rolled lip on the short tail, with a hollow for the hot air above the engine.
    const edge = (u: number, v: number) => plus(car.deck(u * .959, .798 + .197 * v), Y, .006 + .057 * v * v);
    const span = steps(p.count(18, 12, 8), -1, 1);
    p.node('wing', [0, .679, 1.898]);
    p.skin('wing', paint, span, 3, edge, Y, plan);
    p.skin('wing', black, span, 1, (u, v) => plus(edge(u, 1), Y, -.065 * v), Z);
  },
}).build();
