import type { Ground, VehicleState } from '../../contracts.ts';
import { hash01 } from '../../shared/rng.ts';
import { bound } from './hop.ts';
import type { Species } from './species.ts';

/** seconds of the car's present movement that no animal may stand in, whatever happens; they start to run much earlier */
export const AHEAD = 0.3;
/** seconds before the car would arrive that they start to run: while it drives on its road, and when it has left it */
export const SOON = 0.9, LATE = 1.75;
/** half the car's diagonal and some air: added to the animal's own half length */
export const ROOM = 3.4;

/** writes x, z and radius of every trunk, stone and wall round a place into a list */
export type Solid = (x: number, z: number, out: number[]) => void;

export interface Animal {
  kind: Species; scale: number; seed: number;
  /** what stands round it, or null where nothing does (on a lake) */ solid: Solid | null; /** the side on which it is passing something: -1, 1, or 0 while its way is free */ round: number;
  /** places it wanders between, x z pairs; the first is where it began */ spots: number[]; spot: number;
  /** height of still water, or NaN on land */ water: number;
  x: number; y: number; z: number; yaw: number; /** slope of the ground under it */ sx: number; sz: number;
  speed: number; /** strides made */ stride: number;
  /** 0..1 */ feed: number; look: number; fright: number; horn: number; /** towards the car, seen from its own body */ aim: number; lift: number;
  act: 0 | 1 | 2; wait: number; turn: number; /** how long it has been noticing something */ notice: number; hold: number; escaping: boolean; settled: boolean;
  /** the way it goes when a car comes (hop.ts), x z pairs: to which point it is on its way (0 = it rests at one end), whether it is going back, which piece leads over the road (-1: none), and whether it is on that now */ trail: number[] | null; leg: number; back: boolean; cross: number; crossing: boolean; /** seconds until it would set off again */ calm: number; /** a crocodile's jaws have just come together: whoever makes the sound sets it back */ shut: boolean;
}
export function makeAnimal(kind: Species, seed: number, x: number, z: number, yaw: number, spots: number[], water = NaN): Animal {
  const r = (i: number) => hash01(seed, i, 77);
  return { kind, seed, solid: null, round: 0, scale: kind.scale[0] + (kind.scale[1] - kind.scale[0]) * r(1), spots, spot: 0, water, x, y: 0, z, yaw, sx: 0, sz: 0, speed: 0, stride: r(2), feed: r(3) < kind.hungry ? 1 : 0, look: 0, fright: 0, horn: 0, aim: 0, lift: 0, act: r(3) < kind.hungry ? 1 : 0, wait: 2 + r(4) * 9, turn: 0, notice: 0, hold: 0, escaping: false, settled: false, trail: null, leg: 0, back: false, cross: -1, crossing: false, calm: 0, shut: false };
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const toward = (from: number, to: number, most: number) => from + Math.max(-most, Math.min(most, to - from));

/** where the feet stand: middle height and slope under the body */
function stand(a: Animal, ground: Ground) {
  if (a.water === a.water) { a.y = a.water; a.sx = a.sz = 0; return; }
  const s = Math.sin(a.yaw), c = Math.cos(a.yaw), l = a.kind.body * 0.55 * a.scale, w = l * 0.45, { x, z } = a;
  const f = ground.height(x - s * l, z - c * l), b = ground.height(x + s * l, z + c * l), r = ground.height(x + c * w, z - s * w), q = ground.height(x - c * w, z + s * w);
  const along = Math.max(-0.6, Math.min(0.6, (f - b) / (2 * l))), across = Math.max(-0.5, Math.min(0.5, (r - q) / (2 * w)));
  a.y = (f + b) * 0.25 + (r + q) * 0.25; a.sx = -s * along + c * across; a.sz = -c * along - s * across;
}

const things: number[] = [], way = [0, 0];
/** half an animal's width and a little air */
export const half = (a: Animal) => 0.3 * a.kind.body * a.scale + 0.1;

/** Turns a direction (`way`) as little as needed to run past what stands in it. It stays on the side it has chosen until its way is free. */
function past(a: Animal, reach: number) {
  const w = half(a); let met = false;
  for (let turn = 0; turn < 4; turn++) {
    let first = reach, ex = 0, ez = 0, r = 0;
    for (let i = 0; i < things.length; i += 3) {
      const x = things[i] - a.x, z = things[i + 1] - a.z, R = things[i + 2] + w, along = x * way[0] + z * way[1]; if (along <= 0 || along - R > first) continue;
      const off = x * way[1] - z * way[0]; if (Math.abs(off) >= R) continue; const at = along - Math.sqrt(R * R - off * off); if (at < first) { first = at; ex = x; ez = z; r = R; }
    }
    if (!r) break; met = true;
    // along the line that just touches it
    const far = Math.hypot(ex, ez), s = Math.min(1, r * 1.03 / far), c = Math.sqrt(1 - s * s), ux = ex / far, uz = ez / far; if (!a.round) a.round = way[0] * uz - way[1] * ux >= 0 ? 1 : -1;
    way[0] = ux * c + a.round * uz * s; way[1] = uz * c - a.round * ux * s;
  }
  if (!met) a.round = 0;
}

/** One animal, one step. It only reads the car; it is never part of the simulation. */
export function live(a: Animal, ground: Ground, dt: number, car: VehicleState | null, horn: boolean) {
  const k = a.kind, safe = ROOM + k.body * a.scale; let danger = false, ax = 0, az = 0, far = 1e9, cx = 0, cz = 0, vx = 0, vz = 0, inv = 0;
  if (car) {
    cx = car.pos[0]; cz = car.pos[2]; far = Math.hypot(a.x - cx, a.z - cz);
    if (far < 95) {
      vx = car.vel[0] * AHEAD; vz = car.vel[2] * AHEAD; inv = 1 / Math.max(1e-8, vx * vx + vz * vz);
      // it starts to run when the car's path of the next second and a half comes near, unless the car is simply on its road
      const more = (Math.abs(car.d) > 6 ? LATE : SOON) / AHEAD, t = Math.max(0, Math.min(more, ((a.x - cx) * vx + (a.z - cz) * vz) * inv)); ax = a.x - cx - t * vx; az = a.z - cz - t * vz; const gap = Math.hypot(ax, az);
      danger = gap < safe + 0.8 + (a.seed & 7) * 0.35;
      if (danger) {
        // out of its way to the side it is on already, and a little along with it; from a car that hardly moves straight away
        const l = Math.hypot(vx, vz), odd = (a.seed & 1) * 2 - 1;
        if (l > 0.8) { const off = (a.x - cx) * vz - (a.z - cz) * vx, side = Math.abs(off) > 0.4 * l ? Math.sign(off) : odd; ax = (vz * side + vx * 0.3) / l; az = (vz * 0.3 - vx * side) / l; const n = Math.hypot(ax, az); ax /= n; az /= n; }
        else if (gap > 0.05) { ax /= gap; az /= gap; } else { ax = odd; az = 0; }
        a.hold = 1.6 + (a.seed & 15) * 0.12;
      }
    }
  }
  // ---- what it notices
  const called = horn && far < 90, near = far < 70; a.horn = called ? 1.6 : Math.max(0, a.horn - dt);
  if (called) a.notice = Math.max(a.notice, 1); else if (near || danger) a.notice += dt; else if (far > 84) a.notice = 0;
  const seen = danger || called || (near || (far < 84 && a.look > 0.5)) && a.notice > 0.1 + (a.seed % 13) * 0.06, wants = seen ? 1 : a.horn > 0 ? 1 : 0;
  a.look += (wants - a.look) * Math.min(1, dt * (called ? 9 : wants ? 4 : 1.1));
  a.fright += ((danger || a.hold > 1 ? 1 : 0) - a.fright) * Math.min(1, dt * 5);
  if (car && a.look > 0.02) { const to = wrap(Math.atan2(a.x - cx, a.z - cz) - a.yaw), aim = Math.max(-k.turn, Math.min(k.turn, to)); a.aim += (aim - a.aim) * Math.min(1, dt * 7); a.lift = Math.atan2(car.pos[1] - a.y - 1, far); } else a.aim *= 1 - Math.min(1, dt);

  // ---- what it does
  let want = 0, dx = 0, dz = 0; const leaps = a.trail && !danger && a.hold <= 0 ? bound(a, way, dt, car, far) : 0;
  if (danger) { want = k.run * (0.92 + (a.seed & 7) * 0.02); dx = ax; dz = az; a.act = 2; a.wait = 1; }
  else if (a.leg > 0 && a.hold <= 0) { want = leaps; dx = way[0]; dz = way[1]; a.act = 0; }
  else {
    a.wait -= dt; const n = a.spots.length / 2;
    if (a.hold > 0) { a.hold -= dt; if (a.hold <= 0) { a.act = 2; a.wait = 60; a.spot = a.seed % n; } }
    else if (a.wait <= 0) { a.turn++; const r = hash01(a.seed, a.turn, 5); a.act = r < 0.24 && n > 1 && a.act !== 2 ? 2 : r < 0.24 + 0.76 * (1 - k.hungry) ? 0 : 1; a.wait = a.act === 2 ? 40 : 5 + hash01(a.seed, a.turn, 6) * 14; if (a.act === 2) a.spot = (a.spot + 1 + Math.floor(hash01(a.seed, a.turn, 7) * (n - 1))) % n; }
    if (a.act === 2 && a.hold <= 0) {
      dx = a.spots[a.spot * 2] - a.x; dz = a.spots[a.spot * 2 + 1] - a.z; const l = Math.hypot(dx, dz);
      if (l < 0.35) { a.act = (a.seed + a.turn) % 10 < k.hungry * 10 ? 1 : 0; a.wait = 6 + (a.seed & 7); } else { dx /= l; dz /= l; want = a.look > 0.4 && l < 14 ? 0 : k.walk * (l > 14 ? 1.7 : Math.min(1, 0.35 + l)); }
    }
  }
  const moves = a.solid && (want > 0 || a.speed > 0.01); if (moves) { things.length = 0; a.solid!(a.x, a.z, things); }
  if (moves && want > 0) { way[0] = dx; way[1] = dz; past(a, 1 + want * 0.7); dx = way[0]; dz = way[1]; }
  const go = danger ? 9 : a.leg > 0 ? 5 : 2.2; a.speed = toward(a.speed, want, dt * (danger ? 26 : a.leg > 0 ? 15 : want < a.speed ? 5 : 1.6));
  if (want > 0) {
    const heading = Math.atan2(-dx, -dz), off = wrap(heading - a.yaw); a.yaw += Math.max(-go * dt, Math.min(go * dt, off * Math.min(1, dt * go * 1.5)));
    // sideways at first when it is in a hurry, else it turns before it goes
    const s = danger ? 1 : Math.max(0, Math.cos(off)); if (danger) { a.x += dx * a.speed * dt; a.z += dz * a.speed * dt; } else { a.x -= Math.sin(a.yaw) * a.speed * s * dt; a.z -= Math.cos(a.yaw) * a.speed * s * dt; }
  } else if (a.speed > 0.01) { a.x -= Math.sin(a.yaw) * a.speed * dt; a.z -= Math.cos(a.yaw) * a.speed * dt; }
  if (moves) { // the shoulder still catches it: along its edge, not through it
    const w = half(a), most = dt * (a.speed + 2);
    for (let i = 0; i < things.length; i += 3) { const x = a.x - things[i], z = a.z - things[i + 1], d = Math.hypot(x, z), deep = things[i + 2] + w - d; if (deep > 0 && d > 0.01) { const out = Math.min(deep, most) / d; a.x += x * out; a.z += z * out; } }
  }
  if (far < 95) { // whatever happens (a car set down beside it, a wild slide): never on the car's path
    const t = Math.max(0, Math.min(1, ((a.x - cx) * vx + (a.z - cz) * vz) * inv)), qx = a.x - cx - t * vx, qz = a.z - cz - t * vz, gap = Math.hypot(qx, qz);
    if (gap < safe) { const nx = gap > 0.05 ? qx / gap : ax, nz = gap > 0.05 ? qz / gap : az; a.x = cx + t * vx + nx * (safe + 0.02); a.z = cz + t * vz + nz * (safe + 0.02); }
  }
  a.escaping = danger; const feeding = a.act === 1 && a.speed < 0.1 && a.look < 0.3 ? 1 : 0; a.feed = toward(a.feed, feeding, dt * (a.look > 0.3 ? 2.6 : 0.55));
  if (a.speed > 0.01 || danger || !a.settled) { stand(a, ground); a.settled = true; }
}
