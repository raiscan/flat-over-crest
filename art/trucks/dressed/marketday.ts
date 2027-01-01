/** Market Day: the Leek on its way to market, its back a stall with awning, crates and scales. bun art/trucks/dressed/marketday.ts. Its measures are those of the clay (../leek.py). */
import { CAR_SPEC } from '../../../src/contracts.ts';
import { block, pane, round, less, above, type Solid } from '../shape.ts';
import { F, X, Y, Z, at, badge, beam, black, board as plank, body, both, bright, cab, dark, dice, egg, facing, facingTo, hide, lamp, make, mirror, motor, mul, outward, paint, pipe, plain, plate, plus, printed, put, running, seal, sheet, sides, spot, steps, stern, stud, tag, tailpipe, tank, tipped, unit, well, wiper, Press, type V } from '../parts.ts';

const id = 'marketday', spec = CAR_SPEC[id], AXLE = spec.wheelbase / 2, { sin, cos, PI, abs, max, sqrt } = Math;
const ARCH: [number, number, number] = [AXLE, .68, .83], FRAME = 1.16;
const cabin: Solid = (x, y, z) => block(x, y - 1.76, z - 2.02, 1.03, .80, .90, .30);
const SCREEN = pane(.80, .34, .17, [0, 2.36]), WINDOW = pane(.40, .30, .12, [1.70, 2.36]), DOOR = less(pane(.48, .72, .14, [1.70, 2.10]), round(ARCH[2] + .03, [ARCH[0], ARCH[1]])), MOUTH = pane(.27, .085, .075, [0, 1.66]);

function front(p: Press) {
  cab(p, { f: cabin, uv: s => printed(id, s === 'U' ? 'T' : s), door: DOOR, window: WINDOW, from: [1.70, 2.36], front: [{ pane: SCREEN, from: [0, 2.36] }], sill: above(1.13), hinge: at(1.03, 2.17, 2.1), handle: [1.34, 1.93], arch: ARCH });
  for (const [y, to] of [[1.76, (a: number) => abs(a) - .52], [2.44, above(2.36)]] as const) sheet(p, 'underbody', 'underbody', cabin, 'U', { from: [0, y], to: both(facing(cabin, 'U'), to), tol: .03 }); well(p, AXLE, ARCH[1], ARCH[2], .50, 1.03, 1.12, { skin: cabin });
  // A small mouth, round eyes: it is the Turnip's big brother.
  sheet(p, body, black, cabin, 'F', { from: [0, 1.66], to: MOUTH, under: -.004, tol: .02 }); seal(p, body, bright, cabin, 'F', MOUTH, [0, 1.66], .015, .008); for (const z of p.lod === 2 ? [] : [-.04, 0, .04]) p.box(body, 'alu', at(0, 2.572, 1.66 + z), [.46, .015, .02], p.lod ? 0 : .005);
  for (const s of sides) {
    const w = spot(cabin, 'F', s * .66, 1.70); lamp(p, 'lamps', at(w[0], w[1] + .022, w[2]), .135, 'lamp_head'); p.lathe(body, bright, at(w[0], w[1] - .03, w[2]), F, [[0, .165], [.03, .162], [.05, .150], [.05, .135]], p.count(32, 18, 9));
    const a = spot(cabin, s > 0 ? 'R' : 'L', 2.40, 1.70), n = outward(cabin, a); p.lathe('lamps', 'lamp_indicator', at(...a), n, [[-.01, .042], [.010, .038], [.018, .022], [.020, .0001]], p.count(16, 10, 6));
    if (!p.lod) {
      // Chromed escutcheons around the little side lights and the sidelamp beneath each eye.
      p.lathe('lamps', bright, at(...a), n, [[-.008, .054], [.005, .054], [.009, .045], [.008, .036]], 16);
      const side = spot(cabin, 'F', s * .66, 1.407), o = at(...side), axis = outward(cabin, side);
      p.lathe('lamps', bright, o, axis, [[-.006, .053], [.012, .052], [.015, .042]], 18);
      p.lathe('lamps', 'lamp_indicator', o, axis, [[.010, .045], [.022, .041], [.031, .021], [.033, .0001]], 18);
      // Rubber-faced overriders on the round bar take the knocks at market.
      const pad = at(s * .745, 2.695, 1.185);
      p.box('bumper_F', bright, pad, [.077, .23, .082], .021);
      p.box('bumper_F', black, plus(pad, F, .042), [.055, .200, .026], .012);
      for (const d of [-.068, .068]) stud(p, 'bumper_F', plus(pad, [s * .038, d, 0]), mul(X, s), .009, dark);
      for (const y of steps(4, 1.018, 1.182)) p.box('underbody', 'alu', at(s * .97, y, 1.037), [.126, .007, .016]);
      for (const z of [1.32, 1.62]) for (const d of [-.032, .032])
        stud(p, body, at(s * 1.046, 2.185, z + d), mul(X, s), .009, 'brass');
    }
    mirror(p, s, { y: 2.46, z: 2.36, x: 1.24, foot: .97, high: .20, wide: .21 }); wiper(p, cabin, s, s * .16 + .34, 2.075, .46, .11);
    pipe(p, 'bumper_F', 'caliper', steps(p.count(16, 10, 6), 0, 2 * PI).map(t => at(s * .44 + .05 * cos(t), 2.735 + .055 * sin(t), 1.18)), .014, p.count(16, 10, 6), p.count(7, 5, 3)); // two rings to pull it out by
    if (p.lod < 2) { for (const z of [1.32, 1.62]) p.box(body, black, at(s * 1.035, 2.185, z), [.022, .10, .05], .006); pipe(p, body, bright, [at(s * .99, 1.09, 1.95), at(s * 1.075, 1.09, 1.98), at(s * 1.075, 1.09, 2.60), at(s * .99, 1.09, 2.63)], .013, p.count(12, 7, 3), p.count(7, 5, 3)); }
    p.box('underbody', dark, at(s * .97, 1.10, 1.02), [.16, .03, .22], p.lod ? 0 : .008); if (p.lod < 2) for (const x of sides) p.tube('underbody', dark, at(s * .97 + x * .07, 1.10, 1.03), at(s * .97 + x * .07, 1.10, 1.16), .012, 6);
  }
  pipe(p, 'bumper_F', 'alu', [at(-.98, 2.28, 1.18), at(-.985, 2.55, 1.18), at(-.92, 2.665, 1.18), at(0, 2.675, 1.18), at(.92, 2.665, 1.18), at(.985, 2.55, 1.18), at(.98, 2.28, 1.18)], .048, p.count(30, 18, 9), p.count(12, 8, 5));
  for (const f of [1, -1]) p.skin('bumper_F', 'alu', [-.50, .50], [0, 1, 2], (x, i) => at(x, [2.64, 2.48, 2.14][i]!, [1.14, .92, .88][i]! + .004 * f), mul(unit([0, .6, -.8]), f)); plate(p, 'bumper_F', at(0, 2.735, 1.18), .44, -1);
  p.box(body, paint, at(0, 2.50, 2.86), [1.66, .035, .22], p.lod ? 0 : .014, () => [.985, .985], tipped(-.10)); // a peak against the sun
}

/** boards and posts; the awning is painted in two of the player's colours */
const BACK = -2.72, FORE = .84, N = 13, WIDE = (FORE - BACK) / N, LIP = .20, EDGE = 1.34;
const rise = (x: number, y: number) => { const a = abs(x), sag = .028 * (1 - ((y - (BACK + FORE) / 2) / 1.8) ** 2) * sin(PI * Math.min(1, a / EDGE)) * (.7 + .3 * cos((y - .68) / 3.16 * 4 * PI)); return (a > 1.30 ? 2.995 - (a - 1.30) * .75 : a > .66 ? 2.995 + (1.30 - a) * .320 : 3.200 + (.66 - a) * .341) - sag; };
const developed = ([x, y]: V) => abs(x) < EDGE - .002 ? abs(x) * 1.053 : 1.412 + max(0, 2.965 - y);
function stall(p: Press) {
  p.box(body, 'wood', at(0, -.90, 1.26), [2.12, .07, 3.32], 0); p.box('underbody', dark, at(0, -.90, 1.205), [1.5, .05, 3.2]);
  const board = (a: V, b: V) => plank(p, a, b, .03, .118, .008);
  for (const z of [1.38, 1.53, 1.68]) { for (const s of sides) board(at(s * 1.05, -2.555, z), at(s * 1.05, .755, z)); for (const y of [-2.55, .75]) board(at(-1.05, y, z), at(1.05, y, z)); }
  for (const s of sides) {
    for (const y of [-2.40, -1.40, -.40, .60]) { p.box(body, dark, at(s * 1.072, y, 1.50), [.022, .52, .058], p.lod ? 0 : .004); if (!p.lod) for (const z of [1.38, 1.53, 1.68]) for (const d of sides) p.tube(body, bright, at(s * 1.08, y + d * .016, z), at(s * 1.09, y + d * .016, z), .008, 6, true); }
    for (const y of [-2.48, .68]) beam(p, body, 'wood', at(s * 1.02, y, 1.25), at(s * 1.02, y, 2.97), .06, .06, F, p.lod ? 0 : .008);
    beam(p, body, 'wood', at(s * 1.02, -2.52, 2.96), at(s * 1.02, .72, 2.96), .05, .07); if (p.lod < 2) for (const y of [-2.48, -.90, .68]) beam(p, body, 'wood', at(s * 1.02, y, 2.97), at(0, y, 3.345), .044, .056, F);
    if (p.lod < 2) for (const [y, d] of [[-2.48, 1], [.68, -1]] as const) beam(p, body, 'wood', at(s * 1.02, y + d * .02, 2.60), at(s * 1.02, y + d * .34, 2.94), .035, .035, X);
    if (!p.lod) {
      // Bent corner plates on the stall, a brass stud and two coach bolts to each one.
      for (const y of [-2.48, .68]) {
        p.box(body, 'alu', at(s * 1.052, y, 2.85), [.010, .225, .068]);
        for (const h of [2.775, 2.89]) stud(p, body, at(s * 1.058, y, h), mul(X, s), .012, dark);
        stud(p, body, at(s * 1.058, y, 2.83), mul(X, s), .011, 'brass');
      }
      for (const x of [.59, .94]) {
        p.box(body, dark, at(s * x, -2.579, 1.50), [.055, .51, .026], .006);
        for (const z of [1.38, 1.53, 1.68]) stud(p, body, at(s * x, -2.593, z), Z, .012);
        p.tube(body, 'alu', at(s * x - .069, -2.59, 1.288), at(s * x + .069, -2.59, 1.288), .018, 8, true);
      }
      p.box(body, 'lamp_tail', at(s * .76, -2.576, 1.68), [.18, .048, .02], .009);
      p.box(body, 'alu', at(s * 1.085, .46, 2.946), [.17, .043, .043]);
    }
    // the awning: from the ridge down, and a lip in scallops
    const ys = steps(p.count(52, 26, 13), BACK, FORE), xs = p.lod === 2 ? [0, .66, EDGE] : [0, .30, .66, .98, 1.30, EDGE], uv = printed(id, 'awning' + tag(s), developed);
    for (const f of [1, -1]) {
      p.skin(body, paint, ys, xs, (y, x) => at(s * x, y, rise(x, y) + (f < 0 ? -.012 : 0)), [s * .32 * f, f, 0], uv, f < 0 ? .62 : 1);
      const lip = steps(N * p.count(10, 6, 2), 0, N), low = (q: number) => { const u = (q % 1) * 2 - 1; return q === N ? .11 : .11 + .10 * sqrt(max(0, 1 - u * u)); };
      p.skin(body, paint, lip, [0, 1], (q, t) => at(s * (EDGE + (f < 0 ? -.008 : 0) + .012 * t), BACK + WIDE * q, 2.965 - low(q) * t), [s * f, 0, 0], uv, f < 0 ? .7 : 1);
    }
  }
  if (!p.lod) badge(p, body, at(0, -2.575, 1.525), .88, 'brass');
  if (p.lod < 2) beam(p, body, 'wood', at(0, -2.52, 3.36), at(0, .72, 3.36), .05, .06);
  for (const [y, f] of [[FORE - .02, -1], [BACK + .02, 1]] as const) for (const g of [1, -1]) p.skin(body, paint, [-1.30, -.66, 0, .66, 1.30], [0, 1], (x, t) => at(x, y - g * f * .004, 2.90 + (rise(x, y) - .006 - 2.90) * t), [0, 0, f * g], g < 0 ? () => [.985, .985] : printed(id, f < 0 ? 'gableF' : 'gableB'), g < 0 ? .7 : 1);
  if (!p.lod) for (let i = 0; i <= 22; i++) for (const s of sides) p.tube(body, 'rope', at(s * (EDGE - .02), BACK + .08 + i * .155, 2.975), at(s * 1.045, BACK + .10 + i * .155, 2.93), .004, 4); // laced to the rail
}

/** One of each, made once: standing on nought, its long side up. n: how fine */
type Fruit = 'leek' | 'carrot' | 'cabbage' | 'tomato' | 'turnip' | 'potato';
function grocer(lod: number) {
  const one = (draw: (g: Press) => void) => { const g = new Press(lod); draw(g); return g; }, n = 'x', o: V = [0, 0, 0];
  return {
    leek: [0, 1, 2].map(k => one(g => {
      const r = g.count(8, 5, 4), lean = (dice(k, 3) - .5) * .16; g.lathe(n, 'white', o, Y, lod === 2 ? [[0, .024], [.20, .024]] : [[0, .018], [.012, .027], [.10, .025], [.16, .024]], r); if (lod < 2) g.lathe(n, 'pale', o, Y, [[.16, .024], [.235, .025]], r);
      for (let i = 0; i < [5, 3, 2][lod]!; i++) { const a = i * 2.4 + k, d: V = [cos(a), 0, sin(a)], w: V = [-sin(a), 0, cos(a)], long = .30 + .07 * dice(k, i), far = .10 + .06 * dice(i, k); for (const f of lod ? [1] : [1, -1]) g.skin(n, 'green', [-1, 0, 1], steps(g.count(5, 3, 2)), (u, t) => plus(plus(plus([lean * t, .21 + long * t - .10 * t ** 3, 0], d, .012 + far * t * t), w, u * .023 * (1 - t * .85)), d, f * .001 + .008 * abs(u)), (u, t) => mul(unit(plus(plus(d, Y, -t * .6), w, u * .5)), -f)); }
    })),
    carrot: [0, 1].map(k => one(g => { const r = g.count(8, 6, 4); g.lathe(n, 'carrot', o, Z, [[-.12, .001], [-.08, .012], [.02, .024], [.07, .026], [.09, .012]], r); if (lod < 2) for (let i = 0; i < 3; i++) g.tube(n, 'green', [0, 0, .085], [.02 * (i - 1), .02 + .01 * (k + i), .15 + .02 * i], .005, 4); })),
    cabbage: [0, 1].map(k => one(g => {
      egg(g, n, 'pale', [0, .09, 0], .092, .085, .092, g.count(14, 8, 5), g.count(8, 5, 3)); if (lod === 2) return;
      for (let i = 0; i < (lod ? 3 : 5); i++) { const a = i * 2.25 + k, up = .3 + .5 * dice(i, k); // leaves that stand off
        for (const f of lod ? [1] : [1, -1]) g.skin(n, 'green', steps(g.count(5, 3, 2), -.95, .95), steps(g.count(4, 2, 2), 0, 1), (u, t) => { const b = a + u * (1 - .25 * t), h = PI * (.80 - (.44 + .22 * up) * t), r = .098 + f * .0008 + .022 * t * t + .006 * sin(u * 9 + i) * t; return [r * sin(h) * cos(b), .09 - r * cos(PI - h) * .95, r * sin(h) * sin(b)]; }, (u, t) => { const b = a + u, h = PI * (.80 - .6 * t); return mul([sin(h) * cos(b), cos(h), sin(h) * sin(b)], f); }); }
    })),
    tomato: [one(g => { egg(g, n, 'tomato', [0, .038, 0], .046, .040, .046, g.count(12, 7, 5), g.count(7, 5, 3)); if (!lod) for (let i = 0; i < 5; i++) { const a = i * 1.257; g.tube(n, 'green', [0, .078, 0], [.022 * cos(a), .072, .022 * sin(a)], .003, 3); } })],
    turnip: [0, 1].map(k => one(g => { egg(g, n, 'white', [0, .048, 0], .058, .050, .058, g.count(12, 7, 5), g.count(7, 5, 3)); const c = g.count(12, 7, 5); g.skin(n, 'plum', steps(c, 0, 2 * PI), steps(g.count(4, 3, 2), .0001, 1.45), (a, v) => [.060 * sin(v) * cos(a), .048 + .052 * cos(v), .060 * sin(v) * sin(a)], (a, v) => [sin(v) * cos(a), cos(v), sin(v) * sin(a)], undefined, 1, true); if (lod < 2) for (let i = 0; i < 3; i++) g.tube(n, 'green', [0, .095, 0], [.03 * cos(i * 2.1 + k), .15 + .02 * i, .03 * sin(i * 2.1 + k)], .005, 4); })),
    potato: [0, 1].map(k => one(g => { egg(g, n, 'potato', [0, .036, 0], .044 + .008 * k, .036, .062, g.count(9, 6, 4), g.count(6, 4, 3)); })),
  } satisfies Record<Fruit, Press[]>;
}
const CRATE = [.38, .47] as const, GOODS: Fruit[] = ['leek', 'carrot', 'cabbage', 'tomato', 'turnip', 'potato'];
const PLAN: Record<Fruit, [across: number, along: number, layers: number]> = { leek: [3, 4, 1], carrot: [2, 7, 2], cabbage: [2, 2, 2], tomato: [4, 5, 2], turnip: [3, 4, 2], potato: [3, 4, 2] };
/** a crate with one kind of thing in it, its middle on the ground at nought; the high side is where the market woman stands */
function crate(lod: number, kind: Fruit, shop: ReturnType<typeof grocer>, seed: number) {
  const g = new Press(lod), n = 'x', [a, b] = CRATE, t = .012, r = 0, slats = lod === 2 ? [.075] : [.04, .115], high = lod === 2 ? .15 : .062;
  for (const s of sides) for (const h of slats) { g.box(n, 'crate', [s * a / 2, h, 0], [t, high, b], r); g.box(n, 'crate', [0, h, s * b / 2], [a, high, t], r); } g.box(n, 'crate', [0, .008, 0], [a, .012, b], 0);
  if (!lod) for (const s of sides) for (const f of sides) g.box(n, 'crate', [s * (a / 2 - .014), .078, f * (b / 2 - .014)], [.022, .15, .022], 0);
  const [na, nb, nl] = PLAN[kind], rr = kind === 'cabbage' ? .115 : kind === 'potato' ? .055 : kind === 'turnip' ? .07 : .05;
  for (let l = lod === 2 ? nl - 1 : 0; l < nl; l++) for (let i = 0; i < na - l; i++) for (let j = 0; j < nb - l; j++) {
    if (lod === 2 && (i + j) % 2) continue; const q = dice(i, j, l, seed), x = (i + .5 + .5 * l) / na * a - a / 2, z = (j + .5 + .5 * l) / nb * b - b / 2, o: V = [x + (q - .5) * .012, .016 + l * rr * 1.25 + (kind === 'leek' ? 0 : .02), z], of = shop[kind], k = .92 + .16 * dice(j, i, seed);
    if (kind === 'carrot') put(g, n, of[i % of.length]!, plus(o, Y, .02), facingTo(PI / 2 + (q - .5) * .4), k); else put(g, n, of[Math.floor(q * of.length)]!, o, facingTo(q * 6), k);
  }
  return g;
}
function goods(p: Press) {
  const shop = grocer(p.lod), made = new Map<string, Press>(), get = (k: Fruit, seed: number) => { const key = k + seed % 2; if (!made.has(key)) made.set(key, crate(p.lod, k, shop, seed % 2)); return made.get(key)!; };
  const low: Fruit[] = ['leek', 'carrot', 'cabbage', 'tomato', 'turnip', 'potato'], high: Fruit[] = ['cabbage', 'leek', 'turnip', 'cabbage', 'leek', 'carrot'];
  for (const s of sides) {
    for (const [x, z] of [[.80, 1.62], [.42, 1.90]] as const) p.box(body, 'wood', at(s * x, -.94, z), [.05, .32, 3.16], 0); if (p.lod < 2) for (const y of [-2.48, -.94, .60]) p.box(body, 'wood', at(s * .60, y, 1.75), [.42, .04, .04]);
    for (const [row, x, z] of [[low, .82, 1.79], [high, .43, 2.07]] as const) for (const [i, kind] of row.entries()) {
      // two crates go together: each pair works a little for itself on a rough road
      const y = -2.24 + .52 * i, name = `strapped_${row === low ? 'low' : 'high'}${i >> 1}_${tag(s)}`, lean = s * .40; p.node(name, at(s * x, -2.24 + .52 * ((i >> 1) * 2 + .5), z)); put(p, name, get(kind, i), at(s * x, y, z), facingTo(s > 0 ? 0 : PI, lean));
    }
    if (p.lod < 2) for (const [i, kind] of low.entries()) { // what it costs is written on the cards
      const o = at(s * 1.045, -2.24 + .52 * i, 1.795), k = GOODS.indexOf(kind), up = unit([-s * .42, 1, 0]), out = unit([s, .42, 0]); if (p.lod < 2) p.box(body, 'white', o, [.006, .115, .20], 0, undefined, [out, up, Z]);
      p.skin(body, 'plate', [-.095, .095], [-.052, .052], (u, v) => plus(plus(plus(o, out, .0045), Z, -u * s), up, v), out, (_, u, v) => [(12 + (k % 3) * 250 + (u / .19 + .5) * 238) / 1024, (724 + Math.floor(k / 3) * 142 + (.5 - v / .104) * 130) / 1024]);
    }
    for (const i of [0, 1, 2]) { const name = `leek_${i * 2 + (s > 0 ? 1 : 0)}`, o = at(s * .90, -1.9 + 1.0 * i, 1.98); p.node(name, o); for (const [k, x] of ([[1, 0], [0, -.03], [2, .035]] as const).slice(0, p.lod === 2 ? 1 : 3)) put(p, name, shop.leek[k]!, plus(o, [x, -.25, x * .6])); p.box(name, 'rope', plus(o, Y, -.10), [.11, .02, .07], 0); } // three to a side fly to the crowd (src/gfx/shed/trucks.ts); until then nobody sees them
    // The scales hang from the awning.
    const name = 'wobble_scales_' + tag(s), o = at(s * 1.13, .46, 2.90), c = plus(o, Y, -.25), n = p.count(28, 16, 8); p.node(name, o); p.tube(name, 'brass', o, plus(o, Y, -.14), .006, p.count(6, 4, 3));
    if (!p.lod) {
      p.tube(name, dark, o, plus(o, Y, .044), .009, 7);
      for (const f of sides) stud(p, name, plus(c, X, f * .038), mul(X, f), .009, 'brass');
    }
    p.lathe(name, 'brass', c, X, [[-.030, .001], [-.030, .098], [-.020, .106], [.020, .106], [.030, .098], [.026, .092]], n); for (const f of sides) p.lathe(name, 'white', c, mul(X, f), [[.027, .094], [.029, .001]], n);
    if (p.lod < 2) for (const f of sides) { for (let i = 0; i < 12; i++) { const a = i * PI / 6; p.tube(name, black, plus(c, [f * .031, .074 * cos(a), .074 * sin(a)]), plus(c, [f * .031, .086 * cos(a), .086 * sin(a)]), .0025, 3); } p.tube(name, 'caliper', plus(c, X, f * .034), plus(c, [f * .034, .055, -.045]), .004, 4); }
    for (const a of p.lod === 2 ? [0, 2.1] : [.5, 2.6, 4.7]) p.tube(name, bright, plus(c, Y, -.10), plus(c, [.115 * cos(a), -.32, .115 * sin(a)]), .003, 3); p.lathe(name, 'brass', plus(c, Y, -.37), Y, [[0, .001], [.012, .070], [.050, .118], [.055, .120], [.050, .112], [.016, .066], [.006, .001]], n);
    put(p, name, shop.leek[0]!, plus(c, [0, -.352, .10]), [Y, mul(Z, -1), X], .8);
  }
}

function draw(p: Press) {
  running(p, spec, { frame: FRAME, ends: [-2.52, 2.28], front: AXLE, rears: [-AXLE], rim: .33 }); motor(p, .30, 1.06, 1.0, { side: 1 });
  for (const s of sides) tank(p, -.98, -.28, s * .84, .90, .205); tailpipe(p, 'underbody', bright, [at(.42, .62, 1.05), at(.62, .46, .93), at(.88, .26, .885), at(1.10, .06, .90)], .052, p.count(20, 12, 6));
  front(p); stall(p); goods(p); stern(p, { y: -2.585, z: 1.29 - .12, x: .98, flap: [-2.44, .93, 1.10, .56, .42], bar: .99, plate: [.0, 1.17] });
}
/** On the shelf in front of the driver sits a small relation of somebody from rallycross, and nods. */
function inside(p: Press) {
  const o = at(-.16, 2.155, 2.236), g = new Press(p.lod), name = 'wobble_cousin'; p.node(name, o); egg(g, 'x', 'white', [0, .058, 0], .050, .046, .050); g.skin('x', 'plum', steps(p.count(16, 10, 6), 0, 2 * PI), steps(p.count(5, 4, 2), .0001, 1.4), (a, v) => [.052 * sin(v) * cos(a), .058 + .048 * cos(v), .052 * sin(v) * sin(a)], (a, v) => [sin(v) * cos(a), cos(v), sin(v) * sin(a)], undefined, 1, true);
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .4, tip: V = [.045 * cos(a), .17 + .015 * (i % 2), .045 * sin(a)]; g.tube('x', 'green', [0, .10, 0], tip, .004, 4); if (p.lod < 2) egg(g, 'x', 'green', tip, .016, .024, .016, 7, 5); } for (const s of sides) egg(g, 'x', black, [s * .016, .066, .047], .0045, .006, .004, 6, 4);
  put(p, name, g, o); p.lathe(name, bright, o, Y, [[0, .034], [.006, .034], [.012, .012], [.014, .001]], p.count(16, 9, 5));
  p.box('interior', 'interior', at(0, 1.92, 1.50), [1.90, .05, 1.16], 0, hide, undefined, .5); p.box('interior', 'interior', at(0, 1.60, 1.60), [.40, .24, 1.0], p.lod ? 0 : .05, hide, undefined, .6);
  for (const x of [spec.eye[0], -spec.eye[0]]) p.box('interior', 'interior', at(x, 1.56, 1.60), [.44, .22, .46], p.lod ? 0 : .04, hide, undefined, .5);
}
await make({
  id, draw, inside, mate: [-.47, spec.eye[1], spec.eye[2]], dash: 1.78, revs: 3500, mud: 2.9, lamps: { head: sides.map(s => at(s * .66, 2.60, 1.70)), drive: [], brake: sides.map(s => at(s * .80, -2.61, 1.17)) },
  table: { crate: plain([.50, .30, .14], .75), white: plain([.80, .79, .74], .55), pale: plain([.40, .60, .20], .55), green: plain([.075, .24, .045], .5), carrot: plain([.86, .27, .035], .55), tomato: plain([.70, .035, .022], .28), plum: plain([.38, .06, .27], .45), potato: plain([.46, .31, .14], .8), rope: plain([.72, .66, .50], .9) },
  block(p) {
    p.box(body, paint, at(0, 1.76, 2.02), [2.0, 1.76, 1.56], 0, () => [.10, .10]); p.box(body, 'wood', at(0, -.90, 1.50), [2.12, .52, 3.32]); p.box(body, 'crate', at(0, -.90, 1.98), [1.7, .45, 3.1]);
    for (const s of sides) { p.skin(body, paint, [BACK, FORE], [0, EDGE], (y, x) => at(s * x, y, rise(x, y)), [s * .3, 1, 0], printed(id, 'awning' + tag(s), developed)); p.skin(body, paint, [BACK, FORE], [0, 1], (y, t) => at(s * EDGE, y, 2.965 - .17 * t), [s, 0, 0], printed(id, 'awning' + tag(s), developed)); for (const y of [-2.48, .68]) p.tube(body, 'wood', at(s * 1.02, y, 1.7), at(s * 1.02, y, 2.97), .04, 4); for (const y of [AXLE, -AXLE]) p.tube(body, 'tyre', at(s * .75, y, spec.radius), at(s * 1.11, y, spec.radius), spec.radius, 14, true); }
    p.skin(body, paint, [BACK, FORE], [-EDGE, 0, EDGE], (y, x) => at(x, y, rise(x, y) - .03), [0, -1, 0], printed(id, 'awningR', developed)); p.box(body, dark, at(0, -.1, .98), [1.3, .36, 4.8]);
  },
});
