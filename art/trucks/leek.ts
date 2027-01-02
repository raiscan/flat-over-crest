/** The Leek for the game: a small farm truck, short, tall and square, on portal axles. bun art/trucks/leek.ts. What it is named after one sees in its colours only. Places to the right, forwards from the middle of the wheelbase, up. */
import { CAR_SPEC } from '../../src/contracts.ts';
import { above, after, block, join, less, meet, pane, round, type Solid } from './shape.ts';
import { F, X, Y, Z, at, black, body, both, bright, cab, can, chest, dark, facing, hide, ladder, lamp, lampBar, make, mirror, motor, mul, outward, paint, pipe, plain, plate, plus, printed, running, seal, sheet, sides, spare, spot, steps, stern, strap, stud, tailpipe, tank, tilt, unit, well, winch, wiper, Press, type UV } from './parts.ts';

const id = 'leek', spec = CAR_SPEC[id], AXLE = spec.wheelbase / 2, FRAME = 1.20, LIFT = .13, { abs, max } = Math, ARCH: [number, number, number] = [AXLE, .68, .84];
const second: UV = () => [.985, .985], first: UV = () => [.905, .985], CLOTH: UV = () => [.5, .93];
/** a box that leans back a little in front and at the sides, and a short snout under the pane */
const cabin: Solid = (x, y, z) => { const w = x * (1 + .035 * max(0, z - 1.95)); return join(meet(block(w, y - 1.72, z - 2.05, 1.02, .76, .91, .085), (y + .17 * (z - 1.98) - 2.455) / 1.014, .07), meet(block(x, y - 2.22, z - 1.55, 1.0, .52, .43, .085), (z + .26 * (y - 2.45) - 1.965) / 1.033, .05), .05); };
const SCREEN = pane(.83, .335, .10, [0, 2.42]), WINDOW = pane(.42, .31, .075, [1.70, 2.40]), DOOR = less(pane(.50, .80, .075, [1.72, 2.05]), round(ARCH[2] + .025, [ARCH[0], ARCH[1]])), GRILLE = pane(.86, .165, .06, [0, 1.62]);

function front(p: Press) {
  cab(p, { f: cabin, uv: s => printed(id, s === 'U' ? 'T' : s), door: DOOR, window: WINDOW, from: [1.70, 2.40], front: [{ pane: SCREEN, from: [0, 2.42] }], sill: above(1.14), hinge: at(1.02, 2.20, 2.1), handle: [1.38, 1.66], arch: ARCH });
  sheet(p, body, paint, cabin, 'F', { from: [0, 1.62], hole: GRILLE, to: both(facing(cabin, 'F'), above(1.14), (_, b) => b - 2.02), uv: printed(id, 'F'), under: -.0015 }); sheet(p, body, paint, cabin, 'T', { from: [0, 2.58], to: both(facing(cabin, 'T', { lap: .45 }), above(2.30)), uv: printed(id, 'T') });
  for (const [y, to] of [[1.62, (a: number) => abs(a) - .52], [2.62, above(2.50)]] as const) sheet(p, 'underbody', 'underbody', cabin, 'U', { from: [0, y], to: both(facing(cabin, 'U'), to), tol: .03 }); well(p, AXLE, ARCH[1], ARCH[2], .50, 1.02, 1.13, { skin: cabin, lip: .022 });
  for (const s of ['R', 'L'] as const) sheet(p, body, paint, cabin, s, { from: [2.52, 1.66], to: both(facing(cabin, s), after(2.30), above(1.52)), uv: printed(id, s), under: .0012 }); // the cheek of the snout: the pane does not see it
  // One black panel holds the lamps and the slats.
  sheet(p, body, black, cabin, 'F', { from: [0, 1.62], to: GRILLE, under: .03, tol: .02 }); seal(p, body, black, cabin, 'F', GRILLE, [0, 1.62], .014, .003);
  for (const z of steps(p.count(7, 5, 2)!, 1.51, 1.73)) p.box(body, 'alu', at(0, 2.722, z), [.92, .016, .03], p.lod ? 0 : .005);
  for (const s of sides) {
    lamp(p, 'lamps', at(s * .66, 2.745, 1.62), .125, 'lamp_head'); p.lathe(body, dark, at(s * .66, 2.71, 1.62), F, [[0, .150], [.030, .148], [.038, .132]], p.count(28, 16, 8)!);
    if (!p.lod) for (const k of [-.055, .055]) { p.tube(body, black, at(s * .66 + k, 2.785, 1.49), at(s * .66 + k, 2.785, 1.75), .005, 5); p.tube(body, black, at(s * .66 - .13, 2.787, 1.62 + k), at(s * .66 + .13, 2.787, 1.62 + k), .005, 5); }
    const a = spot(cabin, s > 0 ? 'R' : 'L', 2.60, 1.66), n = outward(cabin, a); p.box('lamps', 'lamp_indicator', plus(at(...a), n, .008), [.024, .07, .12], p.lod ? 0 : .008);
    mirror(p, s, { y: 2.40, z: 2.42, x: 1.24, foot: .97, high: .21, wide: .20 }); wiper(p, cabin, s, s * .17 + .34, 2.13, .46, .11);
    if (p.lod < 2) { for (const z of [1.44, 2.70]) p.box(body, black, at(s * 1.028, 2.225, z), [.022, .10, .055], .006); pipe(p, body, bright, [at(s * .995, 1.10, 1.92), at(s * 1.07, 1.10, 1.95), at(s * 1.07, 1.10, 2.64), at(s * .985, 1.10, 2.67)], .013, p.count(12, 7, 3)!, p.count(7, 5, 3)!); }
    p.box('underbody', dark, at(s * .98, 1.05, 1.00), [.18, .03, .24], p.lod ? 0 : .008); for (const x of p.lod === 2 ? [] : sides) p.tube('underbody', dark, at(s * .98 + x * .08, 1.05, 1.01), at(s * .98 + x * .08, 1.05, 1.18), .012, 6);
    if (!p.lod) {
      // Cab latches and pressed ridges on the little step below the grab rail.
      for (const z of [1.44, 2.70]) {
        p.tube(body, 'alu', at(s * 1.04, 2.226, z - .042), at(s * 1.04, 2.226, z + .042), .012, 8, true);
        for (const h of [-.028, .028]) stud(p, body, at(s * 1.044, 2.226, z + h), mul(X, s), .007);
      }
      for (const y of steps(4, .97, 1.13)) p.box('underbody', 'alu', at(s * .98, y, 1.017), [.132, .006, .016]);
      for (const x of [.47, .96]) stud(p, 'bumper_F', at(s * x, 2.920, 1.17), F, .016);
      for (const y of [1.37, 1.87]) stud(p, body, at(s * .31, y, 2.985), Y);
      p.box(body, black, at(s * .19, 2.734, 1.62), [.022, .24, .024]);
      for (const h of [1.52, 1.72]) stud(p, body, at(s * .19, 2.747, h), F, .009);
    }
    // a hoop before each lamp, from the bumper up
    pipe(p, 'bumper_F', black, [at(s * .44, 2.86, 1.24), at(s * .44, 2.90, 1.55), at(s * .46, 2.90, 1.78), at(s * .56, 2.90, 1.84), at(s * .80, 2.90, 1.84), at(s * .90, 2.90, 1.78), at(s * .92, 2.90, 1.55), at(s * .92, 2.86, 1.24)], .022, p.count(34, 18, 8)!, p.count(9, 6, 4)!);
    p.box('bumper_F', 'caliper', at(s * .70, 2.955, 1.17), [.05, .10, .09], p.lod ? 0 : .02);
  }
  p.box('bumper_F', black, at(0, 2.86, 1.17), [2.06, .17, .12], p.lod ? 0 : .02); for (const x of [-.44, .44]) p.box('bumper_F', dark, at(x, 2.56, 1.13), [.08, .14, .60]); winch(p, 2.80, 1.33); plate(p, 'bumper_F', at(-.42, 2.95, 1.17), .40, -1);
  for (const f of [1, -1]) p.skin('bumper_F', 'alu', [-.52, .52], [0, 1, 2], (x, i) => at(x, [2.84, 2.66, 2.24][i]!, [1.10, .90, .86][i]! + .004 * f), mul(unit([0, .6, -.8]), f));
  // On the roof: a visor, a hatch, four lamps, a horn, an aerial
  p.box(body, black, at(0, 2.40, 2.855), [1.72, .022, .26], p.lod ? 0 : .009, undefined, [X, unit([0, 1, .22]), unit([0, -.22, 1])]); if (p.lod < 2) { p.box(body, paint, at(0, 1.62, 2.968), [.66, .03, .56], p.lod ? 0 : .012, printed(id, 'T')); for (const x of [-.24, .24]) p.box(body, black, at(x, 1.915, 2.978), [.07, .022, .05], 0); }
  lampBar(p, body, 2.22, 3.145, [-.66, -.24, .24, .66], .095, { feet: [[-.80, 2.94], [0, 2.94], [.80, 2.94]] }); if (p.lod < 2) { p.lathe(body, bright, at(-.42, 1.72, 3.03), F, [[-.10, .001], [-.10, .035], [0, .018], [.26, .022], [.36, .055], [.37, .056]], p.count(16, 9, 5)!); p.tube(body, black, at(.62, 1.10, 2.95), at(.62, 1.02, 4.0), .005, 4); }
}

/** the pressed side of the bed, painted: a frame with ribs */
const BACK = -2.58, FORE = .36, LOW = 1.27, HIGH = 1.68;
function bed(p: Press) {
  p.box(body, 'wood', at(0, (BACK + FORE) / 2, 1.245), [2.06, .05, FORE - BACK], 0); for (const y of steps(p.count(5, 3, 1)!, BACK + .1, FORE - .1)) p.box('underbody', dark, at(0, y, 1.20), [2.02, .06, .08]);
  const uv = (s: number) => printed(id, s > 0 ? 'bedR' : 'bedL');
  for (const s of sides) {
    p.box(body, paint, at(s * 1.035, (BACK + FORE) / 2, (LOW + HIGH) / 2), [.03, HIGH - LOW, FORE - BACK], 0, uv(s)); for (const z of [LOW + .02, HIGH - .02]) p.box(body, paint, at(s * 1.05, (BACK + FORE) / 2, z), [.05, .05, FORE - BACK], p.lod ? 0 : .012, uv(s));
    if (p.lod < 2) for (const y of steps(p.count(13, 7, 2)!, BACK + .06, FORE - .06)) p.box(body, paint, at(s * 1.052, y, (LOW + HIGH) / 2), [.024, HIGH - LOW - .09, .055], p.lod ? 0 : .010, uv(s)); for (const y of [-1.62, -.62]) p.box(body, dark, at(s * 1.066, y, HIGH - .05), [.022, .13, .05], p.lod ? 0 : .006);
    ladder(p, body, at(s * 1.105, -2.38, 1.475), at(s * 1.105, -.62, 1.475), .30, mul(X, s)); if (p.lod < 2) for (const y of [-2.05, -.95]) strap(p, body, [at(s * 1.08, y, 1.28), at(s * 1.135, y, 1.31), at(s * 1.135, y, 1.64), at(s * 1.08, y, 1.675)], F, black, .04);
  }
  for (const [y, f] of [[BACK, 1], [FORE, -1]] as const) { p.box(body, paint, at(0, y - .015 * f, (LOW + HIGH) / 2), [2.10, HIGH - LOW, .03], 0, f > 0 ? printed(id, 'B') : first); if (p.lod < 2) for (const x of f > 0 ? [-.98, -.80, .80, .98] : steps(8, -.92, .92)) p.box(body, paint, at(x, y - .035 * f, (LOW + HIGH) / 2), [.055, HIGH - LOW - .09, .02], p.lod ? 0 : .008, f > 0 ? printed(id, 'B') : first); }
  // The canvas: 340 dots to a metre on its own picture, see leek() in prints.py
  const K = .332, top = 2.93, t = tilt(p, { back: BACK + .02, fore: FORE - .02, half: 1.045, top, hem: HIGH - .06, r: .13, pitch: .72, hump: .022, uv: s => (_, y, w) => [.01 + (s > 0 ? y - BACK : FORE - y) * K, .86 - w * 2.25 * K], plain: CLOTH });
  if (p.lod < 2) for (const s of sides) { for (const y of steps(p.count(9, 5, 2)!, BACK + .16, FORE - .16)) pipe(p, body, 'rope', [plus(t.cloth(s)(y, .02), X, s * .006), at(s * 1.072, y + .03, HIGH - .10), at(s * 1.085, y + .06, HIGH - .16)], .006, 4, 4); }
  for (const y of [-2.34, .06]) for (const s of sides) strap(p, body, [at(s * 1.075, y, HIGH - .02), ...[.25, .52, .60, .70, 1].map(w => { const v = t.cloth(s)(y, w); return plus(v, [s * .006 * (w < .6 ? 1 : 0), w < .55 ? 0 : .007, 0]); })], F, black, .05);
  if (p.lod < 2) for (const x of [-.55, .55]) { strap(p, body, [at(x, BACK + .012, 2.78), at(x, BACK - .008, 2.74), at(x, BACK - .008, 1.66)], X, black, .05); p.box(body, bright, at(x, BACK - .014, 1.95), [.07, .09, .012], 0); } // the flap at the back is tied down
  if (!p.lod) {
    // Separate flap over the end of the tilt. The edge sags between straps and rolls up round a batten.
    const hem = (x: number) => 1.695 + .014 * Math.sin(x * 8) ** 2;
    const edge = (x: number) => BACK + .013 - .012 * Math.sin(13 * x) ** 2;
    p.skin(body, 'canvas', steps(40, -.835, .835), [0, .08, .38, .68, 1],
      (x, v) => at(x, edge(x) + .003 * Math.sin(7 * x - 12 * v), hem(x) * (1 - v) + 2.761 * v), Z,
      (_, x, v) => [.245 + x * .276, .997 - v * .122]);
    pipe(p, body, 'canvas', steps(18, -.835, .835).map(x => at(x, edge(x), hem(x))), .018, 26, 7, CLOTH);
    for (const s of sides) {
      for (const y of steps(9, BACK + .16, FORE - .16)) {
        const eye = plus(t.cloth(s)(y, .02), X, s * .005);
        p.lathe(body, 'brass', eye, mul(X, s), [[-.005, .019], [.004, .019], [.004, .010]], 9);
        stud(p, body, at(s * 1.084, y + .06, HIGH - .16), mul(X, s), .010, dark);
      }
      for (const z of steps(4, 1.78, 2.67)) {
        const eye = at(s * .791, edge(.791) - .004, z);
        p.lathe(body, 'brass', eye, Z, [[-.005, .023], [.006, .023], [.006, .012]], 10);
        pipe(p, body, 'rope', [eye, at(s * .855, BACK - .01, z - .023), at(s * .915, BACK + .02, z - .068)], .007, 4, 5);
      }
      p.box(body, black, at(s * .55, BACK - .022, 1.95), [.043, .068, .006]);
      stud(p, body, at(s * .55, BACK - .026, 1.956), Z, .010);
      // Galvanised drop-side hinges and the pin at the top corner.
      const hinge = at(s * .69, BACK - .041, 1.345);
      p.box(body, dark, hinge, [.078, .15, .022], .008);
      for (const z of [1.335, 1.39]) stud(p, body, at(s * .69, BACK - .053, z), Z, .011);
      p.tube(body, 'alu', at(s * .62, BACK - .055, LOW), at(s * .76, BACK - .055, LOW), .023, 10, true);
      p.box(body, 'alu', at(s * .979, BACK - .056, 1.56), [.054, .14, .022]);
      p.tube(body, dark, at(s * .929, BACK - .077, 1.594), at(s * 1.039, BACK - .077, 1.594), .012, 8, true);
    }
    for (const h of [3.048, 3.083, 3.118])
      p.lathe(body, 'alu', at(.90, .84, h), Y, [[-.007, .112], [.003, .12], [.009, .109]], 18);
  }
  // Between the cab and the bed stands the spare wheel, in a hoop of its own; beside it goes the air for the engine
  spare(p, body, at(-.20, .66, 1.86), mul(F, -1), spec, .33); for (const f of sides) p.tube(body, black, at(-.20 + f * .66, .66, 1.20), at(-.20 + f * .66, .66, 2.42), .026, p.count(10, 6, 4)); pipe(p, body, black, [at(-.86, .66, 2.40), at(-.80, .66, 2.53), at(-.20, .66, 2.56), at(.40, .66, 2.53), at(.46, .66, 2.40)], .026, p.count(18, 9, 4)!, p.count(10, 6, 4)!);
  p.lathe(body, 'alu', at(.76, .66, 1.32), Y, [[0, .001], [0, .15], [.02, .165], [.44, .165], [.46, .15], [.46, .08]], p.count(24, 14, 7)!); pipe(p, body, black, [at(.76, .66, 1.76), at(.78, .67, 2.10), at(.86, .78, 2.30), at(.90, .84, 2.60), at(.90, .84, 3.02)], .068, p.count(24, 12, 5)!, p.count(14, 9, 6)!); p.lathe(body, black, at(.90, .84, 3.00), Y, [[0, .068], [.01, .11], [.14, .115], [.18, .06], [.19, .001]], p.count(20, 12, 6)!);
  can(p, body, 'olive', at(-1.02 + .10, .52, 1.225)); can(p, body, 'olive', at(-1.02 + .10, .80 + .06, 1.225));
}

function draw(p: Press) {
  running(p, spec, { frame: FRAME, ends: [-2.52, 2.40], front: AXLE, rears: [-AXLE], rim: .33, lift: LIFT, spring: 'spring' }); motor(p, .34, 1.10, 1.0, { side: 1 });
  tank(p, -.98, -.18, -.84, .93, .205); chest(p, 'underbody', dark, at(.84, -.56, .94), [.36, .36, .78]); tailpipe(p, 'underbody', bright, [at(.42, .66, 1.05), at(.62, .50, .93), at(.88, .30, .885), at(1.10, .06, .90)], .052, p.count(20, 12, 6)!);
  front(p); bed(p); stern(p, { y: BACK - .035, z: 1.16, x: .98, flap: [-2.44, .93, 1.10, .56, .42], bar: .97, plate: [0, 1.16] });
}
function inside(p: Press) {
  p.box('interior', 'interior', at(0, 1.92, 1.53), [1.90, .05, 1.42], 0, hide, undefined, .5); p.box('interior', 'interior', at(0, 1.60, 1.62), [.40, .24, 1.0], p.lod ? 0 : .05, hide, undefined, .6);
  for (const x of [spec.eye[0], -spec.eye[0]]) p.box('interior', 'interior', at(x, 1.50, 1.62), [.44, .22, .46], p.lod ? 0 : .04, hide, undefined, .5);
}
await make({
  id, draw, inside, mate: [-.47, spec.eye[1], spec.eye[2]], dash: 1.78, revs: 3500, mud: 2.9, lamps: { head: sides.map(s => at(s * .66, 2.78, 1.62)), drive: sides.map(s => at(s * .45, 2.25, 3.145)), brake: sides.map(s => at(s * .80, -2.65, 1.16)) },
  table: { canvas: { textures: { color: 'cloth_col.webp' }, roughness: .9 }, olive: plain([.105, .125, .055], .6), rope: plain([.62, .56, .42], .9), rim: plain([.60, .59, .54], .42, 0) },
  block(p) {
    p.box(body, paint, at(0, 1.72, 2.06), [2.0, 1.80, 1.50], 0, first); p.box(body, paint, at(0, 2.58, 1.55), [1.98, .84, .32], 0, second); p.box(body, paint, at(0, -1.11, 1.47), [2.10, .42, 2.94], 0, first); p.box(body, 'canvas', at(0, -1.11, 2.29), [2.08, 1.26, 2.90], 0, CLOTH); p.box(body, dark, at(0, -.1, 1.02), [1.3, .36, 4.8]);
    p.tube(body, 'tyre', at(-.20, .48, 1.86), at(-.20, .84, 1.86), .6, 12, true); for (const s of sides) for (const y of [AXLE, -AXLE]) p.tube(body, 'tyre', at(s * .75, y, spec.radius), at(s * 1.11, y, spec.radius), spec.radius, 14, true);
  },
});
