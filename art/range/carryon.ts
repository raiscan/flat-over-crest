/** A touring bike that somebody decided to race: the big V, a wide low nose, a step in the seat, and two side cases with ribs, corners and straps that look as if they had a ticket. */
import { type V, X, Z, plus, mul, steps } from './press.ts';
import { all, arch, axes, beam, block, c, flank, hull, line, peg, sheet, silencer, vee, visor } from './bodywork.ts';
import { arm, bars, board, body, bright, casing, clocks, coil, crosser, cycle, dark, drive, filler, fork, gold, headlight, hide, label, paint, pipe, plate, rubber, saddle, screw, sides, white, type Make } from './motorcycle.ts';

const { sin, cos, PI } = Math, head: V = c(0, .72, .985), tail: V = c(0, -1.185, .56);
const make: Make = { ...crosser, helmets: ['sport', 'race'], rims: [.2159, .2159], wires: false, blocks: [0, 28, .006, .036], cast: [7, .0125], discs: { front: .165, rear: .115, two: true }, legs: [.108, .52, .0215, .029, 'gilt'], top: .985, lead: .02, stand: .22, clothes: 'rally', mate: 'cross', block: [.56, .5], rim: { base: [.045, .045, .048], metallic: .6, roughness: .42 },
  bend: [[.045, .97, -.478], [.05, 1.07, -.45], [.12, 1.09, -.44], [.2, 1.106, -.425]], still: true,
  shade: [[.128, .9, .15], [.497, .97, .167, .201], [-.345, .821, .154], [.042, .411, .165], [-.82, .651, .169, .25]],
  own: { alloy: { base: [.55, .55, .54], roughness: .4, metallic: .85 }, gilt: { base: [.68, .44, .11], roughness: .3, metallic: .9 }, titan: { base: [.40, .36, .32], roughness: .32, metallic: .9 }, soot: { base: [.026, .026, .028], roughness: .42, metallic: .3 }, scarlet_steel: { base: [.62, .06, .03], roughness: .3, metallic: .1, clearcoat: .7 }, leather: { base: [.22, .095, .036], roughness: .68 } } };
await cycle('carryon', make, head, tail, p => {
  const fine = !p.lod, far = p.lod === 2, n = p.count(30, 15, 8), print = flank(-.17, .82, 1.145, .48);
  // The nose: wide, low, open behind, with a plate for the number, one slot for the air and two small lamps.
  hull(p, body, paint, [.335, .805], { wide: line([.335, .402], [.5, .392], [.62, .35], [.72, .27], [.805, .16]), top: line([.335, 1.135], [.6, 1.125], [.72, 1.1], [.805, 1.055]), belt: line([.335, 1.005], [.805, .98]), low: line([.335, .762], [.55, .768], [.72, .8], [.805, .845]), nt: 3, nb: 1.5, cap: [0, .075] }, { sided: print, n: [26, 44], lining: 'soot' });
  plate(p, body, c(0, .8095, .99), [-.176, 0, 0], [0, .128, .012], board); p.box(body, 'soot', c(0, .75, .866), [.24, .04, .06], fine ? .012 : 0, undefined, axes(.5));
  for (const s of sides) headlight(p, body, c(s * .262, .748, .985), .054, [s * .62, .02, -1]);
  visor(p, 'glass', 'glass', [[.70, 1.105, .25, .11, -.01], [.625, 1.178, .262, .12, -.02], [.545, 1.232, .235, .11, -.03], [.5, 1.255, .17, .08, -.04]], undefined, { twice: false }); clocks(p, c(0, .455, 1.188), .04, body); p.box(body, 'soot', c(0, .47, 1.15), [.2, .03, .07], fine ? .01 : 0, undefined, axes(-.6));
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
    if (!far) { p.box(body, 'alloy', c(s * .142, -.27, .41), [.012, .13, .1], .003); for (const [y, z] of [[-.72, .77], [-1.0, .77], [-.72, .56], [-1.0, .54]]) p.tube(body, dark, c(s * .1, y, z + .02), c(s * .185, y, z), .009, 7); }
  }
  peg(p, .15, -.27, .412, .08); peg(p, .13, -.5, .52, .07, c(.11, -.38, .5)); drive(p, [.352, .225], [.332, .83], .042, .1, -.128); if (fine) for (const s of sides) pipe(p, body, 'alloy', all([s * .158, -.265, .4], [s * .166, -.18, .385], [s * .168, -.115, .395]), .006, 8, 6);
  sheet(p, fork, paint, arch(.83, .3, .322, 48, 165), .07, .036, undefined, { power: 2.8 }); sheet(p, body, paint, arch(-.83, .332, .372, 50, 168), .118, .05, undefined, { power: 3.4 });
  // The cases. Ribs all the way round, black corners, two straps with a buckle, a handle that lies flat.
  const [y0, y1, z0, z1, x0, x1] = [-1.25, -.6, .455, .865, .17, .365], ym = (y0 + y1) / 2, xm = (x0 + x1) / 2;
  for (const s of sides) {
    const at = (x: number, y: number, z: number): V => c(s * x, y, z + .1 * (y - ym)), tilt = axes(-.0997), round = .05, a = (x1 - x0) / 2, b = (y1 - y0) / 2;
    p.box(body, paint, at(xm, ym, (z0 + z1) / 2), [2 * a, z1 - z0, 2 * b], far ? 0 : round, gold, tilt);
    const ring = (z: number, o: number): V[] => [[1, 1, 0], [1, -1, 1], [-1, -1, 2], [-1, 1, 3], [1, 1, 4]].flatMap(([i, j, q], k) => (k < 4 ? steps(3, 0, 1) : [0]).map(t => { const w = (q + t) * PI / 2; return at(xm + i * (a - round) + (round + o) * sin(w), ym + j * (b - round) + (round + o) * cos(w), z); }));
    if (!far) for (let i = 0; i < 8; i += fine ? 1 : 2) pipe(p, body, paint, ring(z0 + .055 + i * .043, -.004), .0105, p.count(40, 20, 0), p.count(6, 4, 0), gold);
    for (const y of [y0 + .042, y1 - .042]) for (const z of [z0 + .042, z1 - .042]) p.lathe(body, rubber, at(x1 - .04, y, z), mul(X, s), [[-.05, .001], [-.044, .024], [-.02, .045], [.005, .05], [.028, .042], [.044, .024], [.05, .001]], p.count(16, 9, 5));
    if (!far) {
      pipe(p, body, dark, ring(z1 - .091, .002), .004, p.count(40, 20, 0), 5);
      const tag = at(x1 + .012, ym, z1 - .168);
      p.box(body, 'brass', tag, [.006, .071, .203], .002, undefined, tilt);
      plate(p, body, plus(tag, X, .0038 * s), mul(tilt[2], -.19 * s), mul(tilt[1], .06), label);
      for (const k of sides) screw(p, body, plus(plus(tag, X, s * .003), tilt[2], k * .093), mul(X, s), .0035);
    }
    if (!far) for (const y of [ym - .17, ym + .17]) {
      p.box(body, 'leather', at(x1 + .011, y, (z0 + z1) / 2), [.007, z1 - z0 + .012, .036], .002, undefined, tilt); p.box(body, 'leather', at(xm + .012, y, z1 + .003), [2 * a - .02, .007, .036], .002, undefined, tilt); p.box(body, 'brass', at(x1 + .014, y, (z0 + z1) / 2 + .06), [.01, .042, .054], .002, undefined, tilt);
      if (fine) {
        p.box(body, 'leather', at(x1 + .02, y, (z0 + z1) / 2 + .06), [.003, .029, .041], 0, undefined, tilt);
        for (const h of [.08, .112, .144]) p.lathe(body, 'soot', at(x1 + .0153, y, z0 + h), mul(X, s), [[0, .003], [0, .0001]], 6);
      }
      if (fine) p.tube(body, bright, at(x1 + .021, y - .02, (z0 + z1) / 2 + .06), at(x1 + .021, y + .02, (z0 + z1) / 2 + .06), .0025, 5);
    }
    pipe(p, body, rubber, [at(xm + .02, ym - .08, z1), at(xm + .02, ym - .068, z1 + .014), at(xm + .02, ym, z1 + .018), at(xm + .02, ym + .068, z1 + .014), at(xm + .02, ym + .08, z1)], .008, p.count(14, 7, 3), p.count(8, 5, 4));
    p.tube(bars, dark, [s * .045, .955, -.482], [s * .05, 1.075, -.448], .015, p.count(12, 7, 5), true); if (fine) pipe(p, bars, rubber, [[s * .24, 1.1, -.41], [s * .14, 1.09, -.5], [s * .06, .98, -.42]], .004, 14, 6);
  }
  p.box(body, 'soot', plus(tail, Z, -.012), [.13, .05, .03], far ? 0 : .01); p.box(body, 'lamp_tail', tail, [.12, .036, .02], fine ? .009 : 0); p.box(body, 'lamp_brake', plus(tail, Z, .008), [.08, .02, .008]); plate(p, body, c(0, -1.21, .44), [.16, 0, 0], [0, .11, .03], board); if (!far) p.box(body, dark, c(0, -1.195, .49), [.05, .04, .02]);
});
