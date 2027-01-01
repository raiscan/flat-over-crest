/** Norrbo Boxroom. A short cabin between a long bonnet and a full-height boot. */
import { X, Y, Z, mul, plus, steps, type V } from './press.ts';
import { make, sides, body, lamps, black, chrome, dark } from './touring.ts';
import { band, enamel, intake, podRail, sealed } from './coach.ts';

const { max } = Math;
await make({
  cabin: {
    colours: {
      pad: '#172131', fascia: '#303744', edge: '#aa583b', roof: '#bbbec2', seat: '#9c9b92', side: '#203154',
      rim: '#172335', glove: '#768399', stitch: '#d03429', suit: '#24334a', belt: '#d7432b',
    },
    wheel: { radius: .182, grip: .016, spokes: [0, 180, 270], hub: .051, boss: [.234, .093] },
    clocks: { revs: [.262, .853, -.404, .045], speed: [.4, .853, -.404, .045], ink: '#f7f7e3', ground: '#0e1016',
      needle: '#ffcd39', trip: 'drums', ring: false, gauges: ['fuel', 'water', 'volts'] },
    mirror: [.06, 1.242, -.389], roof: [.023, 1.308, -.298], width: .234, pull: true, card: [.765, .86], outlets: .57,
    board(c) {
      // Four square vents at the break in the shelf. The hood is as straight as the rest of the car.
      c.shelf([[-.72, .857, -.48], [.054, .857, -.48], [.073, .934, -.48],
        [.598, .934, -.48], [.61, .846, -.492], [.724, .846, -.492]], .51, 'pad', 'fascia', .011);
      c.pad([.334, .851, -.461], [.495, .152, .082], 0, .013, true);
      c.clock('rpm', null); c.clock('speed', null);
    },
    details(c) {
      const { p } = c;
      c.pad([.331, .929, -.432], [.518, .017, .141], 'pad', .004);
      for (const [i, x] of [.195, .331, .467].entries())
        c.dial([x, i === 1 ? .862 : .835, i === 1 ? -.407 : -.398], .021, [768, i * 256, 256], null);
      for (const x of [-.25, -.182, .021, .088]) c.vent([x, .837, -.414], .061, .062, 5);
      c.trip([-.081, .834, -.413], .132, 'side');
      c.pad([-.041, .777, -.393], [.658, .013, .022], 'side');
      c.knob([.636, .808, -.439], .026, 0);
      // A parcel on its way to the box room, taped twice and marked with two arrows.
      const parcel: V = [-.109, .895, -.57];
      c.pad(parcel, [.122, .079, .099], 5, .005);
      for (const s of sides) {
        c.pad(plus(parcel, [s * .038, 0, 0]), [.014, .081, .101], 3);
        const x = parcel[0] + .012 * s, y = parcel[1];
        c.pad([x, y, -.519], [.004, .027, .003], 0);
        for (const a of sides) p.tube('interior', 'trim', [x, y + .014, -.517], [x + a * .007, y + .006, -.517], .002, 5);
      }
      c.pad(plus(parcel, [0, .041, 0]), [.052, .002, .032], 2);
    },
  },
  id: 'boxroom', nose: -2.257, screen: -.807, brow: -.312, peak: 1.125, deck: 1.526, tail: 2.464,
  waist: z => .882 + .012 * z - .055 * max(0, -z - .98) - .01 * max(0, z - 1.58),
  roof: z => 1.356 - .044 * (z - .473) ** 2, crown: .633, pillar: [.283, .17],
  jamb: .224, level: true, back: 1.148, base: .188, gap: .053, spokes: 4, wheelFace: dark, vane: .077, rise: .025, inset: .102, seams: [.542, .524],
  head: [.53, .667, -2.248], brake: [.652, .784, 2.438], pods: [[.262, .686, -2.416]], podScale: 1.22,
  plate: 'E98  NRB', legend: '2.3    •    TURBO',
  wing(p, foot) {
    // A thick rubber lip follows the boot at each end. A pair of screws holds its metal strip.
    const span = steps(p.count(14, 8, 4), -1, 1), chord = p.lod ? [0, .52, 1] : [0, .22, .54, .81, .96, 1];
    const at = (u: number, v: number, h: number) => plus(foot, [
      .716 * u * (1 - .038 * v), -.01 - .028 * u ** 4 + h * (.015 + .094 * v ** 1.5), -.091 + .175 * v - .052 * u ** 4,
    ]);
    p.skin('wing', black, span, chord, (u, v) => at(u, v, 1), Y);
    p.skin('wing', black, span, [0, 1], (u, v) => at(u, v, 0), mul(Y, -1));
    for (const s of sides) {
      p.skin('wing', black, chord, [0, 1], (v, h) => at(s, v, h), mul(X, s));
      p.skin('wing', black, span, [0, 1], (u, h) => at(u, s > 0 ? 1 : 0, h), mul(Z, s));
    }
    if (p.lod) return;
    p.skin('wing', dark, span, [.27, .48], (u, h) => plus(at(.968 * u, 1, h), Z, .004), Z);
    for (const s of sides) p.lathe('wing', chrome, at(s * .883, 1, .37), Z, [[0, .007], [.008, .007], [.009, .001]], 6);
  },
  finish(p, car) {
    const out = mul(Z, -1), bars = steps(p.count(14, 8, 6), -.434, .434);
    band(p, car, .317, .083, black, .058);
    podRail(p, car);
    p.skin(body, chrome, bars, [.559, .775], (x, y) => car.nose(x, y, .014), out);
    intake(p, body, (x, v) => car.nose(.419 * x, .571 + .192 * v, .019), 5, dark, .021);
    intake(p, 'bumper_F', (x, v) => car.nose(.433 * x, .198 + .093 * v, .031), 2);
    enamel(p, car, .668, .105, .05);
    for (const s of sides) {
      const low = () => .665, half = () => .112;
      car.lens(p, -1, s, .446, 1, low, half, black, .014);
      car.lens(p, -1, s, .459, .966, low, () => .105, chrome, .019);
      // Twin full-height sealed beams. The inner unit is the wider of the two.
      for (const [a, b] of [[.471, .68], [.689, .855]])
        sealed(p, car, s, a, b, low, .089, .036);
      car.lens(p, -1, s, .868, .99, low, () => .101, 'lamp_indicator', .027, 5);
      p.skin('bumper_F', black, 7, 1, (u, v) => car.nose(s * (.489 + .391 * u), .212 + .09 * v, .038), out);
      sealed(p, car, s, .593, .839, () => .257, .034, .044, 'lamp_reflector', 'bumper_F');
      car.lens(p, 1, s, .616, .999, () => .732, () => .181, black, .01);
      for (const [j, material] of ['lamp_tail', 'lamp_reverse', 'lamp_brake', 'lamp_indicator'].entries()) {
        const y = .604 + .085 * j;
        car.lens(p, 1, s, .641, .989, () => y, () => .037, material, .022, 8);
        if (!p.lod) for (const t of [.759, .877])
          p.skin(lamps, dark, [t, t + .006], [-.035, .035], (u, v) => car.tail(s * u, y + v, .036), Z);
      }
      const trim = (z: number, h: number) => plus(car.flank(s, z, h), X, s * .021);
      p.skin(body, black, steps(12, -.961, .961), [.264, .314], trim, mul(X, s));
      p.skin(body, chrome, steps(12, -.96, .96), [.291, .303], (z, h) => plus(trim(z, h), X, s * .006), mul(X, s));
      const seam = steps(14, -1.96, 2.29);
      p.skin(body, chrome, seam, [0, .011], (z, h) => trim(z, car.d.waist(z) - .08 + h), mul(X, s));
    }
    // Two raised edges at either side of the long bonnet.
    for (const s of sides) p.skin('bonnet', dark, [.573, .582], steps(11, .05, .96), (x, t) => plus(car.lid(s * x, t), Y, .003), Y);
    p.box('bootlid', chrome, [0, .844, 2.47], [.78, .014, .012]);
  },
});
