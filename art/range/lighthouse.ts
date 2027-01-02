/** A works twin for the long race through the desert, late eighties: sixty litres of petrol, a tall fairing in red and white bands, and one very big lamp. */
import { type V, type UV, X, Y, Z, plus, mul, steps } from './press.ts';
import { lamp } from './open.ts';
import { all, axes, beam, block, c, flank, hull, line, peg, pot, sheet, silencer, visor } from './bodywork.ts';
import { arm, bars, board, body, bright, casing, clocks, coil, crosser, cycle, dark, drive, gaiter, headlight, label, paint, pipe, plate, rubber, saddle, screw, sides, white, type Make } from './motorcycle.ts';

const { sin, cos, PI } = Math, head: V = c(0, .774, 1.195), tail: V = c(0, -.985, .955);
const make: Make = { ...crosser, helmets: ['raid', 'trail'], rims: [.267, .2286], blocks: [.015, 38, .02, .036], legs: [.105, .62, .0215, .0295, bright], lead: .055, discs: { front: .148, rear: .12 }, stand: .36, clothes: 'cross', mate: 'wax', block: [.62, .82], rim: { base: [.72, .47, .12], metallic: .85, roughness: .32 },
  bend: [[.085, 1.19, -.28], [.2, 1.255, -.268]], still: true,
  shade: [[.22, .955, .229], [.58, 1.157, .172], [-.39, .911, .118], [.062, .575, .151]],
  own: { alloy: { base: [.55, .55, .54], roughness: .4, metallic: .85 }, scarlet_steel: { base: [.62, .028, .016], roughness: .3, metallic: .1, clearcoat: .7 }, soot: { base: [.028, .028, .03], roughness: .5, metallic: .3 } } };
/** Bands by height, a little higher in front. bike_print.py paints them. */
const band: UV = ([, y]) => [.45, .01 + (1.43 - y) * .64];
/** white, with one band round the tail */
const stern: UV = ([, , z]) => [.52 + .55 * (z - .2), .45];
await cycle('lighthouse', make, head, tail, p => {
  const fine = !p.lod, far = p.lod === 2, n = p.count(30, 15, 8);
  // The tank, and the tower that stands in front of it.
  hull(p, body, paint, [-.215, .58], { wide: line([-.215, .085], [-.06, .15], [.1, .212], [.3, .232], [.58, .215]), top: line([-.215, 1], [-.06, 1.08], [.1, 1.165], [.27, 1.205], [.58, 1.2]), belt: line([-.215, .96], [.1, .985], [.52, 1.02]),
    low: line([-.215, .915], [-.04, .86], [.1, .725], [.24, .65], [.36, .69], [.46, .8], [.58, .96]), nt: 2.5, nb: 2.8, cap: [.1, .035] }, { sided: flank(-.22, .59, 1.215, .42), n: [34, 40] });
  hull(p, body, paint, [.85, 1.345], { wide: line([.85, .125], [.95, .175], [1.1, .205], [1.25, .205], [1.345, .185]), top: line([.85, .7], [.95, .758], [1.08, .778], [1.2, .765], [1.345, .705]), belt: line([.85, .56], [1.4, .56]), low: line([.85, .4], [1.4, .4]), nt: 2.3, nb: 5, cap: [.05, .012] },
    { uv: band, n: [26, 40], part: [-PI * .8, PI * .8], lining: rubber }, true);
  // One lamp as big as a plate, a stone guard round it, and two slots below for the air.
  headlight(p, body, head, .1); p.lathe(body, bright, plus(head, Z, .03), mul(Z, -1), [[0, .112], [.02, .116], [.034, .112], [.036, .1]], n);
  for (const s of sides) { p.box(body, 'soot', c(s * .072, .764, 1.018), [.092, .05, .03], fine ? .012 : 0, undefined, [[cos(.2), 0, s * sin(.2)], Y, [-s * sin(.2), 0, cos(.2)]]); if (!far) for (const z of [-.012, .012]) p.box(body, bright, c(s * .072, .778, 1.018 + z), [.08, .005, .006], 0, undefined, [[cos(.2), 0, s * sin(.2)], Y, [-s * sin(.2), 0, cos(.2)]]); }
  visor(p, 'glass', 'glass', [[.69, 1.325, .15, .075, 0], [.635, 1.42, .158, .085, -.01], [.56, 1.515, .15, .08, -.015], [.525, 1.55, .11, .05, -.02]], undefined, { twice: false });
  if (fine) {
    // Hoop and spring clips retain the stone screen.
    p.lathe(body, dark, head, [0, 0, -1], [[.006, .109], [.018, .109], [.021, .106], [.021, .102]], n);
    for (const a of steps(4, PI / 4, PI * 2.25).slice(1)) {
      const q = plus(head, [.108 * sin(a), .108 * cos(a), -.018]);
      p.tube(body, bright, plus(q, Z, .026), q, .008, 8);
      screw(p, body, q, [0, 0, -1], .0054);
    }
    for (const s of sides) {
      p.tube(body, 'alloy', c(s * .082, .52, 1.325), c(s * .09, .448, 1.337), .008, 7);
      p.lathe(body, bright, c(s * .089, .45, 1.335), mul(X, s), [[-.007, .014], [.006, .015], [.011, .011], [.011, .0001]], 10);
    }
  }
  // Two clocks and the road book, behind the screen.
  clocks(p, c(0, .475, 1.425), .038, body); const slope = axes(-.98); p.box(body, rubber, c(0, .45, 1.335), [.172, .1, .05], fine ? .01 : 0, undefined, slope); if (!far) p.skin(body, 'dash', 1, 1, (u, v) => plus(plus(plus(c(0, .45, 1.335), slope[2], .0262), X, .15 * (u - .5)), slope[1], .078 * (.5 - v)), slope[2], (_, u, v) => [.01 + .98 * u, .51 + .48 * v]);
  if (!far) for (const s of sides) { p.tube(body, dark, c(s * .06, .5, 1.4), c(s * .12, .56, 1.3), .007, 6); p.lathe(body, rubber, c(s * .098, .12, 1.148), [s * .42, .9, .1], [[-.004, .034], [.013, .034], [.018, .028], [.019, .001]], n); }
  // Saddle on the third tank.
  hull(p, body, 'saddle', [-.865, -.12], { wide: line([-.865, .095], [-.6, .125], [-.35, .12], [-.18, .092], [-.12, .08]), top: line([-.86, 1.018], [-.7, .99], [-.45, .97], [-.25, .982], [-.12, 1.04]), belt: line([-.86, .965], [-.4, .925], [-.12, .985]), low: line([-.86, .93], [-.4, .885], [-.2, .89], [-.12, .96]), nt: 3.6, nb: 5 }, { uv: saddle(.12, .865) });
  const rearTank = hull(p, body, paint, [-.98, -.22], { wide: line([-.98, .078], [-.7, .15], [-.4, .172], [-.22, .13]), top: line([-.98, .985], [-.7, .955], [-.4, .915], [-.22, .905]), belt: line([-.98, .945], [-.5, .85], [-.22, .84]), low: line([-.98, .915], [-.75, .82], [-.5, .745], [-.3, .735], [-.22, .765]), nt: 4, nb: 3, cap: [.03, .05] }, { uv: stern, n: [24, 32] });
  for (const s of sides) { const turn = axes(0).map(a => [a[0] * cos(s * .1) + a[2] * sin(s * .1), a[1], a[2] * cos(s * .1) - a[0] * sin(s * .1)] as V); p.box(body, paint, c(s * .171, -.42, .852), [.012, .15, .205], fine ? .005 : 0, white, turn); plate(p, body, plus(c(s * .171, -.42, .852), turn[0], s * .0068), mul(turn[2], -.176 * s), [0, .128, 0], board);
  }
  // The name follows the taper of the tank. A flat label cuts through the front of it.
  p.skin(body, paint, p.count(6, 3, 2), 2, (u, v) => rearTank(-1.388 - .36 * v, -.54 - .18 * u, .002), [-1, 0, 0], label);
  // Two cylinders in a V on a wide case.
  block(p, body, 'alloy', [[.19, .555], [.215, .45], [.165, .352], [.02, .338], [-.15, .35], [-.19, .45], [-.165, .555], [0, .6]], .098);
  for (const s of sides) {
    casing(p, c(s * .092, -.045, .462), .092, .043, 9, 'fins');
    casing(p, c(s * .092, .11, .452), .066, .032, 6, 'plug');
  }
  for (const [lean, x] of [[33, .012], [-22, -.012]]) { const a = lean * PI / 180, up: V = [0, cos(a), -sin(a)], q = pot(p, 'alloy', plus(c(x, .05, .465), up, .1), up, X, { a: .074, b: .076, n: 8, pitch: .0108, head: 3, lid: .032 });
    if (!far) { p.tube(body, rubber, q.at(q.top, 0, 0), q.at(q.top + .035, 0, 0), .009, 8, true); pipe(p, body, rubber, [q.at(q.top + .03), q.at(q.top + .06, .03), c(.05, .06, .85)], .0036, p.count(10, 5, 0), 5); } }
  if (!far) { p.tube(body, 'alloy', c(0, -.01, .72), c(0, -.02, .82), .03, 12, true); p.box(body, dark, c(0, .392, .69), [.224, .2, .03], fine ? .004 : 0, undefined, axes(.2)); if (fine) for (const i of steps(11, -.09, .09)) p.box(body, 'alloy', c(0, .409 + .2 * i, .69 + i), [.2, .0024, .004], 0, undefined, axes(.2)); }
  // Two into one, low along the right side and up to the tail.
  pipe(p, body, bright, all([.012, .245, .61], [.03, .33, .56], [.085, .335, .45], [.13, .225, .4], [.148, .03, .42], [.15, -.15, .52], [.158, -.3, .665], [.162, -.4, .735]), [[0, .0205], [.86, .0205], [.95, .028], [1, .028]], p.count(48, 24, 12), p.count(14, 8, 5));
  pipe(p, body, bright, all([-.012, -.13, .66], [.05, -.2, .62], [.12, -.21, .57], [.145, -.2, .56]), .0195, p.count(18, 9, 5), p.count(12, 7, 5)); silencer(p, 'alloy', c(.163, -.385, .728), c(.02, -1, .44), .384, .049);
  // Frame and back arm.
  for (const s of sides) {
    for (const [r, w] of [[.016, [[.026, .335, 1.03], [.12, .2, .98], [.13, -.1, .88], [.095, -.215, .74], [.092, -.215, .46]]], [.016, [[.022, .372, .955], [.075, .345, .66], [.082, .285, .385], [.088, .2, .338], [.09, -.14, .345], [.092, -.215, .43]]], [.0125, [[.1, -.205, .8], [.098, -.45, .845], [.07, -.9, .905]]]] as [number, number[][]][]) pipe(p, body, dark, all(...w.map(([x, y, z]) => [s * x, y, z])), r, p.count(20, 10, 5), p.count(9, 6, 4));
    beam(p, arm, 'alloy', all([s * .076, -.205, .465], [s * .078, -.36, .445], [s * .098, -.58, .392], [s * .098, -.83, .347]), line([0, .027], [.6, .026], [1, .02]), .014, { n: 14 }); if (!far) { p.tube(arm, dark, c(s * .09, -.785, .345), c(s * .122, -.785, .345), .021, 14, true); p.box(arm, dark, c(s * .1, -.84, .348), [.02, .012, .03]); }
  }
  p.box(arm, 'alloy', c(0, -.345, .447), [.16, .044, .06], far ? 0 : .01); if (!far) p.tube(arm, dark, c(0, -.33, .47), c(0, -.31, .60), .016, 10); p.tube(body, bright, c(0, -.265, .86), c(0, -.29, .69), .03, p.count(16, 9, 5), true); coil(p, arm, 'scarlet_steel', c(0, -.272, .81), c(0, -.32, .505), .05, .0095, 7);
  sheet(p, body, 'alloy', all([0, .385, .62], [0, .345, .4], [0, .24, .318], [0, -.12, .322], [0, -.17, .345]), .112, .008, undefined, { cap: 0, inside: dark }); drive(p, [.458, .128], [.345, .785], .037, .1, -.112); peg(p, .13, -.17, .43, .08, c(.094, -.205, .45)); peg(p, .11, -.5, .56, .07, c(.09, -.44, .8));
  // High guards for sand.
  sheet(p, bars, paint, all([0, 1.17, .835], [0, 1.05, .88], [0, .89, .912], [0, .74, .915], [0, .6, .885], [0, .52, .815]), .068, .02, white); sheet(p, body, rubber, all([0, -.9, .915], [0, -1.03, .918], [0, -1.15, .88]), .072, .018);
  for (const s of sides) {
    gaiter(p, [s * .105, .62, -.785 + .055 + .144], [s * .105, .86, -.785 + .055 + .271], .031, .0295);
    // Shells before the hands.
    if (!far) { const at = (u: number, v: number): V => c(s * (.462 - .235 * u), .19 + .085 * sin(PI * Math.min(1, u * 1.25 + .12)) ** .7 - .02 * v * v, 1.3 + v * (.036 + .026 * sin(PI * Math.min(1, u + .15)))), out = (f: number) => (u: number): V => [s * f * (.5 - u), .15 * f, -f]; for (const f of [1, -1]) p.skin(bars, paint, p.count(12, 6, 3), steps(p.count(6, 3, 2), -1, 1), (u, v) => plus(at(u, v), Z, f < 0 ? .004 : 0), out(f), white); }
    if (fine) pipe(p, bars, rubber, [[s * .27, 1.27, -.21], [s * .16, 1.27, -.33], [s * .06, 1.16, -.36], [s * .04, 1.05, -.33]], .004, 16, 6);
  }
  if (fine) { pipe(p, body, 'alloy', all([.135, -.05, .4], [.15, .02, .385], [.15, .075, .39]), .007, 10, 7); pipe(p, body, 'alloy', all([-.135, -.09, .41], [-.148, .0, .4], [-.148, .05, .415]), .007, 10, 7); }
  p.box(body, 'soot', plus(tail, Z, -.02), [.12, .05, .06], far ? 0 : .012); p.box(body, 'lamp_tail', tail, [.1, .036, .026], fine ? .01 : 0); p.box(body, 'lamp_brake', plus(tail, Z, .012), [.07, .022, .008]);
});
