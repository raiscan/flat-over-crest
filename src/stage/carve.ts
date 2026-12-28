import { LEVEL_CELL, Surface, TILE_CELLS, TILE_N, type StageSpec } from '../contracts.ts';
import { Noise2 } from '../shared/noise.ts';
import { Rng } from '../shared/rng.ts';
import { clamp, lerp, saturate, smoothstep } from '../shared/mathx.ts';
import { dcos, dexp, dsin } from './dmath.ts';
import { calmBanks, fords, lavaGround, sightGround, type Sights } from './eldvik.ts';
import { Forest, Stand } from './forest.ts';
import { hillHeight, landHeight, type Land } from './land.ts';
import { nearPool, shore, type Pool, type PoolHit } from './place/plain.ts';
import { LATER, PLACE, type Later, type PlaceParams } from './places.ts';
import { blur, type Track } from './profile.ts';
import { RUN_UP } from './route.ts';
import { nearBurn, type Burn, type BurnHit } from './water.ts';
import { PLANKS, YARD } from './yard.ts';

/** a piece of track joining the road, or anything else that is cut into the land like a road */
export interface Branch { count: number; x: Float32Array; y: Float32Array; z: Float32Array; psi: Float32Array; half: number; /** road position of the junction, and on which side: -1 left, +1 right */ s: number; side: number; /** not a farm track but part of a circuit, where it comes back to the road: bare earth from edge to edge, and nobody closes it */ to?: number; /** it crosses the road on the level: metres along the road and along the branch; and on which side of the road it comes back then */ cross?: { s: number; q: number; back: number } }
export interface Puddle { s: number; d: number; a: number; b: number; depth: number; level: number; x: number; z: number; seed: number }
export interface Plan { spec: StageSpec; land: Land; track: Track; branches: Branch[]; /** wide places beside the road: s, side, length, extra width */ laybys: { s: number; side: number; len: number; wide: number }[]; burns: Burn[]; /** still water beside the road, and rivers it runs through */ pools: Pool[]; /** what only the volcanic island has */ sights?: Sights }

export interface RawTile { level: number; ix: number; iz: number; height: Float32Array; d: Float32Array; s: Float32Array; mask: Uint8Array }

/** standing water starts at this wetness: the shoreline of a puddle is where mask.R crosses it */
export const SHORE = 0.75;

/** what the weather adds: wetness of everything, and how many times more puddles */
const RAIN: Partial<Record<StageSpec['look'], [number, number]>> = { glen_rain: [0.12, 1.35], glen_break: [0.05, 1.1], col_storm: [0.14, 3], col_clear: [-0.12, 0.6], coast_gale: [0.26, 2.4] };

/** metres from one gap in the snow bank of a circuit to the next */
const GAPS = 48;
/** how rough the loose parts of a circuit are, and how wet: brown and soft, but not a bog */
const MUDDY = 0.8, SOFT = 0.42;

const smin = (a: number, b: number, k: number) => { const h = saturate(0.5 + (b - a) / (2 * k)); return b + (a - b) * h - k * h * (1 - h); };
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);
const bell = (t: number) => { const q = 1 - t * t; return q > 0 ? q * q : 0; };

interface Pass { main: boolean; branch: Branch | null; i0: number; i1: number; x: Float32Array; z: Float32Array; psi: Float32Array; /** which piece of the road this belongs to, the same for every tile */ piece: number }

/** Turns the plan into ground: the shape of the land with the road, its ruts, ditches, banks and puddles cut into it. */
export class Carver {
  P: PlaceParams; forest: Forest;
  n1: Noise2; n2: Noise2; n3: Noise2;
  // things that vary along the road, one value per metre
  line: Float32Array; rut: Float32Array; ridge: Float32Array; braid: Float32Array; wash: Float32Array; damp: Float32Array; berm: Float32Array;
  /** metres of level ground beside the road, where people park */
  shelfL: Float32Array; shelfR: Float32Array; /** side of the road on which the service area stands before the start */ calm = 1;
  /** height of the untouched land beside the road relative to the road's edge, left and right */
  sideL: Float32Array; sideR: Float32Array; ditchL: Float32Array; ditchR: Float32Array; setL: Float32Array; setR: Float32Array; bankL: Float32Array; bankR: Float32Array; cutL: Float32Array; cutR: Float32Array;
  /** how much higher the hillside stands above the road where it was blasted or dug through a shoulder of rock */
  bluffL: Float32Array; bluffR: Float32Array;
  /** holes full of dust as fine as flour, 0..1 along the road; null where nobody has put any */ private powder: Float32Array | null = null;
  /** a circuit is part tar, part earth, and this wet */ private mixed: Later['circuit']; private open: Later['open']; private damper = SOFT; private planks: { at: number; long: number } | null = null;
  puddles: Puddle[] = []; private puddleAt: Puddle[][]; /** the water's level where a stream crosses the road */ private fordAt: Map<number, number> = new Map();

  constructor(public plan: Plan) {
    const { spec, land, track } = plan, r = track.road, n = r.count, base = PLACE[spec.place], rain = RAIN[spec.look] ?? [0, 1], P = this.P = { ...base, wet: clamp(base.wet + rain[0], 0, 0.68), puddles: base.puddles * rain[1] }, seed = spec.seed;
    this.n1 = new Noise2(seed ^ 0x111); this.n2 = new Noise2(seed ^ 0x222); this.n3 = new Noise2(seed ^ 0x333);
    this.forest = new Forest(spec, land);
    land.coast?.follow(r);
    const F = () => new Float32Array(n), N = this.n1, M = this.n2;
    this.line = F(); this.rut = F(); this.ridge = F(); this.braid = F(); this.wash = F(); this.damp = F(); this.berm = F();
    this.shelfL = F(); this.shelfR = F(); this.sideL = F(); this.sideR = F(); this.ditchL = F(); this.ditchR = F(); this.setL = F(); this.setR = F(); this.bankL = F(); this.bankR = F(); this.cutL = F(); this.cutR = F(); this.bluffL = F(); this.bluffR = F();
    const bend = r.k.slice(); blur(bend, 7); blur(bend, 9);
    const later = LATER[spec.place as keyof typeof LATER] as Later | undefined, mixed = this.mixed = later?.circuit; this.open = later?.open; this.damper = (mixed ?? later?.open)?.plan.damp ?? SOFT; this.planks = mixed?.plan.pond?.bridge ? mixed.plan.pond : mixed?.plan.floor ?? null; const ruts = mixed?.plan.ruts ?? MUDDY;
    for (let i = 0; i < n; i++) {
      const cs = dcos(r.psi[i]), sn = dsin(r.psi[i]), k = bend[i], rough = mixed && mixed.surface(i - RUN_UP) !== null ? ruts : P.rough;
      this.line[i] = -clamp(k * 34, -1.25, 1.25) + 0.28 * N.at(i / 47, 3.1);
      this.rut[i] = rough * (0.022 + 0.03 * saturate(0.5 + N.at(i / 31, 8.8)) + 0.02 * saturate(Math.abs(k) * 30));
      this.ridge[i] = rough * 0.045 * saturate(0.4 + 0.9 * N.at(i / 38, 12.4));
      this.braid[i] = 0.55 * M.at(i / 29, 1.7) + 0.35 * M.at(i / 71, 5.1);
      this.berm[i] = clamp(Math.abs(k) * 16, 0, 1) * (P.tarmac ? 0 : 0.13) * (0.7 + 0.5 * N.at(i / 9, 20.2));
      const natural = (o: number) => landHeight(land, r.x[i] + cs * o, r.z[i] - sn * o);
      this.sideL[i] = (natural(-r.halfL[i] - 4) + natural(-r.halfL[i] - 7)) / 2 - r.y[i] + r.bank[i] * r.halfL[i] + track.raise[i];
      this.sideR[i] = (natural(r.halfR[i] + 4) + natural(r.halfR[i] + 7)) / 2 - r.y[i] - r.bank[i] * r.halfR[i] + track.raise[i];
      const wet = land.near.covers(r.x[i], r.z[i]) ? this.flowAt(r.x[i], r.z[i]) : 8;
      this.damp[i] = saturate((wet - 10) / 6) * 0.5 + saturate(0.35 + 0.9 * N.at(i / 62, 33.3)) * 0.6;
      // braking zones get corrugated
      const v = track.speed, q = Math.min(n - 1, i + 6), slow = (v[i] * v[i] - v[q] * v[q]) / (2 * Math.max(1, q - i)); this.wash[i] = saturate((slow - 2.4) / 3) * P.rough;
    }
    for (const a of [this.sideL, this.sideR]) blur(a, 6);
    blur(this.wash, 6);
    if (P.washboard) for (let i = 0; i < n; i++) this.wash[i] = Math.max(this.wash[i], P.washboard * smoothstep(-0.15, 0.4, N.at(i / 57, 14.2)) * smoothstep(12, 24, track.speed[i]));
    if (P.surface !== Surface.Sand && r.surface.includes(Surface.Sand)) { this.powder = F(); for (let i = 0; i < n; i++) this.powder[i] = r.surface[i] === Surface.Sand ? 1 : 0; blur(this.powder, 3); blur(this.powder, 2); }
    for (let i = 0; i < n; i++) {
      const jump = track.jumps.some(j => Math.abs(j.s + RUN_UP - i) < 30) ? 0.4 : 1;
      this.ditchL[i] = P.ditch * jump * smoothstep(-0.55, 0.25, this.sideL[i]) * (0.72 + 0.4 * N.at(i / 23, 40.4)); this.ditchR[i] = P.ditch * jump * smoothstep(-0.55, 0.25, this.sideR[i]) * (0.72 + 0.4 * N.at(i / 23, 51.4));
      if (P.shoulder) { this.shelfL[i] = P.shoulder * smoothstep(-0.1, -0.7, this.sideL[i]); this.shelfR[i] = P.shoulder * smoothstep(-0.1, -0.7, this.sideR[i]); }
      // how far the trees stand back from the road's edge
      this.setL[i] = 3.4 + 5.5 * saturate(0.35 + M.at(i / 85, 60.3)) + 1.2 * M.at(i / 11, 61.9); this.setR[i] = 3.4 + 5.5 * saturate(0.35 + M.at(i / 85, 70.3)) + 1.2 * M.at(i / 11, 71.9);
      const kk = r.k[i]; if (kk > 0.004) { this.setL[i] += 2.5 * saturate(kk * 25); this.setR[i] = Math.max(this.setR[i], 3.4); } else if (kk < -0.004) this.setR[i] += 2.5 * saturate(-kk * 25);
      this.cutL[i] = P.cutSlope * (0.95 + 0.55 * N.at(i / 19, 80.8)); this.cutR[i] = P.cutSlope * (0.95 + 0.55 * N.at(i / 19, 90.8));
      if (P.snow) { this.bankL[i] = 0.72 + 0.32 * N.at(i / 14, 101.1) + 0.12 * M.at(i / 3.3, 1.1); this.bankR[i] = 0.72 + 0.32 * N.at(i / 14, 111.1) + 0.12 * M.at(i / 3.3, 5.1); }
    }
    const tall = P.bluff;
    if (tall) {
      for (let i = 0; i < n; i++) for (const side of [-1, 1]) {
        const up = side < 0 ? this.sideL[i] : this.sideR[i], inside = r.k[i] * -side, calm = 1 - smoothstep(0.012, 0.03, inside); // never on the inside of a tight bend: it has no room and hides the road
        (side < 0 ? this.bluffL : this.bluffR)[i] = tall * smoothstep(-0.05, 0.42, M.at(i / 46, side * 37 + 5) + 0.1) * smoothstep(0.35, 1.5, up) * calm;
      }
      for (const b of plan.branches) for (let i = Math.max(0, b.s + RUN_UP - 34); i <= Math.min(n - 1, b.s + RUN_UP + 34); i++) (b.side < 0 ? this.bluffL : this.bluffR)[i] = 0;
      for (const b of plan.laybys) for (let i = Math.max(0, Math.round(b.s + RUN_UP - b.len - 14)); i <= Math.min(n - 1, b.s + RUN_UP + b.len + 14); i++) (b.side < 0 ? this.bluffL : this.bluffR)[i] = 0;
      if (plan.sights) calmBanks(plan, this.bluffL, this.bluffR);
      for (const [a, cut] of [[this.bluffL, this.cutL], [this.bluffR, this.cutR]] as const) { blur(a, 5); blur(a, 4); for (let i = 0; i < n; i++) cut[i] *= 1 - (P.like === 'col' ? 0.2 : -0.3) * (a[i] / tall); }
      if (plan.sights) for (const [a, shelf] of [[this.bluffL, this.shelfL], [this.bluffR, this.shelfR]] as const) for (let i = 0; i < n; i++) shelf[i] += 2.4 * saturate(a[i] / 1.4); // the bank stands back: columns stand in front of it
    }
    for (const b of plan.branches) { // open the ditch, the snow bank and the trees where a track joins
      const at = b.s + RUN_UP, D = b.side < 0 ? this.ditchL : this.ditchR, S = b.side < 0 ? this.setL : this.setR, B = b.side < 0 ? this.bankL : this.bankR;
      for (let i = Math.max(0, at - 16); i <= Math.min(n - 1, at + 16); i++) { const w = smoothstep(12, 7, Math.abs(i - at)); D[i] *= 1 - w; B[i] *= 1 - w; S[i] += 4 * smoothstep(16, 6, Math.abs(i - at)); }
    }
    if (P.snow) for (const b of plan.branches) if (b.to !== undefined) { // and no bank of snow lies where the longer way of a circuit comes and goes
      const B = b.side < 0 ? this.bankL : this.bankR, H = b.side < 0 ? r.halfL : r.halfR; for (let i = b.s + RUN_UP - 12; i <= b.to + RUN_UP + 12; i++) { const d = b.side * (H[i] + 1.6), x = r.x[i] + dcos(r.psi[i]) * d, z = r.z[i] - dsin(r.psi[i]) * d; let near = 1e9; for (let q = 0; q < b.count; q++) near = Math.min(near, (b.x[q] - x) ** 2 + (b.z[q] - z) ** 2); B[i] *= smoothstep(b.half + 1.2, b.half + 3.4, Math.sqrt(near)); }
    }
    // round a circuit the plough has left gaps, or whoever lands behind the bank could never drive back; none where a bend throws people outwards
    if (P.snow && mixed) for (let i = 0; i < n; i++) { const L = mixed.plan.length, q = (((i - RUN_UP) % L + L) % L) % GAPS, w = smoothstep(4, 7.5, Math.abs(q - GAPS / 2)); if (w < 1) { if (r.k[i] > -0.006) this.bankL[i] *= w; if (r.k[i] < 0.006) this.bankR[i] *= w; } }
    // level ground where vans, tents and timber stand; the snow plough has been there too
    const shelf = (side: number, s0: number, s1: number, wide: number) => {
      const E = side < 0 ? this.shelfL : this.shelfR, D = side < 0 ? this.ditchL : this.ditchR, B = side < 0 ? this.bankL : this.bankR, U = side < 0 ? this.bluffL : this.bluffR, S = side < 0 ? this.setL : this.setR;
      for (let i = Math.max(0, s0 + RUN_UP - 8); i <= Math.min(n - 1, s1 + RUN_UP + 8); i++) { const w = smoothstep(-8, 0, i - s0 - RUN_UP) * smoothstep(8, 0, i - s1 - RUN_UP); E[i] = Math.max(E[i], wide * w); D[i] *= 1 - w; B[i] *= 1 - w; U[i] *= 1 - w; S[i] = Math.max(S[i], (wide + 1.5) * w); }
    };
    this.calm = Math.abs(this.sideL[RUN_UP - 34]) < Math.abs(this.sideR[RUN_UP - 34]) ? -1 : 1; shelf(this.calm, -60, -14, 8.5);
    // in open country nobody keeps to the middle: a jump is as level as the track for a good way to both sides, or a car beside it would take off with one wheel first
    if (r.wide) for (const j of track.jumps) for (let i = Math.max(0, j.s + RUN_UP - 84); i <= Math.min(n - 1, j.s + RUN_UP + 104); i++) { const q = i - j.s - RUN_UP, w = 9.5 * smoothstep(-84, -40, q) * smoothstep(104, 64, q); this.shelfL[i] = Math.max(this.shelfL[i]!, w); this.shelfR[i] = Math.max(this.shelfR[i]!, w); }
    for (const [side, from, to, wide] of P.terraces?.(spec, r.length) ?? []) shelf(side, Math.round(from), Math.round(to), wide);
    for (const q of plan.laybys) shelf(q.side, Math.round(q.s - 5), Math.round(q.s + 5), 4.6);
    for (const q of plan.laybys) {
      const at = q.s + RUN_UP, H = q.side < 0 ? this.setL : this.setR;
      for (let i = Math.max(0, Math.round(at - q.len)); i <= Math.min(n - 1, at + q.len); i++) H[i] = Math.max(H[i], q.wide + 3);
    }
    this.puddleAt = Array.from({ length: n }, () => []); this.layPuddles(); if (plan.sights) for (const q of fords(plan)) { this.puddles.push(q); for (let k = Math.floor(q.s + RUN_UP - 12); k <= q.s + RUN_UP + 12; k++) { this.puddleAt[k] = [q]; this.fordAt.set(k, q.level); } }
    this.findCuts();
  }

  flowAt(x: number, z: number): number {
    const g = this.plan.land.near, i = clamp(Math.round((x - g.x0) / g.cell), 0, g.n - 1), j = clamp(Math.round((z - g.z0) / g.cell), 0, g.n - 1); return this.plan.land.wetness[j * g.n + i];
  }

  /** metres from the edge of a waterhole or river, negative in it */
  toPool(x: number, z: number): number { return this.plan.pools.length ? nearPool(this.plan.pools, x, z, 60, this.pond).e : 60; }
  private pond: PoolHit = { e: 60, pool: null };
  private brook: BurnHit = { e: 99, y: 0, fade: 0, half: 0, drop: 0 };
  /** metres from the water's edge of the nearest stream (99 = none near) */
  toStream(x: number, z: number): number { if (this.plan.pools.length) return this.toPool(x, z); return this.plan.burns.length && nearBurn(this.plan.burns, x, z, 10, this.brook) && this.brook.fade > 0.1 ? this.brook.e : 99; }

  /** hollows fill where the road is flat and the ground sheds water; most lie in the ruts, a few reach right across */
  private layPuddles(): void {
    const { track } = this.plan, r = track.road, P = this.P, rng = new Rng(this.plan.spec.seed, 909); if (P.puddles <= 0) return;
    let s = 6;
    while (s < r.count - 8) {
      const i = Math.round(s), flat = smoothstep(P.tarmac ? 0.05 : 0.045, 0.004, Math.abs(r.grade[i])), sag = i > 6 && i < r.count - 7 ? saturate((r.grade[i + 6] - r.grade[i - 6]) * 40) : 0;
      const p = P.puddles * flat * (0.16 + 0.75 * this.damp[i] ** 2 + 0.7 * sag) * (track.speed[i] > 38 ? 0.6 : 1), tight = Math.abs(r.k[i]) > 0.02;
      if (rng.chance(p)) {
        const across = !tight && rng.chance(P.tarmac ? 0.1 : 0.13 + 0.3 * sag), rutSide = rng.chance(0.5) ? -1 : 1, g = Math.abs(r.grade[i]) + 0.0035;
        let depth = P.tarmac ? rng.range(0.015, 0.03) : rng.range(0.05, 0.095) * (across ? 1.25 : 1);
        let d = across ? rng.range(-0.5, 0.5) : this.line[i] + rutSide * 0.8 + rng.range(-0.25, 0.25), b = across ? (r.halfL[i] + r.halfR[i]) * rng.range(0.34, 0.5) : P.tarmac ? rng.range(0.26, 0.5) : rng.range(0.32, 0.72);
        if (rng.chance(0.18) && !across) { const e = rutSide < 0 ? -r.halfL[i] : r.halfR[i]; d = e * rng.range(0.72, 0.95); b = rng.range(0.5, 0.95); } // at the edge, where the camber sends it
        const a = clamp(P.tarmac && !across ? rng.range(2, 9) : rng.range(across ? 1.6 : 1.1, across ? 3.6 : 5), P.tarmac ? 1.1 : 0.7, (0.62 * depth) / g), lean = Math.abs(r.bank[i]) + 0.012; b = Math.min(b, Math.max(0.35, (0.6 * depth) / lean));
        const cs = dcos(r.psi[i]), sn = dsin(r.psi[i]);
        const q: Puddle = { s: i - RUN_UP, d, a, b, depth, level: r.y[i] + r.bank[i] * d + this.crown(i, d) - depth * 0.42, x: r.x[i] + cs * d, z: r.z[i] - sn * d, seed: rng.range(0, 200) };
        this.puddles.push(q); for (let k = Math.max(0, Math.floor(i - a * 1.5 - 1)); k <= Math.min(r.count - 1, i + a * 1.5 + 1); k++) this.puddleAt[k].push(q);
        s += a * 0.7;
      }
      s += rng.range(1.2, 4.2);
    }
  }

  private crown(i: number, d: number): number {
    const r = this.plan.track.road, h = d < 0 ? r.halfL[i] : r.halfR[i], q = d / h; return -0.055 * q * q * (1 - saturate(Math.abs(r.bank[i]) * 14));
  }

  // results of surface()
  private sWet = 0;
  /** the running surface relative to the road's plane at (s index, d), with everything the wheels feel. `fine` 1 at 0.25 m cells, less when coarser */
  private surface(i: number, f: number, d: number, x: number, z: number, plane: number, fine: number): number {
    const P = this.P, N = this.n1, M = this.n2, j = Math.min(i + 1, this.line.length - 1), L = (a: Float32Array) => a[i] + (a[j] - a[i]) * f;
    const half = d < 0 ? L(this.plan.track.road.halfL) : L(this.plan.track.road.halfR), k = this.plan.track.road.k[i], q = d / half;
    let h = -0.055 * q * q * (1 - saturate(Math.abs(L(this.plan.track.road.bank)) * 14));
    const berm = L(this.berm); if (berm > 0) { const e = (d * (k > 0 ? 1 : -1)) - (k > 0 ? L(this.plan.track.road.halfR) : L(this.plan.track.road.halfL)) + 0.25; h += berm * bell(e / 0.95) * lerp(0.6, 1, fine); }
    // most of a gravel road drains: it is dark but firm. Water stays in some stretches and there mostly in the wheel tracks
    const soak = P.tarmac ? 0 : saturate(L(this.damp) * 1.25 - 0.5 + 0.75 * N.at(x / 13 + 7, z / 13)) * saturate(P.wet * 2.4);
    let wet = P.tarmac ? P.wet * (0.75 + 0.45 * N.at(x / 5.5, z / 5.5)) + 0.16 * (L(this.damp) - 0.4) : P.wet * (0.5 + 0.34 * N.at(x / 5.5, z / 5.5)) + 0.2 * soak;
    if (fine < 0.5) { this.sWet = saturate(wet); return h; }
    const rut = L(this.rut), line = L(this.line), br = L(this.braid);
    const a1 = (d - line + 0.78) / 0.42, a2 = (d - line - 0.78) / 0.42, b1 = (d - line - br + 0.8) / 0.36, b2 = (d - line - br - 0.8) / 0.36;
    const inRut = Math.max(bell(a1), bell(a2)), inBraid = Math.max(bell(b1), bell(b2)); let cut = rut * inRut + rut * 0.5 * inBraid * (1 - inRut * 0.6);
    h -= cut; h += L(this.ridge) * bell((d - line) / 0.42) * (0.7 + 0.5 * M.at(x / 1.1, z / 1.1));
    // stones swept to the sides by every car
    h += P.rough * 0.045 * bell((Math.abs(d) - half + 0.55) / 0.6) * (0.75 + 0.6 * M.at(x / 1.7, z / 1.7));
    h += P.rough * (0.016 * N.at(x / 3.1, z / 3.1) + 0.0105 * M.at(x / 1.25, z / 1.25) + 0.006 * N.at(x / 0.62, z / 0.62));
    const wash = L(this.wash); if (wash > 0.02) h += wash * 0.017 * dsin(((i + f) * 6.2832) / 0.98 + 1.4 * M.at(x / 2.6, z / 2.6)) * bell(q * 0.95) * saturate(0.6 + N.at(x / 6, z / 6));
    if (this.powder) h -= 0.055 * L(this.powder) * bell(q * 0.92) * saturate(0.75 + 0.6 * M.at(x / 2.2, z / 2.2));
    wet += inRut * (0.04 + 0.16 * soak) * saturate(rut * 22) + 0.04 * soak * inBraid;
    if (P.tarmac && inRut > 0) { // water runs down the two tracks that wheels have pressed into the tar: long ribbons that fray and break
      const run = saturate(0.42 + 1.05 * N.at((i + f) / 13, bell(a1) > bell(a2) ? 71.3 : 88.9)); wet += inRut * run * (P.wet * 0.42 + 0.2 * N.at(x / 0.85, z / 0.85) + 0.12 * M.at(x / 0.34, z / 0.34));
    }
    // potholes: small round holes in patches
    const patch = saturate(N.at(x / 15 + 50, z / 15) * 1.5 - 0.25) * P.rough;
    if (patch > 0) { const p = M.at(x / 1.05 + 9, z / 1.05), hole = smoothstep(0.42, 0.78, p) * patch; h -= hole * 0.05; wet += hole * 0.25; }
    const list = this.puddleAt[i];
    for (let m = 0; m < list.length; m++) {
      const u = list[m], e2 = ((i + f - RUN_UP - u.s) / u.a) ** 2 + ((d - u.d) / u.b) ** 2; if (e2 > 3) continue;
      const e = Math.sqrt(e2) + 0.34 * N.at(x / 0.95 + u.seed, z / 0.95) + 0.16 * M.at(x / 0.42, z / 0.42 + u.seed) + (P.tarmac ? 0.62 : 0.25) * M.at(x / 2.3 + u.seed, z / 2.3);
      const t = saturate(1.12 - e); if (t <= 0 && e > 1.7) continue;
      h -= u.depth * (t * t * (3 - 2 * Math.min(1, t))) * 1.05;
      const below = u.level - (plane + h); // water stands level: flat, and its edge follows the real ground
      const near = smoothstep(1.7, 1.15, e); wet = Math.max(wet, near * (below > -0.03 ? SHORE + clamp(below, -0.03, 0.06) * (below > 0 ? 4.1 : 5) : 0.6));
      if (below > 0 && e < 1.5) h = u.level - plane;
    }
    this.sWet = wet < 0 ? 0 : wet > 1 ? 1 : wet; return h;
  }

  /** The road cut into pieces that never turn back on themselves, so that each leg of a hairpin has its own nearest point. Every tile uses the same cuts. */
  private cuts: number[] = [];
  private findCuts(): void {
    const { k, count } = this.plan.track.road, cuts = this.cuts = [0]; let from = -1, last = -1, sign = 0, turn = 0;
    const close = () => { // a real corner is cut in its middle, a loop in two places
      const parts = Math.abs(turn) > 3.3 ? 3 : Math.abs(turn) > 1.35 ? 2 : 1; let sum = 0, part = 1;
      for (let i = from; i <= last && part < parts; i++) { sum += k[i]; if (Math.abs(sum) >= (Math.abs(turn) * part) / parts) { if (i - cuts[cuts.length - 1] > 6 && count - i > 6) cuts.push(i); part++; } }
      from = -1; turn = 0;
    };
    for (let i = 0; i < count; i++) if (Math.abs(k[i]) > 0.003) { if (from >= 0 && (Math.sign(k[i]) !== sign || i - last > 8)) close(); if (from < 0) { from = i; sign = Math.sign(k[i]); } turn += k[i]; last = i; }
    if (from >= 0) close(); cuts.push(count - 1);
  }

  /** grass that grows down the middle of a lane few people use, 0..1 */
  private middle(d: number, i: number, x: number, z: number): number {
    const at = clamp(Math.round(i), 0, this.line.length - 1); return bell(clamp((d - this.line[at]) / 0.56, -1, 1)) * saturate(0.80 + 1.1 * this.n1.at(i / 41, 44.4)) * saturate(0.88 + 0.6 * this.n2.at(x / 0.7, z / 0.7));
  }

  tile(level: number, ix: number, iz: number): RawTile {
    const cell = LEVEL_CELL[level], span = cell * TILE_CELLS, N = TILE_N, c = N * N, height = new Float32Array(c), D = new Float32Array(c).fill(100), S = new Float32Array(c), mask = new Uint8Array(c * 4);
    const x0 = ix * span - cell, z0 = iz * span - cell, { land, track, spec } = this.plan, P = this.P, { open } = this, road = track.road, n1 = this.n1, n2 = this.n2, n3 = this.n3;
    this.natural(x0, z0, cell, height);
    // ---- which stretches of road can matter here
    const passes: Pass[] = [], cx = ix * span + span / 2, cz = iz * span + span / 2, rad = span * 0.7072 + cell * 2 + (level <= 1 && !open ? 63 : 101);
    if (level <= 3) {
      const add = (xs: Float32Array, zs: Float32Array, psi: Float32Array, from: number, to: number, branch: Branch | null, R: number, piece: number) => {
        let a = -1, last = -1;
        for (let i = from; i <= to; i++) if ((xs[i] - cx) ** 2 + (zs[i] - cz) ** 2 < R * R) { if (a < 0) a = i; last = i; } else if (a >= 0 && i - last > 24) { passes.push({ main: !branch, branch, i0: a, i1: last, x: xs, z: zs, psi, piece }); a = -1; }
        if (a >= 0) passes.push({ main: !branch, branch, i0: a, i1: last, x: xs, z: zs, psi, piece });
      };
      for (let q = 0; q + 1 < this.cuts.length; q++) add(road.x, road.z, road.psi, this.cuts[q], this.cuts[q + 1], null, rad, q);
      for (const b of this.plan.branches) add(b.x, b.z, b.psi, 0, b.count - 1, b, span * 0.7072 + 34, -9);
    }
    // ---- forest and bog vary slowly: look them up on a coarser lattice
    const stride = level === 0 ? 4 : level === 1 ? 2 : 1, ln = TILE_CELLS / stride + 3, can = new Float32Array(ln * ln), bog = new Float32Array(ln * ln), moor = new Float32Array(ln * ln);
    // how far the land follows a road that was laid higher or lower than it: every stretch nearby has a say, the nearest most
    const lift = new Float32Array(ln * ln), say: number[] = []; if (level <= 3) for (let i = 0; i < road.count; i += 3) if ((road.x[i] - cx) ** 2 + (road.z[i] - cz) ** 2 < (span * 0.7072 + (stride + 1) * cell + 62) ** 2) say.push(road.x[i], road.z[i], track.raise[i]);
    const lifted = say.length > 0;
    for (let j = 0; j < ln; j++) for (let i = 0; i < ln; i++) {
      const x = ix * span + (i - 1) * stride * cell, z = iz * span + (j - 1) * stride * cell, h = landHeight(land, x, z), o = j * ln + i;
      if (lifted) { let sum = 0, all = 0, least = 1e9; for (let q = 0; q < say.length; q += 3) { const dd = (say[q] - x) ** 2 + (say[q + 1] - z) ** 2; if (dd >= 3844) continue; const v = 1 - dd / 3844, w = (v * v) / (dd + 6) ** 2; sum += w * say[q + 2]; all += w; if (dd < least) least = dd; } if (all > 0) lift[o] = (sum / all) * smoothstep(62, 9, Math.sqrt(least)); }
      const f = this.forest.at(x, z, h); can[o] = this.forest.stand === Stand.Young ? f * 0.35 : this.forest.stand === Stand.Pine || this.forest.stand === Stand.Birch ? f * 0.75 : f;
      bog[o] = land.near.covers(x, z) ? saturate((this.flowAt(x, z) - 13) / 5) : 0; moor[o] = saturate(0.62 + 0.5 * n2.fbm(x / 60, z / 60, 2));
    }
    const m = passes.length, bi = new Int32Array(Math.max(1, m)), bf = new Float64Array(Math.max(1, m)), bd = new Float64Array(Math.max(1, m)), ord = new Int32Array(Math.max(1, m)), end = new Int8Array(Math.max(1, m));
    /** open country: over so many metres beside the road what was cut or heaped up goes over into the land. In the sand soon, or a cliff would stand wherever the next leg of the road, or the end of all carving at sixty metres, takes over; between walls of rock only just before that end */ const fade = !open ? null : P.cutSlope < 0.5 ? [18, 45] as const : [44, 59] as const;
    const fine = level === 0 ? 1 : level === 1 ? 0.3 : 0, soft = 1 + (level >= 2 ? cell * 0.35 : 0);
    const coast = land.coast, lakes = coast ? [] : land.lakes.filter(l => (l.x - cx) ** 2 + (l.z - cz) ** 2 < (l.radius + span) ** 2);
    const burns = level > 2 ? [] : this.plan.burns.filter(b => b.box[0] - 16 < x0 + N * cell && b.box[2] + 16 > x0 && b.box[1] - 16 < z0 + N * cell && b.box[3] + 16 > z0), stream: BurnHit = { e: 99, y: 0, fade: 0, half: 0, drop: 0 }, sights = level <= 3 ? this.plan.sights : undefined;
    const pools = this.plan.pools.filter(p => p.box[0] - 62 < x0 + N * cell && p.box[2] + 62 > x0 && p.box[1] - 62 < z0 + N * cell && p.box[3] + 62 > z0), pond: PoolHit = { e: 60, pool: null };
    for (let j = 0; j < N; j++) {
      const z = z0 + j * cell;
      for (let i = 0; i < N; i++) {
        const x = x0 + i * cell, o = j * N + i; let h = height[o]; const raw = h;
        const gu = (i - 1) / stride + 1, gv = (j - 1) / stride + 1, li = gu | 0, lj = gv | 0, fu = gu - li, fv = gv - lj, lo = lj * ln + li, r1 = li + 1 < ln ? 1 : 0, r2 = lj + 1 < ln ? ln : 0;
        const mix = (a: Float32Array) => { const p = a[lo] + (a[lo + r1] - a[lo]) * fu, q = a[lo + r2] + (a[lo + r2 + r1] - a[lo + r2]) * fu; return p + (q - p) * fv; };
        let canopy = mix(can); const bogs = mix(bog), rich = mix(moor);
        let wet = P.wet * 0.55 + bogs * 0.35 * (P.wet > 0 ? 1 : 0.2), growth = lerp(rich, 0.16 + 0.12 * rich, canopy), rock = 0, onRoad = 0;
        // ---- nearest point on each stretch
        let count = 0;
        for (let q = 0; q < m; q++) {
          const p = passes[q]; let best = 1e18, at = p.i0;
          for (let k = p.i0; k <= p.i1; k += 8) { const dx = p.x[k] - x, dz = p.z[k] - z, dd = dx * dx + dz * dz; if (dd < best) { best = dd; at = k; } }
          for (let st = 4; st >= 1; st >>= 1) for (const k of st === 1 ? [at - 1, at + 1] : [at - st, at + st]) if (k >= p.i0 && k <= p.i1) { const dx = p.x[k] - x, dz = p.z[k] - z, dd = dx * dx + dz * dz; if (dd < best) { best = dd; at = k; } }
          for (let go = true; go;) { go = false; for (const k of [at - 1, at + 1]) if (k >= p.i0 && k <= p.i1) { const dx = p.x[k] - x, dz = p.z[k] - z, dd = dx * dx + dz * dz; if (dd < best) { best = dd; at = k; go = true; } } }
          let f = 0, a = at; const last = p.x.length - 1;
          { // slide along the two neighbouring pieces
            const rx = x - p.x[at], rz = z - p.z[at], cs = dcos(p.psi[at]), sn = dsin(p.psi[at]), bend = at > 0 && at < last ? (p.psi[at + 1] - p.psi[at - 1]) / 2 : 0;
            // a metre of road is longer on the outside of a bend and shorter inside
            const along = -(rx * sn + rz * cs) / Math.max(0.04, 1 + bend * (rx * cs - rz * sn));
            if (along >= 0) { a = Math.min(at, last - 1); f = clamp(along, 0, 1); if (at === last) f = 1; } else { a = Math.max(0, at - 1); f = at === 0 ? 0 : clamp(1 + along, 0, 1); }
          }
          if (p.main) { const lo = this.cuts[p.piece], hi = this.cuts[p.piece + 1]; if (a >= hi) { a = hi - 1; f = 1; } else if (a < lo) { a = lo; f = 0; } }
          const px = p.x[a] + (p.x[a + 1] - p.x[a]) * f, pz = p.z[a] + (p.z[a + 1] - p.z[a]) * f, dx = x - px, dz = z - pz, psi = p.psi[a] + (p.psi[a + 1] - p.psi[a]) * f;
          const dist = Math.sqrt(dx * dx + dz * dz), side = dx * dcos(psi) - dz * dsin(psi);
          bi[q] = a; bf[q] = f; bd[q] = side < 0 ? -dist : dist;
          end[q] = !p.main ? 0 : p.piece > 0 && a + f <= this.cuts[p.piece] + 0.001 ? -1 : p.piece + 2 < this.cuts.length && a + f >= this.cuts[p.piece + 1] - 0.001 ? 1 : 0;
        }
        for (let q = 0; q < m; q++) {
          const dist = Math.abs(bd[q]), p = passes[q]; let gone = false; // where one piece ends the next goes on: they count once
          if (p.main) for (let u = 0; u < m; u++) { const v = passes[u], by = v.piece - p.piece; if (!v.main || (by !== 1 && by !== -1)) continue; if (by === end[q]) { if (end[u] !== -by || by < 0) gone = true; } else if (end[u] !== -by && Math.abs(bi[u] + bf[u] - bi[q] - bf[q]) < 4) { const o2 = Math.abs(bd[u]); if (o2 < dist || (o2 === dist && by < 0)) gone = true; } }
          if (gone) continue;
          let w = count++; while (w > 0 && Math.abs(bd[ord[w - 1]]) < dist) { ord[w] = ord[w - 1]; w--; } ord[w] = q; // farthest first
        }
        // ---- the land itself swells under a crest, so that a jump is a hill and not a ramp
        if (lifted) h += mix(lift);
        if (this.P.cutSlope > 0.95 && level <= 3) for (let w = 0; w < count; w++) { // shoulders of rock the road was cut through
          const q = ord[w], ad = Math.abs(bd[q]); if (!passes[q].main || ad > 40) continue; const B = bd[q] < 0 ? this.bluffL : this.bluffR, v = B[bi[q]] + (B[bi[q] + 1] - B[bi[q]]) * bf[q];
          if (v <= 0.02) continue; let room = 1; // two legs of one bend count once; it must not rise in front of the road above
          for (let u = 0; u < count; u++) if (u !== w && passes[ord[u]].main) { const m = ord[u], far = Math.abs(bd[m]), apart = smoothstep(30, 60, Math.abs(bi[m] + bf[m] - bi[q] - bf[q])); room *= lerp(smoothstep(-3, 3, far - ad), smoothstep(8, 25, far), apart); }
          h += v * smoothstep(40, 17, ad) * room * (0.8 + 0.35 * n3.at(x / 17, z / 17));
        }
        // ---- a stream has cut its own little valley
        let brook = 99, rim = 99, ford = NaN; if (burns.length && nearBurn(burns, x, z, 14, stream)) {
          brook = stream.e + (level <= 1 ? 0.35 * n1.at(x / 2.3, z / 2.3) + 0.2 * n2.at(x / 0.9, z / 0.9) : 0); const b = Math.max(0, brook), bank = stream.y + (brook < 0 ? -0.4 : 0.05 + 0.8 * b + 0.05 * b * b + (level === 0 ? 0.12 * n2.at(x / 1.4, z / 1.4) * Math.min(1, b) : 0)); h = lerp(h, smin(h, bank, 0.35 * soft), stream.fade);
          if (this.P.banks && brook >= 0) h = lerp(h, Math.max(h, stream.y + 0.3 - 0.55 * Math.max(0, brook - 0.9)), stream.fade);
        }
        // ---- water that stands: a shelving shore all round it, trodden by whoever comes to drink
        if (pools.length) { nearPool(pools, x, z, 60, pond); if (pond.pool) { if (pond.e < 40) pond.e += (0.9 * n1.at(x / 7.5, z / 7.5) + (level <= 1 ? 0.35 * n2.at(x / 2.1, z / 2.1) : 0)) * smoothstep(40, 20, pond.e); h = lerp(h, shore(pond.pool, pond.e, h), smoothstep(60, 38, pond.e)); } }
        // ---- a cliff, a hot pool, the bed of a lava river
        let hot = 99, pool = -1, melt = 0; if (sights) { const w = level <= 1 ? n1.at(x / 2.9, z / 2.9) : 0, q = sightGround(sights, x, z, h, w); h = q.h; rock = Math.max(rock, q.rock); pool = q.wet; const v = lavaGround(sights, x, z, h, w, level === 0 ? n2.at(x / 1.1, z / 1.1) : 0, cell); h = v.h; hot = v.e; melt = v.y; }
        // ---- shape the land to each stretch, the nearest last. Halfway between two legs neither may win suddenly, so there both orders are mixed
        let turns = 1, share = 1; const w1 = count - 1, w2 = count - 2;
        if (count > 1 && passes[ord[w1]].main && passes[ord[w2]].main) { const near = Math.abs(bd[ord[w1]]), gap = Math.abs(bd[ord[w2]]) - near; if (gap < 5 && near > 4.5 && near < 60) { turns = 2; share = 0.5 + 0.5 * smoothstep(0, 5, gap) * 1; share = lerp(1, share, smoothstep(4.5, 6.5, near)); } }
        let lane = 0, laneY = 0, laneAt = 0, wood = false, even = false; const h1 = h, wet1 = wet, growth1 = growth, canopy1 = canopy, rock1 = rock; let hA = 0, wetA = 0, growthA = 0, canopyA = 0, rockA = 0;
        for (let turn = 0; turn < turns; turn++) {
        if (turn) { hA = h; wetA = wet; growthA = growth; canopyA = canopy; rockA = rock; h = h1; wet = wet1; growth = growth1; canopy = canopy1; rock = rock1; const v = ord[w1]; ord[w1] = ord[w2]; ord[w2] = v; }
        for (let w = 0; w < count; w++) {
          const q = ord[w], p = passes[q], d = bd[q], ad = Math.abs(d), a = bi[q], f = bf[q];
          if (p.main && ad < Math.abs(D[o])) { D[o] = d; S[o] = a + f + road.s0; }
          if (ad > 60) continue;
          const lerpAt = (arr: Float32Array) => arr[a] + (arr[a + 1] - arr[a]) * f;
          if (p.branch) {
            const b = p.branch, y = lerpAt(b.y), e = ad - b.half; if (e > 26) continue;
            const hi = y + 0.12 + 0.75 * Math.max(0, e - 0.9), lw = y - 0.1 - 0.6 * Math.max(0, e - 0.5); let t = smax(smin(h, hi, 0.4 * soft), lw, 0.4 * soft);
            // two worn wheel tracks with grass between them
            let r = y - 0.04 * (d / b.half) ** 2; if (fine === 1) r += -0.05 * Math.max(bell((d - 0.8) / 0.4), bell((d + 0.8) / 0.4)) + 0.02 * n1.at(x / 1.6, z / 1.6);
            const mixIn = smoothstep(b.half - 0.1, b.half + 1.1, ad); if (b.to !== undefined) { r = y - 0.05 * (d / b.half) ** 2; if (fine > 0) { const w = d + 0.9 * n1.at(a / 23, 4.4); r += fine * (-0.045 * Math.max(bell((w - 0.8) / 0.45), bell((w + 0.8) / 0.45)) + 0.02 * n1.at(x / 1.6, z / 1.6)); } if (this.planks && Math.abs(a - this.planks.at) <= this.planks.long + 1) r = y; if (b.cross && Math.abs(a - b.cross.q) < 18) r = y - 0.05 * (d / b.half) ** 2; if (1 - mixIn > lane) { lane = 1 - mixIn; laneY = r; laneAt = a; } } h = lerp(r, t, mixIn);
            const k = 1 - mixIn; growth = lerp(growth, 0.45 * bell(d / 0.5), k); canopy *= smoothstep(b.half + 0.5, b.half + 4, ad); wet = lerp(wet, P.wet * 0.9 + 0.1, k);
            continue;
          }
          const left = d < 0, half = lerpAt(left ? road.halfL : road.halfR), e = ad - half, plane = lerpAt(road.y) + lerpAt(road.bank) * clamp(d, -half, half), nearest = w === count - 1;
          const ditch = lerpAt(left ? this.ditchL : this.ditchR), cutK = lerpAt(left ? this.cutL : this.cutR), shelf = lerpAt(left ? this.shelfL : this.shelfR), apron = 0.55 + shelf + 2.0 * saturate(ditch / 0.3), out = Math.max(0, e - apron);
          const wob = level <= 1 ? 0.5 * n3.at(x / 3.4, z / 3.4) * saturate(out) : 0;
          const hi = plane + 0.02 + cutK * out + wob, lw = plane - 0.1 - P.fillSlope * Math.max(0, e - 0.6 - shelf) - 0.012 * e;
          const gap = brook < 3 ? smoothstep(2.3, 0.7, brook) * smoothstep(0.72, 1.0, e) : 0; // no earth is heaped into the stream: the bridge wall stands there
          let t = smin(h, hi, 0.55 * soft); const cut = Math.max(0, h - t); t = smax(t, lw - 30 * gap, 0.45 * soft); if (fade) t = lerp(t, h, smoothstep(fade[0], fade[1], ad)); if (gap > 0) rock = Math.max(rock, gap * smoothstep(2.4, 1.2, e));
          if (e > -0.5) {
            const face = saturate(cut * 0.8) * smoothstep(apron - 0.2, apron + 0.6, e);
            if (face > 0) { // a dug bank: raw, stony, slumped
              if (level <= 1) t += face * (0.16 * n1.at(x / 1.9, z / 1.9) + (level === 0 ? 0.09 * n2.at(x / 0.75, z / 0.75) : 0)) * P.wild;
              const stone = P.tarmac ? 0.95 : P.like === 'glen' ? 0.75 * saturate(0.35 + 1.3 * n3.at(x / 13, z / 13)) : P.like === 'terra' ? 0.7 : 0.35;
              rock = Math.max(rock, face * stone * saturate(0.75 + 0.6 * n2.at(x / 2.2, z / 2.2))); growth *= 1 - 0.75 * face * saturate(0.6 + 0.6 * n1.at(x / 1.5, z / 1.5));
            }
            if (ditch > 0.02 && level <= 2) { const v = bell((e - 1.35) / 1.15); t -= ditch * v * (level === 2 ? 0.4 : 1); wet = Math.max(wet, v * saturate(ditch * 2.4) * (P.wet > 0.2 ? 0.74 : P.wet * 1.2 + 0.05)); }
          }
          const snow = P.snow ? lerpAt(left ? this.bankL : this.bankR) : 0;
          const m2 = smoothstep(half - 0.05, half + 0.85, ad); let r = plane;
          if (ad < half + 0.95) { r += this.surface(a, f, d, x, z, plane, fine); wet = lerp(this.sWet, wet, m2); }
          h = lerp(r, t, m2); if (sights && brook < 0.3) { rim = ad - half; ford = this.fordAt.get(a) ?? NaN; } onRoad = Math.max(onRoad, 1 - smoothstep(half - 0.15, half + 0.5, ad + (fine === 1 ? 0.22 * n2.at(x / 0.9, z / 0.9) : 0)));
          if (snow > 0 && level <= 2) { const v = smoothstep(half - 0.1, half + 0.75, ad) * smoothstep(half + 3.4, half + 1.1, ad); h += snow * v * (level === 2 ? 0.7 : 1) * (0.92 + (level === 0 ? 0.13 * n2.at(x / 0.7, z / 0.7) : 0)); }
          // verge: open strip with strong growth, then the trees
          const set = lerpAt(left ? this.setL : this.setR); canopy *= smoothstep(half + set - 2.5, half + set + 3.5, ad);
          if (nearest) { const verge = smoothstep(0.35, 1.2, e) * smoothstep(9, 3.5, e); growth = lerp(growth, Math.max(growth, 0.92 * saturate(0.7 + 0.5 * n1.at(x / 4, z / 4))), verge * (1 - rock)); }
        }
        }
        if (turns === 2) { h = lerp(h, hA, share); wet = lerp(wet, wetA, share); growth = lerp(growth, growthA, share); canopy = lerp(canopy, canopyA, share); rock = lerp(rock, rockA, share); }
        if (this.planks && lane > 0.5 && Math.abs(laneAt - this.planks.at) <= this.planks.long + 1) wood = true;
        if (lane > 0.5) for (const b of this.plan.branches) if (b.cross && Math.abs(laneAt - b.cross.q) < 18) even = true; // swept, for the paint and for whoever has to brake there
        if (lane > 0) { const k = lane * (1 - onRoad); h = lerp(h, laneY, k); growth *= 1 - lane; canopy *= 1 - lane; rock = lerp(rock, YARD, lane); wet = lerp(wet, Math.max(0, this.damper + 0.25 * n1.at(x / 5.5, z / 5.5)), k); }
        // ---- small shape of untouched ground, faded out towards the road
        const ad = Math.abs(D[o]);
        if (level <= 2) {
          const k = wood || even ? 0 : P.wild * smoothstep(4.6, 9, ad) * (P.snow ? 0.5 : 1);
          if (k > 0) { let t = 0; if (level <= 1) t += 0.13 * n1.at(x / 5.3, z / 5.3); if (level === 0) t += 0.055 * n2.at(x / 2.1, z / 2.1) + 0.028 * n1.at(x / 0.9, z / 0.9); if (level === 2) t += 0.1 * n1.at(x / 21, z / 21); h += t * k; }
        }
        // steep natural ground shows rock (but not the side of a ditch: a single steep sample there makes a row of diamonds)
        if (i > 0 && j > 0) { const sx = (raw - height[o - 1]) / cell, sz = (raw - height[o - N]) / cell, st = Math.sqrt(sx * sx + sz * sz), lim = P.tarmac ? 0.62 : P.like === 'terra' ? 0.42 : 0.55; if (st < 5) rock = Math.max(rock, smoothstep(lim, lim + 0.3, st + 0.12 * n3.at(x / 11, z / 11)) * (1 - onRoad) * (P.tarmac ? 1 : smoothstep(6.5, 9.5, ad))); }
        if (brook < 8 && stream.fade > 0.05) {
          const out = Math.min(1, Math.max(0, 1 - onRoad)); canopy *= lerp(1, smoothstep(0.8, 5, brook), stream.fade); growth *= lerp(1, smoothstep(-0.1, 0.7, brook), stream.fade); rock = Math.max(rock, 0.8 * smoothstep(1.1, 0.2, brook) * stream.fade * out);
          const below = stream.y - h; if (out > 0.5) { if (sights && below > 0 && brook > 0.3) { h = Math.max(h, stream.y + 0.1 - 0.42 * brook); wet = Math.max(wet, 0.7 * smoothstep(0.9, 0.35, brook)); /* above lower ground it runs between banks of its own */ } else if (below > 0 && (!P.banks || brook < 0.3)) { h = stream.y; wet = Math.max(wet, SHORE + Math.min(0.06, below) * 4.1); rock = smoothstep(0.07, 0.20, stream.drop) * (sights ? 0.8 : 1); /* where it tumbles it is white: the picture reads that from the stones under the water */ } else wet = Math.max(wet, 0.7 * smoothstep(0.7, 0.05, -below)); }
        }
        if (rim > -0.7 && rim < 3 && ford === ford) { const t = smoothstep(0.25, -0.15, brook) * smoothstep(-0.7, -0.3, rim), fall = ford - stream.y; h = lerp(h, lerp(ford, stream.y, smoothstep(-0.1, 2.8, rim)), t); if (t > 0.4) { wet = Math.max(wet, SHORE + 0.2); rock = Math.max(rock, 0.8 * smoothstep(0.15, 0.5, fall) * smoothstep(0, 0.6, rim)); } } // over the edge of the road it runs down into the stream
        if (sights && onRoad < 0.5) {
          if (hot < 14) { rock = Math.max(rock, smoothstep(6, 1.5, hot)); growth *= smoothstep(0.5, 9, hot); canopy *= smoothstep(3, 14, hot); if (hot < 6) { h = Math.min(h, melt + 0.1 + 1.3 * Math.max(0, hot)); if (hot <= 0) { h = melt - (level < 2 ? 0 : cell * 0.3); wet = 1; rock = 1; } else wet *= smoothstep(0, 5, hot); } }
          if (pool >= 1) { wet = 1; rock = growth = canopy = 0; } else if (pool > 0) { wet = Math.max(wet, pool); growth *= 1 - pool; canopy = 0; }
        }
        const dry = !!pond.pool?.dry; if (dry && pools.length && pond.e < 14) { const bed = smoothstep(4.5, -0.5, pond.e); growth *= 1 - bed; canopy *= smoothstep(-0.5, 5, pond.e); rock *= 1 - bed; }
        if (pond.pool?.lava && pond.e < 36) { growth *= smoothstep(12, 34, pond.e); rock = Math.max(rock, smoothstep(26, 9, pond.e)); }
        if (!dry && pond.pool && pools.length && pond.e < 36) growth *= lerp(this.mixed ? 0.8 : 0.10, 1, smoothstep(17, 36, pond.e)); // everything that comes to drink treads the grass down: the water lies open
        if (!dry && pond.pool && pools.length && pond.e < 14) {
          const y = pond.pool.y, below = y - h, paved = onRoad > 0.5 || lane > 0.5; if (pond.pool.lava) rock = Math.max(rock, smoothstep(3, 0.5, pond.e)); else rock = YARD * lane; growth *= smoothstep(0.8, 5.5, pond.e) * (1 - lane); canopy *= smoothstep(2, 7, pond.e);
          if (below > 0 && (pond.e < 0.8 || paved)) { h = y; wet = Math.max(wet, paved || below < 0.3 ? SHORE + Math.min(0.057, below) * 4.1 : 1); }
          else wet = Math.max(wet, 0.73 * smoothstep(paved ? 2.5 : 5, 0, pond.e + Math.max(0, -below) * 3));
        }
        for (const l of lakes) { const up = h - l.y; if (up < 1.2 && (x - l.x) ** 2 + (z - l.z) ** 2 < l.radius * l.radius) { if (up <= 0) { rock = 0; if (P.snow) h = l.y; /* ice bears */ } wet = up <= 0 ? 1 : Math.max(wet, lerp(0.9, 0.5, saturate(up / 0.7))); growth *= smoothstep(-0.1, 0.8, up); canopy *= smoothstep(0.4, 1.1, up); } }
        if (coast) { // here the land ends, with everything that was heaped up for the road; bare rock and sand, wet as far up as the sea reaches; below that its bed
          const at = clamp(Math.round(S[o] - road.s0), 0, road.count - 1); h = coast.cut(x, z, h, ad - (D[o] < 0 ? road.halfL[at] : road.halfR[at]));
          const up = h - coast.level, off = 1 - onRoad, crag = coast.rock, sand = coast.sand * off; rock = Math.max(rock, crag * off * (1 - 0.6 * smoothstep(0.25, 0.6, growth) * smoothstep(8, 20, up))) * (1 - sand); growth *= 1 - sand; canopy *= (1 - sand) * smoothstep(0.6, 3, up);
          wet = up <= 0 ? 1 : Math.max(wet * (1 - sand), sand > 0.5 ? lerp(0.72, 0.12, saturate((up - 0.15) / 0.9)) : 0.7 * crag * smoothstep(4.5, 0.6, up));
        }
        if (open) { rock = lane > 0 ? rock : 0; canopy = open.soft(x, z) * smoothstep(4, 9, ad) * (1 - lane); growth = open.tufts(x, z) * smoothstep(4.5, 8, ad) * (1 - lane) * (1 - canopy); if (open.wet) { const w = open.wet(x, z); wet = w > SHORE ? lerp(0.6, w, smoothstep(3.6, 7, ad)) : w; } } // nothing but sand, and the track is always clear
        this.out[o] = h; const q = o * 4;
        mask[q] = wet * 255 + 0.5; mask[q + 1] = canopy * (1 - onRoad * 0.5) * 255; mask[q + 2] = rock * (1 - onRoad) * 255; mask[q + 3] = growth * (1 - rock * 0.8) * (1 - onRoad) * (onRoad > 0.6 ? 0 : 1) * 255;
        if (this.mixed && onRoad > 0.4) { const s = S[o] + 1.6 * n2.at(x / 2.6, z / 2.6); if (this.mixed.surface(s) !== null) { mask[q] = saturate(this.damper + 0.3 * n1.at(x / 5.5, z / 5.5)) * 255; mask[q + 2] = Math.max(mask[q + 2], YARD * 255); } }
        if (wood) mask[q + 1] = PLANKS * 255;
        if (coast?.lane && onRoad > 0.6 && level <= 1) mask[q + 3] = 255 * this.middle(D[o], S[o] - road.s0, x, z);
        else if (this.powder && onRoad > 0.6 && level <= 1) mask[q + 3] = 255 * this.powder[clamp(Math.round(S[o] - road.s0), 0, road.count - 1)]; // the picture shows from this where the dust lies
      }
    }
    height.set(this.out); return { level, ix, iz, height, d: D, s: S, mask };
  }
  private out = new Float32Array(TILE_N * TILE_N);

  private natural(x0: number, z0: number, cell: number, out: Float32Array): void {
    const N = TILE_N, land = this.plan.land, x1 = x0 + (N - 1) * cell, z1 = z0 + (N - 1) * cell;
    const inside = (g: Land['near'], m: number) => g.covers(x0, z0, m) && g.covers(x1, z1, m);
    if (land.exact && inside(land.near, 8)) { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) out[j * N + i] = land.exact(x0 + i * cell, z0 + j * cell); return; }
    if (inside(land.near, 8)) land.near.smoothBlock(x0, z0, cell, N, N, out);
    else if (inside(land.mid, 16) && !(x1 > land.near.x0 && x0 < land.near.x1 && z1 > land.near.z0 && z0 < land.near.z1)) land.mid.smoothBlock(x0, z0, cell, N, N, out);
    else for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) out[j * N + i] = hillHeight(land, x0 + i * cell, z0 + j * cell);
    if (cell < 8) { // shapes smaller than the grid can hold: knolls, folds, hollows
      const P = this.P, amp = P.bumpy * P.wild;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = x0 + i * cell, z = z0 + j * cell; out[j * N + i] += amp * (n(this.n2, x / 23, z / 23) + 0.45 * n(this.n3, x / 10.5, z / 10.5)); }
    }
  }
}
const n = (a: Noise2, x: number, z: number) => a.at(x, z);
export { dexp };
