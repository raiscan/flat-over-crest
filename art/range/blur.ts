/** The Blur. A rather short nose, the roof highest over the driver's head and one long door. */
import { dye, hide } from './cabin.ts';
import { X, Y, Z, mul, plus, steps, type V } from './press.ts';
import { make, sides, body, lamps, black, chrome, dark } from './touring.ts';

const { max, sqrt } = Math;
await make({
  cabin: {
    colours: {
      pad: '#1b2030', fascia: '#154482', edge: '#4869c1', roof: '#485063', seat: '#253e84', side: '#908e96',
      rim: '#171c2b', glove: '#244fa4', stitch: '#ef7539', suit: '#2f3963', belt: '#f05727',
    },
    wheel: { radius: .162, grip: .019, spokes: [5, 175, 270], hub: .061, grips: 'fascia', depth: -.219 },
    clocks: { revs: [.279, .86, -.391, .049], speed: [.393, .86, -.391, .049], ink: '#152b6f', ground: '#d8ecff',
      needle: '#fc5b24', trip: 'bars', ring: false, counterInk: '#ffbc27', gauges: ['bar'], dots: true },
    mirror: [.059, 1.224, -.364], roof: [.014, 1.277, -.202], width: .224, outlets: .33, pull: true, card: [.772, .809],
    board(c) {
      const sweep = steps(18, -.73, .731).map((x): V => {
        const rise = Math.exp(-(((x - .325) / .224) ** 4));
        return [x, .828 + .11 * rise, -.491 + .042 * rise + .081 * x];
      });
      c.shelf(sweep, .53, 'pad', 'fascia', .046);
      c.pad([.338, .853, -.45], [.326, .158, .087], 0, .033, true);
      c.clock('speed', 'side'); c.clock('rpm', 'side');
    },
    details(c) {
      const { p } = c;
      c.dial([.079, .882, -.43], .037, [768, 0, 256], 'fascia');
      c.trip([-.07, .83, -.416], .147, 'fascia');
      for (const x of [.561, -.244]) {
        const at: V = [x, .82, -.39 + x * .04], axis: V = [0, .375, .927];
        p.lathe('interior', 'interior', at, axis, [[-.101, .05], [.001, .05], [.007, .044], [.006, .04]], 22, hide('side'));
        p.lathe('interior', 'interior', at, axis, [[.002, .041], [.002, .001]], 22, dye(0));
        for (let i = -2; i <= 2; i++)
          c.pad(plus(at, [0, i * .014 + .003, .008 - i * .0057]), [.072 - .005 * i * i, .004, .008], 'pad', 0, true);
      }
    },
    underGlass(p, at) {
      // Fold the arms behind the lenses and put the shades by the demister.
      const centre = at(-.113, .67, .026), run: V = [.969, 0, -.246], back: V = [.246, 0, .969];
      const pos = (x: number, z: number) => plus(plus(centre, run, x), back, z);
      for (const s of sides) {
        const a = pos(s * .047, 0), axis: V = [.133, .825, .547];
        p.lathe(body, 'interior', a, axis, [[-.006, .039], [.003, .039], [.004, .034]], 24, dye(3));
        p.lathe(body, 'interior', a, axis, [[.003, .035], [.006, .001]], 24, dye(0));
        const hinge = pos(s * .085, 0), corner = plus(pos(s * .086, -.056), Y, -.013);
        p.tube(body, 'trim', hinge, corner, .004, 6);
        p.tube(body, 'harness', corner, plus(pos(-s * .036, -.058), Y, -.022), .004, 6);
      }
      p.tube('body', 'harness', pos(-.012, 0), pos(.012, 0), .005, 7);
    },
  },
  id: 'blur', nose: -2.11, screen: -.944, brow: -.152, peak: 1.367, tail: 2.016,
  waist: z => .875 + .041 * z - .17 * max(0, -z - 1.09) ** 2 + .061 * max(0, z - .586) ** 2,
  roof: z => 1.375 - .095 * (z - .534) ** 2, crown: .599, pillar: [.425, .246],
  jamb: .495, base: .184, gap: .062, spokes: 6, rise: .055, inset: .21, seams: [.488, .557],
  head: [.554, .598, -2.059], brake: [.64, .881, 1.944], pods: [[.096, .617, -2.206], [.29, .604, -2.183]],
  plate: 'WD03  BLR', legend: '2 L    •    TURBO',
  finish(p, car) {
    const { nose } = car.d, fine = !p.lod, out = mul(Z, -1), front = 'bumper_F', rear = 'bumper_R';
    // Below the small letterbox is a deeper intake with two cast lips and splitter fins.
    const slot = (v: number) => .44 + .049 * v;
    const grille = (u: number, v: number) => car.nose(u * slot(v), .51 + .137 * v, .015);
    p.skin(body, black, steps(12, -1, 1), 3, grille, out);
    for (const v of [.13, .38, .63, .88])
      p.skin(body, dark, steps(p.count(12, 6, 3), -1, 1), [0, .012], (u, t) => plus(grille(u, v), [0, t, -.017]), out);
    const badge: V = [0, .581, nose - .039];
    p.box(body, chrome, badge, [.101, .101, .012], .005);
    p.skin(body, 'plate', 1, 1, (u, v) => plus(badge, [.092 * (.5 - u), .092 * (.5 - v), -.007]), out,
      (_, u, v) => [(544 + 192 * u) / 1024, (544 + 192 * v) / 1024]);
    const intake = (u: number, v: number) => car.nose(u * (.66 - v * .07), .241 + v * .134, .034);
    p.skin(front, black, steps(16, -1, 1), 3, intake, out);
    for (const v of [.14, .91])
      p.skin(front, dark, steps(12, -1, 1), [0, .014], (u, t) => plus(intake(u, v), [0, t, -.006]), out);
    for (const s of sides) {
      const arc = (u: number) => .571 + .048 * u + .031 * u ** 3;
      const oval = (u: number) => .014 + .069 * sqrt(max(0, 4 * u * (1 - u)));
      car.lens(p, -1, s, .49, .99, arc, oval, black, .012);
      car.lens(p, -1, s, .51, .963, arc, u => oval(u) * .86, chrome, .018);
      car.lens(p, -1, s, .53, .902, arc, u => oval(u) * .78, 'lamp_head', .021);
      car.lens(p, -1, s, .906, .97, () => .639, u => oval(u) * .58, 'lamp_indicator', .022, 6);
      for (const u of [.623, .792]) {
        const pt = car.nose(u * s, u < .7 ? .59 : .608, .036), axis: V = [s * (u < .7 ? .19 : .377), 0, -1];
        p.lathe(lamps, dark, pt, axis, [[-.028, .057], [.006, .053], [.007, .044]], p.count(20, 10, 7));
        p.lathe(lamps, 'lamp_head', pt, axis, [[.005, .045], [.009, .027], [.011, .001]], p.count(20, 10, 7));
      }
      const lower = car.nose(s * .797, .336, .034);
      const axis: V = [s * .375, 0, -1];
      p.lathe(front, black, lower, axis, [[-.043, .077], [.015, .073], [.02, .052]], p.count(18, 12, 8));
      p.lathe(front, 'lamp_reflector', lower, axis, [[.016, .053], [.022, .031], [.025, .0001]], p.count(18, 12, 8));
      const stem = car.tail(.767 * s, .841, .021);
      car.lens(p, 1, s, .461, 1, u => .829 + .041 * u, u => .096 - .034 * (2 * u - 1) ** 4, black, .015);
      car.lens(p, 1, s, .482, .974, u => .863 + .041 * u, u => .054 - .019 * (2 * u - 1) ** 4, 'lamp_brake', .024);
      car.lens(p, 1, s, .47, .988, u => .795 + .041 * u, () => .017, 'lamp_tail', .024);
      for (const [l, r, material] of [[.502, .742, 'lamp_reverse'], [.75, .968, 'lamp_indicator']] as const)
        car.lens(p, 1, s, l, r, u => .759 + .041 * (l + (r - l) * u - .461) / .539, () => .014, material, .024, 5);
      if (fine) {
        for (const h of [-.029, -.004, .023]) p.tube(lamps, 'lamp_glass', plus(stem, [0, h + .02, .018]), plus(stem, [-s * .11, h + .011, .054]), .004, 4);
        const a = intake(.67 * s, 0), b = intake(.67 * s, 1);
        p.tube(front, dark, plus(a, Z, -.006), plus(b, Z, -.006), .011, 6);
      }
    }
    p.skin(rear, black, steps(16, -1, 1), 4, (u, v) => car.tail(u * (.886 - .162 * v), .202 + .105 * v, .035), Z);
    for (const x of [-.266, -.144, .144, .266]) p.box(rear, dark, [x, .241, car.d.tail + .034], [.013, .085, .053]);
    // A rubbing strip with a pair of reflectors round the corners.
    p.skin(rear, black, steps(20, -1, 1), [0, .13, .8, 1], (u, v) => car.tail(u, .433 + v * .057, .028 + .012 * (v > 0 && v < 1 ? 1 : 0)), Z);
    for (const s of sides) {
      p.skin(rear, 'lamp_tail', 5, 1, (u, v) => car.tail(s * (.69 + .219 * u), .446 + v * .032, .043), Z);
      p.skin(body, black, 3, 1, (u, v) => plus(car.flank(s, car.rear - .107 * u, .433 + v * .057), X, s * .004), mul(X, s));
    }
    p.box('lamp_pod', black, [0, .517, nose - .031], [.654, .035, .082], .011);
    if (fine) {
      for (const s of sides) for (const i of [0, 1, 2]) {
        const pos = car.lid(s * .535, .54 + i * .055);
        p.box('bonnet', black, pos, [.178, .015, .03], .006, undefined, [X, Y, Z]);
      }
    }
  },
});
