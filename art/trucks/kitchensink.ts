/** The Kitchen Sink for the game: a service truck with a closed workshop and everything one might need lashed to its roof. bun art/trucks/kitchensink.ts. Places to the right, forwards from the middle of the wheelbase, up. */
import { CAR_SPEC } from '../../src/contracts.ts';
import { above, block, less, meet, pane, round, type Flat, type Solid } from './shape.ts';
import { access, coach, sealDoor } from './norrbo.ts';
import { F, X, Y, Z, at, black, body, both, bright, cab, can, chest, dark, facing, hide, ladder, lamp, lampBar, make, mirror, motor, mul, paint, pipe, plain, plate, plus, printed, running, seal, sheet, sides, spare, steps, stern, strap, stud, tailpipe, tank, unit, well, winch, wiper, Press, type UV } from './parts.ts';

const id = 'kitchensink', spec = CAR_SPEC[id], AXLE = spec.wheelbase / 2, FRAME = 1.16, HIGH = .72, R = .87, IN = .54, { abs, max, min } = Math;
const first: UV = () => [.905, .985], second: UV = () => [.985, .985], third: UV = () => [.945, .985];
const cabin: Solid = (x, y, z) => meet(block(x, y - 2.03, z - 2.09, 1.18, .84, .97, .08), (y + .10 * (z - 2.05) - 2.852) / 1.005, .07), box: Solid = (x, y, z) => block(x, y + .98, z - 2.40, 1.24, 2.10, 1.10, .045);
const DOOR = less(pane(.58, .84, .07, [2.10, 2.17]), round(R + .02, [AXLE, HIGH])), MASK = pane(1.06, .185, .05, [0, 1.80]);

function front(p: Press) {
  cab(p, { f: cabin, uv: s => s === 'B' || s === 'U' ? first : printed(id, s), door: DOOR, window: pane(.48, .36, .07, [2.10, 2.56]), from: [2.10, 2.56], front: [{ pane: pane(.50, .385, .07, [.545, 2.55]), from: [.545, 2.55] }], halves: true, hinge: at(1.18, 2.66, 2.1), handle: [1.62, 2.06], arch: [AXLE, HIGH, R], sill: above(1.14) });
  for (const [y, to] of [[2.03, (a: number) => abs(a) - IN - .02], [2.80, above(2.74)]] as const) sheet(p, 'underbody', 'underbody', cabin, 'U', { from: [0, y], to: both(facing(cabin, 'U'), to), tol: .03 }); well(p, AXLE, HIGH, R, IN, 1.18, 1.13, { lip: .022 });
  sheet(p, body, black, cabin, 'F', { from: [0, 1.80], to: MASK, under: -.006, tol: .02 }); seal(p, body, black, cabin, 'F', MASK, [0, 1.80], .012, .006); for (const z of steps(p.count(6, 4, 2)!, 1.665, 1.935)) p.box(body, 'alu', at(0, 2.882, z), [.98, .018, .026], p.lod ? 0 : .005); p.box(body, black, at(0, 2.89, 1.80), [.05, .30, .02], 0);
  for (const s of sides) {
    for (const [x, m] of [[.90, 'lamp_head'], [.645, 'lamp_drive']] as const) { p.lathe(body, dark, at(s * x, 2.875, 1.80), F, [[0, .124], [.022, .122], [.030, .108]], p.count(26, 14, 7)!); lamp(p, 'lamps', at(s * x, 2.892, 1.80), .104, m); if (!p.lod) for (const k of [-.045, .045]) { p.tube(body, black, at(s * x + k, 2.938, 1.69), at(s * x + k, 2.938, 1.91), .004, 4); p.tube(body, black, at(s * x - .11, 2.94, 1.80 + k), at(s * x + .11, 2.94, 1.80 + k), .004, 4); } }
    mirror(p, s, { y: 2.70, z: 2.55, x: 1.44, foot: 1.16, high: .24, wide: .22 }); wiper(p, cabin, s, s * .545 + .34, 2.19, .48, .13); p.box('lamps', 'lamp_indicator', at(s * 1.185, 2.70, 1.60), [.016, .06, .12], p.lod ? 0 : .006);
    pipe(p, 'bumper_F', 'caliper', steps(12, 0, 2 * Math.PI).map(t => at(s * .94 + .05 * Math.cos(t), 3.165 + .06 * Math.sin(t), 1.20)), .015, p.count(16, 10, 6)!, p.count(7, 5, 3)!);
    if (p.lod < 2) { for (const z of [1.62, 2.72]) p.box(body, black, at(s * 1.188, 2.685, z), [.022, .10, .05], .006); pipe(p, body, bright, [at(s * 1.17, 1.33, 1.85), at(s * 1.245, 1.33, 1.88), at(s * 1.245, 1.33, 2.66), at(s * 1.17, 1.33, 2.69)], .013, p.count(12, 7, 3)!, p.count(7, 5, 3)!); }
    p.box('bumper_F', 'alu', at(s * 1.12, 2.95, 1.20), [.08, .22, .26], p.lod ? 0 : .015); p.box('underbody', dark, at(s * 1.04, 1.06, .96), [.18, .03, .24], p.lod ? 0 : .008); for (const x of p.lod === 2 ? [] : sides) p.tube('underbody', dark, at(s * 1.04 + x * .08, 1.06, .97), at(s * 1.04 + x * .08, 1.10, 1.18), .012, 6);
  }
  for (const s of sides) p.box('bumper_F', 'alu', at(s * .72, 3.09, 1.20), [.88, .22, .09], p.lod ? 0 : .015); winch(p, 3.00, 1.20); for (const z of [1.10, 1.30]) p.box('bumper_F', 'alu', at(0, 3.09, z), [.60, .035, .09], 0); for (const x of [-.44, .44]) p.box('bumper_F', dark, at(x, 2.90, 1.12), [.08, .14, .36]); plate(p, 'bumper_F', at(-.57, 3.14, 1.20), .42, -1);
  for (const f of [1, -1]) p.skin('bumper_F', 'alu', [-.56, .56], [0, 1, 2], (x, i) => at(x, [3.08, 2.88, 2.45][i]!, [1.08, .90, .86][i]! + .004 * f), mul(unit([0, .6, -.8]), f));
  lampBar(p, body, 2.74, 3.255, [-.78, -.27, .27, .78], .10, { feet: [[-.94, 3.04], [0, 3.04], [.94, 3.04]] }); p.box(body, black, at(0, 2.86, 3.00), [2.10, .020, .20], p.lod ? 0 : .008, undefined, [X, unit([0, 1, .3]), unit([0, -.3, 1])]);
}

/** a shutter of light metal between two rails, with a bar to pull it down and a lock */
function shutter(p: Press, s: number, y0: number, y1: number, z0: number, z1: number) {
  const mid = (y0 + y1) / 2, long = y1 - y0, n = p.count(Math.round((z1 - z0) / .062), Math.round((z1 - z0) / .13), 1)!, h = (z1 - z0) / n; p.box(body, black, at(s * 1.236, mid, (z0 + z1) / 2), [.02, z1 - z0 + .02, long + .02], 0);
  const logo = printed(id, s > 0 ? 'R' : 'L');
  for (let i = 0; i < n; i++) {
    const z = z0 + h * (i + .5), stripe = z > 2.20 && z < 2.715;
    p.box(body, stripe ? paint : 'alu', at(s * 1.246, mid, z), [.016, h * .84, long - .03], p.lod ? 0 : .006, stripe ? logo : undefined);
  }
  if (!p.lod) {
    for (const y of [y0 - .02, y1 + .02]) for (const h of [2.14, 2.60, 3.017])
      stud(p, body, at(s * 1.268, y, h), mul(X, s), .010, dark);
    for (const d of sides) p.box(body, dark, at(s * 1.272, mid + d * .101, z0 + .036), [.036, .058, .034]);
    const lock = at(s * 1.283, mid - .192, z0 + .036);
    p.lathe(body, bright, lock, mul(X, s), [[-.012, .021], [.004, .021], [.005, .0001]], 12);
    p.box(body, black, plus(lock, X, s * .006), [.004, .022, .006]);
  }
  for (const y of [y0 - .02, y1 + .02]) p.box(body, 'alu', at(s * 1.252, y, (z0 + z1) / 2), [.030, z1 - z0 + .08, .045], 0); p.box(body, 'alu', at(s * 1.255, mid, z1 + .05), [.05, .10, long + .10], p.lod ? 0 : .012);
  if (p.lod < 2) { p.box(body, black, at(s * 1.262, mid, z0 + .035), [.02, .05, long - .06], 0); p.box(body, bright, at(s * 1.276, mid, z0 + .04), [.02, .035, .16], p.lod ? 0 : .006); }
}
const SIDE = [[-2.94, -1.62], [-1.46, -.14]] as const, LOCK = [-.88, -.28], ROOF = 3.50;
function house(p: Press) {
  const arch: Flat = round(R, [-AXLE, HIGH]), low = above(1.31), corner: Flat = (a, b) => min(abs(a) - IN, R - Math.hypot(-3.08 + AXLE, b - HIGH));
  for (const s of ['R', 'L'] as const) sheet(p, body, paint, box, s, { from: [-1.02, 2.66], to: less(both(facing(box, s), low), arch), uv: printed(id, s) }); sheet(p, body, paint, box, 'T', { from: [0, -.98], to: facing(box, 'T'), uv: printed(id, 'T') });
  sheet(p, body, paint, box, 'F', { from: [0, 2.42], to: both(facing(box, 'F', { deep: -4 }), low), uv: printed(id, 'F'), deep: -4 }); sheet(p, body, paint, box, 'B', { from: [0, 2.42], to: both(facing(box, 'B'), low, corner), uv: printed(id, 'B') });
  for (const [y, to] of [[-.95, (a: number) => abs(a) - IN - .02], [.10, above(-1.12)], [-2.96, (_: number, b: number) => b + 2.78]] as [number, Flat][]) sheet(p, 'underbody', 'underbody', box, 'U', { from: [0, y], to: both(facing(box, 'U'), to), tol: .03 }); well(p, -AXLE, HIGH, R, IN, 1.24, 1.31, { lip: .022 });
  coach(p, ROOF, third);
  if (!p.lod) for (const s of sides) {
    for (const y of LOCK) sealDoor(p, s, y, 1.73, .54, .46);
    sealDoor(p, s, .50, 2.35, .66, 1.58, true);
    for (const y of steps(5, .3, .7)) p.box('underbody', bright, at(s * 1.10, y, .917), [.15, .008, .026]);
    for (const z of [2.18, 3.02]) for (const h of [-.03, .03])
      stud(p, body, at(s * 1.257, .835, z + h), mul(X, s), .009);
  }
  // light angle along every edge, as on any workshop
  for (const s of sides) { for (const y of [-3.07, 1.11]) p.box(body, 'alu', at(s * 1.234, y, 2.40), [.030, 2.14, .045], p.lod ? 0 : .008); p.box(body, 'alu', at(s * 1.234, -.98, ROOF - .008), [.045, .030, 4.18], p.lod ? 0 : .008); } for (const y of [-3.075, 1.115]) p.box(body, 'alu', at(0, y, ROOF - .008), [2.46, .030, .035], p.lod ? 0 : .008);
  for (const s of sides) {
    for (const [a, b] of SIDE) shutter(p, s, a, b, 2.10, 3.06); if (p.lod < 2) for (const y of LOCK) { p.box(body, 'alu', at(s * 1.246, y + .19, 1.80), [.018, .09, .05], p.lod ? 0 : .006); for (const d of [-.17, .17]) p.box(body, dark, at(s * 1.244, y + d, 1.545), [.014, .035, .08], 0); }
    // a door in front with a small window, a lamp over it, a step
    const y = .50; p.box(body, black, at(s * 1.240, y, 2.86), [.012, .34, .40], p.lod ? 0 : .005); p.box(body, bright, at(s * 1.243, y, 2.86), [.010, .28, .34], 0); if (p.lod < 2) { for (const k of steps(3, -.11, .11)) p.tube(body, black, at(s * 1.258, y - .19, 2.86 + k), at(s * 1.258, y + .19, 2.86 + k), .006, 5); p.box(body, bright, at(s * 1.258, y - .24, 2.36), [.03, .04, .15], p.lod ? 0 : .01); for (const z of [2.18, 3.02]) p.box(body, dark, at(s * 1.246, y + .335, z), [.02, .11, .05], 0); p.tube(body, bright, at(s * 1.275, .95, 1.95), at(s * 1.275, .95, 2.75), .013, 7); for (const z of [1.97, 2.73]) p.tube(body, bright, at(s * 1.24, .95, z), at(s * 1.275, .95, z), .010, 5); }
    p.box('underbody', dark, at(s * 1.10, .50, .90), [.20, .03, .52], p.lod ? 0 : .008); for (const d of [-.22, .22]) p.box('underbody', dark, at(s * 1.10, .50 + d, 1.10), [.04, .40, .03], 0);
    for (const yy of [-2.99, 1.02]) { p.box(body, black, at(s * 1.275, yy, 3.26), [.07, .10, .16], p.lod ? 0 : .015); p.box('lamps', 'lamp_reverse', at(s * 1.312, yy, 3.26), [.006, .075, .13], 0); }
  }
  // Over the right side a roof of cloth is rolled up; on the left hang the planks for soft sand
  p.lathe(body, 'cover', at(1.33, -3.0, 3.435), F, [[0, .001], [0, .075], [3.72, .075], [3.72, .001]], p.count(16, 10, 6)!); if (p.lod < 2) for (const y of [-2.8, -1.54, .5]) { p.lathe(body, black, at(1.33, y, 3.435), F, [[-.02, .076], [-.018, .082], [.018, .082], [.02, .076]], p.count(16, 10, 6)!); p.box(body, dark, at(1.265, y, 3.47), [.10, .04, .05], 0); }
  // The way up to the roof
  access(p, ROOF);
}

/** the rack on the roof and what is lashed to it; the wheels at the back */
function load(p: Press) {
  const z0 = ROOF + .09, X1 = 1.12, Y0 = -3.0, Y1 = 1.04; for (const s of sides) { for (const z of [z0, z0 + .22]) p.tube(body, black, at(s * X1, Y0, z), at(s * X1, Y1, z), .020, p.count(9, 6, 4)); for (const y of steps(p.count(7, 4, 2)!, Y0, Y1)) p.tube(body, black, at(s * X1, y, ROOF), at(s * X1, y, z0 + .22), .015, p.count(8, 5, 3)); }
  for (const y of [Y0, Y1]) for (const z of [z0, z0 + .22]) p.tube(body, black, at(-X1, y, z), at(X1, y, z), .020, p.count(9, 6, 4)); for (const y of steps(p.count(13, 7, 3)!, Y0 + .25, Y1 - .25)) p.box(body, 'alu', at(0, y, z0 + .005), [2 * X1, .022, .09], 0);
  const name = 'strapped_roof', deck = z0 + .02; p.node(name, at(0, -1.0, deck));
  for (const y of [.30, -1.02]) { spare(p, name, at(-.36, y, deck + spec.tyre), Y, spec, .35); strap(p, name, [at(-1.08, y, deck + .02), at(-.98, y, deck + 2 * spec.tyre + .02), at(.26, y, deck + 2 * spec.tyre + .02), at(.36, y, deck + .02)], Z, black, .05); }
  for (let i = 0; i < 6; i++) can(p, name, i === 2 ? 'blue' : 'olive', at(.62 + .30 * (i % 2 ? 1 : 0) - .02, .74 - .42 * (i >> 1), deck), Z); if (p.lod < 2) for (const k of [.74, .32, -.10]) strap(p, name, [at(.44, k, deck), at(.50, k, deck + .30), at(1.02, k, deck + .30), at(1.08, k, deck)], Z, black, .04);
  chest(p, name, 'alu', at(.74, -1.22, deck + .19), [.60, .38, 1.10], X); chest(p, name, 'alu', at(-.10, -2.42, deck + .17), [1.80, .34, .62], Z); p.lathe(name, 'cover', at(-.95, -1.84, deck + .14), X, [[0, .001], [0, .13], [.02, .14], [1.28, .14], [1.30, .13], [1.30, .001]], p.count(18, 11, 6)!); if (p.lod < 2) for (const x of [-.75, -.05]) p.lathe(name, black, at(x, -1.84, deck + .14), X, [[-.02, .14], [-.018, .147], [.018, .147], [.02, .14]], p.count(18, 11, 6)!);
  ladder(p, body, at(-1.16, -2.6, ROOF + .20), at(-1.16, -.4, ROOF + .20), .30, mul(X, -1)); // on the outside of the rack
  for (const s of sides) { spare(p, body, at(s * .66, -3.10 - spec.tyre, 2.06), Z, spec, .35); p.tube(body, dark, at(s * .66, -3.06, 2.06), at(s * .66, -3.42, 2.06), .05, p.count(12, 7, 4), true); }
}

function draw(p: Press) {
  running(p, spec, { frame: FRAME, ends: [-3.08, 2.70], front: AXLE, rears: [-AXLE], rim: .35, spring: 'spring' }); motor(p, .12, 1.04, 1.1, { side: 1 });
  for (const s of sides) { tank(p, -.98, -.18, s * .92, .90, .23); tailpipe(p, 'underbody', bright, [at(s * .50, .16, .92), at(s * .86, .14, .78), at(s * 1.08, .04, .72), at(s * 1.24, -.06, .70)], .055, p.count(20, 12, 6)!, p.count(18, 11, 6)!); }
  front(p); house(p); load(p); stern(p, { y: -3.13, z: 1.24, x: 1.02, flap: [-AXLE - .78, 1.00, 1.16, .56, .42], bar: 1.00, plate: [0, 1.09] });
}
function inside(p: Press) {
  p.box('interior', 'interior', at(0, 2.02, 1.64), [2.24, .05, 1.54], 0, hide, undefined, .5); p.box('interior', 'interior', at(0, 1.80, 1.76), [.44, .24, 1.0], p.lod ? 0 : .05, hide, undefined, .6);
  p.box('interior', black, at(-.50, 2.42, 2.45), [.30, .11, .08], p.lod ? 0 : .015); if (!p.lod) p.box('interior', bright, at(-.50, 2.376, 2.45), [.26, .075, .004], 0);
}
await make({
  id, draw, inside, mate: [-.50, spec.eye[1], spec.eye[2]], dash: 2.16, revs: 3000, mud: 3, lamps: { head: sides.map(s => at(s * .90, 2.93, 1.80)), drive: sides.flatMap(s => [at(s * .645, 2.93, 1.80), at(s * .52, 2.78, 3.255)]), brake: sides.map(s => at(s * .84, -3.16, 1.24)) },
  table: { cover: plain([.052, .062, .066], .88), olive: plain([.105, .125, .055], .6), blue: plain([.03, .12, .24], .5), rope: plain([.62, .56, .42], .9), rim: plain([.62, .62, .60], .4, .9), spring: plain([.05, .13, .22], .45) },
  block(p) {
    const own = printed(id, 'R'), at0: UV = () => own(at(0, .8, 2.6), 0, 0); p.box(body, paint, at(0, 2.03, 2.09), [2.36, 1.92, 1.66], 0, at0); p.box(body, paint, at(0, -.98, 2.40), [2.48, 2.20, 4.18], 0, at0); p.box(body, dark, at(0, -.2, .98), [1.2, .36, 5.6]); p.box(body, 'alu', at(.1, -1.9, 3.80), [1.9, .34, 1.7]);
    for (const s of sides) { for (const y of [AXLE, -AXLE]) p.tube(body, 'tyre', at(s * .81, y, spec.radius), at(s * 1.19, y, spec.radius), spec.radius, 10, true); p.tube(body, 'tyre', at(s * .66, -3.1, 2.06), at(s * .66, -3.48, 2.06), .62, 10, true); } for (const y of [.30, -1.02]) p.tube(body, 'tyre', at(-.36, y, 3.61), at(-.36, y, 3.99), .63, 10, true); p.box(body, 'olive', at(.76, .30, 3.82), [.5, .44, 1.2]);
  },
});
