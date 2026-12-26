import type { StageSpec } from '../contracts.ts';
import { Noise2 } from '../shared/noise.ts';
import { clamp, smoothstep } from '../shared/mathx.ts';
import { dcos, dlog, dsin } from './dmath.ts';
import { Flow } from './erosion.ts';
import { landHeight, type Land } from './land.ts';
import { LATER, PLACE, type Later } from './places.ts';
import type { Track } from './profile.ts';
import { RUN_UP } from './route.ts';

/** a stream that passes under the road: points two metres apart from the hill down, with the height of its water */
export interface Burn { s: number; count: number; x: Float32Array; z: Float32Array; y: Float32Array; /** 0 at the ends where it is only a wet line in the grass .. 1 */ fade: Float32Array; half: number; box: [number, number, number, number]; /** the road goes through it: height of the water there */ ford?: number }

/** Finds where the road crosses the lines that water really follows on this land, and lays a stream along each. */
export function findBurns(spec: StageSpec, land: Land, track: Track): Burn[] {
  const want = Math.round(PLACE[spec.place].burns * clamp(spec.length / 3000, 0.7, 1.35)); if (!want) return [];
  const g = land.near, r = track.road, flow = new Flow(g.n), N = new Noise2(spec.seed ^ 0x2b7e), out: Burn[] = []; flow.route(g.h, g.cell);
  const cellAt = (x: number, z: number) => clamp(Math.round((z - g.z0) / g.cell), 1, g.n - 2) * g.n + clamp(Math.round((x - g.x0) / g.cell), 1, g.n - 2), least = PLACE[spec.place].like === 'col' ? 1.2e5 : 9e4;
  const list: { i: number; cell: number; area: number }[] = [];
  for (let i = RUN_UP + 80; i < RUN_UP + r.length - 70; i++) {
    let bend = 0; for (let q = -14; q <= 14; q += 4) bend = Math.max(bend, Math.abs(r.k[i + q])); if (bend > 0.02 || track.jumps.some(j => Math.abs(j.s + RUN_UP - i) < 75)) continue;
    const c = cellAt(r.x[i], r.z[i]), area = flow.area[c]; if (area > least) list.push({ i, cell: c, area });
  }
  list.sort((a, b) => b.area - a.area || a.i - b.i);
  const hump = (LATER[spec.place as keyof typeof LATER] as Later | undefined)?.drawn?.bridge?.(); if (hump) { const i = RUN_UP + Math.round(hump), burn = lay(i, cellAt(r.x[i], r.z[i]), 1.3, true); if (burn) out.push(burn); } // a humpback bridge that somebody has drawn has its water, wherever that comes from
  for (const q of list) {
    if (out.length >= want) break; const s = q.i - RUN_UP; if (out.some(b => Math.abs(b.s - s) < 280)) continue;
    const burn = lay(q.i, q.cell, clamp(0.55 + 0.3 * dlog(q.area / 9e4), 0.6, 2.1)); if (burn) out.push(burn);
  }
  return out.sort((a, b) => a.s - b.s);

  function lay(at: number, cell: number, half: number, straight = false): Burn | null {
    const n = g.n, down: number[] = [], up: number[] = [];
    for (let c = cell, k = 0; k < 34; k++) { const to = flow.recv[c]; if (to === c) break; down.push(to); c = to; }
    for (let c = cell, k = 0; k < 34; k++) { let best = 5000, to = -1; for (const d of [-n - 1, -n, -n + 1, -1, 1, n - 1, n, n + 1]) { const m = c + d; if (m >= 0 && m < flow.area.length && flow.recv[m] === c && flow.area[m] > best) { best = flow.area[m]; to = m; } } if (to < 0) break; up.push(to); c = to; }
    if (!straight && (down.length < 5 || up.length < 5)) return null;
    const cells = [...up.reverse(), cell, ...down], mid = straight ? 9 : up.length; let px = cells.map(c => g.x0 + (c % n) * g.cell), pz = cells.map(c => g.z0 + Math.floor(c / n) * g.cell);
    if (straight) { const c = dcos(r.psi[at]), s = dsin(r.psi[at]), h = (q: number) => landHeight(land, r.x[at] + c * q, r.z[at] - s * q), to = h(50) < h(-50) ? 8 : -8; px = []; pz = []; for (let q = -9; q <= 9; q++) { px.push(r.x[at] + c * to * q); pz.push(r.z[at] - s * to * q); } }
    for (let round = 0; round < 9; round++) { const X = px.slice(), Z = pz.slice(); for (let i = 1; i < px.length - 1; i++) { X[i] = (px[i - 1] + 2 * px[i] + px[i + 1]) / 4; Z[i] = (pz[i - 1] + 2 * pz[i] + pz[i + 1]) / 4; } px = X; pz = Z; }
    // under the bridge it runs straight across the road
    const cx = r.x[at], cz = r.z[at], cs = dcos(r.psi[at]), sn = dsin(r.psi[at]), side = (i: number) => (px[i] - cx) * cs - (pz[i] - cz) * sn, dir = side(Math.min(px.length - 1, mid + 4)) - side(Math.max(0, mid - 4)) > 0 ? 1 : -1;
    const x: number[] = [], z: number[] = [], t: number[] = []; let mark = 0;
    for (let i = 0; i + 1 < px.length; i++) { const len = Math.sqrt((px[i + 1] - px[i]) ** 2 + (pz[i + 1] - pz[i]) ** 2), m = Math.max(1, Math.round(len / 2)); if (i === mid) mark = x.length; for (let q = 0; q < m; q++) { x.push(px[i] + ((px[i + 1] - px[i]) * q) / m); z.push(pz[i] + ((pz[i + 1] - pz[i]) * q) / m); } }
    for (let i = 0; i < x.length; i++) {
      const u = (i - mark) * 2, w = smoothstep(34, 15, Math.abs(u)), wig = (1 - w) * 2.2 * N.at(i / 6.5, at / 50), qx = cx + cs * dir * u, qz = cz - sn * dir * u; t.push(u);
      x[i] = x[i] + (qx - x[i]) * w + wig; z[i] = z[i] + (qz - z[i]) * w + wig * 0.7 * N.at(i / 9, 7);
    }
    // stop where it would run into the road once more
    const roomy = (i: number) => { const b = Math.abs(t[i]); for (let m = 0; m < r.count; m += 3) { const need = 5 + half + (Math.abs(m - at) < 14 ? Math.min(12, b * 0.55) : 12); if (b > 14 && (r.x[m] - x[i]) ** 2 + (r.z[m] - z[i]) ** 2 < need * need) return false; } return true; };
    // nor may it curl round into itself, which water on flat ground would like to do on a grid
    const loops = (i: number, from: number, to: number) => { for (let m = from; m <= to; m++) if (Math.abs(m - i) > 13 && (x[m] - x[i]) ** 2 + (z[m] - z[i]) ** 2 < 15 * 15) return true; return false; };
    let a = mark, b = mark; while (a > 0 && roomy(a - 1) && !loops(a - 1, a, b)) a--; while (b < x.length - 1 && roomy(b + 1) && !loops(b + 1, a, b)) b++; if (mark - a < 11 || b - mark < 11) return null;
    const m = b - a + 1, c = mark - a, X = new Float32Array(m), Z = new Float32Array(m), Y = new Float32Array(m), F = new Float32Array(m), nat = new Float32Array(m);
    for (let i = 0; i < m; i++) { X[i] = x[a + i]; Z[i] = z[a + i]; nat[i] = landHeight(land, X[i], Z[i]); F[i] = smoothstep(0, 9, i) * smoothstep(0, 9, m - 1 - i); }
    const deck = r.y[at]; Y[c] = Math.min(nat[c] - 0.6, deck - 1.5 - 0.12 * half); if (deck - Y[c] > 4.5) return null;
    for (let i = c + 1; i < m; i++) Y[i] = Math.min(Y[i - 1] - 0.008, nat[i] - 0.45);
    for (let i = c - 1; i >= 0; i--) Y[i] = Math.max(Y[i + 1] + 0.008, Math.min(nat[i] - 0.45, Y[i + 1] + 0.7));
    for (const l of land.lakes) for (let i = 0; i < m; i++) if ((X[i] - l.x) ** 2 + (Z[i] - l.z) ** 2 < l.radius ** 2 && Y[i] < l.y) { if (i <= c + 6) return null; Y[i] = l.y; }
    // it ends in the first lake it reaches, and begins at the lake it comes from
    const sunk = (i: number) => land.lakes.some(l => nat[i] < l.y - 0.4 && (X[i] - l.x) ** 2 + (Z[i] - l.z) ** 2 < l.radius ** 2);
    for (let i = c + 7, gone = 0; i < m; i++) if (gone || sunk(i)) F[i] *= smoothstep(5, 0, gone++); for (let i = c - 7, gone = 0; i >= 0; i--) if (gone || sunk(i)) F[i] *= smoothstep(5, 0, gone++);
    // a burn that has to dig a canyon to get away is not one
    for (let i = 0; i < m; i++) if (nat[i] - Y[i] > 3.4) F[i] *= smoothstep(5, 3.4, nat[i] - Y[i]);
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < m; i++) { x0 = Math.min(x0, X[i]); x1 = Math.max(x1, X[i]); z0 = Math.min(z0, Z[i]); z1 = Math.max(z1, Z[i]); }
    return { s: at - RUN_UP, count: m, x: X, z: Z, y: Y, fade: F, half, box: [x0, z0, x1, z1] };
  }
}

export interface BurnHit { /** metres beyond the water's edge, negative in the stream */ e: number; y: number; fade: number; half: number; /** metres it falls on a metre of its way */ drop: number }
/** nearest stream; false when none is within `far` metres */
export function nearBurn(burns: Burn[], x: number, z: number, far: number, out: BurnHit): boolean {
  let found = false; out.e = far;
  for (const b of burns) {
    if (x < b.box[0] - far - 3 || z < b.box[1] - far - 3 || x > b.box[2] + far + 3 || z > b.box[3] + far + 3) continue;
    let best = (far + 3) ** 2, at = -1; for (let i = 0; i < b.count; i++) { const dx = x - b.x[i], dz = z - b.z[i], dd = dx * dx + dz * dz; if (dd < best) { best = dd; at = i; } }
    if (at < 0) continue; let dist = Math.sqrt(best), y = b.y[at], fade = b.fade[at];
    for (const i of [at - 1, at]) { // between the points
      if (i < 0 || i + 1 >= b.count) continue; const ux = b.x[i + 1] - b.x[i], uz = b.z[i + 1] - b.z[i], t = ((x - b.x[i]) * ux + (z - b.z[i]) * uz) / (ux * ux + uz * uz); if (t < 0 || t > 1) continue;
      const dx = x - b.x[i] - ux * t, dz = z - b.z[i] - uz * t, d = Math.sqrt(dx * dx + dz * dz); if (d <= dist) { dist = d; y = b.y[i] + (b.y[i + 1] - b.y[i]) * t; fade = b.fade[i] + (b.fade[i + 1] - b.fade[i]) * t; }
    }
    if (dist - b.half < out.e) { const up = Math.max(0, at - 2), low = Math.min(b.count - 1, at + 2); out.e = dist - b.half; out.y = y; out.fade = fade; out.half = b.half; out.drop = (b.y[up] - b.y[low]) / Math.max(1, (low - up) * 2); found = true; }
  }
  return found;
}
