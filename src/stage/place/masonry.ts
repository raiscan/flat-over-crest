import { Hit, type PropPlacement } from '../../contracts.ts';
import { datan2, dcos, dsin } from '../dmath.ts';
import type { Kit } from '../props.ts';

/** what one piece of a building is: a box, a roof with two sides (its ridge runs along the length), a roof with four, a round tower, a cone, a wedge that rises towards its front, half a ball, a piece of wall with a round opening one can go through, a leaf of a palm that
 *  grows out of its zero, up and over, and a cloth that hangs between two sides, `high` deep in the middle */
export type Shape = 'box' | 'gable' | 'hip' | 'round' | 'cone' | 'wedge' | 'dome' | 'arch' | 'frond' | 'sag' | 'lorry' | 'wheel' | 'marquee';
export const SHAPES: readonly Shape[] = ['box', 'gable', 'hip', 'round', 'cone', 'wedge', 'dome', 'arch', 'frond', 'sag', 'lorry', 'wheel', 'marquee'];
/** half the opening of an arch, and how high its pillars are, for one so wide and so high */
export const archOf = (wide: number, high: number): [half: number, spring: number] => { const o = Math.min(0.39 * wide, 0.8 * high); return [o, Math.max(0.05, 0.9 * high - o)]; };
/** what it is made of; how that looks is in src/gfx/desert/masonry.ts */
export type Stuff = 'plaster' | 'stone' | 'mud' | 'slate' | 'tile' | 'wood' | 'steel' | 'paint' | 'crate' | 'cloth' | 'lamp' | 'concrete' | 'leaf' | 'snow' | 'water' | 'shale' | 'rubber' | 'glass' | 'canvas' | 'alloy' | 'enamel';
export const STUFFS: readonly Stuff[] = ['plaster', 'stone', 'mud', 'slate', 'tile', 'wood', 'steel', 'paint', 'crate', 'cloth', 'lamp', 'concrete', 'leaf', 'snow', 'water', 'shale', 'rubber', 'glass', 'canvas', 'alloy', 'enamel'];
/** rows of windows in its four sides: tall ones with bars, small ones deep in mud, round ones of a ship, large doors of a shed */
export type Windows = 'none' | 'tall' | 'small' | 'round' | 'doors';
export const WINDOWS: readonly Windows[] = ['none', 'tall', 'small', 'round', 'doors'];

export interface Piece { shape?: Shape; stuff: Stuff; /** 0..1: how light or which colour, as the stuff has it */ tone?: number; windows?: Windows; /** metres above the ground there, or with `level` above the zero of the map */ up?: number; level?: boolean; /** the car cannot go through; without it everything lower than half a metre or higher than five is only looked at */ solid?: boolean; /** nobody sees it: something finer stands there to be looked at */ unseen?: boolean }
/** numbers of one place along a bank of snow ('snowbank'): x, z, where its back is (a direction, x and z), and how high lie its foot, its top and the ground behind it */
export const BANK = 7;
/** numbers of one piece in the prop: shape, stuff, windows, tone, x, y, z, yaw, wide, high, long */
export const PIECE = 11;

/**
 * Builds with plain pieces: a château, a ship, a town of mud. The map is x to the east and n to the north; `yaw` as everywhere: 0 looks north, positive turns left; `wide` across, `long` along.
 * All pieces of one square of the map are handed on as one thing ('blocks'), which src/gfx/desert/masonry.ts turns into one shape.
 */
export class Mason {
  private chunks = new Map<string, number[]>();
  constructor(private readonly k: Kit) {}
  /** one piece; what comes back is the height of its foot */
  put(x: number, n: number, yaw: number, wide: number, high: number, long: number, p: Piece): number {
    const { ground, out, zones } = this.k, z = -n, y = p.level ? p.up ?? 0 : ground.height(x, z) + (p.up ?? 0), key = `${Math.floor(x / 150)},${Math.floor(n / 150)}`, list = this.chunks.get(key) ?? []; this.chunks.set(key, list);
    if (!p.unseen) list.push(SHAPES.indexOf(p.shape ?? 'box'), STUFFS.indexOf(p.stuff), WINDOWS.indexOf(p.windows ?? 'none'), p.tone ?? 0.5, x, y, z, yaw, wide, high, long);
    const base = y - ground.height(x, z), solid = p.solid ?? (base < 1.2 && high + base > 0.6); if (!solid) return y;
    const c = dcos(yaw), s = dsin(yaw), at = (a: number, b: number): [number, number] => [x + c * a - s * b, z - s * a - c * b], top = y + high; // a to the right, b forwards
    if (p.shape === 'round' || p.shape === 'cone' || p.shape === 'dome') out.circle(x, z, wide / 2, top, Hit.Building);
    else if (p.shape === 'arch') { const [o] = archOf(wide, high), t = (wide / 2 - o) / 2; for (const e of [-1, 1]) { const l = Math.max(0.01, long / 2 - t), a = at(e * (o + t), -l), b = at(e * (o + t), l); out.segment(a[0], a[1], b[0], b[1], t, top, Hit.Building); } }
    else if (Math.min(wide, long) < 1.6) { const thin = Math.min(wide, long) / 2, half = Math.max(wide, long) / 2 - thin, [a, b] = wide > long ? [at(-half, 0), at(half, 0)] : [at(0, -half), at(0, half)]; out.segment(a[0], a[1], b[0], b[1], thin, top, Hit.Building); }
    else { const t = 0.4, w = wide / 2 - t, l = long / 2 - t, q = [at(-w, -l), at(w, -l), at(w, l), at(-w, l)]; for (let i = 0; i < 4; i++) { const a = q[i]!, b = q[(i + 1) % 4]!; out.segment(a[0], a[1], b[0], b[1], t, top, Hit.Building); } }
    zones.push({ x, z, r: Math.sqrt(wide * wide + long * long) / 2 + 1 }); return y;
  }
  /** a house: walls, and a roof on top */
  house(x: number, n: number, yaw: number, wide: number, high: number, long: number, walls: Piece, roof: { shape: Shape; high: number; stuff: Stuff; tone?: number; over?: number }): void {
    const y = this.put(x, n, yaw, wide, high, long, walls), o = roof.over ?? 0.5; this.put(x, n, yaw, wide + 2 * o, roof.high, long + 2 * o, { shape: roof.shape, stuff: roof.stuff, tone: roof.tone, up: y + high, level: true, solid: false });
  }
  /** a wall along points [x, n], so high and so thick */
  wall(points: readonly (readonly [number, number])[], high: number, thick: number, p: Piece): void {
    for (let i = 0; i + 1 < points.length; i++) { const [ax, an] = points[i]!, [bx, bn] = points[i + 1]!, dx = bx - ax, dn = bn - an, long = Math.sqrt(dx * dx + dn * dn), parts = Math.max(1, Math.ceil(long / 14)), yaw = datan2(-dx, dn); for (let q = 0; q < parts; q++) { const t = (q + 0.5) / parts; this.put(ax + dx * t, an + dn * t, yaw, thick, high, long / parts + thick * 0.9, p); } }
  }
  /** hands everything on */
  done(/** for foundations sunk deep into the hillside */ onGround = false): void {
    const { props, rng } = this.k; for (const path of this.chunks.values()) { if (!path.length) continue; const x = path[4]!, z = path[6]!, y = onGround ? this.k.ground.height(x, z) : path[5]!; for (let i = 0; i < path.length; i += PIECE) { path[i + 4]! -= x; path[i + 5]! -= y; path[i + 6]! -= z; } props.push({ type: 'blocks', x, y, z, yaw: 0, s: 0, d: 0, path, seed: rng.int(0, 65535) } satisfies PropPlacement); } this.chunks.clear();
  }
}
