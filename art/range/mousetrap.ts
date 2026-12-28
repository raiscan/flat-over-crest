/** Half a litre of two-stroke for motocross, early eighties. The tank is a wedge of cheese, the spring at the back is far too big, and the tail is a trap that shuts when the front comes up. */
import { type V, type UV, X, Y, Z, plus, mul, sub, steps } from './press.ts';
import { lamp } from './open.ts';
import { arm, axes, bars, body, bright, clocks, coil, crosser, cycle, dark, drive, flow, hide, pipe, plate, board, ribs, rubber, shell, sides, white, paint, type Make } from './motorcycle.ts';
import type { Press } from './press.ts';

const { sin, cos, PI } = Math, head: V = [0, .972, -.49], tail: V = [0, .912, 1.128];
const make: Make = { ...crosser, rims: [21 * .0127, 18 * .0127], blocks: [.014, 40, .015, .03], legs: [.098, .73, .0225, .0305, bright], drums: [.074, .078], stand: .34, clothes: 'cross', block: [.56, .82], rim: { base: [.7, .7, .69], metallic: .9, roughness: .34 },
  own: { wood: { base: [.50, .33, .15], roughness: .72 }, alloy: { base: [.5, .5, .49], roughness: .42, metallic: .85 }, steel: { base: [.46, .44, .41], roughness: .3, metallic: .95 }, scarlet_steel: { base: [.62, .028, .016], roughness: .3, metallic: .1, clearcoat: .7 }, soot: { base: [.028, .028, .03], roughness: .5, metallic: .3 } } };
/** Holes in the cheese: height, aft, radius. The same list is printed as dark spots in bike_print.py. */
const HOLES = [[.935, -.215, .046], [.888, -.112, .033], [.982, -.126, .027], [.848, -.248, .025], [.925, -.036, .023], [1.014, -.272, .02], [1.016, -.182, .015], [.838, -.17, .017], [.97, -.058, .014]];
const side: UV = ([, y, z]) => [.02 + (z + .32) * 1.05, .02 + (1.08 - y) * 1.05];
const lerpRow = (rows: number[][], t: number) => { const j = Math.max(1, rows.findIndex(r => r[0] >= t)), a = rows[j - 1], b = rows[j], u = (t - a[0]) / (b[0] - a[0]), e = u * u * (3 - 2 * u); return a.map((v, i) => v + (b[i] - v) * (i ? e * .4 + u * .6 : u)); };
/** Plastic, bent along a line: half width, how much the middle stands up, a skin on both sides. */
function wing(p: Press, name: string, m: string, line: V[], half: number, high: number, uv?: UV) {
  const n = p.count(28, 14, 6), way = flow(line, n), across = steps(p.count(8, 4, 2), -1, 1), idx = way.map((_, i) => i);
  const up = (i: number): V => { const d = sub(way[Math.min(n, i + 1)], way[Math.max(0, i - 1)]), l = Math.hypot(d[1], d[2]); return [0, Math.abs(d[2]) / l, -d[1] * Math.sign(d[2]) / l]; };
  const at = (u: number, i: number, t = 0): V => { const e = Math.min(1, .38 + 6 * Math.min(i, n - i) / n), h = high * (1 - Math.abs(u) ** 2.4) + t; return plus(plus(way[i], X, half * e * u), up(i), h); };
  for (const [t, f] of [[0, 1], [-.004, -1]]) p.skin(name, m, across, idx, (u, i) => at(u, i, t), (u, i) => mul(plus(up(i), X, .55 * u * Math.abs(u)), f), uv);
}
await cycle('mousetrap', make, head, tail, p => {
  const fine = !p.lod, far = p.lod === 2, n = p.count(26, 14, 8);
  // Cheese. A wedge from the side, with real dents where the holes are.
  const wedge = [[-.313, .09, .862, 1.032], [-.3, .112, .842, 1.047], [-.25, .132, .797, 1.062], [-.15, .119, .799, 1.04], [-.02, .079, .848, .985], [.09, .06, .874, .952], [.106, .046, .882, .945]];
  const round = (x: number) => Math.sign(x) * Math.abs(x) ** .5, cheese = (a: number, z: number): V => {
    const [, w, low, high] = lerpRow(wedge, z), y = (high + low + (high - low) * round(cos(a))) / 2; let x = w * round(sin(a)), dent = 0;
    for (const [h, l, r] of HOLES) { const d = Math.hypot(y - h, z - l) / r; if (d < 1.12) dent = Math.max(dent, r * .85 * Math.sqrt(Math.max(0, 1 - d * d / 1.25))); }
    x -= Math.sign(x) * Math.min(dent, Math.abs(x) * .55); return [x, y, z];
  };
  const run = steps(p.count(56, 22, 7), -.313, .106), ring = steps(p.count(92, 36, 12), -PI, PI);
  p.skin(body, paint, ring, run, cheese, (a, z) => { const e = p.lod ? .012 : .004, [x, y] = sub(cheese(a + e, z), cheese(a - e, z)), [u, v, w] = sub(cheese(a, Math.min(.106, z + e)), cheese(a, Math.max(-.313, z - e))); return [-y * w, x * w, y * u - x * v]; }, side, 1, true);
  for (const [z, f] of [[-.313, -1], [.106, 1]]) p.skin(body, paint, ring, [1, .001], (a, k) => { const q = cheese(a, z), [, , low, high] = lerpRow(wedge, z); return [q[0] * k, (low + high) / 2 + (q[1] - (low + high) / 2) * k, z]; }, mul(Z, f), side, 1, true);
  p.lathe(body, 'soot', [0, 1.036, -.165], [0, 1, .27], [[0, .03], [.02, .031], [.026, .026], [.027, .001]], n); if (fine) pipe(p, body, rubber, [[0, 1.062, -.158], [0, 1.1, -.2], [.03, 1.12, -.27]], .0032, 12, 6);
  // A saddle like a plank, up on to the tank.
  shell(p, body, 'interior', [[-.13, .001, 1.03, 1.032], [-.126, .046, 1.012, 1.048], [-.07, .062, .968, 1.018], [.02, .07, .925, .976], [.2, .079, .905, .957], [.45, .081, .92, .963], [.64, .073, .94, .981], [.684, .05, .952, .982], [.69, .001, .966, .968]], hide, .42);
  // Number boards, one beside the back wheel on each side and one in front of the bars, with a small lamp below the number.
  for (const s of sides) { p.box(body, paint, [s * .108, .725, .565], [.012, .168, .3], fine ? .005 : 0, white); plate(p, body, [s * .1155, .725, .565], [0, 0, -.262 * s], [0, .142, 0], board); if (!far) for (const z of [.44, .69]) p.tube(body, dark, [s * .07, .8, z], [s * .108, .775, z], .007, 6); }
  const tilt: V[] = [X, [0, .887, .462], [0, -.462, .887]], front: V = [0, 1.09, -.404]; p.box(bars, paint, front, [.226, .236, .01], fine ? .004 : 0, white, tilt);
  plate(p, bars, plus(plus(front, tilt[2], -.0065), tilt[1], .018), [-.2, 0, 0], mul(tilt[1], .158), board); lamp(p, bars, head, .047, 'lamp_head'); clocks(p, [0, 1.252, -.345], .038);
  // One cylinder as big as a bucket, ribs as big as plates.
  p.box(body, 'alloy', [0, .455, .005], [.14, .225, .33], far ? 0 : .06); p.box(body, 'alloy', [0, .565, -.05], [.14, .05, .18], far ? 0 : .02);
  ribs(p, 'alloy', [0, .59, -.05], .1, Array.from({ length: 9 }, (_, i) => { const f = .74 + .26 * Math.min(1, i / 8 * 1.6); return [i * .0134, .114 * f, .11 * f]; }), .0028, .6);
  const [, up, back] = axes(-.1), top = plus([0, .59, -.05], up, .118);
  if (!far) for (const a of steps(10, -1.15, 1.15)) { const out: V = plus(mul(X, sin(a)), up, cos(a)), across: V = plus(mul(X, cos(a)), up, -sin(a)); p.box(body, 'alloy', plus(top, out, .04), [.003, .072, .21 - .04 * Math.abs(a)], 0, undefined, [across, out, back]); }
  p.box(body, 'alloy', plus(top, up, .006), [.18, .022, .17], far ? 0 : .006, undefined, axes(-.1));
  for (const s of sides) {
    const axis = mul(X, s);
    for (const [y, z, r, w] of [[.455, .038, .087, .042], [.45, -.085, .064, .034]]) {
      p.lathe(body, 'alloy', [s * .068, y, z], axis, [[0, r], [w * .7, r * .98], [w, r * .86], [w + .002, .001]], n);
      if (fine) { p.lathe(body, bright, [s * (.07 + w), y, z], axis, [[0, r * .4], [.005, r * .36], [.006, .001]], 18); for (const a of steps(8, 0, 2 * PI).slice(1)) p.tube(body, dark, [s * (.066 + w), y + r * .8 * cos(a), z + r * .8 * sin(a)], [s * (.073 + w), y + r * .8 * cos(a), z + r * .8 * sin(a)], .0046, 6, true); }
    }
  }
  if (!far) {
    p.tube(body, rubber, plus(top, up, .04), plus(top, up, .1), .009, 8, true); pipe(p, body, rubber, [plus(top, up, .095), [.01, .83, -.09], [.02, .86, -.06]], .0036, p.count(8, 4, 0), 5);
    p.box(body, 'alloy', [0, .645, .1], [.054, .096, .06], fine ? .01 : 0); p.tube(body, rubber, [0, .645, .13], [0, .67, .2], .036, 12);
  }
  // As fat as a leg in the middle, and it leaves behind the right knee.
  pipe(p, body, 'steel', [[0, .628, -.13], [0, .61, -.215], [.04, .64, -.268], [.1, .715, -.235], [.132, .772, -.115], [.136, .80, .05], [.144, .81, .2], [.152, .816, .34]], [[0, .0205], [.16, .0225], [.32, .036], [.46, .056], [.62, .058], [.78, .036], [.9, .017], [1, .0165]], p.count(54, 26, 12), p.count(16, 9, 6));
  const can: V = [.151, .813, .322], out: V = [.02, .16, 1];
  p.lathe(body, 'alloy', can, out, [[0, .0165], [.01, .031], [.018, .033], [.245, .033], [.255, .029], [.257, .012]], n); p.tube(body, 'steel', plus(can, out, .25), plus(can, out, .292), .013, p.count(12, 7, 5)); p.lathe(body, 'soot', plus(can, out, .289), out, [[0, .0128], [0, .0001]], p.count(12, 7, 5));
  // One thick tube down, two under the engine, all in the second colour.
  const tube = (points: V[], r: number, bits = 8, name = body) => pipe(p, name, paint, points, r, p.count(bits, Math.ceil(bits / 2), Math.ceil(bits / 4)), p.count(10, 6, 4), white);
  tube([[0, 1.0, -.345], [0, .935, -.1], [0, .865, .1]], .022, 6); tube([[0, .945, -.36], [0, .66, -.268], [0, .46, -.212]], .019, 8);
  for (const s of sides) {
    tube([[s * .012, .475, -.212], [s * .066, .35, -.18], [s * .078, .322, -.08], [s * .082, .335, .14], [s * .088, .45, .195], [s * .084, .80, .235]], .0135, 22);
    tube([[s * .018, .875, .06], [s * .078, .855, .19], [s * .082, .862, .4], [s * .07, .905, .74]], .0115, 12); if (!far) tube([[s * .086, .58, .2], [s * .08, .872, .5]], .011, 4);
    pipe(p, arm, 'alloy', [[s * .074, .452, .19], [s * .076, .432, .34], [s * .088, .385, .55], [s * .09, .338, .745]], [[0, .02], [.3, .026], [.8, .021], [1, .018]], p.count(12, 6, 3), p.count(8, 6, 4));
    if (p.lod < 2) { p.box(arm, 'alloy', [s * .088, .337, .755], [.024, .036, .09], fine ? .004 : 0); p.tube(arm, dark, [s * .088, .337, .745], [s * .112, .337, .745], .02, 14, true); p.box(body, dark, [s * .135, .415, .15], [.08, .012, .05], fine ? .003 : 0); if (fine) for (const z of [.13, .143, .157, .17]) p.box(body, bright, [s * .14, .423, z], [.066, .008, .003]); }
  }
  // The spring: far too big.
  const crown: V = [0, .868, .252], root: V = [0, .478, .368]; p.box(arm, 'alloy', [0, .452, .35], [.16, .05, .07], far ? 0 : .01);
  p.tube(body, bright, crown, plus(crown, sub(root, crown), .5), .03, p.count(16, 9, 5), !far); p.tube(arm, dark, plus(crown, sub(root, crown), .4), root, .014, p.count(10, 6, 4)); coil(p, arm, 'scarlet_steel', plus(crown, sub(root, crown), .05), plus(crown, sub(root, crown), .94), .066, .0125, 6.5);
  if (!far) for (const t of [.03, .95]) p.lathe(t < .5 ? body : arm, dark, plus(crown, sub(root, crown), t), sub(root, crown), [[-.008, .02], [-.008, .076], [.004, .078], [.006, .02]], n);
  drive(p, [.448, .118], [.337, .745], .035, .102, -.092);
  if (fine) { p.box(body, 'soot', [0, .322, .02], [.13, .006, .3], .002); pipe(p, body, 'alloy', [[.12, .47, .115], [.134, .515, .15], [.134, .605, .2], [.13, .655, .225]], .0072, 14, 7); p.box(body, rubber, [.152, .662, .228], [.068, .02, .02], .006); pipe(p, body, 'alloy', [[.118, .4, .18], [.124, .372, .07], [.13, .392, -.04]], .006, 10, 6); pipe(p, body, 'alloy', [[-.12, .425, .09], [-.128, .408, -.01], [-.13, .415, -.055]], .006, 10, 6); }
  // Long yellow plastic. The front one turns with the bars and stays up.
  wing(p, bars, paint, [[0, .772, -1.15], [0, .822, -1.02], [0, .858, -.86], [0, .866, -.70], [0, .842, -.555], [0, .765, -.45]], .068, .024, () => [.012, .47]); if (!far) for (const s of sides) p.tube(bars, dark, [s * .03, .865, -.66], [s * .06, .9, -.52], .008, 6);
  wing(p, body, paint, [[0, .835, .45], [0, .878, .6], [0, .915, .78], [0, .94, .94], [0, .944, 1.1]], .08, .02, () => [.012, .47]);
  for (const s of sides) if (!far) p.lathe('slider', rubber, [s * .098, .735, -.558], [0, .887, .462], [[-.012, .031], [.012, .033], [.02, .027], [.022, .023]], n);
  if (fine) for (const s of sides) pipe(p, bars, rubber, [[s * .25, 1.215, -.24], [s * .15, 1.19, -.37], [s * .07, 1.05, -.39], [s * .04, .93, -.33]], .0038, 16, 6);
  // The trap. Board, spring, bait. The wire lies back until it snaps over on to the bait.
  const flat = axes(-.105), deck = (x: number, y: number, z: number): V => plus(plus(plus([0, .958, .9], X, x), flat[1], y), flat[2], z);
  p.box(body, 'wood', deck(0, .005, .015), [.172, .017, .40], fine ? .003 : 0, undefined, flat);
  if (!far) { for (const s of sides) coil(p, body, bright, deck(s * .072, .03, 0), deck(s * .02, .03, 0), .0145, .0034, 5); p.tube(body, bright, deck(-.08, .03, 0), deck(.08, .03, 0), .004, 6); for (const [x, z] of [[-.066, -.16], [.066, -.16], [-.066, .19], [.066, .19]]) p.tube(body, dark, deck(x, .012, z), deck(x, .018, z), .006, 7, true); }
  p.box(body, paint, deck(0, .036, -.122), [.066, .046, .066], fine ? .006 : 0, () => [.012, .47], flat); if (fine) for (const [x, z] of [[-.012, -.11], [.016, -.135], [.004, -.1]]) p.lathe(body, 'soot', deck(x, .0598, z), flat[1], [[0, .0065], [0, .0001]], 9);
  p.node('bail', deck(0, .03, 0)); pipe(p, 'bail', bright, [deck(-.062, .03, 0), deck(-.074, .034, .03), deck(-.074, .036, .13), deck(-.066, .036, .158), deck(0, .036, .164), deck(.066, .036, .158), deck(.074, .036, .13), deck(.074, .034, .03), deck(.062, .03, 0)], far ? .0052 : .0042, p.count(36, 18, 8), p.count(7, 5, 3));
  p.box(body, 'soot', plus(tail, [0, .004, -.018]), [.1, .05, .04], far ? 0 : .008); p.box(body, 'lamp_tail', tail, [.09, .04, .02], fine ? .008 : 0); p.box(body, 'lamp_brake', plus(tail, Z, .01), [.066, .024, .007]);
});
