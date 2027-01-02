/** The Centopiedi: the Millepiedi as what it is called after. bun art/trucks/dressed/centopiedi.ts. Its measures are those of the clay (../millepiedi.py), moved back by 15 cm: the game's middle lies between the front axle and the middle of the pair behind. */
import { CAR_SPEC } from '../../../src/contracts.ts';
import { above, block, less, pane, round, type Flat, type Solid } from '../shape.ts';
import { F, X, Y, Z, at, black, body, both, bright, cab, dark, egg, facing, flow, hide, make, mirror, motor, mul, outward, paint, pipe, plain, plate, plus, printed, running, seal, sheet, sides, spot, steps, stern, stud, tag, tailpipe, tank, taper, unit, well, wiper, Press, type UV, type V } from '../parts.ts';

const id = 'centopiedi', spec = CAR_SPEC[id], B = .15, FRONT = 1.95 - B, MID = -.95 - B, REAR = -2.35 - B, FRAME = 1.18, { sin, cos, PI, abs, sqrt, min, max, hypot } = Math;
const first: UV = () => [.905, .985], second: UV = () => [.985, .985], third: UV = () => [.945, .985];
/** room for the wheels, outside the frame only: from the side round holes, from before and behind a corner that is left out */
const HIGH = .72, R = .86, IN = .52, cutAt = (y: number): Flat => (a, b) => min(abs(a) - IN, max(...[FRONT, MID, REAR].map(q => R - hypot(y - q, b - HIGH))));
const head: Solid = (x, y, z) => block(x, y - 2.15, z - 1.92 + .10 * max(0, y - 2.25), 1.20, .88, .84, .44);
const SCREEN = pane(.86, .315, .20, [0, 2.215]), WINDOW = pane(.40, .28, .16, [2.01, 2.24]), DOOR = less(pane(.50, .72, .20, [1.99, 2.04]), round(.885, [FRONT, .72]));
const GRIN: Flat = (a, b) => { const c = sqrt(max(0, 1 - (a / .62) ** 2)); return max(1.50 - .13 * c - b, b - 1.565 + .025 * c, abs(a) - .605); };

function face(p: Press) {
  cab(p, { f: head, uv: s => s === 'B' || s === 'U' ? first : printed(id, s), door: DOOR, window: WINDOW, from: [2.01, 2.24], front: [{ pane: SCREEN, from: [0, 2.215] }], hinge: at(1.20, 2.47, 2.0), handle: [1.62, 1.90], arch: [FRONT, HIGH, R], rear: cutAt(1.27), sill: above(1.13) });
  for (const [y, to] of [[2.15, (a: number) => abs(a) - IN - .02], [2.75, above(2.60)]] as const) sheet(p, 'underbody', 'underbody', head, 'U', { from: [0, y], to: both(facing(head, 'U'), to), tol: .03 }); well(p, FRONT, HIGH, R, IN, 1.2, 1.10, { lip: .014, skin: head });
  // A grin with four teeth is the grille.
  sheet(p, body, black, head, 'F', { from: [0, 1.50], to: GRIN, under: -.004, tol: .02 }); seal(p, body, bright, head, 'F', GRIN, [0, 1.50], .013, .006, p.count(80, 40, 16)!);
  for (const x of [-.27, -.09, .09, .27]) { const w = spot(head, 'F', x, 1.475); p.box(body, 'white', at(x, w[1] + .010, 1.47 + .25 * x * x), [.092, .066, .028], p.lod ? 0 : .010); }
  for (const s of sides) {
    // Its eyes sit on the forehead, and light the road.
    const e = at(s * .56, 2.55, 2.74), n = p.count(30, 16, 9)!, k = p.count(18, 10, 5)!; egg(p, body, paint, plus(e, F, -.03), .215, .215, .20, n, k, first, 1.90); egg(p, 'lamps', 'lamp_head', plus(e, [0, -.012, -.045]), .180, .180, .182, n, k, undefined, 1.95);
    pipe(p, body, bright, steps(18, -.30, PI + .30).map(t => plus(e, [.185 * cos(t), -.012 + .185 * sin(t), -.045])), .012, p.count(40, 20, 9)!, p.count(8, 5, 3)!);
    const look = unit([-s * .12, -.06, -1]), c = plus(plus(e, [0, -.012, -.045]), look, .180); p.lathe('lamps', black, c, look, [[-.03, .080], [.004, .076], [.016, .058], [.021, .001]], p.count(24, 14, 7)!); if (p.lod < 2) egg(p, 'lamps', 'white', plus(c, [.026, .028, -.017]), .014, .014, .010, 8, 5);
    if (!p.lod) {
      // Twin irises, a black edge around the white, and a polished brow.
      p.lathe('lamps', 'leaf', c, look, [[-.029, .097], [-.008, .083], [.002, .076]], 22);
      p.lathe('lamps', dark, c, look, [[-.032, .101], [-.024, .097], [-.022, .094]], 22);
      pipe(p, body, black, steps(16, .16, PI - .16).map(t => plus(e, [.177 * cos(t), -.012 + .177 * sin(t), -.067])), .0075, 20, 5);
      for (const h of [1.418, 1.864]) stud(p, body, at(s * 1.217, 2.50, h), mul(X, s));
      const q = at(s * .747, 3.087, 1.18);
      p.lathe('bumper_F', dark, q, X, [[-.065, .053], [-.060, .060], [.060, .060], [.065, .053]], 16);
      stud(p, 'bumper_F', plus(q, F, .060), F, .012);
    }
    // Feelers, which feel every stone
    const name = 'wobble_feeler_' + tag(s), o = at(s * .24, 2.27, 2.75), line: V[] = [o, plus(o, at(s * .10, .10, .42)), plus(o, at(s * .24, .42, .72)), plus(o, at(s * .32, .80, .66))]; p.node(name, o); taper(p, name, black, line, t => .018 - .009 * t, p.count(24, 12, 5)!, p.count(8, 5, 3)!); egg(p, name, paint, line[3]!, .055, .055, .055, p.count(16, 10, 6), p.count(10, 6, 4), third); p.lathe(body, black, plus(o, Y, -.005), Y, [[0, .048], [.02, .048], [.06, .028], [.075, .018], [.076, .001]], p.count(16, 9, 5)!);
    if (!p.lod) {
      const direction = unit(plus(line[1]!, o, -1));
      p.lathe(body, 'alu', o, Y, [[0, .054], [.012, .054], [.017, .046]], 14);
      for (const d of [.077, .101, .125, .149])
        p.lathe(name, 'rubber', o, direction, [[d - .010, .016], [d, .026], [d + .010, .016]], 10);
      egg(p, name, 'white', plus(line[3]!, [.018, .023, -.045]), .009, .009, .007, 8, 4);
    }
    mirror(p, s, { y: 2.62, z: 2.24, x: 1.43, foot: 1.12, high: .20, wide: .20 }); wiper(p, head, s, s * .14 + .36, 1.955, .46, .10);
    pipe(p, 'bumper_F', 'caliper', steps(12, 0, 2 * PI).map(t => at(s * .45 + .05 * cos(t), 3.145 + .06 * sin(t), 1.16)), .015, p.count(16, 10, 6)!, p.count(7, 5, 3)!); { const a = spot(head, s > 0 ? 'R' : 'L', 2.62, 1.50); p.lathe('lamps', 'lamp_indicator', at(...a), outward(head, a), [[-.01, .045], [.012, .040], [.02, .022], [.022, .001]], p.count(16, 10, 6)!); }
    if (p.lod < 2) { for (const z of [1.42, 1.86]) p.box(body, black, at(s * 1.205, 2.50, z), [.024, .11, .05], .006); pipe(p, body, bright, [at(s * 1.17, 1.50, 1.92), at(s * 1.25, 1.47, 1.95), at(s * 1.25, 1.47, 2.40), at(s * 1.17, 1.50, 2.43)], .013, p.count(12, 7, 3)!, p.count(7, 5, 3)!); }
    p.box('underbody', dark, at(s * 1.04, 1.24, .98), [.18, .03, .24], p.lod ? 0 : .008); for (const x of p.lod === 2 ? [] : sides) p.tube('underbody', dark, at(s * 1.04 + x * .08, 1.24, .99), at(s * 1.04 + x * .08, 1.24, 1.20), .012, 6);
  }
  pipe(p, 'bumper_F', 'alu', [at(-1.02, 2.62, 1.18), at(-1.03, 2.95, 1.18), at(-.94, 3.08, 1.18), at(0, 3.10, 1.18), at(.94, 3.08, 1.18), at(1.03, 2.95, 1.18), at(1.02, 2.62, 1.18)], .050, p.count(30, 18, 9)!, p.count(12, 8, 5)!);
  for (const f of [1, -1]) p.skin('bumper_F', 'alu', [-.56, .56], [0, 1, 2], (x, i) => at(x, [3.05, 2.85, 2.40][i]!, [1.14, .92, .88][i]! + .004 * f), mul(unit([0, .6, -.8]), f)); plate(p, 'bumper_F', at(0, 3.165, 1.18), .46, -1);
}

/** Six pieces with bellows between them. Every other one is hung from above, so on a rough road they work against each other. */
const CUT = steps(6, 1.36 - B, -3.42 - B), HALF = (CUT[0]! - CUT[1]!) / 2 - .028;
function segments(p: Press) {
  for (const [i, y] of [[0, 1.40 - B], ...CUT.slice(1, -1).map((y, i) => [i + 1, y])] as [number, number][]) { p.box(body, 'rubber', at(0, y, 1.80), [2.04, 1.04, i ? .20 : .28], p.lod ? 0 : .04); if (p.lod < 2) for (const d of [-.015, .015]) p.box(body, 'rubber', at(0, y + d, 1.80), [2.10, 1.10, .012], 0); }
  for (let i = 0; i < 6; i++) {
    const y = (CUT[i]! + CUT[i + 1]!) / 2, top = 2.60 - .02 * i + (i % 2 ? .05 : 0) - (i === 5 ? .14 : 0), z = (top + 1.20) / 2, half = 1.20 - (i === 5 ? .06 : 0), name = `strapped_segment_${i + 1}`, own = i % 2 ? second : first;
    const f: Solid = (a, b, c) => block(a, b - y, c - z, half, HALF, (top - 1.20) / 2, .20); p.node(name, at(0, y, i % 2 ? top : 1.24));
    for (const s of ['R', 'L'] as const) sheet(p, name, paint, f, s, { from: [y, 2.12], to: [FRONT, MID, REAR].reduce<Flat>((g, q) => less(g, round(R, [q, HIGH])), facing(f, s)), uv: printed(id, s) });
    sheet(p, name, paint, f, 'T', { from: [0, y], to: facing(f, 'T'), uv: printed(id, 'T') }); for (const s of ['F', 'B'] as const) sheet(p, name, paint, f, s, { from: [0, z], to: both(facing(f, s, { deep: -4.5 }), cutAt(y + (s === 'F' ? HALF : -HALF))), uv: i === 5 && s === 'B' ? printed(id, 'B') : own, tol: p.count(.005, .015, .05), deep: -4.5 });
    if (p.lod < 2) sheet(p, name, 'underbody', f, 'U', { from: [0, y], to: i < 2 ? facing(f, 'U') : both(facing(f, 'U'), a => abs(a) - IN - .02), tol: .05 }); // what one sees of it from below, between the wheels
    for (const q of [MID, REAR]) well(p, q, HIGH, R, IN, half, 1.20, { name, from: y - HALF + .012, to: y + HALF - .012, lip: .012, edge: paint, uv: own, skin: f });
    if (!p.lod) for (const s of sides) {
      // Each shell carries its own hardware, so the six can still rock in opposite directions.
      for (const d of [-.139, .139]) stud(p, name, at(s * .29, y + d, top), Y, .013, dark);
      const catchAt = at(s * half, y - .158, 1.86);
      p.box(name, dark, catchAt, [.018, .093, .042], .008);
      stud(p, name, plus(catchAt, X, s * .01), mul(X, s), .010);
      if (i === 5) {
        const end = at(s * .875, y - HALF, 1.46);
        p.lathe(name, dark, end, Z, [[-.002, .078], [.012, .076], [.015, .059]], 16);
        p.lathe(name, 'lamp_tail', end, Z, [[.014, .062], [.030, .052], [.036, .0001]], 16);
        for (const h of [1.659, 2.129]) stud(p, name, at(s * .877, y - HALF, h), Z, .012);
      }
    }
    if (p.lod < 2) for (const d of [-.18, -.09, 0, .09, .18]) p.box(name, paint, at(0, y + d, top + .004), [.48, .022, .042], p.lod ? 0 : .008, own); // ribs along its back
  }
  if (p.lod < 2) for (const s of sides) for (const d of [-.18, -.09, 0, .09, .18]) p.box('strapped_segment_1', black, at(s * 1.198, .98 - B + d, 1.62), [.016, .26, .030], p.lod ? 0 : .007, undefined, [X, unit([0, 1, -.25]), unit([0, .25, 1])]); // it breathes behind its ears
}

function draw(p: Press) {
  running(p, spec, { frame: FRAME, ends: [-3.50, 2.60], front: FRONT, rears: [MID, REAR], rim: .35 }); motor(p, .30, 1.06, 1.35, { side: 1 }); motor(p, .95, 1.10, .5, { side: -1 });
  for (const s of sides) {
    tank(p, -.17, .62, s * .90, .92, .23); // two chimneys behind its ears
    const way = flow([at(s * .66, .35, 1.02), at(s * .95, .77, 1.00), at(s * 1.18, 1.00, 1.10), at(s * 1.29, 1.18, 1.50), at(s * 1.29, 1.22, 2.30), at(s * 1.29, 1.13, 2.86), at(s * 1.32, .95, 3.06)], 40); tailpipe(p, 'underbody', bright, way, .060, p.count(44, 22, 10)!, p.count(20, 12, 6)!);
    if (!p.lod) for (const z of [1.62, 2.34])
      stud(p, 'underbody', at(s * 1.358, 1.205, z), mul(X, s), .014);
    if (p.lod < 2) { for (const z of [1.62, 2.34]) p.lathe('underbody', black, at(s * 1.29, 1.205, z), Y, [[-.02, .062], [-.018, .070], [.018, .070], [.02, .062]], p.count(18, 10, 6)!); for (const z of [1.62, 2.34]) p.box('underbody', dark, at(s * 1.24, 1.21, z), [.10, .03, .05]); }
  }
  face(p); segments(p); stern(p, { y: -3.62, z: 1.10, x: .96, flap: [REAR - .76, 1.00, 1.14, .56, .44], bar: .90, plate: [0, 1.10] });
}
function inside(p: Press) {
  p.box('interior', 'interior', at(0, 2.0, 1.63), [2.10, .05, 1.30], 0, hide, undefined, .5); p.box('interior', 'interior', at(0, 1.75, 1.72), [.42, .20, .9], p.lod ? 0 : .05, hide, undefined, .6);
  // On the shelf lies a leaf, for the way.
  if (p.lod === 2) return;
  const o = at(.02, 2.60, 2.130), long = .13, n = p.lod ? 6 : 10;
  for (const f of [1, -1]) p.skin('interior', 'leaf', steps(n, -1, 1), [-1, 0, 1], (x, v) =>
    plus(o, [x * long, .012 + .03 * x * x + .012 * abs(v), v * max(.001, .055 * (1 - x * x) ** .7) + .0005 * f]), [0, f, 0]);
  pipe(p, 'interior', 'leaf', [plus(o, [-long, .042, 0]), plus(o, [0, .014, 0]), plus(o, [long * 1.4, .05, .01])], .0035, n, 4);
}
await make({
  id, draw, inside, mate: [-.47, spec.eye[1], spec.eye[2]], dash: 2.0, revs: 3000, mud: 2.8, lamps: { head: sides.map(s => at(s * .56, 2.80, 2.73)), drive: [], brake: sides.map(s => at(s * .78, -3.65, 1.10)) },
  table: { rubber: plain([.022, .022, .024], .85), white: plain([.84, .83, .78], .35), leaf: plain([.10, .30, .035], .55) },
  block(p) {
    const own = printed(id, 'R'); p.box(body, paint, at(0, 2.13, 1.98), [2.30, 1.56, 1.66], 0, () => own(at(0, 1.4, 2.3), 0, 0)); p.box(body, paint, at(0, 2.45, 2.74), [1.5, .36, .34], 0, first); p.box(body, 'rubber', at(0, -1.2, 1.8), [2.0, 1.0, 4.7]); p.box(body, dark, at(0, -.4, 1.02), [1.2, .36, 5.6]);
    for (let i = 0; i < 6; i++) { const y = (CUT[i]! + CUT[i + 1]!) / 2; p.box(body, paint, at(0, y, 2.00), [2.36, 1.10, 2 * HALF - .02], 0, i % 2 ? second : first); }
    for (const s of sides) { for (const y of [FRONT, MID, REAR]) p.tube(body, 'tyre', at(s * .80, y, spec.radius), at(s * 1.2, y, spec.radius), spec.radius, 9, true); p.tube(body, bright, at(s * 1.29, 1.2, 1.2), at(s * 1.30, 1.1, 3.0), .06, 5); }
  },
});
