/** Six cylinders in a row across a big road bike of the mid seventies, wine red, gold and a great deal of chrome. Three silencers on each side, in three lengths. */
import { type V, X, Z, plus, mul, steps } from './press.ts';
import { lamp } from './open.ts';
import { all, arch, block, c, flank, hull, line, peg, pot, sheet, silencer } from './bodywork.ts';
import { arm, bars, blue, board, body, bright, casing, clocks, crosser, cycle, dark, drive, filler, fork, headlight, label, legs, paint, pipe, plate, rubber, saddle, screw, sides, type Make } from './motorcycle.ts';

const { sin, cos, PI } = Math, head: V = c(0, .575, .941), tail: V = c(0, -.995, .828);
const make: Make = { ...crosser, helmets: ['club', 'jet'], rims: [.2286, .2286], blocks: [0, 28, .006, .036], discs: { front: .15, rear: 0, two: true, solid: true }, legs: [.1, .47, .0275, .019, bright], top: 1.0, lead: .03, stand: .22, clothes: 'wax', mate: 'rally', block: [.5, .6], rim: { base: [.76, .76, .75], metallic: .95, roughness: .18 },
  bend: [[.07, .99, -.365], [.15, 1.045, -.35], [.215, 1.062, -.285]],
  shade: [[.13, .868, .13], [-.346, .811, .11], [.092, .524, .111, .158], [.02, .345, .151, .118]],
  own: { alloy: { base: [.6, .6, .59], roughness: .34, metallic: .88 }, soot: { base: [.028, .028, .03], roughness: .5, metallic: .3 } } };
await cycle('organetto', make, head, tail, p => {
  const fine = !p.lod, far = p.lod === 2, n = p.count(30, 15, 8);
  // Tank, a saddle for two, a short tail.
  hull(p, body, paint, [-.135, .37], { wide: line([-.13, .085], [0, .122], [.12, .148], [.27, .15], [.37, .118]), top: line([-.13, .858], [0, .905], [.14, .958], [.27, .978], [.37, .962]), belt: line([-.13, .83], [.37, .885]), low: line([-.13, .795], [.05, .77], [.24, .775], [.37, .825]), nt: 3.1, nb: 3.8, cap: [.04, .06] }, { sided: flank(-.14, .375, .985, .85), n: [28, 40] });
  filler(p, c(0, .16, .957), .14, .034);
  const top = line([-.8, .888], [-.66, .858], [-.5, .85], [-.42, .838], [-.28, .806], [-.12, .818], [-.02, .872]);
  hull(p, body, 'saddle', [-.805, -.025], { wide: line([-.8, .098], [-.55, .132], [-.3, .138], [-.12, .1], [-.02, .08]), top, belt: line([-.8, .82], [-.3, .77], [-.02, .82]), low: line([-.8, .775], [-.4, .738], [-.12, .745], [-.02, .8]), nt: 3.6, nb: 5, cap: [.035, .03] }, { uv: saddle(.025, .805), n: [30, 34] });
  for (const s of sides) pipe(p, body, bright, all([s * .1, -.05, .815], [s * .118, -.15, .775], [s * .14, -.4, .768], [s * .132, -.7, .796]), .0045, p.count(16, 8, 4), 6);
  hull(p, body, paint, [-.985, -.76], { wide: line([-.985, .08], [-.76, .108]), top: line([-.985, .872], [-.88, .885], [-.76, .868]), belt: line([0, .815]), low: line([-.985, .8], [-.76, .755]), nt: 3, nb: 4, cap: [.05, .01] }, { n: [14, 28] });
  for (const s of sides) { block(p, body, paint, [[-.165, .735], [-.44, .735], [-.425, .59], [-.32, .52], [-.205, .53]], .014, { x: s * .12, r: .011, uv: blue }); plate(p, body, c(s * .1352, -.3, .645), [0, 0, -.17 * s], [0, .115, 0], board);
    if (fine) plate(p, body, c(s * .1352, -.293, .565), [0, 0, -.132 * s], [0, .03, 0], label); }
  // Six in a row, tipped forward a little. The outer ones stick out as far as a knee.
  const a = .2356, up: V = [0, cos(a), -sin(a)], fwd: V = [0, -sin(a), -cos(a)], at = (x: number, h: number, f = 0): V => plus(plus(c(x, .075, .432), up, h), fwd, f), six = steps(5, -.2575, .2575);
  block(p, body, 'alloy', [[.195, .425], [.215, .34], [.17, .245], [.03, .2], [-.12, .215], [-.19, .29], [-.18, .4], [-.06, .445]], .24, { r: .026 });
  for (const s of sides) {
    casing(p, c(s * .235, .07, .33), .082, .063, 6, 'plug');
    casing(p, c(s * .235, -.085, .315), .072, .027, 6, 'fins');
  }
  for (const x of six) pot(p, 'alloy', at(x, .004), up, X, { a: .0485, b: .072, n: 9, pitch: .0118, head: 0, lid: 0 });
  const row = [X, up, mul(fwd, -1)]; p.box(body, 'alloy', at(0, .137), [.612, .058, .158], far ? 0 : .01, undefined, row); if (fine) for (const h of [.118, .13, .142, .154]) p.box(body, 'alloy', at(0, h), [.62, .0028, .166], 0, undefined, row);
  if (fine) for (const x of six) {
    // One bellmouth and brass float-bowl drain per carburettor.
    const mouth = at(x, .118, -.19), intake = mul(fwd, -1);
    p.lathe(body, bright, mouth, intake, [[-.01, .019], [.009, .021], [.025, .032], [.029, .032], [.029, .028], [.015, .018]], 12);
    p.lathe(body, rubber, mouth, intake, [[.016, .02], [.016, .0001]], 12);
    p.lathe(body, 'brass', at(x, .067, -.155), mul(up, -1), [[-.003, .01], [.006, .009], [.007, .0001]], 6);
    for (const f of [-.045, .045]) screw(p, body, at(x, .212, f), up, .005);
  }
  for (const f of [-.043, .043]) { p.lathe(body, bright, at(0, .176, f), X, [[-.318, .001], [-.317, .02], [-.308, .032], [-.295, .036], [.295, .036], [.308, .032], [.317, .02], [.318, .001]], n); if (!far) for (const x of steps(4, -.206, .206)) p.lathe(body, 'alloy', at(x, .176, f), X, [[-.004, .0362], [0, .038], [.004, .0362]], n); }
  if (!far) for (const x of six) { p.tube(body, rubber, at(x, .18), at(x, .245), .0095, 8, true); p.tube(body, rubber, at(x, .124, -.07), at(x, .12, -.12), .021, 10); p.lathe(body, 'alloy', at(x, .118, -.155), fwd, [[-.04, .021], [-.03, .024], [.03, .024], [.04, .019]], 12); p.box(body, 'alloy', at(x, .09, -.155), [.046, .045, .042], .005); if (fine) pipe(p, body, rubber, [at(x, .24), plus(at(x * .7, .27, -.03), [0, 0, 0]), c(x * .35, -.01, .81)], .0036, 8, 5); }
  // Six pipes. On each side the shortest silencer lies on top.
  const cans: [number[], number[], number, number][] = [[[.178, -.215, .235], [.03, -1, .055], .76, .037], [[.196, -.185, .322], [.035, -1, .175], .64, .035], [[.186, -.15, .408], [.04, -1, .33], .52, .033]];
  for (const s of sides) cans.forEach(([o, d, long, r], k) => {
    const x = s * six[5 - k], lane = s * (.262 - .046 * k), from = at(x, .128, .08), A = c(s * o[0], o[1], o[2]), way = c(s * d[0], d[1], d[2]), l = Math.hypot(...way);
    pipe(p, body, bright, [from, plus(from, [0, -.018, -.058]), c(lane * .55 + x * .45, .262 - .01 * k, .42), c(lane * .8 + x * .2, .245 - .022 * k, .27 + .04 * k), c(lane, .13 - .03 * k, .188 + .052 * k), c(lane * .85 + s * o[0] * .15, -.02, .19 + .075 * k), plus(A, way, -.04 / l), plus(A, way, .02 / l)], .0185, p.count(40, 20, 9), p.count(13, 8, 5));
    if (!far) p.lathe(body, 'alloy', from, plus(up, fwd, 9), [[-.004, .019], [-.004, .029], [.008, .029], [.009, .019]], 14); silencer(p, bright, A, way, long, r, { mouth: r * .82, neck: .0195, bands: [.09, .965], lip: .003 });
  });
  // Frame, back arm, spring legs, chain.
  pipe(p, body, dark, all([0, .384, .89], [0, .2, .855], [0, -.1, .765]), .022, p.count(8, 4, 2), p.count(10, 6, 4));
  for (const s of sides) {
    pipe(p, body, dark, all([s * .022, .425, .795], [s * .075, .345, .6], [s * .11, .285, .3], [s * .115, .22, .205], [s * .115, -.14, .205], [s * .112, -.215, .33], [s * .095, -.24, .72]), .0165, p.count(28, 14, 7), p.count(9, 6, 4)); pipe(p, body, dark, all([s * .03, .02, .8], [s * .095, -.17, .745], [s * .1, -.5, .735], [s * .092, -.79, .76]), .0135, p.count(14, 7, 3), p.count(8, 6, 4));
    pipe(p, arm, dark, all([s * .088, -.215, .335], [s * .092, -.42, .335], [s * .096, -.7, .338]), .019, p.count(8, 4, 2), p.count(10, 6, 4)); if (!far) p.tube(arm, dark, c(s * .085, -.73, .338), c(s * .125, -.73, .338), .02, 12, true);
  }
  legs(p, [.122, .735, .47], [.118, .385, .655], .028); drive(p, [.335, .14], [.338, .73], .037, .092, -.108); peg(p, .15, -.14, .327, .08, c(.115, -.19, .29)); peg(p, .13, -.44, .437, .07, c(.1, -.26, .42));
  p.lathe('wheel_RR', 'alloy', c(0, -.73, .338), X, [[-.05, .03], [-.048, .09], [.048, .094], [.052, .06], [.058, .02], [.058, .001]], p.count(26, 14, 7)); if (fine) for (const s of sides) pipe(p, body, 'alloy', all([s * .235, -.16, .31], [s * .254, -.08, .3], [s * .258, -.02, .33]), .006, 8, 6);
  sheet(p, fork, bright, arch(.73, .326, .356, 52, 168), .058, .024); sheet(p, body, bright, arch(-.73, .338, .388, 62, 174), .072, .028);
  // A lamp as wide as a soup plate, two clocks in chrome, low bars, round mirrors.
  headlight(p, bars, head, .092); p.lathe(bars, paint, plus(head, Z, .006), Z, [[0, .0955], [.05, .095], [.092, .084], [.118, .056], [.132, .02], [.133, .001]], n, blue); clocks(p, c(0, .425, 1.1), .044);
  for (const s of sides) {
    if (!far) { p.box(bars, bright, c(s * .102, .5, .925), [.006, .05, .12], .002); lamp(p, bars, c(s * .172, .53, .915), .026, 'lamp_indicator'); p.tube(bars, bright, c(s * .1, .51, .92), c(s * .165, .51, .915), .006, 6); lamp(p, body, c(s * .165, -.96, .8), .026, 'lamp_indicator', 1); p.tube(body, bright, c(s * .08, -.94, .805), c(s * .16, -.94, .8), .006, 6); p.lathe(bars, bright, c(s * .15, .52, .81), [0, 0, -1], [[-.05, .001], [-.045, .026], [-.02, .031], [0, .034], [.004, .03], [-.004, .012], [.002, .001]], 18);
      pipe(p, bars, bright, [[s * .25, 1.06, -.2], [s * .29, 1.16, -.2], [s * .33, 1.225, -.2]], .0046, p.count(8, 4, 0), 6); p.lathe(bars, rubber, [s * .345, 1.27, -.198], Z, [[-.02, .012], [-.01, .046], [.002, .054], [.005, .05]], n); p.lathe(bars, 'mirror', [s * .345, 1.27, -.194], Z, [[0, .049], [0, .0001]], n); }
    if (fine) pipe(p, bars, rubber, [[s * .22, 1.05, -.22], [s * .14, 1.03, -.36], [s * .05, .9, -.34]], .004, 14, 6);
  }
  p.box(body, 'soot', plus(tail, Z, -.018), [.13, .066, .04], far ? 0 : .01); p.box(body, 'lamp_tail', tail, [.116, .052, .026], fine ? .01 : 0); p.box(body, 'lamp_brake', plus(tail, Z, .012), [.08, .03, .008]); plate(p, body, c(0, -1.085, .58), [.172, 0, 0], [0, .118, .032], board); if (!far) p.tube(body, dark, c(0, -1.02, .665), c(0, -1.065, .615), .01, 7);
});
