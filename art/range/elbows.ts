/** A flat twin for the desert, early eighties: a cylinder sticks out on each side, a tank for four hundred kilometres, one seat, a rack, and a shaft instead of a chain. */
import { type V, X, Y, Z, mul, plus } from './press.ts';
import { lamp } from './open.ts';
import { all, block, c, flank, hull, line, peg, pot, sheet, shaft, silencer, visor } from './bodywork.ts';
import { arm, bars, board, body, bright, clocks, coil, crosser, cycle, dark, filler, gaiter, headlight, paint, pipe, plate, rubber, saddle, screw, sides, white, type Make } from './motorcycle.ts';

const { sin, cos, PI } = Math, head: V = c(0, .487, 1.04), tail: V = c(0, -1.105, .775);
const make: Make = { ...crosser, helmets: ['dune', 'jet'], rims: [.267, .2286], blocks: [.013, 40, .018, .032], legs: [.094, .6, .0195, .0265, bright], lead: .045, discs: { front: .13, rear: 0, solid: true }, stand: .3, clothes: 'wax', mate: 'cross', block: [.5, .74], rim: { base: [.66, .66, .65], metallic: .9, roughness: .34 },
  bend: [[.08, 1.1, -.3], [.2, 1.19, -.272]],
  shade: [[.145, .922, .165], [-.281, .813, .112], [.11, .448, .13], [.131, .426, .101, .228]],
  own: { alloy: { base: [.55, .55, .54], roughness: .42, metallic: .85 }, soot: { base: [.028, .028, .03], roughness: .5, metallic: .3 } } };
const print = flank(-.14, .39, 1.09, .73);
await cycle('elbows', make, head, tail, p => {
  const fine = !p.lod, far = p.lod === 2, n = p.count(28, 14, 8);
  // A tank for four hundred kilometres.
  hull(p, body, paint, [-.135, .385], { wide: line([-.13, .1], [.02, .16], [.16, .188], [.28, .17], [.385, .12]), top: line([-.13, .905], [-.03, .975], [.1, 1.052], [.24, 1.082], [.385, 1.04]), belt: line([-.13, .865], [.1, .9], [.385, .945]), low: line([-.13, .83], [.03, .77], [.18, .76], [.3, .8], [.385, .87]), nt: 2.8, nb: 2.7, cap: [.05, .08] }, { sided: print, n: [28, 40] });
  filler(p, c(0, .16, 1.066), .14, .037);
  // One saddle with ribs across, then a rack like a tea tray.
  hull(p, body, 'saddle', [-.565, -.03], { wide: line([-.56, .118], [-.4, .142], [-.22, .122], [-.08, .092], [-.03, .075]), top: line([-.56, .915], [-.48, .885], [-.33, .858], [-.16, .872], [-.03, .935]), belt: line([-.56, .865], [-.3, .82], [-.03, .885]), low: line([-.56, .835], [-.35, .782], [-.14, .792], [-.03, .855]), nt: 3.4, nb: 5, cap: [.035, .03] }, { uv: saddle(.03, .565) });
  for (const s of sides) { pipe(p, body, dark, all([s * .07, -.52, .82], [s * .118, -.575, .845], [s * .127, -.64, .89], [s * .115, -1.03, .905], [s * .05, -1.045, .905]), .0088, p.count(22, 10, 5), p.count(8, 6, 4)); if (!far) p.tube(body, dark, c(s * .115, -1, .9), c(s * .08, -.93, .82), .0075, 6); }
  p.tube(body, dark, c(-.06, -1.045, .905), c(.06, -1.045, .905), .0088, 8); if (!far) for (const y of [-.66, -.74, -.82, -.9, -.98]) p.tube(body, dark, c(-.122, y, .897), c(.122, y, .897), .0055, 6);
  for (const s of sides) {
    block(p, body, paint, [[-.138, .777], [-.384, .79], [-.406, .708], [-.384, .596], [-.159, .594], [-.135, .638]], .008, { x: s * .111, r: .005, uv: white });
    plate(p, body, plus(c(s * .112, -.27, .688), X, s * .0078), [0, 0, -.205 * s], [0, .148, 0], board);
    for (const a of [-.152, -.385]) screw(p, body, c(s * .119, a, .707), mul(X, s));
  }
  if (fine) for (const s of sides) {
    for (const y of [-.67, -.97]) {
      p.box(body, 'alloy', c(s * .111, y, .899), [.026, .021, .036], .005);
      screw(p, body, c(s * .111, y, .91), Y, .005);
    }
  }
  // The engine: smooth and tall, and one cylinder on each side with a round polished cover.
  block(p, body, 'alloy', [[.255, .57], [.292, .5], [.28, .33], [.235, .262], [.06, .245], [-.045, .275], [-.05, .56], [.03, .605], [.16, .61]], .09, { r: .024 }); block(p, body, 'alloy', [[-.03, .54], [-.03, .285], [-.155, .325], [-.185, .4], [-.15, .52]], .078);
  if (fine) { for (let i = 0; i < 6; i++) p.box(body, dark, c(0, .287, .54 - .026 * i), [.11, .006, .012], .002); for (const s of sides) for (const [y, z] of [[.25, .56], [.26, .3], [-.02, .53], [-.02, .3]]) p.tube(body, dark, c(s * .086, y, z), c(s * .096, y, z), .006, 6, true); }
  for (const s of sides) {
    const y = .125 - .018 * s; if (p.lod < 2) p.tube(body, dark, c(s * .06, y, .42), c(s * .2, y, .42), .052, n, true);
    const q = pot(p, 'alloy', c(s * .104, y, .42), [s, .02, 0], [0, 0, -1], { a: .076, b: .09, n: 10, pitch: .0106, head: 4, lid: .046 });
    p.lathe(body, bright, q.at(q.top - .002), [s, .02, 0], [[0, .06], [.006, .0595], [.01, .052], [.011, .036], [.007, .032], [.007, .001]], n); if (fine) for (const a of [-PI / 2, PI / 2]) p.tube(body, dark, q.at(q.top, .046 * cos(a), .046 * sin(a)), q.at(q.top + .013, .046 * cos(a), .046 * sin(a)), .005, 6, true);
    if (!far) {
      // Cast-in ribs across a darker centre, with a bright nut on each end of the rocker box.
      p.lathe(body, dark, q.at(q.top), [s, .02, 0], [[.005, .034], [.011, .032], [.011, .0001]], n);
      for (const k of [-1, 0, 1]) {
        const half = k ? .024 : .03;
        p.box(body, bright, q.at(q.top + .011, 0, k * .013), [.006, .005, 2 * half]);
      }
      for (const t of sides) screw(p, body, q.at(q.top + .011, t * .046), [s, .02, 0], .006);
    }
    // The pipe comes out ahead, goes under, and both leave on the left.
    const x = (v: number) => s * v; pipe(p, body, bright, s > 0 ? all([x(.215), y + .06, .42], [x(.235), y + .14, .405], [x(.218), y + .16, .315], [x(.15), .11, .222], [x(.122), -.05, .21], [x(.07), -.175, .214], [-.03, -.222, .222], [-.098, -.222, .258], [-.13, -.205, .292])
      : all([x(.215), y + .06, .42], [x(.235), y + .14, .405], [x(.218), y + .16, .315], [x(.15), .11, .222], [x(.125), -.05, .216], [x(.13), -.22, .3], [x(.148), -.36, .455], [x(.155), -.46, .53]), .0195, p.count(44, 22, 11), p.count(13, 8, 5));
    if (!far) { p.lathe(body, 'alloy', c(s * .15, y - .135, .49), [0, .12, 1], [[-.045, .024], [-.03, .026], [.03, .026], [.045, .022]], 14); p.box(body, 'alloy', c(s * .15, y - .135, .465), [.05, .06, .05], .006); pipe(p, body, rubber, all([s * .15, y - .17, .495], [s * .14, y - .235, .515], [s * .08, y - .265, .535]), .025, p.count(10, 5, 0), 10); if (fine) pipe(p, body, rubber, all([s * .15, y - .135, .53], [s * .13, .05, .7], [s * .06, .24, .82]), .0035, 12, 5); }
  }
  silencer(p, 'soot', c(-.152, -.42, .505), c(-.03, -1, .36), .43, .05, { mouth: .018, bands: [.5] });
  // Two loops round the engine, and one arm on the right with the shaft inside.
  pipe(p, body, dark, all([0, .33, .95], [0, .1, .895], [0, -.1, .83]), .022, p.count(8, 4, 2), p.count(10, 6, 4));
  for (const s of sides) { pipe(p, body, dark, all([s * .02, .345, .915], [s * .06, .3, .7], [s * .088, .272, .42], [s * .092, .215, .245], [s * .094, -.13, .245], [s * .094, -.18, .38], [s * .09, -.205, .8]), .0155, p.count(28, 14, 7), p.count(9, 6, 4)); pipe(p, body, dark, all([s * .03, -.06, .835], [s * .09, -.205, .8], [s * .092, -.52, .8], [s * .08, -.62, .81]), .0125, p.count(14, 7, 3), p.count(8, 6, 4)); if (!far) p.tube(body, dark, c(s * .092, -.18, .5), c(s * .092, -.47, .785), .0125, 7); }
  shaft(p, arm, 'alloy', c(.1, -.17, .435), c(0, -.7325, .33), .1, .037); p.lathe(arm, rubber, c(.092, -.15, .437), c(0, -1, -.05), [[0, .05], [.01, .055], [.02, .048], [.03, .055], [.04, .048], [.05, .046]], n);
  p.tube(body, dark, c(.122, -.415, .8), c(.126, -.5, .65), .03, p.count(14, 8, 5), true); coil(p, arm, bright, c(.123, -.435, .75), c(.131, -.6, .45), .036, .0068, 8); p.tube(arm, dark, c(.125, -.5, .63), c(.132, -.61, .4), .012, 8); if (!far) p.tube(body, dark, c(.09, -.415, .8), c(.14, -.415, .8), .014, 8, true);
  peg(p, .108, -.125, .312, .08, c(.09, -.13, .25)); peg(p, .105, -.44, .455, .07, c(.092, -.3, .4)); if (fine) { pipe(p, body, 'alloy', all([.12, -.165, .3], [.126, -.05, .285], [.128, .03, .29]), .006, 10, 6); pipe(p, body, 'alloy', all([-.122, -.105, .32], [-.128, -.01, .302], [-.13, .02, .305]), .006, 10, 6); }
  sheet(p, body, 'alloy', all([0, .3, .42], [0, .262, .235], [0, .18, .212], [0, -.02, .222]), .085, .006, undefined, { cap: 0 });
  // Mudguards.
  sheet(p, bars, paint, all([0, 1.09, .806], [0, .98, .842], [0, .83, .868], [0, .69, .868], [0, .55, .836], [0, .47, .775]), .066, .02); sheet(p, body, paint, all([0, -.4, .775], [0, -.6, .796], [0, -.86, .8], [0, -1.02, .765], [0, -1.12, .7]), .082, .03);
  // A lamp in a small cowl with a screen, on the bars.
  hull(p, bars, paint, [.372, .483], { wide: line([.37, .135], [.485, .108]), top: line([.37, 1.163], [.485, 1.15]), belt: line([0, 1.04]), low: line([.37, .942], [.485, .95]), nt: 3, nb: 3, cap: [.008, .035] }, { n: [10, 28] }); headlight(p, bars, head, .076);
  visor(p, bars, 'glass', [[.45, 1.155, .095, .035, -.02], [.42, 1.222, .1, .04, -.02], [.38, 1.285, .08, .035, -.035]]); clocks(p, c(0, .345, 1.24), .04);
  if (!far) p.tube(bars, dark, c(-.16, .315, 1.17), c(.16, .315, 1.17), .0065, 7);
  for (const s of sides) {
    gaiter(p, [s * .094, .6, -.7325 + .045 + .135], [s * .094, .8, -.7325 + .045 + .241], .028, .0265);
    if (!far) { lamp(p, bars, c(s * .185, .43, 1.01), .024, 'lamp_indicator'); p.tube(bars, dark, c(s * .1, .41, 1.01), c(s * .18, .41, 1.01), .006, 6); lamp(p, body, c(s * .155, -1.05, .772), .024, 'lamp_indicator', 1); p.tube(body, dark, c(s * .03, -1.03, .768), c(s * .15, -1.03, .77), .006, 6);
      pipe(p, bars, dark, [[s * .3, 1.21, -.19], [s * .335, 1.3, -.2], [s * .37, 1.36, -.205]], .0045, p.count(8, 4, 0), 6); p.lathe(bars, rubber, [s * .39, 1.41, -.2], Z, [[-.02, .012], [-.01, .046], [.002, .056], [.005, .052]], n); p.lathe(bars, 'mirror', [s * .39, 1.41, -.196], Z, [[0, .051], [0, .0001]], n); }
    if (fine) pipe(p, bars, rubber, [[s * .28, 1.2, -.2], [s * .16, 1.17, -.33], [s * .06, 1.05, -.36], [s * .04, .93, -.32]], .004, 16, 6);
  }
  p.box(body, 'soot', plus(tail, Z, -.02), [.115, .075, .05], far ? 0 : .012); p.box(body, 'lamp_tail', tail, [.1, .06, .03], fine ? .011 : 0); p.box(body, 'lamp_brake', plus(tail, Z, .014), [.07, .036, .008]);
  plate(p, body, c(0, -1.14, .665), [.172, 0, 0], [0, .118, .042], board);
});
