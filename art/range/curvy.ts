/** Honcho Curvy. A tall windscreen, deep rubber corners and a separately latched rear window. */
import { dye } from './cabin.ts';
import { X, Y, Z, mul, plus, steps, type V } from './press.ts';
import { make, sides, body, lamps, black, chrome, dark } from './touring.ts';

const { sin, cos, PI, max } = Math, spareAt: V = [0, .864, 2.175];
await make({
  cabin: {
    colours: {
      pad: '#393a3d', fascia: '#a1292b', edge: '#f4cb8d', roof: '#b5a693', seat: '#7b212e', side: '#443c36',
      rim: '#393938', glove: '#b13525', stitch: '#ffe6b7', suit: '#a33622', belt: '#fcb43c',
    },
    wheel: { radius: .184, grip: .018, spokes: [9, 171, 206, 334], hub: .063, boss: [.155, .106] },
    clocks: { revs: [.401, .864, -.398, .046], speed: [.289, .866, -.396, .055], ink: '#beffdf', ground: '#151c1a',
      needle: '#fb5c15', trip: 'bars', ring: false, counterInk: '#c3f6c9', gauges: ['fuel', 'water'] },
    mirror: [.038, 1.231, -.403], roof: [.028, 1.311, -.342], width: .208, outlets: .291, pull: true, card: [.765, .779], head: 1.122,
    board(c) {
      // A high binnacle with the picnic tray scooped out of the passenger half.
      c.shelf([[-.74, .828, -.44], [-.322, .836, -.46], [-.229, .803, -.445], [.081, .804, -.452],
        [.181, .931, -.444], [.313, .958, -.448], [.462, .939, -.449], [.573, .821, -.415], [.737, .821, -.414]],
        .492, 'pad', 'side', .034);
      c.pad([.33, .854, -.462], [.41, .167, .09], 'pad', .031, true);
      c.clock('speed', 0); c.clock('rpm', 0);
    },
    details(c) {
      const { p } = c;
      c.dial([.197, .844, -.389], .025, [768, 0, 256], 0);
      c.dial([.479, .842, -.386], .025, [768, 256, 256], 0);
      c.pad([-.103, .788, -.431], [.351, .025, .184], 'fascia', .011);
      c.pad([-.103, .809, -.344], [.352, .025, .013], 'side', .006);
      c.trip([.002, .851, -.425], .127, 0);
      c.vent([.625, .801, -.364], .093, .069, 4);
      // A tartan flask. The cup screws over the neck.
      const foot: V = [-.131, .793, -.447];
      const band = (a: number, b: number, r: number, ink: number) =>
        p.lathe('interior', 'interior', foot, Y, [[a, r], [b, r], [b, .0001]], 18, dye(ink));
      band(0, .108, .039, 1);
      for (const h of [.024, .054, .084]) band(h, h + .005, .0396, 2);
      for (let i = 0; i < 12; i++) {
        const a = PI * i / 6;
        p.skin('interior', 'interior', [a, a + .109], [.005, .103], (u, y) =>
          plus(foot, [.04 * sin(u), y, .04 * cos(u)]), [sin(a), 0, cos(a)], dye(2));
      }
      band(.098, .111, .041, 4); band(.11, .141, .033, 2);
      band(.128, .133, .0334, 4);
    },
  },
  id: 'curvy', nose: -2.136, screen: -.831, brow: -.321, peak: 1.75, tail: 2.035,
  waist: z => 1.036 + .024 * z - .112 * max(0, -z - 1.085) ** 2 + .043 * max(0, z - .905) ** 2,
  roof: z => 1.603 - .025 * (z - .686) ** 2, crown: .672, pillar: [.154, .132],
  jamb: .223, level: true, back: 1.153, base: .265, gap: .087, spokes: 5, vane: .065, dish: .018, cladding: true, rise: .05, inset: .144, seams: [.601, .531],
  head: [.556, .765, -2.11], brake: [.635, .852, 2.018], pods: [[.243, .696, -2.268]], podScale: 1.13, covers: true,
  plate: 'Y68  HNC', legend: '2 L    •    FOUR', spare: spareAt,
  finish(p, car) {
    const { tail, nose } = car.d, front = 'bumper_F', rear = 'bumper_R', out = mul(Z, -1);
    // A rubber bar curls up at the corners. The lamps sit in two separate pockets on either side of the cooling slot.
    const chin = (u: number, v: number) => car.nose(u, .364 + .188 * v, .058 + .027 * sin(PI * v));
    p.skin(front, black, steps(p.count(20, 14, 8), -1, 1), [0, .096, .261, .76, .957, 1], chin, out);
    p.skin(front, dark, steps(12, -.618, .618), 2, (u, v) => plus(chin(u, .102 + .266 * v), Z, -.009), out);
    p.skin(body, black, steps(10, -.5, .5), 4, (u, v) => car.nose(u, .643 + .181 * v, .012), out);
    for (const y of [.661, .711, .763, .806])
      p.skin(body, dark, steps(9, -.492, .492), [0, .013], (u, t) => car.nose(u, y + t, .024), out);
    const sign = (y: number) => car.nose(0, y, .033);
    p.box(body, chrome, sign(.735), [.128, .127, .018], .006);
    p.skin(body, 'plate', 1, 1, (u, v) => plus(sign(.735), [.116 * (.5 - u), .116 * (.5 - v), -.01]), out,
      (_, u, v) => [(544 + 192 * u) / 1024, (544 + 192 * v) / 1024]);
    p.box('lamp_pod', black, [0, .582, nose - .056], [.622, .038, .094], .015);
    for (const s of sides) {
      const line = (u: number) => .75 + .03 * u;
      car.lens(p, -1, s, .512, 1, line, u => .112 - .034 * (2 * u - 1) ** 6, black, .014);
      car.lens(p, -1, s, .53, .982, line, u => .099 - .03 * (2 * u - 1) ** 6, chrome, .022);
      car.lens(p, -1, s, .548, .882, line, u => .084 - .018 * (2 * u - 1) ** 6, 'lamp_head', .027);
      car.lens(p, -1, s, .876, .979, () => .771, u => .086 - .031 * u ** 4, 'lamp_indicator', .029, 6);
      for (const u of [.651, .802]) {
        const at = car.nose(u * s, .76, .048), axis: V = [s * .209, 0, -1], n = p.count(20, 12, 8);
        const r = u < .7 ? .072 : .047;
        p.lathe(lamps, chrome, at, axis, [[-.024, r], [.006, r], [.008, r * .93]], n);
        p.lathe(lamps, 'lamp_head', at, axis, [[.008, r * .88], [.004, r * .013]], n);
        if (!p.lod) for (const a of [-.5, 0, .5]) {
          const foot = plus(at, [r * a, -.68 * r, -.012]);
          p.tube(lamps, 'lamp_glass', foot, plus(foot, Y, 1.36 * r), .004, 5);
        }
      }
      const fog = chin(s * .781, .498), axis: V = [s * .338, 0, -1];
      p.lathe(front, dark, fog, axis, [[-.03, .081], [.008, .079], [.009, .057]], p.count(16, 10, 8));
      p.lathe(front, 'lamp_reflector', fog, axis, [[.009, .054], [.013, .002]], p.count(16, 10, 8));
      // Cladding runs round each corner, over the flared arches and into the sill.
      for (const [l, r, f] of [[car.front, -1.735, -1], [-.79, .789, 0], [1.735, car.rear, 1]]) {
        const edge = f < 0 ? l : r;
        const height = f ? .601 : .483, low = f ? .253 : .293;
        const outside = (z: number, v: number) => plus(car.flank(s, z, low + (height - low) * v), X, s * (.012 + .012 * sin(PI * v)));
        const z = steps(f ? p.count(5, 3, 2) : p.count(10, 6, 3), l, r);
        const name = f < 0 ? front : f ? rear : body;
        p.skin(name, black, z, [0, .16, .43, .856, .956, 1], outside, mul(X, s));
        if (f) {
          const far = (u: number, v: number) => {
            const a = outside(edge, v), reach = f < 0 && a[1] >= .364 && a[1] <= .552 ? .061 + .027 * sin(PI * (a[1] - .364) / .188) : 0;
            return plus(a, [-s * (.018 + .012 * sin(PI * v)) * u, 0, f * (reach + .004) * u]);
          };
          p.skin(name, black, 1, [0, .15, .311, .32, .45, .575, .729, .857, .864, 1], far, [s, 0, f]);
        } else {
          p.skin(name, dark, z, [.32, .54], (z, v) => plus(outside(z, v), X, s * .008), mul(X, s));
          p.tube(body, dark, [s * .806, .269, -.791], [s * .806, .269, .791], .033, p.count(10, 7, 5), true);
        }
      }
      // Low stacks of round lenses leave the top glass clear.
      car.lens(p, 1, s, .657, .99, () => .789, u => .227 - .029 * (2 * u - 1) ** 4, black, .014);
      for (const [y, material] of [[.686, 'lamp_tail'], [.883, 'lamp_brake']] as const) {
        const centre = car.tail(s * .812, y, .034), axis: V = [s * .292, 0, 1], n = p.count(22, 14, 9);
        p.lathe(lamps, chrome, centre, axis, [[-.033, .092], [.012, .091], [.017, .085], [.017, .078]], n);
        p.lathe(lamps, material, centre, axis, [[.015, .08], [.024, .055], [.022, .002]], n);
        p.lathe(lamps, y > .7 ? 'lamp_indicator' : 'lamp_reverse', centre, axis, [[.025, .033], [.026, .001]], n);
      }
      p.box('bootlid', black, [s * .405, 1.11, tail - .002], [.086, .035, .047], .009);
    }
    // A hard cover with a painted centre, large enough for the club's stickers.
    const centre = spareAt, n = p.count(40, 24, 14), spare = 'bootlid';
    p.lathe(spare, black, centre, Z, [[-.201, .002], [-.197, .285], [-.156, .329], [-.131, .347], [.009, .347], [.032, .336], [.055, .316], [.059, .267], [.059, .002]], n);
    p.lathe(spare, dark, centre, Z, [[.053, .319], [.062, .315], [.062, .311], [.056, .306]], n);
    p.lathe(spare, 'paint', centre, Z, [[.057, .31], [.062, .298], [.071, .279], [.073, .001]], n,
      ([x, y]) => [.921 + x * .168, .382 - (y - centre[1]) * .168]);
    p.skin(spare, 'plate', 1, 1, (u, v) => plus(centre, [(u - .5) * .232, -.202 + (.5 - v) * .063, .076]), Z,
      (_, u, v) => [(769 + 254 * u) / 1024, (848 + 80 * v) / 1024]);
    p.box(spare, black, car.tail(-.548, .805, .014), [.058, .165, .041], .012);
    p.box(spare, chrome, car.tail(-.548, .805, .037), [.028, .118, .028], .01);
    for (const y of [.666, .976]) p.box(spare, black, car.tail(.552, y, .009), [.155, .041, .031], .009);
    for (const s of sides) {
      const x = s * .638;
      p.tube(body, dark, [x, 1.557, -.287], [x, 1.583, 1.632], .015, 8);
    }
    p.tube('bootlid', black, [-.528, 1.124, tail - .04], [.532, 1.124, tail - .04], .018);
  },
});
