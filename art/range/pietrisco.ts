/** A raised wedge with an air intake on each shoulder and a roll bag between the rails. */
import { hide } from './cabin.ts';
import { type Press, type V, X, Y, Z, mul, mix, plus, steps } from './press.ts';
import { body, black, chrome, dark, paint, sides } from './touring.ts';
import { Coupe } from './coupe.ts';
import { plan, clamp } from './sport.ts';

const { abs, exp, max, sin, PI } = Math;
const swell = (t: number) => exp(-t * t);
class Wedge extends Coupe {
  pod(p: Press, at: V) {
    const name = 'lamp_pod';
    p.box(name, dark, plus(at, Z, .068), [.228, .137, .137], .019);
    p.box(name, black, at, [.224, .131, .037], .011);
    p.box(name, 'lamp_drive', plus(at, Z, -.018), [.197, .098, .009], .004);
    p.box(name, 'lamp_glass', plus(at, Z, -.024), [.201, .102, .009], .004);
    for (const x of [-.05, 0, .05]) p.box(name, dark, plus(at, [x, 0, -.024]), [.004, .099, .004]);
  }
}
await new Wedge({
  cabin: {
    colours: {
      pad: '#20252a', fascia: '#556236', edge: '#e77531', roof: '#262e28', seat: '#a7c653', side: '#374335',
      rim: '#191d1c', glove: '#95b94c', stitch: '#f38643', suit: '#384833', belt: '#ed722e',
    },
    wheel: { radius: .164, grip: .019, spokes: [3, 177, 245, 295], hub: .059, flat: .79, band: .061, depth: -.223 },
    clocks: { revs: [.273, .855, -.39, .049], speed: [.397, .855, -.39, .049], ink: '#c1ff69', ground: '#0a1517',
      needle: '#ff742b', ring: false, trip: 'bars' },
    mirror: [.056, 1.236, -.371], roof: [.023, 1.292, -.18], width: .208, head: 1.073,
    post: [[.55, 1.21, -.194], [.698, .91, -.699]], card: [.71, .908], outlets: .63,
    board(c) {
      c.shelf([[-.71, .884, -.449], [-.084, .884, -.475], [.012, .929, -.477], [.127, .897, -.446],
        [.203, .942, -.454], [.466, .942, -.454], [.54, .881, -.44], [.709, .901, -.438]], .437, 'pad', 'fascia', .007);
      c.pad([.335, .852, -.449], [.316, .161, .086], 0, .011, true);
      c.clock('rpm', null); c.clock('speed', null);
    },
    details(c) {
      const { p } = c, normal: V = [0, .375, .927];
      // Six sides to the clocks, the air jets and even the buttons under the thumbs.
      for (const x of [.273, .397]) {
        const at: V = [x, .855, -.39];
        p.lathe('interior', 'interior', at, normal, [[-.028, .069], [0, .069], [.002, .057]], 6, hide('side'));
        p.lathe('interior', 'interior', at, normal, [[.003, .063], [.003, .06]], 6, hide('seat'));
      }
      const hub = p.node('steering_wheel').translation;
      for (const s of sides) for (const h of [-.011, .011])
        p.lathe('steering_wheel', 'interior', plus(hub, [s * .094, h, 0]), Z,
          [[-.007, .011], [.004, .011], [.005, .001]], 6, hide(h < 0 ? 'edge' : 'seat'));
      for (const x of [.132, .557, .635]) {
        const at: V = [x, .851, -.404];
        p.lathe('interior', 'interior', at, normal, [[-.068, .046], [.003, .046], [.008, .039]], 6, hide(4));
        p.lathe('interior', 'interior', at, normal, [[.003, .041], [.003, .001]], 6, hide(0));
        for (const y of [-.016, 0, .016]) c.pad(plus(at, [0, y, .009 - .405 * y]), [.067, .004, .008], 'fascia', 0, true);
      }
      c.pad([-.016, .828, -.441], [.217, .152, .091], 0, .009, true);
      c.trip([-.043, .858, -.395], .136, 'side');
      // A hinged red cover over the starter. Lift first, then press.
      c.pad([-.045, .791, -.36], [.05, .043, .029], 1, .005, true);
      c.pad([-.045, .813, -.364], [.059, .009, .014], 4, 0, true);
      // Three stones from the first climb. Each sits in the hollow of the one below.
      c.pad([-.143, .879, -.53], [.131, .012, .107], 0, .005);
      const stone = (at: V, r: number, h: number, lean: number, colour: number) =>
        p.lathe('interior', 'interior', at, [lean, 1, lean / 2],
          [[0, .66 * r], [.29 * h, r], [.69 * h, .91 * r], [h, .63 * r], [h, .001]], 7, hide(colour));
      stone([-.145, .884, -.531], .046, .027, .06, 4);
      stone([-.14, .909, -.531], .034, .023, -.19, 5);
      stone([-.146, .93, -.53], .021, .024, .12, 2);
    },
  },
  id: 'pietrisco', nose: -2.244, tail: 2.281, inset: .155, screen: -1.195, brow: -.295, peak: .562, heel: 1.464,
  waist: z => .852 + .062 * z + .104 * swell((z + 1.344) / .414) - .299 * max(0, -z - 1.55) ** 2,
  roof: z => 1.181 - .138 * (z - .142) ** 2, crown: .597, camber: .067, bow: .179, pillar: [.663, .091],
  width: z => .832 + .086 * swell((z + 1.373) / .743) + .121 * swell((z - 1.467) / .91),
  flare: (z, h) => clamp(h * 14) * (.039 * swell((abs(z) - 1.323) / .78) - .053 * swell((z - .26) / .58)),
  jamb: .492, base: .224, gap: .068, spokes: 9, dish: .033, vane: .082, cladding: true, rise: -.048, seams: [.438, .596],
  bonnet: (u, t) => (1 - u ** 4) * (.058 * t - .048 - .041 * sin(t * PI)),
  deck: (u, t) => (1 - u ** 4) * (.041 + .063 * (1 - t)),
  wheels: { works: [.037, .04, .045, .379, 1], road: [.147, .159, .17, .281, 1] },
  head: [.643, .577, -2.257], brake: [.626, .817, 2.257], pods: [[.167, .529, -2.398]],
  plate: 'P 23  SSO', legend: 'V10     •     5.2',
  finish(p, car) {
    const n = p.count(18, 12, 6);
    car.grille(p, -1, body, -.507, .507, .452, .107, 3, .031);
    car.badge(p, .553, .044, .066);
    car.grille(p, 1, body, -.964, .964, .873, .067, 3, .026);
    p.box('bumper_F', chrome, [0, .216, -2.246], [1.337, .045, .107], .02);
    p.box('bumper_R', chrome, [0, .224, 2.209], [1.412, .061, .254], .022);
    for (const s of sides) {
      const slash = (u: number) => .495 + .127 * u;
      car.lens(p, -1, s, .542, .983, slash, u => .105 - .063 * u ** 3, black, .023);
      car.light(p, [s * .643, .577, -2.257], .079, [.534 * s, .124, -.835]);
      car.lens(p, -1, s, .581, .961, slash, u => .093 - .066 * u ** 3, 'lamp_glass', .083);
      car.lens(p, -1, s, .81, .932, u => .469 + .043 * u, () => .012, 'lamp_indicator', .042);
      car.lens(p, -1, s, .378, .932, u => .319 + .019 * u, u => .071 - .034 * u, dark, .044);
      car.lens(p, -1, s, .439, .856, u => .319 + .019 * u, u => .057 - .034 * u, black, .057);
      car.grille(p, 1, body, s * .353, s * .965, .623, .255, 7, .029);
      for (const [a, b, h, mat] of [[.43, .956, .837, 'lamp_tail'], [.592, .941, .788, 'lamp_brake'],
        [.702, .916, .746, 'lamp_indicator'], [.52, .631, .709, 'lamp_reverse']] as const)
        car.lens(p, 1, s, a, b, u => h + .033 * u, () => .015, mat, .057);
      // The mudguard grows into a triangular intake just behind the shut line.
      const scoop = (u: number, v: number) => {
        const z = .498 + .44 * u - v * .136;
        return plus(car.flank(s, z, .302 + v * .489), X, s * (.016 + .084 * u));
      };
      p.skin(body, black, 6, 5, scoop, [s, 0, -.43]);
      p.skin(body, dark, 1, 4, (u, v) => plus(scoop(1, v), [s * -.124, 0, .164], u), [s, 0, .76]);
      for (const v of [0, 1]) p.skin(body, dark, 6, 1, (u, t) => plus(scoop(u, v), X, -.158 * s * t), mul(Y, 2 * v - 1));
      p.box(body, dark, [s * .852, .234, 0], [.147, .061, 1.853], .021);
      // A trumpet, a bent hose and two band clamps on the snorkel.
      const mouth: V = [.704 * s, 1.211, .482], axis: V = [.118 * s, .091, -.989];
      p.lathe(body, dark, mouth, axis, [[-.419, .073], [-.157, .081], [-.039, .115], [.009, .113]], n);
      p.lathe(body, black, mouth, axis, [[.01, .114], [.022, .093], [.003, .001]], n);
      for (const t of [-.279, -.155]) p.lathe(body, chrome, mouth, axis, [[t, .085], [t + .017, .085]], n);
      const elbow = plus(mouth, axis, -.387);
      p.tube(body, dark, elbow, [.762 * s, .876, 1.17], .109, n, true);
      p.tube(body, black, [.623 * s, .856, .656], plus(mouth, axis, -.181), .041, 6);
      const rail = (t: number) => plus(car.roof(s * .793, t), Y, .068);
      p.tube(body, dark, rail(.044), rail(.973), .019, 7);
      for (const t of [.047, .97]) p.tube(body, black, car.roof(s * .793, t), rail(t), .03, 7, true);
      p.tube(body, dark, [.48 * s, 1.291, .329], [.48 * s, 1.291, .587], .021, 6);
    }
    for (const z of [.329, .543]) p.tube(body, black, [-.491, 1.284, z], [.491, 1.284, z], .021, 6);
    const bag: V = [0, 1.365, .444];
    p.box(body, dark, bag, [.829, .146, .266], .072);
    for (const x of [-.266, .266]) p.box(body, 'caliper', plus(bag, X, x), [.036, .154, .271], .015);
    const lip = (u: number, v: number) => plus(car.deck(u, .788 + .212 * v), Y, .094 * v ** 2 * (1 - .56 * u ** 4));
    p.node('wing', lip(0, 1));
    p.skin('wing', paint, steps(n, -.979, .979), 4, lip, Y, plan);
    p.skin('wing', dark, steps(n, -.979, .979), 2, (u, v) => mix(lip(u, 1), car.deck(u, 1), v), Z);
    for (const i of [-2, -1, 0, 1, 2]) p.box('bumper_R', dark, [i * .133, .315, 2.234], [.021, .168, .217], .008);
  },
}).build();
