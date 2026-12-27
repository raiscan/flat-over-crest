/** Lambkin Cattle Grid. A narrow farm gate, square windows and two eyes either side of the latch. */
import { X, Y, Z, mul, plus, steps, type V } from './press.ts';
import { make, body, lamps, sides, black, dark, chrome } from './touring.ts';
import { band, bowl, enamel, podRail, rack } from './coach.ts';

const { max, sin, PI } = Math;
await make({
  id: 'cattlegrid', nose: -1.886, screen: -.838, brow: -.437, peak: 1.459, tail: 1.746,
  waist: z => .984 + .055 * z - .156 * max(0, -z - 1.191) ** 2,
  roof: z => 1.509 - .039 * (z - .526) ** 2, crown: .619, pillar: [.154, .112],
  jamb: .109, back: .907, base: .222, gap: .071, floor: 3.212, narrow: true, spokes: 5, rise: .044, inset: .116, seams: [.552, .611], cladding: true,
  head: [.354, .715, -1.899], brake: [.602, .944, 1.677], pods: [[.133, .643, -2.037], [.607, .641, -1.996]],
  plate: 'LA17  EWE', legend: 'TWIN    •    4×4',
  finish(p, car) {
    const out = mul(Z, -1), chin = 'bumper_F';
    rack(p, car, -.244, 1.308, .458, .068);
    band(p, car, .249, .082, chrome, .047);
    podRail(p, car);
    p.skin(body, black, steps(15, -.749, .749), 3, (u, v) => car.nose(u, .624 + .154 * v - .046 * u ** 2, .019), out);
    for (const u of steps(9, -.278, .278)) p.skin(body, dark, [u - .011, u + .011], [.631, .766], (x, y) => car.nose(x, y, .035), out);
    enamel(p, car, .715, .086, .053);
    for (const s of sides) {
      bowl(p, car.nose(s * .464, .718, .065), [s * .104, 0, -1], .098);
      car.lens(p, -1, s, .751, .975, u => .682 + .019 * u, () => .044, black, .019);
      car.lens(p, -1, s, .778, .961, u => .685 + .017 * u, () => .027, 'lamp_indicator', .03);
      p.skin(chin, dark, 6, 2, (u, v) => car.nose(s * (.513 + .399 * u), .411 + .038 * u + v * .051, .046), out);
      const eye: V = [s * .372, .284, -1.953];
      p.tube(chin, black, plus(eye, Y, .041), plus(eye, [0, .041, .112]), .016, 7);
      p.lathe(chin, 'caliper', eye, out, [[-.011, .031], [-.011, .046], [0, .055], [.012, .048],
        [.012, .032], [0, .024], [-.011, .031]], p.count(14, 9, 7));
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
      if (!p.lod) p.tube(lamps, chrome, plus(car.lid(s * .59, .379), Y, .007), plus(car.lid(s * .57, .843), Y, .008), .005);
    }
    p.box('bootlid', black, [0, .928, 1.748], [.525, .071, .032], .022);
    p.skin('bootlid', 'plate', 1, 1, (u, v) => [(u - .5) * .238, .928 + (.5 - v) * .062, 1.769], Z,
      (_, u, v) => [(766 + 258 * u) / 1024, (850 + 78 * v) / 1024]);
  },
});
