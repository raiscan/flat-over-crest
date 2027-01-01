/** A large luxury tourer of the late 2010s: a flat six, a screen in the dashboard, three painted boxes that grow out of the body. The seat behind has a deep cushion, wings and padded arms, and with them the outline of an armchair. */
import { type V, X, Y, plus, steps } from './press.ts';
import { all, arch, axes, beam, block, c, cover, cowl, flank, hull, inlay, line, louvre, pot, sheet, visor } from './bodywork.ts';
import { arm, bars, blue, board, body, bright, crosser, cycle, dark, dialFrame, fork, gold, label, paint, pipe, plate, pointer, rubber, screw, sides, white, type Make } from './motorcycle.ts';

const { sin, cos, PI, sqrt, max } = Math, head: V = c(0, .98, .866), tail: V = c(0, -1.48, 1.094);
const make: Make = { ...crosser, helmets: ['flip', 'tour'], rims: [.2286, .2032], wires: false, blocks: [0, 28, .005, .036], cast: [5, .019, .10, true], discs: { front: .16, rear: .158, two: true }, legs: [.112, .56, .0215, .029, dark], lead: .012, stand: .24, still: true, clothes: 'gown', mate: 'gown', block: [.62, .5], rim: { base: [.1, .1, .105], metallic: .75, roughness: .36 },
  bend: false,
  shade: [[.157, .771, .225], [-.371, .648, .193], [.087, .37, .166, .185], [-.922, .661, .199, .26]],
  own: { alloy: { base: [.55, .55, .54], roughness: .4, metallic: .85 }, grain: { base: [.036, .026, .022], roughness: .7 }, soot: { base: [.028, .028, .03], roughness: .5, metallic: .3 }, slate: { base: [.05, .052, .056], roughness: .42, metallic: .7 } } };
const side = flank(.02, .81, .83, .42);
await cycle('settee', make, head, tail, p => {
  const fine = !p.lod, far = p.lod === 2, n = p.count(28, 14, 8), k = p.count(14, 8, 5);
  // The upper cowl: a wedge with an open back, in which the dashboard lies. Two narrow strips of light.
  const nose = cowl(p, body, paint, { from: .205, to: 1.066, top: line([.18, .925], [.3, .992], [.43, 1.05], [.6, 1.066], [.8, 1.012], [.96, .922], [1.07, .836]), low: line([.18, .8], [.32, .728], [.56, .69], [.84, .708], [1, .756], [1.07, .8]), wide: line([.18, .312], [.34, .388], [.5, .416], [.68, .386], [.86, .29], [1, .17], [1.07, .088]), edges: [.82, .55, .9, .42], split: line([.18, .79], [.6, .738], [1.07, .772]), open: [.575, .47, .28] }, { n: 34, lining: 'soot' });
  inlay(p, body, 'soot', nose, [[.045, .83], [.18, .841], [.335, .9], [.378, .952]], [[.055, .874], [.17, .89], [.3, .936], [.38, .958]], { off: .004, n: 20 }); inlay(p, body, 'lamp_head', nose, [[.062, .84], [.18, .852], [.328, .91], [.352, .932]], [[.066, .864], [.172, .878], [.296, .924], [.354, .936]], { off: .0085, n: 20 });
  inlay(p, body, 'soot', nose, [[-.06, .744], [.06, .744]], [[-.13, .802], [.13, .802]], { both: false, off: .003, n: 6 });
  for (const s of sides) {
    // The second layer: a side cowl that follows the front wheel, slots for the hot air, and a gap above it.
    const wide = line([.03, .285], [.15, .352], [.3, .398], [.46, .412], [.62, .388], [.8, .315]), sd = (y: number, z: number) => wide(y) - .22 * max(0, .52 - z) - .3 * max(0, z - .715), back = line([.256, .306], [.4, .262], [.52, .212], [.575, .13], [.612, .072], [.69, .036], [.77, .112], [.812, .3]), front = line([.256, .43], [.34, .433], [.45, .453], [.52, .483], [.6, .54], [.66, .605], [.7, .67], [.738, .785], [.77, .68], [.8, .54], [.812, .33]);
    const zs = p.lod === 2 ? [.256, .52, .69, .738, .812] : p.lod ? [.256, .34, .45, .52, .612, .69, .738, .8, .812] : [.256, .27, .3, .34, .4, .45, .49, .52, .55, .575, .6, .63, .66, .69, .715, .738, .755, .77, .785, .8, .812], us = steps(p.count(14, 7, 2)), at = (u: number, z: number, d = 0): V => { const y = back(z) + (front(z) - back(z)) * u, e = .006 * (1 - sqrt(max(0, 1 - (2 * u - 1) ** 8))); return c(s * (sd(y, z) - d - e), y, z); };
    p.skin(body, paint, us, zs, (u, z) => at(u, z), [s, .06, 0], side(s)); p.skin(body, 'soot', us, zs, (u, z) => at(u, z, .034), [-s, 0, 0]);
    for (const u of [0, 1]) p.skin(body, paint, zs, [0, .034], (z, d) => at(u, z, d), c(0, u ? 1 : -1, 0), side(s)); for (const z of [.256, .812]) p.skin(body, paint, us, [0, .034], (u, d) => at(u, z, d), [0, z > .5 ? 1 : -1, 0], side(s));
    louvre(p, s, sd, [.212, .642], [.43, .677], .032, 'slate');
    louvre(p, s, sd, [.275, .59], [.434, .624], .027, 'slate');
    louvre(p, s, sd, [.316, .536], [.441, .568], .024, 'slate');
    // Mirrors on the shoulders, with a thin light along the edge.
    const yaw = s * .34, roll = -s * .27, ear: V[] = [[cos(yaw) * cos(roll), -sin(roll), sin(yaw)], [sin(roll) * cos(yaw), cos(roll), 0], [-sin(yaw), 0, cos(yaw)]], pod: V = c(s * .482, .41, 1.034); beam(p, body, paint, all([s * .34, .47, .955], [s * .4, .452, .995], [s * .45, .425, 1.02]), line([0, .036], [1, .024]), line([0, .036], [1, .024]), { n: 6, uv: blue, power: .5 }); p.box(body, paint, pod, [.17, .076, .064], far ? 0 : .02, blue, ear);
    if (!far) { p.box(body, 'mirror', plus(pod, ear[2], .0322), [.146, .056, .002], 0, undefined, ear); p.box(body, 'lamp_indicator', plus(plus(pod, ear[2], -.031), ear[1], -.018), [.14, .009, .006], .002, undefined, ear); }
    pipe(p, body, paint, [.67, .727, .732, .716].map((z, i) => { const y = [.075, .28, .48, .66][i]; return c(s * (sd(y, z) + .001), y, z); }), .0045, p.count(24, 12, 5), 6, gold);
  }
  // The bars dip under the instruments and turn out into the switch housings.
  for (const s of sides) {
    pipe(p, bars, dark, all([s * .075, .457, 1.005], [s * .145, .36, .97], [s * .205, .27, .989],
      [s * .223, .177, 1.033], [s * .253, .125, 1.041], [s * .29, .125, 1.041]), .0135, p.count(20, 10, 5), p.count(10, 7, 4));
    if (fine) p.tube(bars, bright, c(s * .208, .262, .993), c(s * .216, .225, 1.011), .016, 10);
  }
  if (!far) { p.box(body, 'soot', c(0, .515, .56), [.3, .26, .024], .008); for (const z of steps(10, .45, .67)) p.box(body, 'slate', c(0, .53, z), [.284, .006, .008], 0); }
  visor(p, 'glass', 'glass', [[.69, 1.045, .255, .2, -.03], [.61, 1.17, .285, .215, -.035], [.52, 1.32, .27, .19, -.04], [.462, 1.42, .215, .135, -.05], [.446, 1.446, .16, .085, -.05]], undefined, { twice: false, power: 2.6 }); visor(p, body, 'soot', [[.742, 1.026, .232, .2, -.03], [.672, 1.098, .262, .205, -.032]], undefined, { power: 2.6 });
  // The dashboard: a clock on either side, and between them a screen with a map.
  const [, up, out] = dialFrame, dash: V = c(0, .455, 1.03); p.box(body, 'soot', dash, [.5, .15, .07], far ? 0 : .026, undefined, [X, up, out]);
  for (const s of sides) { const a = plus(plus(dash, X, s * .168), out, .04), r = .044, name = s < 0 ? 'needle_rpm' : 'needle_speed'; p.lathe(body, bright, a, out, [[-.012, r * 1.12], [.006, r * 1.12], [.009, r], [.003, r * .96]], k * 2); p.lathe(body, 'dash', a, out, [[0, r], [0, .00001]], k * 2, ([x, y, z]) => [s * .25 + .5 + .25 * (x - a[0]) / r, .25 - .25 * ((y - a[1]) * up[1] + (z - a[2]) * up[2]) / r]); pointer(p, name, a, r); }
  p.skin(body, 'dash', 1, 1, (u, v) => plus(plus(plus(dash, out, .0365), X, .212 * (u - .5)), up, .106 * (.5 - v)), out, (_, u, v) => [.01 + .98 * u, .51 + .48 * v]); if (!far) for (const x of [-.09, -.045, 0, .045, .09]) p.lathe(body, bright, plus(plus(plus(dash, out, .035), up, -.063), X, x), out, [[0, .007], [.005, .006], [.006, .001]], 8);
  // Three cylinders a side, lying down under a smooth lid.
  block(p, body, 'slate', [[.3, .48], [.31, .33], [.24, .225], [-.1, .215], [-.27, .25], [-.29, .42], [-.18, .51]], .135, { r: .02 });
  for (const s of sides) {
    for (const y of [.03, .13, .23]) pot(p, 'slate', c(s * .13, y, .4), [s, .03, 0], Y, { a: .058, b: .0455, n: 8, pitch: .0118, head: 0, lid: 0 });
    block(p, body, 'alloy', [[-.04, .35], [.28, .35], [.305, .4], [.285, .458], [-.03, .458], [-.055, .405]], .044, { x: s * .268, r: .012 }); if (!far) { p.box(body, 'soot', c(s * .3125, .125, .404), [.004, .032, .25], 0); for (const y of [.05, .2]) cover(p, body, 'slate', y - .1, .33, .05, s * .125, s * .15, 5); }
    if (fine) for (const a of [.03, .13, .23]) {
      p.box(body, bright, c(s * .316, a, .404), [.006, .006, .074], .002);
      for (const h of [.367, .441]) screw(p, body, c(s * .312, a, h), [s, 0, 0]);
    }
    block(p, body, 'alloy', [[-.36, .32], [.05, .42], [.1, .48], [.02, .58], [-.3, .62], [-.42, .52]], .008, { x: s * .15, r: .003 });
    pipe(p, body, dark, all([s * .13, .345, .3], [s * .27, .35, .292], [s * .345, .3, .33], [s * .352, .27, .45], [s * .3, .3, .54]), .0115, p.count(20, 10, 5), p.count(8, 6, 4));
    pipe(p, body, 'slate', all([s * .2, .29, .3], [s * .212, .22, .235], [s * .215, 0, .212], [s * .222, -.31, .215]), [[0, .02], [1, .025]], p.count(18, 9, 4), p.count(12, 8, 5));
    // Two flat silencers with bright ends.
    block(p, body, 'soot', [[-.3, .2], [-.42, .172], [-1.13, .188], [-1.09, .318], [-.9, .318], [-.42, .275], [-.3, .24]], .054, { x: s * .247, r: .02 }); block(p, body, bright, [[-1.137, .1885], [-1.18, .19], [-1.33, .24], [-1.285, .318], [-1.098, .318]], .054, { x: s * .247, r: .02 });
    if (!far) for (const x of [-.024, .024]) { const o = c(s * .247 + x, -1.312, .278), d: V = [0, .12, 1]; p.lathe(body, bright, o, d, [[-.01, .022], [.006, .022], [.007, .018]], k); p.lathe(body, 'soot', o, d, [[.003, .018], [.003, .0001]], k); }
    for (const [x, y, z, w, l] of [[.24, -.135, .29, .15, .08], [.262, -.565, .345, .16, .17]]) { p.box(body, dark, c(s * x, y, z), [w, .02, l], fine ? .007 : 0); if (!far) for (const i of [-1, 0, 1]) p.box(body, rubber, c(s * (x + .006), y + i * l * .3, z + .012), [w * .82, .006, .014], 0); } if (!far) p.tube(body, dark, c(s * .12, -.3, .3), c(s * .24, -.5, .335), .012, 7);
    beam(p, arm, 'alloy', all([s * .11, -.3, .335], [s * .128, -.55, .325], [s * .136, -.85, .325]), line([0, .034], [.5, .044], [1, .034]), .02); if (!far) p.tube(arm, dark, c(s * .1, -.85, .325), c(s * .164, -.85, .325), .024, 14, true);
  }
  // The body between the knees, and what covers the frame.
  hull(p, body, paint, [-.13, .37], { wide: line([-.13, .12], [0, .15], [.14, .185], [.28, .225], [.36, .235]), top: line([-.13, .82], [-.02, .885], [.12, .94], [.26, .965], [.37, .955]), belt: line([-.13, .77], [.15, .84], [.37, .87]), low: line([-.13, .69], [.1, .68], [.37, .72]), nt: 3.4, nb: 2.6, cap: [.03, .02] }, { uv: blue, n: [22, 30] });
  sheet(p, body, 'grain', all([0, -.105, .846], [0, -.02, .8885], [0, .12, .9435], [0, .26, .9685], [0, .3, .97]), line([0, .058], [.4, .075], [1, .12]), .002, undefined, { thick: .003, cap: .06 }); if (!far) p.lathe(body, bright, c(0, .13, .947), [0, 1, .3], [[0, .036], [.007, .035], [.01, .028], [.011, .001]], n);
  block(p, body, paint, [[-.64, .7], [.33, .735], [.33, .61], [.15, .56], [-.1, .52], [-.33, .48], [-.56, .455], [-.64, .52]], .196, { r: .02, uv: white }); if (!far) for (const s of sides) p.box(body, 'soot', c(s * .1965, -.16, .6), [.002, .003, .9], 0, undefined, axes(.1));
  // In front a deep hollow.
  const seat = { wide: line([-.555, .185], [-.42, .192], [-.22, .15], [-.06, .1]), top: line([-.555, .9], [-.5, .858], [-.42, .775], [-.3, .738], [-.16, .748], [-.06, .8]), belt: line([-.555, .715], [-.06, .715]), low: line([-.555, .67], [-.06, .69]), nt: 4.2, nb: 6, cap: [.02, .03] as [number, number] };
  hull(p, body, 'grain', [-.555, -.06], seat, { n: [28, 32] }); const sat = (y: number, x: number) => seat.belt(y) + (seat.top(y) - seat.belt(y)) * (1 - (Math.abs(x) / seat.wide(y)) ** 4.2) ** (1 / 4.2), pad = line([-.545, .16], [-.4, .162], [-.2, .118], [-.12, .104]);
  p.skin(body, 'saddle', steps(p.count(10, 6, 2), -1, 1), steps(p.count(24, 12, 5), -.54, -.12), (u, y) => c(u * pad(y), y, sat(y, u * pad(y)) + .004 * (1 - u ** 6)), (u, y) => [.1 * u, 1, (seat.top(y + .01) - seat.top(y - .01)) / .02], (_, u, y) => [.5 + .275 * u, (-y - .12) / .42]);
  if (!far) { for (const y of [-.245, -.365]) pipe(p, body, 'grain', steps(8, -1, 1).map(u => c(u * pad(y), y, sat(y, u * pad(y)) + .004)), .0028, 12, 5); for (const s of sides) pipe(p, body, paint, steps(8, -.54, -.12).map(y => c(s * (pad(y) + .002), y, sat(y, pad(y)) + .002)), .0038, 24, 5, gold); }
  // Behind it, higher, a broad cushion, a back with wings, and an arm on either side.
  const tip = axes(-.05), lean = axes(.197), r = (x: number) => far ? 0 : x; p.box(body, 'grain', c(0, -.752, .86), [.42, .096, .424], r(.034), undefined, tip); p.box(body, 'saddle', plus(c(0, -.742, .86), tip[1], .0465), [.3, .012, .39], r(.005), ([x, , z]) => [.5 + 1.9 * x, .5 + (z - .742) * 2.43], tip);
  const spine: V = c(0, -1.01, 1.1); p.box(body, 'grain', spine, [.4, .41, .092], r(.034), undefined, lean); p.box(body, 'saddle', plus(spine, lean[2], -.0445), [.3, .37, .012], r(.005), ([x, y]) => [.5 + 1.9 * x, .5 - (y - 1.11) * 2.6], lean);
  for (const s of sides) {
    const wing = [[-.045, -.12], [.055, -.09], [.1, 0], [.092, .115], [.038, .187], [-.045, .2]].map(([a, u]) => { const q = plus(plus(spine, lean[2], -a), lean[1], u); return [-q[2], q[1]]; }); block(p, body, 'grain', wing, .026, { x: s * .204, r: .014 });
    beam(p, body, 'grain', all([s * .262, -.975, 1.064], [s * .262, -.8, 1.07], [s * .262, -.602, 1.08]), line([0, .036], [.8, .034], [1, .022]), line([0, .04], [.9, .041], [1, .03]), { n: 10, power: .5 }); block(p, body, 'soot', [[-.955, 1.045], [-.66, 1.05], [-.7, .985], [-.76, .9], [-.955, .88]], .015, { x: s * .262, r: .006 });
  }
  // Three boxes. Their edges run on from one to the next, and a thin red line of light lies across them.
  const trunk = cowl(p, body, paint, { from: -1.472, to: -1.072, top: line([-1.48, 1.118], [-1.44, 1.16], [-1.33, 1.21], [-1.18, 1.232], [-1.06, 1.205]), low: line([-1.48, .962], [-1.42, .938], [-1.25, .92], [-1.06, .932]), wide: line([-1.48, .25], [-1.4, .282], [-1.25, .294], [-1.06, .286]), edges: [1.02, .4, 1.135, .36], split: line([-1.48, 1.0], [-1.4, .984], [-1.25, .972], [-1.06, .975]), crown: .012, round: .026 }, { n: 22 });
  const lid = (at: typeof trunk, z: number, x: number, reach: number) => { if (!far) p.skin(body, 'soot', steps(p.count(24, 12, 3), -reach, reach), [0, 1], (u, v) => c(x + u, at(u, z, -1) - .0016, z + .003 * (v - .5)), [0, 0, 1]); };
  lid(trunk, 1.062, 0, .245); inlay(p, body, 'lamp_tail', trunk, [[-.23, 1.086], [0, 1.086], [.23, 1.086]], [[-.23, 1.103], [0, 1.103], [.23, 1.103]], { way: -1, both: false, off: .004, n: 18 }); inlay(p, body, 'lamp_brake', trunk, [[-.1, 1.091], [.1, 1.091]], [[-.1, 1.098], [.1, 1.098]], { way: -1, both: false, off: .007, n: 6 });
  if (!far) {
    inlay(p, body, bright, trunk, [[-.127, 1.004], [.127, 1.004]], [[-.14, 1.05], [.14, 1.05]], { way: -1, both: false, off: .003, n: 12 });
    inlay(p, body, paint, trunk, [[-.099, 1.009], [.099, 1.009]], [[-.104, 1.045], [.104, 1.045]],
      { way: -1, both: false, off: .005, n: 12, uv: (q, u, v) => label(q, u, 1 - v) });
    inlay(p, body, bright, nose, [[.055, .867], [.178, .881], [.3, .925], [.348, .936]],
      [[.058, .873], [.177, .888], [.301, .931], [.348, .942]], { off: .01, n: 18 });
  }
  const wide = line([-1.46, .08], [-1.36, .112], [-1.18, .128], [-.9, .127], [-.7, .098], [-.53, .03]), box = cowl(p, body, paint, { from: -1.448, to: -.542, top: line([-1.46, .75], [-1.36, .796], [-1.18, .826], [-.95, .838], [-.75, .815], [-.62, .75], [-.53, .672]), low: line([-1.46, .575], [-1.38, .5], [-1.24, .436], [-1.05, .418], [-.84, .432], [-.66, .52], [-.53, .64]), wide, edges: [.64, .28, .705, .42], split: line([-1.448, .612], [-1.38, .54], [-1.24, .5], [-.8, .515], [-.66, .565], [-.54, .66]), x: .335, crown: .01, round: .024 }, { n: 30 });
  const flat = (y: number, z: number) => .335 + wide(y) - .42 * max(0, z - .705) - .28 * max(0, .64 - z);
  inlay(p, body, 'lamp_tail', box, [[-.075, .728], [.02, .712], [.092, .69]], [[-.07, .75], [.02, .735], [.086, .712]], { way: -1, off: .004, x: .335, n: 8 }); inlay(p, body, 'lamp_indicator', box, [[-.072, .706], [.02, .69], [.09, .669]], [[-.073, .72], [.02, .704], [.092, .683]], { way: -1, off: .004, x: .335, n: 8 });
  for (const s of sides) { pipe(p, body, paint, steps(8, -1.3, -.68).map(y => c(s * (flat(y, .672) + .001), y, .672 + .015 * (y + 1))), .0042, p.count(24, 12, 4), 6, gold); if (!far) { pipe(p, body, 'soot', steps(10, -1.36, -.64).map(y => { const z = .752 + .06 * (y + 1); return c(s * (flat(y, z) - .0008), y, z); }), .0022, 24, 5); p.box(body, bright, c(s * (flat(-1.02, .778) + .002), -1.02, .778), [.008, .013, .1], .002); }
    const x = (y: number, z: number) => s * (flat(y, z) + .0045), y0 = s > 0 ? -1.1 : -.88, y1 = s > 0 ? -.88 : -1.1; p.skin(body, paint, steps(p.count(8, 4, 1)), [0, .5, 1], (u, v) => { const y = y0 + (y1 - y0) * u, z = .65 - .125 * v; return c(x(y, z), y, z); }, [s, -.2, 0], board); }
  hull(p, body, 'soot', [-1.33, -.56], { wide: line([-1.33, .15], [-.9, .205], [-.56, .185]), top: line([-1.33, .84], [-.95, .85], [-.56, .79]), belt: line([-1, .74]), low: line([-1.33, .66], [-1.1, .68], [-.56, .62]), nt: 4, nb: 4 }, { n: [14, 24] }); p.box(body, 'soot', c(0, -1.1, .89), [.2, .07, .32], r(.01));
  sheet(p, body, 'soot', arch(-.85, .325, .362, 100, 178), .118, .02); plate(p, body, c(0, -1.352, .6), [.19, 0, 0], [0, .125, .028], board); if (!far) p.box(body, 'soot', c(0, -1.325, .64), [.17, .12, .04], .006);
  // The guard in front: a flat back, a sharp shoulder, a lip over the legs.
  sheet(p, fork, paint, arch(.85, .32, .354, 38, 160), line([0, .06], [.2, .094], [.55, .109], [.85, .102], [1, .088]), .014, blue, { power: 8, cap: .05 }); for (const s of sides) p.skin(fork, paint, steps(p.count(24, 12, 5), 42, 158), [0, 1], (a, v) => { const q = a * PI / 180, w = line([38, .064], [62, .094], [105, .109], [140, .102], [160, .088])(a), R = .342 - .036 * v; return c(s * (w + .002 + .004 * v), .85 + R * cos(q), .32 + R * sin(q)); }, [s, .1, 0], white);
});
