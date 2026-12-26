import { Surface, type Ground, type PlaceId, type RoadData, type StageSpec } from '../contracts.ts';
import { Noise2 } from '../shared/noise.ts';
import { Rng } from '../shared/rng.ts';
import { clamp, lerp, saturate, smoothstep } from '../shared/mathx.ts';
import { datan2, dcos, dexp, dsin } from './dmath.ts';
import type { Grid } from './grid.ts';

/** a cape or a bay: how far along (u), where its shore lies across (w, inland is positive), how high the edge stands (0..1), how much of it is sand */
export interface Turn { u: number; w: number; high: number; sand: number }
/** a rock or an island off the shore */
interface Isle { x: number; z: number; r: number; high: number; far: boolean }

const SPAN = 14500, TOP = 56;

/**
 * Land that ends at the sea. The hills of the place know nothing of it: they are smooth and run on over the edge. This cuts them off, at
 * any point and in any detail, so that a cliff may be as steep as rock and has no trace of the grids in it.
 * The same function serves the generator and the picture of the sea, which needs to know where the shore is.
 */
export class Coast {
  /** height of the sea without its waves */ readonly level = 0;
  /** and from here up it never gets: what grows or is put up needs as much */ readonly dry = 1.2;
  readonly turns: Turn[] = []; readonly isles: Isle[] = [];
  /** direction of travel, and on which side of it (seen on the map) the land lies */ readonly dirX: number; readonly dirZ: number; readonly side: number;
  /** where the lighthouse stands */ light: { x: number; z: number };
  /** the bay with the harbour */ readonly harbour: Turn;
  /** where the swell comes from: the way it runs, straight at the coast and a little along it */ swellX: number; swellZ: number;
  /** which way the wind blows: from the sea, a little aslant */ windX: number; windZ: number; /** turned by this, the +x of a model looks where the wind goes */ lee: number;
  /** half the side of the square in which the waves know the shore; 0 = as large as the road is long */ half = 0; /** grass grows down the middle of the road */ lane = true;
  protected a: Noise2; protected b: Noise2; private c: Noise2;

  constructor(spec: StageSpec, dirX: number, dirZ: number) {
    const rng = new Rng(spec.seed, 4401), L = spec.length; this.a = new Noise2(spec.seed ^ 0x2c0a57); this.b = new Noise2(spec.seed ^ 0x5ea1); this.c = new Noise2(spec.seed ^ 0x90cc);
    this.dirX = dirX; this.dirZ = dirZ; this.side = rng.chance(0.5) ? 1 : -1;
    // capes and bays take turns, laid out from the last cape, where the lighthouse stands and the road ends
    const list = this.turns, last = 0.365 * L; let u = last, cape = true;
    const add = (at: number, isCape: boolean, near: boolean) => list.push(isCape ? { u: at, w: -rng.range(290, 380), high: rng.range(0.72, 1), sand: 0 } : { u: at, w: -rng.range(20, 105), high: near ? 0.03 : rng.range(0.15, 0.4), sand: near ? 1 : rng.chance(0.6) ? 1 : 0 });
    let bays = 0; while (u > -SPAN) { add(u, cape, !cape && u > -0.42 * L && bays++ % 2 === 0); u -= rng.range(0.155, 0.195) * clamp(L, 2800, 4600); cape = !cape; }
    u = last + rng.range(620, 760); cape = false; while (u < SPAN) { add(u, cape, false); u += rng.range(560, 900); cape = !cape; }
    list.sort((p, q) => p.u - q.u); const tip = list.find(t => t.u === last)!; tip.high = 0.86; tip.w = -400;
    this.harbour = list.filter(t => t.w > -200 && t.sand === 1 && t.u < last && t.u > -0.45 * L).sort((p, q) => q.u - p.u)[0] ?? list.find(t => t.w > -200)!;
    const at = (uu: number, w: number) => { const v = w * this.side; return { x: uu * dirX - v * dirZ, z: uu * dirZ + v * dirX }; };
    // needles of rock that the sea has left standing off the capes, and islands far out in the haze
    for (const t of list) if (t.w < -200 && Math.abs(t.u) < 0.62 * L) for (let i = 0, n = rng.int(1, 3); i < n; i++) { const p = at(t.u + rng.range(-150, 150), t.w - rng.range(26, 100)); this.isles.push({ ...p, r: rng.range(9, 22), high: rng.range(16, 44) * (0.5 + 0.5 * t.high), far: false }); }
    for (let i = 0; i < 5; i++) { const p = at(rng.range(-0.3, 1.5) * 3500 + (i - 2) * 900, -rng.range(1700, 5200)); this.isles.push({ ...p, r: rng.range(140, 460), high: rng.range(45, 170), far: true }); }
    this.light = at(last + 8, tip.w + 44);
    const turn = rng.range(-0.42, 0.42), c = dcos(turn), s = dsin(turn), nx = -dirZ * this.side, nz = dirX * this.side; this.swellX = nx * c - nz * s; this.swellZ = nz * c + nx * s;
    const b = -0.75 * turn, cb = dcos(b), sb = dsin(b); this.windX = nx * cb - nz * sb; this.windZ = nz * cb + nx * sb; this.lee = datan2(-this.windZ, this.windX);
  }

  /** along and across: w grows inland */
  along(x: number, z: number) { return x * this.dirX + z * this.dirZ; }
  across(x: number, z: number) { return (-x * this.dirZ + z * this.dirX) * this.side; }
  place(u: number, w: number) { const v = w * this.side; return { x: u * this.dirX - v * this.dirZ, z: u * this.dirZ + v * this.dirX }; }

  /** the coast at u: [where the shore lies, how high, how sandy], put into `out` */
  private near = 0;
  shore(u: number, out: number[]): number[] {
    const t = this.turns; let i = this.near; if (i >= t.length - 1) i = 0; while (i > 0 && t[i].u > u) i--; while (i < t.length - 2 && t[i + 1].u <= u) i++; this.near = i;
    const p = t[i], q = t[i + 1], f = saturate((u - p.u) / (q.u - p.u)), g = saturate((p.w < q.w ? f : f - 0.24) / 0.76), k = g * g * (3 - 2 * g); // capes are blunt, bays wide and round
    out[0] = lerp(p.w, q.w, k); out[1] = lerp(p.high, q.high, f * f * (3 - 2 * f)); out[2] = Math.max(p.sand * smoothstep(0.52, 0.26, f), q.sand * smoothstep(0.48, 0.74, f)); return out;
  }
  protected s = [0, 0, 0];
  private shelf: Float32Array | null = null; private shelf0 = 0;
  /** Tell the coast where its road runs, before anything is cut: the road lies on a shelf, with the hill whole above it, and a beach begins only below. Kept as the metres between shore and road, for every 12 m along the coast. */
  follow(road: RoadData): void {
    let lo = 1e9, hi = -1e9; for (let i = 0; i < road.count; i += 4) { const u = this.along(road.x[i], road.z[i]); lo = Math.min(lo, u); hi = Math.max(hi, u); }
    const n = Math.ceil((hi - lo) / 12) + 31, raw = new Float32Array(n).fill(400); this.shelf0 = lo - 180;
    for (let i = 0; i < road.count; i += 4) { const q = Math.round((this.along(road.x[i], road.z[i]) - this.shelf0) / 12); raw[q] = Math.min(raw[q], this.rough(road.x[i], road.z[i])); }
    const least = raw.map((_, i) => { let m = 1e9; for (let k = Math.max(0, i - 3); k <= Math.min(n - 1, i + 3); k++) m = Math.min(m, raw[k]); return m; }); this.shelf = least.map((_, i) => { let sum = 0, of = 0; for (let k = Math.max(0, i - 4); k <= Math.min(n - 1, i + 4); k++) { sum += least[k]; of++; } return sum / of; });
  }
  /** how far inland of its road a point lies (negative = between road and sea), given its `rough` distance to the shore */
  private above(x: number, z: number, e: number): number {
    const f = this.shelf, q = f ? clamp((this.along(x, z) - this.shelf0) / 12, 0, f.length - 1.001) : 0, i = Math.floor(q); return f ? e - lerp(f[i], f[i + 1], q - i) : -1e9;
  }
  /** how much of the shore nearest to this place is sand, 0..1 */
  sandAt(x: number, z: number) { return this.shore(this.along(x, z), [0, 0, 0])[2]; }
  /** metres to the edge of the land, without small shapes: good enough to plan a road with. Negative at sea */
  rough(x: number, z: number): number {
    const u = this.along(x, z), w = this.across(x, z), s = this.shore(u, this.s), soft = 1 - 0.6 * s[2]; return w - s[0] - 58 * this.a.at(u / 340, 4.5) - soft * (30 * this.b.at(x / 210, z / 210) + 15 * this.c.at(x / 118, z / 118));
  }
  /** the same with coves, gullies and buttresses, and with the rocks that stand off the shore. `isle` tells which of them, -1 = the mainland */
  isle = -1; private broad = 0;
  edge(x: number, z: number): number {
    let e = this.rough(x, z); this.broad = e; this.isle = -1; if (e > 170 || e < -7000) return e;
    if (e > -60) { const k = 1 - 0.55 * this.s[2]; e += k * (15 * this.c.at(x / 67, z / 67) + 9 * this.a.at(x / 29, z / 29) + 4.2 * this.b.at(x / 11.5, z / 11.5) + 1.5 * this.c.at(x / 4.6, z / 4.6)); }
    if (e > 0) return e;
    for (let i = 0; i < this.isles.length; i++) {
      const q = this.isles[i], dx = x - q.x, dz = z - q.z, lim = q.r * 1.6 + 210, dd = dx * dx + dz * dz; if (dd > lim * lim) continue; // farther out the floor of the sea is flat anyway
      const w = q.far ? q.r / 14 : 1, d = q.r - Math.sqrt(dd) + (q.far ? q.r * 0.42 * this.b.at(x / (q.r * 0.9), z / (q.r * 0.9)) : 0) + 4.5 * w * this.a.at(x / (17 * w), z / (17 * w)) + 1.8 * this.c.at(x / 5.2, z / 5.2); if (d > e) { e = d; this.isle = i; }
    }
    return e;
  }

  /** what is added to the hills so that they stand high above the sea on the capes and come down to it in the bays */
  lift(x: number, z: number): number {
    const e = this.rough(x, z), s = this.s, lie = e > 0 ? smoothstep(0, 1700, e) : 0; let h = (3.2 + TOP * s[1]) * lerp(1, 0.5, lie);
    // the land leans towards the water, so that from the road one looks over the edge and not at it
    h -= 12 * s[1] * smoothstep(95, 0, e);
    if (e < -4) for (const q of this.isles) { const d = Math.sqrt((x - q.x) ** 2 + (z - q.z) ** 2); if (q.far ? d < q.r * 2 : d < q.r + 26 && d < q.r - e + 4) h = q.far ? 4 + q.high * smoothstep(q.r * 1.25, q.r * 0.1, d) * (0.8 + 0.4 * this.a.at(x / 210, z / 210)) : q.high * (1 - 0.18 * saturate(d / q.r)); }
    return h;
  }

  /** `lift` for every point of a grid */
  raise(g: Grid): void { for (let j = 0; j < g.n; j++) for (let i = 0; i < g.n; i++) g.h[j * g.n + i] += this.lift(g.x0 + i * g.cell, g.z0 + j * g.cell); }

  /** what `cut` found out: how much bare rock, how much sand (0..1), metres to the edge */
  rock = 0; sand = 0; inland = 0;
  /** the hills cut off at the sea: h = height of the smooth land there, room = metres from the side of a road that must not fall into it */
  cut(x: number, z: number, h: number, room = 1e9): number {
    let e = this.edge(x, z), sandy = this.isle < 0 ? this.s[2] : 0; const y = h - this.level;
    if (room < 40) { const rim = 17.8 - 1.8 * Math.max(0, room), k = saturate(0.5 + (rim - e) / 6); e = lerp(e, rim, k) + 3 * k * (1 - k); sandy *= smoothstep(3, 14, room); } // the rock stands out where the road needs it
    this.rock = 0; this.sand = 0; this.inland = e;
    if (e > 170) return h; if (sandy > 0) sandy *= smoothstep(-5, -30, this.above(x, z, this.broad));
    const stone = this.cliff(x, z, e, y), rock = this.rock; if (sandy <= 0) return this.level + stone;
    // sand: a flat wet strand, a dry bank at its top, dunes that go over into the meadow
    const out = -e - 8, strand = out > 0 ? -0.034 * out - 0.00016 * out * out : 0.062 * Math.min(-out, 34) + 0.028 * Math.max(0, -out - 34) + 0.0011 * Math.max(0, -out - 40) ** 2;
    const dune = 1.5 * smoothstep(26, 48, e) * smoothstep(120, 60, e) * (0.6 + this.b.at(x / 24, z / 24)), beach = Math.max(-17, Math.min(e > 0 ? Math.max(y, 1.4) : 1e9, strand + dune + 0.1 * this.a.at(x / 14, z / 14)));
    this.sand = smoothstep(0.5, 0.95, sandy) * smoothstep(46, 30, e + 9 * this.c.at(x / 19, z / 19)); this.rock = rock * (1 - sandy); return this.level + lerp(stone, beach, smoothstep(0, 1, sandy) * smoothstep(165, 80, e));
  }
  private cliff(x: number, z: number, e: number, y: number): number {
    // the turf rounds off before it ends
    const lip = Math.min(1, y / 14); if (e > 0) { const f = saturate(1 - e / 17); this.rock = smoothstep(1.6, 0, e) * 0.7; return y - 2.3 * lip * f * f; }
    const t = -e, top = Math.max(1, y - 2.3 * lip), wide = 2.2 + top * (0.2 + 0.13 * this.a.at(x / 47, z / 47)); this.rock = 1;
    let q = top * (1 - t / wide);
    // beds of rock: each stands steep and ends in a ledge; they lie a little aslant
    if (q > 0) { const bed = 5.2 + 1.6 * this.c.at(x / 260, 7.7), lean = q + 0.05 * this.along(x, z) + 1.7 * this.b.at(x / 37, z / 37), k = lean / bed, f = k - Math.floor(k); q += (smoothstep(0.22, 0.8, f) - f) * bed * 0.72 * smoothstep(0, 3, q) * smoothstep(0, 4, top - q); }
    // fallen blocks at the foot, skerries before it, then the floor of the sea
    const foot = t - wide * 0.82, heap = 3.4 + 1.8 * this.b.at(x / 13, z / 13) + 1.1 * this.c.at(x / 5.6, z / 5.6) - 0.44 * Math.max(0, foot), floor = -1.7 - 0.085 * Math.max(0, foot - 8), reef = 5.2 * saturate(this.a.at(x / 27, z / 27) - 0.16) * dexp(-Math.max(0, foot) / 38);
    return Math.max(q, Math.min(heap, top), Math.max(-19, floor) + reef);
  }
}

/** places with the sea all round them; they enter themselves here (lap.ts) */
export const ISLANDS: Partial<Record<PlaceId, (spec: StageSpec) => Coast>> = {};
const KEPT = new WeakMap<StageSpec, Coast>();
/** the coast of a stage; the direction of travel is the generator's first dice throw for every place */
export function coastOf(spec: StageSpec): Coast {
  let c = KEPT.get(spec); if (!c) { if (ISLANDS[spec.place]) { KEPT.set(spec, c = ISLANDS[spec.place]!(spec)); return c; } const theta = new Rng(spec.seed, 11).range(0, 6.283); KEPT.set(spec, c = new Coast(spec, dcos(theta), dsin(theta))); } return c;
}

/** the coast of this stage, if it lies by the sea: the one switch by which the shared parts of the generator ask */
export const seaside = (spec: StageSpec): Coast | null => (spec.place === 'coast' || ISLANDS[spec.place] ? coastOf(spec) : null);

/** The ground of a stage by the sea: over deep water it is the water, so that a car falls into the sea and not on to its bed, and no camera goes under */
export function afloat(g: Ground, coast: Coast): Ground {
  const { level } = coast;
  return {
    over: (x, z) => coast.edge(x, z) < -0.5,
    height: (x, z) => Math.max(level, g.height(x, z)),
    sample: (x, z, out) => { g.sample(x, z, out); if (out.y < level && out.surface === Surface.DeepWater) { out.y = level; out.nx = out.nz = 0; out.ny = 1; } return out; },
  };
}

/** The hills behind the coast, told in the way `buildLand` wants to hear it: along (u) and across (v) the way we travel. The height of the capes is not in it, `lift` adds that. */
export function coastHills(c: Coast, N: Noise2, M: Noise2) {
  const rise = (u: number, v: number) => c.rough(u * c.dirX - v * c.dirZ, u * c.dirZ + v * c.dirX), vary = (u: number, v: number, w: number) => 0.55 + 0.95 * saturate(0.5 + 0.9 * N.fbm(u / w, v / w, 2));
  const mass = (u: number, v: number, r: number) => lerp(1, 0.25 + 1.5 * saturate(0.45 + 0.95 * M.fbm(u / 4300 + 3, v / 4300, 2)), smoothstep(700, 2600, r));
  return {
    rise, floor: () => 0, start: (u: number, v: number) => 0.09 * Math.max(0, rise(u, v)) + 45 * N.fbm(u / 1300, v / 1300, 3),
    slope1: (r: number, u: number, v: number) => 0.085 * vary(u, v, 1300) * mass(u, v, r) * (0.30 + 0.70 * smoothstep(120, 1100, r) + 0.8 * smoothstep(1800, 5000, r)),
    talus: (r: number, u: number, v: number) => (lerp(0.13, 0.52, smoothstep(150, 1300, r)) + 0.2 * smoothstep(1800, 5000, r)) * vary(v, u, 560) * lerp(1, mass(u, v, r), 0.6),
  };
}
