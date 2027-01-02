/** The Soup Kitchen: the Kitchen Sink with its side open, so that one sees the sink. bun art/trucks/dressed/soupkitchen.ts. Its measures are those of the clay (../kitchensink.py). */
import { CAR_SPEC } from '../../../src/contracts.ts';
import { above, block, less, pane, round, type Flat, type Solid } from '../shape.ts';
import { access, coach, sealDoor } from '../norrbo.ts';
import { F, X, Y, Z, at, beam, black, body, both, bright, cab, dark, drape, egg, facing, flow, hide, lamp, make, mirror, motor, mul, paint, pipe, plain, plate, plus, printed, put, reveal, running, seal, sheet, sides, steps, stern, stud, tailpipe, tank, unit, well, wiper, Press, type UV, type V } from '../parts.ts';
import { rounded, wheel } from '../kit.ts';

const id = 'soupkitchen', spec = CAR_SPEC[id], AXLE = spec.wheelbase / 2, FRAME = 1.16, HIGH = .72, R = .87, IN = .54, { sin, cos, PI, abs, min, max } = Math;
const first: UV = () => [.905, .985], second: UV = () => [.985, .985], third: UV = () => [.945, .985];
const cabin: Solid = (x, y, z) => block(x, y - 2.03, z - 2.10, 1.18, .84, .98, .07), box: Solid = (x, y, z) => block(x, y + .98, z - 2.42, 1.24, 2.10, 1.12, .05);
const HOLE = pane(1.86, .56, .05, [-1.02, 2.66]), DOOR = less(pane(.58, .84, .06, [2.10, 2.18]), round(R + .02, [AXLE, HIGH]));

function front(p: Press) {
  cab(p, { f: cabin, uv: s => s === 'B' || s === 'U' ? first : printed(id, s), door: DOOR, window: pane(.50, .38, .05, [2.10, 2.56]), from: [2.10, 2.56], front: [{ pane: pane(.50, .40, .05, [.555, 2.56]), from: [.555, 2.56] }], halves: true, hinge: at(1.18, 2.66, 2.1), handle: [1.62, 2.06], arch: [AXLE, HIGH, R], sill: above(1.14) });
  for (const [y, to] of [[2.03, (a: number) => abs(a) - IN - .02], [2.80, above(2.74)]] as const) sheet(p, 'underbody', 'underbody', cabin, 'U', { from: [0, y], to: both(facing(cabin, 'U'), to), tol: .03 }); well(p, AXLE, HIGH, R, IN, 1.18, 1.13, { lip: .014 });
  // The grille is a shelf, and the lamps stand on it.
  p.box(body, black, at(0, 2.878, 1.80), [2.16, .35, .05], 0); for (const d of [-.185, 0, .185]) p.box(body, 'wood', at(0, 2.905, 1.80 + d), [2.22, .032, .07], p.lod ? 0 : .007); for (const x of [-1.095, -.62, -.21, .21, .62, 1.095]) p.box(body, 'wood', at(x, 2.904, 1.80), [.032, .37, .066], p.lod ? 0 : .007);
  for (const s of sides) for (const z of [1.895, 1.705]) for (const x of [.98, .76]) { lamp(p, 'lamps', at(s * x, 2.915, z), .070, 'lamp_head'); if (p.lod < 2) p.lathe(body, bright, at(s * x, 2.90, z), F, [[0, .082], [.018, .080], [.026, .0725]], p.count(24, 12, 6)!); }
  if (p.lod < 2) for (const x of [-.415, 0, .415]) for (const z of [1.705, 1.895]) for (const d of [-.045, -.015, .015, .045]) p.box(body, 'alu', at(x, 2.912, z + d), [.38, .012, .02], 0);
  for (const s of sides) {
    mirror(p, s, { y: 2.70, z: 2.55, x: 1.44, foot: 1.16, high: .24, wide: .22 }); wiper(p, cabin, s, s * .555 + .34, 2.17, .48, .13); p.box('lamps', 'lamp_indicator', at(s * 1.185, 2.70, 1.60), [.016, .06, .10], p.lod ? 0 : .006);
    pipe(p, 'bumper_F', 'caliper', steps(12, 0, 2 * PI).map(t => at(s * .45 + .05 * cos(t), 3.175 + .06 * sin(t), 1.20)), .015, p.count(16, 10, 6)!, p.count(7, 5, 3)!);
    if (p.lod < 2) { for (const z of [1.62, 2.72]) p.box(body, black, at(s * 1.188, 2.685, z), [.022, .10, .05], .006); pipe(p, body, bright, [at(s * 1.17, 1.33, 1.85), at(s * 1.245, 1.33, 1.88), at(s * 1.245, 1.33, 2.66), at(s * 1.17, 1.33, 2.69)], .013, p.count(12, 7, 3)!, p.count(7, 5, 3)!); }
    p.box('bumper_F', 'alu', at(s * 1.12, 2.96, 1.20), [.09, .20, .26], p.lod ? 0 : .015); p.box('underbody', dark, at(s * 1.04, 1.06, .96), [.18, .03, .24], p.lod ? 0 : .008); for (const x of p.lod === 2 ? [] : sides) p.tube('underbody', dark, at(s * 1.04 + x * .08, 1.06, .97), at(s * 1.04 + x * .08, 1.10, 1.18), .012, 6);
  }
  p.box('bumper_F', 'alu', at(0, 3.10, 1.20), [2.33, .20, .09], p.lod ? 0 : .015); for (const x of [-.44, .44]) p.box('bumper_F', dark, at(x, 2.90, 1.12), [.08, .14, .36]); plate(p, 'bumper_F', at(0, 3.15, 1.20), .48, -1);
  for (const f of [1, -1]) p.skin('bumper_F', 'alu', [-.56, .56], [0, 1, 2], (x, i) => at(x, [3.08, 2.88, 2.45][i]!, [1.10, .90, .86][i]! + .004 * f), mul(unit([0, .6, -.8]), f));
}

/** The box: a long hole on the right, shutters on the left */
function house(p: Press) {
  const arch: Flat = round(R, [-AXLE, HIGH]), low = above(1.31), corner: Flat = (a, b) => min(abs(a) - IN, R - Math.hypot(-3.08 + AXLE, b - HIGH));
  sheet(p, body, paint, box, 'R', { from: [-1.02, 2.66], hole: HOLE, to: less(both(facing(box, 'R'), low), arch), uv: printed(id, 'R') }); reveal(p, body, 'white', box, 'R', HOLE, [-1.02, 2.66], .10); seal(p, body, 'alu', box, 'R', HOLE, [-1.02, 2.66], .020, .004, p.count(72, 40, 20)!);
  sheet(p, body, paint, box, 'L', { from: [-1.02, 2.66], to: less(both(facing(box, 'L'), low), arch), uv: printed(id, 'L') }); sheet(p, body, paint, box, 'T', { from: [0, -.98], to: facing(box, 'T'), uv: printed(id, 'T') });
  sheet(p, body, paint, box, 'F', { from: [0, 2.42], to: both(facing(box, 'F', { deep: -4 }), low), uv: printed(id, 'F'), deep: -4 }); sheet(p, body, paint, box, 'B', { from: [0, 2.42], to: both(facing(box, 'B'), low, corner), uv: printed(id, 'B') });
  for (const [y, to] of [[-.95, (a: number) => abs(a) - IN - .02], [.10, above(-1.12)], [-2.96, (_: number, b: number) => b + 2.78]] as [number, Flat][]) sheet(p, 'underbody', 'underbody', box, 'U', { from: [0, y], to: both(facing(box, 'U'), to), tol: .03 }); well(p, -AXLE, HIGH, R, IN, 1.24, 1.31, { lip: .014 });
  for (let i = 0; i < 6; i++) { const y = -2.55 + .612 * i; p.box(body, paint, at(-1.236, y, 2.66), [.03, 1.10, .58], p.lod ? 0 : .010, second); if (p.lod < 2) for (const z of steps(p.count(10, 5, 2)!, 2.20, 3.12)) p.box(body, paint, at(-1.253, y, z), [.010, .026, .54], 0, second); if (p.lod < 2) p.box(body, 'brass', at(-1.262, y, 2.15), [.016, .03, .14], p.lod ? 0 : .005); }
  for (const s of sides) for (const y of s > 0 ? [-2.58, -.94, -.32, .30] : [-.94, -.32, .30]) if (p.lod < 2) egg(p, body, 'brass', at(s * 1.262, y + .20, 1.82), .018, .018, .018, p.count(10, 6, 4), p.count(6, 4, 3));
  coach(p, 3.54, third, true);
  if (!p.lod) {
    for (const s of sides) {
      for (const y of s > 0 ? [-2.58, -.94, -.32, .30] : [-.94, -.32, .30]) {
        sealDoor(p, s, y, 1.72, .56, .47);
        p.lathe(body, 'brass', at(s * 1.241, y + .20, 1.82), mul(X, s), [[-.001, .035], [.009, .033], [.010, .014]], 12);
      }
      for (const x of [.21, .62, 1.095]) for (const z of [1.615, 1.985])
        stud(p, body, at(s * x, 2.940, z), F, .009, 'brass');
    }
    for (let i = 0; i < 6; i++) {
      const y = -2.55 + .612 * i;
      for (const h of [2.17, 3.16]) for (const d of [-.24, .24]) stud(p, body, at(-1.253, y + d, h), mul(X, -1), .010, 'brass');
      p.box(body, black, at(-1.257, y, 2.15), [.012, .068, .203]);
      p.box(body, bright, at(-1.261, y, 3.131), [.008, .032, .536]);
    }
    // A folding serving shelf over the lockers. Its double stripe returns along the front.
    p.box(body, 'plate', at(1.313, -1.02, 2.081), [.208, .048, 3.792], .012, counter);
    p.box(body, bright, at(1.414, -1.02, 2.075), [.016, .058, 3.790], .007);
    p.box(body, 'red', at(1.424, -1.02, 2.076), [.009, .026, 3.764]);
    for (const y of [-2.656, -1.695, -.22, .64]) {
      beam(p, body, 'alu', at(1.240, y, 1.955), at(1.391, y, 2.055), .024, .025);
      p.box(body, 'alu', at(1.248, y, 2.00), [.022, .138, .054]);
      stud(p, body, at(1.261, y, 1.955), X, .010, dark);
    }
    for (const y of [-2.885, .845]) for (const z of [2.165, 2.627, 3.136])
      stud(p, body, at(1.264, y, z), X, .009, dark);
  }
  // the roller blind over the hole, rolled up
  for (let i = 0; i < 3; i++) p.box(body, 'alu', at(1.185, -1.02, 3.205 - .052 * i), [.022, .046, 3.66], p.lod ? 0 : .008);
  // a chimney with a hat, a rail, a ladder
  const c = at(.62, -1.02, 0), n = p.count(28, 16, 8)!; p.lathe(body, 'alu', c, Y, [[3.52, .13], [3.56, .115], [3.58, .105], [4.16, .105], [4.16, .09], [4.0, .088]], n); p.lathe(body, black, c, Y, [[4.02, .09], [4.021, .001]], n); p.lathe(body, 'alu', c, Y, [[4.23, .001], [4.24, .20], [4.25, .185], [4.36, .02], [4.366, .001]], n);
  if (p.lod < 2) for (const q of [.3, 2.4, 4.5]) p.tube(body, dark, plus(c, [.1 * cos(q), 4.12, .1 * sin(q)]), plus(c, [.13 * cos(q), 4.25, .13 * sin(q)]), .008, 5);
  for (const s of sides) { pipe(p, body, 'alu', [at(s * 1.16, 1.0, 3.52), at(s * 1.16, .98, 3.67), at(s * 1.16, .90, 3.70), at(s * 1.16, -2.86, 3.70), at(s * 1.16, -2.94, 3.67), at(s * 1.16, -2.96, 3.52)], .016, p.count(24, 12, 6)!, p.count(8, 5, 3)!); if (p.lod < 2) for (const y of [.2, -.6, -1.4, -2.2]) p.tube(body, 'alu', at(s * 1.16, y, 3.53), at(s * 1.16, y, 3.70), .012, 6); }
  access(p, 3.54, true);
}

/** wheels on the roof, wheels at the back: it is the truck that has one of everything */
function spares(p: Press) {
  const g = new Press(min(2, p.lod + 1)); wheel(g, 'x', [0, 0, 0], 1, spec.radius, spec.tyre, .35); const flat: V[] = [Y, mul(X, -1), Z];
  for (const [i, y] of [-2.16, .20].entries()) {
    const name = 'strapped_tyres_' + (i ? 'F' : 'R'), o = at(0, y, 3.54); p.node(name, o); put(p, name, g, at(.05, y, 3.55 + spec.tyre), flat); put(p, name, g, at(-.05, y + .04, 3.55 + spec.tyre * 3 + .01), flat);
    if (!p.lod) for (const x of [-.24, .24]) {
      const buckle = at(x, y + .372, 3.56 + spec.tyre * 4 + .028);
      p.box(name, black, buckle, [.088, .027, .132], .006);
      p.box(name, bright, plus(buckle, Y, .018), [.074, .012, .064]);
    }
    for (const x of [-.24, .24]) { const h = 3.56 + spec.tyre * 4 + .015, line: V[] = [at(x, y - .72, 3.545), at(x, y - .64, h), at(x, y + .68, h), at(x, y + .76, 3.545)]; for (let k = 0; k < 3; k++) beam(p, name, paint, line[k]!, line[k + 1]!, .06, .008, k === 1 ? Y : F, 0, third); }
  }
  for (const s of sides) { put(p, body, g, at(s * .64, -3.10 - spec.tyre, 2.03), [Z, Y, mul(X, -1)]); p.tube(body, dark, at(s * .64, -3.06, 2.03), at(s * .64, -3.42, 2.03), .05, p.count(12, 7, 4), true); }
}

const WALL = .32, EDGE = 1.14, TOP = 2.108, HOOK = 3.12, SINK = [.76, -.41] as const;
function pot(p: Press, name: string, m: string, o: V, r: number, h: number, lid = true) {
  const n = p.count(28, 16, 8)!; if (p.lod === 2) return p.lathe(name, m, o, Y, [[0, r], [h, r], [h + .03, .001]], n);
  p.lathe(name, m, o, Y, [[0, .0001], [0, r * .96], [.01, r], [h, r], [h + .004, r + .008], [h + .004, r - .004], [.02, r - .006], [.02, .0001]], n);
  for (const s of p.lod === 2 ? [] : sides) pipe(p, name, m, [[0, h * .75, s * r], [0, h * .78, s * (r + .035)], [0, h * .70, s * (r + .035)], [0, h * .62, s * r]].map(q => plus(o, q as V)), .007, p.count(10, 6, 3)!, p.count(6, 4, 3)!);
  if (lid) { p.lathe(name, m, o, Y, [[h + .004, r + .006], [h + .022, r * .7], [h + .032, .02], [h + .032, .0001]], n); egg(p, name, black, plus(o, Y, h + .05), .017, .015, .017, p.count(10, 6, 4), p.count(6, 4, 3)); }
}
// The grain carries through the boards on either side of the sink and out to the serving ledge.
const counter: UV = ([x, h, d]) => [(512 + 120 * (2.97 - d)) / 1024, (478 + 65 * (x - WALL) + 150 * (TOP - h)) / 1024];
function kitchen(p: Press) {
  const white = 'white', tile: UV = ([, y, z]) => [(-z + 2.97) / 1.924, (3.284 - y) / 1.924], room = [-2.97, .93] as const, mid = (WALL + EDGE) / 2 + .002, wide = EDGE - WALL - .004, small = p.lod ? 0 : .008, n = p.count(20, 12, 6)!;
  p.skin(body, 'tiles', steps(2, ...room), [2.05, 3.284], (y, z) => at(WALL, y, z), X, tile, .95); for (const [y, f] of [[room[0], 1], [room[1], -1]] as const) p.skin(body, white, [WALL, 1.20], [2.05, 3.30], (x, z) => at(x, y, z), [0, 0, -f], undefined, .55); p.skin(body, white, [WALL, 1.20], [...room], (x, y) => at(x, y, 3.285), [0, -1, 0], undefined, .55); p.skin(body, black, [WALL, 1.20], [...room], (x, y) => at(x, y, 2.045), Y, undefined, .4);
  if (p.lod < 2) p.box(body, 'glow', at(.60, -1.0, 3.272), [.08, .02, 1.6], 0); // a strip light
  const plank = (x: number, y: number, a: number, b: number) => p.box(body, p.lod ? 'wood' : 'plate', at(x, y, TOP - .028), [a, .056, b], small, p.lod ? undefined : counter);
  plank(mid, -2.40, wide, 1.12); plank(mid, -.96, wide, .32); plank(mid, .06, wide, .20); plank(mid, .54, wide, .76); plank(EDGE - .03, -.41, .06, .78); plank(WALL + .06, -.41, .12, .78);
  // the sink itself
  const ring = rounded(1, 1, .2, p.count(4, 2, 1)!), line = [...ring, ring[0]!], rows: [number, number][] = [[1.06, 2.112], [1, 2.116], [.96, 2.100], [.92, 1.93], [.80, 1.91], [.001, 1.905]]; p.skin(body, bright, line.map((_, i) => i), rows.map((_, i) => i), (i, j) => { const [k, z] = rows[j]!, q = line[i]!; return at(SINK[0] + q[0] * .30 * k, SINK[1] + q[1] * .36 * k, z); }, (i, j) => j < 2 ? Y : unit(at(-line[i]![0], -line[i]![1], j > 3 ? 3 : .3)), undefined, 1, true);
  const [sx, sy] = SINK; pipe(p, body, bright, [at(WALL + .07, sy, 2.10), at(WALL + .07, sy, 2.34), at(WALL + .13, sy, 2.45), at(WALL + .25, sy, 2.45), at(WALL + .31, sy, 2.34)], .017, p.count(24, 12, 6)!, p.count(10, 6, 4)!); if (p.lod < 2) for (const d of [-.13, .13]) p.lathe(body, bright, at(WALL + .07, sy + d, 2.105), Y, [[0, .030], [.02, .030], [.03, .012], [.06, .012], [.065, .026], [.08, .026], [.085, .001]], p.count(14, 8, 5)!);
  for (let i = 0; i < p.count(5, 4, 2)!; i++) p.lathe(body, white, at(sx + .04, sy - .24 + .04 * i, 2.10), unit(at(.1, .97, .25)), [[0, .001], [.002, .06], [.014, .095], [.018, .093], [.006, .06], [.004, .001]], n);
  // cooker
  const ck = -1.48; p.box(body, white, at(mid, ck, 1.79), [wide, .63, .70], small); p.box(body, black, at(mid + .002, ck, 2.098), [wide + .004, .028, .708], 0); for (const y of [ck + .17, ck - .17]) for (const r of p.lod === 2 ? [.10] : [.05, .10]) p.lathe(body, 'glow', at(.92, y, 2.113), Y, [[0, r + .008], [.003, r + .005], [.003, r - .005], [0, r - .008]], n);
  pot(p, 'strapped_pots', bright, at(.90, ck + .17, 2.117), .125, .17); pot(p, 'strapped_pots', 'red', at(.90, ck - .17, 2.117), .105, .11); pot(p, 'strapped_pots', 'copper', at(.52, ck + .15, 2.117), .10, .13);
  // A rail with pans. Each hangs on its own hook, and they all swing.
  p.tube(body, bright, at(.92, -2.80, HOOK), at(.92, -.02, HOOK), .012, p.count(9, 6, 4)); for (const y of [-2.75, -1.4, -.06]) p.tube(body, bright, at(.92, y, HOOK), at(.92, y, 3.285), .008, p.count(6, 4, 3));
  for (const [i, [y, r, m]] of ([[-2.60, .150, black], [-2.24, .120, 'copper'], [-1.93, .095, bright], [-1.05, .135, 'copper'], [-.74, .105, black]] as const).entries()) {
    const name = 'wobble_pan_' + (i + 1), o = at(.92, y, HOOK), c = plus(o, Y, -.20 - r), h = m === black ? 'wood' : black; p.node(name, o); p.lathe(name, m, c, X, [[-.02, .0001], [-.02, r * .85], [.022, r], [.022, r - .008], [-.008, r * .82], [-.008, .0001]], p.count(28, 16, 8)!);
    if (!p.lod) {
      p.lathe(name, bright, c, X, [[.015, r - .005], [.021, r + .002], [.025, r], [.025, r - .009]], 22);
      for (const t of [.033, .069, .151]) stud(p, name, plus(c, [.010, r + t, 0]), X, .005, 'brass');
      p.lathe(name, m, c, X, [[-.008, r * .66], [-.003, r * .66], [-.003, r * .62]], 18);
    }
    p.box(name, h, plus(c, [.004, r + .085, 0]), [.012, .19, .026], small); if (p.lod < 2) pipe(p, name, bright, [plus(o, [.01, -.035, 0]), plus(o, [.012, .006, 0]), plus(o, [0, .018, 0]), plus(o, [-.014, .004, 0])], .004, 8, 4);
  }
  const name = 'wobble_spoons', o = at(.92, -.44, HOOK); p.node(name, o); for (const y of [-.52, -.44, -.36]) p.tube(name, bright, at(.92, y, HOOK), at(.92, y, 2.82), .006, p.count(6, 4, 3)); egg(p, name, bright, at(.92, -.52, 2.79), .022, .030, .030, p.count(10, 6, 4), p.count(6, 4, 3)); p.box(name, bright, at(.92, -.44, 2.785), [.005, .09, .056], 0); if (p.lod < 2) for (const d of [-.012, 0, .012]) p.tube(name, bright, at(.92, -.36 + d, 2.83), at(.92, -.36 + d, 2.76), .003, 4);
  // mugs and tins on the shelf
  p.box(body, 'wood', at(WALL + .10, -.95, 2.72), [.20, .028, 3.40], small); for (const [i, m] of ['red', white, 'yellow', 'green', white, 'red'].entries()) { const q = at(WALL + .11, -.30 + .14 * i, 2.735), k = p.count(14, 8, 5)!; p.lathe(body, m, q, Y, p.lod === 2 ? [[0, .038], [.09, .040], [.09, .001]] : [[0, .001], [0, .036], [.01, .040], [.09, .040], [.09, .036], [.015, .035], [.015, .001]], k); if (p.lod < 2) pipe(p, body, m, [[0, .075, -.038], [0, .065, -.066], [0, .03, -.064], [0, .02, -.038]].map(v => plus(q, v as V)), .005, 8, 4); }
  for (const [y, h] of [[-2.42, .165], [-2.28, .125], [-2.15, .095]] as const) p.lathe(body, 'brass', at(WALL + .10, y, 2.735), Y, [[0, .001], [0, .050], [.01, .054], [h, .054], [h, .056], [h + .025, .056], [h + .027, .001]], n);
  // Keep the menu below the rolled shutter and above the shelf.
  p.box(body, 'wood', at(WALL + .015, -1.48, 2.943), [.042, .364, .58], small);
  p.skin(body, 'tiles', [0, 1], [0, 1], (u, v) => at(WALL + .037, -1.75 + .54 * u, 3.109 - .332 * v), X, (_, u, v) => [.02 + .44 * u, .66 + .31 * v]);
  for (let i = 0; i < 9; i++) for (const f of [1, -1]) drape(p, body, i % 2 ? white : 'red', [.42 + .048 * i, .444 + .048 * i, .468 + .048 * i], [3.24, 2.65, 2.12], (y, z) => at(1.13 + .016 * sin((y - .42) / .048 * PI) + .003 * f, y, z), [f, 0, 0], undefined, f < 0 ? .6 : 1);
}

function draw(p: Press) {
  running(p, spec, { frame: FRAME, ends: [-3.08, 2.70], front: AXLE, rears: [-AXLE], rim: .35 }); motor(p, .12, 1.04, 1.1, { side: 1 });
  for (const s of sides) {
    tank(p, -.98, -.28, s * .92, .90, .23); tailpipe(p, 'underbody', bright, flow([at(s * .50, .06, .96), at(s * .86, .10, .80), at(s * 1.08, -.04, .74), at(s * 1.24, -.16, .72)], 24), .055, p.count(20, 12, 6)!, p.count(18, 11, 6)!);
    for (const y of [.42, .78]) { p.box('underbody', 'green', at(s * 1.10, y, 1.09), [.15, .40, .31], p.lod ? 0 : .03); if (p.lod < 2) { p.tube('underbody', black, at(s * 1.10, y - .07, 1.325), at(s * 1.10, y + .07, 1.325), .012, 6); p.tube('underbody', black, at(s * 1.10, y + .10, 1.28), at(s * 1.10, y + .10, 1.32), .025, 8, true); p.box('underbody', dark, at(s * 1.18, y, 1.09), [.012, .04, .33], 0); } }
  }
  front(p); house(p); kitchen(p); spares(p); stern(p, { y: -3.13, z: 1.24, x: 1.02, flap: [-AXLE - .78, 1.00, 1.16, .56, .42], bar: 1.00, plate: [0, 1.24] });
}
function inside(p: Press) {
  p.box('interior', 'interior', at(0, 2.02, 1.64), [2.24, .05, 1.54], 0, hide, undefined, .5); p.box('interior', 'interior', at(0, 1.80, 1.76), [.44, .24, 1.0], p.lod ? 0 : .05, hide, undefined, .6);
  const o = at(-.06, 2.39, 2.397); p.lathe('interior', 'yellow', o, Y, [[0, .001], [0, .036], [.01, .040], [.09, .040], [.09, .036], [.075, .035], [.074, .001]], p.count(16, 9, 5)!); pipe(p, 'interior', 'yellow', [[.038, .075, 0], [.066, .065, 0], [.064, .03, 0], [.038, .02, 0]].map(v => plus(o, v as V)), .005, 10, 5); // there is always tea
}
await make({
  id, draw, inside, mate: [-.50, spec.eye[1], spec.eye[2]], dash: 2.16, revs: 3000, mud: 3, lamps: { head: sides.map(s => at(s * .87, 2.93, 1.80)), drive: [], brake: sides.map(s => at(s * .84, -3.16, 1.24)) },
  table: { tiles: { textures: { color: 'kitchen_col.webp' }, roughness: .30 }, white: plain([.80, .79, .74], .45), red: plain([.55, .035, .03], .35), copper: plain([.62, .24, .10], .28, .9), glow: plain([1, .50, .22], .5), green: plain([.10, .26, .055], .5), yellow: plain([.82, .52, .05], .4) },
  block(p) {
    const own = printed(id, 'R'); p.box(body, paint, at(0, 2.03, 2.10), [2.36, 1.94, 1.66], 0, () => own(at(0, 2.2, 1.95), 0, 0)); for (const [z, h] of [[1.70, .78], [3.38, .30]] as const) p.box(body, paint, at(0, -.98, z), [2.48, h, 4.18], 0, () => own(at(0, 2.2, 1.95), 0, 0)); p.box(body, paint, at(-.46, -.98, 2.66), [1.55, 1.14, 4.18], 0, () => own(at(0, 2.2, 1.95), 0, 0)); p.box(body, dark, at(0, -.2, .98), [1.2, .36, 5.6]);
    for (const s of sides) { for (const y of [AXLE, -AXLE]) p.tube(body, 'tyre', at(s * .81, y, spec.radius), at(s * 1.19, y, spec.radius), spec.radius, 9, true); p.tube(body, 'tyre', at(s * .6, -3.1, 2.03), at(s * .6, -3.48, 2.03), .62, 8, true); } for (const y of [-2.16, .20]) p.tube(body, 'tyre', at(0, y, 3.55), at(0, y, 4.31), .63, 9, true);
  },
});
