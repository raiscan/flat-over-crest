/** The Great-Grandad: the Grandad with spectacles, a moustache and a flat cap. bun art/trucks/dressed/greatgrandad.ts. Its measures are those of the clay (../grandad.py). */
import { CAR_SPEC } from '../../../src/contracts.ts';
import { bonnet } from '../wade.ts';
import { after, above, block, curve, loft, onto, pane, type Solid } from '../shape.ts';
import { F, X, Y, Z, at, badge, black, board as plank, body, both, bright, cab, dark, drape, egg, facing, flow, hide, lamp, make, mirror, motor, mul, paint, pipe, plain, plate, plus, printed, running, seal, sheet, sides, spot, steps, stern, stud, tailpipe, tank, taper, tipped, unit, wiper, Press, type UV, type V } from '../parts.ts';

const id = 'greatgrandad', spec = CAR_SPEC[id], AXLE = spec.wheelbase / 2, FRAME = 1.12, { sin, cos, PI, abs, sqrt, min, max } = Math;
/** plain dots of the player's second and third colour on the sheet */
const second: UV = () => [.985, .985], third: UV = () => [.945, .985];
const cabin: Solid = (x, y, z) => block(x, y - .44, z - 2.00, 1.04, .68, .92, .17);
const nose = loft(1.02, 2.93, curve([1.02, .72], [1.6, .63], [2.3, .54], [2.93, .455]), curve([1.02, 2.10], [1.6, 2.06], [2.3, 1.97], [2.93, 1.84]), 1.55, 1.08, 2.7, 5, [.02, .17]);
const GRILLE = (a: number, b: number) => (Math.hypot(a / .27, (b - 1.46) / .30) - 1) * .27, wide = (y: number) => curve([1.02, .72], [1.6, .63], [2.3, .54], [2.93, .455])(y);

function face(p: Press) {
  for (const s of ['R', 'L'] as const) sheet(p, body, paint, nose, s, { from: [1.95, 1.60], to: both(facing(nose, s), after(1.08)), uv: printed(id, s) });
  const top = facing(nose, 'T'); // it leaves out the upper edge of the grille
  sheet(p, body, paint, nose, 'T', { from: [0, 1.95], to: both((a, b) => { const v = top(a, b); return v > 0 || b < 2.55 ? v : max(v, -GRILLE(a, onto(nose, 'T', a, b))); }, above(1.08)), uv: printed(id, 'T') }); sheet(p, 'underbody', 'underbody', nose, 'U', { from: [0, 1.95], to: both(facing(nose, 'U'), above(1.08)), tol: .03 });
  sheet(p, body, paint, nose, 'F', { from: [0, 1.46], hole: GRILLE, to: facing(nose, 'F', { lap: .5 }), uv: printed(id, 'F') }); sheet(p, body, black, nose, 'F', { from: [0, 1.46], to: GRILLE, under: .035, tol: .02 });
  seal(p, body, bright, nose, 'F', GRILLE, [0, 1.46], .024, .004, p.count(56, 28, 14)!);
  if (p.lod < 2) for (const x of steps(p.count(6, 4, 2)!, -.20, .20)) { const k = .30 * sqrt(1 - (x / .27) ** 2), q = steps(8, 1.46 - k, 1.46 + k).map(z => { const w = spot(nose, 'F', x, z); return at(w[0], w[1] + .006, w[2]); }); pipe(p, body, bright, q, .011, p.count(12, 6, 2)!, p.count(8, 5, 3)!); }
  if (!p.lod) bonnet(p, nose, true);
  else for (const s of sides) if (p.lod < 2) for (const y of steps(p.count(8, 5, 2)!, 1.35, 2.1)) p.box(body, black, at(s * (wide(y) - .002), y, 1.50), [.022, .32, .026], p.lod ? 0 : .008, undefined, tipped(.26)); // it breathes through its cheeks
  p.lathe(body, bright, at(0, 2.74, 1.905), unit([0, 1, -.18]), [[0, .05], [.015, .05], [.03, .022], [.07, .022], [.085, .034], [.10, .034], [.105, .001]], p.count(20, 12, 6)!);
  for (const s of sides) {
    // Round spectacles: the lamps are the glasses, and their arms run back to the ears.
    const c = at(s * .385, 3.02, 1.86), k = p.count(40, 22, 10)!; p.lathe('lamps', black, c, F, [[-.24, .001], [-.21, .10], [-.10, .175], [-.03, .188]], k); lamp(p, 'lamps', c, .185, 'lamp_head');
    pipe(p, 'lamps', 'brass', steps(24, 0, 2 * PI).map(t => at(s * .385 + .205 * cos(t), 3.03, 1.86 + .205 * sin(t))), .018, p.count(48, 26, 12)!, p.count(9, 6, 3)!); p.tube(body, dark, at(s * .385, 2.88, 1.70), at(s * .34, 2.72, 1.50), .024, p.count(10, 6, 4));
    pipe(p, body, 'brass', [at(s * .59, 3.02, 1.90), at(s * .68, 2.94, 1.93), at(s * .72, 2.40, 2.00), at(s * .80, 1.30, 2.06), at(s * .84, 1.10, 1.96)], .013, p.count(40, 18, 8)!, p.count(8, 5, 3)!);
    if (!p.lod) {
      p.tube('lamps', 'brass', at(s * .585, 3.022, 1.85), at(s * .585, 3.022, 1.955), .028, 12, true);
      stud(p, 'lamps', at(s * .585, 3.048, 1.907), F, .013, dark);
      stud(p, 'lamps', at(s * .185, 3.047, 1.90), F, .010, dark);
    }
    // and a moustache, waxed at the ends
    const line: V[] = [[.0, 3.10, 1.05], [.22, 3.14, 1.015], [.48, 3.13, 1.00], [.76, 3.07, 1.06], [.98, 2.98, 1.20], [1.06, 2.95, 1.36], [.99, 2.97, 1.47], [.90, 2.99, 1.43]].map(([x, y, z]) => at(s * x!, y!, z!)), thick = curve([0, .030], [.10, .080], [.30, .116], [.55, .080], [.80, .036], [1, .010]), way = flow(line, 60);
    taper(p, 'bumper_F', 'white', line, thick, p.count(60, 28, 12)!, p.count(18, 10, 6)!, .75); if (!p.lod) for (const q of [-.7, -.2, .3, .8]) pipe(p, 'bumper_F', 'grey', way.filter((_, i) => i % 5 === 0 && i < 58).map((v, i) => { const r = thick(i * 5 / 60); return plus(v, [0, r * .98 * sin(q), -r * .75 * cos(q)]); }), .006, 44, 5);
    pipe(p, 'bumper_F', 'caliper', steps(12, 0, 2 * PI).map(t => at(s * .30 + .05 * cos(t), 3.03 + .05 * sin(t), .90)), .014, p.count(16, 10, 6)!, p.count(7, 5, 3)!); p.tube('bumper_F', dark, at(s * .42, 2.80, 1.06), at(s * .42, 3.08, 1.02), .04, p.count(9, 6, 4));
  }
  pipe(p, 'lamps', 'brass', [at(-.185, 3.03, 1.90), at(-.09, 3.05, 1.955), at(0, 3.055, 1.97), at(.09, 3.05, 1.955), at(.185, 3.03, 1.90)], .016, p.count(20, 12, 6)!, p.count(8, 5, 3)!);
  p.box('bumper_F', dark, at(0, 2.96, 1.06), [1.6, .10, .12], p.lod ? 0 : .02); plate(p, 'bumper_F', at(0, 3.03, .86), .44, -1); for (const x of [-.16, .16]) p.tube('bumper_F', dark, at(x, 3.0, 1.02), at(x, 3.0, .88), .012, 5);
}

/** wings as on an old bus, and a step between them and the back of the cab */
function wings(p: Press) {
  const o = [AXLE, .62] as const, R = .80, a0 = 4 * PI / 180, a1 = 186 * PI / 180;
  for (const s of sides) {
    const half = (t: number) => { const e = min(1, max(0, min(t, 1 - t) / .06)); return .27 * (.85 + .15 * sqrt(max(0, e * (2 - e)))); }, on = (lift: number) => (u: number, t: number): V => { const a = a0 + (a1 - a0) * t, r = R + .13 * (1 - abs(u) ** 2.6) - .13 + .13 * .55 + lift; return at(s * .93 + u * half(t), o[0] + r * cos(a), o[1] + r * sin(a)); }, away = (k: number) => (_: number, t: number): V => { const a = a0 + (a1 - a0) * t; return mul(at(0, cos(a), sin(a)), k); };
    const us = p.lod === 2 ? [-1, 0, 1] : p.lod ? [-1, -.6, .6, 1] : [-1, -.92, -.75, -.4, 0, .4, .75, .92, 1], ts = steps(p.count(44, 22, 10)!); drape(p, body, paint, us, ts, on(0), away(1), second); drape(p, body, 'underbody', us, ts, on(-.018), away(-1), hide, .6);
    if (p.lod < 2) for (const u of [-1, 1]) pipe(p, body, paint, steps(24).map(t => on(-.009)(u, t)), .016, p.count(40, 20, 8)!, p.count(7, 5, 3)!, second);
    p.box(body, dark, at(s * .72, AXLE, 1.15), [.30, .09, .4], p.lod ? 0 : .03); egg(p, 'lamps', 'lamp_indicator', at(s * 1.02, 2.62, 1.20), .035, .035, .055);
    if (!p.lod) {
      pipe(p, body, 'brass', steps(24, .021, .979).map(t => on(.008)(s * .928, t)), .007, 34, 6);
      for (const t of [.064, .32, .58, .84]) stud(p, body, plus(on(-.009)(s, t), X, s * .012), mul(X, s), .009);
    }
    p.box(body, paint, at(s * .96, .43, .60), [.44, .035, 1.60], p.lod ? 0 : .012, second); if (p.lod < 2) for (let i = 0; i < 5; i++) p.box(body, black, at(s * (.80 + .08 * i), .30, .622), [.03, .012, 1.04], 0); for (const y of [-.2, .9]) p.tube('underbody', dark, at(s * .96, y, .59), at(s * .46, y, .95), .02, p.count(8, 5, 3));
  }
}

/** A flat cap in tweed. Its peak nods by itself. */
function cap(p: Press) {
  const [A, B, C] = [1.17, .98, .40], cy = .34, sq = (v: number) => Math.sign(v) * abs(v) ** .74 /* squarer than an egg: there is a cab under it */, cz = 2.84, K = .266, tweed: UV = ([x, y, z]) => [.01 + (-z + .80) * K, .665 + abs(x) * K], n = p.count(52, 28, 14)!, rows = steps(p.count(14, 8, 4)!, .0001, PI / 2);
  // fuller at the back and sides, and pulled down a little to the front
  const dome = (a: number, v: number): V => { const f = sq(sin(a)), r = sin(v) ** (f > 0 ? .92 : .84); return at(A * r * sq(cos(a)), cy + B * r * f, cz + C * cos(v) * (1 - .10 * f * sin(v)) + .012 * sin(8 * a) * sin(v) ** 6); };
  // The first ring is .0001 radians off the crown. Keep both normal samples on this side of it.
  drape(p, body, 'tweed', steps(n, 0, 2 * PI), rows, dome, (a, v) => at(cos(a) * sin(v), sin(a) * sin(v), cos(v) + .05), tweed, 1, true, .00001);
  p.skin(body, 'tweed', steps(n, 0, 2 * PI), [0, 1], (a, t) => at(A * sq(cos(a)) * (1 - t), cy + B * sq(sin(a)) * (1 - t), cz - .015 * t), () => [0, -1, 0], tweed, .5);
  pipe(p, body, 'tweed', steps(n, 0, 2 * PI).map(a => at(A * sq(cos(a)) * .995, cy + B * .995 * sq(sin(a)), cz + .012)), .028, n, p.count(8, 5, 3)!, tweed); egg(p, body, 'tweed', at(0, .28, 3.245), .062, .026, .062, p.count(16, 10, 6), p.count(6, 4, 3), tweed);
  if (!p.lod) for (let i = 0; i < 8; i++) { const a = i * PI / 4 + PI / 8; pipe(p, body, 'leather', steps(7, .12, PI / 2 - .06).map(v => plus(dome(a, v), [0, .002, 0])), .005, 14, 4); } // eight pieces of cloth
  const name = 'wobble_peak', hinge = at(0, .98, 2.92), inner = (x: number) => .34 + .98 * (1 - min(1, abs(x) / 1.17) ** 2.7) ** (1 / 2.7) - .14, outer = (x: number) => 1.16 + .54 * sqrt(max(0, 1 - (x / .90) ** 2)), xs = steps(p.count(24, 12, 6)!, -.895, .895); p.node(name, hinge);
  const lip = (h: number) => (x: number, t: number): V => { const y = inner(x) + (outer(x) - inner(x)) * t; return at(x, y, 2.93 - .20 * (y - 1.1) - .13 * x * x + h); };
  for (const [h, f] of [[.016, 1], [-.016, -1]] as const) drape(p, name, 'tweed', xs, [0, .5, 1], lip(h), [0, f, 0], tweed, f < 0 ? .6 : 1); pipe(p, name, 'leather', xs.map(x => lip(0)(x, 1)), .018, p.count(30, 14, 6)!, p.count(7, 5, 3)!);
}

/** boards, hoops and canvas; somebody has mended it */
const BACK = -3.20, FORE = -.40, FLOOR = 1.26;
function bed(p: Press) {
  p.box(body, 'wood', at(0, -1.80, 1.22), [2.20, .08, 2.84], 0);
  const board = (a: V, b: V) => plank(p, a, b, .036, .16, .008);
  for (const z of [1.34, 1.52]) { for (const s of sides) board(at(s * 1.11, -3.22, z), at(s * 1.11, -.38, z)); board(at(-1.11, -.38, z), at(1.11, -.38, z)); } board(at(-1.11, -3.22, 1.34), at(1.11, -3.22, 1.34));
  for (const s of sides) for (const y of [-3.05, -2.2, -1.4, -.55]) p.box(body, dark, at(s * 1.134, y, 1.42), [.020, .38, .06], p.lod ? 0 : .006);
  const r = .30, hoop = (y: number) => .030 * abs(cos(PI * (y + .40) / .70)) ** 3, inset = (y: number) => { const e = max(0, r - min(y - BACK, FORE - y)); return r - sqrt(max(0, r * r - e * e)); }, long = 1.18 + .47 + .80;
  const cloth = (lift: number, s: number) => (y: number, w: number): V => { // w: from the hem up the side, round the edge and over to the middle
    const q = max(BACK, min(FORE, y)), i = inset(q) - lift, h = hoop(q), k = max(.02, r - i), a = 1.10 - .03 + h - i, top = 3.08 - .03 + h - i, side = top - k - 1.58, arc = k * PI / 2, flat = a - k, all = side + arc + flat, d = w * all, sag = (1 - (abs(cos(PI * (y + .40) / .70)))) * .012;
    if (d < side) return at(s * (a - sag * sin(PI * d / side)), q, 1.58 + d); const t = (d - side) / k; return d < side + arc ? at(s * (a - k + k * cos(t)), q, top - k + k * sin(t)) : at(s * (a - k - (d - side - arc)), q, top - sag); };
  const ends = p.lod === 2 ? [0, .1, .3] : p.lod ? [0, .03, .11, .3] : [0, .012, .04, .09, .17, .3], ys = [...ends.map(e => BACK + e), ...steps(p.count(48, 16, 4)!, BACK + r, FORE - r).slice(1, -1), ...ends.toReversed().map(e => FORE - e)], ws = p.lod === 2 ? [0, .46, .56, .66, 1] : p.lod ? [0, .25, .46, .51, .56, .61, .66, 1] : [0, .12, .25, .36, .46, .49, .52, .55, .58, .61, .64, .67, .8, 1], K = .266;
  for (const s of sides) { const print: UV = (_, y, w) => [.01 + (s > 0 ? y - BACK : FORE - y) * K, .655 - w * long * K]; drape(p, body, 'canvas', ys, ws, cloth(0, s), (_, w) => w < .5 ? [s, .1, 0] : [.05 * s, 1, 0], print); drape(p, body, 'canvas', ys, ws, cloth(-.012, s), (_, w) => w < .5 ? [-s, -.1, 0] : [-.05 * s, -1, 0], () => [.72, .10], .45); }
  p.skin(body, 'canvas', [-.80, .80], [1.55, 2.78], (x, z) => at(x, FORE, z), F, () => [.72, .10]); p.skin(body, 'canvas', [-.80, .80], [1.55, 2.78], (x, z) => at(x, FORE - .01, z), Z, () => [.72, .10], .4);
  const eyelet = (s: number, y: number) => cloth(.002, s)(y, .054);
  if (p.lod < 2) for (const s of sides) for (const y of steps(p.count(8, 4, 2)!, -3.0, -.6)) {
    const eye = p.lod ? at(s * 1.088, y, 1.72) : eyelet(s, y);
    pipe(p, body, 'leather', [eye, at(s * 1.125, y, 1.62), at(s * 1.142, y, 1.46)], .008, p.count(8, 4, 2)!, p.count(6, 4, 3)!);
  }
  if (!p.lod) {
    badge(p, body, at(0, -3.248, 1.34), .678, 'brass');
    for (const s of sides) {
      for (const y of [-3.05, -2.2, -1.4, -.55]) for (const z of [1.34, 1.52])
        stud(p, body, at(s * 1.145, y, z), mul(X, s), .014);
      for (const y of steps(8, -3.0, -.6)) {
        const eye = eyelet(s, y);
        p.lathe(body, 'brass', eye, mul(X, s), [[-.006, .021], [.006, .021], [.006, .009]], 9);
        stud(p, body, at(s * 1.141, y, 1.46), mul(X, s), .011, 'brass');
      }
      for (const x of [.53, .97]) {
        p.box(body, dark, at(s * x, -3.252, 1.34), [.055, .17, .026]);
        stud(p, body, at(s * x, -3.266, 1.38), Z, .014);
        p.tube(body, 'alu', at(s * x - .05, -3.268, 1.285), at(s * x + .05, -3.268, 1.285), .021, 10, true);
      }
      // A rolled leather binding along the mouth of the tilt.
      pipe(p, body, 'leather', steps(24).map(w => cloth(.004, s)(BACK, w)), .014, 26, 6);
    }
  }
  // A flask of tea on either side, for the air.
  for (const s of sides) {
    const o = at(s * 1.19, -.33, 0), n = p.count(30, 16, 8)!; p.lathe('underbody', paint, o, Y, [[1.78, .001], [1.78, .085], [1.80, .095], [2.56, .095], [2.62, .080], [2.64, .060]], n, third); p.lathe('underbody', bright, o, Y, [[2.64, .060], [2.65, .078], [2.66, .078], [2.665, .088], [2.82, .094], [2.835, .088], [2.836, .001]], n);
    if (!p.lod) {
      for (const z of [1.82, 2.53]) p.lathe('underbody', 'brass', o, Y, [[z - .006, .094], [z, .098], [z + .006, .094]], 18);
      for (const z of [2.689, 2.707, 2.725]) p.lathe('underbody', dark, o, Y, [[z - .003, .091], [z, .093], [z + .003, .090]], 20);
      for (const z of [1.92, 2.44]) p.box('underbody', dark, at(s * 1.092, -.329, z), [.132, .047, .068]);
    }
    if (p.lod < 2) { for (const z of [1.92, 2.44]) p.lathe('underbody', bright, o, Y, [[z - .010, .0955], [z, .099], [z + .010, .0955]], n); pipe(p, 'underbody', bright, steps(10, 0, 2 * PI).map(t => at(s * (1.30 + .045 * cos(t)), -.33, 2.74 + .050 * sin(t))), .008, 14, 6); } pipe(p, 'underbody', black, [at(s * 1.19, -.33, 1.79), at(s * 1.18, -.30, 1.60), at(s * 1.0, -.10, 1.50)], .05, p.count(12, 7, 4)!, p.count(12, 8, 5)!);
  }
  const stick = 'strapped_stick', way = [at(1.20, -2.86, 1.80), at(1.20, -1.60, 1.80), at(1.20, -.98, 1.80), at(1.20, -.80, 1.77), at(1.20, -.72, 1.66), at(1.20, -.78, 1.55), at(1.20, -.88, 1.53)]; p.node(stick, at(1.20, -1.9, 1.80)); pipe(p, stick, 'cane', way, .021, p.count(40, 20, 8)!, p.count(9, 6, 4)!); p.tube(stick, black, way[0]!, at(1.20, -2.90, 1.80), .030, p.count(10, 6, 4), true); p.tube(stick, 'brass', at(1.20, -1.06, 1.80), at(1.20, -1.01, 1.80), .025, p.count(10, 6, 4), true); if (p.lod < 2) for (const y of [-2.5, -1.3]) p.box(body, 'leather', at(1.165, y, 1.80), [.13, .062, .03], .004);
}

/** what one sees through the hole at the back: his chair, which rocks, his clock, which ticks, and his trunks */
function room(p: Press) {
  const chair = 'wobble_chair', o = at(.36, -2.72, FLOOR), c = (x: number, y: number, z: number): V => plus(o, at(x, -y, z)), n = p.count(9, 6, 4)!; p.node(chair, o); // y: towards the back of the truck, where he looks out
  for (const s of sides) {
    pipe(p, chair, 'cane', steps(6, -1, 1).map(t => c(s * .24, t * .42, .02 + .07 * t * t)), .018, p.count(14, 8, 4)!, n); for (const y of [-.18, .20]) p.tube(chair, 'cane', c(s * .24, y, .04), c(s * .24, y * 1.02, .42), .017, n); p.tube(chair, 'cane', c(s * .24, .19, .42), c(s * .25, .19, .64), .015, n);
    pipe(p, chair, 'cane', [c(s * .24, -.18, .40), c(s * .24, -.24, .75), c(s * .23, -.34, 1.12)], .017, p.count(8, 5, 3)!, n); p.box(chair, 'cane', c(s * .25, -.01, .655), [.06, .025, .46], p.lod ? 0 : .01);
  }
  p.box(chair, 'cane', c(0, .01, .42), [.52, .035, .46], p.lod ? 0 : .012); for (const [z, y] of [[1.06, -.325], [.66, -.23]] as const) p.box(chair, 'cane', c(0, y, z), [.46, .07, .022], p.lod ? 0 : .008); if (p.lod < 2) for (const x of steps(4, -.16, .16)) p.tube(chair, 'cane', c(x, -.23, .66), c(x, -.32, 1.04), .010, 5);
  p.box(chair, 'leather', c(0, .02, .475), [.42, .09, .38], p.lod ? 0 : .04); // a cushion, and a blanket in his colours over the back
  if (!p.lod) for (const x of steps(13, -.183, .183))
    p.tube(chair, 'blanket', c(x, -.235, .751), c(x, -.206, .68 + .016 * cos(x * 80)), .006, 4);
  const plaid: UV = (_, x, t) => [.88 + x * .506, .995 - .322 * t];
  drape(p, chair, p.lod ? 'blanket' : 'tweed', steps(p.count(6, 4, 2)!, -.19, .19), steps(p.count(10, 6, 4)!), (x, t) => { const d = t * .92, over = .36; return d < over ? c(x, -.30 + .30 * (over - d) * .28 + .035, 1.10 - (over - d)) : c(x, -.38 - .02 * sin(9 * x + 3 * t), 1.13 - (d - over)); }, (_, t) => [0, .2, t < .39 ? 1 : -1], p.lod ? undefined : plaid);
  drape(p, chair, p.lod ? 'blanket' : 'tweed', steps(p.count(6, 4, 2)!, -.19, .19), steps(p.count(10, 6, 4)!), (x, t) => { const d = t * .92, over = .36; return d < over ? c(x, -.30 + .30 * (over - d) * .28 + .028, 1.10 - (over - d)) : c(x, -.374 - .02 * sin(9 * x + 3 * t), 1.12 - (d - over)); }, (_, t) => [0, -.2, t < .39 ? -1 : 1], p.lod ? undefined : plaid, .7);
  const clock = 'strapped_clock', q = at(-.52, -2.70, FLOOR), k = (x: number, y: number, z: number): V => plus(q, at(x, -y, z)), m = p.count(28, 16, 8)!, rr = p.lod ? 0 : .012; p.node(clock, q);
  p.box(clock, 'cane', k(0, 0, .16), [.46, .32, .30], rr); p.box(clock, 'cane', k(0, 0, 1.27), [.46, .40, .30], rr); p.box(clock, 'cane', k(0, 0, 1.49), [.52, .05, .34], rr); p.box(clock, 'cane', k(0, -.09, .70), [.34, .78, .06], 0); for (const s of sides) p.box(clock, 'cane', k(s * .16, 0, .70), [.035, .78, .24], 0); egg(p, clock, 'brass', k(0, 0, 1.54), .03, .04, .03, 8, 5);
  p.lathe(clock, 'brass', k(0, .15, 1.27), Z, [[-.004, .165], [.012, .165], [.014, .150], [.004, .146]], m); p.lathe(clock, 'white', k(0, .15, 1.27), Z, [[.004, .148], [.005, .001]], m); if (p.lod < 2) { for (let i = 0; i < 12; i++) { const a = i * PI / 6; p.tube(clock, black, k(.115 * sin(a), .157, 1.27 + .115 * cos(a)), k(.132 * sin(a), .157, 1.27 + .132 * cos(a)), .004, 4); } p.tube(clock, black, k(0, .160, 1.27), k(.085, .160, 1.27 + .035), .006, 4); p.tube(clock, black, k(0, .161, 1.27), k(-.02, .161, 1.27 + .12), .0045, 4); }
  if (!p.lod) {
    // Painted minutes and figures behind the existing hands. Keep the pendulum free of the case.
    const centre = k(0, .156, 1.27);
    p.lathe(clock, 'canvas', centre, Z, [[0, .144], [0, .0001]], 28, ([x, y]) => [
      (898 + (x - centre[0]) * 740) / 1024, (120 - (y - centre[1]) * 740) / 1024]);
    stud(p, clock, k(0, .164, 1.27), Z, .013, 'brass');
    for (const s of sides) {
      p.tube(clock, 'brass', k(s * .16, .12, .322), k(s * .16, .12, 1.064), .009, 7);
      for (const z of [.36, 1.035]) p.box(clock, 'brass', k(s * .16, .108, z), [.049, .044, .041], .005);
    }
    p.box(clock, 'brass', k(0, .16, .187), [.115, .061, .016], .006);
    stud(p, clock, k(0, .169, .187), Z, .014, dark);
  }
  const tick = 'wobble_pendulum', h = k(0, .03, 1.02); p.node(tick, h); p.tube(tick, 'brass', h, plus(h, Y, -.50), .007, p.count(6, 4, 3)); p.lathe(tick, 'brass', plus(h, [0, -.52, 0]), Z, [[-.012, .001], [-.012, .05], [0, .068], [.012, .05], [.014, .001]], p.count(20, 12, 6)!);
  const trunks = 'strapped_trunks', t = at(-.05, -1.98, FLOOR); p.node(trunks, t); for (const [i, [x, z, w, high, long]] of ([[-.45, .19, .80, .36, .50], [-.42, .53, .66, .30, .44], [.52, .22, .70, .42, .52], [.50, .59, .52, .28, .40]] as const).entries()) { const b = plus(t, at(x, 0, z)); p.box(trunks, i % 2 ? 'cane' : 'leather', b, [w, high, long], p.lod ? 0 : .025); if (!p.lod) {
      p.box(trunks, dark, plus(b, [0, .018, long / 2 + .002]), [w - .024, .012, .005]);
      p.box(trunks, 'leather', plus(b, [0, -.024, long / 2 + .022]), [.175, .034, .024], .008);
      for (const s of sides) {
        p.box(trunks, 'brass', plus(b, [s * .086, -.024, long / 2 + .018]), [.023, .05, .033]);
        p.box(trunks, dark, plus(b, [s * w * .30, 0, 0]), [.043, high + .007, long + .007]);
      }
    }
    if (p.lod < 2) for (const s of sides) p.box(trunks, 'brass', plus(b, [s * w * .30, 0, long / 2 + .002]), [.05, .06, .012], 0); }
}

function draw(p: Press) {
  running(p, spec, { frame: FRAME, ends: [-3.05, 2.85], front: AXLE, rears: [-AXLE], rim: .33, spring: 'spring' }); motor(p, 1.45, .98, 1.15, { side: 1 });
  for (const s of sides) tank(p, -1.02, -.42, s * .82, .88, .19, paint, second); tailpipe(p, 'underbody', bright, [at(.42, .90, .92), at(.55, -.3, .74), at(.76, -.9, .66), at(1.02, -1.16, .60)], .045, p.count(24, 12, 6)!);
  cab(p, { f: cabin, uv: s => s === 'B' ? () => [.45, .30] : printed(id, s === 'U' ? 'T' : s), door: pane(.44, .78, .10, [.42, 2.02]), window: pane(.36, .27, .09, [.42, 2.45]), from: [.42, 2.45], front: [{ pane: pane(.40, .26, .08, [.455, 2.46]), from: [.455, 2.46] }], halves: true, hinge: at(1.04, .86, 2.0), handle: [.10, 2.12] });
  sheet(p, 'underbody', 'underbody', cabin, 'U', { from: [0, .44], to: facing(cabin, 'U'), tol: .03 });
  face(p); wings(p); cap(p); bed(p); room(p);
  for (const s of sides) { mirror(p, s, { y: 1.00, z: 2.46, x: 1.36, foot: 1.03, high: .17, wide: .19 }); wiper(p, cabin, s, s * .455 + .22, 2.17, .36, .10); if (p.lod < 2) pipe(p, body, bright, [at(s * 1.03, -.10, 1.72), at(s * 1.10, -.10, 1.75), at(s * 1.10, -.10, 2.30), at(s * 1.03, -.10, 2.33)], .013, p.count(12, 7, 3)!, p.count(7, 5, 3)!); }
  stern(p, { y: -3.26, z: 1.12, x: .98, flap: [-2.76, .94, 1.12, .58, .42], bar: .93, plate: [0, 1.12] });
}
function inside(p: Press) {
  p.box('interior', 'interior', at(0, 1.33, 1.45), [1.40, .05, .70], 0, hide, undefined, .5); p.box('interior', 'interior', at(0, .30, 1.40), [1.92, .05, 1.10], 0, hide, undefined, .5); for (const s of sides) p.box('interior', 'interior', at(s * .47, .32, 1.58), [.46, .20, .46], p.lod ? 0 : .04, hide, undefined, .5);
  // his pipe, on the shelf; it has been out since 1971
  const o = at(-.10, .985, 2.247); p.lathe('interior', 'cane', o, Y, [[0, .001], [0, .020], [.05, .026], [.052, .020], [.02, .012], [.018, .001]], p.count(16, 10, 5)!); pipe(p, 'interior', black, [plus(o, [-.02, .012, 0]), plus(o, [-.08, .02, .01]), plus(o, [-.15, .055, .02])], .008, p.count(10, 6, 3)!, p.count(7, 5, 3)!);
}
await make({
  id, draw, inside, mate: [-.46, spec.eye[1], spec.eye[2]], dash: 1.80, revs: 3000, mud: 2.8, lamps: { head: sides.map(s => at(s * .385, 3.05, 1.86)), drive: [], brake: sides.map(s => at(s * .80, -3.29, 1.12)) },
  table: { canvas: { textures: { color: 'cloth_col.webp' }, roughness: .92 }, tweed: { textures: { color: 'cloth_col.webp' }, roughness: .95 }, white: plain([.82, .80, .74], .5), grey: plain([.50, .48, .44], .6), leather: plain([.17, .075, .032], .6), cane: plain([.27, .105, .036], .38, 0, .4), blanket: plain([.42, .055, .05], .95) },
  block(p) {
    const own = printed(id, 'R'); p.box(body, paint, at(0, .44, 2.0), [2.06, 1.80, 1.34], 0, () => own(at(0, .3, 1.5), 0, 0)); p.box(body, paint, at(0, 2.0, 1.52), [1.16, .84, 1.86], 0, () => own(at(0, 1.5, 1.4), 0, 0)); p.box(body, 'wood', at(0, -1.80, 1.40), [2.24, .38, 2.84]); p.box(body, 'canvas', at(0, -1.80, 2.30), [2.16, 1.46, 2.80], 0, () => [.72, .10]);
    p.lathe(body, 'tweed', at(0, .30, 2.84), Y, [[0, .001], [0, 1.12], [.22, .92], [.40, .001]], 12, () => [.3, .8]); p.box(body, 'tweed', at(0, 1.40, 2.86), [1.5, .03, .5], 0, () => [.3, .8]); p.box(body, dark, at(0, -.1, .95), [1.2, .36, 5.6]);
    for (const s of sides) { for (const y of [AXLE, -AXLE]) p.tube(body, 'tyre', at(s * .76, y, spec.radius), at(s * 1.12, y, spec.radius), spec.radius, 14, true); p.box(body, paint, at(s * .93, AXLE, 1.36), [.5, .06, 1.1], 0, second); }
  },
});
