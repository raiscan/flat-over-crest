/** A touring bike that somebody decided to race: the big V, a wide low nose, a step in the seat, and two side cases with ribs, corners and straps that look as if they had a ticket. */
import { type V, X, Z, plus, mul, sub, steps } from './press.ts';
import { all, arch, axes, beam, block, c, flank, hull, line, peg, sheet, silencer, vee, visor } from './bodywork.ts';
import { arm, bars, board, body, bright, casing, clocks, coil, crosser, cycle, dark, drive, filler, fork, gold, headlight, hide, label, paint, pipe, plate, rubber, saddle, screw, sides, white, type Make } from './motorcycle.ts';

const { sin, cos, PI } = Math, head: V = c(0, .858, .895), tail: V = c(0, -1.185, .56);
const make: Make = { ...crosser, helmets: ['sport', 'race'], rims: [.2159, .2159], wires: false, blocks: [0, 28, .006, .036], cast: [7, .0125], discs: { front: .165, rear: .115, two: true }, legs: [.108, .52, .0215, .029, 'gilt'], top: .985, lead: .02, stand: .22, clothes: 'rally', mate: 'cross', block: [.56, .5], rim: { base: [.045, .045, .048], metallic: .6, roughness: .42 },
  bend: [[.045, .97, -.478], [.05, 1.07, -.45], [.12, 1.09, -.44], [.2, 1.106, -.425]], still: true,
  shade: [[.128, .9, .15], [.56, .93, .15, .18], [-.345, .821, .154], [.042, .411, .165], [-.82, .651, .169, .25]],
  own: { alloy: { base: [.55, .55, .54], roughness: .4, metallic: .85 }, gilt: { base: [.68, .44, .11], roughness: .3, metallic: .9 }, titan: { base: [.40, .36, .32], roughness: .32, metallic: .9 }, soot: { base: [.026, .026, .028], roughness: .42, metallic: .3 }, scarlet_steel: { base: [.62, .06, .03], roughness: .3, metallic: .1, clearcoat: .7 }, leather: { base: [.22, .095, .036], roughness: .68 } } };
await cycle('carryon', make, head, tail, p => {
  const fine = !p.lod, far = p.lod === 2, n = p.count(30, 15, 8), print = flank(-.17, .82, 1.145, .48);
  // The nose: a low snout over the fork. It is cut back at the top, where the bars stand, and at its foot, where the fork comes out. Two lamps side by side behind one rim, and the number above them.
  const nose = hull(p, body, paint, [.34, .838], { wide: line([.34, .318], [.46, .342], [.6, .326], [.7, .29], [.78, .236], [.838, .185]), top: line([.34, 1.05], [.5, 1.07], [.6, 1.076], [.68, 1.07], [.72, 1.05], [.8, .974], [.838, .945]), belt: line([.34, .945], [.6, .935], [.838, .9]), low: line([.34, .84], [.5, .8], [.66, .79], [.838, .815]), nt: 3.6, nb: 2, cap: [0, .05] },
    { sided: print, n: [26, 44], lining: 'soot', starts: line([0, .53], [.75, .515], [1.25, .4], [PI / 2, .37], [1.9, .4], [PI, .61]) });
  const high = (x: number, ahead: number) => { let a = 0, b = PI / 2; for (let i = 0; i < 24; i++) { const q = (a + b) / 2; if (nose(q, ahead)[0] < x) a = q; else b = q; } return nose(a, ahead)[1]; };
  // The rim is a tin with round ends: its side, its lip, its inside and its floor, by how far back and how wide.
  const eye: V = c(0, .854, .895), rim = (a: number, r: number, back: number): V => plus(eye, [.06 * Math.sign(Math.round(1e3 * cos(a))) + r * cos(a), r * sin(a), back]), round = steps(p.count(40, 20, 12), 0, 2 * PI);
  for (const [z0, r0, z1, r1, out, face] of [[.09, .056, 0, .056, 1, 0], [0, .056, -.006, .053, 1, -.8], [-.006, .053, .016, .05, -1, -.1]]) p.skin(body, 'soot', round, [0, 1], (a, t) => rim(a, r0 + (r1 - r0) * t, z0 + (z1 - z0) * t), a => [out * cos(a), out * sin(a), face], undefined, 1, true);
  p.skin(body, 'soot', round, [1, .001], (a, k) => plus(c(0, .84, .895), sub(rim(a, .051, .014), c(0, .84, .895)), k), [0, 0, -1], undefined, 1, true);
  for (const s of sides) headlight(p, body, plus(eye, [s * .06, 0, .006]), .046, [0, -.05, -1]);
  plate(p, body, c(0, .7765, 1.0125), [-.176, 0, 0], [0, .0875, .0935], board);
  const foot = [.715, .225, .15]; visor(p, 'glass', 'glass', [[foot[0], high(0, foot[0]) - .003, foot[1], foot[2], high(foot[1], foot[0] - foot[2]) - high(0, foot[0])], [.655, 1.14, .24, .14, -.01], [.585, 1.2, .215, .12, -.025], [.535, 1.235, .15, .08, -.035]], undefined, { twice: false });
  if (!far) for (const s of sides) p.tube(body, dark, c(s * .018, .512, .87), c(s * .15, .71, .985), .009, 7); clocks(p, c(0, .535, 1.122), .04, body); p.box(body, 'soot', c(0, .555, 1.085), [.2, .03, .07], fine ? .01 : 0, undefined, axes(-.6));
  // Tank and the racer's seat with its step.
  hull(p, body, paint, [-.165, .425], { wide: line([-.16, .085], [0, .14], [.16, .168], [.3, .15], [.42, .1]), top: line([-.16, .9], [-.02, .965], [.14, 1.018], [.29, 1.028], [.42, .985]), belt: line([-.16, .86], [.42, .92]), low: line([-.16, .82], [.05, .795], [.25, .81], [.42, .88]), nt: 2.35, nb: 3, cap: [.05, .1] }, { sided: print, n: [28, 40] });
  filler(p, c(0, .1, 1.004), .14, .033);
  hull(p, body, 'saddle', [-.67, -.115], { wide: line([-.66, .12], [-.5, .155], [-.32, .14], [-.18, .095], [-.11, .08]), top: line([-.66, 1.02], [-.58, 1.01], [-.52, .93], [-.44, .888], [-.28, .876], [-.12, .925]), belt: line([-.66, .92], [-.3, .84], [-.12, .87]), low: line([-.66, .85], [-.4, .8], [-.12, .845]), nt: 3.8, nb: 5, cap: [.03, .03] }, { uv: saddle(.115, .67), n: [30, 34] });
  p.box(body, 'interior', c(0, -.8, .902), [.19, .05, .2], far ? 0 : .02, hide);
  // The V, its trumpet, and two pipes into one short can.
  const [front, rear] = vee(p, .045, .36, { a: .086, n: 9, pitch: .0122, reach: .142, cover: .098, half: .078, lid: 'soot' });
  const horn = c(.1, .045, .64), wide: V = [1, .06, -.3]; p.box(body, 'alloy', c(.06, .045, .628), [.12, .08, .09], far ? 0 : .01); p.lathe(body, bright, horn, wide, [[0, .03], [.02, .033], [.045, .04], [.07, .058], [.08, .074], [.083, .074], [.076, .054], [.048, .034], [.028, .028], [.02, .001]], n);
  if (!far) {
    p.lathe(body, 'soot', horn, wide, [[.048, .0345], [.04, .019], [.04, .001]], n);
    for (const t of steps(5, 0, 2 * PI).slice(1)) {
      const d = .063 * cos(t), h = .063 * sin(t);
      screw(p, body, plus(horn, [.078 + .3 * d - .06 * h, h + .005, d - .024]), wide, .003);
    }
  }
  pipe(p, body, 'titan', [front.at(front.head, 0, 0), ...all([.03, .33, .56], [.105, .325, .44], [.16, .25, .27], [.17, .1, .235], [.17, -.1, .235], [.17, -.24, .245])], .0245, p.count(46, 23, 11), p.count(14, 8, 5)); pipe(p, body, 'titan', [rear.at(rear.head, 0, 0), ...all([.045, -.185, .56], [.13, -.185, .49], [.172, -.16, .4], [.182, -.145, .305], [.176, -.19, .255], [.172, -.27, .248])], .0245, p.count(34, 17, 8), p.count(14, 8, 5));
  silencer(p, 'soot', c(.176, -.33, .27), c(.05, -1, .3), .34, .066, { mouth: .034, bands: [.05, .95], band: 'titan', neck: .036, lip: .012 });
  block(p, body, 'soot', steps(12, 0, 2 * PI).slice(1).map(a => [-.065 + .137 * Math.sign(cos(a)) + .098 * cos(a), .36 + .098 * sin(a)]), .032, { x: -.122, r: .018 }); if (fine) for (const a of steps(8, 0, 2 * PI).slice(1)) p.tube(body, bright, c(-.15, -.065 + .19 * cos(a), .36 + .08 * sin(a)), c(-.158, -.065 + .19 * cos(a), .36 + .08 * sin(a)), .005, 6, true);
  if (!far) {
    casing(p, c(-.147, .061, .36), .071, .017, 6, 'plug', dark);
    for (const h of [.341, .36, .379]) p.box(body, bright, c(-.155, -.111, h), [.004, .004, .16]);
  }
  hull(p, body, paint, [-.3, .44], { wide: line([-.3, .11], [-.2, .15], [.25, .155], [.44, .12]), top: line([-.3, .215], [-.12, .245], [.18, .262], [.33, .36], [.44, .5]), belt: line([-.3, .2], [.2, .22], [.44, .4]), low: line([-.3, .185], [-.2, .165], [.3, .165], [.4, .23], [.44, .34]), nt: 6, nb: 4, cap: [.02, .02] }, { uv: white, n: [20, 24] });
  p.box(body, 'soot', c(0, -.245, .61), [.21, .24, .144], far ? 0 : .026); if (!far) for (const s of sides) p.lathe(body, bright, c(s * .104, -.245, .66), mul(X, s), [[0, .016], [.01, .016], [.012, .001]], 14);
  // Frame, back arm, one spring leg on each side, a rail behind to hold on to.
  pipe(p, body, dark, all([0, .51, .87], [0, .22, .87], [0, -.1, .82], [0, -.3, .76]), .024, p.count(10, 5, 2), p.count(10, 6, 4));
  for (const s of sides) {
    pipe(p, body, dark, all([s * .022, .5, .8], [s * .085, .4, .55], [s * .115, .32, .3], [s * .115, .225, .205], [s * .115, -.26, .205], [s * .112, -.33, .33], [s * .095, -.33, .785]), .0165, p.count(28, 14, 7), p.count(9, 6, 4)); pipe(p, body, dark, all([s * .02, -.2, .8], [s * .095, -.33, .765], [s * .1, -.62, .8], [s * .095, -1.02, .8], [s * .085, -1.07, .8], [0, -1.078, .8]), .0135, p.count(24, 12, 6), p.count(8, 6, 4));
    beam(p, arm, 'alloy', all([s * .105, -.315, .35], [s * .11, -.44, .352], [s * .132, -.62, .345], [s * .132, -.86, .332]), line([0, .03], [.4, .04], [1, .026]), .015, { n: 14 }); if (!far) p.tube(arm, dark, c(s * .12, -.83, .332), c(s * .158, -.83, .332), .024, 14, true);
    p.tube(body, dark, c(s * .129, -.39, .7), c(s * .136, -.47, .555), .028, p.count(14, 8, 5), true); coil(p, arm, 'scarlet_steel', c(s * .131, -.415, .655), c(s * .144, -.545, .42), .037, .0076, 7);
    if (!far) { p.box(body, 'alloy', c(s * .142, -.27, .41), [.012, .13, .1], .003); for (const [y, z] of [[-.72, .77], [-1.0, .77], [-.72, .56], [-1.0, .54]]) p.tube(body, dark, c(s * .1, y, z + .02), c(s * .185, y, z), .009, 7); for (const y of [-.72, -1.0]) p.tube(body, dark, c(s * .1, y, .8), c(s * .103, y, y < -.8 ? .552 : .572), .008, 7); }
  }
  peg(p, .15, -.27, .412, .08); peg(p, .13, -.5, .52, .07, c(.11, -.38, .5)); drive(p, [.352, .225], [.332, .83], .042, .1, -.128); if (fine) for (const s of sides) pipe(p, body, 'alloy', all([s * .158, -.265, .4], [s * .166, -.18, .385], [s * .168, -.115, .395]), .006, 8, 6);
  sheet(p, fork, paint, arch(.83, .3, .322, 48, 165), .07, .036, undefined, { power: 2.8 }); sheet(p, body, paint, arch(-.83, .332, .372, 50, 168), .118, .05, undefined, { power: 3.4 });
  // The cases. Ribs all the way round, black corners, two straps with a buckle, a handle that lies flat.
  const [y0, y1, z0, z1, x0, x1] = [-1.25, -.6, .455, .865, .17, .365], ym = (y0 + y1) / 2, xm = (x0 + x1) / 2;
  for (const s of sides) {
    const at = (x: number, y: number, z: number): V => c(s * x, y, z + .1 * (y - ym)), tilt = axes(.0997), round = .05, a = (x1 - x0) / 2, b = (y1 - y0) / 2;
    p.box(body, paint, at(xm, ym, (z0 + z1) / 2), [2 * a, z1 - z0, 2 * b], far ? 0 : round, gold, tilt);
    // A bead round the case, by its height and how far it stands out. Only its outer half; the corners are true quarters of a circle.
    const turns = [...[[1, 1, 0], [1, -1, 1], [-1, -1, 2], [-1, 1, 3]].flatMap(([i, j, q]) => steps(p.count(4, 2, 1)).map(t => [i, j, (q + t) * PI / 2])), [1, 1, 2 * PI]];
    const bead = (m: string, z: number, o: number, r: number, uv?: typeof gold) => { const way = (k: number, d: number) => { const [i, j, w] = turns[k]; return at(xm + i * (a - round) + (round + o + d) * sin(w), ym + j * (b - round) + (round + o + d) * cos(w), z); }, out = (k: number): V => [s * sin(turns[k][2]), 0, -cos(turns[k][2])];
      p.skin(body, m, steps(p.count(5, 3, 2), -PI / 2, PI / 2), turns.map((_, k) => k), (u, k) => plus(way(k, r * cos(u)), tilt[1], r * sin(u)), (u, k) => plus(mul(out(k), cos(u)), tilt[1], sin(u)), uv); };
    if (!far) for (let i = 0; i < 8; i += fine ? 1 : 2) bead(paint, z0 + .055 + i * .043, -.004, .0105, gold);
    for (const y of [y0 + .0335, y1 - .0335]) for (const z of [z0 + .0335, z1 - .0335]) p.box(body, rubber, at(x1 - .0335, y, z), [.083, .083, .083], far ? 0 : .03, undefined, tilt);
    if (!far) {
      bead(dark, z1 - .091, 0, .005);
      const tag = at(x1 + .012, ym, z1 - .168);
      p.box(body, 'brass', tag, [.006, .071, .203], .002, undefined, tilt);
      plate(p, body, plus(tag, X, .0038 * s), mul(tilt[2], -.19 * s), mul(tilt[1], .06), label);
      for (const k of sides) screw(p, body, plus(plus(tag, X, s * .003), tilt[2], k * .093), mul(X, s), .0035);
    }
    if (!far) for (const y of [ym - .17, ym + .17]) {
      beam(p, body, 'leather', [[x0 + .03, z1 + .002], [x1 - .05, z1 + .003], [x1 - .015, z1 - .006], [x1 + .004, z1 - .024], [x1 + .0105, z1 - .055], [x1 + .0105, (z0 + z1) / 2], [x1 + .0105, z0 + .01]].map(([x, z]) => at(x, y, z)), .0035, .018, { flat: tilt[2], n: 24, power: .2 }); p.box(body, 'brass', at(x1 + .014, y, (z0 + z1) / 2 + .06), [.01, .042, .054], .002, undefined, tilt);
      if (fine) {
        p.box(body, 'leather', at(x1 + .02, y, (z0 + z1) / 2 + .06), [.003, .029, .041], 0, undefined, tilt);
        for (const h of [.08, .112, .144]) p.lathe(body, 'soot', at(x1 + .0153, y, z0 + h), mul(X, s), [[0, .003], [0, .0001]], 6);
      }
      if (fine) p.tube(body, bright, at(x1 + .021, y - .02, (z0 + z1) / 2 + .06), at(x1 + .021, y + .02, (z0 + z1) / 2 + .06), .0025, 5);
    }
    pipe(p, body, rubber, [at(xm + .02, ym - .08, z1), at(xm + .02, ym - .068, z1 + .014), at(xm + .02, ym, z1 + .018), at(xm + .02, ym + .068, z1 + .014), at(xm + .02, ym + .08, z1)], .008, p.count(14, 7, 3), p.count(8, 5, 4));
    p.tube(bars, dark, [s * .045, .955, -.482], [s * .05, 1.062, -.4525], .0195, p.count(12, 7, 5), true); if (fine) pipe(p, bars, rubber, [[s * .24, 1.1, -.41], [s * .14, 1.09, -.5], [s * .06, .98, -.42]], .004, 14, 6);
  }
  p.box(body, 'soot', plus(tail, Z, -.032), [.13, .05, .07], far ? 0 : .01); p.box(body, 'lamp_tail', tail, [.12, .036, .02], fine ? .009 : 0); p.box(body, 'lamp_brake', plus(tail, Z, .008), [.08, .02, .008]); plate(p, body, c(0, -1.21, .44), [.16, 0, 0], [0, .11, .03], board); if (!far) p.box(body, dark, c(0, -1.183, .475), [.05, .02, .064]);
});
