import { fitCabin, type Cabin } from './cabin.ts';
import { parseGLB } from '../../src/gfx/glb.ts';
import { Press, type V, type UV, X, Z, mul, plus } from './press.ts';

const { sin, cos, PI } = Math, sides = [-1, 1], black = 'trim', dark = 'metal_dark', bright = 'metal_bright';
export interface RunningGear {
  vane?: number; dish?: number; floor?: number; narrow?: boolean;
  /** How far each spoke leans round the wheel. A coloured line on the edge, by its material. */
  sweep?: number; ring?: string;
  /** A pressed steel disc or separate spokes. The edge and centre can have their own finish. */
  pressed?: boolean; wheelFace?: string; wheelLip?: string; cap?: boolean;
}
export function running(p: Press, axle: number, track = .745, radius = .3, width = .1, spokes = 8, lift = 0,
  rim: RunningGear = {}) {
  const halfShaft = rim.narrow ? track + .32 * width : .767;
  p.box('underbody', 'underbody', [0, .291 + lift, .05], [1.04, .222, rim.floor ?? 3.78]);
  p.box('underbody', 'underbody', [0, .273 + lift, .03], [rim.narrow ? track * 2 : 1.466, .17, 1.477]);
  p.box('guard', dark, [0, .174 + lift, -1.26], [.851, .025, 1.072]);
  for (const f of sides) {
    const z = f * axle;
    p.tube('underbody', dark, [-halfShaft, radius, z], [halfShaft, radius, z], .041);
    if (f > 0) p.tube('underbody', dark, [-.102, radius, z], [.102, radius, z], .124, 14, true);
    for (const s of sides) {
      const suffix = (f < 0 ? 'F' : 'R') + (s < 0 ? 'L' : 'R'), wheel = 'wheel_' + suffix, caliper = 'caliper_' + suffix, flap = 'flap_' + suffix;
      const centre: V = [s * track, radius, z], axis = mul(X, s), n = p.count(48, 26, 16);
      p.node(wheel, centre); p.node(caliper, centre);
      const tyre = p.lod === 2 ? [[-.08, .178], [-.1, .252], [-.08, .295], [0, .30], [.08, .295], [.1, .252], [.08, .178]] :
        [[-.08, .178], [-.094, .202], [-.101, .236], [-.095, .269], [-.082, .285], [-.068, .291], [0, .292], [.068, .291], [.082, .285], [.095, .269], [.101, .236], [.094, .202], [.08, .178]];
      if (p.lod === 1) tyre[6][1] = .3;
      p.lathe(wheel, 'tyre', centre, axis, tyre, n, (_, u, v) => [1 - u, v / (tyre.length - 1)]);
      if (!p.lod) for (const x of [-.06, 0, .06]) for (let i = 0; i < 36; i++) {
        const a = (i + (x ? 0 : .5)) * PI / 18, r: V = [0, cos(a), sin(a)];
        p.box(wheel, 'tyre', plus(plus(centre, axis, x), r, x ? .293 : .294), [.052, .012, .038], 0, () => [.5, .5], [X, r, [0, -sin(a), cos(a)]]);
      }
      const face = rim.wheelFace ?? 'rim';
      p.lathe(wheel, rim.wheelLip ?? 'rim', centre, axis, [[-.086, .18], [.094, .18], [.095, .169], [.082, .162], [.043, .158], [.037, .14]], n);
      if (rim.ring) p.lathe(wheel, rim.ring, centre, axis, [[.096, .179], [.096, .166]], n);
      p.lathe(wheel, 'disc', centre, axis, [[-.029, .139], [-.018, .139], [-.017, .062], [.012, .055]], n);
      if (rim.pressed) {
        // Roll the disc back at the slots. A strip of daylight stays between each pair of webs.
        p.lathe(wheel, face, centre, axis, [[.038, .148], [.049, .135], [.041, .128]], n);
        p.lathe(wheel, face, centre, axis, [[.048, .097], [.066, .083], [.064, .061], [.054, .05], [.054, .001]], n);
      } else p.lathe(wheel, face, centre, axis, [[.004, .067], [.041, .066], [.054, .05], [.054, .001]], n);
      if (rim.cap) p.lathe(wheel, bright, centre, axis, [[.05, .04], [.069, .039], [.079, .032], [.083, .0001]], p.count(18, 12, 8));
      else p.lathe(wheel, dark, centre, axis, [[.054, .029], [.063, .027], [.067, .0001]], 12);
      // Pressed cover on the little city car, with a recess for the hub.
      if (!spokes) p.lathe(wheel, face, centre, axis, [[.082, .162], [.075, .154], [.079, .13], [.079, .042], [.072, .033], [.053, .029]], n);
      // On a dished wheel the outer end of the spoke climbs from the hub to the lip.
      const tilt = Math.atan((rim.dish ?? 0) / .105), c = cos(tilt), t = sin(tilt);
      for (let i = 0; i < spokes; i++) {
        // Sweep the vane about its middle, leaving both ends seated in the wheel.
        const a = i * 2 * PI / spokes, r: V = [0, cos(a), sin(a)], b = a + (rim.sweep ?? 0);
        const vane: V = [0, cos(b), sin(b)], tangent: V = [0, -sin(b), cos(b)];
        const axes = rim.dish ? [plus(mul(X, c), vane, -s * t), plus(mul(vane, c), axis, t), tangent] : [X, vane, tangent];
        const root = plus(centre, axis, .029 + (rim.dish ?? 0) / 2);
        if (rim.pressed) p.box(wheel, face, plus(plus(centre, axis, .043), r, .112), [.017, .062, .39 / spokes], p.lod ? 0 : .006, undefined, [X, r, tangent]);
        else p.box(wheel, face, plus(root, r, .106), [.043, .111 / c, rim.vane ?? (spokes === 6 ? .054 : .038)], p.lod ? 0 : .012, undefined, axes);
        if (!p.lod && !(i % 2)) p.tube(wheel, dark, plus(plus(centre, axis, .052), r, .045), plus(plus(centre, axis, .062), r, .045), .011, 6, true);
      }
      p.box(caliper, 'caliper', plus(centre, [-s * .022, .029, .119]), [.065, .111, .047], p.lod ? 0 : .013);
      // The lathe and the tread are drawn for a 600 by 200 tyre. Scale the wheel round its spindle.
      if (width !== .1 || radius !== .3) for (const name of [wheel, caliper]) for (const part of p.node(name).parts) {
        const a = part.position, b = part.normal;
        for (let j = 0; j < a.length; j += 3) {
          a[j] *= width / .1; a[j + 1] *= radius / .3; a[j + 2] *= radius / .3;
          b[j] *= radius / (3 * width);
          const length = Math.hypot(b[j], b[j + 1], b[j + 2]) || 1;
          for (let k = j; k < j + 3; k++) b[k] /= length;
        }
      }
      const at: V = [s * (track + .003), .273 + lift, z + radius + .071]; p.node(flap, at);
      p.box(flap, 'flap', plus(at, [0, -.092, .017]), [.212, .186, .009], 0, undefined, [X, [0, .984, -.181], [0, .181, .984]]);
      if (!p.lod) p.box(flap, bright, plus(at, [0, -.022, .009]), [.192, .016, .004]);
    }
  }
}

export async function cockpit(p: Press, suffix: string, lift = 0, cabin?: Cabin) {
  const outside = new Map([...p.nodes].map(([name, node]) => [name, node.parts.length]));
  // Keep the driver’s reach, the glove meshes and the pivots of both needles together.
  const kit = parseGLB(await Bun.file('assets/car/flatpack/car' + suffix + '.glb').arrayBuffer());
  for (const n of kit) {
    const name = n.name.split('.')[0]; if (!/^(crew_driver|hands|steering_wheel|needle_rpm|needle_speed)$/.test(name)) continue;
    p.nodes.set(name, { ...n, name, translation: plus(n.translation, [-.025, -.055, .01]) });
  }
  // The other seat is the same width as in the Pip. Its passenger reads the notes.
  const other = parseGLB(await Bun.file('assets/car/pip/car' + suffix + '.glb').arrayBuffer()).find(n => n.name.startsWith('crew_codriver'))!;
  p.nodes.set('crew_codriver', { ...other, name: 'crew_codriver', translation: [-.335, .42, .27] });
  if (cabin) fitCabin(p, cabin);
  else standard(p);
  // The roof lining already belongs to the interior. Leave that against the roof when we raise the seats and dials.
  if (lift) for (const [name, node] of p.nodes) {
    const first = outside.get(name);
    if (first === undefined) node.translation = plus(node.translation, [0, lift, 0]);
    else for (const { position } of node.parts.slice(first)) for (let i = 1; i < position.length; i += 3) position[i] += lift;
  }
}

function standard(p: Press) {
  const inside = 'interior', cage = 'cage', leather: UV = ([x, y, z]) => [.45 + x * .35 + z * .11, .045 + y * .195];
  const pad = (at: V, size: V, r = .022, angle = 0) => p.box(inside, inside, at, size, p.lod ? 0 : r, leather, [X, [0, cos(angle), sin(angle)], [0, -sin(angle), cos(angle)]], .81);
  pad([0, .651, -.595], [1.434, .308, .238]); pad([0, .818, -.604], [1.42, .086, .249], .029);
  pad([.331, .862, -.531], [.502, .202, .165], .035);
  pad([0, .591, 1.014], [1.433, .403, .41]); pad([0, .724, 1.281], [1.391, .133, .436]);
  pad([0, .365, .15], [.19, .183, 1.37]);
  for (const s of sides) {
    const x = .335 * s;
    pad([x, .388, .107], [.478, .167, .502], .05); pad([x, .753, .405], [.462, .674, .143], .048, .19);
    pad([x, 1.095, .484], [.286, .213, .118], .052, .19);
    // A single large quad would stay straight when the door crumples and its lining would show through.
    p.skin(inside, inside, p.count(14, 9, 6), p.count(5, 3, 2),
      (u, v) => [s * (.643 + v * .029), .274 + .552 * v, -.707 + 1.726 * u], mul(X, -s), leather, .75);
    p.tube(cage, cage, [s * .647, .284, .595], [s * .562, 1.25, .563], .022);
    p.tube(cage, cage, [s * .562, 1.25, .563], [s * .544, 1.25, -.218], .022);
    p.tube(cage, cage, [s * .544, 1.25, -.218], [s * .666, .809, -.579], .022);
    p.tube(cage, cage, [s * .552, 1.2, .572], [-s * .555, .739, 1.265], .019);
    p.tube(cage, cage, [s * .563, 1.245, .559], [s * .598, .78, 1.262], .021);
  }
  p.tube(cage, cage, [-.564, 1.251, .562], [.564, 1.251, .562], .023);
  const slope = 22 * PI / 180, up: V = [0, cos(slope), -sin(slope)], out: V = [0, sin(slope), cos(slope)];
  const gauge = (at: V, rad: number, left: number, top: number, size: number) => {
    const n = p.count(36, 16, 8), ring = (a: number, r: number) => [a, rad * r];
    p.lathe(inside, black, at, out, [ring(-.098, 1.12), ring(.003, 1.12), ring(.005, .96)], n);
    p.lathe(inside, bright, at, out, [ring(.005, 1.05), ring(.006, 1), ring(.005, .966)], n);
    p.lathe(inside, 'dash', at, out, [ring(.001, 1), ring(.001, .001)], n, ([x, y, z]) => [
      (left + size / 2 * (1 + (x - at[0]) / rad)) / 1024, (top + size / 2 * (1 - ((y - at[1]) * up[1] + (z - at[2]) * up[2]) / rad)) / 1024]);
  };
  gauge(p.nodes.get('needle_rpm')!.translation, .052, 0, 0, 384);
  gauge(p.nodes.get('needle_speed')!.translation, .0435, 384, 0, 384);
  if (!p.lod) {
    gauge([.445, .893, -.418], .033, 768, 0, 256); gauge([.53, .893, -.418], .033, 768, 256, 256);
    const panel = (x: number, y: number, z: number, width: number, height: number, label: number) =>
      p.skin(inside, 'dash', 1, 1, (u, v) => [x + width * (u - .5), y + height * (.5 - v), z], Z,
        (_, u, v) => [(1 + u * 489) / 1024, (label + 64 * (v - .5)) / 1024]);
    p.box(inside, black, [-.08, .717, -.444], [.312, .136, .09], .015);
    panel(-.08, .749, -.397, .283, .037, 682);
    for (const x of [-.2, -.142, -.081, -.021, .04]) {
      p.tube(inside, bright, [x, .697, -.401], [x, .697, -.39], .015, 10, true);
      p.tube(inside, black, [x, .697, -.391], [x, .715, -.366], .007, 8, true);
    }
    panel(-.445, .692, -.474, .234, .032, 785);
    for (const x of [-.591, -.44, -.29, .621]) {
      p.box(inside, black, [x, .809, -.472], [.116, .059, .025], .011);
      for (const y of [.793, .809, .825]) p.box(inside, dark, [x, y, -.457], [.104, .004, .009]);
    }
    p.tube(inside, bright, [0, .43, -.073], [0, .685, -.029], .009);
    pad([0, .692, -.028], [.049, .054, .049]);
    p.tube(inside, dark, [0, 1.324, -.221], [0, 1.218, -.161], .011);
    p.box(inside, black, [0, 1.224, -.16], [.218, .067, .029], .014);
    p.box(inside, 'mirror', [0, 1.224, -.145], [.194, .054, .002]);
  }
}
