/** Steam on two wheels, 1912. The boiler is a copper kettle with its lid, its spout and a whistle, the arch of the frame is its handle, a cylinder in wooden staves on each side turns the back wheel without any gears, and behind the saddle there is water, and a bucket of coal. */
import { bolt, headlight, oak, shedPrint } from './shed_fittings.ts';
import { type V, type UV, X, Y, Z, plus, mul, sub, steps } from './press.ts';
import { CRANK } from '../../src/shared/bikes.ts';
import { all, arch, c, hull, line, sheet } from './bodywork.ts';
import { bars, body, bright, paint, coil, crosser, cycle, dark, flow, fork, pipe, plate, board, rubber, sides, type Make } from './motorcycle.ts';

const { sin, cos, PI } = Math, head: V = c(0, .665, .97), tail: V = c(0, -1.145, .415), copper = 'copper', brass = 'brass', wood = 'wood', soot = 'soot';
const make: Make = { ...crosser, helmets: ['basin', 'jet'], rims: [.292, .292], blocks: [0, 28, .003, .036], legs: [.055, .52, .0095, .0125, dark], top: .975, discs: { front: 0, rear: 0 }, bend: false, grips: false, stand: .2, clothes: 'tweed', mate: 'wax', block: [.5, .3], rim: { base: [.035, .035, .037], metallic: .4, roughness: .4 },
  shade: [[.045, .428, .176], [-.65, .845, .088], [-.866, .842, .072], [-.337, .897, .076]],
  own: { copper: { base: [.582, .198, .075], roughness: .265, metallic: .946 }, brass: { base: [.72, .46, .13], roughness: .28, metallic: .92 }, wood: oak, oxide: { base: [.149, .048, .021], roughness: .43, metallic: .71 }, soot: { base: [.02, .02, .022], roughness: .7, metallic: .2 }, ember: { base: [1, .3, .02], roughness: .9 }, coal: { base: [.012, .012, .014], roughness: .35 }, tyre: { base: [.55, .47, .35], roughness: .85 } } };
await cycle('kettle', make, head, tail, p => {
  const fine = !p.lod, far = p.lod === 2, n = p.count(44, 22, 10), k = p.count(18, 10, 6), on = (x: number, y: number, z: number): V => c(x, .045 + y, z), tube = (m: string, r: number, bits: number, ...w: number[][]) => pipe(p, body, m, all(...w), r, p.count(bits, Math.ceil(bits / 2), Math.ceil(bits / 4)), p.count(10, 6, 4));
  // The frame. Its arch over the lid is the handle of the kettle.
  const over = all([0, .42, .974], [0, .33, 1], [0, .19, 1.055], [0, .04, 1.04], [0, -.12, .96], [0, -.26, .835]); pipe(p, body, dark, over, .0155, p.count(30, 15, 7), k); const way = flow(over, 60);
  const grain: UV = ([x, , z], u) => [.368 + z * .996, .5 + .376 * cos(u) + x * .055];
  pipe(p, body, wood, way.slice(17, 43), [[0, .0165], [.2, .0225], [.8, .0225], [1, .0165]], p.count(20, 10, 5), k, grain); if (!far) for (const i of [16, 42]) p.lathe(body, brass, way[i], sub(way[i + 1], way[i]), [[-.007, .0165], [-.006, .023], [.006, .023], [.007, .0165]], k);
  for (const s of sides) { tube(dark, .0125, 26, [s * .01, .485, .828], [s * .115, .35, .6], [s * .15, .275, .32], [s * .12, .2, .175], [s * .085, -.2, .175], [s * .078, -.3, .26], [s * .078, -.74, .355]); tube(dark, .0095, 10, [s * .012, -.25, .84], [s * .06, -.42, .67], [s * .078, -.735, .375]); }
  p.tube(body, dark, c(0, -.257, .84), c(0, -.3, .26), .0145, k); p.tube(body, dark, c(-.08, -.3, .262), c(.08, -.3, .262), .012, k); p.tube(body, dark, c(-.15, -.75, .355), c(.15, -.75, .355), .009, 8);
  // Copper belly, three brass bands with rivets, a firebox below it with a door that glows.
  const wide = line([.3, .15], [.312, .176], [.345, .188], [.4, .19], [.46, .187], [.53, .176], [.59, .156], [.635, .128], [.658, .104], [.664, .1]), belly = [.3, .304, .312, .325, .345, .37, .4, .43, .46, .495, .53, .56, .59, .615, .635, .65, .658, .664];
  p.lathe(body, copper, on(0, 0, 0), Y, [[.3, .001], ...belly.filter((_, i) => !far || i % 3 === 0 || i === 17).map(z => [z, wide(z)])], n);
  for (const z of [.34, .47, .585]) { p.lathe(body, brass, on(0, 0, 0), Y, [[z - .013, wide(z - .013) - .002], [z - .012, wide(z - .012) + .0035], [z + .012, wide(z + .012) + .0035], [z + .013, wide(z + .013) - .002]], n); if (fine) for (const a of steps(30, 0, 2 * PI).slice(1)) p.lathe(body, brass, on((wide(z) + .003) * cos(a), (wide(z) + .003) * sin(a), z), c(cos(a), sin(a), 0), [[0, .0052], [.003, .004], [.0045, .0001]], 6); }
  p.lathe(body, soot, on(0, 0, 0), Y, [[.15, .001], [.15, .12], [.158, .148], [.175, .16], [.29, .162], [.3, .176], [.308, .176], [.308, .15]], n);
  if (!far) for (const y of [.34, .47, .585, .648]) {
    const t = y - .017;
    p.lathe(body, 'oxide', on(0, 0, 0), Y, [[t - .004, wide(t - .004) + .0008], [t + .005, wide(t + .005) + .0014]], n);
  }
  for (const s of sides) {
    const side = mul(X, s);
    // Cast iron grate, brass hinge pins, the damper and its hot handle.
    p.box(body, dark, on(s * .16, 0, .23), [.019, .101, .142], far ? 0 : .009);
    p.box(body, soot, on(s * .172, 0, .23), [.012, .081, .107], far ? 0 : .005);
    // One continuous fire behind the grate. Individual slits are thin enough to disappear at a distance.
    p.skin(body, 'ember', [-.036, .036], [-.026, .026], (u, v) => on(s * .179, u, .23 + v), side);
    if (!far) for (const h of [-.014, 0, .014]) p.box(body, soot, on(s * .181, 0, .23 + h), [.007, .0065, .081]);
    if (!far) {
      for (const z of [.19, .254]) p.tube(body, brass, on(s * .173, -.063, z), on(s * .173, -.063, z + .022), .007, 8, true);
      p.lathe(body, brass, on(s * .174, .047, .23), side, [[0, .007], [.007, .009], [.019, .006], [.02, .001]], 9);
      p.tube(body, brass, on(s * .194, .047, .23), on(s * .194, .081, .209), .005);
      p.tube(body, wood, on(s * .194, .073, .215), on(s * .194, .109, .192), .007, 8, true);
      for (const z of [.19, .27]) bolt(p, body, on(s * .171, .054, z), side, .005, brass);
    }
    // Molded nameplate on each end of the water tank.
    const end = c(s * .164, -.64, .85);
    p.lathe(body, brass, end, side, [[0, .068], [.004, .069], [.008, .062], [.007, .058]], p.count(28, 14, 8));
    plate(p, body, plus(end, side, .009), [0, 0, -.11 * s], [0, .054, 0], (_, u, v) => [.008 + .485 * u, .006 + .23 * v]);
  }
  // Sight glass and its separate water column. Kept on the left, away from the spout.
  const gauge = on(-.208, .044, .365);
  for (const y of [.009, .193]) {
    const elbow = plus(gauge, Y, y);
    p.lathe(body, brass, elbow, X, [[-.018, .013], [-.012, .019], [.014, .019], [.02, .012], [.072, .012]], k);
    bolt(p, body, plus(elbow, X, -.017), mul(X, -1), .009);
  }
  p.lathe(body, brass, gauge, Y, [[0, .015], [.034, .016], [.035, .011]], k);
  p.lathe(body, brass, gauge, Y, [[.161, .011], [.168, .016], [.199, .016]], k);
  p.lathe(body, 'lamp_glass', gauge, Y, [[.03, .012], [.166, .012]], k);
  p.lathe(body, bright, gauge, Y, [[.033, .008], [.107, .008], [.109, .001]], k);
  p.box(body, brass, plus(gauge, [.021, .099, 0]), [.007, .143, .046], .002);
  plate(p, body, plus(gauge, [.016, .099, 0]), [0, 0, .042], [0, .132, 0], (_, u, v) => [.005 + .108 * u, .251 + .25 * v]);
  if (!far) for (const d of sides) p.tube(body, brass, plus(gauge, [0, .014, d * .015]), plus(gauge, [0, .19, d * .015]), .002, 6);
  // The spout: here the steam comes out.
  const spout = [on(.15, .07, .4), on(.215, .11, .425), on(.262, .165, .49), on(.27, .205, .575), on(.292, .245, .64), on(.325, .29, .672)]; pipe(p, body, copper, spout, [[0, .052], [.15, .043], [.55, .026], [.92, .0165], [1, .019]], p.count(34, 17, 8), p.count(18, 11, 6)); const lip = sub(spout[5], spout[4]); p.lathe(body, soot, plus(spout[5], lip, -.05), lip, [[0, .0178], [0, .0001]], k); p.lathe(body, brass, spout[5], lip, [[-.006, .018], [-.005, .0225], [.003, .0225], [.004, .0165]], k); p.lathe(body, brass, on(.176, .083, .408), c(.85, .52, .15), [[-.012, .05], [-.007, .06], [.006, .06], [.011, .046]], p.count(24, 13, 7));
  // Lid and knob, and a whistle and a valve on it. All of that can lift.
  const lid = 'lid'; p.node(lid, on(0, 0, .664)); p.lathe(lid, copper, on(0, 0, 0), Y, [[.66, .1], [.66, .108], [.664, .112], [.672, .11], [.69, .096], [.708, .07], [.718, .04], [.722, .001]], n); p.lathe(lid, brass, on(0, 0, 0), Y, [[.716, .0085], [.718, .016], [.728, .016], [.734, .009]], k); p.lathe(lid, wood, on(0, 0, 0), Y, [[.732, .009], [.742, .01], [.754, .02], [.766, .021], [.778, .012], [.78, .001]], k);
  p.lathe(lid, brass, on(.05, .055, .69), c(.12, .1, 1), [[0, .006], [.03, .006], [.034, .013], [.046, .013], [.048, .005], [.056, .005], [.058, .0125], [.112, .0125], [.12, .009], [.122, .001]], k); p.lathe(lid, brass, on(-.055, .045, .69), Y, [[0, .007], [.02, .007], [.024, .014], [.034, .014], [.038, .009], [.06, .009], [.062, .001]], k);
  if (!far) {
    p.lathe(lid, brass, on(0, 0, .664), Y, [[0, .112], [.003, .114], [.008, .111]], n);
    // Five lobes and a spindle on the little screw-down valve.
    const valve = on(-.055, .045, .755);
    p.lathe(lid, 'oxide', valve, Y, [[-.003, .022], [0, .025], [.005, .024], [.005, .019], [0, .019], [-.003, .022]], k);
    for (const a of steps(5, 0, 2 * PI).slice(1)) p.tube(lid, brass, valve, plus(valve, [.021 * cos(a), .001, .021 * sin(a)]), .0026, 5);
    bolt(p, lid, plus(valve, Y, .001), Y, .006, brass);
    // Take pressure off the shoulder of the boiler. Both ends stay fixed as the lid lifts and the fork turns.
    const tap = on(-.077, .12, .608), axis = c(-.44, .75, .49);
    p.lathe(body, brass, tap, axis, [[-.012, .012], [.006, .015], [.012, .008], [.025, .008], [.026, .003]], 8);
    p.lathe(body, brass, over[0], X, [[-.025, .004], [-.021, .009], [0, .009]], 8);
    pipe(p, body, brass, [plus(tap, axis, .022), on(-.112, .164, .713), on(-.11, .287, .865), plus(over[0], X, -.022)], .0035, p.count(14, 7, 0), 6);
  }
  // A cylinder on each side in wooden staves, a rod and a crank straight on to the wheel. The rods are moved with the wheel.
  const from = (s: number): V => c(s * .128, -.15, .3), axle = (s: number): V => c(s * .128, -.75, .355);
  for (const s of sides) {
    const d = sub(axle(s), from(s)), long = Math.hypot(...d), u = mul(d, 1 / long), at = (h: number, o = 0): V => plus(plus(from(s), u, h), [0, u[2], -u[1]], o), side = s < 0 ? '_L' : '_R';
    p.lathe(body, wood, from(s), u, [[-.092, .03], [-.091, .042], [.091, .042], [.092, .03]], k, (point, u, v) => grain(point, u * PI * 2, v)); if (fine) for (const a of steps(16, 0, 2 * PI).slice(1)) { const o: V = plus(mul(X, .0424 * cos(a)), [0, u[2], -u[1]], .0424 * sin(a)); p.tube(body, dark, plus(at(-.09), o), plus(at(.09), o), .0012, 4); }
    for (const h of [-.058, 0, .058]) p.lathe(body, brass, from(s), u, [[h - .006, .042], [h - .005, .0455], [h + .005, .0455], [h + .006, .042]], k); for (const [h, f] of [[.09, 1], [-.09, -1]]) p.lathe(body, brass, at(h), mul(u, f), [[0, .046], [.014, .046], [.018, .03], [.02, .001]], k);
    for (const o of [-.026, .026]) p.tube(body, 'metal_bright', at(.1, o), at(.32, o), .0045, 6); p.tube(body, 'metal_bright', at(.1), at(.2), .0065, 7); p.box(body, brass, at(.32), [.02, .07, .012], .002);
    const cross = 'cross' + side, rod = 'rod' + side; p.node(cross, at(.21)); p.box(cross, brass, at(.21), [.03, .07, .032], fine ? .004 : 0); p.tube(cross, 'metal_bright', at(.1), at(.21), .0065, 7); p.lathe(cross, brass, plus(at(.21), X, s * .008), mul(X, s), [[0, .016], [.016, .016], [.018, .001]], k);
    p.node(rod, plus(at(.21), X, s * .02)); const o = plus(at(.21), X, s * .02); p.tube(rod, 'metal_bright', o, plus(o, Z, .25), .0078, 8); p.lathe(rod, brass, plus(o, Z, .25), X, [[-.009, .001], [-.009, .018], [.009, .018], [.009, .001]], k);
    if (!far) {
      const axis = mul(X, s);
      p.lathe('wheel_RR', brass, axle(s), axis, [[.012, .088], [.016, .088], [.018, .078], [.016, .074]], k);
      p.lathe('wheel_RR', dark, axle(s), axis, [[.014, .069], [.016, .067], [.016, .034]], k);
      p.lathe('wheel_RR', brass, axle(s), axis, [[.012, .034], [.022, .03], [.022, .001]], k);
      bolt(p, 'wheel_RR', plus(axle(s), axis, .024), axis, .013);
      bolt(p, cross, plus(at(.21), axis, .028), axis, .007);
      bolt(p, rod, plus(plus(o, Z, .25), axis, .01), axis, .008);
    }
    p.lathe('wheel_RR', 'metal_bright', axle(s), X, [[-.007 + s * .006, .001], [-.007 + s * .006, .09], [.006 + s * .006, .09], [.006 + s * .006, .001]], p.count(34, 18, 9)); const ph = CRANK.phase + (s < 0 ? PI / 2 : 0), pin: V = [s * .142, .355 + CRANK.r * sin(ph), .75 - CRANK.r * cos(ph)]; p.tube('wheel_RR', brass, pin, plus(pin, X, s * .022), .009, 10, true); if (!far) tube(copper, .0085, 14, [s * .15, -.035, .56], [s * .185, -.105, .52], [s * .16, -.155, .42], [s * .128, -.15, .345]);
  }
  for (const [name, y] of [['wheel_FR', .75], ['wheel_RR', -.75]] as const) p.lathe(name, brass, c(0, y, .355), X, [[-.045, .012], [-.043, .03], [-.024, .022], [.024, .022], [.043, .03], [.045, .012]], k);
  // Water over the back wheel, and the bucket with the coal.
  p.lathe(body, copper, c(0, -.64, .85), X, [[-.165, .001], [-.165, .07], [-.158, .084], [-.146, .088], [.146, .088], [.158, .084], [.165, .07], [.165, .001]], n); for (const x of [-.1, .1]) p.lathe(body, brass, c(x, -.64, .85), X, [[-.007, .087], [-.006, .091], [.006, .091], [.007, .087]], n); p.lathe(body, brass, c(.06, -.64, .934), Y, [[0, .02], [.012, .019], [.016, .001]], k); if (!far) tube(copper, .0055, 14, [-.1, -.6, .765], [-.12, -.45, .6], [-.12, -.25, .45], [-.13, -.08, .33]);
  for (const s of sides) { tube(dark, .007, 14, [s * .05, -.36, .745], [s * .105, -.52, .755], [s * .105, -.95, .755], [s * .06, -1.01, .755], [0, -1.012, .755]); p.tube(body, dark, c(s * .1, -.95, .755), c(s * .085, -.77, .385), .006, 6); } if (!far) for (const y of [-.56, -.72, -.8, -.9]) p.tube(body, dark, c(-.105, y, .757), c(.105, y, .757), .0055, 6);
  const pail = c(0, -.88, .765); p.lathe(body, 'metal_dark', pail, Y, [[0, .001], [0, .066], [.004, .07], [.135, .094], [.137, .098], [.143, .098], [.143, .092], [.1, .086]], p.count(28, 14, 8)); pipe(p, body, 'metal_bright', steps(8, 0, PI).map(a => plus(pail, [.097 * cos(a), .15 - .03 * sin(a), .045 * sin(a)])), .0035, p.count(16, 8, 4), 5);
  for (let i = 0; i < p.count(40, 18, 7); i++) { const N = p.count(40, 18, 7), a = 2.4 * i, r = .078 * Math.sqrt((i + .5) / N), t = i * 1.7; p.box(body, 'coal', plus(pail, [r * cos(a), .13 + .03 * (1 - (r / .078) ** 2), r * sin(a)]), [.036 + .008 * sin(t), .028, .034 + .008 * cos(t)], 0, undefined, [[cos(t), 0, sin(t)], [0, 1, 0], [-sin(t), 0, cos(t)]].map((q, j) => j === 1 ? [.3 * sin(t), .95, .1] : q) as V[]); }
  // A saddle on springs, thin black guards, bars like a bicycle's, brass clocks and a brass lamp.
  hull(p, body, 'interior', [-.48, -.17], { wide: line([-.48, .098], [-.42, .108], [-.33, .07], [-.24, .032], [-.17, .02]), top: line([-.48, .93], [-.4, .913], [-.28, .917], [-.17, .911]), belt: line([-.48, .9], [-.17, .89]), low: line([-.48, .89], [-.3, .87], [-.17, .87]), nt: 2.4, nb: 3, cap: [.05, .03] }, { n: [22, 26], uv: ([x, y, z]) => [.48 + 3.3 * x, .681 + .182 * z - .07 * (y - .9)] });
  if (fine) for (const s of sides) {
    for (const i of steps(3, 0, 1)) bolt(p, body, c(s * (.102 - .014 * i), -.423 - .05 * i, .906), mul(X, s), .004, brass);
    p.tube(body, brass, c(s * .102, -.44, .894), c(s * .101, -.468, .895), .005);
  }
  for (const s of sides) { coil(p, body, 'metal_bright', c(s * .066, -.435, .9), c(s * .066, -.435, .81), .021, .0042, 5); if (!far) tube('metal_bright', .004, 8, [s * .066, -.435, .895], [s * .03, -.3, .85], [s * .008, -.19, .877]); } p.tube(body, dark, c(-.066, -.435, .807), c(.066, -.435, .807), .006, 7); p.tube(body, dark, c(0, -.435, .807), c(0, -.268, .813), .008, 7);
  const lining: UV = (_, u) => [.333 + .143 * u, .323];
  sheet(p, fork, paint, arch(.75, .355, .385, 40, 165), .04, .016, lining, { thick: .002 });
  sheet(p, body, paint, arch(-.75, .355, .388, 32, 178), .043, .018, lining, { thick: .002 }); if (!far) for (const s of sides) { p.tube(fork, dark, c(s * .04, .42, .55), c(s * .066, .75, .355), .0035, 5); p.tube(body, dark, c(s * .043, -1.125, .455), c(s * .085, -.75, .355), .0035, 5); }
  p.tube(bars, dark, c(0, .505, .8), c(0, .412, .992), .021, k, true); coil(p, bars, 'metal_bright', c(0, .53, .9), c(0, .478, 1.015), .02, .0045, 6); for (const [y, z] of [[.51, .885], [.462, 1.005]]) p.box(bars, dark, c(0, y, z), [.05, .014, .08], .002, undefined, [X, [0, cos(.42), sin(.42)], [0, -sin(.42), cos(.42)]]);
  for (const s of sides) {
    p.tube(bars, dark, c(s * .05, .53, .79), c(s * .03, .435, 1), .0085, 7); pipe(p, bars, dark, all([0, .412, 1.005], [s * .035, .418, 1.02], [s * .14, .451, 1.085], [s * .27, .361, 1.14], [s * .325, .121, 1.11], [s * .328, .06, 1.1]), .0105, p.count(24, 12, 6), p.count(9, 6, 4));
    const tip = c(s * .328, -.045, 1.082), back = sub(c(s * .328, .07, 1.102), tip); p.lathe(bars, wood, tip, back, [[-.004, .001], [-.002, .014], [.02, .0165], [.06, .0185], [.1, .0165], [.115, .013]], k); p.lathe(bars, brass, tip, back, [[.115, .012], [.117, .0185], [.123, .0185], [.125, .011]], k); if (!far) pipe(p, bars, brass, [plus(tip, [0, -.045, 0]), plus(tip, [0, -.04, -.06]), plus(tip, [0, -.012, -.13])], .0045, p.count(8, 4, 0), 6);
    const step = c(s * .235, .15, .184); tube(dark, .01, 6, [s * .12, .15, .178], [s * .25, .15, .172]); p.box(body, rubber, step, [.09, .012, .1], fine ? .004 : 0); p.box(body, brass, plus(step, Y, -.009), [.098, .007, .108], fine ? .003 : 0);
  }
  const lampAt = plus(head, Z, .01); p.lathe(bars, brass, lampAt, [0, 0, -1], [[-.085, .001], [-.082, .03], [-.066, .052], [-.05, .056], [-.01, .056], [-.006, .06], [.004, .064], [.007, .058], [.002, .054]], n); p.lathe(bars, brass, plus(lampAt, [0, .05, .035]), Y, [[0, .03], [.016, .03], [.018, .04], [.034, .034], [.04, .018], [.048, .018], [.05, .001]], k); headlight(p, bars, head, .053, brass); p.tube(bars, dark, c(0, .575, .955), c(0, .47, .94), .007, 7);
  if (!far) for (const s of sides) {
    const boltAt = plus(lampAt, [s * .055, 0, .026]);
    bolt(p, bars, boltAt, mul(X, s), .009, brass);
    p.tube(bars, brass, boltAt, c(s * .036, .506, .914), .006, 7);
    for (const y of [.149, .295, .482]) {
      const base = c(s * .055, .75, .355);
      p.lathe(fork, brass, base, [0, .915, .404], [[y, .011], [y + .017, .012], [y + .02, .01]], k);
    }
  }
  p.box(body, soot, plus(tail, Z, -.006), [.04, .05, .02], .004); p.lathe(body, 'lamp_tail', tail, Z, [[0, .018], [.01, .015], [.014, .001]], k); p.lathe(body, 'lamp_brake', plus(tail, Z, .011), Z, [[0, .008], [.004, .001]], 8); plate(p, body, c(0, -1.03, .69), [.15, 0, 0], [0, .1, .02], board);
  for (const s of sides) { const a = c(s * .05, .43, 1.15), [, up, out] = [X, [0, cos(-.77), sin(-.77)] as V, [0, -sin(-.77), cos(-.77)] as V], name = s < 0 ? 'needle_rpm' : 'needle_speed', r = .042; p.lathe(bars, brass, a, out, [[-.03, .001], [-.028, r * .8], [-.02, r * 1.12], [.004, r * 1.12], [.009, r], [.005, r * .96]], k); p.lathe(bars, 'dash', a, out, [[0, r], [0, .00001]], k, ([x, y, z]) => [s * .25 + .5 + .25 * (x - a[0]) / r, .25 - .25 * ((y - a[1]) * up[1] + (z - a[2]) * up[2]) / r]); p.node(name, a); p.box(name, soot, plus(plus(a, up, r * .34), out, .004), [.0036, .985 * r, .002], 0, undefined, [X, up, out]); p.tube(name, brass, plus(a, out, .001), plus(a, out, .006), .006, 8, true); }
  p.tube(bars, dark, c(0, .41, 1.02), c(0, .425, 1.13), .008, 7);
});

shedPrint('kettle');
