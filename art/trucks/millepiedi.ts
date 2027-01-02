/** The Millepiedi for the game: a six-wheeled desert racer with a big V8 behind the cab and a low flat body. bun art/trucks/millepiedi.ts. Six lamps in a row and six stripes are all that is left of its name. Places to the right, forwards from the middle between the front axle and the pair behind, up. */
import { CAR_SPEC } from '../../src/contracts.ts';
import { above, after, block, less, meet, pane, round, type Flat, type Solid } from './shape.ts';
import { F, X, Y, Z, at, beam, black, body, both, bright, cab, chimney, dark, facing, hide, lamp, make, mirror, mul, outward, paint, pipe, plain, plate, plus, printed, running, seal, sheet, sides, spare, spot, steps, stern, strap, stud, tank, unit, well, wiper, Press, type UV, type V } from './parts.ts';

const id = 'millepiedi', spec = CAR_SPEC[id], FRONT = spec.wheelbase / 2, MID = -1.10, REAR = -2.50, FRAME = 1.18, HIGH = .72, R = .88, IN = .54, { sin, cos, PI, abs, min, max, hypot } = Math;
const first: UV = () => [.905, .985], second: UV = () => [.985, .985], third: UV = () => [.945, .985];
/** wide and low, its face leans back from the knees up, and it grows narrower to the roof */
const cabin: Solid = (x, y, z) => { const w = x * (1 + .055 * max(0, z - 1.75)); return meet(meet(block(w, y - 2.10, z - 1.915, 1.18, .88, .805, .11), (y + .24 * (z - 1.78) - 2.965) / 1.028, .07), (y - .30 * (z - 1.52) - 2.95) / 1.044, .07); };
const SCREEN = pane(.95, .325, .11, [0, 2.23]), WINDOW = pane(.46, .275, .085, [1.95, 2.235]), DOOR = less(pane(.56, .72, .085, [1.95, 1.96]), round(R + .025, [FRONT, HIGH])), LAMPS = pane(1.03, .135, .05, [0, 1.625]);

function front(p: Press) {
  cab(p, { f: cabin, uv: s => s === 'U' || s === 'B' ? first : printed(id, s), door: DOOR, window: WINDOW, from: [1.95, 2.235], front: [{ pane: SCREEN, from: [0, 2.23] }], hinge: at(1.18, 2.49, 2.0), handle: [1.50, 1.88], arch: [FRONT, HIGH, R], rear: (a, b) => min(abs(a) - IN, R - hypot(1.24 - FRONT, b - HIGH)), sill: above(1.13) });
  for (const [y, to] of [[2.10, (a: number) => abs(a) - IN - .02], [2.80, above(2.64)]] as const) sheet(p, 'underbody', 'underbody', cabin, 'U', { from: [0, y], to: both(facing(cabin, 'U'), to), tol: .03 }); well(p, FRONT, HIGH, R, IN, 1.18, 1.12, { lip: .020, skin: cabin });
  // Six lamps in one black band.
  sheet(p, body, black, cabin, 'F', { from: [0, 1.625], to: LAMPS, under: -.006, tol: .02 }); seal(p, body, black, cabin, 'F', LAMPS, [0, 1.625], .012, .006);
  for (const [i, x] of [-.86, -.52, -.18, .18, .52, .86].entries()) { const w = spot(cabin, 'F', x, 1.625), q = i === 0 || i === 5 ? 'lamp_head' : 'lamp_drive'; p.lathe(body, dark, at(x, w[1] + .0, 1.625), F, [[0, .122], [.030, .120], [.038, .106]], p.count(26, 14, 7)!); lamp(p, 'lamps', at(x, w[1] + .020, 1.625), .102, q); if (!p.lod) for (const k of [-.045, .045]) { p.tube(body, black, at(x + k, w[1] + .062, 1.52), at(x + k, w[1] + .062, 1.73), .004, 4); p.tube(body, black, at(x - .105, w[1] + .063, 1.625 + k), at(x + .105, w[1] + .063, 1.625 + k), .004, 4); } }
  for (const s of sides) {
    mirror(p, s, { y: 2.62, z: 2.24, x: 1.42, foot: 1.11, high: .20, wide: .20 }); wiper(p, cabin, s, s * .17 + .40, 1.945, .52, .11);
    const a = spot(cabin, s > 0 ? 'R' : 'L', 2.76, 1.625); p.box('lamps', 'lamp_indicator', plus(at(...a), outward(cabin, a), .008), [.024, .07, .13], p.lod ? 0 : .008);
    if (p.lod < 2) { for (const z of [1.44, 2.46]) { const w = spot(cabin, s > 0 ? 'R' : 'L', 2.51, z); p.box(body, black, at(w[0], w[1], z), [.024, .11, .055], .006); } pipe(p, body, bright, [at(s * 1.165, 1.32, 1.78), at(s * 1.24, 1.32, 1.81), at(s * 1.215, 1.32, 2.42), at(s * 1.135, 1.32, 2.45)], .013, p.count(12, 7, 3)!, p.count(7, 5, 3)!); }
    p.box('underbody', dark, at(s * 1.04, 1.10, .97), [.18, .03, .24], p.lod ? 0 : .008); for (const x of p.lod === 2 ? [] : sides) p.tube('underbody', dark, at(s * 1.04 + x * .08, 1.10, .98), at(s * 1.04 + x * .08, 1.10, 1.18), .012, 6);
    p.lathe('bumper_F', 'caliper', at(s * .55, 3.055, 1.27), X, [[-.02, .035], [-.02, .062], [.02, .062], [.02, .035], [-.02, .035]], p.count(16, 10, 6)!); p.box('bumper_F', dark, at(s * .55, 2.98, 1.27), [.05, .10, .09], 0);
  }
  if (!p.lod) for (const s of sides) {
    // Radiator ducts in the heavy bumper, backed by louvres angled down to turn stones away.
    const q = at(s * .81, 3.046, 1.215);
    p.box('bumper_F', dark, q, [.306, .150, .02], .008);
    p.box('bumper_F', black, plus(q, F, .01), [.28, .129, .006]);
    for (const h of [-.044, 0, .044])
      p.box('bumper_F', 'alu', plus(q, [0, h, -.019]), [.259, .012, .022], 0, undefined, [X, unit([0, 1, .42]), unit([0, -.42, 1])]);
    for (const x of [.453, .978]) for (const h of [-.075, .075]) stud(p, 'bumper_F', at(s * x, 3.046, 1.215 + h), F, .013, dark);
    for (const x of [.345, .689]) for (const z of [1.535, 1.714]) {
      const w = spot(cabin, 'F', s * x, z);
      stud(p, body, plus(at(...w), F, .004), F, .010);
    }
    for (const y of [1.68, 2.22]) stud(p, body, at(s * .33, y, 2.735), Y);
  }
  if (!p.lod) pipe(p, body, black, steps(12, -.95, .95).map(x => plus(at(...spot(cabin, 'F', x, 2.680)), F, .009)), .010, 14, 6);
  // Under the band a bumper of plate, bent back at both ends, with the guard under the engine
  const shape: [number, number][] = [[-1.225, 2.60], [-1.225, 2.90], [-1.00, 3.02], [1.00, 3.02], [1.225, 2.90], [1.225, 2.60]]; for (let i = 1; i < shape.length; i++) { const [a, b] = [shape[i - 1]!, shape[i]!]; beam(p, 'bumper_F', 'alu', at(a[0], a[1], 1.215), at(b[0], b[1], 1.215), .05, .23, Y, p.lod ? 0 : .012); }
  if (p.lod < 2) for (const x of [-.22, .22]) p.box('bumper_F', black, at(x, 3.047, 1.215), [.30, .075, .006], 0); plate(p, 'bumper_F', at(0, 3.053, 1.215), .44, -1);
  for (const f of [1, -1]) p.skin('bumper_F', 'alu', [-.62, .62], [0, 1, 2], (x, i) => at(x, [2.97, 2.78, 2.32][i]!, [1.11, .90, .86][i]! + .004 * f), mul(unit([0, .6, -.8]), f));
  if (p.lod < 2) { p.box(body, paint, at(0, 1.95, 2.722), [.70, .024, .60], p.lod ? 0 : .010, printed(id, 'T')); for (const x of [-.25, .25]) p.box(body, black, at(x, 1.64, 2.734), [.07, .02, .05], 0); p.tube(body, black, at(-.80, 1.34, 2.70), at(-.80, 1.24, 3.70), .005, 4); }
}

/** Behind the cab the engine stands in the open, in a cage of tubes: eight in a V, a turbo to each side, two filters as large as barrels, two chimneys */
function heart(p: Press) {
  const o = (x: number, y: number, z: number) => at(x, .56 + y, 1.52 + z), n = p.count(24, 14, 7)!; p.box(body, 'engine', o(0, 0, -.20), [.52, .56, 1.06], p.lod ? 0 : .05); p.box('underbody', dark, o(0, 0, -.60), [.44, .26, .9], p.lod ? 0 : .05);
  for (const s of sides) {
    const out = unit([s, 1, 0]), along = Z, up = unit([-s, 1, 0]); p.box(body, 'engine', plus(o(s * .24, 0, .12), out, .0), [.34, .34, 1.02], p.lod ? 0 : .03, undefined, [up, out, along]); p.box(body, paint, plus(o(s * .24, 0, .12), out, .205), [.28, .09, .98], p.lod ? 0 : .025, third, [up, out, along]);
    if (p.lod < 2) for (const i of steps(3, -.36, .36)) { p.lathe(body, 'alu', plus(o(s * .24, i, .12), out, .245), out, [[0, .045], [.016, .045], [.02, .036], [.021, .001]], p.count(12, 7, 4)!); p.tube(body, 'rust', plus(o(s * .30, i, .02), X, s * .05), o(s * .56, i, -.03), .034, p.count(9, 6, 4)); p.tube(body, 'alu', o(s * .16, i, .22), o(s * .07, i, .33), .034, p.count(9, 6, 4)); }
    p.tube(body, 'rust', o(s * .56, -.44, -.03), o(s * .56, .44, -.03), .048, p.count(12, 8, 5), true);
    const t = o(s * .74, -.18, .04); p.lathe(body, 'alu', t, F, [[.02, .06], [.03, .145], [.08, .162], [.13, .145], [.14, .085], [.24, .08], [.25, .068], [.18, .055], [.16, .001]], n); p.lathe(body, 'rust', t, F, [[-.18, .001], [-.18, .10], [-.14, .13], [-.06, .13], [-.02, .075], [.02, .06]], n); pipe(p, body, 'rust', [o(s * .56, -.10, -.03), o(s * .66, -.06, 0), o(s * .74, -.10, .04)], .05, p.count(8, 5, 3)!, p.count(10, 7, 4)!);
    // a filter above each turbo, and the pipe from one to the other
    const f = o(s * .80, .10, .48); p.lathe(body, black, f, F, [[-.36, .001], [-.36, .15], [-.34, .165], [.30, .165], [.32, .15], [.33, .10], [.33, .001]], n); if (p.lod < 2) for (const y of [-.20, .18]) p.lathe(body, 'alu', plus(f, F, y), F, [[-.018, .165], [-.016, .172], [.016, .172], [.018, .165]], n); pipe(p, body, 'alu', [plus(f, F, .33), plus(f, F, .42), plus(plus(f, F, .43), Y, -.18), plus(t, F, .42), plus(t, F, .24)], .064, p.count(20, 11, 5)!, p.count(12, 8, 5)!);
    if (!p.lod) {
      // Lids and clips of the air cleaners, a ribbed coupling to each turbo, leads to the two banks.
      p.lathe(body, 'alu', f, Z, [[.357, .143], [.367, .137], [.369, .095], [.363, .092]], 18);
      stud(p, body, plus(f, Z, .362), Z, .028);
      for (const y of [-.20, .18]) {
        const q = plus(f, [s * .173, 0, -y]);
        p.box(body, 'alu', q, [.020, .082, .048]);
        stud(p, body, plus(q, X, s * .011), mul(X, s), .011, dark);
      }
      p.lathe(body, black, t, F, [[.180, .070], [.188, .085], [.260, .085], [.270, .066]], 18);
      for (const y of [.198, .252]) p.lathe(body, bright, t, F, [[y - .006, .084], [y - .005, .089], [y + .005, .089], [y + .006, .084]], 18);
      for (const i of steps(3, -.36, .36)) {
        const plug = plus(o(s * .24, i, .12), out, .263);
        p.tube(body, dark, plug, plus(plug, out, .034), .018, 9, true);
        pipe(p, body, black, [plus(plug, out, .028), plus(plug, [-s * .042, .077, .012]),
          o(s * .16, i * .8, .429), o(s * .08, i * .6, .366)], .010, 8, 6);
      }
    }
    chimney(p, [o(s * .74, -.34, .04), o(s * .86, -.44, .10), o(s * 1.06, -.46, .36), o(s * 1.09, -.46, .70), o(s * 1.09, -.46, 1.10), o(s * 1.10, -.50, 1.34), o(s * 1.13, -.62, 1.46)], .062, 2.04, 2.58);
    for (const [a, b] of [[at(s * 1.02, 1.10, 1.22), at(s * 1.02, 1.10, 2.66)], [at(s * 1.02, 1.10, 2.66), at(s * 1.02, .72, 2.66)], [at(s * 1.02, .72, 2.66), at(s * .96, -.18, 1.98)]] as const) p.tube(body, black, a, b, .030, p.count(12, 7, 4), true);
  }
  p.tube(body, 'alu', o(0, -.42, .36), o(0, .42, .36), .085, p.count(16, 10, 6), true); p.box(body, 'alu', o(0, -.58, .30), [.86, .50, .10], p.lod ? 0 : .02); if (p.lod < 2) for (const x of steps(p.count(12, 6, 2)!, -.36, .36)) p.box(body, dark, o(x, -.525, .30), [.016, .40, .012], 0); // the cooler for the air
  for (const y of [1.10, .72]) p.tube(body, black, at(-1.02, y, 2.66), at(1.02, y, 2.66), .030, p.count(12, 7, 4)); if (p.lod < 2) for (const s of sides) p.tube(body, black, at(s * .98, 1.10, 1.30), at(-s * .98, 1.10, 2.62), .024, 8);
}

/** The body: low, flat, its cover drawn tight; the radiator is in the back, where the stones do not reach it */
const BACK = -3.46, FORE = -.14, TOP = 2.02;
const hull: Solid = (x, y, z) => block(x * (1 + .05 * max(0, z - 1.5)), y - (BACK + FORE) / 2, z - 1.62, 1.19, (FORE - BACK) / 2, .40, .07);
function trunk(p: Press) {
  const holes = (f: Flat) => less(less(f, round(R, [MID, HIGH])), round(R, [REAR, HIGH])), low = above(1.235);
  // seen from the side the two arches leave four pieces that no single place overlooks: before, between and behind them, and the strip above
  for (const s of ['R', 'L'] as const) { const g = holes(both(facing(hull, s), low)); for (const [from, to] of [[[-.18, 1.80], after(-.60)], [[-1.10, 1.86], both(after(-1.90), (a: number) => a + .5)], [[-2.50, 1.86], both(after(-3.24), (a: number) => a + 1.80)], [[-3.40, 1.75], (a: number) => a + 3.14]] as [[number, number], Flat][]) sheet(p, body, paint, hull, s, { from, to: both(g, to), uv: printed(id, s) }); sheet(p, body, paint, hull, s, { from: [(MID + REAR) / 2, 1.40], to: both(g, (_, b) => b - 1.62, (a: number) => abs(a - (MID + REAR) / 2) - .45), uv: printed(id, s), under: .0012 }); } // a hair below the others, where they lap over it
  sheet(p, body, paint, hull, 'T', { from: [0, (BACK + FORE) / 2], to: facing(hull, 'T'), uv: printed(id, 'T'), under: -.0015 }); // a hair above the sides, where it laps over them
   sheet(p, body, paint, hull, 'F', { from: [0, 1.62], to: both(facing(hull, 'F', { deep: -4.6 }), low), uv: first, deep: -4.6 });
  const RAD = pane(.80, .27, .05, [0, 1.62]); sheet(p, body, paint, hull, 'B', { from: [0, 1.62], hole: RAD, to: both(facing(hull, 'B'), low), uv: printed(id, 'B') }); p.skin(body, 'underbody', [-1.10, 1.10], [BACK + .1, FORE - .1], (x, y) => at(x, y, 1.30), [0, -1, 0], undefined, .5);
  for (const y of [MID, REAR]) well(p, y, HIGH, R, IN, 1.19, 1.24, { lip: .020, skin: hull });
  // the radiator behind its mesh, with two fans
  p.box(body, dark, at(0, BACK + .16, 1.62), [1.62, .56, .10], 0); p.box(body, black, at(0, BACK + .06, 1.62), [1.62, .56, .02], 0); for (const x of [-.39, .39]) { const c = at(x, BACK + .035, 1.62); p.lathe(body, black, c, Z, [[-.02, .255], [.02, .255], [.02, .235], [-.02, .235]], p.count(30, 16, 8)!); if (p.lod === 2) continue; p.lathe(body, dark, c, Z, [[0, .07], [.02, .065], [.022, .001]], 14); for (let i = 0; i < 6; i++) { const a = i * PI / 3 + x, r: V = [cos(a), sin(a), 0], w: V = [-sin(a), cos(a), 0]; p.box(body, dark, plus(c, r, .15), [.17, .09, .008], 0, undefined, [r, unit(plus(w, Z, .35)), unit(plus(Z, w, -.35))]); } }
  if (p.lod < 2) { for (const x of steps(p.count(20, 9, 2)!, -.78, .78)) p.tube(body, black, at(x, BACK - .004, 1.35), at(x, BACK - .004, 1.89), .005, 4); for (const z of steps(p.count(7, 4, 2)!, 1.37, 1.87)) p.tube(body, black, at(-.80, BACK - .004, z), at(.80, BACK - .004, z), .005, 4); } seal(p, body, black, hull, 'B', RAD, [0, 1.62], .014, .003);
  if (!p.lod) for (const s of sides) {
    // Turned rings show up through the black wire screen. The ties keep clear of the blades.
    const q = at(s * .39, BACK + .035, 1.62);
    p.lathe(body, 'alu', q, Z, [[.019, .246], [.023, .241], [.023, .233]], 30);
    p.lathe(body, bright, q, Z, [[.021, .051], [.025, .046], [.025, .0001]], 14);
    stud(p, body, plus(q, Z, .026), Z, .022, dark);
    for (const z of [1.382, 1.862]) for (const x of [.095, .748])
      stud(p, body, at(s * x, BACK - .009, z), Z, .011);
    for (const z of [1.41, 1.813]) {
      const latch = at(s * .953, BACK - .004, z);
      p.box(body, dark, latch, [.095, .133, .020], .009);
      p.box(body, bright, plus(latch, Z, .015), [.044, .092, .013], .005);
      stud(p, body, plus(latch, [0, .023, .022]), Z, .011, dark);
    }
    const shackle = at(s * .398, BACK - .058, 1.005);
    p.box('bumper_R', dark, plus(shackle, [0, 0, -.038]), [.071, .090, .085]);
    p.lathe('bumper_R', 'caliper', shackle, X, [[-.014, .034], [-.014, .058], [.014, .058], [.014, .034], [-.014, .034]], 16);
  }
  // air holes, latches, a cover of cloth and two wheels under straps
  for (const s of sides) if (p.lod < 2) for (const y of steps(4, -3.19, -3.39)) {
    if (p.lod) p.box(body, black, at(s * 1.188, y, 1.60), [.014, .30, .016], 0);
    else p.skin(body, black, [-.013, -.009, .009, .013], [1.45, 1.50, 1.75], (d, z) =>
      plus(at(...spot(hull, s > 0 ? 'R' : 'L', y + d, z)), X, s * (abs(d) > .01 ? -.003 : .004)), mul(X, s));
  }
  p.box(body, 'cover', at(0, (BACK + FORE) / 2 + .02, TOP + .012), [2.02, .03, FORE - BACK - .30], p.lod ? 0 : .012); for (const s of sides) if (p.lod < 2) { pipe(p, body, 'cover', [at(s * 1.00, BACK + .18, TOP + .012), at(s * 1.00, -1.8, TOP + .012), at(s * 1.00, FORE - .14, TOP + .012)], .018, 4, 6); for (const [y, f] of [[BACK + .18, -1], [FORE - .14, 1]] as const) p.lathe(body, 'cover', at(s * 1.00, y, TOP + .012), mul(F, f), [[0, .018], [.010, .014], [.016, .001]], 6); for (const y of steps(p.count(13, 6, 2)!, BACK + .22, FORE - .18)) p.box(body, bright, at(s * 1.065, y, TOP - .004), [.05, .012, .05], 0); }
  const load = 'strapped_wheels'; p.node(load, at(0, -1.8, TOP)); for (const [y, x] of [[-1.08, .0], [-2.52, .0]] as const) { spare(p, load, at(x, y, TOP + .03 + spec.tyre), Y, spec, .35); for (const k of [-.24, .24]) strap(p, load, [at(-1.02, y + k, TOP + .03), at(-.60, y + k, TOP + .07 + 2 * spec.tyre), at(.60, y + k, TOP + .07 + 2 * spec.tyre), at(1.02, y + k, TOP + .03)], Z, p.lod ? black : paint, .05, p.lod ? undefined : third);
    if (!p.lod) for (const s of sides) {
      const buckle = at(s * .34, y + s * .24, TOP + .076 + 2 * spec.tyre);
      p.box(load, dark, buckle, [.13, .018, .084]);
      p.box(load, bright, plus(buckle, Y, .014), [.08, .018, .065]);
      stud(p, load, plus(buckle, Y, .024), Y, .012, dark);
    }
  }
}

function draw(p: Press) {
  running(p, spec, { frame: FRAME, ends: [-3.42, 2.60], front: FRONT, rears: [MID, REAR], rim: .35, spring: 'spring' });
  for (const s of sides) tank(p, -.02, .84, s * .90, .90, .23); front(p); heart(p); trunk(p); stern(p, { y: BACK - .035, z: 1.12, x: 1.02, flap: [REAR - .78, 1.00, 1.16, .56, .44], bar: .92, plate: [0, 1.12] });
}
function inside(p: Press) {
  p.box('interior', 'interior', at(0, 2.05, 1.62), [2.10, .05, 1.56], 0, hide, undefined, .5); p.box('interior', 'interior', at(0, 1.85, 1.71), [.42, .20, 1.1], p.lod ? 0 : .05, hide, undefined, .6);
  p.box('interior', black, at(-.47, 2.62, 2.17), [.30, .11, .08], p.lod ? 0 : .015); if (!p.lod) p.box('interior', bright, at(-.47, 2.576, 2.17), [.26, .075, .004], 0); // what the one beside the driver counts the metres with
}
await make({
  id, draw, inside, mate: [-.47, spec.eye[1], spec.eye[2]], dash: 2.06, revs: 3000, mud: 2.7, lamps: { head: sides.map(s => at(s * .86, 2.96, 1.625)), drive: sides.map(s => at(s * .35, 3.0, 1.625)), brake: sides.map(s => at(s * .84, BACK - .07, 1.12)) },
  table: { cover: plain([.030, .034, .036], .85), engine: plain([.10, .105, .11], .5, .3), rim: plain([.60, .60, .60], .36, .9), spring: plain([.60, .10, .02], .45) },
  block(p) {
    const own = printed(id, 'R'); p.box(body, paint, at(0, 2.10, 1.91), [2.30, 1.56, 1.70], 0, () => own(at(0, 1.4, 2.4), 0, 0)); p.box(body, 'engine', at(0, .56, 1.75), [1.9, .80, 1.1]); p.box(body, paint, at(0, (BACK + FORE) / 2, 1.62), [2.36, .80, FORE - BACK], 0, () => own(at(0, -1.0, 1.95), 0, 0)); p.box(body, dark, at(0, -.4, 1.02), [1.2, .36, 5.6]);
    for (const y of [-1.08, -2.52]) p.tube(body, 'tyre', at(0, y, TOP), at(0, y, TOP + .43), .63, 10, true); for (const s of sides) { for (const y of [FRONT, MID, REAR]) p.tube(body, 'tyre', at(s * .80, y, spec.radius), at(s * 1.2, y, spec.radius), spec.radius, 10, true); p.tube(body, bright, at(s * 1.09, .10, 1.6), at(s * 1.10, .08, 2.9), .08, 5); }
  },
});
