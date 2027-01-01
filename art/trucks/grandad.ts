/** The Grandad for the game: a round-nosed lorry of the 1950s with wings, a split pane, planks and a spare wheel at its side. bun art/trucks/grandad.ts. Places to the right, forwards from the middle of the wheelbase, up. */
import { CAR_SPEC } from '../../src/contracts.ts';
import { bonnet } from './wade.ts';
import { after, above, block, curve, loft, onto, pane, type Solid } from './shape.ts';
import { F, X, Y, Z, at, badge, beam, black, board as plank, body, both, bright, cab, can, chest, dark, drape, egg, facing, hide, lamp, make, mirror, motor, mul, outward, paint, pipe, plain, plate, plus, printed, running, seal, sheet, sides, spare, spot, steps, stern, stud, strap, tailpipe, tank, taper, tilt, tipped, unit, wiper, Press, type UV, type V } from './parts.ts';

const id = 'grandad', spec = CAR_SPEC[id], AXLE = spec.wheelbase / 2, FRAME = 1.12, { sin, cos, PI, abs, sqrt, min, max } = Math;
const first: UV = () => [.905, .985], second: UV = () => [.985, .985], third: UV = () => [.945, .985], CLOTH: UV = () => [.86, .30];
/** round at every edge, a crowned roof, and in front bent back to both sides like the bow of a boat: the pane is in two halves */
const cabin: Solid = (x, y, z) => block(x * (1 + .03 * max(0, z - 2.1)), y - .44 + .13 * (sqrt(x * x + .004) - .063) * max(0, min(1, (y - .1) / .7)), z - 2.00 + .055 * x * x + .05 * ((y - .44) / .68) ** 2, 1.04, .70, .95, .20) / 1.02;
const nose = loft(1.02, 2.93, curve([1.02, .72], [1.6, .63], [2.3, .54], [2.93, .455]), curve([1.02, 2.065], [1.6, 2.04], [2.3, 1.96], [2.93, 1.86]), 1.55, 1.08, 2.7, 5, [.02, .17]);
const GRILLE = (a: number, b: number) => (Math.hypot(a / .30, (b - 1.47) / .33) - 1) * .30, wide = (y: number) => curve([1.02, .72], [1.6, .63], [2.3, .54], [2.93, .455])(y);

function face(p: Press) {
  for (const s of ['R', 'L'] as const) sheet(p, body, paint, nose, s, { from: [1.95, 1.60], to: both(facing(nose, s), after(1.04)), uv: printed(id, s) });
  const top = facing(nose, 'T'); // it leaves out the upper edge of the grille
  sheet(p, body, paint, nose, 'T', { from: [0, 1.95], to: both((a, b) => { const v = top(a, b); return v > 0 || b < 2.5 ? v : max(v, -GRILLE(a, onto(nose, 'T', a, b))); }, above(1.04)), uv: printed(id, 'T') }); sheet(p, 'underbody', 'underbody', nose, 'U', { from: [0, 1.95], to: both(facing(nose, 'U'), above(1.08)), tol: .03 });
  sheet(p, body, paint, nose, 'F', { from: [0, 1.46], hole: GRILLE, to: facing(nose, 'F', { lap: .6 }), uv: printed(id, 'F') }); sheet(p, body, black, nose, 'F', { from: [0, 1.46], to: GRILLE, under: .035, tol: .02 }); seal(p, body, bright, nose, 'F', GRILLE, [0, 1.46], .022, .004, p.count(56, 28, 14)!);
  if (p.lod < 2) for (const x of steps(p.count(10, 6, 2)!, -.25, .25)) { const k = .33 * sqrt(1 - (x / .30) ** 2), q = steps(8, 1.47 - k, 1.47 + k).map(z => { const w = spot(nose, 'F', x, z); return at(w[0], w[1] + .006, w[2]); }); pipe(p, body, bright, q, .009, p.count(12, 6, 2)!, p.count(8, 5, 3)!); }
  if (!p.lod) bonnet(p, nose, false);
  else for (const s of sides) if (p.lod < 2) for (const y of steps(p.count(10, 5, 2)!, 1.30, 2.2)) p.box(body, black, at(s * (wide(y) - .002), y, 1.52), [.022, .26, .024], p.lod ? 0 : .008, undefined, tipped(.26));
  // the ridge along the bonnet with its cap, and three bright lines on either cheek
  if (p.lod < 2) pipe(p, body, bright, steps(8, 1.10, 2.78).map(y => { const w = spot(nose, 'T', 0, y); return at(0, y, w[2] + .004); }), .012, p.count(20, 8, 2)!, p.count(8, 5, 3)!); p.lathe(body, bright, at(0, 2.76, 1.915), unit([0, 1, -.18]), [[0, .05], [.015, .05], [.03, .022], [.05, .022], [.06, .046], [.08, .046], [.09, .001]], p.count(20, 12, 6)!);
  for (const s of sides) for (const [i, z] of (p.lod === 2 ? [] : [1.66, 1.60, 1.54]).entries()) { const side = s > 0 ? 'R' as const : 'L' as const, line = steps(8, 2.42 + i * .05, 2.84).map(y => { const w = spot(nose, side, y, z - .02 * (2.84 - y)); return plus(at(...w), outward(nose, w), .004); }); pipe(p, body, bright, line, .010, p.count(16, 7, 2)!, p.count(8, 5, 3)!); }
  for (const s of sides) {
    if (!p.lod) {
      // Period overriders are bright, with the rubber face out in front.
      p.box('bumper_F', bright, at(s * .78, 3.093, 1.016), [.089, .255, .086], .025, undefined, tipped(.14));
      p.box('bumper_F', black, at(s * .78, 3.13, 1.016), [.057, .215, .028], .012, undefined, tipped(.14));
      stud(p, 'bumper_F', at(s * .334, 3.113, 1.00), F, .017, dark);
      const wink = at(s * .98, 2.50, 1.315);
      p.lathe('lamps', bright, wink, Y, [[-.024, .027], [0, .042], [.016, .032]], 14);
    }
    // the lamps stand on the wings in bright buckets
    const c = at(s * .70, 2.66, 1.63), k = p.count(36, 20, 9)!; p.lathe('lamps', paint, c, F, [[-.26, .001], [-.25, .04], [-.20, .10], [-.10, .148], [-.01, .160]], k, second); p.lathe('lamps', bright, c, F, [[-.02, .160], [-.006, .172], [.012, .170], [.018, .150]], k); lamp(p, 'lamps', plus(c, F, .010), .150, 'lamp_head'); p.tube(body, dark, plus(c, [0, -.10, .10]), at(s * .74, 2.56, 1.24), .026, p.count(10, 6, 4));
    egg(p, 'lamps', 'lamp_indicator', at(s * .98, 2.50, 1.345), .034, .034, .055); p.tube(body, dark, at(s * .98, 2.50, 1.24), at(s * .98, 2.50, 1.33), .014, p.count(8, 5, 3));
    p.box('bumper_F', 'caliper', at(s * .52, 3.115, .99), [.05, .10, .10], p.lod ? 0 : .02); p.box('bumper_F', dark, at(s * .42, 2.94, 1.02), [.09, .20, .22], 0);
  }
  taper(p, 'bumper_F', paint, [at(-1.12, 2.94, 1.00), at(-1.0, 3.03, 1.00), at(-.6, 3.07, 1.00), at(0, 3.08, 1.00), at(.6, 3.07, 1.00), at(1.0, 3.03, 1.00), at(1.12, 2.94, 1.00)], t => .092 * (1 - .25 * abs(2 * t - 1) ** 6), p.count(32, 16, 8)!, p.count(16, 10, 6)!, .42, second); plate(p, 'bumper_F', at(0, 3.125, 1.00), .44, -1);
  for (const f of [1, -1]) p.skin('bumper_F', 'alu', [-.40, .40], [0, 1, 2], (x, i) => at(x, [3.04, 2.86, 2.45][i]!, [.95, .82, .80][i]! + .004 * f), mul(unit([0, .6, -.8]), f));
}

/** wings as on an old bus, and a step between them and the back of the cab */
function wings(p: Press) {
  const o = [AXLE, .62] as const, R = .80, a0 = 4 * PI / 180, a1 = 186 * PI / 180;
  for (const s of sides) {
    const half = (t: number) => { const e = min(1, max(0, min(t, 1 - t) / .06)); return .27 * (.85 + .15 * sqrt(max(0, e * (2 - e)))); }, on = (lift: number) => (u: number, t: number): V => { const a = a0 + (a1 - a0) * t, r = R + .13 * (1 - abs(u) ** 2.6) - .06 + lift; return at(s * .93 + u * half(t), o[0] + r * cos(a), o[1] + r * sin(a)); }, away = (k: number) => (_: number, t: number): V => { const a = a0 + (a1 - a0) * t; return mul(at(0, cos(a), sin(a)), k); };
    const us = p.lod === 2 ? [-1, 0, 1] : p.lod ? [-1, -.6, .6, 1] : [-1, -.92, -.75, -.4, 0, .4, .75, .92, 1], ts = steps(p.count(44, 22, 10)!); drape(p, body, paint, us, ts, on(0), away(1), third); drape(p, body, 'underbody', us, ts, on(-.018), away(-1), hide, .6);
    if (p.lod < 2) for (const u of [-1, 1]) pipe(p, body, paint, steps(24).map(t => on(-.009)(u, t)), .016, p.count(40, 20, 8)!, p.count(7, 5, 3)!, third); p.box(body, dark, at(s * .72, AXLE, 1.15), [.30, .09, .4], p.lod ? 0 : .02);
    if (!p.lod) {
      pipe(p, body, bright, steps(24, .021, .979).map(t => on(.008)(s * .928, t)), .007, 34, 6);
      for (const t of [.064, .32, .58, .84]) stud(p, body, plus(on(-.009)(s, t), X, s * .012), mul(X, s), .009);
    }
    p.box(body, paint, at(s * .96, .43, .60), [.44, .035, 1.60], p.lod ? 0 : .012, third); if (p.lod < 2) for (let i = 0; i < 5; i++) p.box(body, black, at(s * (.80 + .08 * i), .30, .622), [.03, .012, 1.04], 0); for (const y of [-.2, .9]) p.tube('underbody', dark, at(s * .96, y, .59), at(s * .46, y, .95), .02, p.count(8, 5, 3));
  }
}

/** planks in an iron frame, and what is lashed down between them */
const BACK = -3.22, FORE = -.36, DECK = 1.26, RAIL = 1.86, GAP = [-1.40, -.10] as const, WHEEL = at(1.13, -.75, 1.14);
function bed(p: Press) {
  p.box(body, 'wood', at(0, (BACK + FORE) / 2, 1.22), [2.20, .08, FORE - BACK], 0); for (const y of steps(p.count(6, 3, 1)!, BACK + .1, FORE - .1)) p.box('underbody', dark, at(0, y, 1.15), [2.10, .07, .08]);
  const board = (a: V, b: V) => plank(p, a, b, .034, .172, .007), rows = [1.36, 1.555, 1.75];
  for (const z of rows) { board(at(-1.10, BACK, z), at(-1.10, FORE, z)); board(at(1.10, BACK, z), at(1.10, z > 1.7 ? FORE : GAP[0], z)); for (const y of [BACK, FORE]) board(at(-1.10, y, z), at(1.10, y, z)); }
  for (const s of sides) for (const y of s > 0 ? [-3.12, -2.55, -1.98, -1.44] : [-3.12, -2.45, -1.78, -1.11, -.46]) { p.box(body, dark, at(s * 1.124, y, 1.56), [.018, .62, .062], p.lod ? 0 : .005); if (!p.lod) for (const z of rows) for (const d of [-.04, .04]) p.tube(body, bright, at(s * 1.13, y, z + d), at(s * 1.142, y, z + d), .010, 6, true); }
  for (const x of p.lod === 2 ? [] : [-.95, -.32, .32, .95]) p.box(body, dark, at(x, BACK - .024, 1.56), [.062, .62, .018], p.lod ? 0 : .005); for (const y of [BACK, FORE]) beam(p, body, dark, at(-1.12, y, RAIL), at(1.12, y, RAIL), .05, .03); for (const s of sides) beam(p, body, dark, at(s * 1.10, BACK, RAIL), at(s * 1.10, FORE, RAIL), .05, .03);
  if (!p.lod) {
    badge(p, body, at(0, BACK - .027, 1.555), .55, 'brass');
    for (const s of sides) {
      for (const x of [.32, .95]) {
        for (const z of rows) stud(p, body, at(s * x, BACK - .034, z), Z, .013);
        p.tube(body, 'alu', at(s * x - .069, BACK - .043, DECK), at(s * x + .069, BACK - .043, DECK), .026, 10, true);
      }
      const reflector = at(s * .805, BACK - .019, 1.55);
      p.lathe(body, bright, reflector, Z, [[-.003, .079], [.009, .075], [.014, .063]], 16);
      p.lathe(body, 'lamp_tail', reflector, Z, [[.011, .064], [.024, .056], [.028, .0001]], 16);
      p.box(body, 'alu', at(s * .976, BACK - .043, 1.785), [.156, .054, .025], .006);
      p.tube(body, 'brass', at(s * .91, BACK - .061, 1.785), at(s * 1.057, BACK - .061, 1.785), .014, 8, true);
      for (const y of [-3.05, -2.16, -1.52])
        pipe(p, body, dark, [at(s * 1.122, y - .049, RAIL), at(s * 1.121, y - .048, RAIL + .043),
          at(s * 1.121, y + .048, RAIL + .043), at(s * 1.122, y + .049, RAIL)], .009, 8, 5);
    }
    const q = plus(WHEEL, X, .115);
    p.lathe(body, bright, q, X, [[-.035, .068], [.010, .071], [.016, .054], [.016, .0001]], 16);
    p.tube(body, dark, plus(q, [0, .083, .083]), plus(q, [0, -.083, -.083]), .013, 8, true);
    stud(p, body, plus(q, X, .017), X, .026, 'brass');
  }
  // a rack behind the cab, against which the load leans
  for (const s of sides) p.tube(body, dark, at(s * .98, FORE + .03, 1.26), at(s * .98, FORE + .03, 2.62), .026, p.count(10, 6, 4)); for (const z of [2.24, 2.62]) p.tube(body, dark, at(-.98, FORE + .03, z), at(.98, FORE + .03, z), .024, p.count(10, 6, 4)); if (p.lod < 2) for (const x of steps(p.count(10, 6, 2)!, -.86, .86)) p.tube(body, dark, at(x, FORE + .03, 1.88), at(x, FORE + .03, 2.62), .009, 5);
  // The spare wheel hangs at the right, in a gap in the planks; a plate closes the gap behind it.
  p.box(body, dark, at(.905, (GAP[0] + GAP[1]) / 2, 1.50), [.02, .52, GAP[1] - GAP[0]], 0); p.tube(body, dark, plus(WHEEL, X, -.24), plus(WHEEL, X, .10), .05, p.count(12, 7, 4), true); spare(p, body, WHEEL, X, spec, .33); if (p.lod < 2) strap(p, body, [at(1.10, GAP[0] + .02, 1.70), at(1.325, -1.08, 1.56), at(1.33, -.75, 1.42), at(1.325, -.42, 1.56), at(1.12, GAP[1] - .02, 1.70)], Y, 'leather', .05);
  // The load: a tarpaulin over boxes, two more wheels, four cans.
  tilt(p, { back: -1.86, fore: -.46, half: .98, top: 2.06, hem: 1.28, r: .20, pitch: .47, hump: .03, uv: () => ([x, , z], _y, w) => [.55 + z * .2, .20 + .3 * w + x * .02], plain: CLOTH }); for (const y of [-1.50, -.82]) strap(p, body, [at(-1.08, y, 1.84), at(-.97, y, 1.93), at(-.82, y, 2.085), at(.82, y, 2.085), at(.97, y, 1.93), at(1.08, y, 1.84)], Z, 'leather', .05);
  const load = 'strapped_wheels'; p.node(load, at(0, -2.55, DECK)); for (const [i, x] of [0, .03].entries()) spare(p, load, at(x - .36, -2.55 + .02 * i, DECK + spec.tyre + i * (2 * spec.tyre + .005)), Y, spec, .33); strap(p, load, [at(-.98, -2.55, 1.30), at(-.92, -2.55, 2.0), at(.20, -2.55, 2.0), at(.26, -2.55, 1.30)], Z, 'leather', .05);
  for (const [i, y] of [-3.02, -2.82, -2.62, -2.42].entries()) can(p, body, 'olive', at(.72, y + .02 * (i % 2), DECK), X); if (p.lod < 2) strap(p, body, [at(.72, -3.12, 1.45), at(.72, -3.12, 1.60), at(.72, -2.31, 1.60), at(.72, -2.31, 1.45)], X, 'leather', .04);
}

function draw(p: Press) {
  running(p, spec, { frame: FRAME, ends: [-3.05, 2.85], front: AXLE, rears: [-AXLE], rim: .33, spring: 'spring' }); motor(p, 1.45, .98, 1.15, { side: 1 });
  tank(p, -1.16, -.36, -.84, .86, .205, paint, third); chest(p, 'underbody', 'wood', at(-.86, .10, .86), [.36, .32, .60], mul(X, -1)); tailpipe(p, 'underbody', bright, [at(.42, .90, .92), at(.55, -.3, .70), at(.76, -1.0, .60), at(1.02, -1.30, .54)], .045, p.count(24, 12, 6)!);
  cab(p, { f: cabin, uv: s => printed(id, s === 'U' ? 'T' : s), door: pane(.43, .80, .14, [.40, 2.02]), window: pane(.35, .255, .10, [.40, 2.47]), from: [.40, 2.47], front: [{ pane: pane(.385, .235, .09, [.475, 2.47]), from: [.475, 2.47] }], halves: true, hinge: at(1.04, .83, 2.0), handle: [.09, 2.10] });
  sheet(p, 'underbody', 'underbody', cabin, 'U', { from: [0, .44], to: facing(cabin, 'U'), tol: .03 });
  face(p); wings(p); bed(p);
  // A peak over the panes, a trumpet and one lamp to search with on the roof.
  const xs = steps(p.count(20, 10, 4)!, -.96, .96), brow = (h: number) => (x: number, t: number): V => { const w = spot(cabin, 'F', x, 2.775); return at(x, w[1] - .02 + .24 * t * sqrt(max(.05, 1 - (x / 1.02) ** 4)), 2.80 - .055 * x * x - .075 * t * t + h); };
  for (const [h, f] of [[.008, 1], [-.008, -1]] as const) drape(p, body, paint, xs, [0, .5, 1], brow(h), [0, f, .2], second, f < 0 ? .6 : 1); pipe(p, body, paint, xs.map(x => brow(0)(x, 1)), .010, p.count(24, 12, 5)!, p.count(7, 5, 3)!, second);
  const horn = at(.46, .52, 3.03); p.lathe(body, bright, horn, F, [[-.30, .001], [-.30, .030], [-.22, .030], [-.20, .014], [.06, .018], [.20, .034], [.30, .070], [.33, .092], [.332, .088], [.30, .062], [.20, .001]], p.count(20, 12, 6)!); for (const d of [-.18, .12]) p.tube(body, dark, plus(horn, F, d), plus(plus(horn, F, d), Y, -.10), .010, 5);
  const l = at(-.52, .72, 3.06); p.lathe('lamps', bright, l, F, [[-.15, .001], [-.13, .05], [-.05, .092], [.01, .100], [.016, .092]], p.count(24, 14, 7)!); lamp(p, 'lamps', plus(l, F, .008), .090, 'lamp_drive'); p.tube(body, dark, plus(l, [0, -.16, .04]), plus(l, [0, -.08, .04]), .016, p.count(8, 5, 3));
  for (const s of sides) { mirror(p, s, { y: 1.00, z: 2.40, x: 1.34, foot: 1.02, high: .15, wide: .18 }); wiper(p, cabin, s, s * .475 + .20, 2.21, .34, .10); if (p.lod < 2) { pipe(p, body, bright, [at(s * 1.035, -.10, 1.72), at(s * 1.105, -.10, 1.75), at(s * 1.105, -.10, 2.30), at(s * 1.03, -.10, 2.33)], .013, p.count(12, 7, 3)!, p.count(7, 5, 3)!); for (const z of [1.55, 2.62]) p.box(body, black, at(s * 1.035, .845, z), [.022, .09, .05], .006); } }
  stern(p, { y: BACK - .055, z: 1.10, x: .98, flap: [-2.76, .94, 1.12, .58, .42], bar: .91, plate: [0, 1.10] });
}
function inside(p: Press) {
  p.box('interior', 'interior', at(0, 1.33, 1.45), [1.40, .05, .70], 0, hide, undefined, .5); p.box('interior', 'interior', at(0, .30, 1.40), [1.92, .05, 1.10], 0, hide, undefined, .5); for (const s of sides) p.box('interior', 'interior', at(s * .47, .32, 1.58), [.46, .20, .46], p.lod ? 0 : .04, hide, undefined, .5);
}
await make({
  id, draw, inside, mate: [-.46, spec.eye[1], spec.eye[2]], dash: 1.80, revs: 3000, mud: 2.8, lamps: { head: sides.map(s => at(s * .70, 2.68, 1.63)), drive: [at(-.52, .75, 3.06)], brake: sides.map(s => at(s * .80, BACK - .09, 1.10)) },
  table: { canvas: { textures: { color: 'cloth_col.webp' }, roughness: .92 }, leather: plain([.17, .075, .032], .6), olive: plain([.105, .125, .055], .6), rim: plain([.70, .63, .47], .45), spring: plain([.05, .05, .055], .5) },
  block(p) {
    const own = printed(id, 'R'); p.box(body, paint, at(0, .44, 1.99), [2.06, 1.80, 1.34], 0, () => own(at(0, .3, 1.5), 0, 0)); p.box(body, paint, at(0, 2.0, 1.52), [1.16, .84, 1.86], 0, () => own(at(0, 1.5, 1.3), 0, 0)); p.box(body, 'wood', at(0, -1.80, 1.53), [2.24, .66, 2.84]); p.box(body, 'canvas', at(0, -1.16, 1.90), [1.9, .34, 1.4], 0, CLOTH); p.tube(body, 'tyre', at(-.34, -2.55, 1.8), at(-.34, -2.55, 1.99), .6, 10, true); p.box(body, dark, at(0, -.1, .95), [1.2, .36, 5.6]);
    p.tube(body, 'tyre', at(.95, -.75, 1.14), at(1.31, -.75, 1.14), .6, 10, true); for (const s of sides) { for (const y of [AXLE, -AXLE]) p.tube(body, 'tyre', at(s * .76, y, spec.radius), at(s * 1.12, y, spec.radius), spec.radius, 12, true); p.box(body, paint, at(s * .93, AXLE, 1.36), [.5, .06, 1.1], 0, third); }
  },
});
