/** A dirt-track racer: a big V-twin in a frame of thin nickel-plated tube, two pipes high on the right, a tank for ten laps and a board to sit on. There is no brake in front, and so there is no lever for one. */
import { type V, X, Y, Z, plus, mul, steps } from './press.ts';
import { all, axes, beam, block, c, cover, flank, hull, line, pad, peg } from './bodywork.ts';
import { arm, bars, board, body, bright, casing, coil, crosser, cycle, dark, dialFrame, drive, filler, flow, fork, headlight, label, paint, pipe, plate, pointer, ribs, rubber, screw, sides, white, type Make } from './motorcycle.ts';
import type { Press } from './press.ts';

const { sin, cos, abs, sign, max, min, tan, PI } = Math, head: V = c(0, .562, .748), tail: V = c(0, -.812, .922), RAKE = .445;
const make: Make = { ...crosser, helmets: ['scramble', 'club'], rims: [.2413, .2413], blocks: [.009, 50, .017, .029], legs: [.098, .56, .0285, .0215, bright], lead: .0244, top: .945, discs: { front: 0, rear: .138, solid: true }, stand: .27, clothes: 'cross', mate: 'wax', iron: 'steel', block: [.5, .62], rim: { base: [.46, .46, .455], metallic: .95, roughness: .3 },
  bend: false, grips: false,
  shade: [[.117, .844, .134], [-.354, .752, .099], [.02, .378, .133], [.047, .596, .128]],
  own: { alloy: { base: [.36, .36, .355], roughness: .4, metallic: .9 }, steel: { base: [.27, .255, .23], roughness: .2, metallic: 1 }, grain: { base: [.036, .026, .022], roughness: .7 }, soot: { base: [.024, .024, .026], roughness: .5, metallic: .2 }, honey_steel: { base: [.72, .38, .035], roughness: .3, metallic: .2, clearcoat: .7 } } };
/** On the tail a gold line sweeps up to the back, with cream below it. */
const sweep = ([, y, z]: V): [number, number] => [.53 + (min(.16, max(-.12, y - .862 + .42 * (.7 - z))) + .12) * 1.6, .452];
/** a number board with round corners, both sides and its edge: its middle, where its width, its height and its face point */
function card(p: Press, name: string, at: V, across: V, up: V, out: V, wide: number, high: number) {
  const ring = steps(p.count(28, 16, 8), 0, 2 * PI), r = (x: number) => sign(x) * abs(x) ** .5, on = (a: number, k: number, d: number): V => plus(plus(plus(at, across, wide * r(cos(a)) * k), up, high * r(sin(a)) * k), out, d);
  for (const f of [1, -1]) p.skin(name, paint, ring, [1, .001], (a, k) => on(a, k, f * .0028), mul(out, f), white, 1, true); p.skin(name, paint, ring, [-.0028, .0028], (a, d) => on(a, 1, d), a => plus(mul(across, cos(a)), up, sin(a)), white, 1, true);
}
await cycle('carousel', make, head, tail, p => {
  const fine = !p.lod, far = p.lod === 2, n = p.count(28, 14, 8), r = (x: number) => far ? 0 : x, both = (w: number[][], s: number) => all(...w.map(([x, y, z]) => [s * x!, y!, z!]));
  // The tank, and one shell for the seat and the tail.
  hull(p, body, paint, [-.125, .345], { wide: line([-.125, .066], [-.02, .1], [.1, .128], [.21, .131], [.3, .104], [.345, .076]), top: line([-.125, .82], [-.02, .866], [.1, .914], [.22, .938], [.345, .925]), belt: line([-.125, .8], [.1, .838], [.345, .88]), low: line([-.125, .78], [.05, .772], [.22, .79], [.345, .85]), nt: 2.5, nb: 3.2, cap: [.05, .07] }, { sided: flank(-.13, .35, .955, .98), n: [30, 40] });
  filler(p, c(0, .185, .932), .16, .03); if (fine) pipe(p, body, rubber, all([0, .185, .946], [0, .235, .98], [.02, .325, .975]), .0032, 12, 6);
  const shell = { wide: line([-.8, .088], [-.7, .124], [-.56, .14], [-.42, .138], [-.25, .106], [-.085, .072]), top: line([-.8, .948], [-.72, .95], [-.625, .925], [-.555, .866], [-.48, .806], [-.33, .786], [-.19, .792], [-.08, .826]), belt: line([-.8, .925], [-.62, .85], [-.45, .772], [-.085, .785]), low: line([-.8, .908], [-.66, .85], [-.56, .802], [-.45, .762], [-.32, .748], [-.085, .765]), nt: 3.6, nb: 2.4, cap: [.035, .02] as [number, number] };
  hull(p, body, paint, [-.805, -.085], shell, { uv: sweep, n: [38, 40] }); pad(p, body, 'saddle', shell, -.57, -.1, line([-.57, .1], [-.46, .126], [-.25, .098], [-.1, .066]), .017, (_, u, y) => [.5 + .31 * u, (-y - .1) / .47]);
  // Boards for the number: one in front and one on each side of the tail. The lamps are small, but it goes out at night as well.
  const lean = axes(RAKE), front: V = c(0, .485, .945); card(p, bars, front, X, lean[1]!, mul(lean[2]!, -1), .112, .132); plate(p, bars, plus(plus(front, lean[2]!, -.0045), lean[1]!, -.004), [-.19, 0, 0], mul(lean[1]!, .152), board);
  for (const s of sides) { const up = axes(-.216)[1]!, back = axes(-.216)[2]!, at = c(s * .1455, -.64, .86); card(p, body, at, back, up, [s, 0, 0], .128, .082); plate(p, body, plus(at, X, s * .0045), mul(back, -.176 * s), mul(up, .138), board); }
  headlight(p, bars, head, .034); p.lathe(bars, dark, plus(head, Z, .012), [0, 0, -1], [[-.045, .012], [-.03, .03], [0, .037], [.012, .037], [.0125, .033]], n); if (!far) for (const s of sides) p.tube(bars, dark, c(s * .03, .55, .752), c(s * .045, .475, .79), .006, 6);
  p.box(body, 'lamp_tail', tail, [.058, .022, .014], r(.005)); p.box(body, 'lamp_brake', plus(tail, Z, .004), [.034, .011, .01], r(.003));
  // Two cylinders in a V. The ribs are as large and as square as the frame allows.
  block(p, body, 'alloy', [[.075, .5], [.18, .405], [.15, .27], [-.14, .252], [-.186, .33], [-.17, .455], [-.06, .495]], .066, { r: .018 });
  for (const s of sides) {
    cover(p, body, 'alloy', .042, .376, .128, s * .05, s * .074);
    casing(p, c(s * .06, .04, .368), .084, .054, 7, 'fins');
    casing(p, c(s * .06, -.105, .36), .059, .04, 5, 'plug');
  }
  for (const s of [1, -1]) {
    const t = PI / 8, up: V = [0, cos(t), -s * sin(t)], third: V = [0, s * sin(t), cos(t)], frame: V[] = [X, up, third], at = (h: number, x = 0, ahead = 0): V => plus(plus(plus(c(0, .042, .376), up, h), X, x), third, -ahead);
    ribs(p, 'alloy', at(.134), 0, Array.from({ length: 9 }, (_, i) => [.014 * i, .106 * (.84 + .16 * min(1, i / 4)), .087 * (.62 + .38 * min(1, i / 5))]), .0028, .8, frame); p.box(body, dark, at(.2), [.15, .13, .125], r(.02), undefined, frame);
    ribs(p, 'alloy', at(.264), 0, Array.from({ length: 4 }, (_, i) => [.0145 * i, .112 - .003 * i, .093 - .002 * i]), .0032, .84, frame);
    if (fine) for (const k of sides) {
      // Highlight the two rocker spindles on each head.
      p.lathe(body, bright, at(.336, .074, k * .033), X, [[0, .019], [.009, .019], [.012, .014], [.012, .0001]], 12);
      screw(p, body, at(.336, .086, k * .033), X, .0065);
    }
    p.box(body, 'alloy', at(.336), [.16, .048, .124], r(.014), undefined, frame); if (!far) { p.box(body, 'alloy', at(.314), [.172, .008, .136], .002, undefined, frame); for (const x of [-.064, .064]) for (const y of [-.046, 0, .046]) p.tube(body, dark, at(.354, x, y), at(.365, x, y), .0055, 6, true); }
    for (const q of sides) for (const k of [.02, .046]) if (!far) p.tube(body, bright, c(q * .09, .04 + s * k, .44), at(.258, q * .094, -s * .022 + s * k * .5), .0068, 9);
    if (!far) { const from = at(.29, 0, s * .076); p.tube(body, rubber, from, plus(plus(from, up, .02), third, -s * .04), .0085, 8, true); pipe(p, body, rubber, [plus(plus(from, up, .02), third, -s * .04), plus(plus(from, up, .055), third, -s * .06), c(0, .042, .745)], .0034, 12, 5); }
    // Two filters on the left.
    const mix = at(.292, -.092, -s * .03); if (!far) { p.tube(body, 'alloy', mix, plus(mix, X, -.07), .021, 12); p.box(body, 'alloy', plus(plus(mix, X, -.045), Y, -.03), [.04, .05, .04], .006); }
    const way: V = [-1, .12, -s * .1], o = plus(mix, [-.084, .008, 0]); p.lathe(body, 'soot', o, way, [[-.02, .022], [0, .024], [.004, .037], ...(fine ? steps(8, .01, .078).flatMap(h => [[h, .042], [h + .004, .038]]) : [[.01, .041], [.08, .041]]), [.085, .036]], n); p.lathe(body, bright, o, way, [[.08, .037], [.09, .037], [.094, .03], [.095, .001]], n);
  }
  // Two pipes, both to the right and high along the side: the left foot is for the ground.
  const upper = all([.08, .19, .629], [.13, .236, .645], [.164, .17, .626], [.17, .06, .624], [.168, -.1, .636], [.166, -.27, .655], [.166, -.32, .663]), lower = all([.086, -.056, .643], [.134, -.075, .59], [.162, -.115, .552], [.166, -.2, .545], [.166, -.29, .555], [.166, -.33, .561]), d: V = [.0198, .1531, .988];
  pipe(p, body, 'steel', upper, .023, p.count(48, 24, 9), p.count(16, 9, 5)); pipe(p, body, 'steel', lower, .023, p.count(30, 15, 6), p.count(16, 9, 5));
  for (const o of [c(.166, -.31, .663), c(.166, -.32, .56)]) { p.lathe(body, 'steel', o, d, [[-.01, .0235], [.012, .0265], [.055, .041], [.064, .0445]], n); p.lathe(body, 'soot', o, d, [[.06, .044], [.064, .0465], [.343, .0465], [.348, .044]], n); p.lathe(body, 'steel', o, d, [[.345, .0445], [.356, .044], [.392, .03], [.394, .0275], [.42, .0275]], n); p.lathe(body, 'soot', o, d, [[.418, .0265], [.4, .025], [.399, .001]], n); if (!far) for (const h of [.092, .305]) p.lathe(body, 'steel', o, d, [[h, .0466], [h + .002, .049], [h + .012, .049], [h + .014, .0466]], n); }
  if (!far) { const N = 24, way = flow(upper, 60).slice(24, 24 + N + 1), out = (a: number): V => [cos(a), sin(a), 0]; for (const [g, f] of [[.034, 1], [.0315, -1]] as const) p.skin(body, 'alloy', steps(p.count(10, 5, 2), -1.08, 1.43), way.map((_, i) => i), (a, i) => plus(way[i]!, out(a), g), a => mul(out(a), f)); if (fine) for (const i of [3, 6, 9, 12, 15, 18, 21]) for (const a of [-.31, .52]) p.box(body, 'soot', plus(way[i]!, out(a), .0338), [.0016, .008, .024], 0, undefined, [out(a), [-sin(a), cos(a), 0], Z]); }
  // The frame, a back arm with a brace above it, one spring leg in the middle.
  for (const s of sides) {
    for (const [g, w] of [[.0135, [[.02, .388, .885], [.07, .24, .8], [.088, 0, .752], [.092, -.16, .742]]], [.0135, [[.092, -.15, .744], [.092, -.2, .7], [.092, -.205, .5], [.092, -.2, .3], [.092, -.15, .238], [.089, 0, .234], [.086, .15, .232], [.076, .25, .31], [.046, .33, .6], [.02, .42, .8]]], [.0105, [[.09, -.15, .742], [.088, -.38, .762], [.084, -.69, .822]]], [.0105, [[.092, -.2, .565], [.09, -.42, .7], [.086, -.56, .795]]], [.0095, [[.074, .24, .8], [.054, .312, .56]]]] as [number, number[][]][]) pipe(p, body, 'steel', both(w, s), g, p.count(5, 3, 1.5) * (w.length - 1) | 0, p.count(9, 6, 4));
    beam(p, arm, 'alloy', both([[.078, -.205, .398], [.08, -.35, .392], [.102, -.52, .368], [.102, -.76, .343]], s), .023, .013, { n: 12 }); if (!far) { beam(p, arm, 'alloy', both([[.08, -.33, .4], [.092, -.42, .458], [.102, -.54, .41], [.102, -.625, .366]], s), .011, .01, { n: 12 }); p.tube(arm, dark, c(s * .088, -.71, .343), c(s * .128, -.71, .343), .018, 12, true); }
    if (s > 0 || !far) pipe(p, body, 'steel', both([[.205, -.44, .5], [.14, -.45, .505], [.105, -.44, .6], [.09, -.42, .69]], s), .0085, p.count(10, 5, 2), 6);
  }
  p.box(arm, 'alloy', c(0, -.33, .394), [.156, .04, .052], r(.008)); if (!far) { p.tube(arm, 'alloy', c(-.084, -.392, .44), c(.084, -.392, .44), .012, 8); p.tube(body, 'steel', c(-.084, -.688, .822), c(.084, -.688, .822), .0105, 8); p.tube(body, 'steel', c(-.092, -.2, .565), c(.092, -.2, .565), .012, 8); }
  p.tube(body, bright, c(0, -.262, .742), c(0, -.293, .635), .026, p.count(16, 9, 5), true); coil(p, arm, 'honey_steel', c(0, -.266, .722), c(0, -.346, .468), .045, .0085, 7); if (!far) p.tube(arm, dark, c(0, -.292, .64), c(0, -.352, .44), .012, 8);
  peg(p, .2, -.44, .51, .064);
  drive(p, [.368, .118], [.343, .71], .036, .094, -.11); peg(p, .108, -.19, .342, .078, c(.092, -.205, .37));
  if (fine) { pipe(p, body, 'alloy', all([.128, -.205, .318], [.136, -.09, .298], [.138, 0, .312]), .006, 8, 6); pipe(p, body, 'alloy', all([-.124, -.135, .345], [-.134, -.03, .325], [-.136, .015, .34]), .006, 8, 6); }
  if (fine) {
    for (const h of [.56, .663]) {
      const neck = c(.166, h === .56 ? -.32 : -.31, h);
      for (const offset of [.092, .305]) {
        const at = plus(neck, d, offset);
        screw(p, body, plus(at, X, .049), X, .005);
      }
    }
  }
  // Clamps, bars wide and flat, a rev counter and nothing beside it. The only lever is the clutch, on the left.
  for (const [y, z] of [[.917, .368], [.781, .432]]) p.box(bars, dark, [0, y!, -z! - .012], [.25, .026, .056], r(.01), undefined, lean); const boot = (h: number): V => [0, h, -.71 + .0244 + tan(RAKE) * (h - .343)]; if (!far) for (const s of sides) p.lathe(fork, rubber, plus(boot(.688), X, s * .098), lean[1]!, [[0, .029], [.002, .032], [.018, .032], [.028, .026], [.032, .022]], n);
  for (const s of sides) {
    pipe(p, bars, dark, [[s * .02, .958, -.361], [s * .08, .96, -.361], [s * .125, .988, -.356], [s * .178, 1.022, -.348], [s * .25, 1.0235, -.305], [s * .325, 1.0215, -.235], [s * .4, 1.021, -.222]], .012, p.count(26, 13, 6), p.count(9, 6, 4)); p.tube(bars, rubber, [s * .318, 1.021, -.222], [s * .465, 1.021, -.222], .021, far ? 6 : 10, !far);
    if (!far) { p.tube(bars, bright, [s * .466, 1.021, -.222], [s * .473, 1.021, -.222], .018, 8, true); p.box(bars, rubber, [s * .308, 1.021, -.222], [.04, .05, .046], .008); p.box(bars, 'alloy', [s * .04, .945, -.361], [.026, .052, .036], .006); }
  }
  if (!far) { p.tube(bars, dark, [-.14, 1.0, -.352], [.14, 1.0, -.352], .006, 7); pipe(p, bars, bright, [[-.302, 1.021, -.226], [-.337, 1.018, -.303], [-.441, 1.016, -.286]], .006, 10, 7); }
  if (fine) { pipe(p, bars, rubber, [[-.3, 1.02, -.25], [-.17, 1.0, -.42], [-.08, .9, -.4], [-.085, .74, -.2]], .0036, 18, 6); pipe(p, bars, rubber, [[.3, 1.02, -.25], [.19, 1.0, -.42], [.07, .9, -.4], [-.02, .76, -.14]], .0036, 18, 6); }
  const [, up, out] = dialFrame, dial: V = [0, 1.01, -.402], R = .038; p.lathe(bars, rubber, dial, out!, [[-.022, .012], [-.017, R * .9], [.002, R * 1.12], [.008, R]], n); p.lathe(bars, 'dash', dial, out!, [[0, R], [0, .00001]], n, ([x, y, z]) => [.25 + .25 * x / R, .25 - .25 * ((y - dial[1]) * up![1] + (z - dial[2]) * up![2]) / R]);
  if (!far) p.lathe(bars, bright, dial, out!, [[.007, 1.08 * R], [.009, R], [.005, R * .96]], n); pointer(p, 'needle_rpm', dial, R);
  if (!far) plate(p, body, c(-.1395, -.45, .79), [0, 0, .12], [0, .026, 0], label);
});
