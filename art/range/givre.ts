/** A low blue drop with four lamps. The two long pockets continue up into the wings. */
import { Press, X, Y, Z, plus, mul, steps, type V } from './press.ts';
import { sides, body, black, dark, chrome, lamps, tag, paint } from './touring.ts';
import { Coupe } from './coupe.ts';
import { clamp, plan } from './sport.ts';

const { max, exp, sin, cos, PI } = Math;
const swell = (x: number) => exp(-x * x);
class Drop extends Coupe {
  pod(p: Press, at: V) {
    // The upper pair live in the nose even on the road car. Only the two low lamps unbolt.
    if (at[1] < .4) super.pod(p, at);
    else this.light(p, at, .068, [Math.sign(at[0]) * .075, .065, -1], 'lamp_drive', lamps);
  }
  sides(p: Press, s: number) {
    super.sides(p, s);
    const name = 'mirror_' + tag(s), node = p.node(name), foot = node.translation;
    node.parts.length = 0;
    const mirror = plus(foot, [s * .114, .075, -.064]);
    p.tube(name, chrome, foot, mirror, .011, 7);
    p.lathe(name, chrome, mirror, Z, [[-.092, .001], [-.079, .034], [-.043, .061], [.006, .064], [.009, .056]], p.count(16, 10, 7));
    p.lathe(name, 'mirror', mirror, Z, [[.007, .056], [.008, .001]], p.count(16, 10, 7));
  }
}

await new Drop({
  id: 'givre', nose: -1.876, tail: 1.974, inset: .217, screen: -.726, brow: -.224, peak: .598, heel: 1.311,
  waist: z => .677 + .051 * swell((z - 1.13) / .548) + .047 * swell((z + 1.06) / .432)
    - .352 * max(0, -z - 1.114) ** 2 - .442 * max(0, z - 1.37) ** 2,
  roof: z => 1.056 - .19 * (z - .174) ** 2, crown: .531, camber: .074, bow: .126, pillar: [.417, .082],
  width: z => .705 + .041 * swell((z - 1.01) / .51) + .026 * swell((z + 1.066) / .519) - .148 * max(0, Math.abs(z) - 1.13) ** 2,
  flare: (z, h) => .012 * clamp(h * 8) * swell((z - 1.06) / .49),
  jamb: .442, base: .163, gap: .063, spokes: 8, rise: .018, seams: [.368, .394],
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
    for (const s of sides) {
      const centre: V = [s * .512, .562, -1.883], axis: V = [.186 * s, .081, -1];
      const pocket = (a: number, t: number): V => {
        const z = -.106 + .51 * t;
        return [s * (.507 + .046 * t + (.122 - .066 * t) * sin(a)), .558 + .126 * t + (.115 - .112 * t) * cos(a), -1.747 + z];
      };
      p.skin(lamps, dark, steps(p.count(24, 14, 9), 0, 2 * PI), 4, pocket,
        a => [s * sin(a), cos(a), -.2], undefined, 1, true);
      p.skin(lamps, 'lamp_glass', steps(p.count(14, 8, 6), -PI / 2, PI / 2), 4, (a, t) =>
        plus(pocket(a, t), Y, .011 * (1 - t)), a => [s * sin(a), cos(a), -.28]);
      car.light(p, centre, .097, axis);
      car.lens(p, -1, s, .768, .962, () => .407, () => .023, 'lamp_indicator', .026, 6);
      for (const f of sides) {
        const bumper = f < 0 ? 'bumper_F' : 'bumper_R';
        p.skin(bumper, chrome, p.count(14, 8, 6), [0, .23, .77, 1], (u, t) =>
          car.face(f, s * (.425 + .575 * u), (f < 0 ? .289 : .33) + t * .048, .042 + .016 * sin(PI * t)), mul(Z, f));
      }
      car.lens(p, 1, s, .631, .981, () => .511, u => .07 - .023 * (2 * u - 1) ** 4, chrome, .018);
      car.lens(p, 1, s, .647, .966, () => .51, () => .059, black, .022);
      for (const [a, b, mat] of [[.663, .726, 'lamp_reverse'], [.736, .853, 'lamp_brake'], [.861, .949, 'lamp_indicator']] as const)
        car.lens(p, 1, s, a, b, () => .522, () => .032, mat, .033, 5);
      car.lens(p, 1, s, .67, .946, () => .472, () => .011, 'lamp_tail', .034, 6);
      for (let j = 0; j < 4; j++) {
        const gill = (u: number, t: number) => plus(car.deck(s * (.65 + u * .271), .17 + .126 * j + t * .076), Y, .008 + t * .012);
        p.skin('bootlid', black, 5, 1, gill, Y);
        if (!p.lod) p.tube('bootlid', chrome, gill(0, 1), gill(1, 1), .004, 4);
        p.skin(body, black, 2, 2, (u, v) => plus(car.flank(s, .611 + .045 * j + .036 * v + u * .019, .536 + .118 * v), X, s * .009), mul(X, s));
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
