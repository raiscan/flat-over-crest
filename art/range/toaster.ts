/** A grand prix racer of its time, 1997: half a litre in four cylinders, no lamps to speak of, no patience at all. A nose like a wedge, two pipes low on the right and two under the tail. */
import { type V, type UV, X, Z, plus, sub, steps } from './press.ts';
import { all, arch, axes, beam, block, c, flank, hull, line, louvre, peg, racer, sheet, silencer, visor } from './bodywork.ts';
import { arm, bars, blue, board, body, bright, clocks, crosser, cycle, dark, drive, flow, fork, paint, pipe, saddle, screw, sides, type Make } from './motorcycle.ts';

const { sin, cos, PI, abs, min, max, sqrt } = Math, head: V = c(0, .92, .778), tail: V = c(0, -.972, 1.044);
const make: Make = { ...crosser, helmets: ['race', 'sport'], rims: [.2159, .2159], wires: false, blocks: [0, 28, .004, .036], cast: [3, .03], discs: { front: .16, rear: .105, two: true }, legs: [.106, .5, .0205, .0275, 'gilt'], top: .86, lead: .02, bend: false, stand: .24, clothes: 'rally', mate: 'gown', block: [.6, .34], rim: { base: [.05, .05, .053], metallic: .6, roughness: .4 }, still: true,
  shade: [[.134, .87, .148], [-.32, .809, .096], [.068, .414, .175], [.482, .645, .161]],
  own: { alloy: { base: [.58, .58, .57], roughness: .36, metallic: .88 }, gilt: { base: [.68, .44, .11], roughness: .3, metallic: .9 }, soot: { base: [.026, .026, .028], roughness: .45, metallic: .3 }, steel: { base: [.4, .385, .37], roughness: .3, metallic: .95 }, carbon: { base: [.035, .035, .038], roughness: .32, clearcoat: .6 } } };
// The same places as in bike_print.py.
const side = flank(-.49, .98, .99, .28), on = (back: number, front: number, top: number, k: number, u: [number, number], v: number) => (s: number): UV => ([, y, z]) => [u[s > 0 ? 0 : 1] + (s > 0 ? -z - back : front + z) * k, v + (top - y) * k], tank = on(-.13, .355, 1.02, .98, [.01, .51], .525), blade = on(-.97, -.435, 1.07, .43, [.52, .76], .397);
await cycle('toaster', make, head, tail, p => {
  const fine = !p.lod, far = p.lod === 2, n = p.count(40, 20, 9), k = p.count(16, 9, 5);
  // The fairing: slim, a wedge from the bars forward, cut away for arms and knees.
  const shape = { wide: line([-.47, .095], [-.15, .165], [.15, .186], [.42, .196], [.62, .172], [.8, .12], [.96, .04]), top: line([-.47, .285], [-.2, .47], [.05, .7], [.28, .895], [.5, .982], [.7, .936], [.85, .86], [.96, .792]), belt: line([-.47, .21], [.1, .42], [.45, .74], [.7, .792], [.96, .762]), low: line([-.47, .15], [-.2, .128], [0, .124], [.2, .15], [.3, .215], [.48, .56], [.64, .69], [.8, .722], [.96, .738]), nt: 2.15, nb: 2.35, cap: [.02, .1] as [number, number] };
  hull(p, body, paint, [-.47, .96], shape, { sided: side, starts: line([0, .46], [.5, .44], [.72, .2], [.95, -.2], [1.1, -.46], [PI, -.47]), n: [50, 56], lining: 'soot' });
  // Whatever lies flat on it has to know where its skin is.
  const at = (y: number) => { const e = max(.05, sqrt(1 - max(0, 1 - (.96 - y) / .1) ** 2)), b = shape.belt(y); return { w: shape.wide(y) * e, b, up: (shape.top(y) - b) * e, down: (b - shape.low(y)) * e }; };
  const across = (y: number, z: number) => { const a = at(y), above = z > a.b, q = above ? 2.15 : 2.35; return a.w * (1 - min(1, abs(z - a.b) / (above ? a.up : a.down)) ** q) ** (1 / q); }, over = (x: number, y: number) => { const a = at(y); return a.b + a.up * (1 - min(1, abs(x) / a.w) ** 2.15) ** (1 / 2.15); };
  /** four corners on its side, ahead and up: rear low, front low, front high, rear high */
  const patch = (s: number, m: string, q: number[][], off: number, uv?: UV) => { const place = (u: number, v: number): V => { const a = [0, 1].map(j => (q[0][j] * (1 - u) + q[1][j] * u) * v + (q[3][j] * (1 - u) + q[2][j] * u) * (1 - v)); return c(s * (across(a[0], a[1]) + off), a[0], a[1]); };
    p.skin(body, m, steps(p.count(8, 4, 1)), steps(p.count(8, 4, 1)), place, [s, .15, 0], uv && ((o, u, v) => uv(o, s > 0 ? u : 1 - u, v))); };
  for (const s of sides) {
    patch(s, paint, [[.15, .612], [.378, .692], [.405, .845], [.232, .782]], .0035, board);
    for (const a of [.153, .238]) louvre(p, s, across, [a, .305], [a + .07, .554], .044, 'carbon');
    if (fine) {
      // Two-piece fairing. The lower half unclips in the pits.
      const point = (a: number, h: number, d = .002) => c(s * (across(a, h) + d), a, h);
      pipe(p, body, 'carbon', steps(16, -.28, .507).map(a => point(a, shape.low(a) + .117)), .0028, 24, 5);
      for (const [a, h] of [[-.174, .265], [.012, .254], [.316, .37], [.458, .626], [.381, .595], [.569, .803]]) screw(p, body, point(a, h), [s, 0, 0], .0065);
    }
  }
  p.skin(body, paint, steps(p.count(10, 5, 1), -1, 1), steps(p.count(8, 4, 1)), (u, v) => { const y = .925 - .145 * (1 - v), x = u * min(.086, .74 * at(y).w); return c(x, y, over(x, y) + .0026); }, c(0, .5, .86), (o, u, v) => board(o, .5 - .5 * u, v));
  // Two slots for air in the nose, with a small lamp in each: there are night roads.
  for (const s of sides) { patch(s, 'soot', [[.84, .757], [.932, .761], [.93, .783], [.844, .79]], .0035); patch(s, 'lamp_head', [[.884, .763], [.925, .765], [.924, .779], [.886, .783]], .005); }
  visor(p, 'glass', 'glass', [[.69, .957, .118, .12, -.05], [.6, 1.022, .128, .12, -.05], [.5, 1.074, .116, .108, -.05], [.44, 1.094, .08, .075, -.05]], undefined, { twice: false }); clocks(p, c(0, .45, 1.03), .036, body); if (!far) p.box(body, 'soot', c(0, .47, .985), [.15, .02, .05], .006, undefined, axes(-.7));
  // A radiator, and behind it four small cylinders in two pairs: one leans forward, one back.
  p.box(body, 'soot', c(0, .405, .47), [.3, .27, .042], far ? 0 : .008, undefined, axes(.16)); if (!far) for (const h of steps(fine ? 15 : 6, -.115, .115)) p.box(body, 'metal_dark', plus(c(0, .4285, .47), axes(.16)[1], h), [.284, .003, .003], 0, undefined, axes(.16));
  block(p, body, 'metal_dark', [[.215, .47], [.24, .36], [.2, .225], [0, .175], [-.18, .19], [-.215, .34], [-.15, .47], [.02, .52]], .125, { r: .02 }); p.lathe(body, 'soot', c(.12, -.06, .33), X, [[0, .078], [.018, .076], [.028, .06], [.032, .001]], n);
  for (const [lean, y] of [[62, .11], [-28, -.04]]) { const a = lean * PI / 180, up: V = [0, cos(a), -sin(a)], f: V[] = [X, up, [0, sin(a), cos(a)]]; for (const x of [-.058, .058]) { const o = c(x, y, .44); p.box(body, 'alloy', plus(o, up, .036), [.102, .066, .11], far ? 0 : .012, undefined, f); if (!far) { p.box(body, 'alloy', plus(o, up, .082), [.098, .024, .106], .009, undefined, f); p.tube(body, dark, plus(o, up, .09), plus(o, up, .115), .008, 7, true); } } }
  // One pipe for each: thin, fat, thin again, and a short dark can at the end.
  const thick = [[0, .0175], [.16, .0195], [.45, .047], [.62, .047], [.9, .0135], [1, .0135]], chamber = (f: number, end: number, long: number, ...way: number[][]) => {
    const w = all(...way), d = sub(w[w.length - 1], w[w.length - 2]), l = Math.hypot(...d); pipe(p, body, 'steel', w, thick.map(([t, r]) => [t, r * f]), p.count(44, 22, 9), p.count(18, 11, 6));
    if (fine) { const path = flow(w, 40); for (const i of [7, 12, 18, 25, 30]) { const r = line(...thick)(i / 40) * f; p.lathe(body, 'steel', path[i], sub(path[i + 1], path[i - 1]), [[-.0022, r * .99], [-.001, r + .0014], [.001, r + .0014], [.0022, r * .99]], 18); } }
    silencer(p, 'carbon', plus(w[w.length - 1], d, .005 / l), d, long, end, { mouth: .0125, neck: .0135 * f, bands: [.06, .94], band: 'alloy', lip: .012 });
  };
  chamber(1, .0245, .2, [.058, .26, .455], [.07, .285, .33], [.11, .19, .185], [.14, -.02, .168], [.15, -.26, .2], [.16, -.47, .268], [.168, -.6, .318]);
  chamber(.92, .0245, .2, [-.058, .26, .455], [-.04, .265, .3], [.03, .13, .19], [.08, -.08, .19], [.12, -.27, .275], [.158, -.45, .372], [.176, -.6, .432]);
  for (const s of sides) chamber(.82, .0225, .165, [s * .058, -.11, .51], [s * .062, -.2, .5], [s * .072, -.29, .58], [s * .078, -.42, .7], [s * .072, -.56, .79], [s * .062, -.69, .838]);
  // The tank: wide shoulders, flat on top for a chin.
  hull(p, body, paint, [-.12, .35], { wide: line([-.12, .08], [-.03, .108], [.08, .146], [.2, .16], [.3, .14], [.35, .105]), top: line([-.12, .862], [-.03, .905], [.07, .975], [.18, 1.004], [.3, .985], [.35, .94]), belt: line([-.12, .835], [.1, .885], [.35, .88]), low: line([-.12, .79], [.05, .74], [.25, .735], [.35, .8]), nt: 3.1, nb: 2.8, cap: [.05, .07] }, { sided: tank, n: [30, 44] });
  p.lathe(body, 'soot', c(0, .215, 1), [0, 1, -.04], [[0, .036], [.007, .036], [.011, .03], [.012, .001]], n); if (fine) for (const a of steps(6, 0, 2 * PI).slice(1)) p.tube(body, bright, c(.029 * cos(a), .215 + .029 * sin(a), 1.008), c(.029 * cos(a), .215 + .029 * sin(a), 1.0145), .0036, 6, true);
  // A thin seat, a tail like a blade. On its hump a flat pad, and a strap to hold on to.
  hull(p, body, 'saddle', [-.48, -.105], { wide: line([-.48, .11], [-.36, .135], [-.22, .122], [-.105, .085]), top: line([-.48, .862], [-.4, .838], [-.28, .828], [-.105, .858]), belt: line([-.48, .81], [-.105, .812]), low: line([-.48, .8], [-.105, .8]), nt: 4, nb: 6, cap: [.02, .03] }, { uv: saddle(.105, .48), n: [20, 28] });
  hull(p, body, paint, [-.965, -.44], { wide: line([-.965, .018], [-.86, .062], [-.66, .098], [-.5, .118], [-.44, .112]), top: line([-.965, 1.062], [-.84, 1.052], [-.66, 1.02], [-.53, .965], [-.44, .885]), belt: line([-.965, 1.045], [-.7, .955], [-.44, .845]), low: line([-.965, 1.022], [-.75, .925], [-.55, .845], [-.44, .8]), nt: 2.7, nb: 2.2, cap: [.04, .02] }, { sided: blade, n: [30, 36] });
  hull(p, body, 'saddle', [-.8, -.56], { wide: line([-.8, .058], [-.68, .08], [-.56, .078]), top: line([-.8, 1.066], [-.68, 1.046], [-.56, 1.002]), belt: line([-.8, 1.04], [-.56, .975]), low: line([-.8, 1.03], [-.56, .96]), nt: 3.6, nb: 5, cap: [.03, .03] }, { uv: saddle(.56, .8), n: [18, 26] });
  if (!far) beam(p, body, 'soot', steps(9, .12, PI - .12).map(a => c(.088 * cos(a), -.69, 1.014 + .043 * sin(a) ** .6)), .0028, .0155, { n: 18, flat: Z }); p.box(body, 'lamp_tail', tail, [.034, .016, .012], .003); p.box(body, 'lamp_brake', plus(tail, Z, .005), [.022, .009, .006]);
  for (const s of sides) { p.tube(body, 'alloy', c(s * .08, -.4, .7), c(s * .138, -.49, .58), .0095, k); pipe(p, body, 'alloy', all([s * .088, -.56, .845], [s * .112, -.545, .74], [s * .138, -.492, .585]), .0095, p.count(8, 4, 2), 8); }
  peg(p, .146, -.49, .59, .064);
  for (const s of sides) p.tube(bars, dark, c(s * .106, .46, .82), c(s * .1, .335, .809), .0115, p.count(10, 6, 4));
  racer(p, .695, .325, .393, .3, [-.2, .395], [.232, .821, -.285]); drive(p, [.385, .1], [.325, .695], .036, .098, -.108); sheet(p, fork, paint, arch(.695, .3, .316, 40, 168), .064, .038, blue); sheet(p, arm, 'carbon', arch(-.695, .325, .343, 46, 112), .08, .026);
});
