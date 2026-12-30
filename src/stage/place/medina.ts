import { Hit, Surface, type StageSpec } from '../../contracts.ts';
import { lerp, saturate, smoothstep } from '../../shared/mathx.ts';
import type { Noise2 } from '../../shared/noise.ts';
import { dcos, dsin, datan2 } from '../dmath.ts';
import { sp } from '../kinds.ts';
import type { Later } from '../places.ts';
import type { Kit } from '../props.ts';
import { Town, type Earth, type Paint, type Point } from './earth.ts';
import { Builder, metres, type Plan, type Quarter, type Watcher } from './medina-house.ts';
import { kerbs, wares } from './medina-market.ts';
import { ALLEYS, GARDEN, GATE, LONG, PARTS, RAMPART, SQUARE, edge, ground, half, outside, room, water, PONDS } from './medina-map.ts';

/**
 * Dust Run, 8: The Mud City. Through the gate into the market, along the town wall into the low sun, under arcades, through a garden of palms, past dyers and potters and over the roofs; short alleys in between, and
 * after the last one all that room: the great square, the tower, and everybody who has been waiting. Evening, and the walls are gold. The way itself and how wide it is: medina-map.ts; how a house is made: medina-house.ts
 */
function land(_: StageSpec, N: Noise2, M: Noise2): (u: number, v: number) => number {
  return (x, z) => {
    const n = -z, { far, high } = ground().read(x, z), out = outside(x, n), town = high + 0.18 * smoothstep(5, 20, far) * M.at(x / 21, n / 21); if (out < 0.5) return town;
    // before the wall it is level for a while, then the dunes begin
    const long = Math.sqrt(N.at(x / 190 + 0.6 * M.at(x / 420, n / 420) + 20, n / 480) ** 2 + 0.008), sand = 19.6 + 6 * smoothstep(-120, -200, x) * smoothstep(420, 560, n) * smoothstep(190, 40, out) + 0.4 * M.at(x / 37, n / 37) + (15 * (1 - saturate(long * 1.5)) ** 2 + 3 * N.at(x / 300, n / 300)) * smoothstep(50, 330, out) * smoothstep(30, 190, far); return lerp(lerp(town, 20, smoothstep(-20, 10, GATE - n) * smoothstep(90, 30, Math.abs(x))), sand, smoothstep(0.5, 15, out) * smoothstep(12, 30, far));
  };
}

// ---- every part of the town has earth, paint and habits of its own, so that one always knows where one is
const MARKET: Quarter = { earths: ['ochre', 'sand', 'ochre', 'straw'], paints: ['blue', 'green', 'turquoise', 'wood'], cloths: ['red', 'orange', 'blue', 'saffron', 'green'], floors: [2, 2, 2, 3, 1], edges: ['step', 'plain', 'round', 'horns', 'plain'], lime: 0.2, framed: 0.4, shops: 0.6, sells: ['shop', 'shop_cloth', 'shop_pots', 'shop'], bands: 0.35, life: 1, green: 0.12 };
const WELL: Quarter = { ...MARKET, earths: ['straw', 'sand', 'chalk'], paints: ['turquoise', 'blue', 'green'], floors: [2, 2, 3], edges: ['step', 'round', 'horns'], lime: 0.4, framed: 0.7, shops: 0.35, bands: 0.5, green: 0.3 };
const WALL: Quarter = { ...MARKET, earths: ['sand', 'ochre', 'rose'], paints: ['blue', 'turquoise', 'wood', 'red'], floors: [1, 2, 2], edges: ['horns', 'step', 'plain', 'plain'], lime: 0.1, framed: 0.3, shops: 0.05, bands: 0.3, life: 0.7, green: 0.2 };
const ARCADES: Quarter = { ...MARKET, earths: ['rose', 'rose', 'straw'], paints: ['green', 'turquoise', 'wood'], cloths: ['green', 'cream', 'red'], floors: [2], edges: ['step', 'round'], framed: 0.9, bands: 0.6, green: 0.1 };
const GREEN: Quarter = { ...WALL, earths: ['ochre', 'sand', 'red'], floors: [1, 2, 1], life: 0.5, green: 0.6 };
const DYERS: Quarter = { ...MARKET, earths: ['rose', 'red', 'ochre'], paints: ['red', 'ochre', 'indigo', 'wood'], cloths: ['red', 'indigo', 'saffron', 'green', 'purple'], floors: [1, 2, 2], edges: ['plain', 'round', 'plain'], lime: 0.15, framed: 0.3, shops: 0.25, bands: 0.1, life: 1.2, green: 0.05, sells: ['shop_cloth'] };
const POTTERS: Quarter = { ...MARKET, earths: ['red', 'brown', 'red'], paints: ['wood', 'turquoise', 'ochre'], cloths: ['cream', 'orange', 'red'], floors: [1, 1, 2], edges: ['plain', 'round', 'horns'], lime: 0.1, framed: 0.15, shops: 0.2, bands: 0.2, life: 1, green: 0.08, sells: ['shop_pots'] };
const BLUE: Quarter = { ...MARKET, earths: ['blue', 'chalk', 'blue', 'chalk'], paints: ['blue', 'indigo', 'turquoise'], cloths: ['blue', 'cream', 'indigo'], floors: [2, 2, 3], edges: ['plain', 'round'], lime: 1, blue: true, framed: 1, shops: 0, bands: 0, life: 0.9, green: 0.3 };
const ROOFS: Quarter = { ...MARKET, earths: ['straw', 'ochre', 'chalk'], paints: ['green', 'blue', 'red'], floors: [1, 2, 1], edges: ['horns', 'step', 'round'], lime: 0.25, framed: 0.6, shops: 0.05, bands: 0.4, life: 0.8, green: 0.3 };
const GREAT: Quarter = { ...MARKET, earths: ['ochre', 'rose', 'ochre'], paints: ['blue', 'green', 'red'], floors: [2], edges: ['step'], framed: 0.8, bands: 1, green: 0 };

class Dresser {
  readonly t: Town; readonly b: Builder; readonly watch: Watcher[] = []; private readonly used = new Set<number>(); private readonly rng;
  constructor(readonly k: Kit) { this.t = new Town(k); this.rng = k.rng; this.b = new Builder(this.t, k.rng); }
  /** a place beside the road: `out` metres from its edge, on the side e */
  at(s: number, e: number, out: number): { x: number; n: number; yaw: number; psi: number } { const p = this.k.at(s, e * (half(s) + out)); return { x: p.x, n: -p.z, /** looking at the road */ yaw: p.psi + e * Math.PI / 2, psi: p.psi }; }
  /** a place on the line of the walls, or so many metres behind it */
  line(s: number, e: number, behind = 0): Point { const p = this.at(s, e, room(s, e) + behind); return [p.x, p.n]; }
  private mark(x: number, n: number, r: number): void { const c = 4; for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++) for (let j = Math.floor((n - r) / c); j <= Math.floor((n + r) / c); j++) this.used.add((i + 2048) * 4096 + j + 2048); }
  /** nothing is built here later on */
  taken(line: readonly Point[], r: number): void { for (let i = 0; i + 1 < line.length; i++) { const [a, b] = [line[i]!, line[i + 1]!], m = Math.max(1, Math.ceil(Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) / 4)); for (let q = 0; q <= m; q++) this.mark(a[0] + (b[0] - a[0]) * q / m, a[1] + (b[1] - a[1]) * q / m, r); } }
  isTaken(x: number, n: number): boolean { return this.used.has((Math.floor(x / 4) + 2048) * 4096 + Math.floor(n / 4) + 2048); }

  /** one house after the other along a side of the road, each a little farther back or nearer than the last. `must` says what the first ones have */
  row(e: number, from: number, to: number, q: Quarter, o: { behind?: number; must?: readonly (Plan['must'] | null)[]; deep?: number; jitter?: number; floors?: number; wide?: readonly [number, number] } = {}): void {
    const { rng } = this, road = this.k.track.road, [least, most] = o.wide ?? [6.4, 11]; let s = from; for (let i = 0; s < to - 0.5; i++) {
      const near = Math.abs(road.k[this.k.ix(s + 4)]!), must = o.must?.[i] ?? undefined, wide = must?.length ? rng.range(8.5, 11) : rng.range(least, most); let end = Math.min(to, s + wide / Math.max(0.6, 1 + (road.k[this.k.ix(s + 4)]! * e > 0 ? near : -near) * (half(s) + room(s, e)))); if (to - end < least * 0.75) end = to;
      let bend = 0, space = 99; for (let u = s; u <= end; u += 1.5) { const k = road.k[this.k.ix(u)]!; if (Math.abs(k) > Math.abs(bend)) bend = k; space = Math.min(space, room(u, e)); }
      const behind = (o.behind ?? 0) + rng.range(0, o.jitter ?? 0.7), n = Math.abs(bend) > 0.006 ? Math.max(1, Math.round((end - s) / 3.4)) : 1, points = Array.from({ length: n + 1 }, (_, j) => s + (end - s) * j / n); if (e > 0) points.reverse();
      const front = points.map(u => this.line(u, e, behind)), inside = bend * -e > 0 ? 1 / Math.abs(bend) - half(s) - space - behind : 99, deep = Math.max(2.6, Math.min(o.deep ?? rng.range(7, 9.5), 0.6 * inside)), rear = points.map(u => this.line(u, e, (o.behind ?? 0) + deep));
      if (metres(front) > 2.2) { this.b.house({ front, deep, rear: rear, room: Math.min(9, space + behind), must, floors: o.floors ?? (metres(front) < 4 ? 1 : undefined), watch: this.watch }, q); this.taken(rear, 5); this.taken(front, 3); } s = end;
    }
  }
  /** people along a side of the road behind a rope, or without one where a wall holds the cars */
  people(e: number, from: number, to: number, out: number, many: number, rope = true): void {
    const { k, t, rng } = this, path: number[] = []; for (let s = from; s <= to; s += 2) { const p = this.at(s, e, out + (rope ? 1.1 : 0)); path.push(p.x, k.ground.height(p.x, -p.n), -p.n); } if (path.length < 6) return; const m = this.at((from + to) / 2, e, out + 1.1);
    k.props.push({ type: 'crowd', x: m.x, y: t.height(m.x, m.n), z: -m.n, yaw: m.yaw, s: (from + to) / 2, d: e * (half(from) + out + 1.1), path, n: many, seed: rng.int(0, 65535) });
    if (rope) for (let s = from - 0.5; s < to + 0.4; s += 2) { const a = this.at(s, e, out), b = this.at(s + 2, e, out), dx = b.x - a.x, dn = b.n - a.n, l = Math.sqrt(dx * dx + dn * dn); t.piece('rope', (a.x + b.x) / 2, (a.n + b.n) / 2, null, datan2(-dn, -dx) + Math.PI, { wide: l / 2 }); k.out.segment(a.x, -a.n, b.x, -b.n, 0.08, t.height(a.x, a.n) + 0.95, Hit.Fence); }
  }
  /** whoever lives here looks out: on the roofs and balconies */
  lookers(): void { const { k, rng } = this; for (const w of this.watch) { const p = { x: w.x, z: -w.n }, c = dcos(w.yaw), s = dsin(w.yaw), many = Math.min(w.many ?? 9, rng.pick([1, 1, 2, 3])) * ((w.many ?? 0) > 3 ? 2 : 1); k.props.push({ type: 'crowd', x: p.x, y: w.y, z: p.z, yaw: w.yaw, s: 0, d: 30, floor: w.y, n: many, path: [p.x - c * (w.many === 1 ? 0.15 : 0.8), w.y, p.z + s * (w.many === 1 ? 0.15 : 0.8), p.x + c * (w.many === 1 ? 0.15 : 0.8), w.y, p.z - s * (w.many === 1 ? 0.15 : 0.8)], seed: rng.int(0, 65535) }); } }
  /** something solid and small beside the road */
  stand(what: string, s: number, e: number, out: number, o: { turn?: number; paint?: Paint; size?: number; r?: number; high?: number; earth?: Earth } = {}): void { const p = this.at(s, e, out); this.t.piece(what, p.x, p.n, null, p.yaw + (o.turn ?? 0), { paint: o.paint, size: o.size, earth: o.earth }); if (o.r !== 0) this.t.solid(p.x, p.n, o.r ?? 0.5, o.high ?? 1); }
  /** a cloth from wall to wall */
  sail(s: number, high: number, paint: Paint, plain = false): void { const { rng } = this, a = this.line(s, -1, 0.35), b = this.line(s, 1, 0.35), l = Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2), p = this.k.at(s, 0); this.t.piece(plain ? 'sail_plain' : 'sail', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, p.y + high, p.psi + rng.range(-0.06, 0.06), { wide: l, high: rng.range(0.5, 0.85), long: rng.range(3.4, 4.4), paint }); }
  bunting(s: number, high: number): void { const a = this.line(s, -1, 0.5), b = this.line(s + this.rng.range(-3, 3), 1, 0.5), l = Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2), p = this.k.at(s, 0); this.t.piece('bunting', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, p.y + high, datan2(-(b[1] - a[1]), b[0] - a[0]) * -1, { wide: l, high: Math.min(1.1, l * 0.075), long: 1 }); }
  /** a room that spans an alley, on beams, and an arch at each end of it */
  span(from: number, to: number, under: number, earth: Earth, q: Quarter): void {
    const { t, k, rng } = this, p = k.at((from + to) / 2, 0), a = this.line(from, -1, 0.9), b = this.line(from, 1, 0.9), c = this.line(to, 1, 0.9), d = this.line(to, -1, 0.9), foot = Math.min(k.at(from, 0).y, k.at(to, 0).y, p.y) + under, seed = rng.next();
    t.body({ corners: [a, b, c, d], foot, high: 3.7, earth, seed, hangs: true, solid: false, lean: 0.01, swell: 0, rim: 0.7, round: 0.1, joined: false, framed: rng.chance(q.framed), holes: [{ side: 0, at: metres([a, b]) * 0.32, up: 0.9, what: 'win_shutter', paint: rng.pick(q.paints) }, { side: 0, at: metres([a, b]) * 0.68, up: 0.9, what: 'win_shutter', paint: rng.pick(q.paints) }, { side: 2, at: metres([c, d]) * 0.5, up: 0.8, what: 'win_twin' }] });
    for (const s of [from + 0.35, to - 0.35]) { const l = this.line(s, -1, 0.6), r = this.line(s, 1, 0.6), wide = metres([l, r]), y = k.at(s, 0); t.arch((l[0] + r[0]) / 2, (l[1] + r[1]) / 2, y.psi, wide, foot - y.y + 0.05, 0.75, wide / 2 - 0.62, foot - y.y - (wide / 2 - 0.62) * 0.55 - 0.1, { earth, seed, foot: y.y }); }
    for (let s = from + 1; s < to - 0.6; s += 0.9) { const l = this.line(s, -1, 0.4), r = this.line(s, 1, 0.4), y = k.at(s, 0); t.piece('beams', l[0], l[1], foot - 0.08, y.psi - Math.PI / 2, { long: 0.01, wide: 0.01 }); void r; } // the ends of the beams rest in the walls
    if (to - from > 5) { t.piece('lamp_hang', p.x, -p.z, foot - 0.05, p.psi, { size: 0.8 }); }
  }
}

/** the gate in the town wall, the wall to both sides of it, and the forecourt before it */
function gate(d: Dresser): void {
  const { k, t, b } = d, { rng } = k, p = k.at(GATE, 0), y = p.y; t.arch(p.x, GATE, 0, 10.4, 10.8, 4.8, 4.5, 4.9, { earth: 'ochre', seed: 0.31, foot: y, pointed: true, solid: true, band: 0 });
  for (let q = -3; q <= 3; q++) t.piece('merlon_step', q * 1.45, GATE - 2.1, y + 10.75, Math.PI, { earth: 'ochre', size: 1.15 }); for (const e of [-1, 1]) { b.tower(e * 9, GATE, 0, 8.2, [9.2, 7.4, 6.4], { earth: 'ochre', paint: 'blue', edge: 'step', framed: true, beams: true, bands: [0, 1, 3], foot: y - 0.3, step: 0.5 }); t.piece('banner', e * 5.6, GATE - 3.4, y + 5.2, Math.PI + e * 0.2, { paint: e > 0 ? 'saffron' : 'red' }); t.piece('lamp_wall', e * 5.35, GATE - 4.2, y + 4.2, Math.PI, { size: 1.6 }); }
  // the wall round the whole town, with towers where it turns and every fifty metres. Only what one can see from somewhere has battlements
  const line = edge(); for (let i = 0; i < line.length; i++) { const A = line[i]!, B = line[(i + 1) % line.length]!, dx = B[0] - A[0], dn = B[1] - A[1], l = Math.sqrt(dx * dx + dn * dn), ux = dx / l, un = dn / l; if (l < 30) continue; const parts = Math.round(l / 12.5), south = i === 0, seen = south || A[1] < 700 && A[0] < 0;
    for (let q = 0; q < parts; q++) { const a = l * q / parts, c = l * (q + 1) / parts, at = (s: number, o: number): Point => [A[0] + ux * s + un * o, A[1] + un * s - ux * o]; if (south) { const x0 = A[0] + ux * a, x1 = A[0] + ux * c; if (x1 > -5 && x0 < 5) continue; if (Math.min(Math.abs(x0), Math.abs(x1)) < 13 && Math.abs((x0 + x1) / 2) < 6) continue; } // here is the gate
      const corners = [at(a, 1.3), at(c, 1.3), at(c, -1.3), at(a, -1.3)], high = 8.4 + rng.range(-0.25, 0.25), low = Math.min(...corners.map(([X, N]) => t.height(X, N))) - 0.3; t.body({ corners, high, foot: low, earth: 'ochre', seed: 0.31 + 0.02 * rng.next(), lean: 0.05, swell: 0.2, rim: 0.8, hand: 1, solid: south });
      if (seen) for (let u = a + 1; u < c; u += 2.1) { const [X, N] = at(u, 0.75); t.piece('merlon_step', X, N, low + high - 0.05, datan2(-un, -ux) + Math.PI, { earth: 'ochre', wide: 1.2 }); } if (q % 4 === 3 || q === parts - 1) { const [X, N] = at(c, 0.6); if (Math.abs(X) > 22 || !south) b.tower(X, N, datan2(-ux, un), 5.4, [high + 3], { earth: 'ochre', paint: 'wood', edge: 'step', foot: low, solid: south, beams: seen, windows: ['win_small'] }); } } }
  // before the gate: people who have come out to meet everybody, tents, camels that have seen it all, palms
  for (const [s, e, o, what, paint, turn] of [[20, -1, 13, 'tent', 'indigo', 0.3], [44, 1, 14, 'tent', 'red', -0.25], [6, 1, 15, 'tent', 'saffron', 0.1], [33, -1, 21, 'camel', 'wood', 1.4], [38, -1, 25, 'camel', 'wood', 1.9], [30, -1, 26, 'camel', 'wood', 0.8], [25, 1, 24, 'camel', 'wood', -1.2], [47, -1, 12, 'fire', 'wood', 0], [20, 1, 11.5, 'tea', 'wood', 0], [52, 1, 20, 'cart', 'blue', 2], [54, 1, 23.4, 'donkey', 'red', 2.1], [41, -1, 10, 'sacks', 'red', 0], [12, -1, 11, 'jars', 'red', 0]] as const) { const q = d.at(s, e, o); t.piece(what, q.x, q.n, null, q.yaw + turn, { paint }); t.solid(q.x, q.n, what === 'tent' ? 2.4 : what === 'camel' ? 1 : 0.6, 1.6); }
  for (const [s, e, o] of [[10, -1, 18], [28, -1, 16], [52, -1, 17], [57, -1, 27], [14, 1, 20], [35, 1, 19], [56, 1, 15], [60, 1, 30], [48, -1, 34], [-20, -1, 22], [-30, 1, 26]] as const) { const q = d.at(s, e, o + rng.range(-1, 1)); t.piece(rng.pick(['palm_a', 'palm_b', 'palm_a', 'palm_c']), q.x, q.n, null, rng.range(0, 6.28), { size: rng.range(0.85, 1.15) }); t.solid(q.x, q.n, 0.25, 6, Hit.Tree); }
  d.people(-1, 14, 50, 5, 34); d.people(1, 12, 52, 5, 36);
}

/** The market: stall beside stall, heaps of spice, lamps by the dozen, slippers in rows, carpets, and over all of it slats and cloths, so that the sun falls on the road in stripes */
function market(d: Dresser): void {
  const { k, t, b } = d, { rng } = k; let last = ''; for (const e of [-1, 1]) for (let s = 90 + 2 * e; s < 488; ) {
    const what = rng.pick(['stall_spice', 'stall_lamps', 'stall_slippers', 'stall', 'stall_spice', 'stall_pots', 'stall_tea', 'poufs', 'rug_pile', 'stall_slippers'].filter(w => w !== last)), wide = what === 'poufs' || what === 'rug_pile' ? 2.4 : 3.2, r = Math.min(room(s, e), room(s + wide, e)), front = what.startsWith('stall') && rng.chance(0.55) ? 1.75 : 1.15, q = d.at(s + wide / 2, e, r - front); s += wide + rng.range(0, 0.5); if (r < 3.3) continue;
    if (b.doors.some(o => (o.x - q.x) ** 2 + (o.n - q.n) ** 2 < (o.what.startsWith('door') ? 2.3 : 3.3) ** 2)) continue; last = what; t.piece(what, q.x, q.n, null, q.yaw + rng.range(-0.06, 0.06), { paint: rng.pick(MARKET.cloths), size: rng.range(0.94, 1.04) }); const c = d.at(s - wide / 2 - 1.2, e, r - front - 0.2), f = d.at(s - wide / 2 + 0.6, e, r - front - 0.2); if (front > 1.5 && rng.chance(0.8)) { const g = d.at(s - 0.3, e, r - 0.7); t.piece(rng.pick(['sacks', 'baskets', 'jars', 'pots', 'crate', 'poufs']), g.x, g.n, null, g.yaw + rng.range(-0.4, 0.4)); } k.out.segment(c.x, -c.n, f.x, -f.n, 0.55, t.height(q.x, q.n) + 1, Hit.Building);
    if (what.startsWith('stall') && rng.chance(0.85)) { const w = d.at(s - wide / 2 + rng.range(-0.8, 0.6), e, r - front + 1.05); d.watch.push({ x: w.x, n: w.n, y: t.height(w.x, w.n), yaw: w.yaw, many: 1 }); }
  }
  // overhead: reeds in long stretches, cloths between them, and gaps in which one sees the sky and the towers
  for (const [from, to] of [[176, 214], [300, 330], [404, 446]] as const) for (let s = from; s < to; s += 4.15) { const a = d.line(s, -1, 0.4), c = d.line(s, 1, 0.4), l = metres([a, c]), p = k.at(s, 0); t.piece('slats', (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, p.y + 6.3 + 0.12 * ((s * 0.24) % 2), p.psi, { wide: l, high: 1, long: 1 }); }
  for (const [from, to] of [[108, 150], [228, 284], [348, 390], [458, 480]] as const) for (let s = from; s < to; s += rng.range(5.4, 8)) d.sail(s, rng.range(6.7, 7.4), rng.pick(MARKET.cloths), rng.chance(0.35));
  for (const e of [-1, 1]) for (let s = 96 + 3 * e; s < 484; s += rng.range(5, 9)) { const l = d.line(s, e, -rng.range(0.4, 2.4)), p = k.at(s, 0); t.piece('lamp_hang', l[0], l[1], p.y + rng.range(4.9, 5.7), p.psi, { size: rng.range(0.7, 1.25) }); }
}

/** a parapet along the outer side of a street: low enough to look over, and nobody gets out. Its other side goes down into the ground beyond */
function parapet(d: Dresser, e: number, from: number, to: number, earth: Earth, flags: readonly Paint[]): void {
  const { k, t } = d, { rng } = k, step = 8.4; for (let s = from; s < to - 1; s += step) { const u = Math.min(to, s + step), front = [d.line(u, e, 1.15), d.line(s, e, 1.15)], rear = [d.line(s, e, 0.1), d.line(u, e, 0.1)], corners = e < 0 ? [...front, ...rear] : [front[1]!, front[0]!, rear[1]!, rear[0]!], top = Math.max(k.at(s, 0).y, k.at(u, 0).y) + 0.78, foot = Math.min(...corners.map(([x, n]) => t.height(x, n))) - 0.5;
    t.body({ corners, foot, high: top - foot, earth, seed: 0.4 + 0.02 * rng.next(), lean: 0.03, swell: 0.1, rim: 0, hand: 1, joined: true }); for (let v = s + 1.2; v < u; v += 2.8) { const [x, n] = d.line(v, e, 0.62), p = k.at(v, 0); t.piece('merlon_round', x, n, top - 0.05, p.psi + Math.PI / 2, { earth, wide: 1.05, high: 0.72, long: 1.5 }); } }
  for (let s = from + 14, i = 0; s < to - 6; s += 27, i++) { const [x, n] = d.line(s, e, 0.6), p = k.at(s, 0); t.piece('banner', x, n, p.y - 0.3, p.psi + Math.PI / 2 + rng.range(-0.2, 0.2), { paint: flags[i % flags.length], size: 0.95 }); }
}
/** what one sees from the wall: palms, a well, a caravan on its way home, and the storm one has come through, far off */
function desert(d: Dresser): void {
  const { k, t } = d, { rng } = k; for (let i = 0; i < 46; i++) { const a = rng.range(0, 6.283), r = Math.sqrt(rng.next()) * 34, x = -300 + dcos(a) * r * 1.5, n = 545 + dsin(a) * r; if (outside(x, n) > 14) t.piece(rng.pick(['palm_a', 'palm_a', 'palm_b', 'palm_c']), x, n, null, rng.range(0, 6.28), { size: rng.range(0.85, 1.25) }); }
  for (let i = 0; i < 9; i++) { const x = -258 - i * 5.5 + rng.range(-1, 1), n = 588 - i * 6 + rng.range(-1, 1); t.piece('camel', x, n, t.height(x, n) - 0.05, 0.9 + rng.range(-0.3, 0.3), { size: rng.range(1, 1.15) }); } t.piece('tent', -285, 556, null, 2.6, { paint: 'red' }); t.piece('tent', -296, 549, null, 1.9, { paint: 'indigo' }); t.piece('fire', -289, 551, null, 0); t.piece('well', -306, 560, null, 0);
  k.props.push({ type: 'wall', x: -700, y: 0, z: 2600, yaw: Math.PI, s: 0, d: 0, floor: 0, n: 480, path: [3600, -1500], seed: 7 });
}

/** a covered walk along a street: arches, behind them shops, and a floor of rooms above. People stand in the shade behind low walls */
function arcade(d: Dresser, e: number, from: number, to: number): void {
  const { k, t } = d, { rng } = k, bays = Math.round((to - from) / 4.7), step = (to - from) / bays, under = 4.75; d.row(e, from, to, { ...ARCADES, shops: 0.9, floors: [1], edges: ['plain'], bands: 0, green: 0, life: 0.35 }, { behind: 3.7, deep: 6, jitter: 0.15, floors: 1 });
  for (let i = 0; i < bays; i++) { const s = from + (i + 0.5) * step, [x, n] = d.line(s, e, 0.38), p = k.at(s, 0), wide = metres([d.line(s - step / 2, e, 0.38), d.line(s + step / 2, e, 0.38)]); t.arch(x, n, p.psi + Math.PI / 2, wide + 0.02, under, 0.78, 1.5, 2.5, { earth: 'rose', seed: 0.62, foot: p.y - 0.1, pointed: true, solid: true });
    const [bx, bn] = d.line(s, e, 0.42), h = d.line(s, e, 0.42), [hx, hn] = d.line(s, e, 1.9); t.piece('bench', bx, bn, null, p.psi - e * Math.PI / 2, { wide: 1.18 }); void h; if (i % 2 === 0) t.piece('lamp_hang', hx, hn, p.y + under - 0.1, p.psi, { size: 0.75 }); if (rng.chance(0.8)) { const w = d.line(s + rng.range(-0.5, 0.5), e, 1.45); d.watch.push({ x: w[0], n: w[1], y: t.height(...w), yaw: p.psi + e * Math.PI / 2, many: 2 }); } }
  for (let i = 0; i < bays; i += 2) { const a = from + i * step, c = Math.min(to, from + (i + 2) * step), us = e > 0 ? [c, a] : [a, c], front = us.map(u => d.line(u, e, -0.05)), rear = us.map(u => d.line(u, e, 4.4)).reverse(), foot = k.at((a + c) / 2, 0).y + under - 0.12, L = metres(front), what = rng.pick(['win_twin', 'win_shutter', 'win_grille'] as const);
    const body = { corners: [...front, ...rear], foot, high: rng.range(3.9, 4.3), earth: 'rose' as const, seed: 0.62 + 0.03 * rng.next(), lean: 0.015, swell: 0, rim: 0.75, hangs: true, solid: false, joined: true, framed: true, band: [3, 3.55] as const, holes: [0.27, 0.73].map(f => ({ side: 0, at: L * f, up: 0.75, what, paint: 'green' as const })) }; t.body(body); for (let q = 0, m = Math.round(L / 1.45); q < m; q++) { const p = t.on(body, foot, 0, L * (q + 0.5) / m, body.high, -0.17); t.piece('merlon_step', p.x, p.n, foot + body.high - 0.04, p.yaw, { earth: 'rose', wide: L / m / 1.08 }); }
    const m = t.on(body, foot, 0, L / 2, 0); t.piece('beams', m.x, m.n, foot + 0.12, m.yaw, { wide: L / 3.4, long: 0.75 }); if (rng.chance(0.5)) { const o = t.on(body, foot, 0, L / 2, 2.9, 0.12); t.piece(rng.pick(['rug_a', 'rug_b', 'rug_c']), o.x, o.n, foot + body.high, o.yaw); } }
}

/** palms, oranges and clover between low walls that carry water */
function garden(d: Dresser): void {
  const { k, t } = d, { rng } = k, [from, to] = GARDEN; for (const s of [from + 2, to - 2]) { const p = k.at(s, 0), wide = 2 * (half(s) + 4); t.arch(p.x, -p.z, p.psi, wide + 7, 8.8, 1.3, 5.2, 2.7, { earth: 'red', seed: 0.2, foot: p.y - 0.2, band: 1, solid: true }); for (let q = -4; q <= 4; q++) { const [x, n] = t.turned(p.x, -p.z, p.psi, q * 1.9, 0); t.piece('merlon_round', x, n, p.y + 8.55, p.psi, { earth: 'red', size: 1.3 }); } }
  for (const e of [-1, 1]) {
    for (let s = from + 4; s < to - 5; s += 4) { const a = d.line(s, e, 0.45), c = d.line(Math.min(to - 4, s + 4), e, 0.45), l = metres([a, c]), water = e > 0 ? s > 1600 && s < 1950 : s > 1700 && s < 1880, p = k.at(s + 2, 0); if (water) t.piece('channel', (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, null, datan2(-(c[1] - a[1]), c[0] - a[0]) * -1, { wide: l / 2 + 0.02, paint: 'turquoise', earth: 'ochre' }); else { const front = [d.line(s, e, 0), d.line(s + 4, e, 0)], rear = [d.line(s + 4, e, 0.6), d.line(s, e, 0.6)]; if (e > 0) { front.reverse(); rear.reverse(); } t.body({ corners: [...front, ...rear], high: 0.72, foot: Math.min(...[...front, ...rear].map(([x, n]) => t.height(x, n))), earth: 'ochre', seed: 0.5, rim: 0, joined: true, solid: false, lean: 0.02, swell: 0.05 }); } void p; }
    // beds in rows, and what stands between them
    const wet = (s: number, out: number, more: number) => PONDS.some(([p, side, o, r]) => side === e && Math.abs(p - s) < r + more && Math.abs(o - out - room(s, e)) < r + more);
    for (let s = from + 9; s < to - 9; s += 2.05) for (let q = 0; q < 9; q++) { const out = 2.2 + q * 1.25, bed = Math.floor((s + q * 0.7) / 11); if ((bed + Math.floor(q / 3)) % 3 === 0 || Math.floor(s / 2.05) % 6 === 0 || wet(s, out, 2)) continue; const p = d.at(s, e, room(s, e) + out); t.piece('crop', p.x, p.n, null, p.psi + Math.PI / 2, { size: rng.range(0.85, 1.1), high: rng.range(0.7, 1.7) }); }
    for (let s = from + 7; s < to - 7; s += rng.range(1.7, 4.2)) { const p = d.at(s, e, room(s, e) + rng.range(1.0, 1.7)), what = rng.pick(['bush', 'bush', 'palm_c', 'bush']); t.piece(what, p.x, p.n, null, rng.range(0, 6.28), { size: rng.range(0.8, 1.35) * (what === 'palm_c' ? 0.8 : 1), paint: rng.pick(['cream', 'pink', 'pink', 'orange', 'purple'] as const) }); }
    for (let s = from + 9; s < to - 8; s += rng.range(4.2, 7.5)) { const p = d.at(s, e, room(s, e) + rng.range(1.7, 3.2)), what = rng.pick(['palm_a', 'palm_a', 'palm_b', 'orange_tree', 'palm_a']); t.piece(what, p.x, p.n, null, what.startsWith('palm') ? p.psi + (e > 0 ? Math.PI : 0) + rng.range(-0.7, 0.7) : rng.range(0, 6.28), { size: rng.range(0.9, 1.2) * (what === 'orange_tree' ? 1.35 : 1), paint: 'cream' }); }
    for (let i = 0; i < 150; i++) { const s = rng.range(from + 6, to - 6), out = rng.range(4.5, 30), p = d.at(s, e, room(s, e) + out); if (k.clearOf(p.x, -p.n) < 6 || wet(s, out, 1)) continue; const what = rng.pick(['palm_a', 'palm_a', 'palm_b', 'palm_c', 'orange_tree', 'orange_tree', 'bush']); t.piece(what, p.x, p.n, null, rng.range(0, 6.28), { size: rng.range(0.85, 1.25) * (what === 'orange_tree' ? 1.35 : 1), paint: rng.pick(['cream', 'pink', 'orange'] as const) }); }
    d.row(e, from + 6, to - 6, GREEN, { behind: 33, floors: 1 }); d.taken(Array.from({ length: 42 }, (_, i) => d.line(from + i * 10, e, 16)), 20); d.people(e, 1640 + 30 * e, 1652 + 30 * e, room(1640, e) + 2, 6, false); d.people(e, 1842 - 26 * e, 1854 - 26 * e, room(1840, e) + 2, 7, false);
    for (const [q, side, o, r] of PONDS) if (side === e) for (let i = 0; i < 11; i++) { const c = d.at(q, e, o), f = i * 0.571; t.piece(i % 3 ? 'bush' : 'palm_b', c.x + dcos(f) * (r + 1), c.n + dsin(f) * (r + 1), null, f, { size: rng.range(0.8, 1.2), paint: rng.pick(['pink', 'cream', 'orange'] as const) }); }
  }
  // in the middle of it one drives through a bower: reeds on arches, and flowers that hang down from them
  for (let s = 1712; s < 1752; s += 4.15) { const a = d.line(s, -1, 0.25), c = d.line(s, 1, 0.25), l = metres([a, c]), p = k.at(s, 0); t.piece('slats', (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, p.y + 6.1, p.psi, { wide: l, high: 1, long: 1 }); for (const e of [-1, 1]) { const q = d.line(s, e, 0.3); t.piece('bougain', q[0], q[1], p.y + 6.15, p.psi + e * Math.PI / 2, { paint: rng.pick(['pink', 'pink', 'purple', 'orange'] as const), size: rng.range(0.95, 1.3), high: rng.chance(0.75) ? 1.5 : 0.9 }); t.arch(q[0], q[1], p.psi + Math.PI / 2, 4.16, 6.05, 0.5, 1.72, 4.1, { earth: 'straw', seed: 0.44, foot: p.y - 0.1 }); } }
  d.stand('cart', 1772, -1, 5.4, { turn: 1.2, paint: 'red', r: 1 }); d.stand('donkey', 1778, -1, 5.6, { turn: 1.5, paint: 'red', r: 0.6 });
}

/** basins full of colour, wool on poles, and cloths as long as a house is high that hang down the walls */
function dyers(d: Dresser): void {
  const { k, t, b } = d, { rng } = k, dyes: readonly Paint[] = ['red', 'indigo', 'saffron', 'green', 'purple', 'orange', 'turquoise', 'pink'];
  for (const [e, from, to] of [[-1, 2086, 2132], [1, 2168, 2232]] as const) for (let s = from, i = 0; s < to; s += 2.75) for (let q = 0; q < 2; q++) { const out = room(s, e) - 1.7 - q * 2.5; if (out < 3.1) continue; const p = d.at(s + q * 1.2, e, out); t.piece('vat', p.x, p.n, null, rng.range(0, 6.28), { paint: dyes[(i++ * 3 + q) % 8], earth: 'red', size: rng.range(0.92, 1.05) }); t.solid(p.x, p.n, 1.05, 0.62); }
  for (const e of [-1, 1]) for (let s = 2062 + e; s < 2268; s += rng.range(3.6, 7.5)) { const l = d.line(s, e, -0.1), p = k.at(s, 0); if (b.doors.some(o => (o.x - l[0]) ** 2 + (o.n - l[1]) ** 2 < 5)) continue; t.piece('dyed', l[0], l[1], p.y + rng.range(5.2, 6.4), p.psi + e * Math.PI / 2, { paint: rng.pick(dyes), high: rng.range(0.85, 1.1), wide: rng.range(0.9, 1.3) }); }
  for (const [s, e, o] of [[2139, 1, 4.4], [2150, 1, 5.2], [2160, -1, 3.4], [2100, 1, 2.4], [2246, 1, 4.2]] as const) if (room(s, e) > o + 0.4) { const p = d.at(s, e, Math.min(o, room(s, e) - 0.9)); t.piece('skeins', p.x, p.n, null, p.yaw + rng.range(-0.15, 0.15)); t.solid(p.x, p.n, 0.7, 2); }
  for (const s of [2074, 2100, 2146, 2152, 2158, 2164, 2196, 2246, 2252]) d.sail(s, rng.range(6.8, 7.8), rng.pick(dyes), true);
}

/** ovens that smoke, bowls that dry by the hundred, red earth */
function potters(d: Dresser): void {
  const { k, t, b } = d, { rng } = k; for (const [s, e, o] of [[2338, 1, 4.6], [2350, 1, 5.3], [2362, 1, 4.4]] as const) if (room(s, e) >= o + 0.9) { const p = d.at(s, e, o); t.piece('kiln', p.x, p.n, null, p.yaw + rng.range(-0.4, 0.4), { earth: 'brown', size: rng.range(0.9, 1.05) }); t.solid(p.x, p.n, 1.4, 2.4); }
  for (const e of [-1, 1]) for (let s = 2270 + 2 * e; s < 2388; s += rng.range(4.2, 6)) { const r = room(s, e), what = rng.pick(['rack', 'stall_pots', 'jars', 'pots', 'rack']), out = r - 0.75, p = d.at(s, e, out); if (r < 2.2 || r > 4 && s > 2326 || b.doors.some(q => (q.x - p.x) ** 2 + (q.n - p.n) ** 2 < 6)) continue; t.piece(what, p.x, p.n, null, p.yaw + rng.range(-0.1, 0.1), { size: what === 'rack' ? 0.95 : 1 }); const a = d.at(s - 1.1, e, out), c = d.at(s + 1.1, e, out); k.out.segment(a.x, -a.n, c.x, -c.n, 0.4, t.height(p.x, p.n) + 1, Hit.Building); }
}

/** The great square. Everything here is laid out along its length: a to the right of it, b along it, from its middle */
function square(d: Dresser): void {
  const { k, t, b } = d, { rng } = k, { x: X, n: N, yaw, long, wide } = SQUARE, at = (a: number, f: number): Point => { const [x, n] = t.turned(X, N, yaw, a, f); return [x, n]; }, y = k.at(3090, 0).y; d.taken([at(0, -long), at(0, long)], wide + 14);
  // arcades all round, but for the corner where the road comes in: a front of arches, rooms above them, a tower at every corner and in the middle of each side
  const side = (A: Point, B: Point) => { const l = metres([A, B]), bays = Math.round(l / 6), ux = (B[0] - A[0]) / l, un = (B[1] - A[1]) / l, p = (s: number, o: number): Point => [A[0] + ux * s - un * o, A[1] + un * s + ux * o], psi = datan2(-ux, un), out = datan2(-un, -ux);
    for (let i = 0; i < bays; i++) { const s0 = l * i / bays, s1 = l * (i + 1) / bays, m = p((s0 + s1) / 2, 0.4), foot = t.height(...m) - 0.2; if (k.clearOf(m[0], -m[1]) < 3) continue; t.arch(m[0], m[1], out, s1 - s0 + 0.02, 5.4, 0.9, 1.95, 2.9, { earth: 'ochre', seed: 0.31, foot, pointed: true, solid: true });
      if (i % 2 === 0) { const e1 = Math.min(l, l * (i + 2) / bays), front = [p(s0, 0), p(e1, 0)], rear = [p(e1, 5.5), p(s0, 5.5)], L = e1 - s0, high = 4.6, body = { corners: [...front, ...rear], foot: foot + 5.3, high, earth: 'ochre' as const, seed: 0.31 + 0.03 * rng.next(), lean: 0.015, swell: 0, rim: 0.8, hangs: true, solid: false, joined: true, framed: true, band: [i % 4 ? 1 : 0, 4.0] as const, holes: [0.18, 0.5, 0.82].map((f, q) => ({ side: 0, at: L * f, up: 0.8, what: q === 1 ? 'win_twin' as const : 'win_shutter' as const, paint: (i % 4 ? 'blue' : 'green') as Paint })) }; t.body(body);
        for (let q = 0, c = Math.round(L / 1.5); q < c; q++) { const o = t.on(body, body.foot, 0, L * (q + 0.5) / c, high, -0.17); t.piece('merlon_step', o.x, o.n, body.foot + high - 0.04, o.yaw, { earth: 'ochre', wide: L / c / 1.08 }); } const w = p(s0, 5.4), z = p(e1, 5.4), w2 = p(s0, 9), z2 = p(e1, 9); t.body({ corners: [w, z, z2, w2], foot, high: 10.6, earth: 'sand', seed: rng.next(), joined: true, rim: 0.7, solid: false });
        const o = t.on(body, body.foot, 0, L / 2, high - 0.7, -1); d.watch.push({ x: o.x, n: o.n, y: body.foot + high - 0.8, yaw: o.yaw, many: 5 }); if (rng.chance(0.6)) { const r = t.on(body, body.foot, 0, L * rng.pick([0.34, 0.66]), 2.8, 0.12); t.piece(rng.pick(['rug_a', 'rug_b', 'rug_c']), r.x, r.n, body.foot + high, r.yaw, { size: 1.15 }); } if (i % 4 === 0) { const r = p((s0 + e1) / 2, 0.4); t.piece('banner', r[0], r[1], body.foot + high - 0.3, out, { paint: rng.pick(['red', 'saffron', 'blue', 'green'] as const) }); } } }
    void psi; };
  const c = [at(wide, -long), at(wide, long), at(-wide, long), at(-wide, -long)] as const; side(c[1], c[0]); side(c[2], c[1]); side(c[3], c[2]); side(at(wide - 24, -long), c[3]); for (const p of [...c.slice(1), at(wide, 0), at(-wide, 0)]) b.tower(p[0], p[1], yaw, 10, [15, 8], { earth: 'ochre', paint: 'blue', edge: 'step', framed: true, beams: true, bands: [0, 2], foot: t.height(p[0], p[1]) - 0.3 });
  // the great tower, behind the finish and a little to the right; its lamp is the first thing one saw of the town
  const T = at(-14, 104), top = b.tower(T[0], T[1], yaw, 18, [21, 17, 13, 10], { earth: 'rose', paint: 'blue', edge: 'step', framed: true, beams: true, bands: [0, 1, 3, 2], foot: t.height(...T) - 0.4, step: 0.7, windows: ['win_grille', 'win_twin'] }); t.piece('beacon', T[0], T[1], top + 0.1, yaw); for (const [a, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { const p = t.turned(T[0], T[1], yaw, a * 7.6, f * 7.6); t.piece('banner', p[0], p[1], t.height(...T) + 20, yaw, { paint: a * f > 0 ? 'red' : 'saffron', size: 1.25 }); }
  // where one drives: low walls with carpets over them, everybody behind them, and long flags
  for (const e of [-1, 1]) { for (let s = 2972; s < LONG + 96; s += 2.46) { const p = d.at(s, e, room(s, e)); t.piece('bench', p.x, p.n, null, p.yaw + Math.PI, { wide: 1.02, earth: 'ochre' }); } for (let s = 2970; s < LONG + 96; s += 4) { const p = d.at(s, e, room(s, e)), q = d.at(s + 4, e, room(s + 4, e)); k.out.segment(p.x, -p.n, q.x, -q.n, 0.33, t.height(p.x, p.n) + 0.75, Hit.Building); }
    for (let s = 2976, i = 0; s < LONG + 90; s += 13, i++) { const p = d.at(s, e, room(s, e) + 0.9); t.piece('banner', p.x, p.n, null, p.psi + (e > 0 ? Math.PI : 0), { paint: (['red', 'saffron', 'blue', 'cream', 'green'] as const)[(i + (e > 0 ? 2 : 0)) % 5] }); }
    // on the left, the outside of the bend, a car can drive them up to 26 m along the bank: there they end so far before the steps that nobody lands among those on them
    for (let i = 0; i < 7; i++) { const long = e < 0 ? 18.5 : 24, s = 2974 + i * long, to = Math.min(s + long - 3, 3129); d.people(e, s, to, room(s + 10, e) + 1.2, Math.round((to - s) * 32 / 21), false); }
    // before the finish they stand on steps, four rows of them, one above the other, right beside the road
    for (let s = 3130; s < LONG + 44; s += 11) for (let q = 0; q < 4; q++) { const y0 = q * 0.5, us = [s, s + 11], front = us.map(u => d.line(u, e, 0.62 + q * 0.95)), rear = us.map(u => d.line(u, e, 0.62 + q * 0.95 + 1.1)); if (e > 0) front.reverse(); else rear.reverse(); const foot = Math.min(...[...front, ...rear].map(([x, n]) => t.height(x, n))); if (q) t.body({ corners: [...front, ...rear], foot, high: y0 + 0.05, earth: 'ochre', seed: 0.31 + 0.01 * q, rim: 0, joined: true, solid: false, lean: 0, swell: 0 }); const a = d.line(s + 0.6, e, 1.15 + q * 0.95), c = d.line(s + 10.4, e, 1.15 + q * 0.95), g = d.at(s + 5.5, e, room(s, e)); k.props.push({ type: 'crowd', x: a[0], y: foot + y0 + 0.05, z: -a[1], yaw: g.yaw, s: s + 5.5, d: e * 12, floor: foot + y0 + 0.05, n: 11, path: [a[0], 0, -a[1], c[0], 0, -c[1]], seed: rng.int(0, 65535) }); } }
  for (let s = 3118; s < LONG + 40; s += 9) { const a = d.at(s, -1, room(s, -1) + 0.9), z = d.at(s, 1, room(s, 1) + 0.9), l = metres([[a.x, a.n], [z.x, z.n]]), p = k.at(s, 0); if (Math.abs(s - LONG) > 3) t.piece('bunting', (a.x + z.x) / 2, (a.n + z.n) / 2, p.y + 7.6, datan2(-(z.n - a.n), z.x - a.x) * -1, { wide: l, high: 2.0, long: 1 }); }
  // the evening market: stalls in lanes, tents, fires, tea; a fountain in the bend; palms
  const free = (p: Point, r: number) => k.clearOf(p[0], -p[1]) > 12 + r && Math.abs(p[0] - T[0]) + Math.abs(p[1] - T[1]) > 17, put = (what: string, p: Point, turn: number, r: number, o: { paint?: Paint; size?: number } = {}) => { t.piece(what, p[0], p[1], null, turn, o); if (r > 0.4) t.solid(p[0], p[1], r, 1.2); };
  { const p = at(22, 20); put('fountain', p, 0.3, 3.4, { paint: 'turquoise', size: 1.5 }); for (let i = 0; i < 6; i++) { const q: Point = [p[0] + dcos(i * 1.047) * 9.5, p[1] + dsin(i * 1.047) * 9.5]; put(rng.pick(['palm_a', 'palm_b']), q, i, 0.3, { size: 1.1 }); } }
  for (let f = -long + 26; f < long - 14; f += 8.5) for (let a = -wide + 13; a < wide - 10; a += 10.5) { const p = at(a + rng.range(-1, 1), f + rng.range(-1, 1)); if (!free(p, 3) || Math.abs(a - 22) < 14 && Math.abs(f - 20) < 14) continue; const what = rng.pick(['stall', 'stall_spice', 'stall_lamps', 'stall_tea', 'tent', 'tea', 'fire', 'stall_slippers', 'palm_a', 'camel', 'rug_pile', 'cart', '', '']); if (!what) continue; put(what, p, yaw + (a > 0 ? Math.PI / 2 : -Math.PI / 2) + rng.range(-0.3, 0.3), what === 'palm_a' ? 0.3 : 1.2, { paint: rng.pick(MARKET.cloths) });
    if (/^stall|tea|fire|tent/.test(what) && rng.chance(0.7)) { const q = t.turned(p[0], p[1], yaw, rng.range(-2, 2), 2.6), z = -q[1]; k.props.push({ type: 'crowd', x: q[0], y: t.height(q[0], q[1]), z, yaw: rng.range(0, 6.28), s: 3100, d: 60, n: rng.int(2, 5), path: [q[0] - 1.4, 0, z, q[0] + 1.4, 0, z], seed: rng.int(0, 65535) }); } }
}

/** what one sees over the roofs, so that one always knows where one is and how far it still is: towers and domes, each once */
const LANDMARKS: readonly (readonly [x: number, n: number, wide: number, tiers: readonly number[], earth: Earth, dome: number])[] = [[-62, 190, 6.5, [16, 9], 'ochre', 0], [78, 250, 7, [14, 8, 6], 'straw', 0], [-46, 372, 12, [11], 'chalk', 0.62], [66, 520, 6, [18, 9], 'rose', 0], [-60, 700, 7, [13, 9, 6], 'straw', 0], [-150, 720, 11, [10], 'ochre', 0.55], [-262, 760, 6.4, [17, 8], 'red', 0], [-300, 935, 7, [14, 10], 'rose', 0],
  [-60, 955, 6, [15, 8], 'red', 0], [118, 1300, 6.4, [16, 9], 'red', 0], [262, 1330, 7, [14, 9, 6], 'ochre', 0], [390, 1290, 12, [10], 'brown', 0.5], [405, 1470, 6.4, [17, 9], 'chalk', 0], [255, 1640, 7, [13, 8], 'straw', 0], [440, 1600, 11, [11], 'chalk', 0.6],
  [268, 1440, 9, [9], 'chalk', 0.62], [236, 1500, 6, [15, 8], 'ochre', 0], [252, 1560, 8, [8], 'blue', 0.55]];
function skyline(d: Dresser): void {
  const { k, t, b } = d, { rng } = k; for (const [x, n, w, tiers, earth, dome] of LANDMARKS) { if (k.clearOf(x, -n) < 9 + w) continue; const top = b.tower(x, n, rng.range(-0.3, 0.3), w, tiers, { earth, paint: rng.pick(['blue', 'green', 'turquoise'] as const), edge: dome ? 'round' : 'step', framed: true, beams: !dome, bands: [0, 3, 1], solid: false, windows: ['win_grille', 'win_small'] }); d.taken([[x, n], [x + 0.1, n]], w * 0.6); if (dome) t.dome(x, n, top - 0.8, w * 0.86, dome, earth, rng.next()); else if (rng.chance(0.6)) t.piece('banner', x, n, top - 0.7, rng.range(0, 6.28), { paint: rng.pick(['red', 'saffron', 'blue'] as const) }); }
}
/** and the rest of the town: roof after roof, as far as the wall. Near the streets there is washing on them, and palms in the yards between */
function roofs(d: Dresser): void {
  const { k, t } = d, { rng } = k; for (let x = -400; x < 900; x += 13) for (let n = 84; n < 1985; n += 13) { const X = x + rng.range(-2, 2), Y = n + rng.range(-2, 2), turn = rng.range(-0.25, 0.25), w = rng.range(9.5, 13.5), l = rng.range(9.5, 13.5), high = rng.pick([3.9, 4.6, 6.4, 7.2]), go = rng.next(), far = k.clearOf(X, -Y); if (far < 15 || outside(X, Y) > -9 || d.isTaken(X, Y) || go < 0.1 || far > 120 && go < 0.6) continue;
    const c = (a: number, b: number): Point => { const [p, q] = t.turned(X, Y, turn, a * w / 2, b * l / 2); return [p, q]; }, q = Y < 560 ? MARKET : X < -120 ? WALL : Y < 1420 && X > 150 ? POTTERS : Y > 1420 ? ROOFS : GREEN, earth = rng.pick(q.earths), low = t.body({ corners: [c(1, 1), c(-1, 1), c(-1, -1), c(1, -1)], high, earth, seed: rng.next(), rim: 0.7, solid: false, swell: 0, lean: 0.03, round: 0.4 });
    if (far > 75) continue; if (rng.chance(0.25)) { const e = (a: number, b: number): Point => { const [p, r] = t.turned(X, Y, turn, a * w * 0.24 + 1, b * l * 0.24); return [p, r]; }; t.body({ corners: [e(1, 1), e(-1, 1), e(-1, -1), e(1, -1)], foot: low + high - 0.75, high: 3.1, earth, seed: rng.next(), rim: 0.5, solid: false, swell: 0, round: 0.3 }); } else if (rng.chance(0.34)) t.piece('washing', X, Y, low + high - 0.7, rng.range(0, 6.28)); if (rng.chance(0.2)) t.piece(rng.pick(['palm_a', 'palm_b']), X + w / 2 + 1, Y + 1, null, rng.range(0, 6.28), { size: rng.range(0.95, 1.25) }); }
}

function dress(k: Kit, when: 'first' | 'last'): void {
  if (when === 'last') { wares(k); return; } const d = new Dresser(k), { t } = d, { rng } = k; for (const e of [-1, 1]) k.take(GATE - 6, LONG + 190, e); // whoever stands here has been put here
  gate(d);
  // ---- streets, one part after the other
  d.row(-1, 82, 494, MARKET, { must: [['tower', 'carved'], null, ['shop', 'bay'], null, null, ['gate'], ['shop'], null, ['tower', 'shop'], null, ['balcony'], null, ['gate'], ['shop'], ['bay'], null, null, ['tower']] }); d.row(1, 82, 494, MARKET, { must: [null, ['shop', 'awning'], ['tower', 'twin'], ['gate'], null, ['shop', 'balcony'], null, ['shop'], ['bay'], null, ['tower'], ['gate'], ['shop'], null, ['tower', 'balcony'], ['shop'], null, ['bay']] }); market(d);
  for (const e of [-1, 1]) d.row(e, 494, 598, { ...MARKET, shops: 0, green: 0.2, life: 0.8 }, { floors: 2, jitter: 0.25, must: [null, ['blank'], ['carved'], null, ['blank']] }); for (let s = 506, i = 0; s < 590; s += rng.range(5, 7.5), i++) d.sail(s, rng.range(5.9, 6.6), rng.pick(['red', 'orange', 'saffron', 'cream'] as const), i % 3 === 2); for (const s of [520, 548, 576]) d.t.piece('lamp_hang', k.at(s, 0).x, -k.at(s, 0).z, k.at(s, 0).y + 6.6, 0, { size: 0.8 });
  d.row(1, 598, 700, WELL, { must: [null, ['tower', 'shop'], ['twin', 'carved'], ['gate'], ['shop'], ['bay'], null, ['tower']], wide: [7, 10] }); d.row(-1, 598, 700, WELL, { floors: 2, wide: [6, 9] }); { d.stand('well', 630, -1, 6.4, { r: 1.25, high: 0.9 }); d.stand('orange_tree', 641, -1, 7.4, { size: 1.8, r: 0.4, high: 3 }); d.stand('jars', 621, -1, 4.8); d.stand('donkey', 652, -1, 5.4, { turn: 0.6, paint: 'blue', r: 0.7 }); d.stand('tea', 626, 1, 7.6, { r: 0.8 }); d.stand('tea', 634, 1, 8.9, { r: 0.8 }); d.stand('stall', 645, 1, 9.4, { paint: 'turquoise', r: 1.3 }); d.stand('stall_tea', 616, 1, 6.6, { paint: 'green', r: 1.2 }); d.stand('palm_a', 655, 1, 8.4, { r: 0.3, high: 6 }); d.stand('palm_b', 621, 1, 8.8, { r: 0.3, high: 5 }); d.people(1, 624, 656, 4.6, 30); }
  d.row(-1, 700, 803, WALL); d.row(1, 700, 1212, WALL, { must: [null, ['gate'], null, null, ['tower'], null, null, ['gate'], ['balcony'], null, null, ['tower', 'carved'], null, ['gate'], ['twin'], null, null, ['bay'], ['tower'], null, ['gate'], null, null, ['tower']] }); parapet(d, -1, RAMPART[0] - 8, RAMPART[1] + 10, 'ochre', ['red', 'saffron', 'blue']); desert(d); for (const s of [868, 1012]) { const p = d.at(s, 1, room(s, 1)); void p; }
  d.row(-1, 1184, 1228, { ...WALL, floors: [2, 3] }, { must: [['tower', 'twin'], null, ['gate']] }); d.people(-1, 1168, 1192, 4.4, 20); for (const e of [-1, 1]) arcade(d, e, 1228, 1410); d.row(1, 1212, 1228, ARCADES); d.row(-1, 1410, 1482, ARCADES, { wide: [6, 9] }); d.row(1, 1410, 1482, ARCADES, { must: [null, ['twin', 'carved'], ['tower'], null] }); d.people(1, 1436, 1454, 3.9, 12); for (let s = 1240; s < 1404; s += 27) d.bunting(s, 7.6);
  for (const e of [-1, 1]) d.row(e, 1482, 1556, { ...ARCADES, earths: ['rose', 'red'], shops: 0 }, { floors: 2, jitter: 0.25, must: [['blank'], ['carved']] }); d.span(1488, 1497, 5.5, 'rose', ARCADES); d.span(1514, 1521, 5.6, 'red', ARCADES); d.span(1536, 1546, 5.5, 'rose', ARCADES);
  garden(d); for (const e of [-1, 1]) d.row(e, 1994, 2062, GREEN); d.row(-1, 2062, 2270, DYERS, { must: [null, ['gate'], ['twin'], null, ['tower'], null, null, ['gate']] }); d.row(1, 2062, 2270, DYERS, { must: [['tower'], null, ['gate'], null, ['twin'], null, ['tower', 'shop']] }); dyers(d);
  d.row(-1, 2270, 2394, POTTERS, { must: [null, ['shop'], ['gate'], null, ['carved']] }); d.row(1, 2270, 2394, POTTERS, { must: [['gate'], null, ['shop'], ['tower'], null, ['gate']] }); potters(d);
  for (const e of [-1, 1]) { d.row(e, 2394, 2492, BLUE, { jitter: 0.3, floors: 2, must: [['carved'], ['blank'], null, ['carved']] }); for (let s = 2402; s < 2480; s += rng.range(3, 7)) { const p = d.at(s, e, 0.86); t.piece('plant', p.x, p.n, null, rng.range(0, 6.28), { paint: rng.pick(['pink', 'orange', 'cream'] as const), size: 0.8 }); } } for (let s = 2404; s < 2482; s += 12) d.bunting(s, 6.6);
  d.row(1, 2492, 2816, ROOFS, { must: [null, ['gate'], null, ['tower'], null, ['balcony'], null, ['gate'], ['twin'], null, ['tower'], ['gate']] }); d.row(-1, 2492, 2560, ROOFS); parapet(d, -1, 2560, 2712, 'straw', ['green', 'cream', 'red']); d.row(-1, 2712, 2816, ROOFS, { must: [null, ['tower'], null, ['gate'], null, ['twin']] }); d.people(-1, 2758, 2782, 3.8, 18); d.taken([d.line(2590, -1, 22), d.line(2690, -1, 22)], 16);
  for (const e of [-1, 1]) d.row(e, 2816, 2926, { ...ROOFS, earths: ['brown', 'red', 'ochre'], shops: 0 }, { jitter: 0.25, floors: 2, must: [['blank'], null, ['blank'], ['carved']] }); for (const [a, b] of [[2826, 2835], [2850, 2857], [2872, 2882], [2898, 2912]] as const) d.span(a, b, 5.5, 'brown', ROOFS);
  square(d); skyline(d); roofs(d);
  // nobody gets out, whatever stands there: a wall nobody sees, behind the fronts
  for (const e of [-1, 1]) for (let s = GATE + 4; s < 2930; s += 5) { const a = d.line(s, e, 0.75), c = d.line(s + 5, e, 0.75); k.out.segment(a[0], -a[1], c[0], -c[1], 0.3, Math.max(t.height(...a), t.height(...c)) + 3, Hit.Building); }
  // whoever sells something stands behind it
  for (const o of d.b.doors) if (rng.chance(o.what.startsWith('shop') ? 0.85 : o.what === 'door_open' ? 0.5 : 0)) { const inside = o.what.startsWith('shop') ? 1.02 : 0.42, x = o.x + dsin(o.yaw) * inside, n = o.n - dcos(o.yaw) * inside; d.watch.push({ x, n, y: o.foot, yaw: o.yaw, many: 1 }); }
  void [ALLEYS, GREAT]; d.lookers(); kerbs(k, t); t.done(k.rng);
}

const PALM = [sp('thorn_scrub_01', 1, 0.6, 1.2, 0, 0.69, 0.04)];
export const medina: Later = {
  params: {
    tarmac: false, snow: false, surface: Surface.Dirt, half: [3.1, 3.1], grip: 7.2, topSpeed: 40, maxGrade: 0.1, ditch: 0, cutSlope: 0.6, fillSlope: 0.5,
    rough: 0.18, wild: 0.1, wet: 0, puddles: 0, steepest: 0.7, droplets: 0, dropStrength: 0, forest: 0, density: 0.001, jumps: 0,
    like: 'terra', sections: () => ({ tech: 1 }), setPieces: ['tech'], lively: 0, steepWant: 0, crests: 0.6, relief: 20, rolling: 0.02, kmh: [70, 70], apart: 14,
    bend: [0, 1, 0, 1], aside: 0, wide: 0, fall: 0, knolls: [0, 1], pull: 0, smooth: 0, fine: [0, 97], gullies: 0, bumpy: 0, bluff: 0, burns: 0,
    block: 400, edge: [60, 0.2], treeline: () => 1e6, skirts: 0, lush: 0, stones: 0, homes: 0, onward: 0.68,
  },
  species: { spruce: [], pine: [], broad: [], young: [], open: [], skirt: [], bush: PALM, fern: [], heath: [], stump: [], log: [], stick: [], rock: [sp('boulder_ochre_01', 1, 0.4, 1, 0.55, 0.53, 0.25)] },
  roads: [{ id: 'medina-1', name: 'The Mud City', look: 'medina_gold', seed: 71, length: LONG, difficulty: 0.5 }],
  looks: ['medina_gold'], names: [['The'], ['Mud City']], gap: ' ', sheer: 'exact', land, wood: () => 0,
  drawn: { route: () => ground().route, leads: true, half, crests: () => [], splits: () => [Math.round(LONG / 3), Math.round(LONG * 2 / 3)], names: () => PARTS.map(([s, name]): [number, string] => [s, name]), track: () => false, park: () => false, firm: true, town: outside, water },
  dress,
};
