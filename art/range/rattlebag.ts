/** A small glasshouse, square overalls and a shovel to feed the six. */
import { hide } from './cabin.ts';
import { Press, X, Y, mul, plus, steps, type V } from './press.ts';
import { sides, tag, body, paint, black, chrome, dark } from './touring.ts';
import { Sport, clamp, front, plan, side, wire, fittings } from './sport.ts';

/** Bolt-on boxes with a short, almost vertical return into the door. The window sill
 * stays well inboard of the top of the arch, leaving a level shelf along either wing. */
class Boxes extends Sport {
  sides(p: Press, s: number) {
    const { d, spec, axle, rim, half } = this, out = mul(X, s), uv = side(s);
    const top = .759, floor = d.base, start = -.747, end = .295, door = 'door_F' + tag(s);
    const edge = (z: number, y: number): V => [s * (.691 - .045 * clamp((y - .713) / .091) - .019 * clamp((.337 - y) / .137)), y, z];
    const rows = [floor, .261, .334, .579, .707, .745, .795, .808];
    p.skin(door, paint, 5, rows, (u, y) => edge(start + u * (end - start), y), out, uv);
    for (const z of [start, end]) p.skin(body, black, [-.004, .004], rows, (u, y) => plus(edge(u + z, y), out, .003), out);
    p.box(door, black, [s * .704, .683, .153], [.042, .054, .174], .013);
    p.box(door, chrome, [s * .726, .687, .152], [.016, .024, .141], .006);
    const mirror = 'mirror_' + tag(s), foot: V = [s * .671, .771, -.59], head = plus(foot, [s * .147, .073, 0]);
    p.node(mirror, foot); p.tube(mirror, black, foot, head, .023, 8);
    p.box(mirror, black, head, [.179, .115, .096], .03);
    p.box(mirror, 'mirror', plus(head, [0, 0, .049]), [.146, .078, .008]);
    for (const f of sides) {
      const centre = axle * f, atDoor = f > 0 ? end : start, near = f > 0 ? .435 : -.796;
      const far = f > 0 ? this.rear : this.front, zs = steps(p.count(8, 5, 3), near, far);
      const lip = (z: number, x: number, y: number): V => [s * x, y, z];
      const stations: [number, number][] = [[.646, .808], [.675, .794], [.69, .775], [.71, .769], [.891, .764], [.906, top], [.913, top - .017]];
      p.skin(body, paint, zs, stations.map((_, i) => i), (z, i) => lip(z, ...stations[i]), [s, .9, 0],
        plan);
      // Turn both ends of the shelf down inside the outer sheet.
      for (const z of [far, near]) p.skin(body, paint, stations.map((_, i) => i), 1, (i, v) =>
        lip(z, stations[i][0], stations[i][1] * (1 - v) + .694 * v), [0, 0, z === far ? f : -f], uv);
      // Carry the leg right round the top of the tyre and back down to the sill.
      const angles = [-1, ...steps(p.count(22, 14, 10), 0, Math.PI), 4];
      const ring = (a: number, r: number, width: number) => {
        const b = Math.max(0, Math.min(Math.PI, a));
        return lip(centre - r * Math.cos(b), width, b === a ? spec.radius + r * Math.sin(a) : floor);
      };
      const arch = (i: number) => ring(i, rim, half);
      const path = [lip(Math.min(near, far), half, floor), ...angles.map(arch), lip(Math.max(near, far), half, floor)];
      p.skin(body, paint, path.map((_, i) => i), [0, .16, .86, 1], (i, u) => {
        const [, y, z] = path[i];
        return lip(z, half - .005 * u ** 4, y + (top - .017 - y) * u);
      }, out, uv);
      p.skin(body, paint, angles, [0, 1], (a, t) => ring(a, rim - .006 * t, half - .021 * t), out, uv);
      p.skin('underbody', 'underbody', angles, [0, 1], (a, t) => ring(a, rim - .006, half - .019 - .425 * t),
        a => [s * .1, -Math.sin(clamp(a / Math.PI) * Math.PI), Math.cos(clamp(a / Math.PI) * Math.PI)], undefined, .5);
      const face = (t: number, y: number): V => {
        const a = edge(atDoor, y), x = y > top ? .646 + .27 * (1 - (y - top) / (.808 - top)) : half;
        return [a[0] * (1 - t) + s * x * t, y, atDoor + t * (near - atDoor)];
      };
      p.skin(body, paint, 3, rows, face, [s, 0, -f], uv);
      const vent = (u: number, v: number) => plus(face(.144 + .747 * u, .311 + v * .366), [s, 0, -f], .005);
      p.skin(body, fittings, 3, 3, vent, [s, 0, -f], wire(.494, true));
      if (p.lod < 2) {
        for (const v of [.2, .4, .6, .8]) {
          const fin = (u: number, t: number) => plus(vent(u, v), [.014 * s, -.019, -.036 * f], t);
          p.skin(body, dark, 3, 1, fin, [s, 1, -f]);
          p.skin(body, black, 3, 1, (u, t) => plus(fin(u, 1), Y, -.007 * t), [s, 0, -f]);
        }
        for (const u of [0, 1]) p.tube(body, black, vent(u, .03), vent(u, .97), .009, 6, true);
      }
      if (!p.lod) for (const a of steps(10, .092, Math.PI - .092)) {
        if (Math.abs(Math.cos(a)) < .34) continue; // keep the sponsor strip clear
        const bolt = ring(a, rim + .033, half);
        p.lathe(body, dark, bolt, out, [[-.004, .011], [.003, .011], [.004, .001]], 8);
        p.lathe(body, chrome, bolt, out, [[.003, .007], [.007, .007], [.007, .001]], 6);
      }
    }
  }
  flank(s: number, z: number, y: number): V {
    const x = Math.abs(z) > 1.56 ? .646 + .272 * clamp((.808 - y) / .056) : .646;
    return [s * x, y, z];
  }
  async cabin(p: Press, suffix: string) {
    const count = p.node('interior').parts.length;
    await super.cabin(p, suffix);
    for (const { position } of p.node('interior').parts.slice(count))
      for (let i = 0; i < position.length; i += 3) if (Math.abs(position[i]) > .59) position[i] = Math.sign(position[i]) * (.59 + .53 * (Math.abs(position[i]) - .59));
    for (const { position } of p.node('cage').parts)
      for (let i = 0; i < position.length; i += 3) position[i] *= .935;
  }
}

await new Boxes({
  cabin: {
    colours: {
      pad: '#252932', fascia: '#acb7b6', edge: '#ff5a21', roof: '#344349', seat: '#246478', side: '#103646',
      rim: '#1c1b23', glove: '#1a8396', stitch: '#fff1cf', suit: '#105569', belt: '#ff4e23',
    },
    wheel: { radius: .161, grip: .0175, spokes: [0, 180, 270], hub: .043, band: .068, depth: -.222 },
    clocks: { revs: [.296, .866, -.393, .057], speed: [.412, .858, -.386, .042], ink: '#c8f7ff', ground: '#11181f',
      needle: '#ff5128', ring: false, trip: 'bars' },
    mirror: [.017, 1.282, -.445], roof: [.021, 1.321, -.66], width: .193, head: 1.086,
    post: [[.576, 1.243, -.661], [.654, .829, -.862]], outlets: .54, apron: .92, card: [.69, .83],
    board(c) {
      // The switch plate folds back into the passenger's tray at one end and up round the clocks at the other.
      c.shelf([[-.655, .808, -.504], [-.182, .808, -.504], [-.153, .9, -.481], [.173, .9, -.481],
        [.21, .946, -.461], [.386, .946, -.461], [.49, .894, -.466], [.649, .894, -.466]], .478, 'pad', 'fascia', .009);
      c.pad([.329, .858, -.457], [.304, .156, .085], 'pad', .009, true);
      c.clock('rpm', 'edge'); c.clock('speed', 'fascia');
    },
    details(c) {
      const { p, d } = c;
      c.trip([-.042, .848, -.436], .157, 0);
      c.vent([.553, .842, -.433], .111, .057);
      for (const x of [-.148, .053, .174, .501, .609]) for (const y of [.789, .881])
        p.lathe('interior', 'interior', [x, y, x > .48 ? -.465 : -.48], [0, 0, 1], [[-.004, .006], [.003, .006], [.004, .001]], 6, hide(0));
      // A bar each side of the toggles keeps a stray glove from turning the lights out.
      for (const x of [.064, .16]) c.pad([x, .832, -.438], [.006, .08, .072], 'side');
      for (const x of [.083, .111, .139]) {
        c.knob([x, .85, -.452], .01, x === .111 ? 1 : 0);
        c.pad([x, .803, -.439], [.018, .029, .022], x === .139 ? 'edge' : 0, .003, true);
      }
      // There are two spanners in the bag as well as the loose nuts.
      const bag = 'wobble_bag', knot = plus(d.mirror, [-.046, -.025, .005]), at = plus(knot, Y, -.099);
      p.node(bag, knot);
      for (const s of sides) {
        p.lathe(bag, 'interior', knot, [s * .014, -.082, 0], [[0, .0015], [.084, .0015]], 5, hide('stitch'));
        const tip = plus(at, [.021 * s, .046, 0]);
        p.lathe(bag, 'interior', at, [.021 * s, .046, 0], [[.014, .004], [.049, .004]], 6, hide('fascia'));
        p.lathe(bag, 'interior', tip, [0, 0, 1], [[-.003, .01], [.003, .01], [.003, .005], [-.003, .005]], 8, hide('fascia'));
      }
      p.lathe(bag, 'interior', at, Y, [[-.028, .001], [-.024, .025], [-.011, .032], [.003, .029], [.02, .016], [.03, .023]], 12, hide(3));
      p.lathe(bag, 'interior', at, Y, [[.014, .022], [.021, .019]], 12, hide(1));
      p.lathe(bag, 'interior', plus(at, [.012, -.004, .027]), [.46, .42, 1],
        [[-.004, .013], [.002, .013], [.002, .006], [-.003, .006]], 6, hide('side'));
    },
  },
  id: 'rattlebag', nose: -1.87, tail: 1.767, inset: .109, screen: -1.069, brow: -.739, peak: 1.322,
  waist: () => .808, roof: z => 1.28 - .022 * (z - .293) ** 2, crown: .562, pillar: [.259, .202],
  width: () => .686, flare: () => 0,
  jamb: .295, base: .187, gap: .065, spokes: 12, pressed: true, wheelLip: 'rim', rise: .031, seams: [.462, .478],
  wheels: { works: [.75, .73, .66, .3, 0], road: [.39, .405, .42, .34, 1] },
  head: [.61, .644, -1.862], brake: [.622, .705, 1.757], pods: [[.104, .565, -1.981], [.3, .565, -1.971]],
  plate: 'C 86  CRN', legend: '3 L    •    SIX',
  finish(p, car) {
    const nose = 'bumper_F', tail = 'bumper_R';
    car.grille(p, -1, body, -.523, .523, .497, .175, 5, .012);
    car.badge(p, .744, .013, .081);
    car.filler(p, [-.913, .572, 1.614]);
    car.grille(p, -1, nose, -.605, .605, .225, .095, 2);
    car.grille(p, 1, tail, -.789, .789, .258, .13, 4);
    p.box(nose, black, [0, .168, -1.895], [1.812, .046, .359], .014);
    p.box(nose, paint, [0, .222, -1.947], [1.784, .079, .213], .022, plan);
    p.box('lamp_pod', black, [0, .461, -1.911], [.678, .034, .09], .011);
    for (const s of sides) {
      p.box(nose, dark, [s * .826, .295, -1.919], [.051, .211, .208], .014);
      car.lens(p, -1, s, .61, .823, () => .596, () => .128, black, .018, 5);
      for (const h of [.535, .657]) car.light(p, [s * .605, h, -1.897], .054, [s * .126, 0, -1]);
      car.lens(p, -1, s, .843, .971, () => .511, () => .027, 'lamp_indicator', .026, 5);
      car.grille(p, -1, nose, s * .712, s * .939, .256, .126, 2);
      car.lens(p, 1, s, .651, .853, () => .678, () => .169, black, .017, 6);
      for (const [mat, y, h] of [['lamp_brake', .758, .071], ['lamp_tail', .638, .039], ['lamp_indicator', .561, .029]] as const)
        car.lens(p, 1, s, .67, .834, () => y, () => h, mat, .026, 6);
      car.lens(p, 1, s, .864, .935, () => .557, () => .025, 'lamp_reverse', .026, 4);
      p.box(body, black, [s * .739, .212, -.134], [.178, .094, 1.312], .018);
      if (p.lod < 2) {
        // Two wire stays pull the tray up against the nose.
        const upper: V = [s * .558, .438, -1.899], lower: V = [s * .647, .254, -2.049];
        p.tube(nose, chrome, upper, lower, .006, 6);
        for (const pin of [upper, lower]) p.tube(nose, dark, pin, plus(pin, front, .014), .014, 7, true);
        for (const z of [-.632, .42]) p.box(body, dark, [s * .826, .212, z], [.01, .061, .062], .004);
        p.box('bumper_R', black, [s * .782, .343, 1.718], [.127, .142, .108], .017);
      }
    }
    // The lip of the scoop bends down to the gutter as the duct narrows.
    const scoop = (u: number, v: number): V => [u * (.249 - .119 * v), 1.452 - .14 * v ** 2 - .031 * u ** 4, .722 + v * .578 - .05 * u * u];
    p.skin(body, paint, steps(10, -1, 1), 5, scoop, Y, plan);
    for (const s of sides) p.skin(body, dark, 5, 1, (v, t) => plus(scoop(s, v), Y, -.118 * t), mul(X, s));
    p.skin(body, fittings, steps(10, -1, 1), 1, (u, v) => plus(scoop(u, 0), Y, -.118 * v), front, wire(1.38));
    if (p.lod < 2) for (const u of [-.72, -.36, 0, .36, .72])
      p.tube(body, dark, scoop(u, 0), plus(scoop(u, 0), Y, -.118), .006, 5);
    p.node('wing', [0, 1.29, 1.277]);
    car.rearWing(p, [0, 1.399, 1.401], 1.818, .274, .17, .477);
    for (const s of sides) {
      p.tube('wing', dark, [s * .477, 1.266, 1.243], [s * .477, 1.395, 1.45], .015, 6);
      p.box('bonnet', black, car.lid(.45 * s, .61), [.218, .027, .105], .012);
      if (!p.lod) for (const v of [.57, .61, .65])
        p.box('bonnet', dark, plus(car.lid(.45 * s, v), Y, .017), [.204, .013, .021], .005);
    }
  },
}).build();
