/** Two flat decks under the side windows. The rear one opens from the seats to the tail. */
import { type Press, X, Y, Z, type V, plus, mul, mix } from './press.ts';
import { sides, body, black, chrome, dark, paint } from './touring.ts';
import { Coupe } from './coupe.ts';
import { clamp, plan } from './sport.ts';

const { exp, max, sin, PI } = Math;
const hump = (x: number) => exp(-x * x);
// The four pressed covers have a rolled edge and two clips each.
class Covered extends Coupe {
  pod(p: Press, at: V) {
    const name = 'lamp_pod', axis = mul(Z, -1), n = p.count(20, 12, 8);
    p.lathe(name, black, at, axis, [[-.137, .042], [-.062, .089], [0, .095]], n);
    p.lathe(name, 'lamp_drive', at, axis, [[-.013, .095], [.012, .095], [.019, .087], [.02, .001]], n);
    for (const s of sides) p.box(name, chrome, plus(at, [0, .091 * s, -.005]), [.033, .009, .029]);
    p.tube(name, black, plus(at, [0, -.111, .079]), plus(at, [0, -.043, .026]), .02, 7);
  }
}
await new Covered({
  id: 'sbuffo', nose: -1.826, tail: 2.089, inset: .134, screen: -.853, brow: -.452, peak: .344, heel: .661,
  waist: z => .789 + .054 * z + .077 * hump((z + 1.247) / .496) - .321 * max(0, -z - 1.259) ** 2,
  roof: z => 1.184 - .101 * (z + .065) ** 2, crown: .579, camber: .061, bow: .062, pillar: [.104, .086],
  width: z => .809 + .063 * hump((z + 1.129) / .69) + .083 * hump((z - 1.39) / .778),
  flare: (z, h) => clamp(h * 16) * (.027 * hump((z - 1.22) / .658) + .023 * hump((z + 1.206) / .569)),
  jamb: .364, base: .162, gap: .064, spokes: 5, dish: .039, vane: .051, rise: .021, seams: [.409, .541],
  bonnet: (u, t) => (1 - u ** 4) * (.021 + .021 * t - .048 * sin(PI * t)),
  deck: (u, t) => (1 - u ** 4) * (.041 + .018 * (1 - t) + .026 * sin(PI * t)),
  wheels: { works: [.77, .76, .706, .32, 0], road: [.225, .229, .225, .35, 1] },
  lenses: [.748, .035, .021],
  head: [.594, .525, -1.808], brake: [.627, .718, 2.058], pods: [[.105, .512, -1.964], [.302, .515, -1.947]],
  plate: 'B 82  VNT', legend: '2.0 L    •    VOLUME',
  finish(p, car) {
    car.grille(p, -1, body, -.563, .423, .436, .149, 6, .022);
    car.grille(p, -1, 'bumper_F', -.559, .559, .173, .069, 2, .047);
    car.badge(p, .621, .02, .064, .269);
    car.grille(p, 1, body, -.97, .97, .815, .042, 2, .027);
    p.box('bumper_F', dark, [0, .167, -1.798], [1.71, .041, .169], .014);
    for (const s of sides) {
      const oblong = (u: number) => .517 - .023 * u;
      car.lens(p, -1, s, .573, .957, oblong, () => .107, black, .022);
      car.lens(p, -1, s, .598, .917, oblong, u => .074 - .024 * (2 * u - 1) ** 6, 'lamp_head', .032);
      car.lens(p, -1, s, .598, .917, oblong, () => .081, 'lamp_glass', .046);
      car.lens(p, -1, s, .739, .951, () => .323, () => .026, 'lamp_indicator', .047);
      car.grille(p, -1, 'bumper_F', s * .612, s * .927, .196, .077, 1, .039);
      car.grille(p, 1, body, .359 * s, .969 * s, .547, .211, 8, .028);
      car.lens(p, 1, s, .55, .934, () => .697, () => .094, black, .044);
      for (const [a, b, mat] of [[.576, .631, 'lamp_reverse'], [.641, .816, 'lamp_brake'], [.83, .917, 'lamp_indicator']] as const)
        car.lens(p, 1, s, a, b, () => .722, () => .051, mat, .057, 4);
      car.lens(p, 1, s, .579, .915, () => .64, () => .016, 'lamp_tail', .054);
      p.box('bumper_R', dark, [s * .513, .309, 2.042], [.605, .138, .144], .029);
      // A flying buttress on each side of the backlight. The air comes in behind each door.
      const fin = (t: number, v: number) => mix(car.pane(1, s, 1 - v), car.deck(s * (.806 + .194 * v), .641), t);
      p.skin(body, paint, 7, 5, fin, mul(X, s), plan);
      p.skin(body, paint, 7, 4, (t, v) => mix(fin(t, 0), car.deck(.67 * s, t * .641), v), mul(X, -s), plan);
      const vent = (u: number, v: number) => plus(car.flank(s, .477 + u * .301 + .036 * v, .337 + v * .377), X, s * (.018 + .033 * u));
      p.skin(body, black, 4, 4, vent, mul(X, s));
      for (const i of [.16, .324, .492, .664, .831]) p.tube(body, dark, vent(0, i), vent(1, i), .012, 5);
      for (const a of [0, 1]) p.tube(body, dark, vent(a, 0), vent(a, 1), .013);
      // Each louvre has a front edge, a raised trailing edge and a black mouth looking back.
      for (const f of sides) {
        const rear = f > 0, cover = rear ? 'bootlid' : 'bonnet', n = rear ? 8 : 3;
        const lid = rear ? car.deck.bind(car) : car.lid.bind(car);
        for (let j = 0; j < n; j++) {
          const louvre = (u: number, v: number): V => plus(lid(s * ((rear ? .092 : .36) + u * (rear ? .509 : .29)), (rear ? .062 + .099 * j : .327 + .108 * j) + v * .08 + (rear ? .039 : -.035) * u), Y, .014 + .029 * v);
          p.skin(cover, dark, 6, 2, louvre, Y);
          p.skin(cover, black, 6, 1, (u, v) => plus(louvre(u, 1), Y, -.043 * v), Z);
        }
      }
    }
    car.rearWing(p, [0, 1.036, 1.927], 1.797, .251, .154, .672);
  },
}).build();
