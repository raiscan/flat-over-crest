/** A hundred and fifty of two-stroke for motocross, early eighties. Long yellow plastic, a tank like a wedge, one spring in the middle, a small round engine and a long thin pipe with a belly. */
import { type V, type UV, X, Z, plus, mul, sub, steps } from './press.ts';
import { lamp } from './open.ts';
import { block, flank, hull, line } from './bodywork.ts';
import { arm, axes, bars, blue, board, body, bright, casing, clocks, coil, crosser, cycle, dark, drive, flow, headlight, paint, pipe, plate, ribs, rubber, saddle, screw, shell, sides, white, type Make } from './motorcycle.ts';
import type { Press } from './press.ts';

const { sin, cos, PI } = Math, head: V = [0, .972, -.47], tail: V = [0, .912, 1.128];
const make: Make = { ...crosser, helmets: ['scramble', 'trail'], rims: [21 * .0127, 18 * .0127], blocks: [.0135, 42, .0135, .027], legs: [.092, .73, .0195, .0265, bright], drums: [.062, .068], stand: .34, clothes: 'cross', block: [.56, .82], rim: { base: [.7, .7, .69], metallic: .9, roughness: .34 },
  shade: [[.16, .922, .116], [-.26, .913, .084], [.054, .62, .092], [.01, .45, .104]],
  own: { wood: { base: [.50, .33, .15], roughness: .72 }, alloy: { base: [.5, .5, .49], roughness: .42, metallic: .85 }, steel: { base: [.46, .44, .41], roughness: .3, metallic: .95 }, scarlet_steel: { base: [.62, .028, .016], roughness: .3, metallic: .1, clearcoat: .7 }, soot: { base: [.028, .028, .03], roughness: .5, metallic: .3 } } };
/** Plastic, bent along a line: half width, how much the middle stands up, a skin on both sides. */
function wing(p: Press, name: string, m: string, line: V[], half: number, high: number, uv?: UV) {
  const n = p.count(28, 14, 6), way = flow(line, n), across = steps(p.count(8, 4, 2), -1, 1), idx = way.map((_, i) => i);
  const up = (i: number): V => { const d = sub(way[Math.min(n, i + 1)], way[Math.max(0, i - 1)]), l = Math.hypot(d[1], d[2]); return [0, Math.abs(d[2]) / l, -d[1] * Math.sign(d[2]) / l]; };
  const at = (u: number, i: number, t = 0): V => { const e = Math.min(1, .38 + 6 * Math.min(i, n - i) / n), h = high * (1 - Math.abs(u) ** 2.4) + t; return plus(plus(way[i], X, half * e * u), up(i), h); };
  for (const [t, f] of [[0, 1], [-.004, -1]]) p.skin(name, m, across, idx, (u, i) => at(u, i, t), (u, i) => mul(plus(up(i), X, .55 * u * Math.abs(u)), f), uv);
}
await cycle('mousetrap', make, head, tail, p => {
  const fine = !p.lod, far = p.lod === 2, n = p.count(26, 14, 8);
  // A wedge from the side, wide in front. Its cap breathes through a hose.
  hull(p, body, paint, [-.108, .315], { wide: line([-.108, .048], [-.06, .066], [.02, .082], [.15, .118], [.25, .13], [.315, .092]), top: line([-.108, .946], [-.02, .964], [.07, 1.002], [.18, 1.046], [.26, 1.062], [.315, 1.036]), belt: line([-.108, .92], [.05, .925], [.2, .94], [.315, .96]), low: line([-.108, .882], [0, .852], [.14, .8], [.25, .797], [.315, .858]), nt: 3.2, nb: 3, cap: [.02, .035] }, { sided: flank(-.112, .32, 1.075, .8), n: [30, 40] });
  p.lathe(body, 'soot', [0, 1.036, -.165], [0, 1, .27], [[0, .03], [.02, .031], [.026, .026], [.027, .001]], n); if (fine) pipe(p, body, rubber, [[0, 1.062, -.158], [0, 1.1, -.2], [.03, 1.12, -.27]], .0032, 12, 6);
  // A saddle like a plank, up on to the tank.
  shell(p, body, 'saddle', [[-.13, .001, 1.03, 1.032], [-.126, .046, 1.012, 1.048], [-.07, .062, .968, 1.018], [.02, .07, .925, .976], [.2, .079, .905, .957], [.45, .081, .92, .963], [.64, .073, .94, .981], [.684, .05, .952, .982], [.69, .001, .966, .968]], saddle(-.13, .69), .42);
  // Number boards, one beside the back wheel on each side and one in front of the bars, with a small lamp below the number.
  for (const s of sides) {
    block(p, body, paint, [[-.396, .795], [-.439, .83], [-.723, .811], [-.702, .644], [-.446, .63]], .008, { x: s * .106, r: .005, uv: white });
    plate(p, body, [s * .1155, .725, .565], [0, 0, -.262 * s], [0, .142, 0], board);
    screw(p, body, [s * .114, .737, .42], mul(X, s), .004);
    screw(p, body, [s * .114, .73, .702], mul(X, s), .004);
    if (!far) for (const z of [.44, .69]) p.tube(body, dark, [s * .07, .8, z], [s * .108, .775, z], .007, 6);
  }
  const tilt: V[] = [X, [0, .887, .462], [0, -.462, .887]], front: V = [0, 1.09, -.384]; p.box(bars, paint, front, [.226, .236, .01], fine ? .004 : 0, white, tilt);
  plate(p, bars, plus(plus(front, tilt[2], -.0065), tilt[1], .018), [-.2, 0, 0], mul(tilt[1], .158), board); headlight(p, bars, head, .047); clocks(p, [0, 1.252, -.325], .038);
  // One cylinder, not much larger than a jam jar, on a narrow case.
  p.box(body, 'alloy', [0, .45, .005], [.116, .195, .29], far ? 0 : .055); p.box(body, 'alloy', [0, .55, -.045], [.104, .04, .13], far ? 0 : .016);
  ribs(p, 'alloy', [0, .57, -.045], .1, Array.from({ length: 9 }, (_, i) => { const f = .78 + .22 * Math.min(1, i / 8 * 1.6); return [i * .0116, .079 * f, .077 * f]; }), .0025, .6);
  const [, up, back] = axes(-.1), top = plus([0, .57, -.045], up, .101);
  if (!far) for (const a of steps(8, -1.1, 1.1)) { const out: V = plus(mul(X, sin(a)), up, cos(a)), across: V = plus(mul(X, cos(a)), up, -sin(a)); p.box(body, 'alloy', plus(top, out, .028), [.0027, .05, .146 - .03 * Math.abs(a)], 0, undefined, [across, out, back]); }
  p.box(body, 'alloy', plus(top, up, .006), [.126, .02, .12], far ? 0 : .006, undefined, axes(-.1));
  for (const s of sides) {
    for (const [y, z, r, w] of [[.45, .038, .073, .038], [.447, -.07, .054, .031]]) {
      casing(p, [s * .056, y, z], r, w, 8, z > 0 ? 'fins' : 'plug', dark);
    }
  }
  if (!far) {
    p.tube(body, rubber, plus(top, up, .03), plus(top, up, .086), .0085, 8, true); pipe(p, body, rubber, [plus(top, up, .082), [.01, .80, -.09], [.02, .86, -.06]], .0036, p.count(8, 4, 0), 5);
    p.box(body, 'alloy', [0, .618, .075], [.045, .08, .055], fine ? .01 : 0); p.tube(body, rubber, [0, .618, .10], [0, .655, .2], .029, 12);
  }
  // Thin, a belly under the tank, thin again. It leaves behind the right knee.
  const chamber: V[] = [[0, .60, -.10], [0, .575, -.19], [.03, .60, -.252], [.088, .68, -.24], [.124, .752, -.13], [.13, .79, .04], [.14, .808, .2], [.152, .816, .34]];
  pipe(p, body, 'steel', chamber, [[0, .0165], [.16, .0175], [.32, .027], [.46, .0405], [.62, .0425], [.78, .027], [.9, .0135], [1, .013]], p.count(54, 26, 12), p.count(16, 9, 6));
  if (fine) {
    // The seams between the rolled cones of the expansion chamber.
    const curve = flow(chamber, 54);
    for (const [k, r] of [[11, .0203], [17, .0274], [25, .0416], [33, .0437], [42, .0283]]) {
      p.lathe(body, dark, curve[k], sub(curve[k + 1], curve[k - 1]), [[-.002, r - .001], [0, r + .001], [.002, r - .001]], 16);
    }
  }
  const can: V = [.151, .813, .322], out: V = [.02, .16, 1];
  p.lathe(body, 'alloy', can, out, [[0, .013], [.01, .025], [.018, .027], [.205, .027], [.214, .024], [.216, .010]], n); p.tube(body, 'steel', plus(can, out, .21), plus(can, out, .248), .0105, p.count(12, 7, 5)); p.lathe(body, 'soot', plus(can, out, .245), out, [[0, .0103], [0, .0001]], p.count(12, 7, 5));
  if (fine) for (const k of [.034, .178]) {
    const boss = plus(can, out, k);
    p.lathe(body, dark, boss, out, [[-.006, .026], [-.004, .03], [.004, .03], [.006, .026]], 14);
    screw(p, body, plus(boss, X, .03), X, .0042);
  }
  // One thick tube down, two under the engine, all in the second colour.
  const tube = (points: V[], r: number, bits = 8, name = body) => pipe(p, name, paint, points, r, p.count(bits, Math.ceil(bits / 2), Math.ceil(bits / 4)), p.count(10, 6, 4), white);
  tube([[0, 1.0, -.345], [0, .935, -.1], [0, .865, .1]], .0195, 6); tube([[0, .945, -.36], [0, .66, -.268], [0, .46, -.212]], .0165, 8);
  for (const s of sides) {
    tube([[s * .012, .475, -.212], [s * .066, .35, -.18], [s * .078, .322, -.08], [s * .082, .335, .14], [s * .088, .45, .195], [s * .084, .80, .235]], .0118, 22);
    tube([[s * .018, .875, .06], [s * .078, .855, .19], [s * .082, .862, .4], [s * .07, .905, .74]], .01, 12); if (!far) tube([[s * .086, .58, .2], [s * .08, .872, .5]], .011, 4);
    pipe(p, arm, 'alloy', [[s * .074, .452, .19], [s * .076, .432, .34], [s * .086, .385, .54], [s * .088, .336, .725]], [[0, .017], [.3, .022], [.8, .018], [1, .0155]], p.count(12, 6, 3), p.count(8, 6, 4));
    if (p.lod < 2) { p.box(arm, 'alloy', [s * .086, .334, .735], [.021, .032, .085], fine ? .004 : 0); p.tube(arm, dark, [s * .086, .334, .725], [s * .108, .334, .725], .018, 14, true); p.box(body, dark, [s * .135, .415, .15], [.08, .012, .05], fine ? .003 : 0); if (fine) for (const z of [.13, .143, .157, .17]) p.box(body, bright, [s * .14, .423, z], [.066, .008, .003]); }
  }
  // One spring in the middle.
  const crown: V = [0, .868, .252], root: V = [0, .478, .368]; p.box(arm, 'alloy', [0, .452, .35], [.16, .05, .07], far ? 0 : .01);
  p.tube(body, bright, crown, plus(crown, sub(root, crown), .5), .03, p.count(16, 9, 5), !far); p.tube(arm, dark, plus(crown, sub(root, crown), .4), root, .014, p.count(10, 6, 4)); coil(p, arm, 'scarlet_steel', plus(crown, sub(root, crown), .05), plus(crown, sub(root, crown), .9), .037, .0074, 9);
  if (!far) for (const t of [.03, .95]) p.lathe(t < .5 ? body : arm, dark, plus(crown, sub(root, crown), t), sub(root, crown), [[-.008, .02], [-.008, .043], [.004, .045], [.006, .02]], n);
  drive(p, [.448, .108], [.334, .725], .029, .108, -.084);
  if (fine) { p.box(body, 'soot', [0, .322, .02], [.13, .006, .3], .002); pipe(p, body, 'alloy', [[.12, .47, .115], [.134, .515, .15], [.134, .605, .2], [.13, .655, .225]], .0072, 14, 7); p.box(body, rubber, [.152, .662, .228], [.068, .02, .02], .006); pipe(p, body, 'alloy', [[.118, .4, .18], [.124, .372, .07], [.13, .392, -.04]], .006, 10, 6); pipe(p, body, 'alloy', [[-.12, .425, .09], [-.128, .408, -.01], [-.13, .415, -.055]], .006, 10, 6); }
  // Long yellow plastic. The front one turns with the bars and stays up.
  wing(p, bars, paint, [[0, .772, -1.13], [0, .822, -1.0], [0, .858, -.84], [0, .866, -.68], [0, .842, -.535], [0, .765, -.43]], .068, .024, blue); if (!far) for (const s of sides) p.tube(bars, dark, [s * .03, .865, -.64], [s * .06, .9, -.5], .008, 6);
  wing(p, body, paint, [[0, .835, .45], [0, .878, .6], [0, .915, .78], [0, .94, .94], [0, .944, 1.1]], .08, .02, blue);
  for (const s of sides) if (!far) p.lathe('slider', rubber, [s * .092, .735, -.542], [0, .887, .462], [[-.012, .027], [.012, .029], [.02, .024], [.022, .02]], n);
  if (fine) for (const s of sides) pipe(p, bars, rubber, [[s * .25, 1.215, -.22], [s * .15, 1.19, -.35], [s * .07, 1.05, -.375], [s * .04, .93, -.33]], .0038, 16, 6);
  p.box(body, 'soot', plus(tail, [0, .004, -.018]), [.1, .05, .04], far ? 0 : .008); p.box(body, 'lamp_tail', tail, [.09, .04, .02], fine ? .008 : 0); p.box(body, 'lamp_brake', plus(tail, Z, .01), [.066, .024, .007]);
});
