import type { ColliderData, Ground } from '../../contracts.ts';
import { keepClear, type Spectator } from './crowd.ts';

/**
 * Elbow room. Somebody at the road fills a rounded place: a little behind them, more at either side and most in front, where the
 * hands are. Whoever would stand in somebody else moves aside when a road is loaded, nobody runs through anybody, and no arm leaves
 * the part of the space between two people that belongs to its owner (hands.ts).
 */
const FRONT = .46, SIDE = .31; export const BACK = .21;
/** The body alone, for when they squeeze past each other. Whose homes are closer than that comes as close as those, or somebody could not get back there. */
const BODY = .29;
/** Shoulder to shoulder on a stand or a balcony. */
export const SHOULDERS = .58;
/** What somebody keeps between them and a wall or a tree, and how far from their place they know of one. */
const WALL = .30, KNOWN = 3;
/** How far one looks round for neighbours, and how many count. */
const ROUND = 2.6, MANY = 10;
/** How often a crowd on the run is gone through until everybody has room. */
const PASSES = 24;
/** How often somebody walking home lets others hold them up, which takes about five seconds. After that the others let them by. */
const TRIES = 20;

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
/** On a stand nobody moves. A catcher at the foot of the cheese hill has a floor too, but goes to every wheel. */
const seated = (p: Spectator) => p.floor !== undefined && !p.duty;
const weary = (p: Spectator) => (p.tried ?? 0) > TRIES;
/** Whoever does not give way: a helper at work, and everybody on a stand. */
const still = (p: Spectator) => !!p.duty || p.floor !== undefined;
/** A push takes nobody nearer to a wall, or through it, unless their own legs have or the car leaves no room in front of it. After it they are out of the car's way again, and on the ground. */
function push(p: Spectator, x: number, z: number, ground: Ground) {
  const freeX = p.x + x, freeZ = p.z + z;
  if (p.walls) for (let tries = 3, over = 1; over > 1e-4 && tries--;) {
    over = 0;
    for (const [x0, z0, x1, z1, r] of p.walls) {
      const dx = x1 - x0, dz = z1 - z0; if (((p.x - x0) * dz - (p.z - z0) * dx) * ((p.homeX - x0) * dz - (p.homeZ - z0) * dx) < 0) continue;
      const t = Math.max(0, Math.min(1, ((p.x - x0) * dx + (p.z - z0) * dz) / (dx * dx + dz * dz || 1))), a = p.x - x0 - dx * t, b = p.z - z0 - dz * t, d = Math.sqrt(a * a + b * b) || 1;
      const more = -(x * a + z * b) / d - Math.max(0, d - r - WALL); if (more <= 0) continue;
      over = Math.max(over, more); x = tries && x + a / d * more; z = tries && z + b / d * more;
    }
  }
  p.x += x; p.z += z;
  if (p.car && keepClear(p, p.car) && p.walls) { p.x = freeX; p.z = freeZ; keepClear(p, p.car); }
  p.y = ground.height(p.x, p.z);
}

/** Nobody runs through anybody. When all have made their step and before they are drawn, whoever has left their place goes round the others. */
export class Jostle {
  private readonly homes = new Map<number, number[]>(); private readonly out: number[] = []; private readonly met: number[] = [];
  constructor(private people: readonly Spectator[]) {
    people.forEach((p, i) => { const k = key(p.homeX, p.homeZ), there = this.homes.get(k); if (there) there.push(i); else this.homes.set(k, [i]); });
  }
  step(ground: Ground) {
    const { people, out, met } = this; out.length = 0;
    for (const i of met) people[i].beside!.length = 0; met.length = 0;
    for (let i = 0; i < people.length; i++) { const p = people[i]; if (seated(p)) continue; if (away(p)) out.push(i); else p.tried = 0; }
    for (let pass = 0; pass < PASSES; pass++) if (!this.round(.56, ground)) break;
    this.round(0, ground);
  }
  /** Sees to everybody within this distance of somebody who is out. Without a distance they only learn who is beside them now. */
  private round(reach: number, ground: Ground) {
    const { people, out, homes } = this, wide = reach || 1.2; let some = false;
    for (let a = 0; a < out.length; a++) {
      const p = people[out[a]];
      for (let b = a + 1; b < out.length; b++) { const q = people[out[b]]; if (Math.abs(q.x - p.x) < wide && Math.abs(q.z - p.z) < wide) some = (reach ? this.part(p, q, ground) : this.meet(out[a], out[b])) || some; }
      for (let x = cell(p.x - wide), x1 = cell(p.x + wide); x <= x1; x++) for (let z = cell(p.z - wide), z1 = cell(p.z + wide); z <= z1; z++) {
        const there = homes.get(x * 65536 + z); if (!there) continue;
        for (const i of there) { const q = people[i]; if (!away(q) && Math.abs(q.x - p.x) < wide && Math.abs(q.z - p.z) < wide && Math.abs(q.y - p.y) < 1.2) {
          if (!reach) this.meet(out[a], i); else if (this.part(p, q, ground)) { some = true; if (away(q)) out.push(i); } // who has been pushed off their place counts from now on
        } }
      }
    }
    return some;
  }
  private meet(i: number, j: number) {
    const { people, met } = this, p = people[i], q = people[j];
    if (!p.near?.includes(j)) { const list = p.beside ??= []; if (!list.length) met.push(i); list.push(j); }
    if (!q.near?.includes(i)) { const list = q.beside ??= []; if (!list.length) met.push(j); list.push(i); }
    return false;
  }
  /** In a hurry the one further from the car makes room; otherwise whoever has the shorter way home steps aside, to the right, and waits a moment. Two with the same way home would do that for ever: whoever has waited too long goes first. */
  private part(p: Spectator, q: Spectator, ground: Ground) {
    let x = q.x - p.x, z = q.z - p.z, d = Math.sqrt(x * x + z * z); if (d >= BODY * (p.scale + q.scale)) return false;
    const short = Math.min(BODY * (p.scale + q.scale), Math.sqrt((q.homeX - p.homeX) ** 2 + (q.homeZ - p.homeZ) ** 2)) - d; if (short <= .001) return false;
    if (d < 1e-3) { x = Math.cos(p.homeYaw); z = -Math.sin(p.homeYaw); d = 1; } x /= d; z /= d;
    const scared = p.escaping || q.escaping, slip = scared ? .15 : .5;
    const mine = still(p) ? still(q) ? .5 : 0 : still(q) ? 1 : (scared ? (p.clear ?? 0) > (q.clear ?? 0) : weary(p) || weary(q) ? !weary(p) : far(p) < far(q)) ? .85 : .15;
    if (!scared) { const w = mine > .5 ? p : q; if (!w.duty) { if (!w.hold && !weary(w)) w.tried = (w.tried ?? 0) + 1; w.hold = Math.max(w.hold, .2); } }
    const dx = (x - z * slip) * short, dz = (z + x * slip) * short;
    if (mine) push(p, -dx * mine, -dz * mine, ground); if (mine < 1 && !seated(q)) push(q, dx * (1 - mine), dz * (1 - mine), ground);
    return true;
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
    for (let k = 0; k < c.length; k += 5) take(c[k], c[k + 1], c[k + 2] + KNOWN, [c[k], c[k + 1], c[k], c[k + 1], c[k + 2], c[k + 3]]);
    for (let k = 0; k < w.length; k += 7) {
      const wall = [w[k], w[k + 1], w[k + 2], w[k + 3], w[k + 4], w[k + 5]], many = Math.ceil(Math.hypot(w[k + 2] - w[k], w[k + 3] - w[k + 1]) / 2);
      for (let q = 0; q <= many; q++) take(w[k] + (w[k + 2] - w[k]) * q / Math.max(1, many), w[k + 1] + (w[k + 3] - w[k + 1]) * q / Math.max(1, many), w[k + 4] + KNOWN, wall);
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
    const beside = walls[i]?.filter(([x0, z0, x1, z1, r]) => { const dx = x1 - x0, dz = z1 - z0, t = Math.max(0, Math.min(1, ((p.x - x0) * dx + (p.z - z0) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(p.x - x0 - dx * t, p.z - z0 - dz * t) < r + KNOWN; });
    if (beside?.length) p.walls = beside;
    p.near = near.sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, MANY).map(([, j]) => j);
  }
}
