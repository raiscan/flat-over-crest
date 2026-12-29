import { Hit, type HitKind, type PropPlacement } from '../../contracts.ts';
import type { Rng } from '../../shared/rng.ts';
import { datan2, dcos, dsin } from '../dmath.ts';
import type { Kit } from '../props.ts';

/**
 * A town of mud: thick walls that lean in a little, with round corners and real holes for doors and windows. The generator says where walls and holes are ('earth'), and which pieces of the kit stand, hang and sit in them ('set:<piece>',
 * assets/props/medina.glb); src/gfx/desert/city.ts makes shapes out of it. The map is x to the east and n to the north; `yaw` as everywhere: 0 looks north, positive turns left.
 */
export const EARTHS = ['straw', 'sand', 'ochre', 'rose', 'red', 'brown', 'chalk', 'blue'] as const;
export type Earth = (typeof EARTHS)[number];
export const PAINTS = ['wood', 'blue', 'turquoise', 'green', 'red', 'ochre', 'indigo', 'cream', 'pink', 'orange', 'purple', 'saffron'] as const;
export type Paint = (typeof PAINTS)[number];
/** what sits in a hole in a wall, and how wide and high the hole is (art/place_medina/things.py) */
export const OPENINGS = {
  door_carved: [2.1, 2.75], door_plank: [1.45, 2.25], door_open: [1.5, 2.4], gate_big: [3.4, 3.9], shop: [3.2, 2.5], shop_pots: [3.2, 2.5], shop_cloth: [3.2, 2.5],
  win_small: [0.8, 0.95], win_grille: [1.05, 1.4], win_shutter: [1.05, 1.4], win_closed: [1.05, 1.4], win_twin: [2, 1.7], vent: [1.3, 1],
} as const satisfies Record<string, readonly [wide: number, high: number]>;
export type Opening = keyof typeof OPENINGS;
export type Point = readonly [x: number, n: number];

export interface Hole { /** the side of the house, counted from its first corner */ side: number; /** metres from the corner where the side begins to the middle of the hole */ at: number; /** metres above the foot of the wall */ up: number; what: Opening; paint?: Paint }
/** one body of a house. A house is made of two or three of them */
export interface Body {
  /** its corners, so that whoever stands outside sees each side run from left to right */ corners: readonly Point[]; high: number;
  /** its foot, above the sea; without it the lowest ground at its corners */ foot?: number;
  earth: Earth; seed: number;
  /** how far it leans in for every metre of height, and how much its foot swells */ lean?: number; swell?: number;
  /** the wall round the roof, and how round the corners are */ rim?: number; round?: number;
  /** 0 smoothed, 1 drawn with the fingers */ hand?: 0 | 1;
  /** washed with lime from the foot up to here, white or blue */ lime?: number; blue?: boolean;
  /** a band of relief: which of four, and how high its top lies */ band?: readonly [which: number, top: number];
  /** sides nobody sees */ hidden?: readonly number[]; /** houses stand against it left and right: those two sides are upright, and the joints dark. Its corners are then the front from left to right, and the back again */ joined?: boolean; /** it hangs over the street: one sees it from below */ hangs?: boolean;
  holes?: readonly Hole[]; /** lime round its windows and doors */ framed?: boolean; solid?: boolean;
}
/** where the wall is at some height: it leans in, and its foot swells */
export const lean = (v: number, slope: number, swell: number): number => slope * v + (v > 0 ? swell * v / (v + 0.35) : 0);

/** the town is handed on, and drawn, in squares so many metres wide */
export const SQUARE_SIDE = 56;
/** numbers of a piece of the kit: x, y, z (from the place of the prop), yaw, size across, up and along, paint, earth (+ 8 with lime round it) */
export const SET = 9;

export class Town {
  private chunks = new Map<string, number[]>(); private sets = new Map<string, number[]>();
  constructor(readonly k: Kit) {}
  private chunk(x: number, n: number): number[] { const key = `${Math.floor(x / SQUARE_SIDE)},${Math.floor(n / SQUARE_SIDE)}`; let list = this.chunks.get(key); if (!list) this.chunks.set(key, list = []); return list; }
  height(x: number, n: number): number { return this.k.ground.height(x, -n); }

  /** one body; what comes back is the height of its foot */
  body(b: Body): number {
    const { corners: c, high } = b, low = b.foot ?? Math.min(...c.map(([x, n]) => this.height(x, n))), slope = b.lean ?? 0.04, swell = b.swell ?? 0.1, rim = b.rim ?? 0.75, holes = b.holes ?? [];
    const mx = c.reduce((a, p) => a + p[0], 0) / c.length, mn = c.reduce((a, p) => a + p[1], 0) / c.length;
    this.chunk(mx, mn).push(0, c.length, ...c.flatMap(([x, n]) => [x, -n]), low, high, slope, swell, rim, b.round ?? (b.joined ? 0.24 : 0.26 + slope * high), b.hand ?? 0, EARTHS.indexOf(b.earth), b.seed, b.lime ?? 0, b.blue ? 1 : 0, b.band?.[0] ?? -1, b.band?.[1] ?? 0, b.joined ? 1 : 0, b.hangs ? 1 : 0, ...c.map((_, i) => b.hidden?.includes(i) ? 1 : 0), holes.length, ...holes.flatMap(h => [h.side, h.at, h.up, ...OPENINGS[h.what]]));
    for (const h of holes) { const p = this.on(b, low, h.side, h.at, h.up + Math.min(0.8, OPENINGS[h.what][1] / 2)); this.piece(h.what, p.x, p.n, low + h.up, p.yaw, { paint: h.paint, earth: b.earth, lime: b.framed }); }
    if (b.solid ?? !b.hangs) { for (let i = 0; i < c.length; i++) { const [ax, an] = c[i]!, [bx, bn] = c[(i + 1) % c.length]!, dx = bx - ax, dn = bn - an, l = Math.sqrt(dx * dx + dn * dn); if (l < 0.5 || b.hidden?.includes(i) || b.joined && (i === c.length - 1 || i >= c.length / 2)) continue; const ox = -dn / l * 0.3, on = dx / l * 0.3; this.k.out.segment(ax + ox, -(an + on), bx + ox, -(bn + on), 0.3, low + high, Hit.Building); } }
    this.k.zones.push({ x: mx, z: -mn, r: Math.max(...c.map(([x, n]) => Math.sqrt((x - mx) ** 2 + (n - mn) ** 2))) + 1 }); return low;
  }
  /** a place on a side of a body: in the plane of the wall, looking out of it */
  on(b: Pick<Body, 'corners' | 'lean' | 'swell'>, _low: number, side: number, at: number, up: number, out = 0): { x: number; n: number; yaw: number } {
    const [ax, an] = b.corners[side]!, [bx, bn] = b.corners[(side + 1) % b.corners.length]!, dx = bx - ax, dn = bn - an, l = Math.sqrt(dx * dx + dn * dn), ox = dn / l, on = -dx / l, d = out - lean(up, b.lean ?? 0.04, b.swell ?? 0.1);
    return { x: ax + dx / l * at + ox * d, n: an + dn / l * at + on * d, yaw: datan2(-ox, on) };
  }
  /** a wall with an arch in it: its middle, along which way one goes through, how wide and high it is, how thick, half its opening, how high the opening's shoulders are */
  arch(x: number, n: number, yaw: number, wide: number, high: number, thick: number, half: number, shoulder: number, o: { earth: Earth; seed: number; foot?: number; pointed?: boolean; band?: number; solid?: boolean }): void {
    const low = o.foot ?? this.height(x, n) - 0.2; this.chunk(x, n).push(1, x, -n, low, yaw, wide, high, thick, half, shoulder, EARTHS.indexOf(o.earth), o.seed, o.pointed ? 1 : 0, o.band ?? -1);
    if (o.solid) { const t = (wide / 2 - half) / 2; for (const e of [-1, 1]) { const a = this.turned(x, n, yaw, e * (half + t), -Math.max(0.01, thick / 2 - t)), b = this.turned(x, n, yaw, e * (half + t), Math.max(0.01, thick / 2 - t)); this.k.out.segment(a[0], -a[1], b[0], -b[1], t, low + high, Hit.Building); } }
  }
  turned(x: number, n: number, yaw: number, a: number, b: number): [number, number] { const c = dcos(yaw), s = dsin(yaw); return [x + a * c - b * s, n + a * s + b * c]; }
  /** half a ball on a roof: `flat` = how high for its width */
  dome(x: number, n: number, foot: number, wide: number, flat: number, earth: Earth, seed: number): void { this.chunk(x, n).push(2, x, -n, foot, wide / 2, wide * flat, EARTHS.indexOf(earth), seed); }
  /** steps along a wall, up to `high`: their lower end, which way they climb, how wide, how long */
  stairs(x: number, n: number, yaw: number, wide: number, long: number, high: number, earth: Earth, seed: number, solid = true): void {
    const low = this.height(x, n); this.chunk(x, n).push(3, x, -n, low, yaw, wide, long, high, EARTHS.indexOf(earth), seed);
    if (solid) { const a = this.turned(x, n, yaw, 0, 0.5), b = this.turned(x, n, yaw, 0, long); this.k.out.segment(a[0], -a[1], b[0], -b[1], wide / 2, low + high, Hit.Building); }
  }
  /** a piece of the kit; y above the sea, or on the ground without it */
  piece(what: string, x: number, n: number, y: number | null, yaw: number, o: { size?: number; wide?: number; high?: number; long?: number; paint?: Paint | number; earth?: Earth; lime?: boolean } = {}): void {
    let list = this.sets.get(what); if (!list) this.sets.set(what, list = []); const s = o.size ?? 1, tint = o.paint === undefined ? 0 : typeof o.paint === 'number' ? o.paint : PAINTS.indexOf(o.paint);
    list.push(x, y ?? this.height(x, n), -n, yaw, o.wide ?? s, o.high ?? s, o.long ?? s, tint, (o.earth ? EARTHS.indexOf(o.earth) : 1) + (o.lime ? 8 : 0));
  }
  /** round and solid, for what stands about */
  solid(x: number, n: number, r: number, high: number, what: HitKind = Hit.Building): void { this.k.out.circle(x, -n, r, this.height(x, n) + high, what); }
  done(rng: Rng): void {
    const { props } = this.k;
    for (const path of this.chunks.values()) if (path.length) props.push({ type: 'earth', x: 0, y: 0, z: 0, yaw: 0, s: 0, d: 0, floor: 0, path, seed: rng.int(0, 65535) } satisfies PropPlacement);
    for (const [what, path] of this.sets) props.push({ type: 'set:' + what, x: 0, y: 0, z: 0, yaw: 0, s: 0, d: 0, floor: 0, path, seed: rng.int(0, 65535) } satisfies PropPlacement);
    this.chunks.clear(); this.sets.clear();
  }
}
