/** A desert single of the late seventies. Its tank is a camping can with a lid, a wire handle and a wooden grip; a mug swings from the rail behind the saddle. */
import { type V, type UV, X, Y, Z, plus, mul, steps } from './press.ts';
import { lamp, rail } from './open.ts';
import { arm, axes, bars, body, bright, clocks, coil, crosser, cycle, dark, drive, flow, fork, gaiter, gold, guard, hide, legs, pipe, plate, board, ribs, rubber, shell, sides, white, paint, type Make } from './motorcycle.ts';

const { sin, cos, PI } = Math, head: V = [0, 1.006, -.475], tail: V = [0, .662, 1.062];
/** speckled enamel, side on */
const enamel: UV = ([x, y, z]) => [.25 + .6 * z * Math.sign(x || 1), .04 + (1.03 - y) * .6];
const make: Make = { ...crosser, blocks: [.008, 50, .019, .029], legs: [.09, .53, .0255, .0182, bright], drums: [.076, .083], stand: .3, clothes: 'tweed', mate: 'wax', block: [.42, .7], rim: { base: [.62, .62, .61], metallic: .92, roughness: .3 },
  own: { wood: { base: [.36, .19, .075], roughness: .55 }, alloy: { base: [.5, .5, .49], roughness: .42, metallic: .85 }, soot: { base: [.028, .028, .03], roughness: .5, metallic: .3 } } };
await cycle('billycan', make, head, tail, p => {
  const fine = !p.lod, far = p.lod === 2, n = p.count(28, 14, 8);
  // The can. Polished above the seam, blue enamel below it.
  const can = [[-.316, .03, .865, .93], [-.303, .092, .828, .968], [-.27, .13, .8, .998], [-.2, .147, .777, 1.008], [-.1, .145, .766, .988], [-.01, .123, .766, .938], [.07, .1, .774, .9], [.13, .083, .788, .876], [.155, .03, .82, .85]];
  shell(p, body, bright, can, undefined, .72, [-PI * .37, PI * .37]);
  for (const s of sides) shell(p, body, paint, can.map(([z, w, a, b]) => [z, w + .002, a - .002, b + .002]), enamel, .72, s > 0 ? [PI * .365, PI] : [-PI, -PI * .365]);
  for (const s of sides) rail(p, body, bright, .0042, can.slice(1, -1).map(([z, w, a, b]) => [s * (w + .002) * .937, (a + b) / 2 + (b - a) * .264, z]));
  // Lid, wire handle, wooden grip. The handle lies forward against the filler.
  p.node('lid', [0, 1.002, -.055]);
  p.lathe('lid', bright, [0, .966, -.055], [0, .968, .25], [[0, .071], [.012, .073], [.017, .068], [.024, .04], [.026, .001]], n);
  p.lathe('lid', 'wood', [0, .99, -.049], [0, .968, .25], [[0, .009], [.01, .008], [.02, .015], [.03, .014], [.036, .001]], p.count(14, 8, 5));
  p.lathe(body, dark, [0, .962, -.056], [0, .968, .25], [[0, .079], [.01, .077], [.012, .066]], n);
  const loop = (t: number): V => [.154 * cos(t), .905 + .127 * sin(t) ** .85, -.075 - .168 * sin(t)], bow = steps(p.count(26, 14, 8), 0, PI).map(loop);
  rail(p, body, bright, far ? .006 : .0042, bow);
  pipe(p, body, 'wood', [loop(PI * .32), loop(PI * .42), loop(PI * .5), loop(PI * .58), loop(PI * .68)], [[0, .008], [.08, .0125], [.5, .0155], [.92, .0125], [1, .008]], p.count(14, 8, 3), p.count(12, 7, 5));
  for (const s of sides) p.tube(body, bright, [s * .138, .905, -.075], [s * .16, .905, -.075], .015, p.count(12, 7, 5), !far);
  // Saddle, ribbed across. Side covers with the number.
  shell(p, body, 'interior', [[-.042, .001, .9, .902], [-.04, .05, .876, .93], [.02, .086, .838, .914], [.12, .11, .778, .866], [.28, .126, .762, .846], [.48, .13, .764, .85], [.64, .122, .772, .868], [.71, .1, .782, .882], [.728, .06, .796, .866], [.733, .001, .83, .832]], hide, .46);
  if (fine) for (let i = 0; i < 15; i++) { const z = .13 + .036 * i, y = .848 + (z > .5 ? (z - .5) * .1 : 0); p.tube(body, rubber, [-.108, y, z], [.108, y, z], .0045, 6); }
  for (const s of sides) {
    const axis = mul(X, s);
    p.box(body, paint, [s * .102, .632, .272], [.016, .228, .225], fine ? .007 : 0, enamel, axes(-.04));
    plate(p, body, plus([0, .648, .275], axis, .1115), [0, 0, -.176 * s], [0, .142, 0], board);
  }
  // One tall cylinder on a round-cornered case.
  p.box(body, 'alloy', [0, .372, -.01], [.152, .262, .345], far ? 0 : .055); p.box(body, 'alloy', [0, .49, -.05], [.146, .05, .2], far ? 0 : .02);
  ribs(p, 'alloy', [0, .518, -.062], .085, Array.from({ length: 9 }, (_, i) => [i * .0118, .094 + .0006 * i, .09]));
  ribs(p, 'alloy', [0, .622, -.071], .085, Array.from({ length: 5 }, (_, i) => [i * .0112, .102 - .0016 * i, .098 - .001 * i]));
  p.box(body, 'alloy', [0, .706, -.077], [.142, .05, .152], far ? 0 : .02, undefined, axes(-.085));
  for (const s of sides) {
    const axis = mul(X, s);
    for (const [y, z, r, w] of [[.378, .045, .086, .048], [.372, -.09, .073, .038]]) {
      p.lathe(body, 'alloy', [s * .072, y, z], axis, [[0, r], [w * .72, r * .98], [w, r * .86], [w + .002, .001]], n);
      if (fine) { p.lathe(body, bright, [s * (.074 + w), y, z], axis, [[0, r * .5], [.005, r * .46], [.006, .001]], 20); for (const a of steps(6, 0, 2 * PI).slice(1)) p.tube(body, dark, [s * (.07 + w), y + r * .76 * cos(a), z + r * .76 * sin(a)], [s * (.077 + w), y + r * .76 * cos(a), z + r * .76 * sin(a)], .005, 6, true); }
    }
    if (p.lod < 2) p.lathe(body, bright, [s * .068, .706, -.077], axis, [[0, .027], [.011, .026], [.015, .02], [.016, .001]], p.count(18, 9, 5));
  }
  if (!far) {
    p.box(body, 'alloy', [0, .642, .07], [.052, .092, .05], fine ? .008 : 0); p.tube(body, rubber, [0, .632, .02], [0, .632, .052], .022, 12); p.tube(body, rubber, [0, .637, .094], [0, .64, .2], .035, 12); p.tube(body, rubber, [-.03, .69, -.1], [-.075, .73, -.13], .0085, 7, true);
    pipe(p, body, rubber, [[-.078, .733, -.132], [-.09, .762, -.1], [-.05, .785, -.04], [0, .78, .03]], .0035, p.count(12, 5, 0), 5); pipe(p, body, rubber, [[.045, .772, 0], [.052, .735, .035], [.03, .69, .068]], .0042, p.count(10, 4, 0), 6);
  }
  // Out at the front, along the right side, up to a black can below the seat with a bright shield.
  pipe(p, body, bright, [[0, .645, -.155], [.012, .628, -.215], [.06, .56, -.262], [.118, .465, -.226], [.137, .45, -.12], [.141, .49, .06], [.143, .543, .24], [.15, .592, .41]], .0208, p.count(44, 22, 11), p.count(14, 8, 5));
  const can2: V = [.153, .578, .36], out: V = [.02, .26, 1];
  p.lathe(body, 'soot', can2, out, [[0, .022], [.034, .045], [.05, .048], [.36, .048], [.386, .041], [.394, .018]], n); for (const k of [.052, .352]) p.lathe(body, bright, can2, out, [[k - .006, .049], [k - .005, .051], [k + .005, .051], [k + .006, .049]], n);
  p.tube(body, bright, plus(can2, [.02, .252, .967], .38), plus(can2, [.02, .252, .967], .45), .015, p.count(12, 7, 5)); p.lathe(body, 'soot', plus(can2, [.02, .252, .967], .447), out, [[0, .0148], [0, .0001]], p.count(12, 7, 5)); p.box(body, bright, plus(plus(can2, [.02, .252, .967], .205), X, .053), [.005, .046, .21], fine ? .002 : 0, undefined, axes(-.255));
  if (fine) for (const k of [-.07, -.035, 0, .035, .07]) p.box(body, dark, plus(plus(plus(can2, [.02, .252, .967], .205 + k), X, .0562), Y, .0), [.002, .028, .009], 0, undefined, axes(-.255));
  // Frame: one tube down the front, two under the engine, the seat on two more.
  pipe(p, body, dark, [[0, .86, -.36], [0, .72, -.313], [0, .5, -.25], [0, .37, -.214]], .0175, p.count(8, 4, 2), p.count(10, 6, 4)); p.tube(body, dark, [0, .9, -.35], [0, .79, .09], .022, p.count(10, 6, 4));
  for (const s of sides) {
    pipe(p, body, dark, [[s * .014, .38, -.216], [s * .062, .262, -.186], [s * .083, .214, -.09], [s * .086, .222, .12], [s * .09, .34, .2], [s * .089, .56, .23], [s * .087, .74, .26]], .0128, p.count(22, 12, 6), p.count(9, 6, 4));
    rail(p, body, dark, .0118, [[s * .02, .79, .08], [s * .08, .755, .2], [s * .088, .748, .44], [s * .094, .772, .735]]); if (!far) rail(p, body, dark, .0118, [[s * .09, .47, .205], [s * .09, .735, .44]]);
    pipe(p, arm, dark, [[s * .083, .372, .205], [s * .083, .352, .42], [s * .089, .325, .7]], .017, p.count(10, 5, 2), p.count(10, 6, 4));
    if (p.lod < 2) { p.tube(arm, dark, [s * .08, .325, .71], [s * .108, .325, .71], .025, 14, true); p.box(body, dark, [s * .147, .306, .105], [.088, .022, .044], fine ? .005 : 0); if (fine) for (const z of [.09, .105, .12]) p.box(body, 'alloy', [s * .155, .32, z], [.074, .007, .004]); }
  }
  legs(p, [.122, .72, .445], [.122, .372, .655]); drive(p, [.345, .118], [.325, .71], .038, .094, -.1);
  if (fine) { p.box(arm, 'soot', [-.1, .448, .46], [.03, .005, .44], .002, undefined, axes(.03)); pipe(p, body, 'alloy', [[.128, .395, .12], [.15, .44, .15], [.152, .545, .185], [.15, .605, .205]], .0075, 14, 7); p.box(body, rubber, [.17, .612, .208], [.07, .02, .022], .007); pipe(p, body, 'alloy', [[.122, .285, .13], [.128, .264, .03], [.13, .29, -.06]], .0062, 10, 6); pipe(p, body, 'alloy', [[-.124, .32, .1], [-.13, .3, 0], [-.131, .31, -.045]], .0062, 10, 6); }
  // Polished mudguards, front and rear.
  guard(p, fork, bright, [0, .347, -.71], .421, .9, 2.66, .057); guard(p, body, bright, [0, .325, .71], .412, .7, 2.87, .068);
  for (const s of sides) { gaiter(p, [s * .09, .632, -.548], [s * .09, .764, -.473], .0265); if (p.lod < 2) p.tube(fork, dark, [s * .086, .6, -.555], [s * .05, .757, -.6], .0055, 6); }
  // Round lamp in two ears, two clocks, a pair of round mirrors.
  lamp(p, bars, head, .079, 'lamp_head'); clocks(p, [0, 1.137, -.342], .042);
  for (const s of sides) {
    p.tube(bars, dark, [s * .086, .985, -.405], [s * .084, 1.004, -.47], .0075, p.count(8, 5, 4), !far);
    if (!far) { lamp(p, bars, [s * .152, .95, -.452], .021, 'lamp_indicator'); p.tube(bars, dark, [s * .085, .955, -.43], [s * .15, .95, -.435], .006, 6); lamp(p, body, [s * .138, .651, 1.0], .021, 'lamp_indicator', 1); p.tube(body, dark, [s * .02, .646, .985], [s * .138, .651, .985], .0055, 6);
      pipe(p, bars, bright, [[s * .28, 1.135, -.2], [s * .32, 1.24, -.19], [s * .352, 1.29, -.18]], .0046, p.count(8, 4, 0), 6); p.lathe(bars, bright, [s * .362, 1.327, -.178], Z, [[-.018, .012], [-.008, .043], [.003, .052], [.006, .049]], n); p.lathe(bars, 'mirror', [s * .362, 1.327, -.178], Z, [[.006, .049], [.007, .001]], n);
    }
    if (fine) pipe(p, bars, rubber, [[s * .25, 1.12, -.2], [s * .15, 1.09, -.37], [s * .07, .98, -.4], [s * .04, .86, -.33]], .004, 16, 6);
  }
  p.box(body, 'soot', [0, .636, 1.016], [.082, .096, .066], far ? 0 : .012, undefined, axes(-.33)); p.box(body, 'lamp_tail', tail, [.096, .058, .03], fine ? .011 : 0); p.box(body, 'lamp_brake', plus(tail, Z, .014), [.07, .034, .009]);
  plate(p, body, [0, .553, 1.083], [.172, 0, 0], [0, .118, .03], board);
  // The mug, on a hook at the end of the rail.
  const hook: V = [-.128, .756, .73], mug = 'mug', cup: V = [-.128, .628, .73]; p.node(mug, hook);
  p.lathe(mug, paint, cup, Y, [[0, .001], [0, .036], [.004, .04], [.078, .042]], p.count(22, 12, 7), (_, u, i) => [.05 + .3 * u, .1 + .04 * i]); p.lathe(mug, paint, cup, Y, [[.078, .042], [.081, .0435], [.078, .0395], [.012, .037], [.01, .001]], p.count(22, 12, 7), white);
  pipe(p, mug, paint, [[-.128, .698, .692], [-.128, .71, .667], [-.128, .682, .652], [-.128, .652, .667], [-.128, .645, .691]], .0052, p.count(14, 7, 3), p.count(7, 5, 4), enamel); pipe(p, mug, bright, [[-.128, .701, .668], [-.128, .73, .69], [-.128, .752, .72], [-.128, .762, .738]], .0032, p.count(8, 3, 1), 5);
  if (!far) p.tube(body, dark, [-.094, .77, .728], [-.134, .76, .73], .0055, 6, true);
});
