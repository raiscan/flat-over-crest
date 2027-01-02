/** An American dream built at home, early seventies: two metres of fork, no springs behind, hands in the air. Seat and backrest are one striped deckchair. */
import { type V, type UV, X, Y, Z, plus, mul, sub, steps } from './press.ts';
import { bolt, brushed, headlight, stoplight, oak, shedPrint } from './shed_fittings.ts';
import { all, arch, beam, block, c, flank, hull, line, sheet, vee } from './bodywork.ts';
import { bars, blue, gold, white, fork, body, bright, clocks, crosser, cycle, dark, drive, flow, pipe, plate, board, rubber, sides, paint, type Make } from './motorcycle.ts';

const { sin, cos, PI } = Math, head: V = c(0, .3, 1.205), tail: V = c(0, -1.52, .46), wood = 'wood';
const make: Make = { ...crosser, helmets: ['jet', 'club'], rims: [.267, .2032], blocks: [0, 28, .006, .036], legs: [.078, .5, .0215, .0165, bright], top: 1.225, discs: { front: 0, rear: 0 }, stand: .2, clothes: 'wax', mate: 'tweed', block: [.42, .3], rim: { base: [.74, .74, .73], metallic: .95, roughness: .2 },
  bend: [[.055, 1.15, -.03], [.1, 1.2, -.035], [.185, 1.45, .16], [.225, 1.53, .28]],
  shade: [[-.21, 1.003, .091], [-.235, .432, .112], [-.113, .668, .085], [-.36, .677, .088]],
  own: { alloy: { base: [.261, .258, .244], roughness: .32, metallic: .78 }, wood: oak, fringe: { base: [.62, .075, .03], roughness: .6 }, soot: { base: [.028, .028, .03], roughness: .5, metallic: .3 } } };
/** the canvas: stripes across */
const canvas: UV = ([x, , z]) => [.52 + .46 * (x + .196) / .392, .399 + .103 * (z - .3) / 1.06];
const timber: UV = ([x, y, z], a) => [.068 + .489 * z + .164 * y, .42 + .361 * cos(a) + .44 * Math.abs(x)];
await cycle('longweekend', make, head, tail, p => {
  const fine = !p.lod, far = p.lod === 2, n = p.count(30, 15, 8), chair = 'chair';
  // A tank like a peanut, on the tube that slopes down to the back.
  const along = (s: number) => -.17 + .87 * s, high = (rows: number[][], f = 1): number[][] => rows.map(([s, h]) => [along(s), .985 + .492 * s + 1.12 * h * f]);
  hull(p, body, paint, [along(-.215), along(.205)], { wide: line(...[[-.215, .048], [-.1, .088], [.04, .11], [.14, .1], [.205, .072]].map(([s, w]) => [along(s), w])), top: line(...high([[-.215, .052], [-.08, .1], [.06, .12], [.205, .08]])), belt: line(...high([[-.215, .013], [.205, .017]])), low: line(...high([[-.215, -.028], [0, -.06], [.205, -.03]])), nt: 2.2, nb: 2.6, cap: [.06, .07] },
    { sided: flank(-.37, .02, 1.2, .69), n: [30, 36] }); p.lathe(body, bright, c(0, -.15, 1.128), [0, .87, .49], [[-.005, .027], [.008, .026], [.013, .02], [.014, .001]], n);
  // The V, and two pipes that climb into the sky.
  const [front, rear] = vee(p, -.235, .345, { a: .074, n: 8, pitch: .0122, reach: .128, cover: .088, half: .066, lid: dark });
  p.lathe(body, bright, c(.1, -.235, .6), X, [[-.04, .03], [.012, .03], [.014, .088], [.02, .093], [.046, .093], [.054, .086], [.06, .02], [.061, .001]], n); if (!far) p.box(body, 'alloy', c(.06, -.235, .59), [.09, .055, .06], .006);
  [front, rear].forEach((q, lane) => {
    const s = lane ? -1 : 1, from = q.at(q.head, 0, 0), a = -from[2], u = from[1];
    if (fine) {
      // Ceramic plugs and braided leads run back under the tank.
      const at = q.at(q.head, -.066);
      p.lathe(body, bright, at, mul(X, -1), [[0, .015], [.02, .014], [.024, .01]], 8);
      p.lathe(body, paint, at, mul(X, -1), [[.022, .011], [.049, .01], [.052, .006]], 10, white);
      pipe(p, body, 'fringe', [plus(at, X, -.05), c(-.123, a, u + .073), c(-.067, -.203, .793), c(-.024, -.207, .89)], .005, 15, 6);
      for (const z of [-.041, .041]) bolt(p, body, q.at(q.top - .026, -.066, z), mul(X, -1), .006);
      const elbow = c(.179, -1.597, .73 + .078 * lane);
      p.lathe(body, 'brass', elbow, [.02, .7, .72], [[0, .0275], [0, .0315], [.003, .0325], [.016, .0325], [.019, .0315], [.019, .0275]], 15);
    }
    pipe(p, body, bright, all([.02, a + s * .07, u], [.05, a + s * .125, u - .035], [.12, a + s * .14 - .02 * lane, u - .15], [.155, -.15 - .15 * lane, .27 + .07 * lane], [.16, -.42, .222 + .072 * lane], [.162, -.8, .222 + .072 * lane], [.166, -1.05, .27 + .072 * lane], [.172, -1.36, .5 + .074 * lane], [.18, -1.66, .79 + .078 * lane]), [[0, .0195], [.3, .0195], [.36, .025], [1, .028]], p.count(60, 30, 14), p.count(15, 9, 5));
    p.lathe(body, 'soot', c(.18, -1.655, .785 + .078 * lane), [.02, .7, .72], [[0, .0265], [0, .0001]], p.count(15, 9, 5));
  });
  // The frame, in the colour of the tank.
  const tube = (r: number, bits: number, ...w: number[][]) => pipe(p, body, paint, all(...w), r, p.count(bits, Math.ceil(bits / 2), Math.ceil(bits / 4)), p.count(11, 7, 4), blue);
  tube(.0175, 14, [0, .07, 1.1], [0, -.2, .925], [0, -.5, .7], [0, -.56, .52]); p.tube(body, paint, c(0, .148, 1.035), c(0, .03, 1.13), .031, n);
  for (const s of sides) {
    tube(.0145, 26, [s * .012, .13, 1.04], [s * .055, .085, .72], [s * .095, .03, .36], [s * .1, -.04, .215], [s * .1, -.48, .205], [s * .098, -.62, .235], [s * .105, -1.15, .33]); tube(.0135, 10, [s * .018, -.5, .69], [s * .085, -.62, .6], [s * .105, -1.14, .345]);
    p.tube(body, bright, c(s * .1, -1.17, .33), c(s * .134, -1.17, .33), .019, 12, true);
    pipe(p, body, bright, all([s * .11, -1.17, .34], [s * .205, -1.13, .5], [s * .212, -1.115, .57]), .0085, p.count(8, 4, 2), 7); pipe(p, body, bright, all([s * .095, -.33, .22], [s * .21, -.312, .34], [s * .215, -.302, .5]), .0085, p.count(8, 4, 2), 7);
    // Feet a long way ahead.
    pipe(p, body, bright, all([s * .095, .025, .33], [s * .16, .09, .345], [s * .28, .1, .345]), .011, p.count(8, 4, 2), 8); p.tube(body, rubber, c(s * .19, .1, .345), c(s * .285, .1, .345), .018, p.count(12, 7, 5), true); if (!far) pipe(p, body, bright, all([s * .15, .08, .34], [s * .165, .15, .395], [s * .175, .175, .43]), .007, 8, 6);
  }
  // Two plates hold the fork.
  for (const [a, u] of [[.226, 1.11], [.105, 1.207]]) { const mid = c(0, a - .03, u - .03); p.box(bars, bright, mid, [.21, .03, .125], far ? 0 : .012, undefined, [X, [0, cos(.89), sin(.89)], [0, -sin(.89), cos(.89)]]); }
  // Spun collars and painted lower sliders. The rod telescopes inside the crown with the fork travel.
  for (const s of sides) {
    const foot = c(s * .078, 1.17, .345), up: V = [0, cos(.89), sin(.89)];
    p.lathe(fork, paint, foot, up, [[-.032, .023], [-.004, .033], [.076, .033], [.098, .031], [.324, .028], [.368, .026]], n, blue);
    if (!far) {
      p.lathe(fork, bright, foot, up, [[.342, .03], [.351, .032], [.372, .032], [.382, .023]], n);
      p.lathe(fork, dark, foot, up, [[.377, .027], [.393, .027], [.397, .022]], n);
      p.lathe(fork, paint, foot, up, [[.221, .03], [.309, .029]], n, white);
      for (const a of [.231, .278]) p.lathe(fork, paint, foot, up, [[a, .031], [a + .018, .031]], n, gold);
      bolt(p, fork, plus(foot, X, s * .035), mul(X, s), .016);
    }
    if (fine) for (const t of [1.155, 1.324]) {
      const top = plus(foot, up, t);
      p.lathe(bars, dark, top, up, [[0, .024], [.056, .024]], 14);
      p.lathe(bars, 'brass', top, up, [[.005, .025], [.017, .025]], 14);
    }
  }
  // Oil in a drum, the cover of the first chain, the second chain.
  p.lathe(body, bright, c(-.078, -.475, .455), X, [[0, .001], [0, .07], [.012, .086], [.028, .09], [.128, .09], [.144, .086], [.156, .07], [.156, .001]], n); if (!far) for (const x of [-.03, .03]) p.lathe(body, dark, c(x, -.475, .455), X, [[-.004, .0903], [0, .092], [.004, .0903]], n);
  const oval = steps(12, 0, 2 * PI).slice(1).map(a => [-.355 + .137 * Math.sign(cos(a)) + .088 * cos(a), .345 + .088 * sin(a)]); block(p, body, 'soot', oval, .032, { x: -.112, r: .018 });
  if (!far) {
    const axis = mul(X, -1);
    block(p, body, bright, oval.map(([z, y]) => [-.355 + (z + .355) * .939, .345 + (y - .345) * .87]), .008, { x: -.142, r: .006, uv: brushed });
    for (const z of [.219, .491]) {
      const face: V = [-.149, .345, z];
      p.lathe(body, dark, face, axis, [[0, .057], [.007, .059], [.011, .053], [.011, .001]], p.count(24, 12, 7));
      p.lathe(body, 'brass', face, axis, [[.011, .049], [.017, .046], [.018, .042]], p.count(24, 12, 7));
      p.lathe(body, bright, face, axis, [[.011, .042], [.017, .035], [.021, .001]], p.count(24, 12, 7));
      bolt(p, body, plus(face, axis, .024), axis, .015, dark);
    }
    if (fine) {
      for (const [z, y] of oval) bolt(p, body, [-.152, .345 + .8 * (y - .345), .355 - (z + .355) * .922], axis, .005);
      for (const y of [.32, .337, .354, .371]) p.tube(body, 'soot', [-.151, y, .292], [-.151, y, .418], .004, 6);
      p.lathe(body, bright, [.154, .6, .235], X, [[0, .052], [.008, .046], [.009, .001]], n, brushed);
      bolt(p, body, [.164, .6, .235], X, .014);
    }
  }
  drive(p, [.345, .465], [.33, 1.17], .04, .1, -.112);
  // The hubs, a round guard behind, one lamp at each end.
  p.lathe('wheel_FR', bright, c(0, 1.17, .345), X, [[-.045, .012], [-.042, .03], [-.024, .026], [.024, .026], [.042, .03], [.045, .012]], p.count(18, 10, 6)); p.lathe('wheel_RR', 'alloy', c(0, -1.17, .33), X, [[-.05, .03], [-.048, .088], [.048, .092], [.052, .06], [.058, .02], [.058, .001]], p.count(26, 14, 7));
  sheet(p, body, paint, arch(-1.17, .33, .362, 78, 174), .086, .04, ([x]) => [.531 + .45 * Math.abs(x) / .086, .455], { power: 3 });
  p.lathe(body, bright, plus(tail, Z, -.03), [0, .2, 1], [[-.03, .001], [-.02, .024], [.012, .036], [.02, .036], [.024, .031]], p.count(18, 10, 6));
  stoplight(p, body, tail, .034);
  p.box(body, bright, c(0, -1.53, .37), [.1, .012, .04], .003); plate(p, body, c(0, -1.565, .352), [.172, 0, 0], [0, .118, .012], board);
  headlight(p, bars, head, .072); p.lathe(bars, bright, plus(head, Z, .055), Z, [[-.05, .063], [-.008, .066], [.01, .056], [.034, .022], [.037, .001]], p.count(20, 12, 8)); p.tube(bars, bright, c(0, .2, 1.13), c(0, .27, 1.19), .012, 8);
  clocks(p, c(0, .02, 1.225), .034);
  // Hands in the air, with streamers.
  for (const s of sides) {
    p.tube(bars, bright, [s * .055, 1.12, -.02], [s * .055, 1.17, -.03], .017, 10, true);
    const end: V = [s * .398, 1.497, .43]; if (!far) for (const k of [-1, 0, 1, 2]) pipe(p, bars, 'fringe', [end, plus(end, [s * (.02 + .006 * k), -.05, .02 + .012 * k]), plus(end, [s * (.012 + .012 * k), -.17 - .01 * k, .05 + .018 * k])], [[0, .003], [1, .0016]], p.count(8, 4, 0), 5);
    if (!far) { pipe(p, bars, bright, [[s * .24, 1.53, .3], [s * .29, 1.6, .3], [s * .32, 1.66, .29]], .0045, p.count(8, 4, 0), 6); p.lathe(bars, rubber, [s * .335, 1.7, .29], Z, [[-.018, .01], [-.008, .036], [.002, .042], [.005, .039]], n); p.lathe(bars, 'mirror', [s * .335, 1.7, .294], Z, [[0, .038], [0, .0001]], n); }
    if (fine) pipe(p, bars, rubber, [[s * .23, 1.52, .3], [s * .19, 1.4, .1], [s * .09, 1.16, .0], [s * .04, .95, .02]], .004, 16, 6);
  }
  if (fine) pipe(p, body, rubber, all([.03, -.26, .9], [.045, -.22, .78], [.075, -.225, .66]), .004, 12, 6);
  // The deckchair: two wooden frames, a strut with notches, and the canvas between them. All of it tips back about the foot in front.
  p.node(chair, c(0, -.62, .52));
  const slat = (a: number[], b: number[], h: number, w: number) => beam(p, chair, wood, all(a, b), h, w, { n: 1, uv: timber });
  for (const s of sides) {
    slat([s * .215, -.3, .505], [s * .215, -1.335, 1.42], .0165, .0125); slat([s * .24, -.32, .77], [s * .24, -1.17, .52], .0165, .011); slat([s * .262, -1, 1.13], [s * .262, -1.11, .575], .013, .0095);
    if (!far) {
      // Stamped hinge straps join the folding rails. They belong to the tilting chair.
      beam(p, chair, bright, all([s * .258, -.554, .671], [s * .258, -.683, .639]), .022, .004, { n: 1, uv: brushed });
      for (const z of [.579, .659]) bolt(p, chair, [s * .265, .666 - (z - .579) * .281, z], mul(X, s), .006, 'brass');
    }
    if (!far) for (const [y, z] of [[-.622, .682], [-1.002, 1.122], [-1.108, .578]]) p.lathe(chair, 'brass', c(s * .262, y, z), mul(X, s), [[-.01, .011], [.012, .011], [.016, .007], [.017, .001]], 12); if (fine) for (const k of [0, 1, 2]) p.box(chair, dark, c(s * .254, -1.02 - .05 * k, .565 + .016 * k), [.012, .02, .008], 0);
  }
  for (const [x, y, z] of [[.232, -.3, .505], [.232, -1.335, 1.42], [.256, -.32, .77], [.262, -1.105, .58]]) p.tube(chair, wood, c(-x, y, z), c(x, y, z), .0125, p.count(11, 7, 4), true);
  const way = flow(all([0, -.322, .785], [0, -.4, .665], [0, -.53, .588], [0, -.7, .598], [0, -.86, .735], [0, -1.06, 1.02], [0, -1.24, 1.285], [0, -1.338, 1.434]), p.count(40, 18, 8)), last = way.length - 1, idx = way.map((_, i) => i);
  const up = (i: number): V => { const d = sub(way[Math.min(last, i + 1)], way[Math.max(0, i - 1)]), l = Math.hypot(...d); return [0, d[2] / l, -d[1] / l]; }, sag = (x: number, i: number, t: number): V => plus(plus(way[i], X, x), up(i), t - .035 * (1 - (x / .2) ** 2) * sin(PI * i / last) ** .7);
  if (fine) for (const s of sides) {
    const hem = idx.map(i => sag(s * .195, i, 0));
    pipe(p, chair, 'fringe', hem, .005, 28, 6);
    for (let i=3; i<last - 1; i+=6) {
      const eye = sag(s * .184, i, .003);
      p.lathe(chair, 'brass', eye, up(i), [[0, .007], [.002, .007], [.002, .004]], 9);
      p.lathe(chair, dark, eye, up(i), [[.001, .004], [.001, .001]], 7);
    }
    p.lathe(chair, 'brass', c(s * .212, -1.335, 1.42), mul(X, s), [[0, .017], [.023, .017], [.027, .009], [.028, .001]], 12);
  }
  for (const f of [1, -1]) p.skin(chair, paint, steps(far ? 11 : 22, -.196, .196), idx, (x, i) => sag(x, i, f * .002), (x, i) => mul(plus(up(i), X, -.35 * x), f), canvas);
});

shedPrint('longweekend');
