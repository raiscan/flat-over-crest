import type { ColliderData } from '../../contracts.ts';
import type { Spectator } from './crowd.ts';

/**
 * Elbow room. Somebody at the road fills a rounded place: a little behind them, more at either side and most in front, where the
 * hands are. Whoever would stand in somebody else moves aside when a road is loaded, nobody runs through anybody, and no arm leaves
 * the part of the space between two people that belongs to its owner (hands.ts).
 */
const FRONT = .46, BACK = .21, SIDE = .31;
/** The body alone, for when they squeeze past each other: less than any two of them have at home, or somebody could not get back there. */
const BODY = .25;
/** Shoulder to shoulder on a stand or a balcony. */
export const SHOULDERS = .58;
/** What somebody keeps between them and a wall or a tree. */
const WALL = .30;
/** How far one looks round for neighbours, and how many count. */
const ROUND = 2.6, MANY = 10;

/** How much of the way from one to another belongs to the first, in metres. The way is a unit vector. */
export function share(p: Spectator, x: number, z: number) {
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw), aside = (x * c - z * s) / SIDE, ahead = -(x * s + z * c), deep = ahead / (ahead > 0 ? FRONT : BACK);
  return p.scale / Math.sqrt(aside * aside + deep * deep);
}

/** Where a row leaves somebody room: a way along it and one away from the road, and how far they may go. On a stand only along it. */
export interface Row { ax: number; az: number; from: number; to: number; bx: number; bz: number; near: number; stand: boolean }

const cell = (v: number) => Math.floor(v / 2) + 32768, key = (x: number, z: number) => cell(x) * 65536 + cell(z);
const far = (p: Spectator) => (p.x - p.homeX) ** 2 + (p.z - p.homeZ) ** 2;
const away = (p: Spectator) => p.escaping || p.x !== p.homeX || p.z !== p.homeZ;

/** Nobody runs through anybody: finds out who is in whose way, and how far they have to step aside with their next move. */
export class Jostle {
  private readonly homes = new Map<number, Spectator[]>(); private readonly out: Spectator[] = [];
  constructor(private people: readonly Spectator[]) {
    for (const p of people) if (p.floor === undefined) { const k = key(p.homeX, p.homeZ), there = this.homes.get(k); if (there) there.push(p); else this.homes.set(k, [p]); }
  }
  step() {
    const { out, homes } = this; out.length = 0;
    for (const p of this.people) if (p.floor === undefined && away(p)) out.push(p);
    for (let i = 0; i < out.length; i++) {
      const p = out[i];
      for (let j = i + 1; j < out.length; j++) if (Math.abs(out[j].x - p.x) < .56 && Math.abs(out[j].z - p.z) < .56) this.part(p, out[j]);
      for (let a = cell(p.x - .6); a <= cell(p.x + .6); a++) for (let b = cell(p.z - .6); b <= cell(p.z + .6); b++) for (const q of homes.get(a * 65536 + b) ?? []) if (!away(q)) this.part(p, q);
    }
  }
  /** In a hurry the one further from the car makes room; otherwise whoever has the shorter way home steps aside, to the right, and waits a moment. */
  private part(p: Spectator, q: Spectator) {
    let x = q.x - p.x, z = q.z - p.z, d = Math.sqrt(x * x + z * z); if (d > .56) return;
    if (d < 1e-3) { x = Math.cos(p.homeYaw); z = -Math.sin(p.homeYaw); d = 1; } x /= d; z /= d;
    const short = BODY * (p.scale + q.scale) - Math.hypot(q.x - p.x, q.z - p.z); if (short <= 0) return;
    const scared = p.escaping || q.escaping, slip = scared ? .15 : .5;
    const mine = p.duty ? q.duty ? .5 : 0 : q.duty ? 1 : scared ? (p.clear ?? 0) > (q.clear ?? 0) ? .85 : .15 : far(p) < far(q) ? .85 : .15;
    if (!scared) { const w = mine > .5 ? p : q; if (!w.duty) w.hold = Math.max(w.hold, .2); }
    p.pushX = (p.pushX ?? 0) - (x - z * slip) * short * mine; p.pushZ = (p.pushZ ?? 0) - (z + x * slip) * short * mine;
    q.pushX = (q.pushX ?? 0) + (x - z * slip) * short * (1 - mine); q.pushZ = (q.pushZ ?? 0) + (z + x * slip) * short * (1 - mine);
  }
}

/** Moves people apart who stand too close, and out of trees and walls. `rows`: one for each of them, or nothing for whoever has to stay. */
export function spread(people: Spectator[], rows: (Row | undefined)[], solid?: ColliderData) {
  const n = people.length, moved = new Float64Array(2 * n), grid = new Map<number, number[]>(), walls: (number[][] | undefined)[] = [];
  const round = (x0: number, z0: number, x1: number, z1: number, see: (i: number) => void) => {
    for (let a = cell(x0); a <= cell(x1); a++) for (let b = cell(z0); b <= cell(z1); b++) for (const i of grid.get(a * 65536 + b) ?? []) see(i);
  };
  const chart = () => {
    grid.clear();
    for (let i = 0; i < n; i++) { const k = key(people[i].x, people[i].z), there = grid.get(k); if (there) there.push(i); else grid.set(k, [i]); }
  };
  const shift = (i: number, x: number, z: number) => {
    const row = rows[i], p = people[i]; if (!row) return;
    x += moved[2 * i]; z += moved[2 * i + 1];
    const along = x * row.ax + z * row.az, most = Math.max(row.from, Math.min(row.to, along));
    if (row.stand) { x = row.ax * most; z = row.az * most; }
    else {
      x += row.ax * (most - along); z += row.az * (most - along);
      const back = Math.max(0, row.near - x * row.bx - z * row.bz); x += row.bx * back; z += row.bz * back;
    }
    p.x = p.homeX += x - moved[2 * i]; p.z = p.homeZ += z - moved[2 * i + 1];
    moved[2 * i] = x; moved[2 * i + 1] = z;
  };
  chart();
  if (solid) {
    const { circles: c, segments: w } = solid, take = (x: number, z: number, r: number, wall: number[]) => round(x - r, z - r, x + r, z + r, i => {
      const p = people[i], list = walls[i] ??= []; if (rows[i] && !rows[i]!.stand && wall[5] > p.y + .3 && !list.includes(wall)) list.push(wall);
    });
    for (let k = 0; k < c.length; k += 5) take(c[k], c[k + 1], c[k + 2] + 1, [c[k], c[k + 1], c[k], c[k + 1], c[k + 2], c[k + 3]]);
    for (let k = 0; k < w.length; k += 7) {
      const wall = [w[k], w[k + 1], w[k + 2], w[k + 3], w[k + 4], w[k + 5]], many = Math.ceil(Math.hypot(w[k + 2] - w[k], w[k + 3] - w[k + 1]) / 2);
      for (let q = 0; q <= many; q++) take(w[k] + (w[k + 2] - w[k]) * q / Math.max(1, many), w[k + 1] + (w[k + 3] - w[k + 1]) * q / Math.max(1, many), w[k + 4] + 1.4, wall);
    }
  }
  let pairs: number[] = [];
  for (let pass = 0; pass < 48; pass++) {
    if (pass % 12 === 0) {
      if (pass) chart(); pairs = [];
      for (let i = 0; i < n; i++) round(people[i].x - 1.5, people[i].z - 1.5, people[i].x + 1.5, people[i].z + 1.5, j => { if (j > i && (rows[i] || rows[j]) && Math.abs(people[i].y - people[j].y) < 1.2) pairs.push(i, j); });
    }
    let worst = 0;
    for (let k = 0; k < pairs.length; k += 2) {
      const i = pairs[k], j = pairs[k + 1], p = people[i], q = people[j]; let x = q.x - p.x, z = q.z - p.z, d = Math.sqrt(x * x + z * z);
      if (d > 1.4) continue;
      if (d < 1e-4) { const row = (rows[i] ?? rows[j])!; x = row.ax; z = row.az; d = 1e-4; } else { x /= d; z /= d; }
      const short = share(p, x, z) + share(q, -x, -z) - d; if (short <= .002) continue;
      const mine = rows[i] ? rows[j] ? .5 : 1 : 0; worst = Math.max(worst, short);
      shift(i, -x * short * mine, -z * short * mine); shift(j, x * short * (1 - mine), z * short * (1 - mine));
    }
    for (let i = 0; i < n; i++) for (const [x0, z0, x1, z1, r] of walls[i] ?? []) {
      const p = people[i], dx = x1 - x0, dz = z1 - z0, t = Math.max(0, Math.min(1, ((p.x - x0) * dx + (p.z - z0) * dz) / (dx * dx + dz * dz || 1)));
      const x = p.x - x0 - dx * t, z = p.z - z0 - dz * t, d = Math.sqrt(x * x + z * z), short = r + WALL - d;
      if (short <= .002) continue;
      worst = Math.max(worst, short); if (d > 1e-4) shift(i, x / d * short, z / d * short); else shift(i, rows[i]!.bx * short, rows[i]!.bz * short);
    }
    if (worst < .004) break;
  }
  chart();
  for (let i = 0; i < n; i++) {
    const p = people[i], near: [number, number][] = [];
    round(p.x - ROUND, p.z - ROUND, p.x + ROUND, p.z + ROUND, j => { const q = people[j], d = Math.hypot(q.x - p.x, q.z - p.z); if (j !== i && d < ROUND && Math.abs(q.y - p.y) < 1.2) near.push([d, j]); });
    p.near = near.sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, MANY).map(([, j]) => j);
  }
}
