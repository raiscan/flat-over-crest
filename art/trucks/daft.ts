/**
 * The Daft for the game: a removal van that was built to win in the desert, with two engines. bun art/trucks/daft.ts makes its three shapes, the block for shadows, its table of materials and,
 * with print.py, its pictures. Its measures are those of the clay (daft.py): to the right, forwards from the middle of the wheelbase, up. Metres.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { CAR_SPEC } from '../../src/contracts.ts';
import { Press, type UV, type V, X, Y, Z, mul, plus, steps } from '../range/press.ts';
import { badge, board, flapTrim, lamp, lampBar, marker, plate, sign, stud } from './parts.ts';
import { F, at, axle, black, body, bright, coil, dark, flow, mud, paint, pipe, rounded, seats, sides, slab, tipped, unit, wheel } from './kit.ts';

/** The same truck in full dress: a sofa half out of the door, ironing boards for a wing, scoops, four chimneys, a pot plant. Without it the tail lift is up and shut, and the roof is flat. */
const DRESSED = process.argv.includes('--dressed'), id = DRESSED ? 'dafter' : 'daft', spec = CAR_SPEC[id], dir = `assets/car/${id}/`, { sin, cos, PI, max, sqrt } = Math;
const WIDE = 1.27, TAIL = -3.45, ROOF = 4.74, PEAK = 2.92, LEDGE = 1.34, SILL = 1.52, AXLE = spec.wheelbase / 2, FRAME = 1.46, HIGH = spec.radius;
/** how high the arch over the wheel stands, at this place along the truck */
const arch = (y: number) => { const d = Math.abs(Math.abs(y) - AXLE); return d < 1 ? .86 + sqrt(1 - d * d) : 0; };
// The sheet: both sides above one another on the left, on the right the front of the box, its back and the cab's face, the roof along the bottom. .105 of the sheet is a metre. print.py has the same.
const K = .105;
const flank = (s: number): UV => ([, y, z]) => [.365 - s * z * K, (s > 0 ? .505 : .895) - y * K];
const brow: UV = ([x, y]) => [.867 - x * K, .505 - y * K], stern: UV = ([x, y]) => [.867 + x * K, .17 + (4.77 - y) * K], face: UV = ([x, y]) => [.867 - x * K, .525 + (3.27 - y) * K];
const top: UV = ([x, , z]) => [.34 + z * K, .89 - x * .082], scoop: UV = ([x, , z]) => [.735 + (x + 1) * .115, .78 + (z + 2.45) * .095];
const hide: UV = ([x, y, z]) => [.45 + x * .3 + z * .11, .02 + y * .085]; // the black leather at the top of the picture, which ends at .31

/** a flat sheet of the side between two lines: stations along the truck, how far down and how far up it goes there */
function side(p: Press, name: string, s: number, x: number, along: number[], low: (y: number) => number, high: (y: number) => number, rows: number, material = paint, uv: UV | undefined = flank(s), f = 1) {
  p.skin(name, material, along, steps(rows), (y, t) => at(s * x, y, low(y) + (high(y) - low(y)) * t), mul(X, s * f), uv);
}
const level = (z: number) => () => z;
/** the stations round an arch */
const round = (p: Press, c: number, z: number, r = 1) => { const a = Math.asin((z - .86) / r); return steps(p.count(14, 9, 5), PI - a, a).map(q => c + r * cos(q)); };
/** a bar of sheet or wood from one place to another, as wide and as high as this */
function beam(p: Press, name: string, m: string, a: V, b: V, wide: number, high: number, up: V = Y, uv?: UV) {
  const d = plus(b, a, -1), long = Math.hypot(...d), along = unit(d), across = unit([up[1] * along[2] - up[2] * along[1], up[2] * along[0] - up[0] * along[2], up[0] * along[1] - up[1] * along[0]]);
  p.box(name, m, plus(a, d, .5), [wide, high, long], 0, uv, [across, up, along]);
}

function box(p: Press) {
  const nr = p.count(4, 3, 1);
  for (const s of sides) {
    side(p, body, s, WIDE, [TAIL, -3.1, ...round(p, -AXLE, SILL), -1.03], y => max(SILL, arch(y)), level(ROOF), nr);
    side(p, body, s, WIDE, steps(p.count(4, 2, 1), -1.03, 1.17), level(2.16), level(ROOF), nr); side(p, body, s, WIDE, [1.17, LEDGE], level(SILL), level(ROOF), nr);
    side(p, body, s, WIDE, [LEDGE, 1.9, 2.52, 2.72, PEAK], y => 3.30 + max(0, y - 2.52) * 1.2, level(ROOF), nr);
    // Wooden rails for the ropes, and bright angle along every edge.
    if (DRESSED) for (const [z, a, b] of [[2.30, -3.40, 1.30], [3.62, -3.40, 2.62], [4.42, -3.40, 2.86]] as const) board(p, at(s * 1.285, a, z), at(s * 1.285, b, z), .036, .084, .005);
    else for (const [z, a, b] of [[2.24, -3.40, 1.30], [4.48, -3.40, 2.86]] as const) beam(p, body, 'alu', at(s * 1.277, a, z), at(s * 1.277, b, z), .020, .050);
    for (const [a, b] of [[at(s * 1.262, -3.44, SILL), at(s * 1.262, -3.44, ROOF)], [at(s * 1.262, 2.91, 3.78), at(s * 1.262, 2.91, ROOF)], [at(s * 1.262, 2.52, 3.31), at(s * 1.262, 2.91, 3.79)]] as const) beam(p, body, 'alu', a, b, .062, .062, F);
    beam(p, body, 'alu', at(s * 1.262, TAIL, 4.73), at(s * 1.262, PEAK, 4.73), .062, .062);
    // The back: a frame round the door.
    p.skin(body, paint, [1.08, 1.17, WIDE], steps(nr + 1), (x, t) => at(s * x, TAIL, SILL + (ROOF - SILL) * t), Z, stern);
    p.skin(body, 'lining', [0, 1], [0, 1], (u, t) => at(s * 1.08, TAIL + .24 * u, 1.62 + 2.3 * t), mul(X, -s));
    // Inside. Nobody has swept there.
    p.skin(body, 'lining', [TAIL + .02, -2.3, -1.05], [0, 1], (y, t) => at(s * 1.22, y, 1.60 + 3.0 * t), mul(X, -s));
    for (const [end, c] of [['F', AXLE], ['R', -AXLE]] as const) { const xs = end === 'F' ? 1.115 : 1.262, z = end === 'F' ? 1.44 : SILL, a = Math.asin((z - .86) / 1), n = steps(p.count(14, 9, 5), a, PI - a); // the well over each wheel
      p.skin('underbody', 'underbody', n, [0, 1], (q, t) => at(s * (.50 + (xs - .50) * t), c + cos(q), .86 + sin(q)), (q: number) => [0, -sin(q), cos(q)]); if (p.lod < 2) p.skin(body, black, n, [0, 1], (q, t) => at(s * (xs + .012), c + (1 + .035 * t) * cos(q), .86 + (1 + .035 * t) * sin(q)), mul(X, s)); }
    p.box('underbody', 'underbody', at(s * .47, .1, 1.50), [.10, 1.0, 1.0]);
  }
  p.skin(body, paint, [-WIDE, 0, WIDE], steps(p.count(4, 2, 1), TAIL, PEAK), (x, y) => at(x, y, ROOF), Y, top);
  p.skin(body, paint, steps(p.count(4, 2, 1), -WIDE, WIDE), steps(nr), (x, t) => at(x, PEAK, 3.78 + (ROOF - 3.78) * t), F, brow); p.skin(body, paint, steps(p.count(4, 2, 1), -WIDE, WIDE), [0, 1], (x, t) => at(x, 2.52 + .4 * t, 3.30 + .48 * t), unit([0, -.83, -.55]), brow);
  p.skin(body, black, [-WIDE, WIDE], [LEDGE, 2.52], (x, y) => at(x, y, 3.30), mul(Y, -1)); p.skin(body, black, [-WIDE, WIDE], [SILL, 3.30], (x, z) => at(x, LEDGE, z), F);
  for (const y of [TAIL + .01, PEAK - .01]) beam(p, body, 'alu', at(-WIDE, y, 4.73), at(WIDE, y, 4.73), .062, .062);
  p.skin(body, paint, steps(p.count(4, 2, 1), -1.08, 1.08), steps(2), (x, t) => at(x, TAIL, 3.92 + (ROOF - 3.92) * t), Z, stern); p.skin(body, 'alu', [-1.17, 1.17], [0, 1], (x, t) => at(x, TAIL - .002, SILL + .10 * t), Z);
  p.skin(body, 'wood', [-1.22, 1.22], [TAIL, -1.05], (x, y) => at(x, y, 1.62), Y); p.skin(body, 'lining', [-1.22, 1.22], [TAIL, -1.05], (x, y) => at(x, y, 4.6), mul(Y, -1)); p.skin(body, 'lining', [-1.22, 1.22], [1.6, 4.6], (x, z) => at(x, -1.05, z), Z);
  p.box('underbody', 'underbody', at(0, -.95, 1.50), [2.46, .10, 4.9]);
  // The shutter does not close: the sofa. Below it, on the floor, the tail lamps.
  const slats = DRESSED ? p.count(9, 9, 3)! : p.count(28, 14, 4)!, h = (DRESSED ? .74 : 2.31) / slats; for (let i = 0; i < slats; i++) p.box(body, 'alu', at(0, -3.42, 3.93 - h * (i + .5)), [2.16, h * .88, .022], 0); if (p.lod < 2) p.skin(body, black, [-1.08, 1.08], [DRESSED ? 3.2 : 1.62, 3.92], (x, z) => at(x, -3.41, z), Z); if (DRESSED) p.box(body, black, at(0, -3.435, 3.17), [2.16, .035, .045]); else lift(p);
  if (!p.lod) hardware(p);
  // Two scoops on the roof, one for each engine.
  if (DRESSED) for (const x of [-.62, .62]) {
    p.box(body, paint, at(x, 1.85, 4.86), [.68, .32, 1.10], p.lod === 2 ? 0 : .07, scoop); if (p.lod < 2) p.box(body, black, at(x, 2.40, 4.875), [.54, .19, .03], .012);
    if (!p.lod) for (const z of [-.05, 0, .05]) p.box(body, 'alu', at(x, 2.417, 4.875 + z), [.53, .008, .02]);
  }
  // Two coolers with fans, on the left because nothing else was there.
  for (const y of [-1.58, -2.70]) {
    const o = at(-1.30, y, 3.62), out = mul(X, -1); p.box(body, black, o, [.12, .92, 1.0], p.lod ? 0 : .02);
    if (p.lod < 2) for (const z of steps(p.count(16, 8, 0), -.40, .40)) p.box(body, 'alu', plus(o, [-.058, z, 0]), [.016, .013, .92]);
    p.lathe(body, black, o, out, [[.06, .40], [.115, .40], [.115, .36], [.06, .36]], p.count(36, 20, 10)); if (p.lod === 2) continue;
    p.lathe(body, dark, o, out, [[.07, .09], [.115, .08], [.12, .0001]], 16);
    if (!p.lod) {
      for (const f of sides) for (const h of sides) stud(p, body, plus(o, [-.062, h * .407, f * .445]), out, .019);
      p.lathe(body, 'alu', o, out, [[.114, .393], [.12, .387], [.12, .372]], 36);
      p.lathe(body, 'alu', o, out, [[.116, .063], [.125, .055], [.126, .0001]], 16);
      stud(p, body, plus(o, out, .126), out, .022, dark);
      for (let i = 0; i < 3; i++) {
        const a = i * 2 * PI / 3;
        p.tube(body, black, plus(o, out, .123), plus(o, [-.124, .38 * cos(a), .38 * sin(a)]), .011, 6);
      }
    }
    for (let i = 0; i < 7; i++) { const a = i * 2 * PI / 7, r: V = [0, cos(a), sin(a)], w: V = [0, -sin(a), cos(a)]; p.box(body, dark, plus(plus(o, out, .088), r, .21), [.008, .27, .10], 0, undefined, [unit(plus(X, w, .35)), r, unit(plus(w, X, -.35))]); }
  }
  // At the back: lamps, a bar to climb on, mud flaps.
  for (const s of sides) {
    p.box('lamps', 'lamp_tail', at(s * 1.17, -3.47, 1.90), [.11, .16, .03], p.lod ? 0 : .008); p.box('lamps', 'lamp_brake', at(s * 1.17, -3.47, 1.74), [.11, .14, .03], p.lod ? 0 : .008); p.box('lamps', 'lamp_indicator', at(s * 1.17, -3.47, 2.05), [.11, .10, .03], p.lod ? 0 : .008); p.box('lamps', 'lamp_reverse', at(s * 1.17, -3.47, 1.615), [.11, .08, .03], p.lod ? 0 : .008);
    const flap = 'flap_R' + (s < 0 ? 'L' : 'R'), o = at(s * 1.0, -3.17, 1.46); p.node(flap, o); p.box(flap, 'flap', plus(o, Y, -.34), [.54, .66, .014]); if (!p.lod) flapTrim(p, flap, o, .54, .67);
  }
  p.box('bumper_R', 'alu', at(0, -3.50, 1.44), [2.30, .17, .12], p.lod ? 0 : .012); if (p.lod < 2) for (const x of [-.7, .7]) p.box('bumper_R', dark, at(x, -3.35, 1.42), [.09, .11, .26]);
  // Between the two lift arms, or to one side of the sofa.
  const reg = at(DRESSED ? .78 : 0, -3.567, 1.44);
  plate(p, 'bumper_R', reg, .5);
  if (!p.lod) for (const s of sides) stud(p, 'bumper_R', plus(reg, [s * .22, 0, .010]), Z, .008, dark);
}

/** Riveted box edging, drop catches for the engine covers, and lights on the corners. */
function hardware(p: Press) {
  for (const s of sides) {
    const out = mul(X, s);
    for (const y of [-3.23, 2.74]) marker(p, body, at(s * 1.275, y, 4.624), out, y < 0);
    marker(p, body, at(s * 1.145, PEAK + .003, 4.62), F);
    marker(p, body, at(s * 1.145, TAIL - .003, 4.62), Z, true);
    for (const z of steps(7, 1.65, 4.62)) stud(p, body, at(s * 1.294, -3.44, z), out, .012, dark);
    for (const y of steps(12, -3.32, 2.74)) stud(p, body, at(s * 1.294, y, 4.73), out, .011, dark);
    // The panel joints stay on the unlettered van too.
    if (!DRESSED) for (const y of [-.84, 1.20]) {
      const joints: [number, number][] = y < 0 ? [[2.19, 4.73]] : [[2.19, 3.455], [4.35, 4.73]];
      for (const [a, b] of joints)
        p.box(body, 'alu', at(s * 1.27, y, (a + b) / 2), [.008, b - a, .019]);
      for (const z of steps(6, 2.38, 4.39))
        if (y < 0 || z < 3.455 || z > 4.35) stud(p, body, at(s * 1.274, y, z), out, .009, dark);
    }
    if (DRESSED) for (const z of [2.30, 3.62, 4.42]) for (const y of [-3.31, -1.13, 1.22, ...(z > 3 ? [2.42] : [])])
      stud(p, body, at(s * 1.304, y, z), out, .015);
    // The two handles sit inside the cut lines even on the taller doors of the Dafter.
    for (const [a, b] of [[-.62, .05], [.09, .76]] as const) {
      const centre = (a + b) / 2, top = DRESSED ? 3.50 : 3.40, low = DRESSED ? 2.40 : 2.93;
      for (const y of [a, b]) p.box(body, dark, at(s * 1.271, y, (top + low) / 2), [.007, top - low, .012]);
      for (const z of [low, top]) p.box(body, dark, at(s * 1.271, centre, z), [.007, .012, b - a]);
      for (const y of [a + .12, b - .12])
        p.tube(body, 'alu', at(s * 1.285, y - .058, top), at(s * 1.285, y + .058, top), .016, 9, true);
      p.box(body, black, at(s * 1.283, centre, low + .112), [.030, .103, .165], .012);
      p.box(body, bright, at(s * 1.30, centre, low + .12), [.014, .022, .119], .004);
      stud(p, body, at(s * 1.30, centre, low + .09), out, .010);
    }
    // Guides on either side of the shutter, a tie-down low down and a keeper for the rope.
    p.box(body, 'alu', at(s * 1.08, -3.455, 2.79), [.031, 2.30, .026]);
    for (const z of [1.72, 2.70, 3.61]) {
      p.box(body, dark, at(s * 1.08, -3.468, z), [.062, .094, .020], .007);
      stud(p, body, at(s * 1.08, -3.48, z), Z, .014);
      if (DRESSED && z !== 3.61) pipe(p, body, bright, [at(s * 1.08, -3.47, z + .026), at(s * 1.04, -3.493, z + .032),
        at(s * 1.018, -3.488, z), at(s * 1.04, -3.493, z - .032), at(s * 1.08, -3.47, z - .026)], .009, 9, 6);
    }
    p.box(body, black, at(s * 1.17, -3.456, 1.84), [.140, .59, .024], .010);
    for (const h of [1.554, 2.122]) stud(p, body, at(s * 1.17, -3.47, h), Z, .008);
    p.box(body, dark, at(s * 1.159, -3.454, 3.87), [.123, .302, .010]);
    sign(p, body, at(s * 1.159, -3.460, 3.87), Z, .11, .29, s);
    p.box(body, dark, at(s * .68, -3.439, DRESSED ? 3.29 : 1.75), [.21, .071, .018]);
    p.tube(body, bright, at(s * .68 - .077, -3.458, DRESSED ? 3.29 : 1.75), at(s * .68 + .077, -3.458, DRESSED ? 3.29 : 1.75), .012, 8, true);
  }
  for (const x of [-.21, 0, .21]) marker(p, body, at(x, PEAK + .003, 4.629), F);
}

/** The tail lift, up and shut, a piece of its own: a ribbed platform before the door, on two arms with their rams */
function lift(p: Press) {
  if (!p.lod) badge(p, 'lift', at(0, -3.539, 2.467), .66, 'alu');
  const Y0 = -3.50, low = 1.575, high = 3.36, W = 1.07; p.box('lift', 'alu', at(0, Y0 - .012, (low + high) / 2), [2 * W, high - low, .035], p.lod ? 0 : .008);
  for (const z of steps(p.count(9, 5, 2)!, low + .05, high - .05)) p.box('lift', 'alu', at(0, Y0 - .040, z), [2 * W - .10, .045, .030], p.lod ? 0 : .008); for (const x of [-W + .03, -.36, .36, W - .03]) p.box('lift', 'alu', at(x, Y0 - .044, (low + high) / 2), [.055, high - low, .036], p.lod ? 0 : .008);
  for (const s of sides) {
    if (!p.lod) {
      for (const x of [.36, 1.04]) for (const z of [1.65, 2.0, 2.45, 2.93, 3.28])
        stud(p, 'lift', at(s * x, Y0 - .062, z), Z, .015, dark);
      for (const z of [1.70, 3.24]) {
        p.box('lift', dark, at(s * .705, Y0 - .047, z), [.632, .110, .041]);
        sign(p, 'lift', at(s * .705, Y0 - .069, z), Z, .614, .094, s);
      }
      const q = at(s * .62, -3.595, 1.853);
      p.box('lift', dark, q, [.176, .122, .094], .015);
      p.tube('lift', bright, plus(q, X, -.11), plus(q, X, .11), .035, 12, true);
      stud(p, 'lift', plus(q, Z, .049), Z, .020);
    }
    pipe(p, 'lift', dark, [at(s * .62, -3.16, 1.30), at(s * .62, -3.42, 1.30), at(s * .62, -3.60, 1.40), at(s * .62, -3.60, 1.86)], .040, p.count(14, 7, 3)!, p.count(10, 6, 4)!); p.tube('lift', dark, at(s * .50, -3.10, 1.18), at(s * .50, -3.38, 1.28), .042, p.count(12, 7, 4), true); p.tube('lift', bright, at(s * .50, -3.38, 1.28), at(s * .50, -3.59, 1.42), .024, p.count(10, 6, 4));
    if (p.lod < 2) { if (p.lod) for (const z of [1.70, 3.24]) p.box('lift', 'caliper', at(s * (W - .13), Y0 - .064, z), [.20, .07, .006], 0); for (const z of [2.2, 3.0]) { p.box('lift', black, at(s * 1.115, -3.475, z), [.05, .12, .05], .008); p.box('lift', bright, at(s * 1.09, -3.545, z), [.09, .035, .02], 0); } }
  }
}

/** The two engines lie low, one behind the other. Each has a turbo to either side, and each turbo a chimney. Whatever belongs to the front one is the piece `twin`: in the career it is bought later. */
function engines(p: Press) {
  p.skin('underbody', 'underbody', [-1.03, 1.17], [1.4, 2.16], (y, z) => at(0, y, z), X); p.skin('underbody', 'underbody', [-1.26, 1.26], [-1.03, 1.17], (x, y) => at(x, y, 2.158), mul(Y, -1));
  for (const y of [-1.03, 1.17]) p.skin('underbody', 'underbody', [-1.26, 1.26], [1.45, 2.16], (x, z) => at(x, y, z), y < 0 ? F : Z);
  // The bulkhead and runners can be seen in the empty bay before the second engine goes in.
  if (!p.lod && !DRESSED) for (const s of sides) {
    p.box('underbody', dark, at(s * .022, .64, 1.84), [.046, .55, .92]);
    for (const z of steps(6, 1.65, 2.04))
      p.box('underbody', 'alu', at(s * .046, .64, z), [.021, .025, .78]);
    p.box('underbody', dark, at(s * 1.22, .07, 2.136), [.052, .064, 2.22]);
    for (const y of [-1.02, 1.16]) {
      p.box('underbody', 'alu', at(s * 1.22, y, 1.82), [.056, .60, .055]);
      for (const z of [1.595, 2.055]) stud(p, 'underbody', at(s * 1.248, y, z), mul(X, s), .013, dark);
    }
  }
  for (const y of [.64, -.46]) {
    const engine = y > 0 ? 'twin' : body;
    p.box(engine, dark, at(0, y, 1.72), [1.24, .36, .98], p.lod ? 0 : .04); p.box(engine, 'caliper', at(0, y, 1.955), [1.06, .12, .94], p.lod ? 0 : .03);
    for (const s of sides) {
      if (p.lod < 2) for (const i of steps(5, -.40, .40)) p.box(engine, 'alu', at(s * .66, y + i, 1.83), [.13, .15, .125], p.lod ? 0 : .02);
      pipe(p, engine, 'rust', [at(s * .80, y - .46, 1.80), at(s * .80, y, 1.795), at(s * .80, y + .46, 1.80)], .052, 4, p.count(12, 8, 5));
      if (p.lod < 2) for (const i of steps(5, -.40, .40)) p.tube(engine, 'rust', at(s * .70, y + i, 1.83), at(s * .80, y + i, 1.80), .036, p.count(9, 6, 4));
      if (!p.lod) {
        for (const f of sides) {
          const o = at(s * .80, y + f * .387, 1.795);
          p.lathe(engine, bright, o, F, [[-.014, .05], [-.011, .059], [.011, .059], [.014, .05]], 10);
        }
        p.tube(engine, dark, at(s * .537, y - .42, 1.98), at(s * .537, y + .42, 1.98), .016, 6);
        for (const i of steps(5, -.40, .40)) stud(p, engine, at(s * .73, y + i, 1.866), mul(X, s), .012);
      }
      // the turbo: a snail in front of the hot part
      const turbo = DRESSED || s < 0 ? engine : 'twin', o = at(s * .93, y, 1.63), ax = F, n = p.count(28, 16, 8); p.lathe(turbo, 'alu', o, ax, [[.02, .06], [.03, .155], [.08, .175], [.13, .155], [.14, .09], [.24, .085], [.25, .072], [.18, .06], [.16, .001]], n); p.lathe(turbo, 'rust', o, ax, [[-.19, .001], [-.19, .11], [-.15, .14], [-.07, .14], [-.02, .08], [.02, .06]], n);
    }
  }
  if (!DRESSED) for (const s of sides) { // both turbos of a side go into one chimney
    const chimney = s < 0 ? body : 'twin';
    const n = p.count(26, 14, 8)!, way = [at(s * 1.12, .06, 1.70), at(s * 1.26, .06, 1.78), at(s * 1.385, .06, 2.06), at(s * 1.40, .06, 3.0), at(s * 1.40, .06, 3.95), at(s * 1.40, .06, 4.66), at(s * 1.40, -.02, 4.92), at(s * 1.41, -.24, 5.12)], { way: w, ways } = pipe(p, chimney, bright, way, .115, p.count(34, 18, 9)!, n), end = w.at(-1)!, d = ways.at(-1)!;
    p.lathe(chimney, black, end, d, [[-.16, .001], [-.16, .105], [.0, .108]], n, undefined, .5); p.lathe(chimney, bright, end, d, [[-.02, .115], [-.004, .122], [.004, .120], [.004, .108]], n);
    for (const [y, q] of [[.42, .28], [-.68, -.22]] as const) pipe(p, y > 0 ? 'twin' : chimney, 'rust', [at(s * .93, y, 1.63), at(s * 1.02, (y + q) / 2, 1.62), at(s * 1.13, q, 1.66), at(s * 1.17, .06, 1.72)], .085, p.count(14, 7, 4)!, p.count(16, 10, 6)!);
    if (p.lod < 2) for (const z of [2.46, 4.30]) { p.box(chimney, black, at(s * 1.33, .06, z), [.14, .05, .10]); p.lathe(chimney, black, at(s * 1.40, .06, z), Y, [[-.028, .115], [-.024, .128], [.024, .128], [.028, .115]], n); }
    p.skin(chimney, 'alu', steps(p.count(14, 8, 4)!, -1.75, 1.75), [0, 1], (a, t) => at(s * (1.40 + .148 * cos(a)), .06 + .148 * sin(a), 2.58 + 1.60 * t), (a: number) => [s * cos(a), 0, -sin(a)]); if (!p.lod) for (const z of steps(13, 2.66, 4.10)) for (const a of [-1.2, -.6, 0, .6, 1.2]) p.box(chimney, black, at(s * (1.40 + .149 * cos(a)), .06 + .149 * sin(a), z), [.006, .060, .036], 0, undefined, [[s * cos(a), 0, -sin(a)], Y, [s * sin(a), 0, cos(a)]]);
  }
  if (DRESSED) for (const [i, y] of [.98, -.86].entries()) for (const s of sides) {
    const chimney = i ? body : 'twin', k = i ? -1 : 1, n = p.count(26, 14, 8), long = p.count(34, 18, 9), way = [at(s * .92, y - .22 * k, 1.60), at(s * 1.16, y - .06 * k, 1.74), at(s * 1.385, y, 2.06), at(s * 1.395, y, 3.0), at(s * 1.395, y, 3.95), at(s * 1.395, y, 4.75), at(s * 1.395, y - .08, 5.02), at(s * 1.40, y - .36, 5.24)];
    const { way: w, ways } = pipe(p, chimney, bright, way, .135, long, n), end = w.at(-1)!, d = ways.at(-1)!;
    p.lathe(chimney, black, end, d, [[-.16, .001], [-.16, .125], [.0, .128]], n, undefined, .5); for (const q of p.lod === 2 ? [0] : [0, .16]) p.lathe(chimney, 'gold', plus(end, d, -q), d, [[-.03, .137], [-.027, .148], [.004, .148], [.006, .128]], n);
    if (p.lod < 2) for (const z of [2.62, 4.20]) { p.box(chimney, black, at(s * 1.50, y, z), [.10, .05, .33]); for (const f of sides) p.box(chimney, black, at(s * 1.40, y + f * .155, z), [.28, .05, .024]); }
    // a shield with slots, so that nobody leans on it
    if (p.lod < 2) { p.skin(chimney, 'alu', steps(p.count(10, 6, 2), -1.25, 1.25), [0, 1], (a, t) => at(s * (1.395 + .156 * cos(a)), y + .156 * sin(a), 2.72 + 1.02 * t), (a: number) => [s * cos(a), 0, -sin(a)]); if (!p.lod) for (const z of steps(6, 2.86, 3.60)) p.box(chimney, black, at(s * 1.551, y, z), [.006, .025, .10]); }
  }
}

function frame(p: Press) {
  for (const s of sides) beam(p, 'underbody', dark, at(s * .44, -3.35, FRAME - .10), at(s * .44, 2.95, FRAME - .10), .075, .21); for (const y of [-3.0, -.95, .1, 1.1, 2.75]) p.box('underbody', dark, at(0, y, FRAME - .10), [.88, .12, .10]);
  axle(p, 'F', AXLE, HIGH, spec.track / 2 - .2, FRAME - .02, .60); axle(p, 'R', -AXLE, HIGH, spec.track / 2 - .2, FRAME - .02, .60);
  // Tanks between the axles, under the engines; gearboxes and shafts.
  for (const s of sides) { p.box('underbody', 'alu', at(s * .82, .08, 1.17), [.56, .42, 1.30], p.lod === 2 ? 0 : .06); if (p.lod < 2) for (const y of [-.30, .46]) p.box('underbody', black, at(s * .82, y, 1.17), [.575, .435, .05]); }
  if (!p.lod) for (const s of sides) {
    const out = mul(X, s);
    for (const y of [-.30, .46]) {
      p.box('underbody', 'alu', at(s * 1.114, y, 1.155), [.014, .13, .07]);
      for (const z of [1.117, 1.19]) stud(p, 'underbody', at(s * 1.12, y, z), out, .012, dark);
    }
    const cap = at(s * 1.09, -.425, 1.285);
    p.lathe('underbody', dark, cap, out, [[0, .062], [.022, .062], [.026, .05], [.026, .0001]], 16);
    p.box('underbody', bright, plus(cap, out, .031), [.016, .015, .069], .004);
  }
  p.box('underbody', dark, at(0, .1, 1.12), [.46, .40, .80], p.lod ? 0 : .08); for (const y of [1, -1]) p.tube('underbody', dark, at(0, y * .48, 1.08), at(0, y * 1.86, .84), .055, p.count(10, 7, 4));
  for (const [n, f] of [['F', AXLE], ['R', -AXLE]] as const) for (const s of sides) p.node(`wheel_${n}${s < 0 ? 'L' : 'R'}`, at(s * spec.track / 2, f, HIGH)); // the game wants the wheels one after the other
  for (const [n, f] of [['F', AXLE], ['R', -AXLE]] as const) for (const s of sides) {
    const name = n + (s < 0 ? 'L' : 'R'), o = at(s * spec.track / 2, f, HIGH); wheel(p, 'wheel_' + name, o, s, HIGH, spec.tyre, .35);
    p.node('caliper_' + name, o); p.box('caliper_' + name, dark, plus(o, [-s * .17, 0, 0]), [.16, .40, .30], p.lod ? 0 : .04); if (n === 'F') p.box('caliper_' + name, dark, plus(o, [-s * .24, -.14, .28]), [.05, .05, .36]);
  }
}

const EYE = spec.eye, SCREEN = { half: .95, low: 2.24, high: 3.07 }, WINDOW = { back: 1.78, front: 2.74, low: 2.28, high: 3.05 }, DOOR = { back: 1.66, front: 2.83, high: 3.14 };
function cab(p: Press) {
  const NOSE = 2.98, w = 1.12, r = .11, fin = p.count(6, 4, 2);
  // The face, in strips round the window; the corners are round.
  const strip = (x0: number, x1: number, z0: number, z1: number, n = 2) => p.skin(body, paint, steps(p.count(n * 2, n, 1), x0, x1), steps(p.count(3, 2, 1)), (x, t) => at(x, NOSE, z0 + (z1 - z0) * t), F, face);
  strip(-(w - r), w - r, 1.42, SCREEN.low, 3); strip(-(w - r), w - r, SCREEN.high, 3.24, 3);
  for (const s of sides) {
    strip(Math.min(s * SCREEN.half, s * (w - r)), Math.max(s * SCREEN.half, s * (w - r)), SCREEN.low, SCREEN.high, 1);
    p.skin(body, paint, steps(fin, 0, PI / 2), steps(p.count(3, 2, 1)), (a, t) => at(s * (w - r + r * sin(a)), NOSE - r + r * cos(a), 1.42 + 1.82 * t), (a: number) => [s * sin(a), 0, -cos(a)], face);
    // Beside the door: behind it, above it, a little in front.
    const low = (y: number) => max(1.46, arch(y)); side(p, body, s, w, [LEDGE, DOOR.back - .012], low, level(3.24), 3); side(p, body, s, w, [DOOR.back - .012, NOSE - r], level(DOOR.high + .012), level(3.24), 1); side(p, body, s, w, [DOOR.front + .012, NOSE - r], low, level(DOOR.high + .012), 2);
    // The door hangs at its front edge. Its lower edge follows the wheel arch.
    const door = 'door_F' + (s < 0 ? 'L' : 'R'), lowest = (y: number) => max(1.60, arch(y) + .012), along = [DOOR.back, WINDOW.back, ...steps(p.count(8, 5, 2), 1.95, WINDOW.front), DOOR.front]; p.node(door, at(s * w, DOOR.front, 2.2));
    side(p, door, s, w + .004, along, lowest, level(WINDOW.low), 2); side(p, door, s, w + .004, [DOOR.back, WINDOW.back], level(WINDOW.low), level(WINDOW.high), 1); side(p, door, s, w + .004, [WINDOW.front, DOOR.front], level(WINDOW.low), level(WINDOW.high), 1); side(p, door, s, w + .004, [DOOR.back, 2.2, DOOR.front], level(WINDOW.high), level(DOOR.high), 1);
    side(p, door, s, w - .05, along, lowest, level(WINDOW.low), 1, 'interior', hide, -1); // its lining
    if (p.lod < 2) {
      for (const [a, b] of [[[WINDOW.back, WINDOW.low], [WINDOW.front, WINDOW.low]], [[WINDOW.front, WINDOW.low], [WINDOW.front, WINDOW.high]], [[WINDOW.front, WINDOW.high], [WINDOW.back, WINDOW.high]], [[WINDOW.back, WINDOW.high], [WINDOW.back, WINDOW.low]]] as const) p.tube(door, black, at(s * (w + .002), ...(a as [number, number])), at(s * (w + .002), ...(b as [number, number])), .015, p.count(8, 5, 3));
      for (const [y0, y1] of [[DOOR.back, DOOR.back], [DOOR.front, DOOR.front]] as const) p.box(door, black, at(s * (w - .012), y0, 2.4), [.02, 1.45, .014]);
      p.box(door, black, at(s * (w + .02), 1.80, 2.13), [.035, .045, .17], p.lod ? 0 : .012); pipe(p, body, bright, [at(s * 1.12, 1.53, 1.95), at(s * 1.18, 1.53, 1.97), at(s * 1.18, 1.53, 2.92), at(s * 1.12, 1.53, 2.95)], .014, p.count(9, 6, 3), p.count(7, 5, 3));
    }
    p.skin('glass', 'glass', [WINDOW.back, WINDOW.front], [WINDOW.low, WINDOW.high], (y, z) => at(s * (w - .006), y, z), mul(X, s));
    // Mirrors as large as a tea tray, on hoops.
    const mirror = 'mirror_' + (s < 0 ? 'L' : 'R'), m = at(s * 1.40, 3.0, 2.68); p.node(mirror, at(s * 1.1, 2.9, 2.68));
    pipe(p, mirror, black, [at(s * 1.10, 2.90, 3.0), at(s * 1.30, 2.98, 3.03), at(s * 1.42, 3.02, 2.98), at(s * 1.42, 3.02, 2.40), at(s * 1.30, 2.98, 2.32), at(s * 1.10, 2.92, 2.28)], .015, p.count(20, 10, 5), p.count(8, 5, 3)); p.box(mirror, black, m, [.24, .52, .055], p.lod ? 0 : .022); p.box(mirror, 'mirror', plus(m, Z, .029), [.20, .47, .004]);
    const pivot = at(s * .16 + .30, 2.995, SCREEN.low + .01), name = 'wiper_' + (s < 0 ? 'L' : 'R'); p.node(name, pivot); if (p.lod < 2) { p.tube(name, black, plus(pivot, F, .025), plus(pivot, [-.30, .20, -.028]), .008); p.tube(name, black, plus(pivot, [-.60, .10, -.018]), plus(pivot, [-.05, .33, -.018]), .009); p.tube(body, black, pivot, plus(pivot, F, .03), .018, 8, true); }
    if (!p.lod) {
      p.box(mirror, black, plus(m, [0, -.115, .033]), [.218, .013, .006]);
      for (const z of [2.41, 2.96]) stud(p, mirror, at(s * 1.42, 3.036, z), F, .015);
      p.tube(door, bright, at(s * 1.163, 1.74, 2.132), at(s * 1.163, 1.854, 2.132), .009, 7, true);
      stud(p, door, at(s * 1.158, 1.860, 2.13), mul(X, s));
      for (const z of [1.97, 2.96]) {
        p.box(body, dark, at(s * 1.13, 2.835, z), [.025, .123, .050]);
        for (const d of [-.037, .037]) stud(p, body, at(s * 1.144, 2.835, z + d), mul(X, s), .009);
      }
      for (const z of [1.985, 1.62]) {
        p.box(body, black, at(s * .426, 3.027, z), [.043, .26, .019]);
        for (const d of [-.093, .093]) stud(p, body, at(s * .426, 3.037, z + d), F, .011);
      }
      stud(p, 'bumper_F', at(s * .25, 3.244, 1.80), F, .010, dark);
      stud(p, 'bumper_F', at(s * .71, 3.239, 1.70), F, .013);
      for (const y of [1.70, 1.90, 2.14, 2.36, 2.56, 2.71])
        stud(p, door, at(s * 1.126, y, arch(y) + .05), mul(X, s), .010);
    }
    // Lamps in pairs, two to dip and two that do not; the ambers.
    lamp(p, 'lamps', at(s * .86, 3.012, 1.99), .125, 'lamp_head'); lamp(p, 'lamps', at(s * .86, 3.012, 1.62), .125, 'lamp_drive'); p.box('lamps', 'lamp_indicator', at(s * 1.075, 2.975, 1.81), [.075, .19, .05], p.lod ? 0 : .015);
    if (p.lod < 2) for (const z of [1.50, 1.72]) p.box(body, black, at(s * 1.13, 2.90, z), [.10, .024, .13]);
    if (!DRESSED && !p.lod) for (const z of [1.99, 1.62]) for (const k of [-.055, .055]) { p.tube(body, black, at(s * .86 + k, 3.062, z - .125), at(s * .86 + k, 3.062, z + .125), .005, 5); p.tube(body, black, at(s * .86 - .125, 3.064, z + k), at(s * .86 + .125, 3.064, z + k), .005, 5); }
  }
  if (!DRESSED) lampBar(p, body, 2.90, 3.41, [-.78, -.27, .27, .78], .10, { feet: [[-.90, 3.24], [0, 3.24], [.90, 3.24]] });
  p.skin(body, paint, [-1, 0, 1], [LEDGE, 2.2, NOSE - r, NOSE], (x, y) => at(x * (y > 2.9 ? w - r : w - .02), y, 3.242), Y, ([x, , z]) => [.02 + x * .005, .998 + z * .0003]);
  for (const s of sides) p.tube(body, paint, at(s * (w - .02), LEDGE, 3.222), at(s * (w - .02), 2.93, 3.222), .02, p.count(8, 5, 4));
  p.skin('glass', 'glass', [-SCREEN.half, 0, SCREEN.half], [SCREEN.low, SCREEN.high], (x, z) => at(x, 2.972, z), F);
  if (p.lod < 2) { p.box(body, black, at(0, 2.985, 2.655), [.032, .84, .03]); for (const z of [SCREEN.low, SCREEN.high]) p.tube(body, black, at(-SCREEN.half, 2.984, z), at(SCREEN.half, 2.984, z), .017, 6); for (const s of sides) p.tube(body, black, at(s * SCREEN.half, 2.984, SCREEN.low), at(s * SCREEN.half, 2.984, SCREEN.high), .017, 6); }
  p.box(body, black, at(0, 3.07, 3.155), [2.08, .20, .018], 0, undefined, tipped(-.42));
  // Two rows of cooling.
  for (const z of [1.985, 1.62]) { p.box(body, black, at(0, 2.985, z), [1.22, .29, .035], p.lod ? 0 : .012); for (const d of p.lod === 2 ? [0] : steps(5, -.11, .11)) p.box(body, 'alu', at(0, 3.008, z + d), [1.15, p.lod === 2 ? .10 : .02, .03], 0); }
  // A bar that has met a wall before.
  pipe(p, 'bumper_F', 'alu', [at(-1.12, 2.78, 1.42), at(-1.14, 3.02, 1.42), at(-1.02, 3.16, 1.42), at(0, 3.17, 1.42), at(1.02, 3.16, 1.42), at(1.14, 3.02, 1.42), at(1.12, 2.78, 1.42)], .055, p.count(28, 16, 8), p.count(14, 8, 5));
  pipe(p, 'bumper_F', 'alu', [at(-.71, 3.15, 1.42), at(-.71, 3.21, 1.70), at(-.67, 3.21, 2.02), at(-.56, 3.21, 2.13), at(0, 3.21, 2.13), at(.56, 3.21, 2.13), at(.67, 3.21, 2.02), at(.71, 3.21, 1.70), at(.71, 3.15, 1.42)], .03, p.count(32, 18, 9), p.count(10, 6, 4));
  plate(p, 'bumper_F', at(0, 3.235, 1.80), .56, -1);
  if (!p.lod) for (const s of sides) {
    p.box('bumper_F', dark, at(s * .245, 3.202, 1.615), [.036, .40, .056]);
    stud(p, 'bumper_F', at(s * .245, 3.245, 1.80), F, .009, dark);
  }
  for (const s of sides) if (p.lod < 2) p.lathe('bumper_F', 'caliper', at(s * .42, 3.225, 1.42), F, [[-.03, .066], [.0, .08], [.03, .066], [.03, .045], [-.03, .045], [-.03, .066]], p.count(18, 10, 6));
  p.skin('bumper_F', 'alu', [-.62, .62], [0, 1, 2], (x, i) => at(x, [3.14, 2.95, 2.60][i]!, [1.38, 1.12, 1.06][i]!), unit([0, -.6, -.8])); p.skin('bumper_F', 'alu', [-.62, .62], [0, 1, 2], (x, i) => at(x, [3.13, 2.94, 2.60][i]!, [1.385, 1.13, 1.07][i]!), unit([0, .6, .8]));
}

/** Where the two of them sit: over the front wheels, with half the road under their feet. */
async function inside(p: Press, suffix: string) {
  await seats(p, suffix, EYE, 1, 2.02, [-.52, EYE[1], EYE[2]]);
  const pad = (o: V, size: V, r = .03, a = 0, shade = .8) => p.box('interior', 'interior', o, size, p.lod ? 0 : r, hide, tipped(a), shade), hub = p.nodes.get('steering_wheel')!.translation;
  pad(at(0, 2.16, 1.72), [2.16, .06, 1.62], 0, 0, .5); pad(at(0, 2.06, 1.90), [.44, .32, 1.36], .06); pad(at(0, 1.37, 2.42), [2.16, 1.40, .05], 0, 0, .6); pad(at(0, 2.12, 3.20), [2.12, .035, 1.50], 0, 0, 1);
  for (const x of [EYE[0], -EYE[0]]) pad(at(x, 2.04, 1.88), [.46, .30, .48], .04, 0, .5);
  // The dashboard goes down to the floor and has a shelf in front of it, up against the glass, for the plant.
  pad(at(0, 2.70, 2.25), [2.04, .40, .16], .02, 0, .42); pad(at(0, 2.85, 2.17), [2.10, .11, .22], .02, 0, .5); p.box('interior', black, at(0, 2.88, 3.145), [2.04, .13, .14], p.lod ? 0 : .025);
  for (const s of sides) for (const [y, z, long, high] of [[2.90, 2.66, .11, .92], [1.67, 2.70, .10, .88]] as const) p.box('interior', black, at(s * 1.045, y, z), [.07, high, long], p.lod ? 0 : .015);
  // The angled lower column meets the straight shaft below the wheel, clear of the horn.
  p.tube('interior', dark, plus(hub, [0, -.043, -.103]), at(EYE[0], 2.70, 1.80), .03, p.count(10, 6, 4));
  if (!p.lod) pad(at(0, 2.735, 1.90), [2.06, .36, .12], 0, 0, .46);
  if (!DRESSED) { p.box('interior', black, at(-.52, 2.66, 2.385), [.30, .11, .08], p.lod ? 0 : .015); if (!p.lod) p.box('interior', bright, at(-.52, 2.616, 2.385), [.26, .075, .004], 0); return; }
  // The pot plant had this seat first. Now it lives on the shelf, and nods.
  const o = at(-.34, 2.80, 2.225), plant = 'wobble_plant'; p.node(plant, o); p.lathe(plant, 'pot', o, Y, [[0, .0001], [0, .056], [.10, .074], [.10, .082], [.125, .082], [.125, .068], [.112, .0001]], p.count(20, 12, 7));
  const leaves = p.count(11, 8, 5); for (let i = 0; i < leaves; i++) {
    const a = 2.4 * i, far = .07 + .018 * (i % 4), tip = plus(o, [far * cos(a) * 1.5, .22 + .022 * i, far * sin(a)]), foot = plus(o, Y, .11), d = unit(plus(tip, foot, -1)), wide = unit([-sin(a), 0, cos(a)]); if (p.lod < 2) p.tube(plant, 'leaf', foot, tip, .0035, 4);
    const n = unit([-(d[1] * wide[2] - d[2] * wide[1]), -(d[2] * wide[0] - d[0] * wide[2]), -(d[0] * wide[1] - d[1] * wide[0])]), up = n[1] < 0 ? mul(n, -1) : n;
    for (const f of [1, -1]) p.skin(plant, 'leaf', [-1, 0, 1], steps(p.count(5, 3, 2)), (u, t) => plus(plus(plus(tip, d, .15 * t - .02), wide, u * max(.001, .036 * sin(PI * (.06 + .94 * t) ** .8))), up, f * .001 - .045 * t * t + .012 * Math.abs(u)), mul(up, f));
  }
}

/** A two-seater, lengthwise, half out of the door. It hops a little on its ropes (`strapped_` in src/gfx/car.ts). */
function sofa(p: Press) {
  const name = 'strapped_sofa', a = 7 * PI / 180, ax = tipped(a), o = at(.10, -2.28, 1.66); p.node(name, o);
  // l: along the sofa, nought at its front end; h: up from the floor
  const S = (x: number, l: number, h: number): V => plus(plus(plus(o, X, x), ax[2]!, -l), ax[1]!, h), pad = (x: number, l: number, h: number, size: V, r = .07, m = 'cloth') => p.box(name, m, S(x, l, h), size, p.lod === 2 ? 0 : r, undefined, ax);
  pad(0, -.90, .21, [.80, .25, 1.84], .05); pad(-.32, -.90, .50, [.22, .66, 1.80], .09); for (const l of [-.045, -1.755]) pad(.02, l, .37, [.80, .54, .21], .095);
  for (const l of [-.515, -1.285]) { pad(.08, l, .405, [.66, .17, .745], .07); pad(-.17, l, .66, [.19, .43, .73], .085); }
  if (p.lod < 2) for (const x of [-.32, .34]) for (const l of [-.08, -1.72]) p.tube(name, 'wood', S(x, l, .09), S(x, l, .0), .026, p.count(10, 6, 4), true);
  const r = p.count(8, 5, 3), end = S(.02, -1.88, .60), rope = (...q: V[]) => { for (let i = 1; i < q.length; i++) p.tube(name, 'rope', q[i - 1]!, q[i]!, .013, r); };
  for (const s of sides) { rope(at(s * 1.05, -3.42, 2.70), S(s * .44 + .02, -1.62, .665), end); rope(at(s * 1.05, -3.42, 1.72), S(s * .44 + .02, -1.60, .20)); rope(S(s * .44 + .02, -1.62, .665), S(s * .44 + .02, -1.60, .20)); }
  if (!p.lod) {
    // The upholstery, feet and ropes all move with the sofa.
    for (const l of [-.515, -1.285]) {
      for (const x of [-.235, .392]) p.tube(name, 'linen', S(x, l - .306, .451), S(x, l + .306, .451), .006, 5);
      for (const d of [-.16, .16]) {
        p.lathe(name, 'gold', S(-.074, l + d, .70), X, [[-.006, .020], [.004, .018], [.010, .0001]], 10);
        p.tube(name, 'linen', S(-.107, l + d * 2, .565), S(-.107, l + d * 2, .818), .005, 5);
      }
    }
    const trim = rounded(.363, .231, .080, 4).map(([x, h]) => S(x + .02, -1.847, h + .37));
    pipe(p, name, 'linen', [...trim, trim[0]!], .006, 30, 5);
    for (const s of sides) {
      const q = S(s * .405 + .02, -1.633, .642);
      p.lathe(name, 'rope', q, ax[2]!, [[-.03, .026], [-.016, .035], [.016, .035], [.025, .016]], 9);
      pipe(p, name, 'rope', [q, S(s * .45 + .02, -1.63, .602), S(s * .46 + .02, -1.639, .518)], .009, 6, 6);
    }
  }
  // The law wants a rag on the end of a long load.
  if (p.lod < 2) for (const f of [1, -1]) p.skin(name, 'rag', steps(4, -.14, .14), steps(3), (u, t) => plus(S(.02 + u, -1.875 - .012 * f - .012 * sin(u * 30 + t * 3) * t, .56 - .34 * t + (t === 1 ? .05 * (1 - Math.abs(u) / .07) : 0)), X, 0), mul(Z, f));
}

/** A biplane: two ironing boards, an iron on each. */
function wing(p: Press) {
  const name = 'wing'; p.node(name, at(0, -3.02, ROOF)); const board = (x: number) => .19 * (x < -.55 ? sqrt(max(0, 1 - ((-.55 - x) / .17) ** 2)) * .92 + .08 : x > .1 ? 1 - .82 * ((x - .1) / .62) ** 1.7 : 1), ax = tipped(-.16);
  for (const [z0, z1, s] of [[ROOF, 5.22, 1], [5.22, 5.68, -1]] as const) {
    const o = at(0, -3.02, z1), q = (x: number, l: number, h: number): V => plus(plus(plus(o, X, s * x), ax[2]!, -l), ax[1]!, h), xs = steps(p.count(16, 9, 5), -.72, .72);
    for (const f of [1, -1]) p.skin(name, 'linen', xs, [-1, 0, 1], (x, u) => q(x, u * board(x), f * .014), mul(ax[1]!, f)); for (const f of sides) p.skin(name, 'linen', xs, [-1, 1], (x, u) => q(x, f * board(x), u * .014), mul(ax[2]!, -f));
    for (const x of steps(6, -.48, .24)) for (const f of p.lod === 2 ? [1] : [1, -1]) p.skin(name, 'caliper', [x - .028, x + .028], [-1, 1], (u, l) => q(u, l * board(u) * .97, f * .0155), mul(ax[1]!, f));
    for (const x of [-.34, .34]) for (const l of [-.13, .13]) p.tube(name, bright, at(s * x, -3.02 + l, z0 + .015), at(s * x, -3.02 - l, z1 - .015), .012, p.count(8, 5, 3));
    // The iron.
    const out: [number, number][] = [[-.115, -.058], [-.02, -.060], [.07, -.036], [.125, 0], [.07, .036], [-.02, .060], [-.115, .058]], foot = q(-.36, 0, .016), xi = mul(X, s), yi = ax[2]!; if (p.lod < 2) slab(p, name, bright, foot, yi, xi, out.map(([u, v]) => [v, u]), .014);
    slab(p, name, 'caliper', plus(foot, ax[1]!, .014), yi, xi, out.map(([u, v]) => [v * .95, u * .95]), .055, .72); pipe(p, name, black, [q(-.445, 0, .07), q(-.44, 0, .142), q(-.38, 0, .158), q(-.315, 0, .142), q(-.295, 0, .075)], .014, p.count(12, 6, 3), p.count(9, 6, 3));
  }
}

mkdirSync(dir + 'tex', { recursive: true });
const used = new Set<string>();
for (const lod of [0, 1, 2]) {
  const suffix = lod ? '_lod' + lod : '', p = new Press(lod); p.node(body);
  box(p); engines(p); frame(p); cab(p); if (DRESSED) { sofa(p); wing(p); } await inside(p, suffix); mud(p, 3.4);
  for (const node of p.nodes.values()) for (const part of node.parts) used.add(part.material);
  p.write(dir + 'car' + suffix + '.glb'); console.log(id, lod, [...p.nodes.values()].filter(n => n.parts.length).length, 'parts', [...p.nodes.values()].reduce((n, node) => n + node.parts.reduce((m, a) => m + a.index.length / 3, 0), 0), 'triangles');
}
// What shadows and mirrors see from far away: the box, the cab, four wheels.
const block = new Press(2);
block.box(body, paint, at(0, (TAIL + PEAK) / 2, 4.02), [2.54, 1.44, PEAK - TAIL], 0, () => [.05, .02]); block.box(body, paint, at(0, (TAIL + LEDGE) / 2, 2.42), [2.54, 1.80, LEDGE - TAIL], 0, () => [.05, .02]); block.box(body, paint, at(0, 2.16, 2.36), [2.24, 1.72, 1.64], 0, () => [.867, .6]);
block.box(body, dark, at(0, 0, 1.2), [1.6, .5, 5.8]); for (const f of sides) block.tube(body, 'tyre', at(-1.27, f * AXLE, HIGH), at(1.27, f * AXLE, HIGH), HIGH, 14, true); for (const s of sides) for (const y of DRESSED ? [.98, -.86] : [.06]) block.tube(body, dark, at(s * 1.395, y, 2), at(s * 1.395, y - .1, 5.1), .13, 6, true);
if (DRESSED) { block.box(body, 'cloth', at(.1, -3.75, 1.75), [.8, .6, .8]); block.box(body, 'linen', at(0, -3.02, 5.68), [1.44, .03, .36]); block.box(body, 'linen', at(0, -3.02, 5.22), [1.44, .03, .36]); } block.write(dir + 'car_proxy.glb');

const table = JSON.parse(readFileSync('assets/car/flatpack/tex/materials.json', 'utf8')) as Record<string, Record<string, unknown>>;
delete (table.paint!.textures as Record<string, string>).normal;
Object.assign(table, {
  rim: { base: [.50, .275, .055], roughness: .30, metallic: 1 }, gold: { base: [.56, .32, .07], roughness: .24, metallic: 1 }, brass: { base: [.72, .43, .08], roughness: .35, metallic: .8 },
  alu: { base: [.27, .28, .29], roughness: .44, metallic: 1 }, rust: { base: [.20, .115, .075], roughness: .72, metallic: .4 }, wood: { base: [.43, .235, .098], roughness: .62 }, lining: { base: [.085, .07, .055], roughness: .9 },
  cloth: { base: [.42, .075, .055], roughness: .93 }, linen: { base: [.80, .78, .70], roughness: .75 }, rope: { base: [.72, .66, .50], roughness: .9 }, rag: { base: [.86, .25, .015], roughness: .85 },
  pot: { base: [.48, .165, .075], roughness: .8 }, leaf: { base: [.055, .19, .035], roughness: .5 }, plate: { textures: { color: 'dash_col.webp' }, roughness: .48 },
});
if (!DRESSED) table.rim!.road = [.19, .21, .215, .45, .78];
for (const key of Object.keys(table)) if (!used.has(key) && key !== 'needles') delete table[key];
for (const key of used) if (!table[key]) throw Error('no material ' + key);
const needles = table.needles as Record<string, Record<string, number>>;
needles.needle_rpm!.full_value = 3000;
needles.needle_speed!.full_value = 320;
await Bun.write(dir + 'tex/materials.json', JSON.stringify(table, null, 1));
const pair = (x: number, y: number, z: number) => sides.map(s => at(s * x, y, z));
await Bun.write(dir + 'car.json', JSON.stringify({ eye: spec.eye, lamps: { head: pair(.86, 3.02, 1.99), drive: pair(.86, 3.02, 1.62) }, exhaust: spec.pipes, brake: pair(1.17, -3.49, 1.74) }, null, 1));
if (Bun.spawnSync(['python3', 'art/trucks/print.py', ...(DRESSED ? ['--dressed'] : [])], { stderr: 'inherit', stdout: 'inherit' }).exitCode) throw Error('print');
