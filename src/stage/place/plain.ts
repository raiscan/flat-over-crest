import type { StageSpec } from '../../contracts.ts';
import { clamp, lerp, saturate, smoothstep } from '../../shared/mathx.ts';
import type { Noise2 } from '../../shared/noise.ts';
import { Rng } from '../../shared/rng.ts';
import { dcos, dexp, dsin } from '../dmath.ts';
import type { Track } from '../profile.ts';

/**
 * The land of the big plain, and its water. Nothing here is a hill: swells half a kilometre long, a broad rise at the start from which one looks
 * out over all of it, and very far away a single mountain and the blue edge of a table land. u = metres along the way we travel, v = across.
 */
const MOUNTAIN: Record<string, number> = { 'savanna-1': -0.80, 'savanna-2': 0.36 }; // where it stands on the roads that stay: over the herd one sees from the start line
export function plainLand(spec: StageSpec, N: Noise2, M: Noise2): (u: number, v: number) => number {
  const rng = new Rng(spec.seed, 616), L = spec.length;
  // the mountain stands ahead, a little to one side, so that the first view has it; the table land runs along the other side
  const chance = rng.chance(0.5) ? 1 : -1, way = MOUNTAIN[spec.back ? spec.id.slice(0, -5) : spec.id] ?? chance * (0.26 + 0.12 * rng.next()), side = way < 0 ? -1 : 1, off = 8000 + 700 * rng.next(), mu = off * dcos(way), mv = off * dsin(way), tall = 960 + 140 * rng.next(), brow = 0.30 * L;
  return (u, v) => {
    const w = u + 0.30 * v + 90 * N.at(u / 1100, v / 1100), t = v - 0.30 * u;
    let h = 5.2 * N.at(w / 390, t / 900) + 2.4 * M.at(w / 176, t / 420) + 7 * N.fbm(u / 2300, v / 2300, 2) + 0.8 * M.fbm(u / 95, v / 95, 2);
    h += 17 * smoothstep(-brow + 560, -brow - 90, u) - 5 * smoothstep(-brow - 240, -brow - 1500, u); // the rise one starts from
    const far = Math.sqrt(u * u + v * v); if (far < 2600) return h;
    const du = u - mu, dv = v - mv, r = Math.sqrt(du * du + dv * dv) * (1 + 0.16 * M.at(u / 1500, v / 1500));
    // a cone with a wide foot and a blunt, notched top; gullies run down it
    const cone = tall * (dexp(-r / 1350) * 1.28 - 0.055) + 26 * smoothstep(3600, 1200, r) * N.fbm(u / 420, v / 420, 3); h += Math.max(0, Math.min(cone, tall * 0.93 + 18 * N.at(u / 210, v / 210)));
    const edge = -side * v + 900 * M.at(u / 5200, 3.3) + 240 * N.at(u / 1300, 9.1) - 7300; h += 235 * smoothstep(0, 900, edge) * (0.8 + 0.4 * saturate(0.5 + N.at(u / 2600, 5.5))) + 22 * smoothstep(0, 700, edge) * M.fbm(u / 340, v / 340, 2);
    return h;
  };
}

/** Where the acacias stand, 0..1: groves with a great deal of nothing between them, a belt along water, single trees everywhere */
export function grove(n: Noise2, x: number, z: number): number {
  const big = n.fbm(x / 520 + 3, z / 520, 2), small = n.fbm(x / 95, z / 95 + 7, 2);
  return saturate(0.045 + 0.95 * smoothstep(0.16, 0.46, big + 0.34 * small) + 0.30 * smoothstep(0.42, 0.62, small));
}

/** Water with a level of its own: a waterhole beside the road, or a river the road runs through (`ford`). Points four metres apart along its middle */
export interface Pool { s: number; side: number; ford: boolean; /** only sand is left of it */ dry?: true; /** nowhere deeper than one's knee */ shallow?: true; /** it is no water: black rock up to its edge */ lava?: true; y: number; count: number; x: Float32Array; z: Float32Array; half: Float32Array; box: [number, number, number, number] }
export const WET = 8; // metres of river on either side of the ford's middle, along the road

/** metres beyond the water's edge of the nearest pool (negative = in it), and that pool; `far` when there is none */
export interface PoolHit { e: number; pool: Pool | null }
export function nearPool(pools: readonly Pool[], x: number, z: number, far: number, out: PoolHit): PoolHit {
  out.e = far; out.pool = null;
  for (const p of pools) {
    if (x < p.box[0] - far || z < p.box[1] - far || x > p.box[2] + far || z > p.box[3] + far) continue;
    let best = 1e9;
    for (let i = 0; i + 1 < p.count; i++) {
      const ax = p.x[i], az = p.z[i], ux = p.x[i + 1] - ax, uz = p.z[i + 1] - az, t = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz), 0, 1), dx = x - ax - ux * t, dz = z - az - uz * t, e = Math.sqrt(dx * dx + dz * dz) - (p.half[i] + (p.half[i + 1] - p.half[i]) * t); if (e < best) best = e;
    }
    if (best < out.e) { out.e = best; out.pool = p; }
  }
  return out;
}

const boxed = (s: number, side: number, ford: boolean, y: number, xs: number[], zs: number[], hs: number[]): Pool => {
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < xs.length; i++) { x0 = Math.min(x0, xs[i] - hs[i]); x1 = Math.max(x1, xs[i] + hs[i]); z0 = Math.min(z0, zs[i] - hs[i]); z1 = Math.max(z1, zs[i] + hs[i]); }
  return { s, side, ford, y, count: xs.length, x: Float32Array.from(xs), z: Float32Array.from(zs), half: Float32Array.from(hs), box: [x0, z0, x1, z1] };
};

/**
 * Finds room for a waterhole beside the road, and on roads that want one for a river across it. The river lowers the road down to its water:
 * the profile is changed here, before anything else is laid out along it.
 */
/** `level`: the ford keeps away from slopes, where its rim would throw the car up */
export function findWater(spec: StageSpec, track: Track, wantFord: boolean, height: (x: number, z: number) => number, level = false): Pool[] {
  const r = track.road, up = -r.s0, rng = new Rng(spec.seed, 8181), out: Pool[] = [], L = r.length;
  /** metres to the nearest road that is not the stretch from `from` to `to` */
  const other = (x: number, z: number, from: number, to: number) => { let d = 1e9; for (let i = 0; i < r.count; i += 4) if (i < from || i > to) { const dx = r.x[i] - x, dz = r.z[i] - z; d = Math.min(d, dx * dx + dz * dz); } return Math.sqrt(d); };
  const steepest = (i: number) => { let m = 0; for (let q = -96; q <= 96; q += 3) m = Math.max(m, Math.abs(r.grade[i + q])); return m; };
  if (wantFord) {
    let best = -1, most = -1e9;
    for (let i = up + Math.round(L * 0.34); i < up + L * 0.72; i += 3) {
      let bend = 0; for (let q = -48; q <= 60; q += 4) bend = Math.max(bend, Math.abs(r.k[i + q])); if (bend > 0.0075 || track.jumps.some(j => Math.abs(j.s + up - i) < 150)) continue;
      let room = 1e9; const cs = dcos(r.psi[i]), sn = dsin(r.psi[i]); for (const d of [-90, -60, 60, 90]) room = Math.min(room, other(r.x[i] + cs * d, r.z[i] - sn * d, i - 130, i + 130)); if (room < 45) continue;
      const lie = (r.y[Math.max(0, i - 90)] + r.y[Math.min(r.count - 1, i + 90)]) / 2 - r.y[i], score = lie * 1.4 + 0.12 * track.speed[i] - Math.abs(i - up - L * 0.52) / L * 5 + rng.next() * 0.6 - (level ? 500 * Math.max(0, steepest(i) - 0.03) : 0); if (score > most) { most = score; best = i; }
    }
    if (level && best >= 0 && steepest(best) > 0.075) best = -1; // a road that climbs everywhere has no creek
    if (best >= 0) {
      const i = best, cs = dcos(r.psi[i]), sn = dsin(r.psi[i]), dip = 1.7, y = r.y[i] - dip, reach = 74; // the water stands this far below the road as it was
      for (let q = -reach; q <= reach; q++) { const w = smoothstep(reach, WET + 5, Math.abs(q)), k = i + q, t = Math.max(0, Math.abs(q) - WET - 3), a = r.y[k], b = y - 0.05 + 0.05 * t * t / (t + 11), low = (a + b - Math.sqrt((a - b) ** 2 + 0.16)) / 2; r.y[k] = lerp(a, low, w); } // the lower of the two, without an edge where they meet
      for (let k = i - reach - 1; k <= i + reach + 1; k++) { r.grade[k] = (r.y[k + 1] - r.y[k - 1]) / 2; const calm = smoothstep(WET + 16, WET + 4, Math.abs(k - i)); r.bank[k] *= 1 - calm; }
      // the river comes and goes in slow bends; on one side it spreads into the pool where the hippos lie
      const wide = rng.chance(0.5) ? 1 : -1, xs: number[] = [], zs: number[] = [], hs: number[] = [], swing = rng.range(0.5, 0.8) * (rng.chance(0.5) ? 1 : -1);
      for (const dir of [-1, 1]) {
        let x = r.x[i] + cs * dir * 14, z = r.z[i] - sn * dir * 14, a = 0; const px: number[] = [], pz: number[] = [], ph: number[] = [];
        for (let q = 0; q < 46; q++) {
          const go = 14 + q * 4, turn = swing * dsin(go / 38) * smoothstep(20, 70, go); a = turn; const cx = cs * dcos(a) + sn * dsin(a), cz = -sn * dcos(a) + cs * dsin(a);
          if (go > 40 && other(x, z, i - 70, i + 70) < 30) break;
          px.push(x); pz.push(z); ph.push(dir === wide ? WET + 17 * smoothstep(24, 48, go) * smoothstep(112, 80, go) : WET - 1.5 * smoothstep(20, 80, go)); x += cx * dir * 4; z += cz * dir * 4;
        }
        for (let q = 0; q < 5 && q < ph.length; q++) ph[ph.length - 1 - q] *= (q + 0.6) / 5.6; // where it leaves the picture it thins out into the reeds
        if (dir < 0) { xs.push(...px.reverse()); zs.push(...pz.reverse()); hs.push(...ph.reverse()); } else { xs.push(...px); zs.push(...pz); hs.push(...ph); }
      }
      out.push(boxed(i - up, wide, true, y, xs, zs, hs));
    }
  }
  // the waterhole: where the ground is low and level beside a stretch one can look along
  const span: [number, number] = wantFord ? [0.10, 0.34] : [0.40, 0.72]; let hole: Pool | null = null, most = -1e9;
  for (let t = 0; t < 900; t++) {
    const s = Math.round(L * rng.range(span[0], span[1])), i = s + up, side = rng.chance(0.5) ? 1 : -1, rx = rng.range(19, 27), d = side * ((side > 0 ? r.halfR[i] : r.halfL[i]) + rx + rng.range(9, 15)), cs = dcos(r.psi[i]), sn = dsin(r.psi[i]), x = r.x[i] + cs * d, z = r.z[i] - sn * d;
    if (out.some(p => Math.abs(p.s - s) < 330) || other(x, z, i - 60, i + 60) < rx + 34 || track.jumps.some(j => Math.abs(j.s - s) < 60)) continue;
    let near = 1e9; for (let q = i - 60; q <= i + 60; q += 2) near = Math.min(near, Math.sqrt((r.x[q] - x) ** 2 + (r.z[q] - z) ** 2) - r.halfL[q]); if (near < rx + 7) continue;
    let low = 1e9, high = -1e9; for (let a = 0; a < 8; a++) { const h = height(x + rx * 1.2 * dcos(a * 0.7854), z + rx * 1.2 * dsin(a * 0.7854)); low = Math.min(low, h); high = Math.max(high, h); } if (high - low > 3.4) continue;
    const y = Math.min(low, r.y[i] - 0.9) - 0.25, score = -(high - low) * 1.6 - Math.abs(r.y[i] - 1.3 - y) * 2 - 90 * Math.abs(r.k[i]) - (near - rx) * 0.12 + rng.next(); if (score < most) continue; most = score;
    // a long pool lying along the road, with one lobe
    const lean = rng.range(-0.35, 0.35), ax = -dsin(r.psi[i] + lean), az = -dcos(r.psi[i] + lean), xs: number[] = [], zs: number[] = [], hs: number[] = []; for (let q = -5; q <= 5; q++) { xs.push(x + ax * q * 4); zs.push(z + az * q * 4); hs.push(rx * (0.56 + 0.16 * dcos(q * 0.9 + lean * 5))); }
    hole = boxed(s, side, false, y, xs, zs, hs);
  }
  if (hole) out.push(hole); return out.sort((a, b) => a.s - b.s);
}

/** What water does to the ground round it: a shelving, trodden shore, never a hole with walls. `e` = metres beyond the edge */
export function shore(p: Pool, e: number, h: number): number {
  if (p.lava) return e < 0 ? Math.min(h, p.y - 0.4) : Math.max(h, p.y + 0.05 + 0.3 * Math.min(e, 1.5));
  const out = Math.max(0, e), slope = p.ford ? 0.115 : 0.055, high = p.y + (e < 0 ? Math.max(p.dry ? -0.3 : p.shallow ? -0.28 : -1.6, 0.16 * e) : slope * out + 0.0032 * out * out), low = p.y + 0.05 + 0.045 * Math.min(out, 7) - 0.10 * Math.max(0, out - 9);
  return e < 0 ? Math.min(h, high) : Math.max(Math.min(h, high), Math.min(low, h + 3));
}
