/** The largest engine of any motorbike, three pistons of three quarters of a litre each, and all of breakfast: eggs for lamps, sausages for silencers, a tin of beans for a tank, bacon over the wheels, mushrooms for mirrors, a tomato behind, and a plate to lean on. */
import { type V, type UV, X, Y, Z, O, plus, mul, sub, steps } from './press.ts';
import { lamp } from './open.ts';
import { all, axes, beam, block, c, cover, hull, line, pot, shaft, sheet } from './bodywork.ts';
import { arm, bars, blue, body, bright, clocks, coil, crosser, cycle, dark, drive, flow, fork, hide, pipe, plate, board, rubber, sides, white, paint, type Make } from './motorcycle.ts';

const { sin, cos, PI } = Math, head: V = c(0, .66, .971), tail: V = c(0, -1.158, .64);
const make: Make = { ...crosser, helmets: ['tour', 'flip'], rims: [.2159, .2032], wires: false, blocks: [0, 28, .006, .036], cast: [5, .022], discs: { front: .16, rear: .15, two: true }, legs: [.122, .56, .0225, .031, 'soot'], top: 1.03, lead: .02, stand: .2, clothes: 'chef', mate: 'gown', block: [.5, .46], rim: { base: [.05, .05, .053], metallic: .6, roughness: .4 },
  bend: [[.085, 1.01, -.384], [.21, 1.065, -.365], [.3, 1.09, -.26]],
  own: { alloy: { base: [.55, .55, .54], roughness: .42, metallic: .85 }, soot: { base: [.028, .028, .03], roughness: .45, metallic: .3 }, steel: { base: [.72, .72, .71], roughness: .26, metallic: .95 },
    sausage: { base: [.28, .088, .026], roughness: .34, clearcoat: .6 }, char: { base: [.055, .018, .008], roughness: .7 }, bean: { base: [.6, .16, .022], roughness: .34, clearcoat: .5 }, egg: { base: [.86, .85, .8], roughness: .4, clearcoat: .3 }, lamp_head: { base: [1, .5, .025], roughness: .25, clearcoat: .8 },
    fat: { base: [.78, .52, .38], roughness: .4, clearcoat: .3 }, rasher: { base: [.40, .065, .04], roughness: .42, clearcoat: .3 }, tomato: { base: [.55, .026, .012], roughness: .25, clearcoat: .8 }, stalk: { base: [.07, .16, .03], roughness: .7 }, mushroom: { base: [.52, .37, .24], roughness: .62 }, pudding: { base: [.03, .014, .011], roughness: .85 } } };
await cycle('fullenglish', make, head, tail, p => {
  const fine = !p.lod, far = p.lod === 2, n = p.count(32, 16, 9);
  // The tin of beans. Ribs at both ends, a label round the middle, and the ring one pulls right under the rider's nose.
  const slope = 7 * PI / 180, ahead: V = [0, -sin(slope), -cos(slope)], over: V = [0, cos(slope), -sin(slope)], mid = c(0, .16, .915), R = .168, L = .275, on = (x: number, h: number, l: number): V => plus(plus(plus(mid, X, x), over, h), ahead, l);
  const ribbed = (from: number, to: number) => steps(p.count(28, 10, 2), from, to).map(t => [t, R - .001 + (far ? 0 : .0042 * cos(2 * PI * t / .032))]);
  p.lathe(body, bright, mid, ahead, [[-L, R - .012], [-L - .003, R + .005], [-L + .004, R + .008], ...ribbed(-L + .014, -.172)], n); p.lathe(body, bright, mid, ahead, [...ribbed(.172, L - .014), [L - .004, R + .008], [L + .003, R + .005], [L, R - .012]], n);
  for (const s of sides) p.lathe(body, bright, on(0, 0, s * L), mul(ahead, s), [[0, R - .01], [-.01, R - .012], [-.01, R * .8], [-.006, R * .78], [-.006, R * .5], [-.008, R * .48], [-.008, .001]], n);
  for (const s of sides) p.skin(body, paint, steps(p.count(20, 10, 5), 0, PI), [-.174, .174], (a, l) => on(s * (R + .0035) * sin(a), (R + .0035) * cos(a), l), a => plus(mul(X, s * sin(a)), over, cos(a)), (_, a, l) => [.01 + .47 * (s > 0 ? l / .348 + .5 : .5 - l / .348), (s > 0 ? .006 : .258) + .244 * a / PI]);
  if (!far) for (const s of sides) for (let i = 0; i < (fine ? 24 : 12); i++) {
    const q = 2.39996 * i, k = Math.sqrt((i + .6) / (fine ? 24 : 12)), l = .083 * k * cos(q), a = PI / 2 + .36 * k * sin(q), turn = .9 * sin(i * 2.1), out: V = plus(mul(X, s * sin(a)), over, cos(a)), down: V = plus(mul(X, s * cos(a)), over, -sin(a)), way = plus(mul(ahead, cos(turn)), down, sin(turn)), at = plus(on(s * (R + .009) * sin(a), (R + .009) * cos(a), l), O);
    p.lathe(body, 'bean', at, way, [[-.024, .001], [-.02, .0085], [-.008, .0135], [.008, .0135], [.02, .0085], [.024, .001]], fine ? 9 : 6); void out;
  }
  const ring = on(0, .01, -L); if (!far) { pipe(p, body, bright, steps(12, 0, 2 * PI).map(a => plus(plus(ring, X, .036 * sin(a)), plus(mul(over, .05 * cos(a)), ahead, -.01))), .0058, p.count(28, 14, 0), 7); p.box(body, bright, plus(plus(ring, over, .064), ahead, -.004), [.034, .062, .007], .002, undefined, [X, over, mul(ahead, -1)]); p.lathe(body, bright, plus(ring, over, .076), mul(ahead, -1), [[0, .012], [.012, .011], [.014, .001]], 12); }
  p.box(body, 'soot', c(0, .15, .742), [.2, .05, .46], far ? 0 : .02);
  // Saddle, covers, and a slice of black pudding for whoever comes along.
  hull(p, body, 'interior', [-.7, -.095], { wide: line([-.7, .13], [-.5, .2], [-.34, .192], [-.2, .13], [-.1, .095]), top: line([-.7, .866], [-.58, .835], [-.48, .77], [-.34, .742], [-.2, .752], [-.1, .792]), belt: line([-.7, .79], [-.3, .71], [-.1, .75]), low: line([-.7, .74], [-.4, .672], [-.1, .7]), nt: 3.4, nb: 5, cap: [.035, .03] }, { uv: hide });
  for (const s of sides) { block(p, body, paint, [[-.15, .66], [-.5, .69], [-.56, .6], [-.44, .49], [-.2, .5]], .012, { x: s * .135, r: .008, uv: blue }); plate(p, body, c(s * .1485, -.34, .6), [0, 0, -.176 * s], [0, .12, 0], board); }
  p.lathe(body, 'pudding', c(0, -.868, .75), [0, 1, .04], [[-.004, .14], [.01, .156], [.042, .157], [.056, .147], [.06, .13], [.061, .001]], n); if (fine) for (let i = 0; i < 30; i++) { const a = i * 2.4, r = .124 * Math.sqrt((i + .5) / 30); p.lathe(body, 'fat', c(r * cos(a), -.868 + r * sin(a), .811 - .04 * r * sin(a)), Y, [[-.002, .003 + .0035 * Math.abs(sin(i * 3.7))], [.0015, .002], [.002, .0001]], 6); }
  // Three cylinders in a row, along the bike.
  block(p, body, 'alloy', [[.385, .47], [.425, .35], [.385, .2], [.1, .165], [-.27, .178], [-.35, .3], [-.3, .43], [-.02, .485]], .122, { r: .026 });
  for (const s of sides) { cover(p, body, 'alloy', .25, .33, .085, s * .118, s * .15, 7); cover(p, body, 'alloy', -.17, .315, .095, s * .118, s * .148, 8); } p.lathe(body, bright, c(.15, .25, .33), X, [[0, .062], [.008, .06], [.014, .03], [.015, .001]], n);
  const cylinders = [.262, .108, -.046]; for (const y of cylinders) pot(p, 'alloy', c(0, y, .49), Y, X, { a: .09, b: .07, n: 9, pitch: .0128, head: 0, lid: 0 });
  p.box(body, 'alloy', c(0, .108, .634), [.198, .064, .466], far ? 0 : .012); for (const x of [-.048, .048]) p.lathe(body, bright, c(x, .108, .668), Z, [[-.232, .001], [-.23, .022], [-.222, .036], [-.205, .04], [.205, .04], [.222, .036], [.23, .022], [.232, .001]], n);
  if (!far) for (const y of cylinders) { p.tube(body, rubber, c(0, y, .66), c(0, y, .725), .01, 8, true); p.tube(body, rubber, c(-.09, y, .625), c(-.135, y, .622), .025, 12); p.lathe(body, 'alloy', c(-.17, y, .62), mul(X, -1), [[-.045, .023], [-.03, .027], [.022, .025], [.03, .03]], 14); p.box(body, 'alloy', c(-.17, y, .588), [.06, .05, .05], .006); p.lathe(body, bright, c(-.17, y, .62), mul(X, -1), [[.028, .028], [.045, .034], [.06, .048], [.064, .05], [.058, .044], [.04, .028], [.03, .001]], 16); }
  p.box(body, 'soot', c(0, .505, .56), [.31, .36, .042], far ? 0 : .008, undefined, axes(.1)); if (fine) for (const z of steps(17, -.165, .165)) p.box(body, dark, c(0, .528 - .1 * z, .56 + z), [.29, .003, .006], 0);
  // Three sausages. They jump in the pan with the horn.
  const links: [number[], number[], number, number][] = [[[.225, -.125, .235], [.262, -.95, .262], .062, .018], [[.232, -.11, .372], [.27, -.9, .432], .06, .016], [[.215, -.09, .502], [.262, -.835, .598], .057, .014]];
  links.forEach(([a, b, r, bow], k) => {
    const name = 'sausage_' + (k + 1), A = c(a[0], a[1], a[2]), B = c(b[0], b[1], b[2]), at = (t: number): V => plus(plus(A, sub(B, A), t), [.25 * bow * sin(PI * t), -bow * sin(PI * t), 0]); p.node(name, A);
    const girth = [[0, .34], [.035, .22], [.06, .24], [.1, .7], [.17, .97], [.5, 1.03], [.83, .97], [.9, .7], [.94, .24], [.965, .22], [1, .34]].map(([t, q]) => [t, q * r]); pipe(p, name, 'sausage', steps(8, 0, 1).map(at), girth, p.count(40, 20, 9), p.count(20, 11, 7));
    const way = sub(B, A), d = mul(way, 1 / Math.hypot(...way)), up: V = [0, d[2], -d[1]], round = (q: number): V => plus(mul(X, cos(q)), up, -sin(q) * -1);
    if (!far) for (const f of [.27, .41, .55, .69]) pipe(p, name, 'pudding', steps(6, 0, 1).map(t => { const s = f + .07 * (t - .5); return plus(at(s), round(-.55 + 1.9 * t), r * 1.004); }), [[0, .0014], [.25, .0052], [.75, .0052], [1, .0014]], p.count(14, 7, 0), 5);
    p.lathe(name, bright, B, d, [[-.012, .016], [-.004, .024], [.05, .024], [.052, .021], [.012, .021]], p.count(16, 9, 6)); p.lathe(name, 'soot', plus(B, d, .02), d, [[0, .021], [0, .0001]], p.count(16, 9, 6));
    const y = cylinders[k], z = .625; pipe(p, body, bright, all([.098, y, z], [.158, y + .01, z - .012], [.205 - .004 * k, y + .015 - .01 * k, z - .1], [.214, y - .035 - .02 * k, a[2] + .06 * (1 - .5 * k)], [.222, .5 * (y + a[1]) - .05, a[2] + .006], [a[0], a[1] - .01, a[2]]), .0228, p.count(34, 17, 8), p.count(14, 8, 5));
  });
  // Frame. On the left an arm with the shaft inside, a thin one on the right.
  pipe(p, body, 'soot', all([0, .43, .93], [0, .24, .76], [0, -.12, .72]), .026, p.count(8, 4, 2), p.count(10, 6, 4));
  for (const s of sides) {
    pipe(p, body, 'soot', all([s * .03, .465, .85], [s * .12, .435, .62], [s * .15, .39, .3], [s * .15, .3, .17], [s * .15, -.3, .175], [s * .14, -.39, .32], [s * .11, -.36, .64]), .019, p.count(28, 14, 7), p.count(10, 6, 4)); pipe(p, body, 'soot', all([s * .03, -.08, .725], [s * .11, -.36, .655], [s * .12, -.62, .69], [s * .1, -1, .745]), .015, p.count(16, 8, 4), p.count(8, 6, 4));
    p.tube(body, dark, c(s * .148, -.47, .66), c(s * .152, -.56, .55), .034, p.count(14, 8, 5), true); coil(p, arm, bright, c(s * .15, -.5, .62), c(s * .159, -.69, .39), .037, .007, 7);
    p.tube(body, bright, c(s * .15, .225, .185), c(s * .245, .235, .23), .012, 8); p.tube(body, rubber, c(s * .235, .232, .236), c(s * .33, .232, .238), .02, p.count(14, 8, 5), true); if (!far) pipe(p, body, bright, all([s * .25, .24, .235], [s * .262, .32, .27], [s * .262, .36, .3]), .007, 8, 6); p.tube(body, rubber, c(s * .2, -.555, .47), c(s * .285, -.555, .47), .016, p.count(12, 7, 5), true); if (!far) p.tube(body, 'soot', c(s * .14, -.42, .4), c(s * .21, -.555, .47), .01, 7);
  }
  shaft(p, arm, 'alloy', c(-.15, -.33, .345), c(0, -.8475, .323), -.156, .044); beam(p, arm, 'alloy', all([.15, -.33, .345], [.156, -.6, .335], [.156, -.88, .323]), .026, .014); if (!far) p.tube(arm, dark, c(.14, -.8475, .323), c(.182, -.8475, .323), .024, 14, true);
  // The plate one leans on, between a knife and a fork.
  const lean = 9 * PI / 180, up: V = [0, cos(lean), sin(lean)], out: V = [0, sin(lean), -cos(lean)], P = c(0, -1.075, 1.07), K = (u: number, v: number, w = 0): V => plus(plus(plus(P, X, u), up, v), out, w);
  p.lathe(body, 'egg', P, out, [[-.012, .001], [-.012, .066], [-.006, .07], [0, .12], [.021, .166], [.025, .166], [.026, .16], [.01, .118], [.004, .108], [.004, .001]], p.count(44, 22, 10)); if (!far) p.lathe(body, paint, P, out, [[.0236, .147], [.0256, .153]], p.count(44, 22, 0), blue);
  beam(p, body, bright, [K(-.205, -.3), K(-.205, -.12), K(-.205, .06)], .0045, line([0, .013], [.4, .017], [.7, .012], [1, .015]), { n: 8, flat: X }); beam(p, body, bright, [K(-.205, .05), K(-.205, .125)], .0045, line([0, .015], [.4, .031], [1, .03]), { n: 4, flat: X }); for (const x of far ? [0] : [-.0255, -.0085, .0085, .0255]) p.tube(body, bright, K(-.205 + x, .12), K(-.205 + x * .95, .222), far ? .02 : .0048, p.count(7, 5, 4), true);
  beam(p, body, bright, [K(.205, -.3), K(.205, -.12), K(.205, -.02)], .0045, line([0, .013], [.6, .017], [1, .013]), { n: 6, flat: X }); beam(p, body, bright, [K(.208, -.03), K(.213, .08), K(.206, .222)], .0035, line([0, .012], [.15, .022], [.7, .021], [1, .004]), { n: 10, flat: X });
  for (const s of sides) pipe(p, body, 'soot', [c(s * .095, -.6, .748), c(s * .1, -.9, .742), c(s * .15, -1.05, .75), c(s * .205, -1.06, .768), K(s * .205, -.24)], .011, p.count(16, 8, 4), p.count(8, 5, 4)); p.tube(body, 'soot', K(-.205, -.115, -.012), K(.205, -.115, -.012), .008, 7);
  // Streaky bacon over both wheels, with a wave in it.
  const cuts = [-1, -.78, -.52, -.3, -.02, .16, .46, .66, 1];
  const bacon = (name: string, axle: V, r: number, a0: number, a1: number, half: number, waves: number) => {
    const N = p.count(64, 28, 9), wide = (t: number) => { const e = Math.min(1, Math.min(t, 1 - t) / .05); return half * (.55 + .45 * Math.sqrt(e * (2 - e))); }, edge = (j: number, t: number) => cuts[j] * wide(t) + (j % 8 ? .006 * sin(2 * PI * 3.3 * t + 2.2 * j) : .007 * sin(2 * PI * waves * t) * Math.sign(cuts[j]));
    const at = (x: number, t: number, h: number): V => { const a = (a0 + (a1 - a0) * t) * PI / 180, q = r + .0085 * sin(2 * PI * waves * t) + h - .018 * (x / half) ** 2; return [x, axle[1] + q * sin(a), axle[2] - q * cos(a)]; }, normal = (x: number, t: number, f: number): V => { const a = (a0 + (a1 - a0) * t) * PI / 180, k = -.0085 * 2 * PI * waves * cos(2 * PI * waves * t) / (r * (a1 - a0) * PI / 180); return [f * x * .3, f * (sin(a) + k * cos(a)), f * (-cos(a) + k * sin(a))]; };
    for (let j = 0; j < 8; j++) for (const f of [1, -1]) p.skin(name, j % 2 ? 'rasher' : 'fat', [0, 1], steps(N), (u, t) => at(edge(j, t) + (edge(j + 1, t) - edge(j, t)) * u, t, f * .003), (u, t) => normal(edge(j, t) + (edge(j + 1, t) - edge(j, t)) * u, t, f));
  };
  bacon(fork, c(0, .8475, .336), .372, 44, 168, .092, 7); bacon(body, c(0, -.8475, .323), .378, 60, 172, .138, 8); for (const s of sides) if (!far) p.tube(fork, 'soot', c(s * .112, .74, .54), c(s * .08, .71, .672), .007, 6);
  // Two fried eggs. The yolks shine.
  for (const [s, ph] of [[1, .4], [-1, 2.3]]) {
    const o = c(s * .118, .628, .971), rim = (a: number) => .108 + .011 * sin(3 * a + ph) + .008 * sin(5 * a + 2 * ph) + .004 * sin(8 * a), rows = [[.02, -.012], [.9, -.012], [.985, -.006], [1, 0], [.985, .007], [.93, .011], [.8, .01], [.66, .016], [.58, .02], [.02, .02]], ring = steps(p.count(48, 24, 12), 0, 2 * PI), idx = rows.map((_, i) => i);
    p.skin(bars, 'egg', ring, idx, (a, i) => plus(o, [rows[i][0] * rim(a) * cos(a), rows[i][0] * rim(a) * sin(a), -rows[i][1]]), (a, i) => { const [f, h] = rows[i], [f0, h0] = rows[Math.max(0, i - 1)], [f1, h1] = rows[Math.min(idx.length - 1, i + 1)], dr = (f1 - f0) * .11, dh = h1 - h0; void f; void h; return [dh * cos(a), dh * sin(a), dr]; }, undefined, 1, true);
    p.lathe(bars, 'lamp_head', o, mul(Z, -1), [[.012, .064], ...steps(8, PI / 2, .001).map(t => [.016 + .034 * cos(t), .063 * sin(t)])], p.count(28, 15, 8)); p.lathe(bars, 'soot', o, mul(Z, -1), [[-.105, .001], [-.095, .045], [-.055, .076], [-.012, .082]], p.count(22, 12, 7)); p.tube(bars, 'soot', plus(o, Z, .05), c(s * .122, .5, .9), .012, 8);
  }
  for (const [a, u] of [[.495, .86], [.405, 1.0]]) p.box(bars, 'soot', c(0, a, u), [.3, .035, .09], far ? 0 : .012, undefined, axes(-.56)); clocks(p, c(0, .425, 1.105), .044);
  for (const s of sides) {
    p.tube(bars, dark, [s * .046, .98, -.39], [s * .046, 1.03, -.384], .017, 9, true);
    pipe(p, bars, 'egg', [[s * .345, 1.095, -.2], [s * .375, 1.17, -.215], [s * .4, 1.225, -.226]], [[0, .0105], [1, .016]], p.count(8, 4, 2), p.count(9, 6, 4)); const m: V = [s * .4, 1.23, -.234]; p.lathe(bars, 'mushroom', m, [s * .05, .1, -1], [[-.004, .06], [0, .072], [.014, .069], [.03, .054], [.041, .032], [.046, .001]], p.count(24, 13, 7)); p.lathe(bars, 'mirror', plus(m, Z, .0045), Z, [[0, .059], [0, .0001]], p.count(24, 13, 7));
    if (!far) { lamp(p, body, c(s * .172, -1.04, .705), .022, 'lamp_indicator', 1); p.tube(body, 'soot', c(s * .095, -1, .74), c(s * .168, -1.025, .708), .006, 6); } if (fine) pipe(p, bars, rubber, [[s * .3, 1.08, -.2], [s * .15, 1.06, -.42], [s * .12, .85, -.42]], .004, 14, 6);
  }
  // A tomato behind.
  const T: V = [0, .15, 1]; p.lathe(body, 'caliper', tail, T, [[-.07, .001], [-.064, .035], [-.044, .058], [-.018, .064], [-.008, .062], [-.005, .056]], n); p.lathe(body, 'lamp_tail', tail, T, [[-.006, .056], [.002, .05], [.004, .001]], n); p.lathe(body, 'lamp_brake', plus(tail, Z, .003), T, [[0, .026], [.004, .001]], p.count(14, 8, 5));
  if (!far) for (const a of steps(5, 0, 2 * PI).slice(1)) pipe(p, body, 'stalk', [c(0, -1.09, .644), c(.018 * cos(a), -1.092, .644 + .018 * sin(a)), c(.042 * cos(a), -1.1, .642 + .042 * sin(a))], [[0, .005], [1, .001]], 5, 5);
  p.tube(body, 'soot', c(0, -1.1, .65), c(0, -.99, .735), .012, 8); pipe(p, body, 'soot', all([0, -1.12, .6], [0, -1.175, .54], [0, -1.195, .5]), .011, 5, 7); plate(p, body, c(0, -1.215, .49), [.172, 0, 0], [0, .118, .026], board);
});
