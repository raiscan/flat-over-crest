/** Folk Passé. Four doors and a long boot with a step over the load bay. */
import { dye, hide } from './cabin.ts';
import { X, Z, mul, plus, steps, Y, type V } from './press.ts';
import { make, sides, body, lamps, black, chrome, dark } from './touring.ts';

const { max, sin, PI } = Math;
const roof = (z: number) => 1.382 - .037 * (z - .745) ** 2 + .022 * Math.tanh((z - 1.069) * 19);
await make({
  cabin: {
    colours: {
      pad: '#202630', fascia: '#764127', edge: '#cfa870', roof: '#acaa98', seat: '#b6b5a3', side: '#155145',
      rim: '#23332f', glove: '#165e50', stitch: '#91c9a0', suit: '#31473d', belt: '#f3c96d',
    },
    wheel: { radius: .18, grip: .017, spokes: [16, 164, 228, 312], hub: .055, boss: [.174, .097] },
    clocks: { revs: [.269, .859, -.385, .048], speed: [.401, .859, -.385, .048], ink: '#8eaaff', ground: '#0e1324',
      needle: '#ff362a', trip: 'bars', counterInk: '#ff5a43', gauges: ['fuel', 'water'] },
    mirror: [.053, 1.204, -.39], roof: [.021, 1.298, -.254], width: .231, pull: true, card: [.763, .797], outlets: .43,
    board(c) {
      // Two shallow arches, one length of walnut below them.
      const line = steps(c.p.count(34, 14, 8), -.737, .737).map((x): V => {
        const d = Math.abs(Math.abs(x - .335) - .078);
        return [x, .852 + .089 * Math.exp(-((d / .081) ** 2)), -.466 - .07 * x * x];
      });
      c.shelf(line, .547, 'pad', 'pad');
      c.pad([0, .793, -.435], [1.445, .047, .039], 'fascia', .008, true);
      c.clock('rpm'); c.clock('speed');
    },
    details(c) {
      for (const s of sides) {
        c.dial([.335, .856 + .025 * s, -.393 - .01 * s], .019, [768, s > 0 ? 0 : 256, 256], 0);
        c.vent([.344 + s * .215, .838, -.415], .102, .073, 6);
      }
      for (const y of [.813, .777]) c.pad([0, y, -.402], [1.4, .004, .01], 'edge');
      c.trip([-.06, .843, -.387], .136, 0);
      c.pad([.053, .839, -.388], [.027, .028, .037], 1, .005, true);
      c.knob([.053, .795, -.373], .012, 0);
    },
    underGlass(p, at) {
      // A ring of samples, fanned out from the brass stud.
      const pin = at(-.038, .624, .016);
      for (const [i, col] of (['side', 7, 2, 3, 1, 'fascia'] as const).entries()) {
        const a = .479 * i - .89, run: V = [-Math.cos(a), .012, -Math.sin(a)], edge: V = [-Math.sin(a), 0, Math.cos(a)];
        const centre = plus(plus(pin, run, .053), Y, i * .0035);
        p.box(body, 'interior', centre, [.134, .004, .046], 0, hide(col), [run, Y, edge]);
        p.box(body, 'interior', plus(plus(centre, run, .048), Y, .0025), [.004, .002, .044], 0, col === 2 ? dye(4) : dye(2), [run, Y, edge]);
      }
      p.lathe(body, 'interior', pin, Y, [[0, .009], [.024, .008], [.025, .001]], 12, dye(3));
    },
  },
  id: 'passe', nose: -2.276, screen: -.905, brow: -.231, peak: 1.868, tail: 2.345,
  waist: z => .867 + .018 * z - .101 * max(0, -z - 1.318) ** 2 - .033 * max(0, z - 1.469) ** 2,
  roof, crown: .63, pillar: [.184, .129], jamb: .188, level: true, back: 1.168, base: .199, gap: .061,
  spokes: 10, pressed: true, rise: .042, inset: .162, seams: [.516, .522],
  head: [.547, .639, -2.239], brake: [.623, .752, 2.283], pods: [], fog: car => car.nose(.728, .308, .05),
  plate: 'V42  FLC', legend: '1.9 L    •    DIESEL',
  finish(p, car) {
    const front = 'bumper_F', rear = 'bumper_R', out = mul(Z, -1), { nose } = car.d;
    const opening = (x: number, v: number, distance: number) => car.nose(x * (.468 + .027 * v), .54 + .219 * v, distance);
    p.skin(body, black, steps(12, -1, 1), 4, (x, v) => opening(x, v, .013), out);
    for (const i of steps(p.count(18, 12, 8), -.963, .963))
      p.skin(body, chrome, [-.012, .012], [.02, .95], (u, v) => opening(i + u, v, .025), out);
    for (const h of [0, .943]) p.skin(body, chrome, steps(10, -1, 1), [h, h + .057], (u, v) => opening(u, v, .027), out);
    const plate = [0, .659, nose - .042] as const;
    p.box(body, chrome, [...plate], [.111, .111, .029], .005);
    p.skin(body, 'plate', 1, 1, (u, v) => [.1 * (.5 - u), plate[1] + .1 * (.5 - v), plate[2] - .015], out,
      (_, u, v) => [(544 + 192 * u) / 1024, (544 + 192 * v) / 1024]);
    const intake = (u: number, v: number) => car.nose(u, .254 + .111 * v, .031);
    p.skin(front, black, steps(12, -.923, .923), 3, intake, out);
    if (p.lod < 2) for (const v of [.19, .49, .79])
      p.skin(front, dark, steps(12, -.91, .91), [0, .01], (u, t) => plus(intake(u, v), [0, t, -.01]), out);
    // The bright strips form one line from the grille round to the boot.
    for (const f of sides) {
      const part = f < 0 ? front : rear;
      p.skin(part, black, steps(16, -1, 1), [0, .22, .86, 1], (u, v) => car.face(f, u, .398 + .082 * v, .029 + .01 * sin(PI * v)), mul(Z, f));
      if (p.lod < 2) p.skin(part, chrome, steps(16, -1, 1), [.462, .474], (u, h) => car.face(f, u, h, .041), mul(Z, f));
    }
    for (const s of sides) {
      const mid = (u: number) => .643 - .024 * u ** 3;
      const span = (u: number) => .074 + .019 * sin(PI * u) - .021 * u ** 3;
      car.lens(p, -1, s, .51, 1, mid, u => span(u) + .012, black, .008);
      car.lens(p, -1, s, .524, .974, mid, span, chrome, .014);
      car.lens(p, -1, s, .542, .876, mid, u => span(u) - .012, 'lamp_head', .018);
      car.lens(p, -1, s, .879, .972, () => .631, u => .065 - .017 * u, 'lamp_indicator', .021, 4);
      // Two bowls behind the ribbed glass and a recessed pair of fog lights in the apron.
      for (const u of [.633, .784]) {
        const centre = car.nose(s * u, .639, .035), axis: [number, number, number] = [s * (u < .7 ? .139 : .325), 0, -1];
        const n = p.count(18, 12, 8);
        p.lathe(lamps, dark, centre, axis, [[-.016, .058], [.004, .057], [.004, .052]], n);
        p.lathe(lamps, chrome, centre, axis, [[.004, .052], [.005, .044]], n);
        p.lathe(lamps, 'lamp_head', centre, axis, [[.004, .044], [.003, .001]], n);
        if (!p.lod) p.tube(lamps, 'lamp_reflector', centre, plus(centre, axis, .012), .013, 10, true);
      }
      p.skin(front, dark, 5, 2, (u, v) => car.nose(s * (.573 + .317 * u), .259 + .101 * v, .046), out);
      p.skin(front, 'lamp_drive', 5, 2, (u, v) => car.nose(s * (.615 + .226 * u), .277 + .062 * v, .05), out);
      // Two flutes in the apron glass catch light at the ends of the bumper.
      if (p.lod < 2) for (const u of [.677, .779])
        p.tube(front, 'lamp_glass', car.nose(s * u, .277, .053), car.nose(s * u, .339, .053), .004, 5);
      if (!p.lod) for (let i = 0; i < 9; i++) {
        const u = s * (.568 + .034 * i);
        p.tube(lamps, 'lamp_glass', car.nose(u, .584, .042), car.nose(u, .699, .045), .005, 5);
      }
      // The red brow stretches from one side of the rear quarter to the other.
      const brow = (u: number) => .747 + .05 * sin(PI * u) + .01 * u;
      car.lens(p, 1, s, .596, 1, u => .709 + .03 * sin(PI * u), u => .146 - .019 * u, black, .015);
      car.lens(p, 1, s, .615, .995, brow, () => .067, 'lamp_brake', .022);
      car.lens(p, 1, s, .617, .994, u => brow(u) - .091, () => .019, 'lamp_indicator', .022);
      car.lens(p, 1, s, .617, .862, () => .619, () => .037, 'lamp_tail', .022);
      car.lens(p, 1, s, .865, .994, () => .611, () => .028, 'lamp_reverse', .022, 4);
      p.skin(rear, 'lamp_tail', 5, 1, (u, v) => car.tail(s * (.63 + .259 * u), .419 + v * .032, .041), Z);
      // On the doors the strip sits down at the foot, clear of the start number.
      for (const [l, r] of [[car.front, -1.801], [1.79, car.rear]]) {
        const z = steps(p.count(12, 7, 3), l, r);
        p.skin(body, black, z, [0, .15, .8, 1], (z, v) => plus(car.flank(s, z, .398 + .082 * v), X, s * (.005 + .013 * sin(PI * v))), mul(X, s));
        const f = l === car.front ? -1 : 1, edge = f < 0 ? l : r;
        p.skin(body, black, 1, [0, .15, .8, 1], (u, v) => plus(car.flank(s, edge, .398 + .082 * v), [s * .013 * (1 - u), 0, f * .033 * u]), [s, 0, f]);
        if (p.lod < 2) p.skin(body, chrome, z, [.457, .469], (z, h) => plus(car.flank(s, z, h), X, s * .022), mul(X, s));
      }
      const sill = steps(p.count(10, 6, 4), -.935, .935);
      p.skin(body, black, sill, [0, .16, .84, 1], (z, v) => plus(car.flank(s, z, .219 + v * .071), X, s * (.056 - .021 * v)), mul(X, s));
      p.skin(body, chrome, sill, [.234, .244], (z, h) => plus(car.flank(s, z, h), X, s * .056), mul(X, s));
      // A pair of low, bowed rails, each picked up on three rubber feet.
      for (const z of [-.066, .775, 1.748])
        p.box(body, black, [s * .542, roof(z) + .036, z], [.061, .064, .153], p.lod ? 0 : .019);
      const line = (z: number) => roof(z) + .072 - .033 * ((z - .843) / .991) ** 10;
      const rail = steps(p.count(14, 9, 5), -.126, 1.809);
      p.skin(body, dark, steps(p.count(8, 6, 5), 0, 2 * PI), rail, (a, z) => [s * .542 + .02 * Math.cos(a), line(z) + .018 * sin(a), z],
        a => [Math.cos(a), sin(a), 0]);
    }
    if (!p.lod) p.tube(body, black, [0, roof(1.474) + .026, 1.474], [0, roof(1.474) + .211, 1.71], .005, 6);
    p.box('bootlid', chrome, [0, .814, 2.353], [.416, .017, .014], p.lod ? 0 : .006);
  },
});
