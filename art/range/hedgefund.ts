/** A frame the length of the car. The engine hangs in the last bay and the bonnet takes up the first. */
import { hide } from './cabin.ts';
import { type V, X, Y, Z, mul, plus, sub, steps } from './press.ts';
import { sides, body, lamps, dark, black, chrome, paint, tag } from './touring.ts';
import { openCar, sleeve, lamp, plan, side, screen, plate, rail, front, spare } from './open.ts';

const { sin, cos, PI } = Math, axle = 1.174, nose = -1.612, tail = 1.533;
const head: V = [.335, .518, -1.591], brake: V = [.512, .809, 1.531];
await openCar({
  cabin: {
    colours: {
      pad: '#262935', fascia: '#ec432e', edge: '#ffe99b', roof: '#4c963b', seat: '#343954', side: '#242326',
      rim: '#28232a', glove: '#e5412c', stitch: '#fa4d39', suit: '#282d4b', belt: '#eb3b22',
    },
    wheel: { radius: .161, grip: .02, spokes: [-7, 187, 237, 303], hub: .049, flat: .78, band: .063, depth: -.222 },
    clocks: { revs: [.373, .853, -.411, .049], speed: [.264, .848, -.411, .043], ink: '#ffc35b', ground: '#150f0d',
      needle: '#fff4cf', ring: false, trip: 'bars' },
    mirror: [.137, 1.214, -.205], roof: [.083, 1.257, -.238], width: .148,
    board(c) {
      // Two shells clamp to the rail. The gap between them is open to the front bulkhead.
      const { p } = c;
      p.lathe('interior', 'interior', [-.552, .803, -.497], X, [[0, .026], [1.125, .026]], p.count(16, 7, 5), hide('fascia'));
      c.pad([.316, .832, -.469], [.293, .136, .074], 'pad', .031, true);
      c.clock('rpm', 'fascia'); c.clock('speed', 4);
    },
    details(c) {
      const { p } = c, inside = 'interior';
      for (const x of [-.225, -.125, .082, .171, .45, .53])
        p.lathe(inside, inside, [x, .803, -.497], X, [[-.009, .03], [.009, .03]], 14, hide(0));
      c.pad([-.045, .835, -.463], [.174, .098, .083], 'side', .017, true);
      c.trip([-.045, .843, -.421], .128, 0, false);
      for (const x of [-.119, .029]) for (const y of [.803, .85])
        p.lathe(inside, inside, [x, y, -.417 - (y - .835) * .404], Z, [[0, .005], [.002, .005], [.002, .001]], 6, hide(4));
      // A row of guarded pushbuttons down the other side.
      for (let i = 0; i < 3; i++) c.knob([.443, .849 - i * .034, -.418 + .014 * i], .012, [1, 3, 7][i]);
      // A clipped hedge, small enough for a flower pot.
      const pot: V = [-.166, .826, -.493], bush = 'wobble_hedge';
      p.lathe(inside, inside, pot, Y, [[0, .023], [.035, .03], [.035, .035], [.043, .035], [.043, .0001]], 14, hide(5));
      p.lathe(inside, inside, pot, Y, [[.043, .03], [.044, .027], [.044, .0001]], 12, hide(0));
      p.node(bush, plus(pot, Y, .044));
      p.lathe(bush, inside, pot, Y, [[.043, .005], [.064, .005]], 7, hide(5));
      p.box(bush, inside, plus(pot, Y, .077), [.094, .045, .048], .01, hide('roof'));
      for (const s of sides) p.box(bush, inside, plus(pot, [s * .029, .098, 0]), [.032, .018, .039], .006, hide('roof'));
    },
  },
  id: 'hedgefund', tracks: [1.585, 1.585], spokes: 8, ring: 'caliper', scale: 1, head, brake,
  pods: [[.114, .789, -1.655]], plate: 'TW17   HED', legend: '2.4    •    CROSS COUNTRY',
  hull: [[nose, .426, .369, .514, .292, .651], [-1.477, .879, .213, .531, .42, .747],
    [-axle, .915, .006, .692, .353, .823], [-.888, .891, .204, .642, .434, .852],
    [-.724, .508, .254, .743, .486, .891], [-.441, .579, .252, .836, .55, .941],
    [-.142, .614, .244, .813, .525, 1.326], [.222, .632, .273, .783, .546, 1.408],
    [.564, .612, .277, .812, .524, 1.386], [.826, .841, .245, .725, .505, 1.266],
    [axle, .916, .005, .68, .533, 1.108], [1.485, .861, .282, .672, .48, .875], [tail, .557, .36, .718, .351, .806]],
  build(p) {
    const fine = !p.lod, frame = 'rollbar', bay = 'underbody', cut = p.count(22, 12, 7);
    // Powder coated tubes, in the customer's colour even without the works lettering.
    function tube(at: V, to: V, r = .026, name = frame) {
      const dir = sub(to, at);
      p.lathe(name, paint, at, dir, [[-.005, r], [Math.hypot(...dir) + .005, r]], p.count(12, 8, 5), (_, u, v) => [.026 + .008 * u, .017 + v * .008]);
    }
    const beam = (a: number, y: number, z: number, r = .027) => tube([-a, y, z], [a, y, z], r);
    const rib = (q: V[], r: number) => { for (let i = 1; i < q.length; i++) tube(q[i - 1], q[i], r); };
    const sections = [nose, -1.495, -1.346, -1.119, -.854, -.651, -.47];
    const width = (z: number) => .56 + (z + .47) * .235;
    const panel = (u: number, z: number): V => [u * width(z), .916 - .139 * (z + .47) ** 2 - .058 * u ** 6, z];
    const span = steps(p.count(16, 10, 6), -1, 1);
    p.skin('bonnet', paint, span, sections, panel, Y, plan);
    p.skin('bonnet', black, span, [0, 1], (u, t) => plus(panel(u, nose), Y, -.292 * t), front);
    p.box('interior', 'interior', [0, .657, -.509], [1.098, .507, .101], .025, hide('pad'));
    p.box(bay, 'underbody', [0, .282, -.048], [1.151, .081, 1.504], .027);
    p.box(bay, dark, [0, .518, -1.078], [.471, .332, .922], .023);
    p.box('guard', dark, [0, .299, -1.128], [.537, .034, .851], .012);
    p.box('interior', 'interior', [0, .627, .644], [1.156, .676, .056], .024, hide('side'));
    screen(p, [.561, .916, -.462], [.517, 1.302, -.171], .032);
    for (const [x, y, z] of [[.55, .664, -1.541], [.247, .374, -1.389], [.567, .291, -.715], [.603, .306, .673],
      [.533, 1.371, .553], [.527, 1.346, -.109], [.583, .911, .642], [.55, .822, 1.453], [.43, .432, 1.519]]) beam(x, y, z);
    for (const s of sides) {
      const outer = mul(X, s), draw = side(s);
      const a = (x: number, y: number, z: number): V => [s * x, y, z];
      p.skin('bonnet', paint, sections, [0, .1, 1], (z, t) => plus(panel(s, z), Y, -.184 * t), outer, draw);
      rib(sections.map(z => panel(s, z)), .019);
      const heel = a(.568, .291, -.715), post = a(.581, .889, -.445), top = a(.533, 1.371, .553), rear = a(.603, .306, .673);
      rib([a(.247, .374, -1.389), heel, rear, a(.43, .432, 1.519)], .036);
      rib([heel, post, a(.523, 1.295, -.166), a(.527, 1.346, -.109), a(.531, 1.386, .027),
        a(.537, 1.393, .286), top, a(.519, 1.328, .627), a(.551, .822, 1.453), a(.43, .432, 1.519)], .032);
      sleeve(p, frame, post, a(.523, 1.295, -.166), .032);
      tube(top, rear, .035);
      tube(top, a(.59, .919, .654));
      tube(a(.57, .928, .659), a(.546, .814, 1.447), .026);
      tube(a(.59, .919, .654), a(.43, .432, 1.519), .021);
      tube(a(.59, .919, .654), a(.585, .287, .626));
      // The sill is low enough to swing a leg over. Keep the diagonal below an elbow at full lock.
      const flank = (t: number, v: number): V => a(.577 + .016 * sin(t * PI) + .016 * t, .319 + v * (.321 + .088 * (2 * t - 1) ** 2), -.61 + t * 1.235);
      p.skin(body, paint, steps(12), [0, .047, .9, 1], flank, outer, draw);
      p.skin('interior', 'interior', steps(8), 1, (t, u) => plus(flank(t, u), outer, -.014), mul(outer, -1), hide('side'));
      rib([post, ...steps(6).map(t => plus(flank(t, 1), outer, .006)), a(.587, .917, .639)], .026);
      tube(a(.609, .314, -.641), a(.615, .672, -.275), .019);
      tube(a(.616, .678, .361), a(.604, .322, .668), .019);
      if (fine) for (const z of [-.534, -.327, -.17, 0, .17, .327, .534]) p.tube(body, chrome, a(.571, .358, z), a(.615, .358, z), .006, 6, true);
      // Upper and lower arms, upright, shock and spring to a high tower. The mudguard moves with the upright.
      for (const f of sides) {
        const name = 'caliper_' + (f < 0 ? 'F' : 'R') + tag(s), z = f * axle;
        const point = (x: number, y: number, offset = 0) => a(x, y, z + f * offset);
        for (const sign of sides) for (const y of [.27, .482])
          p.tube(bay, dark, point(.268, y + .068, .294 * sign), point(.746, y), .024);
        p.tube(bay, dark, point(.696, .238), point(.696, .526), .03);
        const high = point(.361, .781, -.088), foot = point(.651, .283), axis = sub(high, foot);
        tube(point(.239, .357, .286), high);
        tube(point(.248, .334, -.281), high);
        p.tube(bay, chrome, foot, high, .031);
        p.tube(bay, dark, plus(foot, axis, .47), high, .044);
        if (p.lod !== 2) {
          const spring = steps(p.count(86, 41, 12)).map(t => plus(plus(foot, axis, .164 + .709 * t), a(.047 * cos(19 * PI * t), .028 * cos(19 * PI * t), .052 * sin(19 * PI * t))));
          rail(p, bay, 'rim', .011, spring);
        }
        const wing = (t: number, u: number): V => {
          const theta = (f < 0 ? -.748 : -1.134) + t * (f < 0 ? 2.112 : 2.635), r = .441 - .034 * u ** 8;
          return a(.7925 + .137 * u, .359 + r * cos(theta), z + r * sin(theta));
        };
        const normal = (t: number) => sub(wing(t, 0), point(.7925, .359));
        p.skin(name, paint, cut, [-1, -.93, -.748, 0, .748, .93, 1], wing, normal,
          (_, t, u) => [.5 + f * (.084 + .22 * t), .757 + s * (.217 + .016 * u)]);
        for (const u of sides) p.skin(name, black, cut, 1, (t, v) => plus(wing(t, u), normal(t), -.078 * v), mul(X, u * s));
        rail(p, name, black, .016, [point(.683, .331), point(.625, .703), wing(.435, -.86)]);
        p.tube('guard', black, point(.665, .426, f * .372), point(.837, .352, f * .42), .013);
      }
      const h: V = a(...head), b: V = a(...brake);
      p.box(lamps, black, plus(h, Z, .053), [.181, .159, .105], .029);
      p.box(lamps, chrome, h, [.155, .128, .025], .018);
      p.box(lamps, 'lamp_head', plus(h, Z, -.016), [.132, .107, .022], .014);
      p.box(lamps, 'lamp_indicator', plus(h, Y, -.09), [.096, .023, .02], .006);
      p.tube(lamps, dark, plus(h, Z, .037), a(.335, .666, -1.541), .018);
      if (fine) for (let i = -2; i <= 2; i++) p.tube(lamps, 'lamp_reflector', plus(h, [.024 * i, -.046, -.028]), plus(h, [.024 * i, .046, -.028]), .002);
      p.box(lamps, black, plus(b, Z, -.039), [.181, .112, .082], .019);
      lamp(p, lamps, plus(b, outer, .023), .047, 'lamp_brake', 1);
      lamp(p, lamps, plus(b, outer, -.048), .028, 'lamp_tail', 1);
      p.box(lamps, 'lamp_indicator', plus(b, Y, -.056), [.113, .016, .012]);
      tube(a(.43, .432, 1.519), a(.437, .816, 1.456), .024, 'bumper_R');
      tube(a(.526, .66, -1.539), a(.247, .371, -1.397), .025, 'bumper_F');
      rail(p, 'lamp_pod', black, .012, [a(.114, .775, -1.608), a(.114, .731, -1.644), a(.231, .661, -1.579)]);
      p.tube('bumper_F', dark, a(.146, .409, -1.615), a(.187, .373, -1.39), .014);
      if (fine) for (let i = 0; i < 5; i++) {
        const y = .486 + i * .038;
        p.tube('bonnet', dark, a(.068, y, -1.617), a(.28, y, -1.617), .006, 5);
      }
    }
    // Visible through the frame. Four branch pipes join below a single transverse silencer.
    p.box(bay, dark, [0, .547, 1.106], [.844, .474, .332], .055);
    p.box(bay, black, [0, .804, 1.087], [.691, .132, .224], .053);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * .113;
      rail(p, bay, chrome, .026, [[x, .762, 1.141], [x, .766, 1.276], [x * .7, .584, 1.376], [.023, .531, 1.376]]);
    }
    p.lathe(bay, chrome, [0, .531, 1.384], X, [[-.347, .035], [-.313, .078], [.313, .078], [.347, .035]], p.count(20, 12, 8));
    p.tube(bay, chrome, [.235, .531, 1.419], [.235, .531, 1.553], .046);
    p.tube(bay, black, [.235, .531, 1.553], [.235, .531, 1.556], .038, 12, true);
    spare(p, 'bootlid', [-.282, 1.04, .849], Z, .359, .1175);
    p.tube('bootlid', dark, [-.282, 1.042, .629], [-.282, 1.042, .98], .044, 8, true);
    p.box('bootlid', dark, [.303, 1.009, .825], [.357, .286, .153], .023);
    for (let i = -3; i <= 3; i++) p.box('bootlid', black, [.308, 1.011 + .034 * i, .913], [.339, .019, .044]);
    plate(p, body, [0, .57, -1.629], .119, -1, true);
    plate(p, 'bumper_F', [0, .411, -1.62], .34, -1);
    plate(p, 'bumper_R', [0, .714, 1.515], .404);
    plate(p, 'bumper_R', [-.351, .709, 1.516], .098, 1, true);
    p.skin('bumper_R', 'plate', 1, 1, (u, v) => [.237 + .193 * u, .729 - .03 * v, 1.509], Z,
      (_, u, v) => [u * .478, (753 + v * 64) / 1024]);
    p.box('bumper_R', black, [0, .704, 1.49], [.87, .179, .032], .017);
  },
});
