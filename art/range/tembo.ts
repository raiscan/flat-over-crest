/** The Lighthouse, thirty years on: a tall twin for any road there is. A beak whose line runs on into the tank, two small lamps, large panels behind them, a plate under the engine and a rack at the back. */
import { type V, X, plus, steps } from './press.ts';
import { all, arch, axes, beam, block, c, cowl, flank, hull, inlay, line, louvre, pad, panel, peg, sheet, tablet, visor } from './bodywork.ts';
import { arm, bars, blue, board, body, bright, casing, coil, crosser, cycle, dark, dialTilt, drive, filler, fork, headlight, label, paint, pipe, plate, rubber, saddle, screw, sides, type Make } from './motorcycle.ts';

const { sin, max, min, PI } = Math, head: V = c(0, .738, 1.028), tail: V = c(0, -1.06, .926);
const make: Make = { ...crosser, helmets: ['trail', 'raid'], band: 'accent', rims: [.267, .2286], blocks: [.014, 40, .02, .034], legs: [.112, .73, .0225, .0285, dark], lead: .022, discs: { front: .155, rear: .128, two: true }, stand: .35, clothes: 'rally', mate: 'wax', block: [.6, .78], rim: { base: [.03, .03, .032], metallic: .5, roughness: .4 },
  still: true, bend: [[.03, 1.088, -.344], [.075, 1.092, -.344], [.18, 1.15, -.332]],
  shade: [[.166, .935, .177], [.43, .868, .156, .107], [-.441, .809, .138], [.037, .492, .179]],
  own: { alloy: { base: [.55, .55, .54], roughness: .4, metallic: .85 }, slate: { base: [.075, .077, .082], roughness: .44, metallic: .7 }, grain: { base: [.032, .03, .03], roughness: .74 }, soot: { base: [.024, .024, .026], roughness: .5, metallic: .2 }, scarlet_steel: { base: [.62, .028, .016], roughness: .3, metallic: .1, clearcoat: .7 } } };
const ears = flank(-.12, .65, 1.07, .47), aft = () => ([, y, z]: V): [number, number] => [.53 + (z - .55 * (y - .85) - .25) * .7, .452];
await cycle('tembo', make, head, tail, p => {
  const fine = !p.lod, far = p.lod === 2, n = p.count(28, 14, 8), r = (x: number) => far ? 0 : x;
  // Forehead, one dark glass across it with two lamps behind, and the beak below.
  const face = cowl(p, body, paint, { from: .402, to: .742, top: line([.4, 1.166], [.55, 1.18], [.62, 1.172], [.68, 1.128], [.742, 1.072]), low: line([.4, .912], [.6, .914], [.742, .945]), wide: line([.4, .206], [.56, .205], [.65, .186], [.71, .152], [.742, .112]), edges: [.965, .75, 1.075, .62], split: () => 0, crown: .012, round: .02, open: [.55, .56, .41] }, { n: 24, lining: 'soot', foot: blue });
  inlay(p, body, 'soot', face, [[-.176, 1.0], [-.12, .985], [0, .984], [.12, .985], [.176, 1.0]], [[-.186, 1.074], [-.12, 1.07], [0, 1.066], [.12, 1.07], [.186, 1.074]], { both: false, n: 16 });
  for (const s of sides) { const o = c(s * .108, face(.108, 1.028) + .008, 1.028); headlight(p, body, o, .034); if (!far) { p.lathe(body, dark, plus(o, [0, 0, 1], .012), [0, 0, -1], [[0, .036], [.014, .041], [.019, .036], [.0195, .034]], n); inlay(p, body, 'lamp_head', face, [[s * .05, .9905], [s * .12, .9905], [s * .168, 1.0035]], [[s * .05, .9955], [s * .12, .9955], [s * .165, 1.0085]], { both: false, off: .0016, n: 10 }); } }
  const beak = { from: .54, to: 1.042, top: line([.5, 1.036], [.64, 1.024], [.74, .992], [.9, .953], [1.042, .92]), low: line([.5, .925], [.7, .888], [.86, .891], [1.042, .905]), wide: line([.5, .072], [.68, .084], [.8, .08], [.92, .06], [1.005, .034], [1.042, .013]) };
  cowl(p, body, paint, { ...beak, edges: [.932, .4, .95, .35], split: () => 0, crown: .022, round: .012 }, { n: 22, foot: blue }); cowl(p, body, 'soot', { ...beak, from: .538, to: 1.036, top: line([.5, .934], [.8, .93], [1.04, .912]), low: y => beak.low(y) - .002, wide: y => beak.wide(y) + .0015, edges: [.9, .3, .92, .1], split: () => 0, crown: .004, round: .006 }, { n: 12 });
  visor(p, 'glass', 'glass', [[.56, 1.17, .15, .09, -.02], [.52, 1.27, .172, .1, -.022], [.462, 1.39, .168, .092, -.026], [.424, 1.462, .14, .07, -.034], [.412, 1.482, .105, .045, -.038]], undefined, { twice: false, power: 2.5 }); visor(p, body, 'soot', [[.572, 1.15, .14, .09, -.02], [.545, 1.212, .154, .094, -.022]], undefined, { power: 2.5 });
  if (!far) for (const s of sides) p.tube(body, 'soot', c(s * .07, .5, 1.12), c(s * .07, .505, 1.29), .007, 7, true); p.tube(body, 'soot', c(-.1, .5, 1.27), c(.1, .5, 1.27), .007, 6);
  // The dashboard is one flat screen with two dials on it.
  tablet(p, c(0, .448, 1.23), dialTilt, .2);
  // The tank, and the two panels that lead the air round the knees.
  const tank = { wide: line([-.21, .075], [-.08, .108], [.06, .16], [.2, .196], [.31, .18]), top: line([-.21, .888], [-.1, .945], [.04, 1.03], [.18, 1.078], [.31, 1.062]), belt: line([-.21, .87], [.05, .955], [.31, 1]), low: line([-.21, .845], [-.02, .835], [.12, .8], [.31, .85]), nt: 2.7, nb: 3, cap: [.04, .05] as [number, number] };
  hull(p, body, paint, [-.21, .31], tank, { uv: blue, n: [26, 34] }); pad(p, body, 'grain', tank, -.03, .285, line([-.03, .045], [.285, .078])); filler(p, c(0, .13, 1.066), .31, .037, 'slate');
  const soft = (a: number, b: number, x: number) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, aside = (y: number, z: number) => .176 + .078 * soft(-.06, .42, y) - .1 * max(0, y - .46) - .42 * max(0, z - 1) - .3 * max(0, .76 - z);
  panel(p, body, paint, [[-.075, .94], [.1, 1.008], [.3, 1.052], [.47, 1.052], [.585, 1], [.622, .9], [.585, .765], [.5, .64], [.405, .58], [.315, .612], [.235, .715], [.11, .8], [-.04, .872]], aside, .02, ears, { inside: 'soot' });
  panel(p, body, 'soot', [[.36, .66], [.58, .8], [.6, .95], [.46, 1.02], [.25, .98], [.25, .74]], () => .155, .01);
  for (const s of sides) if (!far) {
    louvre(p, s, aside, [.373, .644], [.483, .708], .024, 'slate');
    louvre(p, s, aside, [.381, .607], [.493, .672], .019, 'slate');
    for (const [a, h] of [[.137, .96], [.481, 1.011], [.566, .827], [.31, .686]]) screw(p, body, c(s * aside(a, h), a, h), [s, 0, 0], .006);
  }
  // Seat for two, side panels, rack.
  hull(p, body, 'saddle', [-.91, -.14], { wide: line([-.905, .115], [-.72, .148], [-.5, .158], [-.33, .142], [-.2, .098], [-.14, .078]), top: line([-.905, .985], [-.78, .968], [-.62, .955], [-.53, .93], [-.47, .888], [-.33, .872], [-.2, .89], [-.14, .915]), belt: line([-.905, .93], [-.55, .86], [-.33, .825], [-.14, .86]), low: line([-.905, .905], [-.6, .84], [-.33, .8], [-.14, .835]), nt: 3.8, nb: 5 }, { uv: saddle(.14, .91), n: [30, 32] });
  panel(p, body, paint, [[-.93, .958], [-.66, .905], [-.42, .85], [-.215, .835], [-.19, .77], [-.29, .69], [-.44, .735], [-.7, .835], [-.93, .915]], (_, z) => .168 - .3 * max(0, .8 - z), .02, aft, { inside: 'soot', corner: .16 });
  hull(p, body, 'soot', [-1.03, -.7], { wide: line([-1.03, .078], [-.7, .15]), top: line([-1.03, .944], [-.88, .95], [-.7, .88]), belt: line([-1.03, .92], [-.7, .85]), low: line([-1.03, .9], [-.88, .85], [-.7, .82]), nt: 5, nb: 5, cap: [.02, .02] }, { n: [10, 20] });
  pipe(p, body, 'alloy', [...all([.12, -.7, .955], [.128, -.79, 1.004], [.127, -.86, 1.0165], [.126, -1.02, 1.02], [.105, -1.058, 1.02]), ...all([-.105, -1.058, 1.02], [-.126, -1.02, 1.02], [-.127, -.86, 1.0165], [-.128, -.79, 1.004], [-.12, -.7, .955])], .0095, p.count(40, 20, 9), p.count(10, 6, 4));
  p.box(body, 'soot', c(0, -.955, 1.026), [.244, .009, .21], r(.004), undefined, axes(.03)); if (fine) for (const x of [-.06, .06]) for (const y of [-1.01, -.955, -.9]) p.box(body, dark, c(x, y, 1.0312 - .03 * (y + .955)), [.068, .002, .018], 0, undefined, axes(.03));
  if (!far) for (const s of sides) p.tube(body, dark, c(s * .1, -.85, .885), c(s * .112, -1, 1.01), .01, 7);
  // Two cylinders side by side, leaning forward a little.
  block(p, body, 'slate', [[.215, .6], [.25, .5], [.235, .37], [.12, .318], [-.13, .322], [-.205, .4], [-.19, .53], [-.09, .61]], .132, { r: .02 });
  for (const s of sides) {
    casing(p, c(s * .12, .075, .452), .1, .063, 9, 'fins', 'slate');
    casing(p, c(s * .12, -.105, .43), .066, .045, 6, 'plug', 'slate');
  }
  const lean = Math.atan(.26), tilt = axes(-lean), q = (x: number, h: number, ahead = 0): V => plus(plus(c(x, .105, .575), tilt[1], h), tilt[2], -ahead);
  p.box(body, 'slate', q(0, .05), [.256, .11, .132], r(.012), undefined, tilt); p.box(body, 'alloy', q(0, .142), [.272, .07, .156], r(.012), undefined, tilt); p.box(body, 'slate', q(0, .202), [.264, .05, .152], r(.018), undefined, tilt); if (!far) { p.box(body, 'alloy', q(0, .178), [.276, .007, .164], .002, undefined, tilt); for (const x of [-.105, -.035, .035, .105]) for (const y of [-.05, .05]) p.tube(body, dark, q(x, .218, y), q(x, .23, y), .0065, 6, true); }
  for (const x of [-.062, .062]) {
    if (!far) { pipe(p, body, rubber, [q(x, .15, -.075), q(x, .165, -.13), q(x, .185, -.175)], .026, 8, p.count(14, 8, 4)); p.box(body, 'slate', q(x, .148, .08), [.08, .068, .012], .003, undefined, tilt); }
    pipe(p, body, bright, [q(x, .146, .078), ...all([x * 1.02, .285, .69], [x, .332, .56], [x * .95, .316, .4], [x * .8 + .012, .25, .322], [x * .35 + .07, .12, .298], [.118, -.04, .306])], .0212, p.count(40, 20, 8), p.count(14, 8, 5));
  }
  pipe(p, body, bright, all([.105, .02, .302], [.128, -.09, .315], [.148, -.2, .375], [.16, -.3, .47], [.17, -.385, .556]), .03, p.count(28, 14, 6), p.count(16, 9, 5));
  // One silencer, high on the right, with a dark cap.
  const d: V = [.0498, .4168, .9076], s0 = c(.17, -.385, .556), can = (h: number) => plus(s0, d, h);
  beam(p, body, 'alloy', [can(-.02), can(.04), can(.1), can(.22), can(.34), can(.385)], line([0, .03], [.18, .048], [.32, .061], [.55, .066], [.85, .063], [1, .057]), line([0, .03], [.18, .04], [.32, .046], [.55, .048], [.85, .046], [1, .04]), { n: 14, power: .62 }); beam(p, body, 'soot', [can(.335), can(.372), can(.405), can(.42)], line([0, .066], [.45, .062], [.85, .052], [1, .044]), line([0, .048], [.45, .044], [.85, .036], [1, .028]), { n: 6, power: .62 });
  p.tube(body, dark, can(.415), can(.446), .021, p.count(16, 9, 5)); p.lathe(body, 'soot', can(.442), d, [[0, .0205], [0, .0001]], p.count(16, 9, 5)); if (!far) p.box(body, 'soot', plus(can(.2), X, .049), [.008, .062, .17], .003, undefined, [X, [0, .9088, -.4173], [0, .4173, .9088]]);
  // The plate below, and the cooler.
  sheet(p, body, 'alloy', all([0, .406, .56], [0, .386, .41], [0, .296, .288], [0, .13, .264], [0, -.19, .27]), .15, .004, undefined, { cap: 0, inside: dark });
  if (!far) for (const s of sides) {
    // The crash hoop follows the bash plate, leaving the small cover and the rider's boot clear.
    pipe(p, body, 'slate', all([s * .128, .07, .302], [s * .19, .12, .327], [s * .213, .242, .418],
      [s * .222, .286, .583], [s * .216, .207, .679], [s * .17, .106, .71]), .0125, p.count(24, 12, 6), 8);
    p.tube(body, 'slate', c(s * .211, .242, .418), c(s * .13, .24, .436), .01, 7);
    if (fine) {
      p.box(body, rubber, c(s * .223, .286, .579), [.038, .064, .038], .01, undefined, axes(.22));
      screw(p, body, c(s * .242, .286, .579), [s, 0, 0], .006);
    }
  }
  for (const s of sides) panel(p, body, 'alloy', [[.386, .44], [.296, .292], [.13, .268], [-.19, .272], [-.17, .33], [.11, .345], [.27, .395]], y => .152 - .1 * max(0, y - .3), .006, undefined, { corner: .12, only: [s] }); if (!far) for (const s of sides) for (const y of [-.1, 0, .1]) p.box(body, 'soot', c(s * .1522, y, .302), [.002, .03, .062], 0, undefined, axes(-.2));
  p.box(body, 'soot', c(0, .398, .69), [.3, .26, .04], r(.006), undefined, axes(.2)); if (fine) for (const z of steps(15, -.112, .112)) p.box(body, 'slate', c(0, .4195 + .2 * z, .69 + z), [.28, .0028, .006], 0, undefined, axes(.2));
  // Frame, back arm, one spring leg.
  for (const s of sides) {
    for (const [g, w] of [[.0175, [[.026, .39, 1], [.105, .24, .93], [.128, -.05, .83], [.12, -.2, .7], [.118, -.215, .44]]], [.0175, [[.024, .42, .93], [.082, .38, .66], [.105, .33, .42], [.108, .24, .33]]], [.0125, [[.115, -.15, .79], [.112, -.42, .8], [.1, -.86, .89]]], [.0125, [[.114, -.205, .6], [.112, -.52, .795]]]] as [number, number[][]][]) pipe(p, body, dark, all(...w.map(([x, y, z]) => [s * x, y, z])), g, p.count(18, 9, 5), p.count(9, 6, 4));
    beam(p, arm, 'alloy', all([s * .088, -.215, .45], [s * .092, -.38, .432], [s * .116, -.56, .378], [s * .116, -.825, .335]), line([0, .026], [.5, .034], [1, .024]), .016, { n: 14 }); if (!far) { p.tube(arm, dark, c(s * .1, -.785, .334), c(s * .146, -.785, .334), .02, 12, true); p.box(arm, dark, c(s * .118, -.84, .334), [.02, .014, .03]); }
    pipe(p, body, 'slate', all([s * .15, -.505, .52], [s * .125, -.48, .6], [s * .113, -.46, .77]), .01, p.count(8, 4, 2), 7); if (!far) panel(p, body, 'slate', [[-.24, .39], [-.145, .39], [-.16, .53], [-.23, .53]], () => .134, .012, undefined, { only: [s] });
  }
  p.box(arm, 'alloy', c(0, -.35, .436), [.184, .05, .066], r(.01)); p.tube(body, bright, c(0, -.29, .775), c(0, -.318, .65), .03, p.count(16, 9, 5), true); coil(p, arm, 'scarlet_steel', c(0, -.292, .74), c(0, -.348, .51), .05, .0095, 7); if (!far) p.tube(arm, dark, c(0, -.32, .66), c(0, -.355, .47), .015, 8); p.tube(body, bright, c(.075, -.262, .742), c(.075, -.29, .62), .026, p.count(14, 8, 4), true);
  drive(p, [.452, .13], [.334, .785], .038, .096, -.118); peg(p, .15, -.17, .413, .08, c(.126, -.19, .44)); peg(p, .155, -.5, .55, .07);
  // A close guard in front, a short one behind.
  sheet(p, fork, 'soot', arch(.785, .3475, .374, 56, 160), .06, .03, undefined, { power: 2.8 }); if (!far) for (const s of sides) p.box(fork, 'soot', c(s * .076, .765, .59), [.006, .13, .07], .002);
  sheet(p, body, 'soot', all([0, -.86, .868], [0, -.96, .872], [0, -1.06, .8], [0, -1.115, .7]), .074, .024, undefined, { power: 2.8, cap: .06 }); plate(p, body, c(0, -1.142, .62), [.18, 0, 0], [0, .125, .035], board); if (!far) p.box(body, 'soot', c(0, -1.124, .69), [.1, .11, .008], .002, undefined, axes(.28));
  p.box(body, 'lamp_tail', tail, [.112, .032, .02], r(.007)); p.box(body, 'lamp_brake', plus(tail, [0, .003, .006]), [.07, .014, .016], r(.004)); for (const s of sides) if (!far) { p.tube(body, 'soot', c(s * .05, -1, .915), c(s * .12, -1.03, .9), .005, 6); p.lathe(body, 'lamp_indicator', c(s * .13, -1.032, .9), [0, 0, 1], [[-.02, .004], [-.012, .012], [.004, .0145], [.012, .01], [.014, .001]], 12); }
  // Shells before the hands, mirrors, cables.
  for (const s of sides) {
    const o: V = [s * .432, 1.13, -.229], at = (f: number, a: number): V => plus(o, [s * (.03 - .25 * f), .006 + a * (.03 + .03 * sin(PI * min(1, f + .12))) + .012 * (1 - f), -(.006 + .092 * sin(PI * min(1, f * 1.15 + .1)) ** .7 - .024 * a * a)]);
    if (!far) { for (const g of [1, -1]) p.skin(bars, 'soot', p.count(12, 6, 3), steps(p.count(6, 3, 2), -1, 1), (u, v) => plus(at(u, v), [0, 0, 1], g < 0 ? .005 : 0), u => [s * g * (.5 - u), .15 * g, -g]); const m: V = [s * .33, 1.315, -.304]; pipe(p, bars, 'soot', [[s * .255, 1.156, -.304], [s * .305, 1.235, -.316], m], .005, 8, 6); p.lathe(bars, 'soot', m, [0, .08, -1], [[-.014, .06], [.004, .063], [.02, .04], [.024, .001]], n); p.lathe(bars, 'mirror', plus(m, [0, 0, 1], .0145), [0, -.08, 1], [[0, .057], [0, .0001]], n); }
    if (fine) { pipe(p, bars, rubber, [[s * .26, 1.14, -.3], [s * .15, 1.13, -.41], [s * .06, 1.05, -.42], [s * .04, .96, -.38]], .004, 16, 6); pipe(p, body, 'alloy', all([s * .158, s > 0 ? -.19 : -.115, s > 0 ? .392 : .418], [s * .18, s > 0 ? -.07 : -.01, s > 0 ? .366 : .4], [s * .184, .03, s > 0 ? .38 : .412]), .006, 8, 6); }
  }
  if (!far) plate(p, body, c(-.1695, -.47, .8), [0, 0, .17], [0, .042, 0], label);
});
