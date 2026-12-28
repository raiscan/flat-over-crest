/** A small two-stroke for the woods, early seventies. The tank is a horse chestnut with its pale patch, the tins at the sides are its spiky shell, and two more hang on strings at the back. */
import { type V, type UV, X, Y, Z, plus, mul, steps } from './press.ts';
import { lamp, rail } from './open.ts';
import { arm, axes, bars, blue, body, bright, clocks, coil, crosser, cycle, dark, drive, fork, gaiter, guard, hide, legs, pipe, plate, board, ribs, rubber, shell, sides, white, paint, type Make } from './motorcycle.ts';

const { sin, cos, PI } = Math, head: V = [0, .94, -.452], tail: V = [0, .628, 1.03];
/** seen from above: the pale patch is in the middle of the page, the grain runs round it */
const nut = (x0: number, z0: number, k: number): UV => ([x, , z]) => [.25 + (x - x0) * k, .25 + (z - z0) * k];
const make: Make = { ...crosser, rims: [21 * .0127, 18 * .0127], blocks: [.007, 54, .017, .026], legs: [.085, .5, .0225, .016, bright], drums: [.068, .07], stand: .28, clothes: 'wax', mate: 'tweed', block: [.38, .66], rim: { base: [.72, .72, .71], metallic: .94, roughness: .22 },
  own: { husk: { base: [.15, .27, .045], roughness: .62 }, alloy: { base: [.52, .52, .51], roughness: .4, metallic: .85 }, soot: { base: [.028, .028, .03], roughness: .46, metallic: .3 } } };
await cycle('conker', make, head, tail, p => {
  const fine = !p.lod, far = p.lod === 2, n = p.count(26, 14, 8), skin = nut(0, -.075, 1.1);
  // The nut, fat in front, and a filler cap in the middle of the patch.
  shell(p, body, paint, [[-.292, .03, .80, .87], [-.28, .078, .775, .905], [-.245, .108, .735, .926], [-.18, .126, .708, .934], [-.1, .127, .70, .92], [-.02, .113, .702, .882], [.045, .09, .72, .845], [.092, .064, .74, .81], [.106, .03, .76, .79]], skin, .82);
  p.lathe(body, bright, [0, .902, -.075], [0, .985, .17], [[0, .03], [.012, .031], [.017, .027], [.02, .009], [.021, .001]], n);
  // Saddle. Brown as well, ribbed across.
  shell(p, body, 'interior', [[-.006, .001, .823, .825], [-.004, .035, .81, .838], [.015, .06, .80, .85], [.08, .082, .782, .828], [.22, .107, .752, .806], [.45, .113, .752, .808], [.62, .102, .758, .818], [.69, .086, .768, .82], [.704, .05, .778, .81], [.709, .001, .794, .796]], hide, .48);
  if (fine) for (let i = 0; i < 15; i++) { const z = .11 + .034 * i; p.tube(body, rubber, [-.092, .809 + .012 * Math.max(0, z - .5) - .06 * Math.max(0, .17 - z) * -1, z], [.092, .809 + .012 * Math.max(0, z - .5) + .06 * Math.max(0, .17 - z), z], .0042, 6); }
  // The shell, one half on each side: oil on the right, the battery on the left. Soft spikes all over.
  const many = p.count(62, 34, 0);
  for (const s of sides) {
    const c: V = [s * .062, .592, .262], [a, b, d] = [.066, .104, .108], at = (q: V, k = 1): V => [c[0] + q[0] * a * k, c[1] + q[1] * b * k, c[2] + q[2] * d * k];
    p.skin(body, 'husk', steps(p.count(20, 12, 7), 0, 2 * PI), steps(p.count(9, 6, 4), 0, PI * .56), (t, v) => at([s * cos(v), sin(v) * cos(t), sin(v) * sin(t)]), (t, v) => [s * cos(v) / a, sin(v) * cos(t) / b, sin(v) * sin(t) / d], undefined, 1, true);
    for (let i = 0; i < many; i++) {
      const x = 1 - .98 * (i + .5) / many, r = Math.sqrt(1 - x * x), t = i * 2.39996, q: V = [s * x, r * cos(t), r * sin(t)], out: V = [q[0] / a, q[1] / b, q[2] / d];
      p.lathe(body, 'husk', at(q, .97), out, [[0, .0105], [.009, .006], [.026, .0008]], p.count(6, 4, 3));
    }
  }
  // Round cases, one square finned cylinder, a fan of ribs on top.
  p.box(body, 'alloy', [0, .328, .002], [.134, .218, .30], far ? 0 : .06); p.box(body, 'alloy', [0, .43, -.056], [.12, .04, .15], far ? 0 : .018);
  ribs(p, 'alloy', [0, .45, -.062], .14, Array.from({ length: 8 }, (_, i) => [i * .0122, .08 - .0012 * (7 - i), .082 - .0012 * (7 - i)]), .0026, .72);
  const [, up, back] = axes(-.14), top = plus([0, .45, -.062], up, .098);
  if (!far) for (const a of steps(8, -1.12, 1.12)) { const out: V = plus(mul(X, sin(a)), up, cos(a)), side: V = plus(mul(X, cos(a)), up, -sin(a)); p.box(body, 'alloy', plus(top, out, .03), [.0028, .056, .162 - .03 * Math.abs(a)], 0, undefined, [side, out, back]); }
  p.box(body, 'alloy', plus(top, up, .006), [.13, .02, .13], far ? 0 : .006, undefined, axes(-.14));
  for (const s of sides) {
    const axis = mul(X, s);
    for (const [y, z, r, w] of [[.325, .03, .077, .04], [.322, -.075, .056, .034]]) {
      p.lathe(body, 'alloy', [s * .064, y, z], axis, [[0, r], [w * .7, r * .98], [w, r * .84], [w + .002, .001]], n);
      if (fine) { p.lathe(body, bright, [s * (.066 + w), y, z], axis, [[0, r * .46], [.005, r * .42], [.006, .001]], 18); for (const a of steps(6, 0, 2 * PI).slice(1)) p.tube(body, dark, [s * (.062 + w), y + r * .75 * cos(a), z + r * .75 * sin(a)], [s * (.069 + w), y + r * .75 * cos(a), z + r * .75 * sin(a)], .0045, 6, true); }
    }
  }
  if (!far) {
    p.tube(body, rubber, plus(top, up, .03), plus(top, up, .085), .0085, 8, true); pipe(p, body, rubber, [plus(top, up, .08), [.012, .69, -.05], [.03, .73, 0], [.02, .745, .04]], .0034, p.count(12, 5, 0), 5);
    p.box(body, 'alloy', [0, .505, .07], [.04, .078, .044], fine ? .008 : 0); p.tube(body, rubber, [0, .505, .092], [0, .53, .19], .026, 12);
  }
  // The pipe comes out in front, swells over the engine and leaves high on the right. A shield with slots where the knee goes.
  const way: V[] = [[0, .494, -.142], [.004, .476, -.196], [.045, .506, -.232], [.092, .566, -.19], [.114, .608, -.08], [.122, .634, .07], [.127, .652, .24], [.128, .662, .40]];
  pipe(p, body, 'soot', way, [[0, .0165], [.2, .0175], [.36, .024], [.56, .042], [.68, .042], [.9, .0165], [1, .0165]], p.count(48, 24, 12), p.count(14, 8, 5));
  const can: V = [.128, .66, .376], out: V = [.012, .1, 1];
  p.lathe(body, 'soot', can, out, [[0, .0165], [.012, .028], [.02, .029], [.245, .029], [.256, .024], [.258, .011]], n); p.tube(body, bright, plus(can, out, .25), plus(can, out, .3), .0105, p.count(12, 7, 5)); p.lathe(body, 'soot', plus(can, out, .298), out, [[0, .0103], [0, .0001]], p.count(12, 7, 5));
  p.box(body, bright, [.166, .632, .03], [.005, .05, .2], fine ? .002 : 0, undefined, axes(-.12)); if (fine) for (const k of [-.075, -.045, -.015, .015, .045, .075]) p.box(body, dark, [.169, .632 + .12 * k, .03 + k], [.002, .034, .008], 0, undefined, axes(-.12));
  // Frame, back arm, spring legs, chain.
  p.tube(body, dark, [0, .84, -.34], [0, .74, .08], .0195, p.count(10, 6, 4)); pipe(p, body, dark, [[0, .8, -.345], [0, .66, -.30], [0, .48, -.24], [0, .325, -.204]], .0155, p.count(8, 4, 2), p.count(9, 6, 4));
  for (const s of sides) {
    pipe(p, body, dark, [[s * .012, .335, -.205], [s * .06, .226, -.175], [s * .074, .198, -.08], [s * .078, .206, .13], [s * .082, .33, .19], [s * .08, .52, .222], [s * .078, .69, .25]], .0115, p.count(22, 12, 6), p.count(9, 6, 4));
    rail(p, body, dark, .0105, [[s * .016, .735, .06], [s * .072, .708, .17], [s * .082, .702, .40], [s * .088, .73, .70]]); if (!far) rail(p, body, dark, .0105, [[s * .082, .43, .19], [s * .084, .69, .40]]);
    pipe(p, arm, dark, [[s * .074, .342, .19], [s * .074, .33, .4], [s * .08, .318, .665]], .0148, p.count(10, 5, 2), p.count(10, 6, 4));
    if (p.lod < 2) { p.tube(arm, dark, [s * .074, .318, .67], [s * .1, .318, .67], .022, 14, true); p.box(body, dark, [s * .138, .289, .095], [.084, .02, .04], fine ? .005 : 0); if (fine) for (const z of [.082, .095, .108]) p.box(body, 'alloy', [s * .145, .302, z], [.07, .006, .004]); }
  }
  legs(p, [.112, .672, .402], [.112, .362, .615], .024); drive(p, [.318, .108], [.318, .67], .034, .084, -.09);
  if (fine) { p.box(arm, 'soot', [-.09, .422, .43], [.028, .005, .40], .002, undefined, axes(.03)); pipe(p, body, 'alloy', [[.112, .335, .105], [.134, .375, .135], [.137, .455, .165], [.136, .505, .18]], .0068, 14, 7); p.box(body, rubber, [.156, .512, .183], [.064, .018, .02], .006); pipe(p, body, 'alloy', [[.11, .272, .13], [.115, .25, .035], [.118, .272, -.055]], .0058, 10, 6); pipe(p, body, 'alloy', [[-.11, .295, .08], [-.116, .28, -.01], [-.118, .29, -.055]], .0058, 10, 6); }
  // Brown mudguards. The front one sits up a little, out of the mud.
  guard(p, fork, paint, [0, .34, -.67], .408, .86, 2.6, .05, blue, .02); guard(p, body, paint, [0, .318, .67], .378, .74, 2.83, .06, blue, .022);
  for (const s of sides) { gaiter(p, [s * .085, .565, -.538], [s * .085, .69, -.47], .0245); if (p.lod < 2) p.tube(fork, bright, [s * .08, .56, -.55], [s * .044, .738, -.60], .0048, 6); }
  lamp(p, bars, head, .068, 'lamp_head'); clocks(p, [0, 1.09, -.332], .038);
  for (const s of sides) {
    p.tube(bars, dark, [s * .08, .93, -.385], [s * .076, .942, -.44], .007, p.count(8, 5, 4), !far);
    if (!far) { lamp(p, bars, [s * .142, .895, -.43], .019, 'lamp_indicator'); p.tube(bars, dark, [s * .08, .9, -.41], [s * .14, .895, -.415], .0055, 6);
      pipe(p, bars, bright, [[s * .27, 1.085, -.21], [s * .30, 1.18, -.20], [s * .345, 1.235, -.19]], .0044, p.count(8, 4, 0), 6); p.lathe(bars, bright, [s * .352, 1.268, -.188], Z, [[-.016, .011], [-.007, .039], [.003, .046], [.006, .043]], n); p.lathe(bars, 'mirror', [s * .352, 1.268, -.188], Z, [[.006, .043], [.007, .001]], n);
    }
    if (fine) pipe(p, bars, rubber, [[s * .25, 1.072, -.21], [s * .15, 1.04, -.35], [s * .07, .92, -.37], [s * .04, .80, -.31]], .0038, 16, 6);
  }
  p.box(body, 'soot', [0, .612, .985], [.074, .08, .07], far ? 0 : .011, undefined, axes(-.35)); p.box(body, 'lamp_tail', tail, [.086, .052, .028], fine ? .01 : 0); p.box(body, 'lamp_brake', plus(tail, Z, .013), [.062, .03, .008]);
  plate(p, body, [0, .532, 1.032], [.152, 0, 0], [0, .1, .026], board); p.tube(body, dark, [-.15, .612, .99], [.15, .612, .99], .0058, p.count(7, 5, 3));
  // Two on strings, one beside each end of the plate. The hole goes right through, the knot is underneath.
  for (const s of sides) {
    const name = s < 0 ? 'conker_L' : 'conker_R', hook: V = [s * .12, .604, 1.04], nutAt: V = [s * .12, .458, 1.04], r = .045; p.node(name, hook);
    if (!far) lamp(p, body, [s * .152, .612, 1.0], .019, 'lamp_indicator', 1); p.tube(body, dark, [s * .12, .612, .99], hook, .0045, 5);
    p.lathe(name, paint, hook, mul(Y, -1), [0, .189].map(h => [h, far ? .005 : .0036]), p.count(6, 5, 3), white); if (!far) p.lathe(name, paint, [hook[0], .411, hook[2]], Y, [[-.01, .001], [-.006, .009], [.002, .009], [.006, .001]], 7, white);
    const m = p.count(12, 8, 4); p.lathe(name, paint, nutAt, Y, steps(m, 0, PI).map(a => [-r * .9 * cos(a), Math.max(.0001, r * 1.04 * sin(a))]), p.count(22, 12, 7), nut(hook[0], hook[2] - .008, 3.6));
  }
});
