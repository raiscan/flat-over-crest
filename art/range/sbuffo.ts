/** Two flat decks under the side windows. The rear one opens from the seats to the tail. */
import { hide } from './cabin.ts';
import { type Press, X, Y, Z, type V, plus, mul, mix } from './press.ts';
import { sides, body, black, chrome, dark, paint } from './touring.ts';
import { Coupe } from './coupe.ts';
import { clamp, plan, wire, fittings } from './sport.ts';

const { exp, max, sin, PI } = Math;
const hump = (x: number) => exp(-x * x);
// The four pressed covers have a rolled edge and two clips each.
class Covered extends Coupe {
  pod(p: Press, at: V) {
    const name = 'lamp_pod', axis = mul(Z, -1), n = p.count(20, 12, 8);
    p.lathe(name, black, at, axis, [[-.137, .042], [-.062, .089], [0, .095]], n);
    p.lathe(name, 'lamp_drive', at, axis, [[-.013, .095], [.012, .095], [.019, .087], [.019, .073], [.016, .069], [.017, .001]], n);
    if (p.lod < 2) {
      p.lathe(name, dark, at, axis, [[.018, .082], [.02, .081], [.02, .077]], n);
      // A pair of white slashes pressed into each red stone cover.
      for (const x of [-.016, .016])
        p.skin(name, 'rim', [-1, 1], [-1, 1], (u, v) => plus(at, [x + u * .01 + v * .019, .048 * v, -.0195]), axis);
    }
    for (const s of sides) p.box(name, chrome, plus(at, [0, .091 * s, -.005]), [.033, .009, .029]);
    p.tube(name, black, plus(at, [0, -.111, .079]), plus(at, [0, -.043, .026]), .02, 7);
  }
}
await new Covered({
  cabin: {
    colours: {
      pad: '#262321', fascia: '#858580', edge: '#ec3020', roof: '#34302b', seat: '#b92113', side: '#382b2a',
      rim: '#3a3434', glove: '#d72b1a', stitch: '#ffe4b3', suit: '#771f1a', belt: '#f8ce58',
    },
    wheel: { radius: .172, grip: .018, spokes: [-16, 196, 270], hub: .05, depth: -.21 },
    clocks: { revs: [.398, .855, -.386, .052], speed: [.267, .855, -.386, .052], ink: '#ffcd54', ground: '#151412',
      needle: '#ffffeb', ring: false, trip: 'bars', small: 'boost' },
    mirror: [.062, 1.219, -.36], roof: [.018, 1.318, -.303], width: .187, outlets: .21, card: [.707, .868],
    post: [[.539, 1.237, -.263], [.684, .89, -.572]],
    board(c) {
      // The co-driver has a shallow tray, the driver a single black box for all five clocks.
      c.shelf([[-.7, .829, -.515], [-.139, .829, -.515], [-.1, .932, -.47], [.468, .932, -.47],
        [.527, .859, -.495], [.699, .859, -.495]], .414, 'pad', 'fascia', .012);
      c.pad([.207, .844, -.459], [.587, .178, .09], 'pad', .012, true);
      c.clock('rpm', 0); c.clock('speed', 0);
    },
    details(c) {
      const { p } = c;
      for (let i = 0; i < 3; i++) c.dial([-.05 + i * .077, .899, -.412], .03, [768, i * 256, 256], 4);
      c.trip([-.046, .828, -.395], .119, 0);
      for (const x of [.153, .506]) {
        c.pad([x, .842, -.408], [.043, .151, .031], 'fascia', .003, true);
        for (let i = 0; i < 3; i++) {
          const at: V = [x, .883 - i * .044, -.4 + i * .0178];
          c.knob(at, .012, i === 0 ? 1 : 0);
          p.lathe('interior', 'interior', at, [0, i === 1 ? -.41 : .66, 1], [[.009, .003], [.033, .005], [.033, .001]], 8, hide(i === 0 ? 1 : 6));
        }
      }
      c.vent([.588, .817, -.455], .097, .064, 6);
      // A little enamel kettle, just coming to the boil on the passenger shelf.
      const pot: V = [-.22, .844, -.535], point = (x: number, y: number) => plus(pot, [.83 * x, y, -.55 * x]);
      c.pad([-.22, .829, -.535], [.12, .031, .096], 'side', .008);
      p.lathe('interior', 'interior', pot, Y, [[0, .028], [.008, .035], [.024, .034], [.042, .022], [.043, .002]], 16, hide(1));
      p.lathe('interior', 'interior', pot, Y, [[.041, .024], [.045, .019], [.047, .007], [.053, .008], [.055, .001]], 14, hide(2));
      p.lathe('interior', 'interior', point(.022, .015), [.67, .78, -.45], [[0, .012], [.031, .006], [.044, .009], [.044, .005]], 10, hide(1));
      const handle = (u: number, v: number): V => {
        const radial = Math.cos(2 * PI * v), x = radial * Math.cos(PI * u);
        return plus([.83 * x, radial * sin(PI * u), -.55 * x], [.55, 0, .83], sin(2 * PI * v));
      };
      p.skin('interior', 'interior', 14, 6, (u, v) => plus(point(.03 * Math.cos(PI * u), .025 + .044 * sin(PI * u)),
        handle(u, v), .004), handle, hide(3));
      for (const x of [.047, .057]) p.skin('interior', 'interior', [-1, 1], 10, (u, v) =>
        point(x + .004 * sin(v * 8) + u * .002 * (1 - .86 * v), .053 + .033 * v), Z, hide(2));
    },
  },
  id: 'sbuffo', nose: -1.826, tail: 2.089, inset: .134, screen: -.853, brow: -.452, peak: .344, heel: .661,
  waist: z => .789 + .054 * z + .077 * hump((z + 1.247) / .496) - .321 * max(0, -z - 1.259) ** 2,
  roof: z => 1.184 - .101 * (z + .065) ** 2, crown: .579, camber: .061, bow: .062, pillar: [.104, .086],
  width: z => .809 + .063 * hump((z + 1.129) / .69) + .083 * hump((z - 1.39) / .778),
  flare: (z, h) => clamp(h * 16) * (.027 * hump((z - 1.22) / .658) + .023 * hump((z + 1.206) / .569)),
  jamb: .364, base: .162, gap: .064, spokes: 5, dish: .039, vane: .062, sweep: .147, rise: .021, seams: [.409, .541],
  bonnet: (u, t) => (1 - u ** 4) * (.021 + .021 * t - .048 * sin(PI * t)),
  deck: (u, t) => (1 - u ** 4) * (.041 + .018 * (1 - t) + .026 * sin(PI * t)),
  wheels: { works: [.77, .76, .706, .32, 0], road: [.225, .229, .225, .35, 1] },
  lenses: [.748, .035, .021],
  head: [.594, .525, -1.808], brake: [.627, .718, 2.058], pods: [[.105, .512, -1.964], [.302, .515, -1.947]],
  plate: 'B 82  VNT', legend: '2.0 L    •    VOLUME',
  finish(p, car) {
    car.grille(p, -1, body, -.563, .423, .436, .149, 6, .022);
    car.grille(p, -1, 'bumper_F', -.559, .559, .173, .069, 2, .047);
    car.badge(p, .628, .02, .064, .203);
    car.filler(p, 'arch');
    car.grille(p, 1, body, -.97, .97, .815, .042, 2, .027);
    p.box('bumper_F', dark, [0, .167, -1.798], [1.71, .041, .169], .014);
    for (const s of sides) {
      const oblong = (u: number) => .517 - .023 * u;
      car.lens(p, -1, s, .573, .957, oblong, () => .107, black, .022);
      // A rectangular dipped beam and a narrower main beam share one moulded cover.
      for (const [start, stop] of [[.598, .709], [.721, .928]]) {
        const cell = (u: number, v: number, z: number) => {
          const x = start + (stop - start) * u;
          return car.face(-1, s * x, oblong((x - .573) / .384) + .072 * v, z);
        };
        p.skin('lamps', 'lamp_reflector', [0, .135, .5, .865, 1], [-1, -.79, 0, .79, 1], (u, v) =>
          cell(u, v, .036 + .022 * Math.max((2 * u - 1) ** 2, v * v)), [s * .22, 0, -1], undefined, .76);
        p.skin('lamps', 'lamp_head', [.321, .679], [-.244, .244], (u, v) => cell(u, v, .049), mul(Z, -1));
        if (!p.lod) for (const u of [.17, .83]) p.skin('lamps', dark, [u, u + .022], [-1, 1],
          (t, v) => cell(t, v, .059), mul(Z, -1));
      }
      car.lens(p, -1, s, .598, .928, oblong, () => .081, 'lamp_glass', .061);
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
      p.skin(body, fittings, 4, 4, vent, mul(X, s), wire(.526, true));
      for (const i of [.16, .324, .492, .664, .831]) {
        const fin = (u: number, t: number) => plus(vent(u, i), [s * .024, -.022, .006], t);
        p.skin(body, dark, 4, 1, fin, [s, 1, 0]);
        if (!p.lod) p.skin(body, black, 4, 1, (u, v) => plus(fin(u, 1), Y, -.008 * v), mul(X, s));
      }
      for (const a of [0, 1]) p.tube(body, dark, vent(a, 0), vent(a, 1), .013);
      if (p.lod < 2) {
        // External clasps on the two-man clamshell.
        for (const z of [.879, 1.828]) {
          const lock = plus(car.flank(s, z, car.d.waist(z) - .102), X, s * .013);
          p.box(body, black, lock, [.017, .097, .047], .005);
          p.box(body, chrome, plus(lock, X, s * .011), [.015, .067, .018], .004);
          p.tube(body, dark, plus(lock, [.019 * s, .012, -.029]), plus(lock, [.019 * s, .012, .029]), .007, 6);
        }
      }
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
