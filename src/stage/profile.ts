import { dcos, dsin, dlog } from './dmath.ts';
import type { RoadData, StageSpec } from '../contracts.ts';
import { Noise2 } from '../shared/noise.ts';
import { Rng } from '../shared/rng.ts';
import { clamp, lerp, saturate, smoothstep } from '../shared/mathx.ts';
import { hillHeight, type Land } from './land.ts';
import { LATER, PLACE, type Later } from './places.ts';
import { RUN_OUT, RUN_UP, naturalSpeed, selfDistance, traceRoute, type Line, type Route } from './route.ts';

export interface Jump { s: number; size: number }
export interface Track { road: RoadData; speed: Float32Array; ground: Float32Array; jumps: Jump[]; route: Route; /** how far the land beside the road is lifted or lowered to meet it */ raise: Float32Array }

/**
 * Smooth curve through the ground: least squares with a price on bending. The stiffness is raised wherever the car would
 * otherwise leave the road or bottom out, and slopes that are too steep are pulled back to the limit.
 */
function smoothProfile(g: Float32Array, w: Float32Array, stiff: Float64Array, slopeW: Float64Array, slopeT: Float64Array, out: Float64Array): void {
  const n = g.length, a = new Float64Array(n), b = new Float64Array(n), c = new Float64Array(n), r = new Float64Array(n);
  for (let i = 0; i < n; i++) { a[i] = w[i]; r[i] = w[i] * g[i]; }
  for (let i = 1; i < n - 1; i++) { const q = stiff[i]; a[i - 1] += q; a[i] += 4 * q; a[i + 1] += q; b[i - 1] -= 2 * q; b[i] -= 2 * q; c[i - 1] += q; }
  for (let i = 0; i < n - 1; i++) { const q = slopeW[i]; if (q === 0) continue; a[i] += q; a[i + 1] += q; b[i] -= q; r[i] -= q * slopeT[i]; r[i + 1] += q * slopeT[i]; }
  // banded L D L'
  const d = new Float64Array(n), l1 = new Float64Array(n), l2 = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let v = a[i]; if (i > 0) v -= l1[i - 1] * l1[i - 1] * d[i - 1]; if (i > 1) v -= l2[i - 2] * l2[i - 2] * d[i - 2]; d[i] = v;
    let e = b[i]; if (i > 0) e -= l1[i - 1] * l2[i - 1] * d[i - 1]; l1[i] = e / v; l2[i] = c[i] / v;
  }
  for (let i = 0; i < n; i++) { let v = r[i]; if (i > 0) v -= l1[i - 1] * out[i - 1]; if (i > 1) v -= l2[i - 2] * out[i - 2]; out[i] = v; }
  for (let i = n - 1; i >= 0; i--) { let v = out[i] / d[i]; if (i < n - 1) v -= l1[i] * out[i + 1]; if (i < n - 2) v -= l2[i] * out[i + 2]; out[i] = v; }
}

/** a kicker laid over the profile: climb, short sharp crest, then a landing that falls away straight */
export function jumpShape(t: number, size: number): number {
  // grade as a function of t, added up; returned as height
  const up = 0.062 * size, lip = 3.2, upLen = 26, downLen = 30;
  const g = (q: number) => {
    if (q < -upLen - 26 || q > downLen + 52) return 0;
    if (q < -upLen) return up * smoothstep(-upLen - 26, -upLen, q);
    if (q < -lip) return up;
    const area = up * (13 + upLen - lip + lip), down = area / (downLen + 26);
    if (q < lip) return lerp(up, -down, (q + lip) / (2 * lip));
    if (q < downLen) return -down;
    return -down * (1 - smoothstep(downLen, downLen + 52, q));
  };
  let h = 0; for (let q = -53; q < t; q += 0.5) h += g(q + 0.25) * 0.5; return h;
}

export function buildTrack(spec: StageSpec, land: Land, route: Route): Track {
  const P = PLACE[spec.place], later = LATER[spec.place as keyof typeof LATER] as Later | undefined, drawn = later?.drawn, open = later?.open, /** it comes back to where it began */ closed = !!drawn && !open && !drawn.leads, line: Line = traceRoute(route), n = line.count, rng = new Rng(spec.seed, 501), noise = new Noise2(spec.seed ^ 0x3c1);
  const ground = new Float32Array(n), w = new Float32Array(n), L = route.length;
  if (closed) for (const [a, whole] of [[line.x, 0], [line.z, 0], [line.psi, 2 * Math.PI]] as const) { let off = a[RUN_UP + L] - a[RUN_UP]; if (whole) off -= whole * Math.round(off / whole); for (let i = 0; i < n; i++) a[i] -= off * (i - RUN_UP) / L; } // what is left over after a whole lap, a hand's breadth, is shared out along the way
  for (let i = 0; i < n; i++) {
    if (drawn?.height) { ground[i] = drawn.height(i - RUN_UP); w[i] = 1; continue; }
    // average over the width of the road, otherwise a single hump under the middle decides
    const cs = dcos(line.psi[i]), sn = dsin(line.psi[i]); let h = 0; for (const o of [-5, 0, 5]) h += hillHeight(land, line.x[i] + cs * o, line.z[i] - sn * o); h /= 3;
    for (const l of land.lakes) { const dx = line.x[i] - l.x, dz = line.z[i] - l.z; if (dx * dx + dz * dz < l.radius * l.radius * 1.4) h = Math.max(h, l.y + 1.5); }
    ground[i] = h; w[i] = 1;
  }
  let speed = naturalSpeed(line.k, null, P, RUN_UP);
  const y = new Float64Array(n), stiff = new Float64Array(n), sw = new Float64Array(n), st = new Float64Array(n), G = 9.81;
  for (let i = 0; i < n; i++) stiff[i] = 9000 + 60 * speed[i] * speed[i] * (P.like === 'jarvi' ? 0.5 : 1);
  for (let round = 0; round < 26; round++) {
    smoothProfile(ground, w, stiff, sw, st, y);
    let bad = 0;
    for (let i = 1; i < n - 1; i++) {
      const c = y[i - 1] - 2 * y[i] + y[i + 1], v2 = Math.max(100, speed[i] * speed[i]), lim = c < 0 ? (P.crests * G) / v2 : (0.75 * G) / v2;
      if (Math.abs(c) > lim) { bad++; for (let q = Math.max(0, i - 9); q <= Math.min(n - 1, i + 9); q++) stiff[q] *= 1 + 0.045 * Math.min(3, Math.abs(c) / lim); }
      const g = y[i + 1] - y[i]; if (Math.abs(g) > P.maxGrade * 0.985) { bad++; sw[i] = Math.min(6e4, (sw[i] || 40) * 2.2); st[i] = clamp(g, -P.maxGrade * 0.95, P.maxGrade * 0.95); }
    }
    if (!bad) break;
  }
  const grade = new Float32Array(n), yy = new Float32Array(n);

  // ---- jumps: where the road is straight for long enough and the ground already helps
  const jumps: Jump[] = [], want = Math.round(P.jumps * clamp(L / 3000, 0.6, 1.4) * lerp(0.85, 1.15, spec.difficulty));
  const maxK = (a: number, b: number) => { let m = 0; for (let i = Math.max(0, a); i <= Math.min(n - 1, b); i++) m = Math.max(m, Math.abs(line.k[i])); return m; };
  const list: { i: number; score: number }[] = [];
  for (let i = RUN_UP + 170; i < RUN_UP + L - 260; i += 4) {
    if (speed[i] < 19 || maxK(i - 34, i + 58) > 1 / 330) continue;
    const c = (y[Math.min(n - 1, i + 22)] + y[i - 22] - 2 * y[i]) / 484, after = (y[i + 45] - y[i]) / 45;
    if (Math.abs(after) > 0.085 || Math.abs(y[i] - ground[i]) > 2.2) continue;
    list.push({ i, score: -c * 900 - after * 9 + speed[i] * 0.05 + 0.5 * noise.at(i / 60, 2) });
  }
  list.sort((a, b) => b.score - a.score);
  for (const q of list) { if (jumps.length >= want) break; if (jumps.some(j => Math.abs(j.s + RUN_UP - q.i) < 380)) continue; jumps.push({ s: q.i - RUN_UP, size: jumps.length === 0 ? spec.leap ?? 1.12 : rng.range(0.62, 0.95) }); }
  if (drawn) { if (drawn.bridge) jumps.push({ s: Math.round(drawn.bridge()), size: 1.15 }); for (const [s, half, high] of drawn.crests()) for (let i = Math.max(0, Math.ceil(s - half) + RUN_UP); i <= Math.min(n - 1, s + half + RUN_UP); i++) { const t = (i - RUN_UP - s) / half, q = 1 - t * t; y[i] += high * q * q; } }
  for (const [s, size] of open?.jumps() ?? drawn?.jumps?.() ?? []) jumps.push({ s, size });
  const raise = new Float32Array(n); for (let i = 0; i < n; i++) raise[i] = 0.45 * (y[i] - ground[i]);
  blur(raise, 12);
  for (const j of jumps) {
    const i = j.s + RUN_UP, k = clamp(27 / speed[i], 0.75, 1.25); j.size *= k;
    for (let q = i - 53; q <= i + 84; q++) if (q >= 0 && q < n) { const b = jumpShape(q - i, j.size); y[q] += b; raise[q] += b; }
  }
  jumps.sort((a, b) => a.s - b.s);
  /** start and finish lie on the same piece of road: there both have to be the same */
  const close = (a: Float32Array | Float64Array) => { const m = RUN_UP + RUN_OUT; if (closed) for (let i = 0; i <= m; i++) { const j = i + L, v = lerp(a[j], a[i], smoothstep(0, m, i)); a[i] = a[j] = v; } }; close(y); close(raise);
  for (let i = 0; i < n; i++) { yy[i] = y[i]; grade[i] = (y[Math.min(n - 1, i + 1)] - y[Math.max(0, i - 1)]) / (Math.min(n - 1, i + 1) - Math.max(0, i - 1)); }
  speed = naturalSpeed(line.k, grade, P, RUN_UP);

  // ---- width and banking
  const halfL = new Float32Array(n), halfR = new Float32Array(n), bank = new Float32Array(n), surface = new Uint8Array(n).fill(P.surface), usual = lerp(P.half[0], P.half[1], spec.difficulty);
  for (let i = 0; i < n; i++) {
    const s = i - RUN_UP, wide = drawn ? 0 : 0.45 * Math.max(smoothstep(60, 0, s), smoothstep(L - 40, L + 20, s)), slow = noise.at(s / 95, 7.7) * (drawn ? 0.1 : 0.28);
    const base = drawn ? drawn.half(s) : usual; // the inside of a corner gets cut wider by everyone who drives there
    const kk = line.k[i], inside = (drawn ? 0.4 : 0.9) * saturate(Math.abs(kk) * 14) + 0.7 * saturate((Math.abs(kk) - 0.05) * 22);
    halfL[i] = base + wide + slow + (kk > 0 ? inside : inside * 0.35); halfR[i] = base + wide - slow * 0.6 + (kk < 0 ? inside : inside * 0.35);
    bank[i] = clamp(kk * 2.6, -0.055, 0.055);
    if (drawn?.surface) surface[i] = drawn.surface(s);
    if (drawn?.bank) bank[i] = drawn.bank(s, bank[i]);
  }
  const mixed = (LATER[spec.place as keyof typeof LATER] as Later | undefined)?.circuit; if (mixed) for (let i = 0; i < n; i++) surface[i] = mixed.surface(i - RUN_UP) ?? P.surface;
  for (const a of [halfL, halfR, bank]) for (let r = 0; r < 3; r++) blur(a, drawn ? 11 : 5); for (const a of [halfL, halfR, bank]) close(a);
  const wide: RoadData['wide'] = open && [new Float32Array(n), new Float32Array(n)]; if (open && wide) for (let i = 0; i < n; i++) [wide[0][i], wide[1][i]] = open.wide(i - RUN_UP);
  return { road: { count: n, s0: line.s0, length: L, x: line.x, y: yy, z: line.z, psi: line.psi, k: line.k, grade, bank, halfL, halfR, surface, ...wide && { wide } }, speed, ground, jumps, route, raise };
}

export function blur(a: Float32Array, r: number): void {
  const n = a.length, t = a.slice(); let sum = 0; const at = (i: number) => t[i < 0 ? 0 : i >= n ? n - 1 : i];
  for (let i = -r; i <= r; i++) sum += at(i);
  for (let i = 0; i < n; i++) { a[i] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); }
}

/** the widest the road gets within a few metres: what stands beside a lay-by or a widened corner has to keep clear of all of it */
export function widest(half: Float32Array, reach = 5): Float32Array {
  const n = half.length, out = new Float32Array(n); for (let i = 0; i < n; i++) { let m = 0; for (let q = Math.max(0, i - reach); q <= Math.min(n - 1, i + reach); q++) m = Math.max(m, half[q]); out[i] = m; } return out;
}

/** higher is better: would I want to drive this again? */
export function judge(spec: StageSpec, t: Track): { score: number; notes: string } {
  const { road, speed, ground } = t, P = PLACE[spec.place], a = RUN_UP, b = RUN_UP + Math.round(road.length);
  let time = 0, dull = 0, worstDull = 0, earth = 0, worstEarth = 0, turns = 0, left = 0, steep = 0;
  const seen = new Set<number>(); let lastDir = 0;
  for (let i = a; i < b; i++) {
    const v = Math.max(5, speed[i]), k = Math.abs(road.k[i]), dt = 1 / v; time += dt;
    const c = i > 0 ? Math.abs(road.y[i - 1] - 2 * road.y[i] + road.y[i + 1]) * v * v : 0;
    if (i > a + 70 && k * v * v < P.grip * 0.42 && c < 4.5) dull += dt; else { worstDull = Math.max(worstDull, dull); dull = 0; }
    const e = Math.abs(road.y[i] - ground[i]); earth += e; worstEarth = Math.max(worstEarth, e); steep = Math.max(steep, Math.abs(road.grade[i]));
    if (k > 0.004) { const dir = Math.sign(road.k[i]); if (dir !== lastDir) { turns++; if (dir > 0) left++; lastDir = dir; } seen.add(Math.round(dlog(1 / k) * 2.164)); } else if (k < 0.0008) lastDir = 0;
  }
  worstDull = Math.max(worstDull, dull); earth /= b - a;
  let lo = 1e9, hi = -1e9, roll = 0; for (let i = a; i < b; i += 5) { lo = Math.min(lo, road.y[i]); hi = Math.max(hi, road.y[i]); roll += Math.abs(road.grade[i]); } roll /= (b - a) / 5;
  const relief = Math.min(1, (hi - lo) / P.relief), rolling = Math.min(1, roll / P.rolling);
  const big = t.route.features.filter(f => f.radius > 0), easy = big.filter(f => f.radius > 170).length / Math.max(1, big.length);
  const kmh = (road.length / time) * 3.6, wantKmh = lerp(P.kmh[0], P.kmh[1], spec.difficulty);
  const variety = new Set(t.route.features.map(f => f.section)).size;
  const near = selfDistance(road.x, road.z).d, wantNear = P.apart;
  const score = -Math.max(0, wantNear - near) * 30 - Math.max(0, worstDull - 5) * 6 - Math.abs(kmh - wantKmh) * 0.35 - earth * 6 - Math.max(0, worstEarth - 3) * 2.5 + seen.size * 1.4 + variety * 2.2 - Math.abs(left / Math.max(1, turns) - 0.5) * 12 + (turns / road.length) * 1000 * 0.8 + t.jumps.length * 1.5 + relief * 9 + rolling * 9 - Math.max(0, easy - 0.3) * 22 - t.route.cost * 0.05 - Math.max(0, steep - P.maxGrade * 1.1) * 200;
  return { score, notes: `${kmh.toFixed(0)} km/h, relief ${(hi - lo).toFixed(0)} m, roll ${(roll * 100).toFixed(1)}%, ${turns} turns, dull ${worstDull.toFixed(1)} s, earth ${earth.toFixed(2)}/${worstEarth.toFixed(1)} m, steep ${(steep * 100).toFixed(1)}%, jumps ${t.jumps.length}, cost ${t.route.cost.toFixed(0)}, near ${near.toFixed(0)}` };
}
