/** The front half is still the little saloon. The back half has a pair of cupboards. */
import { Press, type V, X, Y, Z, mul, plus, steps } from './press.ts';
import { body, black, dark, paint, sides, tag } from './touring.ts';
import { Sport, clamp, plan } from './sport.ts';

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
    p.skin(body, black, 7, 5, fin, [s, 0, -.63]);
    for (const t of [.147, .293, .453, .612, .772, .928]) {
      const louvre = (u: number, v: number) => plus(fin(u, t), [s * .017, -.035, -.021], v);
      p.skin(body, dark, 6, 1, louvre, [s, .43, -.37]);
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
  id: 'bousculade', nose: -1.809, tail: 1.851, inset: .119, screen: -.963, brow: -.526, peak: 1.397,
  waist: z => .874 + .019 * z - .186 * max(0, -z - .985) ** 2,
  roof: z => 1.247 - .037 * (z - .271) ** 2, crown: .536, pillar: [.378, .218],
  width: z => .699 - .042 * max(0, abs(z) - 1.11) ** 2,
  flare: (z, h) => clamp(h * 17.1) * (.174 * clamp((z - .547) / .177) + .057 * clamp((-z - .69) / .31)),
  jamb: .534, base: .188, gap: .062, spokes: 7, dish: .036, rise: .036, seams: [.432, .478],
  wheels: { works: [.592, .337, .091, .315, 0], road: [.319, .335, .36, .331, 0] },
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
        const edge = (v: number) => plus(car.flank(s, z, .796 + .062 * v), X, s * .009);
        p.tube(body, black, edge(0), edge(1), .011, 4);
      }
      p.box('bonnet', black, car.lid(s * .545, .674), [.134, .032, .203], .013);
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
