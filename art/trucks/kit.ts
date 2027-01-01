/** What the trucks share in the game: a wheel, a live axle, bent pipes, soft boxes. On top of ../range/press.ts. Places are given as in the clay: to the right, forwards, up. */
import { parseGLB } from '../../src/gfx/glb.ts';
import { Press, type UV, type V, X, Y, Z, mul, plus, sub, steps } from '../range/press.ts';

const { sin, cos, PI } = Math;
export const sides = [-1, 1], bright = 'metal_bright', dark = 'metal_dark', black = 'trim', paint = 'paint', body = 'body';
/** from the clay's axes to the game's */
export const at = (right: number, forward: number, up: number): V => [right, up, -forward];
export const F: V = [0, 0, -1];
/** The head of a bolt, measured from the face it holds down. */
export function stud(p: Press, name: string, o: V, axis: V, r = .011, m = bright) {
  p.lathe(name, m, o, axis, [[-.002, r], [r * .55, r], [r * .76, r * .74], [r * .76, .0001]], 6);
}
export const unit = (a: V) => mul(a, 1 / (Math.hypot(...a) || 1)), dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = ([a, b, c]: V, [d, e, f]: V): V => [b * f - c * e, c * d - a * f, a * e - b * d];
/** three directions, tipped nose up by so many radians */
export const tipped = (a: number): V[] => [X, [0, cos(a), sin(a)], [0, -sin(a), cos(a)]];

/** A soft line through points, n + 1 places on it. */
export function flow(points: V[], n: number): V[] {
  const p = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))]!;
  return steps(n, 0, points.length - 1).map(t => {
    const i = Math.min(points.length - 2, Math.floor(t)), u = t - i, [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    return [0, 1, 2].map(k => .5 * (2 * b[k]! + (c[k]! - a[k]!) * u + (2 * a[k]! - 5 * b[k]! + 4 * c[k]! - d[k]!) * u * u + (3 * b[k]! - a[k]! - 3 * c[k]! + d[k]!) * u ** 3)) as V;
  });
}
/** A bent pipe, cable or bar. Its section doesn't twist. */
export function pipe(p: Press, name: string, m: string, points: V[], r: number, along: number, around: number, uv?: UV) {
  const way = flow(points, along), ways = way.map((_, i) => unit(sub(way[Math.min(i + 1, along)]!, way[Math.max(0, i - 1)]!)));
  let u = unit(cross(ways[0]!, Math.abs(ways[0]![1]) < .9 ? Y : Z));
  const frames = ways.map(d => { u = unit(plus(u, d, -dot(u, d))); return [u, cross(d, u)] as const; });
  const out = (a: number, i: number) => plus(mul(frames[i]![0], cos(a)), frames[i]![1], sin(a));
  p.skin(name, m, steps(around, 0, 2 * PI), way.map((_, i) => i), (a, i) => plus(way[i]!, out(a, i), r), out, uv, 1, true);
  return { way, ways };
}
/** A wound spring. */
export function coil(p: Press, name: string, m: string, top: V, foot: V, r: number, wire: number, turns: number) {
  const d = unit(sub(foot, top)), u = unit(cross(d, Math.abs(d[0]) < .9 ? X : Y)), w = cross(d, u), length = Math.hypot(...sub(foot, top)), n = turns * p.count(12, 6, 0);
  if (!n) return p.tube(name, m, top, foot, r * .92, 5);
  const ring = (t: number) => plus(mul(u, cos(t)), w, sin(t));
  p.skin(name, m, steps(n, 0, turns * 2 * PI), steps(p.count(6, 4, 3), 0, 2 * PI), (t, a) => plus(plus(plus(top, d, length * t / (turns * 2 * PI)), ring(t), r + wire * cos(a)), d, wire * sin(a)), (t, a) => plus(mul(ring(t), cos(a)), d, sin(a)));
}
/** A flat thing cut out along an outline (local x, y) and h thick, its lower side at `foot`. The upper outline is `small` times as large. */
export function slab(p: Press, name: string, m: string, foot: V, x: V, y: V, line: [number, number][], h: number, small = 1, uv?: UV) {
  const up = unit(cross(x, y)), ring = [...line, line[0]!], place = (i: number, t: number, k = 1): V => { const s = (1 + (small - 1) * t) * k; return plus(plus(plus(foot, x, ring[i]![0] * s), y, ring[i]![1] * s), up, h * t); };
  const idx = ring.map((_, i) => i), mid = [0, 1].map(k => line.reduce((a, q) => a + q[k]!, 0) / line.length), middle = plus(plus(foot, x, mid[0]!), y, mid[1]!);
  for (let i = 0; i < line.length; i++) p.skin(name, m, [i, i + 1], [0, 1], place, unit(sub(plus(place(i, 0), sub(place(i + 1, 0), place(i, 0)), .5), middle)), uv);
  for (const t of [0, 1]) p.skin(name, m, idx, [1, 0], (i, k) => k ? place(i, t) : plus(middle, up, h * t), () => mul(up, t ? 1 : -1), uv);
}
export const rounded = (a: number, b: number, r: number, n = 2): [number, number][] => [[1, 1, 0], [-1, 1, .5], [-1, -1, 1], [1, -1, 1.5]].flatMap(([i, j, q]) => steps(n, 0, .5).map(t => [i! * (a - r) + r * cos((q! + t) * PI), j! * (b - r) + r * sin((q! + t) * PI)] as [number, number]));

/** One wheel, `s` the side it is on: a tyre with blocks and a deep dish. radius, half width, radius of the rim */
export function wheel(p: Press, name: string, o: V, s: number, r: number, w: number, rim: number) {
  const n = p.count(60, 30, 14), axis = mul(X, s), k = r / .76, high = p.lod ? 0 : .019;
  p.node(name, o);
  const half = [[.68, rim - .006], [.86, rim + .035], [.985, rim + .13 * k], [1, rim + .22 * k], [.95, r - .105 * k], [.88, r - .05 * k], [.74, r - high - .008], [.35, r - high]];
  const line = [...half.map(([x, y]) => [-x! * w, y!]), ...half.toReversed().map(([x, y]) => [x! * w, y!])], tyre = p.lod === 2 ? line.filter((_, i) => [0, 3, 6, 9, 12, 15].includes(i)) : line;
  p.lathe(name, 'tyre', o, axis, tyre, n, (_, u, i) => [u * 3, i / (tyre.length - 1)]);
  const many = 28;
  if (p.lod < 2) for (let i = 0; i < many; i++) for (const row of p.lod ? [-1, 1] : [-2, -1, -.32, .32, 1, 2]) {
    const wide = Math.abs(row) === 1, lug = Math.abs(row) === 2, a = (i + (wide ? .5 : lug ? .5 : 0)) * 2 * PI / many, out: V = [0, cos(a), sin(a)], along: V = [0, -sin(a), cos(a)], lean = row * (wide ? .18 : .1);
    if (lug || p.lod) { p.box(name, 'tyre', plus(plus(o, X, Math.sign(row) * w * .93), out, r - .062 * k), [w * .16, .088 * k, .085 * k], 0, () => [.5, .5], [X, out, along]); continue; }
    p.box(name, 'tyre', plus(plus(o, X, row * w * (wide ? .62 : .6)), out, r - .012), [w * (wide ? .42 : .34), .026, .098 * k], 0, () => [.5, .5], [plus(mul(X, cos(lean)), along, sin(lean)), out, plus(mul(along, cos(lean)), X, -sin(lean))]);
  }
  // the lip, the way down into the dish, the disc with its holes, the hub
  p.lathe(name, 'rim', o, axis, [[-.7 * w, rim - .012], [.70 * w, rim - .006], [.74 * w, rim + .004], [.76 * w, rim - .006], [.72 * w, rim - .024]], n);
  p.lathe(name, 'rim', o, axis, [[.72 * w, rim - .024], [.5 * w, rim - .034], [.18 * w, rim - .045], [.10 * w, rim - .07]], n);
  p.lathe(name, 'rim', o, axis, [[.10 * w, rim - .07], [.16 * w, rim * .60], [.16 * w, rim * .36], [.12 * w, rim * .34]], n);
  p.lathe(name, dark, o, axis, [[.10 * w, rim * .35], [.52 * w, rim * .33], [.60 * w, rim * .27], [.62 * w, .0001]], p.count(24, 14, 8));
  if (p.lod === 2) return;
  // Rolled edges on the ventilation holes. The nuts sit on dark washers, clear of the hub.
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4, q = plus(o, [0, cos(a), sin(a)], rim * .665);
    if (p.lod) p.lathe(name, black, plus(q, axis, .14 * w), axis, [[0, rim * .10], [.012, rim * .098], [.013, .0001]], 7);
    else {
      p.lathe(name, 'rim', q, axis, [[.08 * w, rim * .126], [.225 * w, rim * .111], [.225 * w, rim * .102], [.17 * w, rim * .094]], 12);
      p.lathe(name, black, q, axis, [[.18 * w, rim * .096], [.17 * w, .0001]], 12, undefined, .32);
    }
  }
  for (let i = 0; i < 10; i++) {
    const a = (i + .5) * PI / 5, q = plus(o, [0, cos(a), sin(a)], rim * .43);
    if (p.lod) p.tube(name, bright, plus(q, axis, .13 * w), plus(q, axis, .28 * w), .012 * k, 6);
    else {
      p.lathe(name, dark, q, axis, [[.15 * w, .020], [.19 * w, .019], [.19 * w, .013]], 8);
      p.lathe(name, bright, q, axis, [[.18 * w, .015], [.29 * w, .015], [.30 * w, .011], [.30 * w, .0001]], 6);
    }
  }
  if (!p.lod) {
    p.lathe(name, 'alu', o, axis, [[.58 * w, rim * .268], [.635 * w, rim * .246], [.635 * w, rim * .205], [.605 * w, rim * .199]], 24);
    stud(p, name, plus(o, axis, .625 * w), axis, .035, 'brass');
    for (let i = 0; i < 6; i++) stud(p, name, plus(o, [.635 * w * s, rim * .225 * cos(i * PI / 3), rim * .225 * sin(i * PI / 3)]), axis, .007, dark);
    p.lathe(name, 'alu', o, axis, [[.735 * w, rim + .006], [.765 * w, rim + .002], [.765 * w, rim - .006]], 48);
  }
}

/** A live axle: a tube from wheel to wheel with a round box in the middle, on long springs. It goes up and down and tips with its two wheels (the node axle_F or axle_R in src/gfx/car.ts). */
export function axle(p: Press, end: 'F' | 'M' | 'R', forward: number, high: number, half: number, frame: number, across: number, spring = 'caliper', rods = 1 /* -1: they reach for the middle of the truck */) {
  const name = 'axle_' + end, o = at(0, forward, high), s = (forward > 0 ? -1 : 1) * rods; p.node(name, o);
  p.tube(name, dark, plus(o, X, -half), plus(o, X, half), .078, p.count(18, 10, 6));
  p.lathe(name, dark, plus(o, X, -.23), X, [[0, .08], [.03, .15], [.10, .205], [.23, .225], [.36, .205], [.43, .15], [.46, .08]], p.count(26, 14, 8));
  if (p.lod < 2) p.lathe(name, black, plus(o, mul(F, -s), .2), mul(F, -s), [[0, .12], [.03, .11], [.09, .06], [.16, .055]], p.count(16, 10, 6));
  for (const x of sides) {
    const foot = plus(o, [x * across, .07, 0]);
    coil(p, name, spring, plus(foot, Y, frame - high - .10), foot, .085, .016, 7);
    p.tube(name, black, plus(foot, Y, .02), plus(foot, Y, frame - high - .06), .042, p.count(12, 7, 4));
    for (const f of [-1, 1]) if (p.lod < 2) { const q = plus(foot, [x * .11, -.03, f * .15]); p.tube(name, 'brass', q, plus(q, [-x * .05, .40, 0]), .038, p.count(12, 7, 4), true); p.tube(name, bright, plus(q, [-x * .05, .40, 0]), plus(q, [-x * .08, frame - high - .02, 0]), .02, 6); }
    p.tube(name, dark, plus(o, [x * across * .9, -.05, 0]), plus(o, [x * .36, .10 + .22, s * 1.02]), .034, p.count(9, 6, 4));
  }
}

/** Dust and mud reach much higher on a truck than on a car: the lower, the more. Not on what lies inside. */
export function mud(p: Press, high: number) {
  for (const n of p.nodes.values()) if (!/^(crew|hands|steering|needle|interior|wobble)/.test(n.name)) for (const q of n.parts) if (q.color) for (let i = 0; i < q.color.length / 4; i++) {
    const low = Math.max(0, 1 - (q.position[i * 3 + 1]! + n.translation[1]) / high);
    q.color[i * 4 + 1] = Math.round(255 * Math.min(1, .08 + .92 * low)); q.color[i * 4 + 2] = Math.round(255 * (.14 + .14 * low));
  }
}

/** Keep the cabin kit's rim, gloves and grip. In this node the wheel lies in XZ, with Y pointing at the driver. */
function steeringTrim(p: Press, scale: number, vintage: boolean) {
  const name = 'steering_wheel', wheel = p.node(name), hub = wheel.translation, metal = vintage ? 'brass' : bright;
  for (const part of wheel.parts) {
    // The donor's spokes were shaded under a deep binnacle. Here they are out in the light.
    if (part.material === bright && part.color) for (let i = 0; i < part.color.length; i += 4)
      part.color[i] = 172 + Math.round(part.color[i]! * .26);
    // Black leather on the later trucks. Leave the straight-ahead band and the horn alone.
    if (part.material === 'interior' && part.uv && !vintage) for (let i = 1; i < part.uv.length; i += 2) {
      const v = part.uv[i]!;
      if (v > .50 && v < .66) part.uv[i] = v - .445;
    }
  }
  p.lathe(name, metal, hub, Y, [[.003, .033], [.006, .032], [.007, .030], [.004, .029]].map(row => row.map(x => scale * x)), 32);
  for (let i = 0; i < 6; i++) {
    const a = PI * i / 3;
    stud(p, name, plus(hub, [.037 * cos(a), .004, .037 * sin(a)], scale), Y, .003, metal);
  }
  // A row of stitches just inside the hoop, below the yellow band.
  for (let i = 0; i < 120; i++) {
    const a = i * PI / 60;
    if (Math.abs(a - 1.5 * PI) < .14) continue;
    p.skin(name, 'interior', [a - .016, a + .016], [.167, .169],
      (t, r) => plus(hub, [r * cos(t), .013 + (r - .168) * .65, r * sin(t)], scale), Y, () => [.3125, .938], .75);
  }
}

/** Where two of them sit, with a dashboard in front: driver, wheel, gloves and needles of the works cabin and the co-driver from the Pip, all moved with the driver's eye. */
export async function seats(p: Press, suffix: string, eye: V, scale: number, width: number, back: V, leather = false) {
  const point = (v: V) => plus(eye, sub(v, [.36, 1.13, .12]), scale);
  for (const id of ['flatpack', 'pip']) {
    for (const n of parseGLB(await Bun.file('assets/car/' + id + '/car' + suffix + '.glb').arrayBuffer())) {
      const name = n.name.split('.')[0];
      if (id === 'pip' ? name !== 'crew_codriver' : !/^(crew_driver|steering_wheel|hands|needle_rpm|needle_speed)$/.test(name)) continue;
      const translation = id === 'pip' ? plus(back, [0, -.65, .111], scale) : point(n.translation);
      if (name.startsWith('needle_')) translation[1] -= .035 * scale;
      for (const part of n.parts) for (let j = 0; j < part.position.length; j++) part.position[j] *= scale;
      p.nodes.set(name, { ...n, name, translation });
    }
  }
  // The first 31% of the sheet is charcoal vinyl, the tan leather starts halfway down.
  // Measure from the seat, so even the high cab of the Daft stays on the right swatch.
  const inside = 'interior', hide: UV = ([x, y, z]) => [.45 + x * .35 + z * .11, p.lod ? .045 + y * .195 : .235 + (y - eye[1]) * .225];
  const pad = (at: V, size: V, angle = 0, tan = false) => p.box(inside, inside, at, mul(size, scale), p.lod ? 0 : .032, tan && !p.lod ? ([x, y, z]) => [.45 + x * .35 + z * .11, .645 + (y - eye[1]) * .15] : hide,
    [X, [0, cos(angle), sin(angle)], [0, -sin(angle), cos(angle)]], .78);
  for (const seat of [back, eye]) {
    const at = (y: number, z: number, dx = 0) => plus(seat, [dx, y, z], scale);
    pad(at(-.713, -.046), [.43, .128, .499], 0, leather);
    pad(at(-.306, .274), [.429, .697, .095], .19, leather);
    pad(at(.026, .343), [.284, .213, .104], .19, leather);
    for (const s of sides) {
      pad(at(-.382, .207, s * .196), [.063, .531, .133], .19, leather);
      if (!p.lod) {
        p.tube(inside, 'harness', at(-.097, .325, s * .09), at(-.249, .121, s * .16), .022);
        const welt = leather ? 'brass' : 'caliper';
        pipe(p, inside, welt, [at(-.057, .274, s * .113), at(.075, .299, s * .114), at(.107, .306, s * .092), at(.108, .305, 0)], .004, 7, 4);
        p.tube(inside, welt, at(-.61, .095, s * .189), at(-.15, .182, s * .189), .004, 5);
      }
    }
  }
  const centre = point([.36, .845, -.54]);
  pad([0, centre[1] - .029, centre[2] + .018], [width / scale, .22, .148]);
  const slope = 22 * PI / 180, up: V = [0, cos(slope), -sin(slope)], out: V = [0, sin(slope), cos(slope)];
  const hub = p.nodes.get('steering_wheel')!.translation;
  if (!p.lod) steeringTrim(p, scale, leather);
  p.tube(inside, black, hub, plus(hub, out, -.336 * scale), .021, 10);
  for (const speed of [false, true]) {
    const a = p.nodes.get(speed ? 'needle_speed' : 'needle_rpm')!.translation, r = scale * (speed ? .0435 : .052), n = p.count(32, 16, 10);
    p.lathe(inside, black, a, out, [[-.08, 1.13 * r], [.003, 1.13 * r], [.004, r]], n);
    p.lathe(inside, bright, a, out, [[.003, r * 1.05], [.006, r], [.005, r * .962]], n);
    p.lathe(inside, 'dash', a, out, [[.001, r], [.001, .0001]], n, ([x, y, z]) => [
      ((speed ? 384 : 0) + 192 * (1 + (x - a[0]) / r)) / 1024, 192 * (1 - ((y - a[1]) * up[1] + (z - a[2]) * up[2]) / r) / 1024]);
  }
  if (!p.lod) {
    const x = eye[0] ? -.058 : .18, y = centre[1] + .016, z = centre[2] + .103 * scale;
    p.box(inside, dark, [x, y - .029, z - .008], [.24, .092, .015], .006);
    p.skin(inside, 'dash', 1, 1, (u, v) => [x + (u - .5) * .215, y - .028 * v, z], Z, (_, u, v) => [u * .478, (650 + v * 64) / 1024]);
    for (let i = -2; i <= 2; i++) {
      const a: V = [x + .044 * i, y - .046, z];
      p.tube(inside, bright, plus(a, Z, -.008), plus(a, Z, .01), .012, 8, true);
      p.tube(inside, black, a, plus(a, [0, .018, .033]), .006, 6, true);
    }
    // A brow above the instruments, oil and air beside the main pair, and louvres at either end.
    const cluster = eye[0] - .056;
    pad([cluster, centre[1] + .083, centre[2] + .021], [.389, .125, .118]);
    pad([cluster, centre[1] + .149, centre[2] + .041], [.408, .025, .146]);
    for (const s of sides) {
      const vent: V = [s * (width / 2 - .116), y - .022, z - .003];
      p.box(inside, black, vent, [.16, .09, .023], .009);
      for (const dy of [-.028, -.01, .01, .028]) p.box(inside, dark, plus(vent, [0, dy, .015]), [.14, .006, .012], 0, undefined, tipped(.4));
      const c = plus(p.nodes.get(s < 0 ? 'needle_speed' : 'needle_rpm')!.translation, [s * .091, -.012, .004]);
      p.lathe(inside, black, c, out, [[-.060, .036], [.002, .036], [.003, .030]], 18);
      p.lathe(inside, leather ? 'brass' : bright, c, out, [[.002, .034], [.005, .033], [.004, .030]], 18);
      p.lathe(inside, 'dash', c, out, [[.002, .031], [.002, .0001]], 18, ([a, b, d]) => [
        (896 + 102 * (a - c[0]) / .031) / 1024, ((s < 0 ? 116 : 342) - 102 * ((b - c[1]) * up[1] + (d - c[2]) * up[2]) / .031) / 1024]);
    }
    if (eye[0]) {
      const at: V = [0, eye[1] - .54, eye[2] - .197];
      p.tube(inside, bright, plus(at, Y, -.201), at, .01);
      pad(at, [.046, .048, .046]);
    }
  }
}
