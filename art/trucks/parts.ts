/** What the four ordinary trucks have in common, on top of kit.ts and shape.ts: frame and running gear, an engine under the floor, tanks, lamps, mirrors, a cab with doors and panes, and the way a truck gets into its files. Places as in the clay: to the right, forwards, up. */
import { mkdirSync, readFileSync } from 'node:fs';
import { CAR_SPEC, type CarId, type CarSpec } from '../../src/contracts.ts';
import { Press, type UV, type V, X, Y, Z, mul, plus, steps } from '../range/press.ts';
import { lamp as farLamp, plate } from '../range/open.ts';
import { F, at, axle, black, body, bright, dark, flow, mud, paint, pipe, seats, sides, slab, stud, tipped, unit, wheel } from './kit.ts';
import { type Flat, type Side, type Solid, both, facing, grown, less, onto, outline, outward, reveal, round, seal, sheet, spot } from './shape.ts';
import SHEETS from './sheets.json';

const { sin, cos, PI, max, min, hypot } = Math;
export type TruckId = keyof typeof SHEETS;
export const tag = (s: number) => s < 0 ? 'L' : 'R';
/** where a painted part lies on the truck's sheet; prints.py reads the same table. `w`: the way along a bent sheet, which the part itself has to tell */
export function printed(id: TruckId, name: string, w: (p: V) => number = () => 0): UV {
  const { K, [name]: r } = SHEETS[id] as unknown as { K: number } & Record<string, [number, number, string, number, number, string, number, number]>; if (!r) throw Error('no place on the sheet: ' + name);
  const of = (p: V, axis: string) => axis === 'x' ? p[0] : axis === 'y' ? -p[2] : axis === 'z' ? p[1] : w(p);
  return p => [r[0] + r[3] * (of(p, r[2]) - r[4]) * K, r[1] + r[6] * (of(p, r[5]) - r[7]) * K];
}
/** the lining of the cab: the black leather at the top of the works car's picture, which ends at .31 */
export const hide: UV = ([x, y, z]) => [.45 + x * .3 + z * .11, .02 + y * .085];

/** The polished bowl sits just behind the rim. Only the inner part is luminous, leaving the reflector visible even at night. */
function lamp(p: Press, name: string, o: V, r: number, filament: string) {
  if (p.lod) return farLamp(p, name, o, r, filament);
  const n = r > .13 ? 32 : r > .08 ? 24 : 16;
  p.lathe(name, black, o, F, [[-r * 1.35, .003], [-r, r * .8], [-r * .55, r], [.004, r * .985], [.005, r * .77]], n);
  p.lathe(name, bright, o, F, [[-.01, r], [.008, r * 1.01], [.014, r * .94], [.012, r * .885]], n);
  p.lathe(name, black, o, F, [[.012, r * .90], [.011, r * .82], [.004, r * .79]], n);
  p.lathe(name, 'lamp_reflector', o, F, [[.011, r * .84], [.010, r * .79], [.004, r * .68], [.001, r * .48], [0, r * .31]], n);
  // The packed distant shapes omit the bowl and glass. Let the bulb back the whole aperture there.
  p.lathe(name, filament, o, F, [[-.003, r * .84], [-.002, r * .34], [.004, r * .255], [.005, .0001]], n);
  p.lathe(name, 'lamp_reflector', o, F, [[.004, r * .09], [.009, r * .098], [.011, r * .085], [.012, .0001]], 12);
  p.lathe(name, 'lamp_glass', o, F, [[.011, r * .86], [.017, r * .72], [.021, r * .43], [.024, .0001]], n);
  if (r > .13) for (const a of [0, 2 * PI / 3, -2 * PI / 3])
    stud(p, name, plus(o, [r * .953 * sin(a), r * .953 * cos(a), -.014]), F, .005, dark);
}

/** The unused corners of the dial sheet hold the truck's name and the reflective ends of the underrun bar. */
export function sign(p: Press, name: string, o: V, out: V, w: number, h: number, chevrons = 0) {
  const right: V = [out[2], 0, -out[0]];
  p.skin(name, 'plate', 1, 1, (u, v) => plus(plus(o, right, w * (u - .5)), Y, h * (.5 - v)), out, (_, u, v) => {
    if (!chevrons) return [(497 + 507 * u) / 1024, (592 + 84 * v) / 1024];
    if (h > w) [u, v] = [v, 1 - u];
    return [(527 + 218 * (chevrons < 0 ? 1 - u : u)) / 1024, (401 + 52 * v) / 1024];
  });
}

/** Rubber plinth and the lens of a clearance lamp. */
export function marker(p: Press, name: string, o: V, out: V, red = false) {
  const axes = [[out[2], 0, -out[0]] as V, Y, out];
  p.box(name, black, o, [.138, .065, .020], .009, undefined, axes);
  p.box(name, red ? 'lamp_tail' : 'lamp_indicator', plus(o, out, .014), [.108, .046, .024], .010, undefined, axes);
}

/** Enamelled nameplate. Its mounting surface faces the road behind. */
export function badge(p: Press, name: string, o: V, width: number, trim = bright) {
  const h = width * .186;
  p.box(name, trim, o, [width, h, .020], .008);
  sign(p, name, plus(o, Z, .011), Z, width - .018, h - .018);
  for (const s of sides) stud(p, name, plus(o, [s * (width / 2 - .022), 0, .012]), Z, .008, trim);
}

/** Flat sawn boards. Each one takes a different strip of the same grain, along its length. */
export function board(p: Press, a: V, b: V, width: number, high: number, radius: number) {
  if (p.lod) return beam(p, body, 'wood', a, b, width, high);
  const k = a[0] === b[0] ? 2 : 0, end = dice(...a), start = dice(...b);
  beam(p, body, 'plate', a, b, width, high, Y, radius, v => [
    (498 + 32 * start + 468 * ((v[k] - a[k]) / (b[k] - a[k]))) / 1024,
    (518 + 43 * (end - .5) - 45 * (v[1] - a[1]) / high) / 1024]);
}

/** a bar with a square section from one place to another */
export function beam(p: Press, name: string, m: string, a: V, b: V, wide: number, high: number, up: V = Y, r = 0, uv?: UV) {
  const d = plus(b, a, -1), long = hypot(...d), along = unit(d), across = unit([up[1] * along[2] - up[2] * along[1], up[2] * along[0] - up[0] * along[2], up[0] * along[1] - up[1] * along[0]]);
  p.box(name, m, plus(a, d, .5), [wide, high, long], r, uv, [across, unit([along[1] * across[2] - along[2] * across[1], along[2] * across[0] - along[0] * across[2], along[0] * across[1] - along[1] * across[0]]), along]);
}
/** a smooth egg: half axes along right, up, back */
export function egg(p: Press, name: string, m: string, o: V, a: number, b: number, c: number, n = p.count(18, 10, 6)!, k = p.count(10, 6, 4)!, uv?: UV, to = PI /* how far down it goes: PI / 2 is half an egg */) {
  const on = (u: number, v: number): V => [cos(u) * sin(v), cos(v), sin(u) * sin(v)]; p.skin(name, m, steps(n, 0, 2 * PI), steps(k, .0001, to - .0001), (u, v) => { const q = on(u, v); return plus(o, [q[0] * a, q[1] * b, q[2] * c]); }, (u, v) => { const q = on(u, v); return unit([q[0] / a, q[1] / b, q[2] / c]); }, uv, 1, true);
}

/** The frame, live axles, wheels and brakes. `rears`: where the axles behind stand; the first of two is the middle one and moves with the last */
export function running(p: Press, spec: CarSpec, o: { frame: number; ends: [number, number]; front: number; rears: number[]; rim: number; across?: number; spring?: string; /** portal axles: so much higher than the hubs */ lift?: number }) {
  const { frame, ends: [back, front], rim } = o, high = spec.radius, half = spec.track / 2;
  for (const s of sides) { beam(p, 'underbody', dark, at(s * .44, back, frame - .10), at(s * .44, front, frame - .10), .07, .20); if (p.lod < 2) for (const z of [0, -.2]) beam(p, 'underbody', dark, at(s * .475, back, frame + z), at(s * .475, front, frame + z), .06, .014); }
  for (const y of steps(p.count(5, 4, 2)!, back + .1, front - .1)) p.box('underbody', dark, at(0, y, frame - .10), [.88, .12, .09]);
  const names = o.rears.length > 1 ? ['F', 'M', 'R'] as const : ['F', 'R'] as const;
  for (const n of ['F', 'R', 'M'] as const) if ((names as readonly string[]).includes(n)) for (const s of sides) p.node(`wheel_${n}${tag(s)}`, at(s * half, [o.front, ...o.rears][(names as readonly string[]).indexOf(n)]!, high)); // the game wants the wheels one after the other, FL FR RL RR, then the middle ones
  for (const [i, n] of names.entries()) {
    const y = [o.front, ...o.rears][i]!; axle(p, n, y, high + (o.lift ?? 0), half - .16, frame - .02, o.across ?? .58, o.spring ?? 'spring', -1); if (o.lift) portal(p, n, y, high, half - .16, o.lift);
    if (p.lod < 2) p.tube('underbody', dark, at(0, y - Math.sign(y) * .22, high + .02 + (o.lift ?? 0)), at(0, y - Math.sign(y) * 1.15, frame - .18), .045, p.count(10, 7, 4));
    for (const s of sides) {
      const name = n + tag(s), c = at(s * half, y, high); wheel(p, 'wheel_' + name, c, s, high, spec.tyre, rim);
      p.node('caliper_' + name, c); p.lathe('caliper_' + name, dark, plus(c, X, -s * .10), mul(X, -s), [[0, .0001], [0, rim * .82], [.12, rim * .84], [.13, .0001]], p.count(20, 12, 7)!); p.box('caliper_' + name, dark, plus(c, [-s * .20, .02, 0]), [.10, .30, .16], p.lod ? 0 : .03);
    }
  }
}
/** Six or eight in a row or in two rows, low in the frame, with a turbo to one side; one sees the lower half of it between cab and load */
export function motor(p: Press, y: number, z: number, long: number, o: { side?: number; colour?: string } = {}) {
  const m = o.colour ?? 'engine', s = o.side ?? 1, n = 6;
  p.box('underbody', dark, at(0, y, z - .34), [.42, .18, long * .82], p.lod ? 0 : .05); p.box('underbody', m, at(0, y, z), [.50, .52, long], p.lod ? 0 : .05); p.box('underbody', m, at(0, y, z + .33), [.34, .16, long * .96], p.lod ? 0 : .04);
  if (p.lod < 2) for (const i of steps(n - 1, -.42, .42)) { p.box('underbody', 'alu', at(0, y + i * long, z + .435), [.26, .07, long * .11], p.lod ? 0 : .02); p.tube('underbody', 'rust', at(s * .24, y + i * long, z + .20), at(s * .37, y + i * long, z + .14), .032, p.count(8, 6, 4)); }
  p.tube('underbody', 'rust', at(s * .37, y - long * .46, z + .14), at(s * .37, y + long * .46, z + .14), .05, p.count(12, 8, 5), true);
  const t = at(s * .42, y - long * .1, z - .06), a = F, k = p.count(22, 14, 7)!; p.lathe('underbody', 'alu', t, a, [[.02, .05], [.03, .125], [.07, .14], [.11, .125], [.12, .07], [.19, .068], [.20, .058], [.14, .045], [.13, .001]], k); p.lathe('underbody', 'rust', t, a, [[-.15, .001], [-.15, .09], [-.12, .11], [-.05, .11], [-.02, .06], [.02, .05]], k);
  p.tube('underbody', dark, at(0, y - long / 2, z - .10), at(0, y - long / 2 - .45, z - .12), .15, p.count(14, 9, 6), true);
}
/** a round tank lying along the frame, in two straps */
export function tank(p: Press, a: number, b: number, x: number, z: number, r: number, m = 'alu', uv?: UV) {
  const n = p.count(30, 18, 9)!, o = at(x, a, z), l = b - a; p.lathe('underbody', m, o, F, [[0, .0001], [0, r * .86], [.012, r * .95], [.035, r], [l - .035, r], [l - .012, r * .95], [l, r * .86], [l, .0001]], n, uv);
  if (p.lod < 2) for (const t of [.22, .78]) p.lathe('underbody', black, plus(o, F, l * t - .022), F, [[0, r], [.002, r + .007], [.042, r + .007], [.044, r]], n);
  p.lathe('underbody', black, plus(plus(o, F, l * .5), [Math.sign(x) * r * .62, r * .75, 0]), [Math.sign(x) * .6, .8, 0], [[-.02, .05], [.03, .05], [.036, .045], [.036, .001]], p.count(14, 9, 5)!);
  if (!p.lod) {
    const s = Math.sign(x), cap = plus(plus(o, F, l * .5), [s * r * .62, r * .75, 0]), axis: V = [s * .6, .8, 0];
    p.lathe('underbody', bright, cap, axis, [[.012, .051], [.026, .052], [.029, .048]], 16);
    stud(p, 'underbody', plus(cap, axis, .037), axis, .019);
    for (const t of [.22, .78]) {
      const f = a + t * l;
      p.box('underbody', dark, at(x - s * r * .8, f, z + .04), [r, r * 1.8, .086]);
      p.box('underbody', 'alu', at(x + s * (r + .01), f, z), [.014, .087, .065]);
      for (const h of [-.025, .025]) stud(p, 'underbody', at(x + s * (r + .018), f, z + h), mul(X, s), .009, dark);
    }
    for (const y of [a + .043, b - .043]) p.lathe('underbody', 'alu', at(x, y, z), F, [[-.008, r - .003], [0, r + .005], [.008, r - .003]], 24);
  }
}
/** a pipe with an open end that one can look into */
export function tailpipe(p: Press, name: string, m: string, way: V[], r: number, long: number, around = p.count(18, 11, 6)!) {
  const { way: w, ways } = pipe(p, name, m, way, r, long, around), end = w.at(-1)!, d = ways.at(-1)!; p.lathe(name, black, end, d, [[-1.1 * r, .001], [-1.1 * r, r * .86], [0, r * .93]], around, undefined, .4); p.lathe(name, m, end, d, [[-.02, r * .98], [-.004, r * 1.07], [.004, r * 1.05], [.004, r * .92]], around); return { end, d };
}
/** Fixed to the flap, even when it swings clear of the tyre. */
export function flapTrim(p: Press, name: string, anchor: V, wide: number, high: number) {
  const end = plus(anchor, [0, -high + .04, .009]);
  p.box(name, bright, end, [wide - .04, .028, .004]);
  p.box(name, dark, plus(anchor, [0, -.027, .01]), [wide - .018, .046, .01]);
  for (const f of [-.36, 0, .36]) {
    stud(p, name, plus(anchor, [wide * f, -.027, .015]), Z, .010);
    stud(p, name, plus(end, [wide * f, 0, .002]), Z, .007, dark);
  }
  sign(p, name, plus(end, Y, .088), Z, wide * .82, .061);
}
/** mud flaps, lamps, a bar against cars that would like to come under it, a number plate */
export function stern(p: Press, o: { y: number; z: number; x: number; flap: [y: number, x: number, top: number, high: number, wide: number]; bar?: number; plate?: [x: number, z: number]; node?: string }) {
  const node = o.node ?? 'lamps', deep = .03;
  for (const s of sides) {
    let x = o.x; for (const [m, w] of [['lamp_tail', .12], ['lamp_brake', .12], ['lamp_indicator', .09], ['lamp_reverse', .07]] as const) { p.box(node, m, at(s * (x - w / 2), o.y - .015, o.z), [w - .008, .10, deep], p.lod ? 0 : .008); x -= w; } p.box(node, black, at(s * (o.x - .2), o.y + .012, o.z), [.43, .13, .035], p.lod ? 0 : .01);
    const [y, xf, top, high, wide] = o.flap, flap = 'flap_R' + tag(s), c = at(s * xf, y, top); p.node(flap, c); p.box(flap, 'flap', plus(c, Y, -high / 2), [wide, high, .014]);
    if (!p.lod) {
      flapTrim(p, flap, c, wide, high);
      for (const h of [-.055, .055]) p.box(node, 'alu', at(s * (o.x - .2), o.y - .019, o.z + h), [.428, .012, .029]);
      for (const d of [.021, .383]) stud(p, node, at(s * (o.x - d), o.y - .030, o.z), Z, .007);
    }
  }
  const z = o.bar ?? o.z - .22; p.box('bumper_R', 'alu', at(0, o.y + .04, z), [2 * o.x + .06, .12, .07], p.lod ? 0 : .018); for (const x of [-.62, .62]) p.box('bumper_R', dark, at(x, o.y + .13, z + .06), [.07, .22, .13]);
  const [px, pz] = o.plate ?? [.55, z]; plate(p, 'bumper_R', at(px, o.y - .002, pz), .46);
  if (!p.lod) for (const s of sides) {
    const end = at(s * (o.x - .177), o.y - .002, z);
    p.box('bumper_R', black, end, [.32, .09, .016]);
    sign(p, 'bumper_R', plus(end, Z, .009), Z, .30, .077, s);
    for (const h of [-.030, .030]) stud(p, 'bumper_R', at(s * .58, o.y + .004, z + h), Z, .013, dark);
    if (pz > z) p.box('bumper_R', dark, at(px + s * .207, o.y + .016, (pz + z) / 2), [.032, pz - z + .03, .026]);
    stud(p, 'bumper_R', at(px + s * .207, o.y - .012, pz), Z, .008, dark);
  }
}
/** a mirror as large as a tea tray, on its hoop */
export function mirror(p: Press, s: number, o: { y: number; z: number; x: number; foot: number; high: number; wide?: number }) {
  const name = 'mirror_' + tag(s), { y, z, x, foot, high, wide = .23 } = o, c = at(s * x, y, z); p.node(name, at(s * foot, y - .10, z));
  pipe(p, name, black, flow([at(s * foot, y - .12, z + high + .05), at(s * (x - .10), y - .02, z + high + .07), at(s * (x + .01), y + .025, z + high + .03), at(s * (x + .01), y + .03, z), at(s * (x + .01), y + .025, z - high - .03), at(s * (x - .10), y - .02, z - high - .08), at(s * foot, y - .10, z - high - .13)], p.count(30, 14, 7)!), .014, p.count(30, 14, 7)!, p.count(8, 5, 3)!);
  p.box(name, black, c, [wide, high * 2, .06], p.lod ? 0 : .026); p.box(name, 'mirror', plus(c, Z, .031), [wide - .035, high * 2 - .05, .004]);
  if (!p.lod) {
    p.box(name, black, plus(c, [0, -high * .37, .034]), [wide - .02, .012, .006]);
    for (const h of [-high, high]) {
      const q = plus(c, [.01 * s, h, -.029]);
      p.tube(name, dark, plus(q, Y, -.024), plus(q, Y, .024), .025, 10, true);
      stud(p, name, plus(q, F, .025), F);
    }
  }
}
/** a wiper that lies at the foot of a pane: on the skin of f, from x to the left */
export function wiper(p: Press, f: Solid, s: number, x: number, z: number, long: number, rise: number) {
  const name = 'wiper_' + tag(s), w = spot(f, 'F', x, z), n = outward(f, w), o = plus(at(...w), n, .012), tip = plus(at(...spot(f, 'F', x - long, z + rise)), n, .022), d = unit(plus(tip, o, -1)); p.node(name, o);
  p.tube(body, black, plus(o, n, -.03), plus(o, n, .012), .020, p.count(12, 8, 5), true); if (p.lod === 2) return p.tube(name, black, o, tip, .012, 3);
  p.tube(name, black, plus(o, n, .012), plus(tip, d, -long * .32), .009, p.count(7, 5, 3)); p.tube(name, black, plus(tip, d, -long * .85), plus(tip, d, long * .12), .008, p.count(7, 5, 3)); p.box(name, black, plus(tip, d, -long * .36), [.02, .03, .05], .006);
}

export interface Cab {
  f: Solid; /** what it is painted with, seen from each side */ uv: (side: Side) => UV;
  /** the outline of the door and of its window, and a place inside both */ door: Flat; window: Flat; from: [number, number];
  /** the panes in front, each with a place inside it; whoever has two halves gives the right one */ front: { pane: Flat; from: [number, number] }[]; /** the front is in two halves, right and left */ halves?: boolean;
  /** the lowest the skin reaches, for each side: what lies below it is left open */ sill?: Flat; /** nothing behind this place along the truck */ back?: boolean; top?: boolean; node?: string; hinge: V; handle?: [number, number]; name?: string; far?: number; deepFront?: number; /** the wheel arch: a clean round hole in the side */ arch?: [y: number, z: number, r: number]; /** what is left out of the back, for the same reason */ rear?: Flat;
}
/** A cab with real holes in it: skin, doors that open, rubbers, panes, and a lining inside */
export function cab(p: Press, c: Cab) {
  const { f, uv } = c, node = c.node ?? body, lining = .045, gap = .006, thick: Solid = (x, y, z) => f(x, y, z) + lining, all = (side: Side): Flat => facing(f, side, { far: c.far, deep: side === 'F' ? c.deepFront : undefined }), low = (g: Flat): Flat => c.sill ? both(g, c.sill) : g;
  const deep = c.deepFront;
  for (const s of sides) {
    const side: Side = s > 0 ? 'R' : 'L', door = 'door_F' + tag(s), face = low(all(side)), whole = c.arch ? less(face, round(c.arch[2], [c.arch[0], c.arch[1]])) : face, shut = both(c.door, whole); p.node(door, plus(c.hinge, X, c.hinge[0] * (s - 1)));
    sheet(p, node, paint, f, side, { from: c.from, hole: grown(shut, gap), to: whole, uv: uv(side) }); sheet(p, door, paint, f, side, { from: c.from, hole: c.window, to: grown(shut, -gap), uv: uv(side), under: -.002 });
    if (p.lod < 2) { seal(p, node, black, f, side, shut, c.from, .008, -.012, p.count(80, 40, 0)!); }
    sheet(p, door, 'interior', f, side, { from: c.from, hole: c.window, to: grown(shut, -.02), uv: hide, under: lining, inside: true, shade: .7, tol: p.count(.006, .015, .04) });
    sheet(p, node, 'interior', f, side, { from: c.from, hole: grown(shut, -.02), to: whole, uv: hide, under: lining, inside: true, shade: .7, tol: p.count(.008, .02, .05) });
    reveal(p, door, black, f, side, c.window, c.from, lining); seal(p, door, black, f, side, c.window, c.from, .013, .002, p.count(56, 28, 12)!);
    sheet(p, 'glass', 'glass', f, side, { from: c.from, to: grown(c.window, .004), under: .014, tol: p.count(.004, .012, .03) });
    if (c.handle && p.lod < 2) {
      const w = spot(f, side, ...c.handle), n = outward(f, w), o = plus(at(...w), n, .016);
      p.box(door, black, o, [.03, .042, .15], p.lod ? 0 : .012);
      if (!p.lod) {
        for (const d of [-.066, .066]) p.box(door, dark, plus(o, [0, 0, d]), [.05, .046, .025], .005);
        p.tube(door, bright, plus(o, [s * .023, .008, -.065]), plus(o, [s * .023, .008, .065]), .009, 7);
        const lock = plus(o, [s * .026, 0, .066]);
        p.lathe(door, bright, lock, n, [[-.002, .012], [.005, .012], [.005, .0001]], 10);
        p.box(door, black, plus(lock, n, .006), [.002, .014, .003]);
      }
    }
  }
  const face = low(all('F'));
  for (const s of c.halves ? sides : [1]) for (const { pane, from } of c.front) {
    const half: Flat = c.halves ? both(face, a => -a * s) : face, own: Flat = (a, b) => pane(c.halves ? a * s : a, b), mid: [number, number] = [c.halves ? from[0] * s : from[0], from[1]];
    sheet(p, node, paint, f, 'F', { from: mid, hole: own, to: half, uv: uv('F'), deep }); sheet(p, node, 'interior', f, 'F', { from: mid, hole: own, to: half, uv: hide, under: lining, inside: true, shade: .7, deep, tol: p.count(.006, .015, .04) });
    reveal(p, node, black, f, 'F', own, mid, lining, { deep }); seal(p, node, black, f, 'F', own, mid, .015, .002, p.count(72, 36, 16)!, { deep }); sheet(p, 'glass', 'glass', f, 'F', { from: mid, to: grown(own, .004), under: .014, deep, tol: p.count(.004, .012, .03) });
  }
  const mid = c.front[0]!.from;
  const back = c.rear ? both(low(all('B')), c.rear) : low(all('B'));
  if (c.back !== false) { sheet(p, node, paint, f, 'B', { from: [0, mid[1]], to: back, uv: uv('B') }); sheet(p, node, 'interior', f, 'B', { from: [0, mid[1]], to: back, uv: hide, under: lining, inside: true, shade: .6, tol: .015 }); }
  if (c.top !== false) { const y = c.from[0]; sheet(p, node, paint, f, 'T', { from: [0, y], to: all('T'), uv: uv('T') }); sheet(p, node, 'interior', f, 'T', { from: [0, y], to: all('T'), uv: hide, under: lining, inside: true, shade: .9, tol: .015 }); }
}
/** The arch over a wheel at y, seen from below: its ceiling, the wall towards the frame, a lip along its edge. Only between `from` and `to` along the truck, for a body in pieces */
export function well(p: Press, y: number, z: number, r: number, inner: number, outer: number, low: number, o: { name?: string; from?: number; to?: number; lip?: number; edge?: string; uv?: UV; /** the skin the edge lies on: round corners and all */ skin?: Solid } = {}) {
  const name = o.name ?? 'underbody', a = Math.asin(max(-1, min(1, (low - z) / r))), a0 = max(a, o.to === undefined ? a : Math.acos(max(-1, min(1, (o.to - y) / r)))), a1 = min(PI - a, o.from === undefined ? PI - a : Math.acos(max(-1, min(1, (o.from - y) / r)))); if (a1 - a0 < .02) return;
  const q = steps(max(2, Math.ceil(p.count(18, 11, 6)! * (a1 - a0) / PI)), a0, a1);
  const rim = q.map(t => o.skin ? min(outer, Math.abs(onto(o.skin, 'R', y + r * cos(t), z + r * sin(t)))) : outer);
  for (const s of sides) {
    p.skin(name, 'underbody', q.map((_, i) => i), [0, 1], (i, u) => at(s * (inner + (rim[i]! - inner) * u), y + r * cos(q[i]!), z + r * sin(q[i]!)), i => { const t = q[i]!; return [0, -sin(t), cos(t)]; }, undefined, .7);
    // Keep the last edge a tenth of a millimetre tall. At zero, rounding can flip the end triangle.
    p.skin(name, 'underbody', q, [0, 1], (t, u) => at(s * inner, y + r * cos(t), low + max(.0001, z + r * sin(t) - low) * u), [s, 0, 0], undefined, .6);
    const edge = q.map((t, i) => [rim[i]!, at(s * rim[i]!, y + r * cos(t), z + r * sin(t))] as const).filter(([x]) => x > outer - .09).map(([, v]) => v); // not round the corners
    if (o.lip !== 0 && p.lod < 2 && edge.length > 1) {
      const lip = o.lip ?? .016;
      const { way, ways } = pipe(p, o.name ?? body, o.edge ?? black, edge, lip, q.length + 2, p.count(6, 5, 3)!, o.uv);
      if (!p.lod && lip >= .016) for (let i = 2; i < way.length - 2; i += 4) {
        const d = ways[i]!, axis = mul(unit(plus(X, d, -d[0])), s);
        stud(p, o.name ?? body, plus(way[i]!, axis, lip - .002), axis, .009);
      }
    }
  }
}
export { both, facing, lamp, onto, outline, outward, plate, reveal, seal, sheet, spot };

/** cloth, wood and everything else that has one colour: base colour as light, roughness, how much metal */
export const plain = (base: [number, number, number], roughness: number, metallic = 0, clearcoat = 0) => ({ base, roughness, ...(metallic ? { metallic } : {}), ...(clearcoat ? { clearcoat } : {}) });
const COMMON = { alu: plain([.27, .28, .29], .44, 1), rust: plain([.20, .115, .075], .72, .4), brass: plain([.72, .43, .08], .35, .8), engine: plain([.075, .10, .085], .55), spring: plain([.62, .16, .035], .5), rim: plain([.52, .53, .54], .34, .9), wood: plain([.43, .235, .098], .62) };

export interface Plan { id: TruckId; /** draws the truck into the press */ draw: (p: Press) => void; /** how high the mud reaches */ mud?: number; /** seats: the co-driver's eye; how wide the dashboard; the last number of the rev counter */ mate: V; dash: number; revs: number; scale?: number; inside?: (p: Press) => void; table?: Record<string, unknown>; block: (p: Press) => void; lamps: { head: V[]; drive: V[]; brake: V[] } }
/** Draws it at three distances and as a block for shadows, writes its materials, its places and, with prints.py, its pictures */
export async function make(o: Plan) {
  const { id } = o, spec = CAR_SPEC[id as CarId], dir = `assets/car/${id}/`, used = new Set<string>(); mkdirSync(dir + 'tex', { recursive: true });
  for (const lod of [0, 1, 2]) {
    const suffix = lod ? '_lod' + lod : '', p = new Press(lod); p.node(body); o.draw(p); await seats(p, suffix, spec.eye, o.scale ?? 1, o.dash, o.mate, id === 'grandad' || id === 'greatgrandad'); o.inside?.(p); mud(p, o.mud ?? 3);
    for (const node of p.nodes.values()) for (const part of node.parts) used.add(part.material);
    p.write(dir + 'car' + suffix + '.glb'); const nodes = [...p.nodes.values()].filter(n => n.parts.length), count = (n: typeof nodes[number]) => n.parts.reduce((m, a) => m + a.index.length / 3, 0);
    console.log(id, lod, nodes.length, 'parts', nodes.reduce((n, q) => n + count(q), 0), 'triangles', process.argv.includes('--count') ? nodes.toSorted((a, b) => count(b) - count(a)).slice(0, 14).map(n => `${n.name} ${count(n)}`).join(', ') : '');
  }
  const block = new Press(2); o.block(block); block.write(dir + 'car_proxy.glb');
  const table = JSON.parse(readFileSync('assets/car/flatpack/tex/materials.json', 'utf8')) as Record<string, Record<string, unknown>>; delete (table.paint!.textures as Record<string, string>).normal;
  Object.assign(table, COMMON, { plate: { textures: { color: 'dash_col.webp' }, roughness: .48 } }, o.table); for (const key of Object.keys(table)) if (!used.has(key) && key !== 'needles') delete table[key]; for (const key of used) if (!table[key]) throw Error('no material ' + key); if (used.size > 40) throw Error(`${used.size} materials`);
  // Pressed steel on the vehicles you can buy before their competition conversion.
  if (!spec.shed) table.rim!.road = id === 'grandad' ? [.175, .127, .077, .48, .32] : id === 'leek' ? [.20, .235, .18, .5, .36] : [.225, .24, .25, .44, .77];
  const needles = table.needles as Record<string, Record<string, number>>;
  needles.needle_rpm!.full_value = o.revs;
  needles.needle_speed!.full_value = 180;
  await Bun.write(dir + 'tex/materials.json', JSON.stringify(table, null, 1));
  await Bun.write(dir + 'car.json', JSON.stringify({ eye: spec.eye, lamps: { head: o.lamps.head, drive: o.lamps.drive }, exhaust: spec.pipes, brake: o.lamps.brake }, null, 1));
  if (!process.argv.includes('--shape') && Bun.spawnSync(['python3', 'art/trucks/prints.py', id], { stderr: 'inherit', stdout: 'inherit' }).exitCode) throw Error('prints');
}
export { X, Y, Z, F, at, black, body, bright, dark, flow, paint, pipe, sides, slab, stud, tipped, unit, mul, plus, steps, max, min, Press, type UV, type V };

/** Something made once in a small press of its own, at nought, and set down as often as one likes: at `o`, turned by three directions, larger or smaller */
export function put(p: Press, name: string, thing: Press, o: V, axes: V[] = [X, Y, Z], k = 1) {
  const node = p.node(name), turn = (x: number, y: number, z: number): V => [0, 1, 2].map(i => axes[0]![i]! * x + axes[1]![i]! * y + axes[2]![i]! * z) as V, by = plus(o, node.translation, -1);
  for (const n of thing.nodes.values()) for (const q of n.parts) {
    const position = new Float32Array(q.position.length), normal = new Float32Array(q.normal.length);
    for (let i = 0; i < position.length; i += 3) { position.set(plus(by, turn(q.position[i]! + n.translation[0], q.position[i + 1]! + n.translation[1], q.position[i + 2]! + n.translation[2]), k), i); normal.set(turn(q.normal[i]!, q.normal[i + 1]!, q.normal[i + 2]!), i); }
    node.parts.push({ ...q, position, normal, color: q.color && new Uint8Array(q.color), index: new Uint32Array(q.index) });
  }
}
/** the three directions of something turned to the left by `yaw` (seen from above), then tipped outwards by `roll` about the truck's long axis */
export const facingTo = (yaw: number, roll = 0): V[] => { const c = cos(yaw), s = sin(yaw), a = cos(roll), b = sin(roll), r = ([x, y, z]: V): V => [x * a + y * b, -x * b + y * a, z]; return [r([c, 0, -s]), r([0, 1, 0]), r([s, 0, c])]; };
/** a number between 0 and 1 for a place in a row: the same every time */
export const dice = (...q: number[]) => { let h = 2166136261; for (const v of q) h = Math.imul(h ^ (Math.round(v * 1000) + 7919), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); return ((h ^ h >>> 15) >>> 0) / 4294967296; };
/** any bent sheet, its light worked out from its own shape; `out` tells roughly which side is the outside */
export function drape(p: Press, name: string, m: string, us: number[], vs: number[], on: (u: number, v: number) => V, out: V | ((u: number, v: number) => V), uv?: UV, shade = 1, closed = false, e = 1e-3) {
  p.skin(name, m, us, vs, on, (u, v) => { const du = plus(on(u + e, v), on(u - e, v), -1), dv = plus(on(u, v + e), on(u, v - e), -1), n = unit([du[1] * dv[2] - du[2] * dv[1], du[2] * dv[0] - du[0] * dv[2], du[0] * dv[1] - du[1] * dv[0]]), o = typeof out === 'function' ? out(u, v) : out; return n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0 ? mul(n, -1) : n; }, uv, shade, closed);
}
/** a bent round thing whose thickness changes on the way: a horn, a moustache, a feeler. r: how thick at t = 0..1; flat: how much thinner along the truck */
export function taper(p: Press, name: string, m: string, points: V[], r: (t: number) => number, n: number, around: number, flat = 1, uv?: UV) {
  const way = flow(points, n), on = (a: number, i: number): V => { const k = max(0, min(n, i)), j = min(n - 1, Math.floor(k)), t = k - j, o = plus(way[j]!, plus(way[j + 1]!, way[j]!, -1), t), d = unit(plus(way[min(n, j + 1)]!, way[max(0, j - 1)]!, -1)), up: V = Math.abs(d[1]) < .9 ? Y : Z, u = unit([up[1] * d[2] - up[2] * d[1], up[2] * d[0] - up[0] * d[2], up[0] * d[1] - up[1] * d[0]]), w: V = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], q = plus(mul(u, cos(a) * r(k / n)), w, sin(a) * r(k / n)); return plus(o, [q[0], q[1], q[2] * flat]); };
  p.skin(name, m, steps(around, 0, 2 * PI), way.map((_, i) => i), on, (a, i) => unit(plus(on(a, i), way[i]!, -1)), uv, 1, true);
}

// ---- what a truck takes along into the desert
/** A live axle whose tube lies higher than the wheels turn: at either end a gearbox reaches down to the hub. It gives the frame a hand more room above the ground */
export function portal(p: Press, end: 'F' | 'M' | 'R', y: number, z: number, half: number, lift: number) {
  const name = 'axle_' + end; for (const s of sides) { const c = at(s * (half - .02), y, z + lift * .5); p.box(name, dark, c, [.16, lift + .34, .27], p.lod ? 0 : .06); p.lathe(name, dark, at(s * (half - .10), y, z), mul(X, s), [[0, .0001], [0, .13], [.10, .13], [.11, .0001]], p.count(16, 10, 6)!); if (p.lod < 2) for (let i = 0; i < 6; i++) { const a = i * PI / 3; p.tube(name, bright, at(s * (half + .055), y + .10 * cos(a), z + lift + .10 * sin(a) - .02), at(s * (half + .068), y + .10 * cos(a), z + lift + .10 * sin(a) - .02), .012, 6, true); } }
}
let spareWheel: Press | undefined;
/** a real wheel to spare. `out`: which way its face looks */
export function spare(p: Press, name: string, o: V, out: V, spec: CarSpec, rim: number, near = 1) {
  if (spareWheel?.lod !== min(2, p.lod + near)) { spareWheel = new Press(min(2, p.lod + near)); wheel(spareWheel, 'x', [0, 0, 0], 1, spec.radius, spec.tyre, rim); }
  const up: V = Math.abs(out[1]) < .9 ? Y : Z, w = unit([out[1] * up[2] - out[2] * up[1], out[2] * up[0] - out[0] * up[2], out[0] * up[1] - out[1] * up[0]]), v: V = [w[1] * out[2] - w[2] * out[1], w[2] * out[0] - w[0] * out[2], w[0] * out[1] - w[1] * out[0]]; put(p, name, spareWheel, o, [out, v, w]);
}
/** webbing with a buckle, tight over something: a line of places */
export function strap(p: Press, name: string, line: V[], across: V, m = black, wide = .045, uv?: UV) {
  for (let i = 1; i < line.length; i++) beam(p, name, m, line[i - 1]!, line[i]!, wide, .006, unit(cross3(plus(line[i]!, line[i - 1]!, -1), across)), 0, uv);
  if (p.lod === 0 && line.length > 1) { const a = line[0]!, b = line[1]!; p.box(name, bright, plus(a, plus(b, a, -1), .35), [.03, .09, .03], .006); }
}
const cross3 = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** a jerrycan standing on o; `along`: the way its long side goes */
export function can(p: Press, name: string, m: string, o: V, along: V = Z) {
  const w = cross3(Y, along); p.box(name, m, plus(o, Y, .22), [.165, .43, .34], p.lod ? 0 : .035, undefined, [w, Y, along]); if (p.lod === 2) return;
  for (const f of sides) { beam(p, name, m, plus(plus(plus(o, w, f * .084), Y, .08), along, -.11), plus(plus(plus(o, w, f * .084), Y, .36), along, .11), .03, .006, w); beam(p, name, m, plus(plus(plus(o, w, f * .084), Y, .08), along, .11), plus(plus(plus(o, w, f * .084), Y, .36), along, -.11), .03, .006, w); }
  for (const k of [-.035, .0, .035]) p.tube(name, m, plus(plus(plus(o, w, k), Y, .47), along, -.05), plus(plus(plus(o, w, k), Y, .47), along, .08), .009, p.count(6, 4, 3)); for (const a of [-.05, .08]) p.box(name, m, plus(plus(o, Y, .45), along, a), [.09, .05, .02], 0, undefined, [w, Y, along]); p.lathe(name, black, plus(plus(o, Y, .42), along, -.11), Y, [[0, .035], [.05, .035], [.055, .001]], p.count(12, 8, 5)!);
}
/** a plank of light metal with holes in it, to drive out of soft sand on. From a to b along its length; `out`: the side one sees */
export function ladder(p: Press, name: string, a: V, b: V, wide: number, out: V, m = 'alu') {
  const d = plus(b, a, -1), long = hypot(...d), along = unit(d), w = unit(cross3(out, along)); beam(p, name, m, a, b, wide, .018, out); if (p.lod === 2) return; const n = p.count(Math.round(long / .15), Math.round(long / .3), 0)!;
  for (const f of sides) beam(p, name, m, plus(plus(a, w, f * (wide / 2 - .012)), out, .02), plus(plus(b, w, f * (wide / 2 - .012)), out, .02), .024, .030, out);
  for (let i = 0; i < n; i++) for (const k of [-1, 0, 1]) p.lathe(name, black, plus(plus(plus(a, along, long * (i + .5) / n), w, k * wide * .27), out, .0095), out, [[0, wide * .10], [.0008, .0001]], p.count(12, 6, 3)!, undefined, .5);
}
/** a chest of sheet metal with a lid that locks */
export function chest(p: Press, name: string, m: string, o: V, size: V, face: V = X, uv?: UV) {
  p.box(name, m, o, size, p.lod ? 0 : .012, uv); if (p.lod === 2) return; const k = face[0] ? 0 : 2, out = plus(o, face, size[k]! / 2), w: V = k ? X : Z, long = size[k ? 0 : 2]!;
  p.box(name, black, plus(out, Y, size[1] * .24), k ? [long - .03, .008, .006] : [.006, .008, long - .03], 0); for (const f of [-.3, .3]) p.box(name, bright, plus(plus(plus(out, Y, size[1] * .24), w, f * long), face, .006), k ? [.035, .07, .014] : [.014, .07, .035], 0);
}
/** lamps in a row on a bar, each with its wire guard */
export function lampBar(p: Press, name: string, y: number, z: number, xs: number[], r: number, o: { bar?: number; feet?: [x: number, z: number][] } = {}) {
  const wide = max(...xs.map(Math.abs)) + r + .06, bz = z - r - .035; if (o.bar !== 0) pipe(p, name, black, [at(-wide, y - .05, bz), at(0, y - .05, bz), at(wide, y - .05, bz)], .022, p.count(4, 2, 1)!, p.count(10, 6, 4)!); for (const [x, f] of o.feet ?? []) p.tube(name, black, at(x, y - .05, f), at(x, y - .05, bz), .018, p.count(8, 5, 3));
  if (!p.lod && o.bar !== 0) for (const x of xs) {
    p.box(name, dark, at(x, y - .05, bz + .039), [.052, .082, .045]);
    stud(p, name, at(x, y - .027, bz + .036), F, .012);
  }
  for (const x of xs) { p.lathe('lamps', black, at(x, y, z), F, [[-.10, .001], [-.09, r * .55], [-.02, r * 1.02], [.012, r * 1.05], [.016, r * .98]], p.count(24, 14, 7)!); lamp(p, 'lamps', at(x, y + .004, z), r * .94, 'lamp_drive'); if (!p.lod) for (const k of [-.5, 0, .5]) { p.tube(name, black, at(x - r * 1.0, y + .05, z + k * r), at(x + r * 1.0, y + .05, z + k * r), .004, 4); p.tube(name, black, at(x + k * r, y + .05, z - r * 1.0), at(x + k * r, y + .05, z + r * 1.0), .004, 4); } }
}
/** an exhaust that goes up behind the cab: pipe, a jacket with slots so that nobody burns a hand, a slanting end */
export function chimney(p: Press, way: V[], r: number, z0: number, z1: number) {
  const { end, d } = tailpipe(p, 'underbody', bright, way, r, p.count(44, 22, 10)!, p.count(22, 12, 7)!), n = p.count(20, 12, 7)!, up = way[way.length - 2]!, x = up[0], z = up[2], R = r + .030;
  p.skin('underbody', 'alu', steps(n, 0, 2 * PI), [0, 1], (a, t) => [x + R * cos(a), z0 + (z1 - z0) * t, z + R * sin(a)], (a: number) => [cos(a), 0, sin(a)], undefined, 1, true); if (!p.lod) for (const h of steps(Math.round((z1 - z0) / .10), z0 + .06, z1 - .06)) for (let i = 0; i < 6; i++) { const a = i * PI / 3 + .3; p.box('underbody', black, [x + R * cos(a), h, z + R * sin(a)], [.004, .055, .030], 0, undefined, [[cos(a), 0, sin(a)], Y, [-sin(a), 0, cos(a)]]); }
  return { end, d };
}
/** Canvas over hoops. half, top, hem: how wide and how high; r: how round its edge is; the ends are shut */
export interface Tilt { back: number; fore: number; half: number; top: number; hem: number; r: number; pitch: number; hump: number; uv: (s: number) => UV; plain: UV; m?: string }
export function tilt(p: Press, o: Tilt) {
  const { back: B, fore: E, half: H, top: T, hem, r, pitch, hump } = o, m = o.m ?? 'canvas', wave = (y: number) => Math.abs(cos(PI * (y - B) / pitch)), inset = (y: number) => { const e = max(0, r - min(y - B, E - y)); return r - Math.sqrt(max(0, r * r - e * e)); };
  const cloth = (s: number) => (y: number, w: number): V => { const q = max(B, min(E, y)), i = inset(q), h = hump * wave(q) ** 3, k = max(.015, r - i), a = H - hump + h - i, t = T - hump + h - i, side = t - k - hem, arc = k * PI / 2, all = side + arc + a - k, d = w * all, sag = (1 - wave(q)) * hump * .5;
    if (d < side) return at(s * (a - sag * sin(PI * d / side)), q, hem + d); const g = (d - side) / k; return d < side + arc ? at(s * (a - k + k * cos(g)), q, t - k + k * sin(g)) : at(s * (a - k - (d - side - arc)), q, t - sag); };
  const ends = p.lod === 2 ? [0, .35, 1] : p.lod ? [0, .15, .45, 1] : [0, .04, .13, .3, .57, 1], ys = [...ends.map(e => B + e * r), ...steps(p.count(Math.round((E - B) / .055), Math.round((E - B) / .17), 4)!, B + r, E - r).slice(1, -1), ...ends.toReversed().map(e => E - e * r)];
  const side = T - r - hem, all = side + r * PI / 2 + H - r, bend = p.lod === 2 ? [0, 1] : p.lod ? [0, .5, 1] : [0, .2, .4, .6, .8, 1], ws = [...(p.lod === 2 ? [0] : p.lod ? [0, .5] : [0, .25, .5, .75]).map(w => w * side / all), ...bend.map(b => (side + b * r * PI / 2) / all), ...(p.lod === 2 ? [1] : [(all + side + r * PI / 2) / 2 / all, 1])];
  for (const s of sides) drape(p, body, m, ys, ws, cloth(s), (_, w) => w < side / all ? [s, .1, 0] : [.05 * s, 1, 0], o.uv(s));
  for (const [y, f] of [[B, 1], [E, -1]] as const) p.skin(body, m, [-(H - r), H - r], [hem, T - r], (x, z) => at(x, y, z), [0, 0, f], o.plain);
  return { cloth, all, side };
}
/** a winch behind the bumper, with its hook */
export function winch(p: Press, y: number, z: number, node = 'bumper_F') {
  p.lathe(node, dark, at(-.20, y, z), X, [[0, .001], [0, .085], [.05, .085], [.055, .055], [.345, .055], [.35, .085], [.40, .085], [.40, .001]], p.count(18, 11, 6)!); p.lathe(node, 'rope', at(-.14, y, z), X, [[0, .056], [.005, .074], [.275, .074], [.28, .056]], p.count(18, 11, 6)!); for (const x of [-.23, .23]) p.box(node, dark, at(x, y, z), [.03, .19, .20], p.lod ? 0 : .008);
  if (p.lod < 2) { for (const h of [-.045, .045]) p.tube(node, bright, at(-.12, y + .14, z + h), at(.12, y + .14, z + h), .016, 8, true); pipe(p, node, 'caliper', [at(0, y + .12, z), at(.01, y + .20, z - .01), at(.03, y + .235, z - .05), at(.0, y + .25, z - .085), at(-.03, y + .235, z - .06)], .013, p.count(12, 7, 3)!, 6); }
}
