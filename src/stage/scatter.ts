import { dcos, dsin, dpow } from './dmath.ts';
import { Hit, Surface, type Ground, type GroundHit, type HitKind, type ScatterGroup } from '../contracts.ts';
import { Rng, hash01 } from '../shared/rng.ts';
import { clamp, saturate, smoothstep } from '../shared/mathx.ts';
import { type Carver } from './carve.ts';
import { Stand } from './forest.ts';
import { LATER, PLACE, type Later } from './places.ts';
import { widest } from './profile.ts';
import { Built } from './built.ts';
import { SOFT, reachOf } from './kinds.ts';
import { SPECIES, type Species } from './species.ts';

export const MAX_TREES = 45000, MAX_OTHER = 25000;

const RING = [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]] as const;

export interface Zone { x: number; z: number; r: number }

/** Collects plants and stones, and what of them is solid near the road. */
export class Collector {
  private map = new Map<string, number[]>(); circles: number[] = []; segments: number[] = [];
  add(sp: Species, x: number, y: number, z: number, yaw: number, scale: number, leanX: number, leanZ: number, rnd: number) {
    let a = this.map.get(sp.kind); if (!a) this.map.set(sp.kind, a = []); a.push(x, y, z, yaw, scale, leanX, leanZ, rnd);
  }
  circle(x: number, z: number, r: number, top: number, kind: HitKind) { this.circles.push(x, z, r, top, kind); }
  segment(x0: number, z0: number, x1: number, z1: number, half: number, top: number, kind: HitKind) { this.segments.push(x0, z0, x1, z1, half, top, kind); }
  /** how far each kind has come, for `thin` */
  mark() { return new Map([...this.map].map(([kind, a]) => [kind, a.length])); }
  /** takes away what has grown inside these circles since `mark`, and what was solid about it */
  thin(circles: readonly Zone[], since: ReadonlyMap<string, number>) {
    const gone = new Set<string>(); if (!circles.length) return;
    for (const [kind, a] of this.map) {
      let n = since.get(kind) ?? 0; for (let i = n; i < a.length; i += 8) { if (circles.some(q => (q.x - a[i]) ** 2 + (q.z - a[i + 2]) ** 2 < (q.r + 0.5) ** 2)) { gone.add(a[i] + ' ' + a[i + 2]); continue; } if (n !== i) for (let k = 0; k < 8; k++) a[n + k] = a[i + k]; n += 8; }
      a.length = n;
    }
    const c = this.circles; let n = 0; for (let i = 0; i < c.length; i += 5) { if (gone.has(c[i] + ' ' + c[i + 1])) continue; if (n !== i) for (let k = 0; k < 5; k++) c[n + k] = c[i + k]; n += 5; } c.length = n;
  }
  /** takes away soft plants whose leaves reach into a wall; nothing else notices */
  prune(built: Built) {
    for (const [kind, a] of this.map) { const reach = SOFT[kind]; if (!reach) continue; let n = 0; for (let i = 0; i < a.length; i += 8) { if (built.touches(a[i], a[i + 2], reach * 0.85 * a[i + 4])) continue; if (n !== i) for (let k = 0; k < 8; k++) a[n + k] = a[i + k]; n += 8; } a.length = n; }
  }
  groups(): ScatterGroup[] { return [...this.map.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([kind, a]) => ({ kind, count: a.length / 8, data: new Float32Array(a) })); }
}

/** a coarse map of distance to the road, so that far cells are skipped without asking for each tree */
class RoadDistance {
  private d: Float32Array; private n: number; private x0: number; private z0: number; private cell = 16;
  constructor(c: Carver, half: number) {
    const r = c.plan.track.road; this.x0 = this.z0 = -half; this.n = Math.ceil((2 * half) / this.cell) + 1; const n = this.n, d = this.d = new Float32Array(n * n).fill(1e6);
    for (let i = 0; i < r.count; i += 4) { const a = clamp(Math.round((r.x[i] + half) / 16), 0, n - 1), b = clamp(Math.round((r.z[i] + half) / 16), 0, n - 1); d[b * n + a] = 0; }
    const w = 1.41421;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * n + i; let v = d[o]; if (i) v = Math.min(v, d[o - 1] + 1); if (j) { v = Math.min(v, d[o - n] + 1); if (i) v = Math.min(v, d[o - n - 1] + w); if (i < n - 1) v = Math.min(v, d[o - n + 1] + w); } d[o] = v; }
    for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) { const o = j * n + i; let v = d[o]; if (i < n - 1) v = Math.min(v, d[o + 1] + 1); if (j < n - 1) { v = Math.min(v, d[o + n] + 1); if (i < n - 1) v = Math.min(v, d[o + n + 1] + w); if (i) v = Math.min(v, d[o + n - 1] + w); } d[o] = v; }
  }
  at(x: number, z: number) { const i = clamp(Math.round((x - this.x0) / 16), 0, this.n - 1), j = clamp(Math.round((z - this.z0) / 16), 0, this.n - 1); return this.d[j * this.n + i] * 16; }
}

/** `pause` lets the page draw a picture now and then: a wood takes a quarter of a second to plant, that of the island several times as long */
export async function scatter(c: Carver, ground: Ground, keepClear: Zone[], out: Collector, pause: () => Promise<void>): Promise<void> {
  const { plan } = c, { spec, land, track } = plan, later = LATER[spec.place as keyof typeof LATER] as Later | undefined, P = PLACE[spec.place], S = SPECIES[spec.place], road = track.road, seed = spec.seed, hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, wet: 0, s: 0, d: 0 };
  const FAR = 1900, half = Math.ceil((land.reach + 700) / 64) * 64, dist = new RoadDistance(c, half + 1300), rng = new Rng(seed, 77);
  const pick = (list: Species[], r: number): Species => { let sum = 0; for (const s of list) sum += s.weight; r *= sum; for (const s of list) { r -= s.weight; if (r <= 0) return s; } return list[list.length - 1]; };
  // thousands of circles beside a long road: only those near by are asked, square by square
  const squares = new Map<number, Zone[]>(), SQ = 24, sq = (i: number, j: number) => i * 65536 + j; if (keepClear.length > 4000) for (const q of keepClear) { const R = q.r + 8; for (let i = Math.floor((q.x - R) / SQ); i <= Math.floor((q.x + R) / SQ); i++) for (let j = Math.floor((q.z - R) / SQ); j <= Math.floor((q.z + R) / SQ); j++) { const k = sq(i, j), l = squares.get(k); if (l) l.push(q); else squares.set(k, [q]); } }
  const blocked = (x: number, z: number, r: number) => { for (const q of squares.size && r <= 8 ? squares.get(sq(Math.floor(x / SQ), Math.floor(z / SQ))) ?? [] : keepClear) if ((q.x - x) ** 2 + (q.z - z) ** 2 < (q.r + r) ** 2) return true; return false; };
  const onBranch = (x: number, z: number, r: number) => { for (const b of plan.branches) { if ((b.to === undefined || spec.place === 'soggy') && (b.x[0] - x) ** 2 + (b.z[0] - z) ** 2 > 90 * 90) continue; /* a track into the wood is short, the longer way of a circuit is not. (Nothing grows on that of Soggy Bottom, and its plants stay where they are) */ for (let i = 0; i < b.count; i += 2) if ((b.x[i] - x) ** 2 + (b.z[i] - z) ** 2 < (b.half + r) ** 2) return true; } return false; };
  /** the lap has walls and houses all along: no leaf may reach into them, and nothing grows on gravel (`hit` is where it would stand) */
  const built = later?.drawn ? new Built(out.segments) : null, soaked = (x: number, z: number) => { if (!built || !land.coast) return false; ground.sample(x, z, hit); return hit.y < land.coast.level + land.coast.dry || hit.surface === Surface.Sand; }, barred = (s: Species, x: number, z: number, scale: number) => !!built && (soaked(x, z) || hit.surface === Surface.Gravel || hit.surface === Surface.Tarmac || built.touches(x, z, reachOf(s, scale)));
  /** metres beyond the road's edge that must stay free of anything solid */
  const margin = (s: number, d: number) => { const i = clamp(Math.round(s - road.s0), 0, road.count - 1); let k = 0; for (let q = -12; q <= 12; q += 6) { const v = road.k[clamp(i + q, 0, road.count - 1)]; if (Math.abs(v) > Math.abs(k)) k = v; } const outside = k * d > 0; return Math.abs(k) > 0.004 && outside ? 2.6 : 1.7; };
  const wideL = widest(road.halfL), wideR = widest(road.halfR), edgeAt = (s: number, d: number) => { const i = clamp(Math.round(s - road.s0), 0, road.count - 1); return Math.abs(d) - (d < 0 ? wideL[i] : wideR[i]); };
  /** what the wind has shaped looks where the wind goes */
  const turned = (s: Species, yaw: number) => (s.bent && land.coast ? land.coast.lee + (yaw - Math.PI) * 0.11 : yaw);
  const setAt = (s: number, d: number) => { const i = clamp(Math.round(s - road.s0), 0, road.count - 1); return d < 0 ? c.setL[i] : c.setR[i]; };

  // ---------------------------------------------------------------- trees, in planted rows or natural spacing
  const most = Math.round(MAX_OTHER * Math.max(1, later?.drawn ? road.length / 9000 : 1)), { skirts, lush, stones } = P, mostTrees = MAX_TREES - 400 - Math.ceil(road.count * 1.1 * Math.min(1, skirts)); // the small ones at the edge of the wood come later
  const budget = { trees: 0 }, cellSize = 64, reachCells = Math.ceil((half + 1200) / cellSize);
  // how many trees to keep at a distance from the road: full near it, thinning outwards but never to nothing
  const keepAt = (d: number) => d < 45 ? 1 : d < 110 ? 1 - 0.62 * smoothstep(45, 110, d) : d < 420 ? 0.38 - 0.3 * smoothstep(110, 420, d) : 0.08 - 0.055 * smoothstep(420, FAR, d);
  const spacing = 1 / Math.sqrt(P.density * 1.12);
  /** crowns that touch: a tall forest pine lost its lower boughs in the shade of its neighbours, and needs them round it */
  const closed = (x: number, z: number, h: number) => c.forest.at(x + 10, z + 3, h) >= 0.52 && c.forest.at(x - 10, z - 3, h) >= 0.52 && c.forest.at(x + 3, z - 10, h) >= 0.52 && c.forest.at(x - 3, z + 10, h) >= 0.52;
  const place = (x: number, z: number, u: number, v: number, near: number) => {
    const r1 = hash01(u, v, seed + 71); if (r1 > keepAt(near)) return;
    if (c.toStream(x, z) < 1.3) return; const h0 = ground.height(x, z), dens = c.forest.at(x, z, h0), stand = c.forest.stand; if (dens <= 0.01) return;
    const r2 = hash01(u, v, seed + 72); if (r2 > dens) return;
    let clearSky = 9;
    if (near < 60) {
      ground.sample(x, z, hit); const e = edgeAt(hit.s, hit.d), set = setAt(hit.s, hit.d); clearSky = e - set;
      if (clearSky < 0 && !(r2 < 0.05 && e > 3.4)) return; // only the odd one stands in front of the forest edge
      if (e < margin(hit.s, hit.d) + 0.9) return; if (hit.wet > 0.8 || hit.ny < 0.72) return; if (blocked(x, z, 0.6) || onBranch(x, z, 1.6)) return;
    }
    const r3 = hash01(u, v, seed + 73), r4 = hash01(u, v, seed + 74), r5 = hash01(u, v, seed + 75), edgeTree = near < 60 && clearSky < 5;
    let list = S.spruce;
    if (stand === Stand.Pine) list = r3 < 0.88 ? S.pine : S.spruce; else if (stand === Stand.Young) list = S.young; else if (stand === Stand.Birch) list = r3 < 0.8 ? S.broad : S.pine; else if (stand === Stand.Mixed) list = r3 < 0.4 ? S.broad : r3 < 0.7 ? S.pine : S.spruce;
    else if (stand === Stand.Felled) list = r3 < 0.5 ? S.pine : S.broad;
    else if (edgeTree && r3 < 0.24) list = S.broad; else if (r3 > 0.95) list = S.pine;
    // trees that stand by themselves grew there: seedlings of a kind come up together, so neighbours are alike
    const front = edgeTree && (clearSky < 0.5 || hash01(u, v, seed + 82) < 0.5); // half of the first row had the light of the road
    const lone = S.open.length > 0 && (stand === Stand.Felled || (list === S.pine && (front || dens < 0.52 || !closed(x, z, h0))) || (list === S.spruce && (front || dens < 0.3)));
    if (lone) list = S.open; if (!list.length) return; const s = pick(list, lone ? 0.68 * hash01(Math.floor(x / 27), Math.floor(z / 27), seed + 80) + 0.32 * r4 : r4);
    let scale = s.scale[0] + (s.scale[1] - s.scale[0]) * r5; if (edgeTree) scale *= 0.88; if (near > 500) scale *= 1.12;
    if (near < 60 ? barred(s, x, z, scale) : soaked(x, z)) return; // also the trees of the fields end where the sea begins
    // trees at the edge reach for the light over the road
    let lx = (hash01(u, v, seed + 76) - 0.5) * 2 * s.lean, lz = (hash01(u, v, seed + 77) - 0.5) * 2 * s.lean;
    if (edgeTree && near < 60) { const i = clamp(Math.round(hit.s - road.s0), 0, road.count - 1), side = hit.d < 0 ? 1 : -1, tilt = s.lean * 0.9 + 0.012, tx = dcos(road.psi[i]) * side * tilt, tz = -dsin(road.psi[i]) * side * tilt; lx += tz; lz -= tx; }
    const y = h0 - 0.06 - (s.sink ?? 0) * scale; out.add(s, x, y, z, turned(s, hash01(u, v, seed + 78) * 6.2832), scale, lx, lz, hash01(u, v, seed + 79)); budget.trees++;
    if (near < 60 && s.radius > 0 && Math.abs(hit.d) < 27) out.circle(x, z, s.radius * scale, y + s.height * scale, Hit.Tree);
  };
  const cells: { i: number; j: number; d: number }[] = [];
  for (let j = -reachCells; j < reachCells; j++) for (let i = -reachCells; i < reachCells; i++) { const d = Math.max(0, dist.at((i + 0.5) * cellSize, (j + 0.5) * cellSize) - 44); if (d < FAR) cells.push({ i, j, d }); }
  cells.sort((a, b) => a.d - b.d || a.j - b.j || a.i - b.i);
  let looked = 0;
  for (const q of cells) {
    if (budget.trees >= mostTrees) break;
    const cx = (q.i + 0.5) * cellSize, cz = (q.j + 0.5) * cellSize; c.forest.at(cx, cz, ground.height(cx, cz));
    // far cells only look at every second or third planting place
    const thin = q.d > 420 ? 4 : q.d > 110 ? 2 : 1, sp = spacing * thin, keepScale = thin * thin;
    const n0 = Math.floor(cellSize / sp); if ((looked += n0 * n0) > 20000) { looked = 0; await pause(); }
    for (let b = 0; b < n0; b++) for (let a = 0; a < n0; a++) {
      const u = q.i * 256 + a, v = q.j * 256 + b; let x = q.i * cellSize + (a + 0.5) * (cellSize / n0), z = q.j * cellSize + (b + 0.5) * (cellSize / n0);
      const jx = hash01(u, v, seed + 61) - 0.5, jz = hash01(u, v, seed + 62) - 0.5, near = dist.at(x, z);
      if (keepScale > 1 && hash01(u, v, seed + 70) > keepAt(near) * keepScale) continue;
      x += jx * sp * 0.95; z += jz * sp * 0.95;
      place(x, z, u, v, keepScale > 1 ? Math.min(near, 44) + (near > 44 ? 0 : 0) === near ? near : 44.5 : near);
    }
  }

  // ---------------------------------------------------------------- smaller things, in a band along the road
  let small = 0; await pause();
  const put = (list: Species[], x: number, z: number, solid: HitKind | -1, scaleMul = 1, sink = 0.04, wetToo = false): boolean => {
    if (!list.length || small >= most) return false;
    ground.sample(x, z, hit); const e = edgeAt(hit.s, hit.d); if (hit.wet > 0.82 && !wetToo) return false;
    if (hit.ny < (list === S.rock ? 0.8 : list === S.stick || list === S.log || list === S.stump ? 0.86 : 0)) return false; // neither loose blocks nor dead wood rest on a cut face
    const s = pick(list, rng.next()), scale = (s.scale[0] + (s.scale[1] - s.scale[0]) * dpow(rng.next(), 1.4)) * scaleMul, rad = s.radius * scale;
    if (e < (solid >= 0 && rad > 0 ? margin(hit.s, hit.d) + rad : 0.75)) return false; if (blocked(x, z, 0.3 + rad) || onBranch(x, z, 0.5 + rad) || barred(s, x, z, scale)) return false;
    // lie on the slope
    const lx = s.lean > 0.1 ? hit.nz * 0.7 : 0, lz = s.lean > 0.1 ? -hit.nx * 0.7 : 0;
    if (hit.ny < 0.7) { rng.next(); rng.next(); rng.next(); rng.next(); return true; } // nothing takes root in a cut face; the draws are made all the same, so that everything after it stays where it was
    let deep = (s.sink ?? sink) * scale;
    if (list === S.rock) { // a stone has lain here since the ice: no gap under any side of it, and the steeper the ground, the more of it is hidden
      const R = Math.max(0.3, s.radius) * 0.8 * scale, y = hit.y; let gap = 0;
      for (const [a, b] of RING) gap = Math.max(gap, y + lz * a * R - lx * b * R - ground.height(x + a * R, z + b * R));
      deep = Math.max(deep, s.height * scale * 0.2) + s.height * scale * 0.45 * saturate((0.96 - hit.ny) / 0.14) + Math.min(gap, 0.5 * s.height * scale);
    } else if (solid === -1) deep += 0.3 * (1 / hit.ny - 1); // on a slope the lower side of a bush would hang in the air
    out.add(s, x, hit.y - deep, z, turned(s, rng.next() * 6.2832), scale, lx + (rng.next() - 0.5) * 2 * s.lean, lz + (rng.next() - 0.5) * 2 * s.lean, rng.next()); small++;
    if (solid !== -1 && rad > 0.12 && Math.abs(hit.d) < 25) out.circle(x, z, rad * 0.85, hit.y + (list === S.rock ? Math.max(0.12, s.height * scale - deep) : (s.height - (s.sink ?? 0)) * scale) * 0.9, solid);
    return true;
  };
  const N = c.n1, M = c.n2, at = (s: number, d: number) => { const i = clamp(Math.floor(s - road.s0), 0, road.count - 2), f = clamp(s - road.s0 - i, 0, 1), psi = road.psi[i] + (road.psi[i + 1] - road.psi[i]) * f; return [road.x[i] + (road.x[i + 1] - road.x[i]) * f + dcos(psi) * d, road.z[i] + (road.z[i + 1] - road.z[i]) * f - dsin(psi) * d] as const; };
  const s1 = road.s0 + road.count - 4;
  for (let s = road.s0 + 4; s < s1; s += 1) for (const side of [-1, 1]) {
    const i = Math.round(s - road.s0), edge = side < 0 ? road.halfL[i] : road.halfR[i], set = side < 0 ? c.setL[i] : c.setR[i], ditch = side < 0 ? c.ditchL[i] : c.ditchR[i];
    // ferns and brambles in drifts along the ditch and the edge of the trees
    const drift = saturate(0.35 + 1.1 * N.at(s / 21, side * 40 + 3)) * lush;
    if (S.fern.length && rng.chance(drift * 1.5 - 0.15)) for (let q = 0; q < 2; q++) { const d = edge + (rng.chance(0.35) ? 1 + rng.next() * 1.8 : set - 1.5 + rng.next() * 6); const [x, z] = at(s + rng.next(), side * d); put(S.fern, x, z, -1); }
    if (rng.chance(0.16 * lush * saturate(0.5 + M.at(s / 33, side * 11)))) { const [x, z] = at(s + rng.next(), side * (edge + set - 2 + rng.next() * 9)); put(S.bush, x, z, -1); }
    // young trees in groups close the edge of the wood, so that one does not look in between bare trunks everywhere
    if (S.skirt.length && rng.chance(skirts * saturate(0.42 + 0.9 * M.at(s / 19, side * 31 + 5)))) {
      const [x, z] = at(s + rng.next(), side * (edge + set - 0.6 + 8.5 * dpow(rng.next(), 1.35))), f = c.forest.at(x, z, ground.height(x, z)), st = c.forest.stand;
      if (rng.chance(f * (st === Stand.Pine ? 0.45 : st === Stand.Felled || st === Stand.Young ? 0 : 1))) put(S.skirt, x, z, Hit.Tree);
    }
    if (rng.chance(0.2 * lush * saturate(0.2 + M.at(s / 60, side * 23)))) { const [x, z] = at(s + rng.next(), side * (edge + 1.5 + rng.next() * 16)); put(S.heath, x, z, -1); }
    if (S.stump.length && rng.chance(0.035)) { const [x, z] = at(s + rng.next(), side * (edge + set * 0.7 + rng.next() * 12)); put(S.stump, x, z, Hit.Tree); }
    if (S.log.length && rng.chance(0.018)) { const [x, z] = at(s + rng.next(), side * (edge + set + 1 + rng.next() * 14)); put(S.log, x, z, -1); }
    if (S.stick.length && rng.chance(0.05)) { const [x, z] = at(s + rng.next(), side * (edge + set * 0.6 + rng.next() * 10)); put(S.stick, x, z, -1); }
    // stones: along the ditch, on dug banks and below steep ground
    const steep = saturate(((side < 0 ? c.sideL[i] : c.sideR[i]) - 0.4) / 1.6), stony = stones * (0.03 + 0.1 * steep + 0.09 * saturate(N.at(s / 27, side * 71) * 1.6 - 0.2));
    if (rng.chance(stony)) { const [x, z] = at(s + rng.next(), side * (edge + (ditch > 0.1 && rng.chance(0.5) ? 1.9 + rng.next() * 1.2 : 2 + rng.next() * 9))); put(S.rock, x, z, Hit.Rock, rng.chance(0.75) ? 0.7 : 1.15, 0.16); }
  }
  // stones washed out along the streams, and ferns that like the wet
  for (const b of plan.burns) for (let i = 4; i < b.count - 4; i++) {
    const nx = -(b.z[i + 1] - b.z[i - 1]) / 4, nz = (b.x[i + 1] - b.x[i - 1]) / 4;
    for (const side of [-1, 1]) {
      if (S.rock.length && rng.chance(0.5)) { const o = side * (b.half + rng.range(-0.5, 0.9)); put(S.rock, b.x[i] + nx * o, b.z[i] + nz * o, -1, rng.range(0.45, 1), 0.25, true); }
      if (S.fern.length && rng.chance(0.3)) { const o = side * (b.half + rng.range(0.9, 3.4)); put(S.fern, b.x[i] + nx * o, b.z[i] + nz * o, -1); }
    }
  }
  // farther out: heather, boulders and young trees over the open ground
  const wide = land.reach + 80;
  for (let t = 0; t < 26000 * lush * (most / MAX_OTHER) && small < most * 0.96; t++) {
    const x = rng.range(-wide, wide), z = rng.range(-wide, wide), near = dist.at(x, z); if (near < 16 || near > 170 || rng.next() > 1.25 - near / 170) continue;
    const h = ground.height(x, z), f = c.forest.at(x, z, h), q = N.fbm(x / 34, z / 34, 2), w = rng.next();
    if (w < 0.2 * stones && q > -0.1) put(S.rock, x, z, -1, 1.25, 0.16); else if (f < 0.25 && q > 0) put(w < 0.7 ? S.heath : S.fern, x, z, -1, 1.1); else if (f > 0.5 && q > 0.1) put(w < 0.8 ? S.fern : S.log, x, z, -1); else if (w > 0.93 && f < 0.3) put(S.young, x, z, -1);
  }
}
