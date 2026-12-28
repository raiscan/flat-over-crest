import type { StageSpec } from '../contracts.ts';
import { Rng } from '../shared/rng.ts';
import { clamp, lerp, smoothstep } from '../shared/mathx.ts';
import type { Branch, Plan } from './carve.ts';
import type { Aside } from './circuit.ts';
import { dcos, dsin } from './dmath.ts';
import { panorama } from './coastroad.ts';
import { findSights, wade } from './eldvik.ts';
import { buildLand, landHeight, type Land } from './land.ts';
import { LATER, PLACE, type Later } from './places.ts';
import { blur, buildTrack, judge, type Track } from './profile.ts';
import { RUN_UP, searchRoute } from './route.ts';
import { findBurns } from './water.ts';

export interface Candidate { track: Track; score: number; notes: string; run: number }

/** try one family of routes */
export function tryRoute(spec: StageSpec, land: Land, run: number): Candidate | null {
  const r = searchRoute(spec, land, run, 40); if (!r) return null; const track = buildTrack(spec, land, r), j = judge(spec, track); if (land.coast) j.score += panorama(land, track.road, spec.length); return { track, score: j.score, notes: j.notes, run };
}

/** the road of a place that has only one, drawn by hand */
export const isDrawn = (spec: StageSpec): boolean => !!(LATER[spec.place as keyof typeof LATER] as Later | undefined)?.drawn;
export function drawnRoad(spec: StageSpec, land: Land): Candidate | null { const d = (LATER[spec.place as keyof typeof LATER] as Later | undefined)?.drawn; return d ? { track: buildTrack(spec, land, d.route()), score: 0, notes: 'drawn by hand', run: 0 } : null; }

/** forest tracks that leave the road at a junction, and wide places where people can park and timber can lie */
function addBranches(spec: StageSpec, land: Land, track: Track): Plan {
  const pools = (LATER[spec.place as keyof typeof LATER] as Later | undefined)?.water?.(spec, land, track) ?? [];
  const rng = new Rng(spec.seed, 4242), r = track.road, branches: Branch[] = [], laybys: Plan['laybys'] = [], P = PLACE[spec.place], used: number[] = pools.map(p => p.s), burns = findBurns(spec, land, track); if (P.fire) wade(land, track, burns);
  const drawn = (LATER[spec.place as keyof typeof LATER] as Later | undefined)?.drawn, free = (s: number, gap: number) => used.every(u => Math.abs(u - s) > gap) && burns.every(b => Math.abs(b.s - s) > 45), want = P.like === 'col' ? 2 : Math.min(16, Math.round(r.length / 650));
  const later = LATER[spec.place as keyof typeof LATER] as Later | undefined, { open } = later ?? {}, rings: Aside[] = later?.circuit ? [later.circuit] : (open?.forks?.() ?? []).map(({ lane, ...joker }) => ({ plan: { ...open!.plan, joker: { out: 0, ease: 0, ...joker } }, joker: lane })); for (const ring of rings) { // the longer way, or the other one of a fork: it lies on the ground, and at both ends as high as the road
    const { x, z, psi, count, up } = ring.joker(r), { from, to, half } = ring.plan.joker, y = new Float32Array(count), a = from + RUN_UP, b = to + RUN_UP, mid = a + (count >> 1) - RUN_UP;
    for (let q = 0; q < count; q++) y[q] = lerp(lerp(r.y[a], r.y[b], q / (count - 1)), landHeight(land, x[q], z[q]), smoothstep(12, 60, Math.min(q, count - 1 - q))); for (let t = 0; t < 4; t++) { const ya = y[0], yb = y[count - 1]; blur(y, 7); y[0] = ya; y[count - 1] = yb; } if (up) for (let q = 0; q < count; q++) y[q] += up[q];
    if (later?.open) for (let q = 0; q < count; q++) { let best = 1e9, n = a; for (let k = a - 20; k <= b + 20; k++) { const d = (r.x[k] - x[q]) ** 2 + (r.z[k] - z[q]) ** 2; if (d < best) { best = d; n = k; } } y[q] = lerp(y[q], r.y[n], smoothstep(half + 38, half + 5, Math.sqrt(best))); } // where the two run side by side there is no step between them
    const i = clamp(mid + RUN_UP, 0, r.count - 1), m = count >> 1; let side = (x[m] - r.x[i]) * dcos(r.psi[i]) - (z[m] - r.z[i]) * dsin(r.psi[i]) < 0 ? -1 : 1, cross: Branch['cross'];
    if (ring.plan.joker.through) { // it leaves on one side, crosses the road as high as that is, and comes back from the other
      side = ring.plan.joker.out < 0 ? -1 : 1; let near = 1e9; cross = { s: 0, q: 0, back: -side }; for (let q = Math.round(count * 0.2); q < count * 0.8; q++) for (let s = from + 20; s < to - 20; s++) { const d = (r.x[s + RUN_UP] - x[q]) ** 2 + (r.z[s + RUN_UP] - z[q]) ** 2; if (d < near) { near = d; cross.s = s; cross.q = q; } }
      for (let q = cross.q - 36; q <= cross.q + 36; q++) { let best = 1e9, n = 0; for (let k = cross.s + RUN_UP - 40; k <= cross.s + RUN_UP + 40; k++) { const d = (r.x[k] - x[q]) ** 2 + (r.z[k] - z[q]) ** 2; if (d < best) { best = d; n = k; } } const d = (x[q] - r.x[n]) * dcos(r.psi[n]) - (z[q] - r.z[n]) * dsin(r.psi[n]), e = d < 0 ? r.halfL[n] : r.halfR[n]; y[q] = lerp(y[q], r.y[n] + r.bank[n] * clamp(d, -e, e) - 0.055 * clamp(d / e, -1, 1) ** 2, smoothstep(e + 26, e + 2, Math.abs(d))); }
    }
    branches.push({ count, x, y, z, psi, half, s: from, side, to, ...cross && { cross } });
    const { pond, floor } = ring.plan; if (floor) { const level = y[floor.at]; for (let q = Math.max(1, floor.at - floor.long - 22); q <= Math.min(count - 2, floor.at + floor.long + 22); q++) y[q] = lerp(y[q], level, smoothstep(floor.long + 22, floor.long + 2, Math.abs(q - floor.at))); }
    if (pond) { // a hand deep on the lane, deeper beside it
      const { at, long, wide, off, bridge } = pond, deck = y[at], level = bridge ? deck - 0.5 : deck, n = 13, px = new Float32Array(n), pz = new Float32Array(n), ph = new Float32Array(n); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let q = Math.max(0, at - long - 24); q <= Math.min(count - 1, at + long + 24); q++) y[q] = lerp(y[q], bridge ? deck : level - 0.13, smoothstep(long + 24, long + 2, Math.abs(q - at)));
      for (let q = 0; q < n; q++) { const u = 2 * q / (n - 1) - 1, i = at + Math.round(u * (long - wide * 0.6)); px[q] = x[i] + dcos(psi[i]) * side * off; pz[q] = z[i] - dsin(psi[i]) * side * off; ph[q] = wide * (0.62 + 0.38 * (1 - u * u)); x0 = Math.min(x0, px[q]); x1 = Math.max(x1, px[q]); z0 = Math.min(z0, pz[q]); z1 = Math.max(z1, pz[q]); }
      pools.push({ s: Math.round((from + to) / 2), side, ford: false, ...bridge && { shallow: true as const }, y: level, count: n, x: px, z: pz, half: ph, box: [x0, z0, x1, z1] });
    }
  }
  const calm = (s: number, w: number) => { for (let i = -w; i <= w; i += 3) if (Math.abs(r.k[clamp(s + RUN_UP + i, 0, r.count - 1)]) > 0.02) return false; return !track.jumps.some(j => Math.abs(j.s - s) < 70); };
  for (let t = 0; t < 220 && branches.length < want; t++) {
    const s = Math.round(rng.range(90, r.length - 120)), side = rng.chance(0.5) ? -1 : 1, i = s + RUN_UP; if (!free(s, 260) || !calm(s, 14) || drawn && !drawn.track(s)) continue;
    // leaves at 50 to 80 degrees and bends away
    const cs = dcos(r.psi[i]), sn = dsin(r.psi[i]), half = side < 0 ? r.halfL[i] : r.halfR[i], n = 58, x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n), psi = new Float32Array(n);
    let X = r.x[i] + cs * side * (half - 1.2), Z = r.z[i] - sn * side * (half - 1.2), A = r.psi[i] - side * rng.range(0.85, 1.35) * (rng.chance(0.75) ? 1 : 1) + 0, Y = r.y[i] + r.bank[i] * side * (half - 1.2) - 0.03, bend = rng.range(-0.018, 0.018), slope = 0, ok = true, worst = 0;
    for (let q = 0; q < n; q++) {
      x[q] = X; y[q] = Y; z[q] = Z; psi[q] = A; A += bend; X -= dsin(A); Z -= dcos(A);
      const h = landHeight(land, X, Z), to = clamp((h - Y) * 0.12, -0.13, 0.13); slope += clamp(to - slope, -0.018, 0.018); Y += slope; worst = Math.max(worst, Math.abs(h - Y));
      for (const l of land.lakes) if (Y < l.y + 0.8 && (X - l.x) ** 2 + (Z - l.z) ** 2 < l.radius ** 2) ok = false;
      if (q > 8) for (let m = 0; m < r.count; m += 6) if ((r.x[m] - X) ** 2 + (r.z[m] - Z) ** 2 < Math.min(196, (q * 0.6) ** 2)) { ok = false; break; }
    }
    if (!ok || worst > (P.tarmac ? 4 : 2.6)) continue; branches.push({ count: n, x, y, z, psi, half: 1.75, s, side }); used.push(s);
  }
  for (let t = 0; t < 160 && laybys.length < Math.min(24, Math.round(r.length / 500)); t++) {
    const s = Math.round(rng.range(120, r.length - 140)), side = rng.chance(0.5) ? -1 : 1; if (!free(s, 170) || !calm(s, 20) || drawn && !drawn.park(s)) continue;
    const i = s + RUN_UP, cs = dcos(r.psi[i]), sn = dsin(r.psi[i]), half = side < 0 ? r.halfL[i] : r.halfR[i], h = landHeight(land, r.x[i] + cs * side * (half + 5), r.z[i] - sn * side * (half + 5)); if (Math.abs(h - r.y[i]) > 0.8) continue;
    laybys.push({ s, side, len: rng.range(9, 14), wide: rng.range(3.5, 5.5) }); used.push(s);
  }
  for (const b of laybys) { // the running surface itself widens
    const H = b.side < 0 ? r.halfL : r.halfR, at = b.s + RUN_UP; for (let i = -27; i <= 27; i++) { const w = clamp((b.len + 13 - Math.abs(i)) / 13, 0, 1); H[at + i] += b.wide * 0.55 * w * w * (3 - 2 * w); }
  }
  return { spec, land, track, branches, laybys, burns, pools, ...P.fire && { sights: findSights(spec, land, track, burns, branches, laybys) } };
}

/** 0 = a good road; more, the more it is too steep, lifts the car where no jump is announced, or is not as long as it should be */
function flaw(spec: StageSpec, { road: r, speed, jumps }: Track): number {
  let worst = Math.max(0, Math.abs(r.length - spec.length) / Math.max(150, spec.length * 0.055) - 1);
  for (let i = 1; i < r.count - 1; i++) {
    worst = Math.max(worst, (Math.abs(r.grade[i]) - PLACE[spec.place].maxGrade - 0.055) * 10); const lift = -(r.y[i - 1] - 2 * r.y[i] + r.y[i + 1]) * speed[i] ** 2 / 9.81 - 0.9;
    if (lift > worst && !jumps.some(j => Math.abs(i + r.s0 - j.s) < 90)) worst = lift;
  }
  return worst;
}
export function choosePlan(spec: StageSpec, land: Land, list: (Candidate | null)[]): Plan {
  const good = list.filter(c => c) as Candidate[]; if (!good.length) throw new Error('no road fits this land');
  good.sort((a, b) => b.score - a.score || a.run - b.run); if ((LATER[spec.place as keyof typeof LATER] as Later | undefined)?.picky) { const flaws = good.map(c => flaw(spec, c.track)); good.unshift(...good.splice(flaws.indexOf(Math.min(...flaws)), 1)); } /* the first without a fault, or the one with the smallest */ land.coast?.follow(good[0].track.road); return addBranches(spec, land, good[0].track);
}

export const RUNS = 24;
export function makePlan(spec: StageSpec): Plan {
  const land = buildLand(spec), only = drawnRoad(spec, land), list: (Candidate | null)[] = []; if (only) return choosePlan(spec, land, [only]); for (let r = 0; r < RUNS; r++) list.push(tryRoute(spec, land, r));
  for (let r = RUNS; r < 60 && !list.some(c => c); r++) list.push(tryRoute(spec, land, r));
  return choosePlan(spec, land, list);
}
