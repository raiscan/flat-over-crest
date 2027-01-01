import { Hit, type HitKind, type PropPlacement } from '../contracts.ts';
import { clamp } from '../shared/mathx.ts';
import { Rng } from '../shared/rng.ts';
import type { Coast } from './coast.ts';
import { datan2, dcos, dsin } from './dmath.ts';
import { WALL_KINDS, sp } from './kinds.ts';
import type { Kit } from './props.ts';

/** metres from the foot of the lighthouse to the middle of its lamp; art/place_coast/props.py builds it so */
export const LANTERN = 21;
/** half length and half depth of what stands here, for walls the car can touch and for the plants to keep off */
const SIZE: Record<string, [number, number]> = { cabin: [5.5, 2.8], cottage1: [6.3, 2.9], cottage2: [6.6, 3.4], barn: [4.9, 3.2], quayhouse0: [3.8, 3.3], quayhouse1: [3.2, 3.3], quayhouse2: [4.4, 3.4], keeper: [6.9, 3.3] };

// The road bends more gently than the row of houses on its inside. Measure the eaves
// in the world, including the cottage's lean-to on the right and the porch in front.
function plot(type: string, x: number, z: number, yaw: number) {
  const [w, d] = SIZE[type], c = dcos(yaw), s = dsin(yaw);
  if (type === 'cottage2') return { x: x + 1.75 * c - .85 * s, z: z - 1.75 * s - .85 * c, c, s, w: 6.65, d: 3.8 };
  return { x, z, c, s, w: type === 'cabin' ? 5.9 : w, d: d + .5 };
}

type Plot = ReturnType<typeof plot>;
function apart(a: Plot, b: Plot) {
  const x = b.x - a.x, z = b.z - a.z, c = Math.abs(a.c * b.c + a.s * b.s), s = Math.abs(a.c * b.s - a.s * b.c);
  // Leave a gap along at least one of the four wall normals.
  return Math.abs(x * a.c - z * a.s) > a.w + c * b.w + s * b.d + .25 ||
    Math.abs(x * a.s + z * a.c) > a.d + c * b.d + s * b.w + .25 ||
    Math.abs(x * b.c - z * b.s) > b.w + c * a.w + s * a.d + .25 ||
    Math.abs(x * b.s + z * b.c) > b.d + c * a.d + s * a.w + .25;
}

/**
 * Everything people have built along this coast: the lighthouse at the end, the harbour half way, cottages, field walls, a ring of old stones, a bench.
 * It comes before the spectators and the cameras, so that they stand round it and not in it.
 */
export function dressCoast(k: Kit, coast: Coast): void {
  const { carver: c, ground, props, zones, at, half, clearOf } = k, { spec, track } = c.plan, road = track.road, L = road.length, rng = new Rng(spec.seed, 7741), sea = coast.level, gale = spec.look === 'coast_gale';
  const put = (type: string, x: number, y: number, z: number, yaw: number, s: number, d: number, extra: Partial<PropPlacement> = {}) => { const p: PropPlacement = { type, x, y, z, yaw, s, d, seed: rng.int(0, 65535), ...extra }; props.push(p); return p; };
  /** which piece of road is nearest, and how far to its right */
  const nearest = (x: number, z: number) => { let best = 1e18, i = 0; for (let q = 0; q < road.count; q += 2) { const d = (road.x[q] - x) ** 2 + (road.z[q] - z) ** 2; if (d < best) { best = d; i = q; } } return { s: i + road.s0, d: (x - road.x[i]) * dcos(road.psi[i]) - (z - road.z[i]) * dsin(road.psi[i]), far: Math.sqrt(best) }; };
  /** a box that stops a car, long side along the front */
  const solid = (type: string, x: number, y: number, z: number, yaw: number) => { const [a, b] = SIZE[type], cs = dcos(yaw), sn = dsin(yaw); k.out.segment(x - cs * (a - b * 0.5), z + sn * (a - b * 0.5), x + cs * (a - b * 0.5), z - sn * (a - b * 0.5), b, y + 5, Hit.Building); for (const o of [-1, -0.33, 0.33, 1]) zones.push({ x: x + cs * a * o, z: z - sn * a * o, r: b + 1.6 }); };
  /** may a building stand here? How far its corners lie apart in height, or -1 */
  const floor = (type: string, x: number, z: number, yaw: number, room: number) => {
    const [a, b] = SIZE[type], cs = dcos(yaw), sn = dsin(yaw); let low = 1e9, high = -1e9; if (ground.height(x - sn * b, z - cs * b) - ground.height(x, z) > 0.42) return -1; // the slope would stand before the door
    for (const u of [-a, 0, a]) for (const v of [-b, b]) { const X = x + cs * u + sn * v, Z = z - sn * u + cs * v; if (clearOf(X, Z) < room || k.onBranch(X, Z, 1.5) || coast.edge(X, Z) < 9) return -1; const y = ground.height(X, Z); if (y < sea + 1.7) return -1; low = Math.min(low, y); high = Math.max(high, y); }
    return high - low;
  };
  /** stands with its door sill a little above the ground before it */
  const house = (type: string, x: number, z: number, yaw: number, s: number, d: number) => { const b = SIZE[type][1], y = Math.max(ground.height(x, z) - 0.15, ground.height(x - dsin(yaw) * b, z - dcos(yaw) * b) + 0.04); solid(type, x, y, z, yaw); return put(type, x, y, z, yaw, s, d); };
  /** how well a driver sees something on the way to it: metres of road from which it lies ahead and in the open */
  const seen = (x: number, y: number, z: number, near: number, far: number) => {
    let v = 0; for (let s = 0; s < L; s += 20) { const i = s - road.s0, ex = road.x[i], ey = road.y[i] + 1.4, ez = road.z[i], dx = x - ex, dz = z - ez, d = Math.sqrt(dx * dx + dz * dz); if (d < near || d > far) continue; const a = (dx * -dsin(road.psi[i]) + dz * -dcos(road.psi[i])) / d; if (a < 0.86) continue;
      let open = true; for (let q = 1; q < 14 && open; q++) { const t = q / 14; if (ground.height(ex + dx * t, ez + dz * t) > ey + (y - ey) * t - 0.2) open = false; } if (open) v += 20 * (a - 0.7) / 0.3; }
    return v;
  };

  // ---------------------------------------------------------------- the lighthouse, with the keepers' house and a white wall round both
  { let bx = coast.light.x, bz = coast.light.z, best = 1e9;
    /** 0..1: how much of the tower somebody sees who comes up to the finish: the picture at the end of the road */
    const shown = (x: number, z: number, y: number) => { let sum = 0; for (const [back, w] of [[4, 0.34], [50, 0.24], [110, 0.18], [180, 0.14], [270, 0.10]]) { const i = clamp(Math.round(L - back - road.s0), 0, road.count - 1), ex = road.x[i], ey = road.y[i] + 1.4, ez = road.z[i], dx = x - ex, dz = z - ez, d = Math.sqrt(dx * dx + dz * dz), a = (dx * -dsin(road.psi[i]) + dz * -dcos(road.psi[i])) / d; let foot = y; for (let q = 1; q < 24; q++) { const t = q / 24.5; foot = Math.max(foot, ey + (ground.height(ex + dx * t, ez + dz * t) - ey) / t); } sum += w * clamp((y + 25 - foot) / 25, 0, 1) * clamp((a - 0.74) / 0.18, 0, 1) * clamp((420 - d) / 120, 0.3, 1); } return sum; };
    for (let u = -130; u <= 70; u += 8) for (let v = -44; v <= 130; v += 8) { const w = coast.along(coast.light.x, coast.light.z) + u, p = coast.place(w, coast.across(coast.light.x, coast.light.z) + v), e = coast.edge(p.x, p.z); if (e < 17 || clearOf(p.x, p.z) < 13) continue; const y = ground.height(p.x, p.z), cost = Math.sqrt(u * u + v * v) * 0.4 + Math.max(0, e - 30) * 0.4 - y * 0.6 - 130 * shown(p.x, p.z, y); if (cost < best) { best = cost; bx = p.x; bz = p.z; } }
    const n = nearest(bx, bz), i = clamp(Math.round(n.s - road.s0), 0, road.count - 1), yaw = datan2(-(road.x[i] - bx), -(road.z[i] - bz)); let y = 1e9; for (let q = 0; q < 8; q++) y = Math.min(y, ground.height(bx + 3.4 * dcos(q * Math.PI / 4), bz + 3.4 * dsin(q * Math.PI / 4))); y = Math.max(y + 0.25, ground.height(bx, bz) - 0.4);
    put('lighthouse', bx, y, bz, yaw, n.s, n.d); k.out.circle(bx, bz, 4.4, y + 22, Hit.Building); zones.push({ x: bx, z: bz, r: 9 });
    let house_ = 1e9, hx = 0, hz = 0, hy = 0; for (let q = 0; q < 24; q++) for (const r of [15, 19, 24]) { const a = q * Math.PI / 12, x = bx + r * dsin(a), z = bz + r * dcos(a), face = datan2(-(road.x[i] - x), -(road.z[i] - z)), f = floor('keeper', x, z, face, 6.5); if (f < 0) continue; const cost = f * 6 + r * 0.2; if (cost < house_) { house_ = cost; hx = x; hz = z; hy = face; } }
    if (house_ < 24) house('keeper', hx, hz, hy, n.s, n.d);
    // the wall goes round them and is open where the drive comes in
    const mx = house_ < 24 ? (bx + hx) / 2 : bx, mz = house_ < 24 ? (bz + hz) / 2 : bz, R = 23, gate = datan2(road.x[i] - mx, road.z[i] - mz); let run: number[] = [];
    const flush = () => { if (run.length >= 9) wall('whitewall', run, 0.9); run = []; };
    for (let q = 0; q <= 48; q++) { const a = gate + q * Math.PI / 24, square = 1 / Math.max(Math.abs(dcos(a - hy)), Math.abs(dsin(a - hy))), r = R * Math.min(1.25, square) * 0.92, x = mx + r * dsin(a), z = mz + r * dcos(a); if (q < 2 || q > 46 || clearOf(x, z) < 3.2 || coast.edge(x, z) < 5) { flush(); continue; } run.push(x, ground.height(x, z) - 0.05, z); } flush();
  }
  function wall(type: string, path: number[], tall: number) { const m = Math.floor(path.length / 6) * 3, n = nearest(path[m], path[m + 2]); props.push({ type, x: path[m], y: path[m + 1], z: path[m + 2], yaw: 0, s: n.s, d: n.d, path, seed: rng.int(0, 65535) }); for (let i = 0; i + 5 < path.length; i += 3) k.out.segment(path[i], path[i + 2], path[i + 3], path[i + 5], 0.2, Math.max(path[i + 1], path[i + 4]) + tall, Hit.Wall); for (let i = 0; i < path.length; i += 3) zones.push({ x: path[i], z: path[i + 2], r: 0.9 }); }

  // ---------------------------------------------------------------- the harbour
  const shoreAt = (u: number) => { let w = coast.shore(u, [0, 0, 0])[0] + 120; for (let q = 0; q < 80; q++, w -= 4) { const p = coast.place(u, w); if (coast.edge(p.x, p.z) < 0) return { ...p, w }; } return null; };
  { const bay = coast.harbour, h = 9; let made = false;
    for (const o of [0, 45, -45, 90, -90, 130, -130]) {
      const p = made ? null : shoreAt(bay.u + o); if (!p) continue; let ox = -(coast.rough(p.x + h, p.z) - coast.rough(p.x - h, p.z)), oz = -(coast.rough(p.x, p.z + h) - coast.rough(p.x, p.z - h)); const l = Math.sqrt(ox * ox + oz * oz) || 1; ox /= l; oz /= l; if (clearOf(p.x, p.z) < 7) continue;
      const deep = ground.height(p.x + ox * 40, p.z + oz * 40); if (coast.edge(p.x + ox * 46, p.z + oz * 46) > -20) continue; void deep; made = true;
      const yaw = datan2(-ox, -oz), n = nearest(p.x, p.z), rx = dcos(yaw), rz = -dsin(yaw), spot = (a: number, b: number) => ({ x: p.x + ox * a + rx * b, z: p.z + oz * a + rz * b }); put('pier', p.x, sea, p.z, yaw, n.s, n.d); { const e = spot(-3, 0), f = spot(45, 0); k.out.segment(e.x, e.z, f.x, f.z, 3.1, sea + 2.3, Hit.Wall); }
      for (const [a, b, kind, turn] of [[17, 5.3, 'fisher0', 0.05], [31, 5.5, 'fisher1', Math.PI - 0.06], [40, 5.1, 'fisher2', 0.1], [33, 17, 'fisher2', 0.9], [22, 26, 'rowboat', 2.1], [14, 15, 'rowboat', 0.6], [48, 30, 'fisher1', 1.3]] as const) { const q = spot(a, b); if (coast.edge(q.x, q.z) > -7) continue; put(kind, q.x, sea, q.z, yaw + turn, n.s, n.d, { n: 1 }); }
      for (const [a, b, kind, turn] of [[-6, 9, 'upturned', 1.2], [-7.5, 14, 'rowboat', 0.35], [-9, 19, 'upturned', 1.5], [-5, -5, 'creels0', 1.6], [-8, 4.6, 'creels1', 0.2]] as const) { const q = spot(a, b), y = ground.height(q.x, q.z); if (clearOf(q.x, q.z) < 3.4 || y < sea + 0.35 || k.onBranch(q.x, q.z, 1)) continue; put(kind, q.x, y - 0.04, q.z, yaw + turn, n.s, n.d); zones.push({ x: q.x, z: q.z, r: 2.6 }); k.out.circle(q.x, q.z, 0.9, y + 1, Hit.Bush); }
      // houses in a row above it, on the landward side of the road, their doors to the water
      const inland = n.d > 0 ? -1 : 1, kinds = ['quayhouse0', 'quayhouse1', 'quayhouse2', 'cabin', 'quayhouse1', 'quayhouse0', 'cottage2', 'quayhouse2']; let turn = rng.int(0, 7);
      const row: Plot[] = [];
      for (let s = n.s - 62; s < n.s + 70 && row.length < 8; ) {
        const type = kinds[turn % kinds.length], w = SIZE[type][0], S = Math.round(s);
        let step = 5;
        if (S >= 30 && S <= L - 30 && k.free(S - w, S + w, inland)) for (const off of [7.5, 9.5, 12, 15]) {
          const d = inland * (half(S, inland) + off + SIZE[type][1]), q = at(S, d), face = q.psi + inland * Math.PI / 2;
          const f = floor(type, q.x, q.z, face, 5.2); if (f < 0 || f > 2.1) continue;
          const lot = plot(type, q.x, q.z, face);
          if (row.some(p => !apart(p, lot))) { step = 1; continue; }
          house(type, q.x, q.z, face, S, d); k.take(S - w, S + w, inland);
          row.push(lot); turn++; step = w * 2 + rng.range(0.6, 3.4); break;
        }
        s += step;
      }
    }
  }
  // red sails on the bay, where they can be seen from the road for a long time
  { const list: { x: number; z: number; v: number }[] = []; for (let t = 0; t < 46; t++) { const s = rng.range(0, L), i = Math.round(s - road.s0), a = road.psi[i] + rng.range(-0.5, 0.5), d = rng.range(230, 620), x = road.x[i] - dsin(a) * d, z = road.z[i] - dcos(a) * d; if (coast.edge(x, z) > -70) continue; list.push({ x, z, v: seen(x, sea + 6, z, 90, 800) }); }
    list.sort((a, b) => b.v - a.v); const kept: typeof list = []; for (const q of list) { if (kept.length >= (gale ? 0 : 3) || q.v < 40) break; if (kept.some(o => (o.x - q.x) ** 2 + (o.z - q.z) ** 2 < 260 * 260)) continue; kept.push(q); const n = nearest(q.x, q.z); put('sailer', q.x, sea, q.z, datan2(-coast.dirX, -coast.dirZ) + rng.range(-0.7, 0.7), n.s, n.d, { n: 1 }); } }

  // the boat that is out fishing, and the whale: a die of their own. Both lie where the driver has them before him, the whale so near that one sees its white flippers
  { const die = new Rng(spec.seed, 7743), afloat = (type: string, x: number, z: number, yaw: number, s: number) => { props.push({ type, x, y: sea, z, yaw, s, d: nearest(x, z).d, seed: die.int(0, 65535), n: 1 }); };
    /** 0..1: how plainly something so high above the water is seen from the road at s */
    const from = (s: number, x: number, z: number, up: number, way = 1) => { const i = clamp(Math.round(s - road.s0), 0, road.count - 1), ex = road.x[i], ey = road.y[i] + 1.4, ez = road.z[i], dx = x - ex, dz = z - ez, d = Math.sqrt(dx * dx + dz * dz), a = (dx * -dsin(road.psi[i]) + dz * -dcos(road.psi[i])) * way / d; if (a < 0.8) return 0; for (let q = 1; q < 24; q++) { const t = q / 24; if (ground.height(ex + dx * t, ez + dz * t) > ey + (sea + up - ey) * t - 0.2) return 0; } return clamp((a - 0.8) / 0.1, 0, 1); };
    if (!gale) { let best = 1.5, bx = 0, bz = 0, bs = 0; for (let t = 0; t < 260; t++) { const s = die.range(0, L - 200), i = Math.round(s - road.s0), a = road.psi[i] + die.range(-0.55, 0.55), d = die.range(150, 330), x = road.x[i] - dsin(a) * d, z = road.z[i] - dcos(a) * d; if (coast.edge(x, z) > -78) continue; let v = 0; for (let q = 0; q <= 200; q += 25) v += from(s + q, x, z, 3); if (v > best) { best = v; bx = x; bz = z; bs = s; } }
      if (best > 1.5) afloat('trawler', bx, bz, datan2(-coast.dirX, -coast.dirZ), bs); }
    const list: { x: number; z: number; yaw: number; s: number; v: number }[] = [];
    for (let t = 0; t < 1400; t++) {
      const s = die.range(20, L - 160), i = Math.round(s - road.s0), turn = die.range(-0.62, 0.62), a = road.psi[i] + turn, d = die.range(75, 270), x = road.x[i] - dsin(a) * d, z = road.z[i] - dcos(a) * d; if (coast.edge(x, z) > -21) continue;
      // it leaps when the driver is 40 m on, and once more a good second after that: there it has to be near and well before him
      let v = 0; for (const [on, w] of [[0, 0.4], [20, 1], [40, 1.5], [62, 1.2], [84, 0.6], [106, 0.2]]) { const f = from(s + on, x, z, 1.5); if (on === 40 && f <= 0.3) { v = 0; break; } const i = Math.min(road.count - 1, Math.round(s + on - road.s0)), dx = x - road.x[i], dz = z - road.z[i]; const q = Math.min(1.7, 105 / Math.sqrt(dx * dx + dz * dz)); v += w * f * q * q; } if (v < 0.55) continue;
      for (const side of [1, -1]) { const yaw = a + side * (Math.PI / 2 - 0.25), fx = -dsin(yaw), fz = -dcos(yaw); if (coast.edge(x + fx * 22, z + fz * 22) > -21 || coast.edge(x + fx * 48, z + fz * 48) > -20 || coast.edge(x + fx * 82, z + fz * 82) > -18) continue; list.push({ x, z, yaw, s, v }); }
    }
    list.sort((p, q) => q.v - p.v); const kept: typeof list = []; for (const q of list) { if (kept.length >= (gale ? 1 : 3)) break; if (kept.some(o => Math.abs(o.s - q.s) < 600) || props.some(o => (o.type === 'trawler' || o.type === 'pier') && (o.x - q.x) ** 2 + (o.z - q.z) ** 2 < 85 * 85)) continue; kept.push(q);
      // Keep the water and the gap in the bushes. From the other end call it 40 m before a clear view of the leap.
      let cue = q.s;
      if (spec.back) {
        let best = 0; cue = -1;
        for (let s = 120; s < L - 60; s += 4) {
          const i = Math.round(s - road.s0), dx = q.x - road.x[i], dz = q.z - road.z[i], d = Math.sqrt(dx * dx + dz * dz); if (d > 270) continue;
          const v = from(s, q.x, q.z, 1.5, -1) / d; if (v > best) { best = v; cue = s + 40; }
        }
      }
      if (cue >= 0) afloat('whale', q.x, q.z, q.yaw, cue);
      for (let on = 6; on <= 120; on += 6) { const i = clamp(Math.round(q.s + on - road.s0), 0, road.count - 1), dx = q.x - road.x[i], dz = q.z - road.z[i], d = Math.sqrt(dx * dx + dz * dz), ey = road.y[i] + 1.4; for (let t = 7; t < d; t += 6) { const x = road.x[i] + dx * t / d, z = road.z[i] + dz * t / d; if (coast.edge(x, z) < 0) break; if (ground.height(x, z) + 5 > ey + (sea - ey) * t / d) zones.push({ x, z, r: 3 }); } } } } // no bush between him and it

  // ---------------------------------------------------------------- the old ship on the rocks, only where the sea is wild
  if (gale) { let best = 90, x = 0, z = 0; for (let t = 0; t < 130; t++) { const u = rng.range(-0.28, 0.3) * L, p = shoreAt(u); if (!p) continue; const s = coast.shore(u, [0, 0, 0]); if (s[2] > 0.25) continue; const q = coast.place(u, p.w - rng.range(7, 13)); if (clearOf(q.x, q.z) < 24) continue; const v = seen(q.x, sea + 6, q.z, 60, 420); if (v > best) { best = v; x = q.x; z = q.z; } }
    if (best > 90) { const h = 14, gx = coast.rough(x + h, z) - coast.rough(x - h, z), gz = coast.rough(x, z + h) - coast.rough(x, z - h), n = nearest(x, z); put('wreck', x, sea + 0.4, z, datan2(-gz, gx) + rng.range(-0.35, 0.35), n.s, n.d); } }

  // ---------------------------------------------------------------- stones that stood here before anybody knew what for
  { let best = 1e9, bx = 0, bz = 0, bs = 0; for (let t = 0; t < 220; t++) { const s = rng.range(0.16, 0.84) * L, side = rng.chance(0.5) ? 1 : -1, S = Math.round(s), off = rng.range(17, 44), p = at(S, side * (half(S, side) + off)), e = coast.edge(p.x, p.z); if (e < 15 || clearOf(p.x, p.z) < 14 || k.onBranch(p.x, p.z, 10)) continue; let low = 1e9, high = -1e9; for (let q = 0; q < 8; q++) { const y = ground.height(p.x + 8 * dcos(q * Math.PI / 4), p.z + 8 * dsin(q * Math.PI / 4)); low = Math.min(low, y); high = Math.max(high, y); }
      const cost = (high - low) * 9 - seen(p.x, p.y + 2, p.z, 20, 240) * 0.25 + Math.min(120, e) * 0.10 - (p.y - at(S, 0).y) * 1.5; if (high - low < 3.4 && cost < best) { best = cost; bx = p.x; bz = p.z; bs = S; } }
    if (best < 1e9) { const n = 9, a0 = rng.range(0, 6.28); for (let q = 0; q < n; q++) { if (q === 6) continue; const a = a0 + q * 2 * Math.PI / n, r = 7.4 + rng.range(-0.3, 0.3), x = bx + r * dcos(a), z = bz + r * dsin(a), y = ground.height(x, z), kind = q === 2 ? 3 : q % 3; put('standing' + kind, x, y - 0.1, z, datan2(-dcos(a), -dsin(a)) + rng.range(-0.2, 0.2), bs, 0); k.out.circle(x, z, 0.6, y + 2.4, Hit.Rock); } zones.push({ x: bx, z: bz, r: 9.5 }); } }

  // ---------------------------------------------------------------- cottages by themselves, each with a piece of white wall
  { const kinds = ['cottage1', 'cabin', 'cottage2', 'barn', 'cabin', 'cottage1'], want = Math.round(2 + L / 900); let built = 0;
    for (let t = 0; t < 420 && built < want; t++) {
      const type = kinds[built % kinds.length], s = Math.round(rng.range(90, L - 60)), side = rng.chance(0.5) ? 1 : -1, off = rng.range(9, 30), d = side * (half(s, side) + off), p = at(s, d), yaw = p.psi + side * Math.PI / 2 + rng.range(-0.35, 0.35), w = SIZE[type][0]; if (!k.free(s - w - 2, s + w + 2, side)) continue; const f = floor(type, p.x, p.z, yaw, 6.5); if (f < 0 || f > 1.9) continue;
      if (props.some(q => SIZE[q.type] && (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 130 * 130)) continue; house(type, p.x, p.z, yaw, s, d); built++;
      if (off > 12.5 && type !== 'barn') { const e = off - SIZE[type][1] - 4.2; for (const [a, b] of [[-w - 1, -1.6], [1.6, w + 1]]) { const run: number[] = []; for (let q = 0; q <= 4; q++) { const S = s + a + (b - a) * q / 4, g = at(S, side * (half(S, side) + e)); if (clearOf(g.x, g.z) < 3) { run.length = 0; break; } run.push(g.x, g.y - 0.05, g.z); } if (run.length) wall('whitewall', run, 0.9); } }
      if (rng.chance(0.6)) { const S = s + (rng.chance(0.5) ? w + 4 : -w - 4), g = at(S, side * (half(S, side) + 4.4)); if (clearOf(g.x, g.z) > 3.4 && !k.onBranch(g.x, g.z, 2)) { put('creels' + rng.int(0, 1), g.x, g.y - 0.04, g.z, g.psi + side * Math.PI / 2, S, side * (half(S, side) + 4.4)); zones.push({ x: g.x, z: g.z, r: 1.9 }); k.out.circle(g.x, g.z, 0.9, g.y + 1, Hit.Bush); } }
      k.take(s - w - 2, s + w + 2, side);
    }
  }
  // ---------------------------------------------------------------- a bench at the finest look-out, and one more
  { const list: { s: number; side: number; v: number }[] = []; for (let s = 70; s < L - 40; s += 14) for (const side of [-1, 1]) { const p = at(s, side * (half(s, side) + 4)), e = coast.edge(p.x, p.z); if (e < 5 || e > 24 || clearOf(p.x, p.z) < 3 || !k.free(s - 2, s + 2, side)) continue; const q = at(s, side * (half(s, side) + 40)); if (coast.edge(q.x, q.z) > -4) continue; list.push({ s, side, v: p.y - sea - e }); }
    list.sort((a, b) => b.v - a.v); const got: number[] = []; for (const q of list) { if (got.length >= 2) break; if (got.some(o => Math.abs(o - q.s) < 700)) continue; got.push(q.s); const d = q.side * (half(q.s, q.side) + 4), p = at(q.s, d); put('bench', p.x, p.y - 0.05, p.z, p.psi - q.side * Math.PI / 2, q.s, d); zones.push({ x: p.x, z: p.z, r: 1.8 }); k.out.circle(p.x, p.z, 0.7, p.y + 0.8, Hit.Post); k.take(q.s - 2, q.s + 2, q.side); } }

  // ---------------------------------------------------------------- dry-stone walls: along the lane, more often on the side of the hill than before the view, and up over the fields
  const stones = (path: number[], solid_: boolean) => {
    const pick = new Rng(rng.int(0, 65535), 5); for (let i = 0; i + 5 < path.length; i += 3) { const dx = path[i + 3] - path[i], dy = path[i + 4] - path[i + 1], dz = path[i + 5] - path[i + 2], yaw = datan2(-dz, dx), flat = Math.sqrt(dx * dx + dz * dz), tilt = datan2(dy, flat);
      k.out.add({ kind: pick.pick(WALL_KINDS), weight: 1, scale: [1, 1], radius: 0, height: 1.1, lean: 0 }, (path[i] + path[i + 3]) / 2, (path[i + 1] + path[i + 4]) / 2 - 0.07, (path[i + 2] + path[i + 5]) / 2, yaw, flat / 2, dsin(yaw) * tilt, dcos(yaw) * tilt, pick.next());
      if (solid_) k.out.segment(path[i], path[i + 2], path[i + 3], path[i + 5], 0.32, Math.max(path[i + 1], path[i + 4]) + 1.05, Hit.Wall as HitKind); }
    for (let i = 0; i < path.length; i += 3) zones.push({ x: path[i], z: path[i + 2], r: 1 });
  };
  { let made = 0; const want = Math.round(L / 135);
    for (let t = 0; t < 900 && made < want; t++) {
      const len = rng.range(26, 105), a = Math.round(rng.range(16, L - 60)), b = Math.min(L - 14, a + len), side = rng.chance(0.5) ? 1 : -1, off = 2.7; if (!k.free(a - 1, b + 1, side)) continue; const path: number[] = []; let ok = true, seaward = 0;
      for (let s = a; s <= b && ok; s += 2) { const o = side * (half(s, side) + off + 0.3 * c.n2.at(s / 24, side)), p = at(s, o), i = clamp(Math.round(s - road.s0), 0, road.count - 1); if (clearOf(p.x, p.z) < 1.9 || k.onBranch(p.x, p.z, 1.6) || Math.abs(p.y - road.y[i]) > 1.6 || road.k[i] * side > 0.014 || coast.edge(p.x, p.z) < 4) { ok = false; break; } const e = coast.rough(p.x, p.z), q = at(s, o + side * 22); if (coast.rough(q.x, q.z) < e - 6 && e < 70) seaward++; path.push(p.x, p.y, p.z); }
      if (!ok || path.length < 24 || seaward > 0 && rng.chance(0.72)) continue; stones(path, true); const m = Math.floor(path.length / 6) * 3; props.push({ type: 'wall', x: path[m], y: path[m + 1], z: path[m + 2], yaw: 0, s: (a + b) / 2, d: side * (half((a + b) / 2, side) + off), path, seed: rng.int(0, 65535) }); k.take(a - 1, b + 1, side); made++;
      if (k.free(b + 1.5, b + 6, side) && rng.chance(0.5)) { const p = at(b + 3, side * (half(b + 3, side) + off)); if (clearOf(p.x, p.z) > 1.9 && !k.onBranch(p.x, p.z, 2)) { put('gate', p.x, p.y, p.z, p.psi, b + 3, side * (half(b + 3, side) + off)); zones.push({ x: p.x, z: p.z, r: 2 }); k.take(b, b + 6, side); } }
    }
    for (let t = 0, fields = 0; t < 160 && fields < Math.round(L / 260); t++) { // over the hills: straight as people laid them, whatever the ground does
      const s = Math.round(rng.range(20, L - 20)), side = rng.chance(0.5) ? 1 : -1, p0 = at(s, side * (half(s, side) + 5)), a = p0.psi - side * (Math.PI / 2 + rng.range(-0.45, 0.45)), n = rng.int(26, 85), path: number[] = [], bend = rng.range(-0.004, 0.004); let x = p0.x, z = p0.z, A = a;
      for (let q = 0; q < n; q++) { if (clearOf(x, z) < 4 || coast.edge(x, z) < 6 || k.onBranch(x, z, 3) || props.some(o => SIZE[o.type] && (o.x - x) ** 2 + (o.z - z) ** 2 < 100)) break; path.push(x, ground.height(x, z), z); A += bend; x -= dsin(A) * 2; z -= dcos(A) * 2; }
      if (path.length < 60) continue; stones(path, false); fields++;
    }
  }
}

/** Drifts of flowers where the turf ends: pink thrift on the edge of the cliff, daisies on the verge, foxgloves by the walls, marram on the dunes. */
export function bloom(k: Kit, coast: Coast): void {
  const { carver: c, ground, at, half, clearOf, zones } = k, L = k.L, rng = new Rng(k.spec.seed, 7793), N = c.n1, M = c.n2;
  const pink = [sp('thrift_01', 1, 0.85, 1.7, 0, 0.19), sp('thrift_02', 1, 0.85, 1.7, 0, 0.15)], daisy = sp('sea_daisy_01', 1, 0.8, 1.25, 0, 0.3), glove = sp('foxglove_01', 1, 0.75, 1.2, 0, 1.12), marram = sp('marram_01', 1, 0.75, 1.3, 0, 0.78);
  const near = zones.filter(z => z.r < 40), cells = new Map<number, typeof zones>(), key = (x: number, z: number) => Math.floor(x / 16) * 4096 + Math.floor(z / 16);
  for (const z of near) for (let i = Math.floor((z.x - z.r) / 16); i <= Math.floor((z.x + z.r) / 16); i++) for (let j = Math.floor((z.z - z.r) / 16); j <= Math.floor((z.z + z.r) / 16); j++) { const q = i * 4096 + j, list = cells.get(q); if (list) list.push(z); else cells.set(q, [z]); }
  const taken = (x: number, z: number, r: number) => (cells.get(key(x, z)) ?? []).some(q => (q.x - x) ** 2 + (q.z - z) ** 2 < (q.r * 0.8 + r) ** 2);
  const plant = (s: ReturnType<typeof sp>, x: number, z: number, scale: number) => { const y = ground.height(x, z), gx = ground.height(x + 0.3, z) - y, gz = ground.height(x, z + 0.3) - y; if (gx * gx + gz * gz > 0.09 || y < coast.level + 1.2) return false; k.out.add(s, x, y - 0.015, z, rng.next() * 6.2832, scale, -gz * 2.4, gx * 2.4, rng.next()); return true; };
  let made = 0;
  for (let s = -40; s < L + 90 && made < 5200; s += 1) for (const side of [-1, 1]) {
    const edge = half(s, side), o = side * edge, far = at(s, side * (edge + 17)), here = at(s, o), eFar = coast.rough(far.x, far.z), seaward = eFar < coast.rough(here.x, here.z) - 4 && eFar < 60;
    // the verge: daisies and thrift in patches a few metres long
    const patch = Math.min(1, Math.max(0, (N.at(s / 13, side * 17 + 2.5) - 0.02) * 2.6)), pinker = M.at(s / 47, side * 7 + 9) > (seaward ? -0.35 : 0.22);
    for (let q = 0; q < 5; q++) if (rng.next() < patch * (seaward ? 0.75 : 0.42)) { const d = edge + 0.55 + 3.4 * rng.next() * rng.next() * (seaward ? 1.6 : 1), p = at(s + rng.next(), side * d); const kind = pinker ? pink[rng.int(0, 1)] : daisy; if (clearOf(p.x, p.z) < 0.4 || k.onBranch(p.x, p.z, 0.4) || taken(p.x, p.z, 0.2)) continue; if (plant(kind, p.x, p.z, kind.scale[0] + (kind.scale[1] - kind.scale[0]) * rng.next())) made++; }
    // the edge of the cliff: cushion beside cushion
    if (seaward) for (let q = 0; q < 6; q++) { const p = at(s + rng.next(), side * (edge + 3 + 32 * rng.next())), _ = coast.cut(p.x, p.z, 30), e = coast.inland; if (coast.sand > 0.3 || e < 0.5 || e > 11 || N.at(p.x / 7, p.z / 7) < -0.12 || clearOf(p.x, p.z) < 0.8 || taken(p.x, p.z, 0.2)) continue; if (plant(pink[rng.int(0, 1)], p.x, p.z, 1.0 + 0.8 * rng.next())) made++; }
    // dunes
    if (rng.next() < 0.7) { const p = at(s + rng.next(), side * (edge + 1.5 + 34 * rng.next())), y = ground.height(p.x, p.z); coast.cut(p.x, p.z, 30); if (coast.sand > 0.12 && coast.sand < 0.97 && y > coast.level + 1.7 && clearOf(p.x, p.z) > 1.2 && !taken(p.x, p.z, 0.3) && plant(marram, p.x, p.z, 0.75 + 0.55 * rng.next())) made++; }
  }
  // foxgloves in twos and threes at the foot of walls and houses, on the side away from the road
  for (const p of k.props) if ((p.type === 'wall' || p.type === 'cabin' || p.type === 'cottage1' || p.type === 'cottage2') && rng.chance(0.75)) { const path = p.path, i = path ? Math.floor(rng.next() * (path.length / 3 - 1)) * 3 : 0, x = path ? path[i] : p.x, z = path ? path[i + 2] : p.z, r = path ? 0.8 : 5.2, a = rng.range(0, 6.283); for (let q = 0; q < 5; q++) { const X = x + r * dcos(a) + rng.range(-1.1, 1.1), Z = z + r * dsin(a) + rng.range(-1.1, 1.1); if (clearOf(X, Z) < 1.2 || k.onBranch(X, Z, 0.5)) continue; plant(glove, X, Z, rng.range(0.75, 1.2)); } }
}
