import { Hit, type GroundHit, type StageSpec } from '../contracts.ts';
import { Noise2 } from '../shared/noise.ts';
import { clamp, lerp, smoothstep } from '../shared/mathx.ts';
import type { Branch, Plan, Puddle } from './carve.ts';
import { datan2, dcos, dsin } from './dmath.ts';
import { BLOCKS, FARM, HUMMOCKS, STEPS, WALLS } from './eldvik-kinds.ts';
import { landHeight, type Land } from './land.ts';
import { findRuns, lavaBank, lavaProps, nearRun, type Run, type RunHit, type Taken } from './lava.ts';
import type { Track } from './profile.ts';
import type { Kit } from './props.ts';
import { RUN_UP } from './route.ts';
import type { Burn } from './water.ts';

/** The sights of the volcanic island: where they lie, what they do to the ground, and what stands on them. Other places have none of it. */
export interface Sights { runs: Run[]; fall: Fall | null; pools: Pool[]; /** where vents blow: road position and metres from its middle */ vents: { s: number; d: number; n: number }[] }
/** water over a cliff of columns. (ux, uz) points the way the stream goes on from its foot; the cliff bends round the foot like an open hand */
export interface Fall { x: number; z: number; y: number; ux: number; uz: number; tall: number; wide: number; half: number; s: number; side: number }
export interface Pool { x: number; z: number; r: number; y: number; s: number; d: number }

const at = (t: Track, s: number, d: number): [number, number] => { const i = clamp(Math.round(s) + RUN_UP, 0, t.road.count - 1), p = t.road.psi[i]; return [t.road.x[i] + dcos(p) * d, t.road.z[i] - dsin(p) * d]; };
/** metres to the middle of the nearest road that is not just this piece of it */
const away = (t: Track, x: number, z: number, from = 0, to = -1) => { let best = 1e9; for (let m = 0; m < t.road.count; m += 3) if (m < from || m > to) best = Math.min(best, (t.road.x[m] - x) ** 2 + (t.road.z[m] - z) ** 2); return Math.sqrt(best); };
const straight = (t: Track, s: number, reach: number) => { let k = 0; for (let q = -reach; q <= reach; q += 3) k = Math.max(k, Math.abs(t.road.k[clamp(s + q + RUN_UP, 0, t.road.count - 1)])); return k; };

/** The road goes down into the streams instead of over them: it dips to the water and out again. */
export function wade(land: Land, track: Track, burns: Burn[]): void {
  const r = track.road;
  for (const b of burns) {
    const i0 = b.s + RUN_UP; let c = 0, best = 1e9; for (let i = 0; i < b.count; i++) { const dd = (b.x[i] - r.x[i0]) ** 2 + (b.z[i] - r.z[i0]) ** 2; if (dd < best) { best = dd; c = i; } }
    const nat = (i: number) => landHeight(land, b.x[i], b.z[i]) + track.raise[i0], level = clamp(nat(c) - 0.35, r.y[i0] - 1.15, r.y[i0] - 0.05), dip = level + 0.02 - r.y[i0], L = 42; b.ford = level; b.half = clamp(b.half * 1.7, 1.9, 3.1);
    for (let q = -L; q <= L; q++) { const w = 0.5 + 0.5 * dcos((Math.PI * q) / L); r.y[i0 + q] += dip * w; r.bank[i0 + q] *= 1 - 0.85 * w; }
    for (let q = -L - 1; q <= L + 1; q++) r.grade[i0 + q] = (r.y[i0 + q + 1] - r.y[i0 + q - 1]) / 2;
    b.y[c] = level; for (let i = c + 1; i < b.count; i++) b.y[i] = Math.min(b.y[i - 1] - (i < c + 5 ? 0.006 : 0.02), Math.max(nat(i) - 0.35, i < c + 5 ? -1e9 : b.y[i - 1] - 0.45));
    for (let i = c - 1; i >= 0; i--) b.y[i] = Math.max(b.y[i + 1] + (i > c - 5 ? 0.006 : 0.02), Math.min(nat(i) - 0.35, b.y[i + 1] + (i > c - 5 ? 0.012 : 0.35)));
  }
}

/** Chooses the places for everything else, once the road is where it is. */
export function findSights(spec: StageSpec, land: Land, track: Track, burns: Burn[], branches: readonly Branch[], laybys: Plan['laybys']): Sights {
  const r = track.road, L = r.length, taken: Taken[] = [{ s0: -90, s1: 20, side: 0 }], near = (s: number, side: number, room: number) => taken.some(t => (t.side === side || t.side === 0) && s > t.s0 - room && s < t.s1 + room);
  for (const b of branches) taken.push({ s0: b.s - 14, s1: b.s + 14, side: b.side }); for (const l of laybys) taken.push({ s0: l.s - l.len - 8, s1: l.s + l.len + 8, side: l.side });
  const fall = findFall(land, track, burns); if (fall) taken.push({ s0: fall.s - 46, s1: fall.s + 46, side: fall.side });
  for (const b of burns) taken.push({ s0: b.s - 18, s1: b.s + 18, side: 0 });
  // the geyser: on a straight that one sees along, level ground beside it, about the middle of the road
  const pools: Pool[] = []; let best = -1e9;
  for (let s = 260; s < L - 200; s += 6) for (const side of [-1, 1]) {
    if (near(s, side, 16) || near(s - 40, side, 0) || Math.max(straight(track, s - 45, 60), straight(track, s, 18)) > 0.011) continue;
    const i = s + RUN_UP, half = side < 0 ? r.halfL[i] : r.halfR[i], d = side * (half + 9.5), [x, z] = at(track, s, d); if (away(track, x, z, i - 30, i + 30) < 26) continue;
    const y = landHeight(land, x, z) + track.raise[i], up = y - r.y[i], q = 3.2 - Math.abs(up - 0.3) * 1.6 - Math.abs(s / L - 0.46) * 5 - straight(track, s - 60, 60) * 90; if (Math.abs(up) > 1.8 || q < best) continue;
    best = q; pools[0] = { x, z, r: 2.3, y: clamp(y, r.y[i] - 0.4, r.y[i] + 1.1) + 0.35, s, d };
  }
  for (const p of pools) taken.push({ s0: p.s - 26, s1: p.s + 26, side: Math.sign(p.d) });
  const runs = findRuns(spec, land, track, taken, burns);
  for (const q of runs) taken.push({ s0: q.s0 - 12, s1: q.s1 + 12, side: q.side });
  // vents: on the side the wind comes from, so that one drives through what they breathe
  const vents: Sights['vents'] = [], want = Math.round(L / 330) + 2;
  // two breathe right after the start, across from the lava, so that one knows at once where one is
  for (const s of [46, 104]) { const side = runs.some(q => q.side > 0 && q.s0 < 130) ? -1 : 1, i = s + RUN_UP, d = side * ((side < 0 ? r.halfL[i] : r.halfR[i]) + 5), [x, z] = at(track, s, d), up = landHeight(land, x, z) + track.raise[i] - r.y[i]; if (!near(s, side, 5) && up > -1.5 && up < 3.5) vents.push({ s, d, n: 1.2 }); }
  for (let s = 150; s < L - 60 && vents.length < want; s += 7) {
    const i = s + RUN_UP, across = 0.8 * dcos(r.psi[i]) - 0.6 * dsin(r.psi[i]), side = across > 0 ? -1 : 1, half = side < 0 ? r.halfL[i] : r.halfR[i]; if (Math.abs(across) < 0.45 || near(s, side, 5) || straight(track, s, 22) > 0.02 || vents.some(v => s - v.s < 210)) continue;
    const d = side * (half + 3.4 + 1.6 * ((s * 7) % 10) / 10), [x, z] = at(track, s, d), up = landHeight(land, x, z) + track.raise[i] - r.y[i]; if (up < -1 || up > 1.4) continue;
    vents.push({ s, d, n: 0.7 + 0.5 * ((s * 13) % 10) / 10 });
  }
  return { runs, fall, pools, vents };
}

/** The stream that comes down from the higher ground gets a cliff to fall over, a stone's throw above the ford. */
function findFall(land: Land, track: Track, burns: Burn[]): Fall | null {
  const r = track.road; let best: Fall | null = null, score = -1e9, chosen: Burn | null = null, foot = 0;
  for (const b of burns) {
    if (b.ford === undefined || b.s < 180) continue; const i0 = b.s + RUN_UP; let c = 0, dd = 1e9; for (let i = 0; i < b.count; i++) { const q = (b.x[i] - r.x[i0]) ** 2 + (b.z[i] - r.z[i0]) ** 2; if (q < dd) { dd = q; c = i; } }
    for (let f = c - 11; f >= Math.max(3, c - 17); f--) {
      const x = b.x[f], z = b.z[f]; let ux = b.x[f + 4] - x, uz = b.z[f + 4] - z; const l = Math.sqrt(ux * ux + uz * uz); ux /= l; uz /= l; const gap = away(track, x, z); if (gap < 19) continue;
      const tall = 9.4, side = (x - r.x[i0]) * dcos(r.psi[i0]) - (z - r.z[i0]) * dsin(r.psi[i0]) < 0 ? -1 : 1; let wide = 42; // no part of the cliff may come near any piece of the road, in front of it or behind it
      const rim = (v: number, e: number): [number, number] => { const u = e - bow(v); return [x - ux * u - uz * v, z - uz * u + ux * v]; };
      for (let v = 3; v <= wide; v += 3) for (const q of [-v, v]) for (const e of [0, 14, 30]) { const [px, pz] = rim(q, e); if (away(track, px, pz) < (e ? 17 : 13)) wide = Math.min(wide, v - 3); }
      const slope = landHeight(land, x - ux * 24, z - uz * 24) - landHeight(land, x + ux * 10, z + uz * 10), q = wide * 0.12 - Math.abs(gap - 25) * 0.1 + clamp(slope, -1, 5) * 0.5 - Math.abs(b.s / r.length - 0.62) * 2; if (wide < 21 || q < score) continue;
      score = q; chosen = b; foot = f; best = { x, z, y: b.y[f], ux, uz, tall, wide, half: 1.7, s: b.s, side };
    }
  }
  if (best && chosen) { for (let i = 0; i < foot; i++) chosen.fade[i] = 0; chosen.fade[foot] = chosen.fade[foot + 1] = 1; }
  return best;
}
/** how far the cliff comes forward `v` metres to the side of the fall */
const bow = (v: number) => { const a = Math.abs(v); return a < 26 ? 0.0135 * a * a : 0.0135 * 676 + 0.35 * (a - 26); };

const spot = { e: 0, v: 0 };
/** place relative to the cliff: e metres behind its face, v metres to the side. False far away */
function atFall(f: Fall, x: number, z: number): boolean { const dx = x - f.x, dz = z - f.z; if (dx * dx + dz * dz > 140 * 140) return false; const u = -(dx * f.ux + dz * f.uz); spot.v = -dx * f.uz + dz * f.ux; spot.e = u + bow(spot.v); return Math.abs(spot.v) < f.wide && spot.e > -9 && spot.e < 100; }
/** how tall the cliff is there */
const rise = (f: Fall, v: number) => f.tall * smoothstep(f.wide, f.wide * 0.5, Math.abs(v)) * (1 - 0.13 * smoothstep(3.4, 1.2, Math.abs(v)));

/** no tall cutting where something else already stands or flows beside the road */
export function calmBanks(plan: Plan, left: Float32Array, right: Float32Array): void {
  const q = plan.sights!, still = (s0: number, s1: number, side: number) => { for (let i = Math.max(0, Math.round(s0) + RUN_UP); i <= Math.min(left.length - 1, s1 + RUN_UP); i++) (side < 0 ? left : right)[i] = 0; };
  for (const r of q.runs) still(r.s0 - 30, r.s1 + 30, r.side); if (q.fall) still(q.fall.s - 60, q.fall.s + 60, q.fall.side); for (const p of [...q.pools, ...q.vents]) still(p.s - 28, p.s + 28, Math.sign(p.d)); for (const b of plan.burns) for (const side of [-1, 1]) still(b.s - 24, b.s + 24, side);
}
/** the water on the road itself is a puddle that reaches right across */
export const fords = (plan: Plan): Puddle[] => plan.burns.filter(b => b.ford !== undefined).map(b => { const r = plan.track.road, i = b.s + RUN_UP; return { s: b.s, d: (r.halfR[i] - r.halfL[i]) / 2, a: b.half + 1.2, b: (r.halfL[i] + r.halfR[i]) * 0.95, depth: 0.19, level: b.ford!, x: r.x[i], z: r.z[i], seed: b.s % 97 }; });

const got = { h: 0, rock: 0, wet: -1 };
/** What the cliff and the pools do to the ground at (x, z): its new height, how much bare rock, and whether water stands there (wet >= 0). */
export function sightGround(q: Sights, x: number, z: number, h: number, wobble: number): { h: number; rock: number; wet: number } {
  got.h = h; got.rock = 0; got.wet = -1; const f = q.fall;
  if (f && atFall(f, x, z)) {
    const { e, v } = spot, up = rise(f, v), t = smoothstep(0.1, 1.5, e + 0.5 * wobble), here = smoothstep(0, 3, up), toe = lerp(h, Math.min(h, f.y + 0.5 + 0.05 * Math.abs(v)), smoothstep(-9, -4, e) * smoothstep(6, 1, e) * here);
    got.h = lerp(toe + up * t * smoothstep(96, 34, e), lerp(toe, f.y + up, t), smoothstep(14, 2, e) * here); // its foot and its edge are level where columns stand, whatever the hill did before
    got.rock = smoothstep(-2.5, -0.4, e) * smoothstep(9, 2.5, e + 2 * wobble) * smoothstep(0.3, 1.5, up);
  }
  for (const p of q.pools) {
    const dx = x - p.x, dz = z - p.z, d = Math.sqrt(dx * dx + dz * dz) - p.r + 0.35 * wobble; if (d > 11) continue;
    if (d <= 0) { got.h = p.y; got.wet = 1; got.rock = 0; } else { got.h = lerp(h, p.y + 0.16 - 0.055 * d - 0.012 * d * d, smoothstep(11, 2.5, d)); got.wet = Math.max(got.wet, 0.62 * smoothstep(4.5, 0.4, d + wobble)); got.rock = Math.max(got.rock, 0.55 * smoothstep(5, 1, d + wobble)); }
  }
  return got;
}

const lava: RunHit = { e: 0, y: 0, half: 0, heat: 0 }, flow = { h: 0, e: 99, y: 0 };
/** What a lava river does to the ground: the height, how far it is to the lava, and the lava's own height. Far away the ground is coarse: there the bed is dug wider, so that no bank covers the lava. */
export function lavaGround(q: Sights, x: number, z: number, h: number, wobble: number, fine: number, cell: number): { h: number; e: number; y: number } {
  flow.h = h; flow.e = 99; if (!q.runs.length || !nearRun(q.runs, x, z, 26, lava)) return flow;
  flow.e = lava.e + 0.45 * wobble * smoothstep(-0.2, 1.5, lava.e) - (cell > 1 ? cell * 0.4 : 0); flow.y = lava.y; flow.h = lavaBank(h, lava, flow.e, wobble, fine, cell); return flow;
}

// ------------------------------------------------------------------------------------------------ what stands there

/** A wall that looks along (fx, fz), solid at its face. */
function wall(k: Kit, w: (typeof WALLS)[number], x: number, y: number, z: number, fx: number, fz: number, scale: number): void {
  k.out.add(w, x, y, z, datan2(fx, fz) + k.rng.range(-0.07, 0.07), scale, 0, 0, k.rng.next()); k.zones.push({ x, z, r: w.wide * scale * 0.5 }); const a = w.wide * scale * 0.47; k.out.segment(x - fz * a, z + fx * a, x + fz * a, z - fx * a, 0.7, y + w.height * scale, Hit.Rock);
}

/** what stands and steams beside the road, before anything else looks for room there */
export function dressFirst(k: Kit): void {
  const { rng, props, track, land, L, out, zones, half, ix } = k, road = track.road, sights = k.carver.plan.sights!, { runs, fall: f, pools, vents } = sights, keep = (x: number, z: number, r: number) => zones.push({ x, z, r }), height = (x: number, z: number) => k.ground.height(x, z);
  for (const q of runs) k.take(q.s0 - 4, q.s1 + 4, q.side); if (f) k.take(f.s - 34, f.s + 34, f.side); for (const p of pools) { k.take(p.s - 20, p.s + 20, Math.sign(p.d)); keep(p.x, p.z, p.r + 4); } for (const v of vents) k.take(v.s - 5, v.s + 5, Math.sign(v.d));
  props.push(...lavaProps(land, runs, height));

  // ---- the cliff with the fall: columns shoulder to shoulder, those behind the water a little lower and further back
  if (f) {
    const put = (v: number, behind: number, drop: number) => { const up = rise(f, v); if (up < 1.5) return; const u = behind - bow(v), e = 0.02, slope = (bow(v + e) - bow(v - e)) / (2 * e), l = Math.sqrt(1 + slope * slope); // the face stands square to the bent line
      const fx = (f.ux + slope * f.uz) / l, fz = (f.uz - slope * f.ux) / l, w = up > 6.6 ? rng.pick(WALLS.slice(0, 2)) : WALLS[2], scale = clamp((up + 0.25 - drop) / w.height, 0.32, 1.25), x = f.x - f.ux * u - f.uz * v, z = f.z - f.uz * u + f.ux * v; wall(k, w, x, Math.min(height(x + fx * 1.2, z + fz * 1.2), f.y + 0.6) - 0.35, z, fx, fz, scale); };
    put(0, 1.5, 0.9); for (const side of [-1, 1]) { let v = 5.9; while (v < f.wide) { put(side * v, -0.9 + rng.range(-0.35, 0.35), 0); v += 6.9 * clamp(rise(f, v) / f.tall, 0.42, 1); } }
    props.push({ type: 'fall', x: f.x + f.ux * 0.9, y: f.y, z: f.z + f.uz * 0.9, yaw: datan2(f.ux, f.uz), s: f.s, d: f.side * 26, n: rise(f, 0) - 0.2, wide: [f.half] });
    for (let q = 0; q < 11; q++) { const v = rng.range(-9, 9), u = rng.range(-7.5, -1.4), x = f.x - f.ux * u - f.uz * v, z = f.z - f.uz * u + f.ux * v; if (Math.abs(v) < 2.6 && u < -2.5) continue; const s = rng.pick([...STEPS, ...BLOCKS]), scale = rng.range(0.45, 0.95) * (s.height > 1.5 ? 0.6 : 1); out.add(s, x, height(x, z) - 0.18 * scale, z, rng.next() * 6.28, scale, 0, 0, rng.next()); out.circle(x, z, s.radius * scale, height(x, z) + s.height * scale, Hit.Rock); keep(x, z, s.radius * scale); }
  }

  // ---- hot water, steam
  for (const p of pools) { const side = Math.sign(p.d), psi = road.psi[ix(p.s)], yaw = datan2(side * dcos(psi), -side * dsin(psi)); props.push({ type: 'geyser', x: p.x, y: p.y, z: p.z, yaw, s: p.s, d: p.d, n: 1, seed: rng.int(0, 65535) }); for (let q = 0; q < 7; q++) { const a = q * 0.9 + rng.range(-0.3, 0.3), o = p.r + rng.range(0.6, 2.2), x = p.x + o * dcos(a), z = p.z + o * dsin(a), scale = rng.range(0.22, 0.5); out.add(BLOCKS[q & 1], x, height(x, z) - 0.1, z, a, scale, 0, 0, rng.next()); }
    const path = k.run(p.s - 4, p.s + 4, () => p.d + side * 9); if (path.every((_, i) => i % 3 || k.clearOf(path[i], path[i + 2]) > 9 && Math.abs(path[i + 1] - p.y) < 1.6)) { const m = Math.floor(path.length / 6) * 3; props.push({ type: 'crowd', x: path[m], y: path[m + 1], z: path[m + 2], yaw, s: p.s, d: p.d + side * 9, path, n: 7, seed: rng.int(0, 65535) }); k.clearRun(path, 2.2); } } // people wait for it, at a good distance
  for (const v of vents) {
    const p = k.at(v.s, v.d); if (k.clearOf(p.x, p.z) < 2) continue; props.push({ type: 'vent', x: p.x, y: p.y, z: p.z, yaw: p.psi, s: v.s, d: v.d, n: v.n, seed: rng.int(0, 65535) }); keep(p.x, p.z, 1.4);
    for (let q = 0; q < 5; q++) { const a = q * 1.257 + rng.range(-0.4, 0.4), o = rng.range(0.45, 0.9), scale = rng.range(0.3, 0.62), b = BLOCKS[q & 1]; out.add(b, p.x + o * dcos(a), p.y - 0.12, p.z + o * dsin(a), a, scale, 0, 0, rng.next()); }
  }

  // ---- the farm: level green ground a little way off, its gables towards the road, the hill behind it
  let best = 1e9, home: { s: number; side: number; o: number; y: number } | null = null;
  for (let s = 220; s < L - 120; s += 9) for (const side of [-1, 1]) for (const o of [24, 31, 38]) {
    if (!k.free(s - 16, s + 16, side)) continue; const d = side * (half(s, side) + o), p = k.at(s, d); if (k.clearOf(p.x, p.z) < 20 || k.onBranch(p.x, p.z, 12)) continue;
    let low = 1e9, high = -1e9; for (const a of [-9, 0, 9]) for (const b of [-4, 0, 4]) { const g = k.at(s + a, d + side * b).y; low = Math.min(low, g); high = Math.max(high, g); } const up = p.y - road.y[ix(s)], back = k.at(s, d + side * 11).y - p.y;
    const score = (high - low) * 1.1 + Math.abs(up - 0.8) * 0.5 - clamp(back, -1, 2.5) * 0.7 + Math.abs(s / L - 0.74) * 5 + o * 0.02 + straight(track, s - 30, 40) * 20; if (high - low > 2.6 || up < -1.5 || up > 4 || score > best) continue; best = score; home = { s, side, o, y: clamp(lerp(low, high, 0.3), p.y - 0.45, p.y + 0.45) };
  }
  if (home) {
    const { s, side, o } = home, p = k.at(s, side * (half(s, side) + o)), turn = rng.range(-0.22, 0.22), fx = -side * dcos(p.psi + turn), fz = side * dsin(p.psi + turn), yaw = datan2(fx, fz); out.add(FARM, p.x, home.y, p.z, yaw, 1, 0, 0, 0.5); keep(p.x - fx * 4, p.z - fz * 4, 11.5);
    out.segment(p.x - fz * 9, p.z + fx * 9, p.x + fz * 9, p.z - fx * 9, 1, home.y + 4, Hit.Building); k.take(s - 14, s + 14, side); props.push({ type: 'turf', x: p.x, y: home.y, z: p.z, yaw, s, d: side * (half(s, side) + o), seed: rng.int(0, 65535), n: 1 });
  }

  // ---- and the hidden people: here one leaves them a house of their own, knee-high, with a light in it. Whoever looks out of the window finds it
  let homes = 0; for (let s = 150; s < L - 60 && homes < 3; s += 11) {
    const side = rng.chance(0.5) ? -1 : 1, d = side * (half(s, side) + 4.4), p = k.at(s, d); if (!k.free(s - 4, s + 4, side) || straight(track, s, 14) > 0.012 || k.clearOf(p.x, p.z) < 3.4 || Math.abs(p.y - road.y[ix(s)]) > 0.9 || Math.abs(k.at(s, d + side * 1.4).y - p.y) > 0.35) continue;
    const turn = rng.range(-0.3, 0.3), fx = -side * dcos(p.psi + turn), fz = side * dsin(p.psi + turn), yaw = datan2(fx, fz), scale = 0.15; out.add(FARM, p.x, p.y - 0.03, p.z, yaw, scale, 0, 0, 0.5); keep(p.x, p.z, 1.9); out.segment(p.x - fz * 1.3, p.z + fx * 1.3, p.x + fz * 1.3, p.z - fx * 1.3, 0.2, p.y + 0.6, Hit.Bush);
    k.take(s - 4, s + 4, side); props.push({ type: 'turf', x: p.x, y: p.y - 0.03, z: p.z, yaw, s, d, seed: rng.int(0, 65535), n: scale }); homes++; s += L * 0.24;
  }
}

const POSTS = 25;
/** black columns where the road was cut through a shoulder of rock, as far as nobody else stands there; and the fields of old lava */
export function dressLast(k: Kit): void {
  const { rng, track, L, half, ix } = k, road = track.road;
  for (const side of [-1, 1]) {
    const B = side < 0 ? k.carver.bluffL : k.carver.bluffR; let last = -1e9;
    for (let s = 24; s < L + 60; s += 1) {
      const i = ix(s), tall = B[i]; if (tall < 1.5 || s < last || !k.free(s - 4, s + 4, side) || Math.abs(road.k[i]) > 0.03) continue;
      const w = rng.pick(WALLS), toe = half(s, side) + 2.7, back = k.at(s, side * (toe + 5)), up = back.y - road.y[i]; if (up < 2) continue; const scale = clamp((up + rng.range(0.6, 1.8)) / w.height, 0.45, 1.05), p = k.at(s, side * (toe + 0.25 * scale)); if (k.clearOf(p.x, p.z) < 1.8) continue;
      const fx = -side * dcos(p.psi), fz = side * dsin(p.psi); wall(k, w, p.x, road.y[i] - 0.5, p.z, fx, fz, scale); last = s + w.wide * scale * (rng.chance(0.85) ? 0.84 : rng.range(1.3, 2)); k.take(s - w.wide * scale * 0.5, s + w.wide * scale * 0.5, side);
    }
  }
  // ---- yellow posts, so that one sees where the road goes when everything is black or the ash falls
  for (let s = -75; s < L + 160; s += POSTS) for (const side of [-1, 1]) { const d = side * (half(s, side) + 1.15), p = k.at(s, d); if (k.clearOf(p.x, p.z) < 0.7 || k.onBranch(p.x, p.z, 0.6) || k.wetAt(p.x, p.z) > 0.6) continue; k.add('stika', s, d, p.psi, {}, 0.5); }
  // ---- old lava: a field of hummocks, as thick as the ground is rough there, none where the black sand lies open
  const noise = new Noise2(k.spec.seed ^ 0x3055), hit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, wet: 0, s: 0, d: 0 } as GroundHit; let many = 0;
  for (let s = -50; s < L + 130 && many < 1500; s += 2.6) for (const side of [-1, 1]) for (let q = 0; q < 3; q++) {
    const o = 3.2 + 42 * rng.next() * rng.next(), p = k.at(s + rng.range(-1.3, 1.3), side * (half(s, side) + o)), thick = noise.at(p.x / 34, p.z / 34) + 0.45 * noise.at(p.x / 11, p.z / 11), roll = rng.next(), size = rng.next(), turn = rng.next() * 6.28; if (thick < 0.02 + 0.5 * roll) continue;
    const h = rng.pick(HUMMOCKS), scale = lerp(h.scale[0], h.scale[1], size * size) * (o < 7 ? 0.62 : 1), r = h.radius * scale; k.ground.sample(p.x, p.z, hit); if (hit.wet > 0.6 || hit.ny < 0.86 || k.clearOf(p.x, p.z) < 2 + r || k.onBranch(p.x, p.z, r + 1) || k.zones.some(z => (z.x - p.x) ** 2 + (z.z - p.z) ** 2 < (z.r + r) ** 2)) continue;
    const gap = nearRun(k.carver.plan.sights!.runs, p.x, p.z, 12, lava) ? lava.e : 99; if (gap < 9) continue;
    k.out.add(h, p.x, hit.y - 0.22 * scale, p.z, turn, scale, hit.nx * 0.8, hit.nz * 0.8, rng.next()); many++; if (o - r < 14) k.out.circle(p.x, p.z, r * 0.82, hit.y + h.height * scale * 0.8, Hit.Rock);
  }
}
