import { Hit, Surface, type StageSpec } from '../../contracts.ts';
import { lerp, saturate, smoothstep } from '../../shared/mathx.ts';
import type { Noise2 } from '../../shared/noise.ts';
import { dcos, dsin, datan2 } from '../dmath.ts';
import { sp } from '../kinds.ts';
import type { Later } from '../places.ts';
import type { Kit } from '../props.ts';
import { Town, type Earth, type Paint, type Point } from './earth.ts';
import { Builder, metres, type Plan, type Quarter, type Watcher } from './medina-house.ts';
import { ALLEYS, GARDEN, GATE, LONG, PARTS, RAMPART, SQUARE, edge, ground, half, outside, room } from './medina-map.ts';

/**
 * Dust Run, 8: The Mud City. Through the gate into the market, along the town wall into the low sun, under arcades, through a garden of palms, past dyers and potters and over the roofs; short alleys in between, and
 * after the last one all that room: the great square, the tower, and everybody who has been waiting. Evening, and the walls are gold. The way itself and how wide it is: medina-map.ts; how a house is made: medina-house.ts
 */
function land(_: StageSpec, N: Noise2, M: Noise2): (u: number, v: number) => number {
  return (x, z) => {
    const n = -z, { far, high } = ground().read(x, z), out = outside(x, n), town = high + 0.18 * smoothstep(5, 20, far) * M.at(x / 21, n / 21); if (out < 0.5) return town;
    // before the wall it is level for a while, then the dunes begin
    const long = Math.sqrt(N.at(x / 190 + 0.6 * M.at(x / 420, n / 420) + 20, n / 480) ** 2 + 0.008), sand = 19.6 + 0.4 * M.at(x / 37, n / 37) + (15 * (1 - saturate(long * 1.5)) ** 2 + 3 * N.at(x / 300, n / 300)) * smoothstep(50, 330, out) * smoothstep(30, 190, far); return lerp(lerp(town, 20, smoothstep(-20, 10, GATE - n) * smoothstep(90, 30, Math.abs(x))), sand, smoothstep(0.5, 15, out) * smoothstep(12, 30, far));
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
const BLUE: Quarter = { ...MARKET, earths: ['chalk', 'chalk', 'straw'], paints: ['blue', 'indigo', 'turquoise'], cloths: ['blue', 'cream', 'indigo'], floors: [2, 2, 3], edges: ['plain', 'round'], lime: 1, blue: true, framed: 1, shops: 0, bands: 0, life: 0.9, green: 0.3 };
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
  lookers(): void { const { k, rng } = this; for (const w of this.watch) { const p = { x: w.x, z: -w.n }, c = dcos(w.yaw), s = dsin(w.yaw), many = rng.pick([1, 1, 2, 3]); k.props.push({ type: 'crowd', x: p.x, y: w.y, z: p.z, yaw: w.yaw, s: 0, d: 30, floor: w.y, n: many, path: [p.x - c * 0.8, w.y, p.z + s * 0.8, p.x + c * 0.8, w.y, p.z - s * 0.8], seed: rng.int(0, 65535) }); } }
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

function dress(k: Kit, when: 'first' | 'last'): void {
  if (when === 'last') return; const d = new Dresser(k), { t, b, watch } = d, { rng, at } = k; for (const e of [-1, 1]) k.take(GATE - 6, LONG + 190, e); // whoever stands here has been put here
  void b;
  // ---- streets, one part after the other
  d.row(-1, 82, 494, MARKET, { must: [['tower', 'carved'], null, ['shop', 'bay'], null, null, ['gate'], ['shop'], null, ['tower', 'shop'], null, ['balcony'], null, ['gate']] }); d.row(1, 82, 494, MARKET, { must: [null, ['shop', 'awning'], ['tower', 'twin'], ['gate'], null, ['shop', 'balcony'], null, ['shop'], ['bay'], null, ['tower'], ['gate'], ['shop']] });
  for (const e of [-1, 1]) d.row(e, 494, 598, { ...MARKET, shops: 0, green: 0.2, life: 0.8 }, { floors: 2, jitter: 0.25, must: [null, ['blank'], ['carved'], null, ['blank']] });
  d.row(1, 598, 700, WELL, { must: [null, ['tower', 'shop'], ['twin', 'carved'], ['gate'], ['shop', 'awning'], ['bay'], null, ['tower']], wide: [7, 10] }); d.row(-1, 598, 700, WELL, { floors: 2, wide: [6, 9] });
  d.row(-1, 700, 803, WALL); d.row(1, 700, 1212, WALL, { must: [null, ['gate'], null, null, ['tower'], ['stairs'], null, ['gate'], ['balcony'], null, null, ['tower', 'carved'], null, ['gate'], ['twin'], null, null, ['bay'], ['tower'], null, ['gate']] });
  d.row(-1, 1182, 1228, { ...WALL, floors: [2, 3] }, { must: [['tower', 'twin'], null, ['gate']] }); d.row(1, 1212, 1230, ARCADES); d.row(-1, 1410, 1482, ARCADES, { wide: [6, 9] }); d.row(1, 1410, 1482, ARCADES, { must: [null, ['twin', 'carved'], ['tower'], null] });
  for (const e of [-1, 1]) d.row(e, 1482, 1556, { ...ARCADES, earths: ['rose', 'red'], shops: 0 }, { floors: 2, jitter: 0.25, must: [['blank'], ['carved']] });
  for (const e of [-1, 1]) d.row(e, 1994, 2062, GREEN); d.row(-1, 2062, 2270, DYERS, { must: [null, ['gate'], ['twin'], null, ['tower'], null, ['stairs'], null, ['gate']] }); d.row(1, 2062, 2270, DYERS, { must: [['tower'], null, ['gate'], null, ['twin'], null, ['tower', 'shop']] });
  d.row(-1, 2270, 2394, POTTERS, { must: [null, ['shop'], ['gate'], null, ['carved']] }); d.row(1, 2270, 2394, POTTERS, { must: [['gate'], null, ['shop'], ['tower'], null, ['gate']] });
  for (const e of [-1, 1]) d.row(e, 2394, 2492, BLUE, { jitter: 0.3, floors: 2, must: [['carved'], ['blank'], null, ['carved']] });
  d.row(1, 2492, 2816, ROOFS, { must: [null, ['gate'], null, ['tower'], null, ['balcony'], null, ['gate'], ['twin'], null, ['tower'], ['gate']] }); d.row(-1, 2492, 2560, ROOFS); d.row(-1, 2712, 2816, ROOFS, { must: [null, ['tower'], null, ['gate'], null, ['twin']] });
  for (const e of [-1, 1]) d.row(e, 2816, 2924, { ...ROOFS, earths: ['brown', 'red', 'ochre'], shops: 0 }, { jitter: 0.25, floors: 2, must: [['blank'], null, ['blank'], ['carved']] });
  // nobody gets out, whatever stands there: a wall nobody sees, behind the fronts
  for (const e of [-1, 1]) for (let s = GATE + 4; s < 2930; s += 5) { const a = d.line(s, e, 0.75), c = d.line(s + 5, e, 0.75); k.out.segment(a[0], -a[1], c[0], -c[1], 0.3, Math.max(t.height(...a), t.height(...c)) + 3, Hit.Building); }
  void [edge, ALLEYS, GARDEN, RAMPART, SQUARE, GREAT, at, rng, watch]; d.lookers(); t.done(k.rng);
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
  drawn: { route: () => ground().route, leads: true, half, crests: () => [], splits: () => [Math.round(LONG / 3), Math.round(LONG * 2 / 3)], names: () => PARTS.map(([s, name]): [number, string] => [s, name]), track: () => false, park: () => false, firm: true, town: outside },
  dress,
};
