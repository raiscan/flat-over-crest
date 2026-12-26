import { Hit, type PropPlacement } from '../../contracts.ts';
import { datan2, dcos, dsin } from '../dmath.ts';
import { BLOCKS, STEPS, WALLS } from '../eldvik-kinds.ts';
import type { Species } from '../kinds.ts';
import type { Kit } from '../props.ts';
import { CRATER, PEAK } from './kettle.ts';

/** The Kettle: lava going round and round in the crater, a geyser that the longer way goes round, steam, posts with a yellow band outside the bends, black columns in the bank, and the mountain far off */
export function dressKettle(k: Kit, when: 'first' | 'last'): void {
  if (when === 'last') return;
  const { props, out, zones, rng, ground, at, half } = k, lane = k.carver.plan.branches.find(b => b.to !== undefined)!, cross = lane.cross!;
  const put = (type: string, x: number, z: number, more: Partial<PropPlacement> = {}, clear = 1) => { const p: PropPlacement = { type, x, y: ground.height(x, z), z, yaw: 0, s: 0, d: 0, seed: rng.int(0, 65535), ...more }; props.push(p); if (clear) zones.push({ x, z, r: clear }); return p; };
  const stone = (q: Species, x: number, z: number, big: number, sunk = 0.18) => { const y = ground.height(x, z); out.add(q, x, y - sunk * big, z, rng.next() * 6.2832, big, 0, 0, rng.next()); if (k.clearOf(x, z) < 26 && q.radius) out.circle(x, z, q.radius * big, y + q.height * big, Hit.Rock); zones.push({ x, z, r: Math.max(0.6, q.radius * big) }); };

  // ---- the lava: a ring round the cone it has built, brighter where it comes up
  const path: number[] = [], wide: number[] = [], mid = (CRATER.cone + CRATER.melt) / 2, n = Math.round(mid * 6.2832 / 2); for (let i = 0; i <= n; i++) { const a = i / n * 6.2832; path.push(CRATER.x + dcos(a) * mid, CRATER.y, CRATER.z + dsin(a) * mid); wide.push((CRATER.melt - CRATER.cone) / 2 + 0.6 * dsin(a * 5) + 0.4 * dsin(a * 9 + 1), 0.82 + 0.14 * dsin(a * 3 + 0.5)); }
  props.push({ type: 'lava', x: CRATER.x, y: CRATER.y, z: CRATER.z, yaw: 0, s: 0, d: 0, path, wide }); zones.push({ x: CRATER.x, z: CRATER.z, r: CRATER.foot });
  for (const [a, r, much] of [[0.4, 3, 1.6], [2.4, 6, 1.2], [4.4, 5, 1.3], [1.1, 60, 1], [3.5, 61, 1], [5.3, 60, 0.9]] as const) put('vent', CRATER.x + dcos(a) * r, CRATER.z + dsin(a) * r, { n: much }, 1.4);
  for (let i = 0; i < 26; i++) { const a = i * 2.39996, r = CRATER.foot + rng.range(-2, 24); stone(rng.chance(0.3) ? STEPS[i & 1]! : BLOCKS[i & 1]!, CRATER.x + dcos(a) * r, CRATER.z + dsin(a) * r, rng.range(0.7, 1.7)); }
  { const x = PEAK.x, z = PEAK.z; props.push({ type: 'volcano', x, y: k.land.far.bilinear(x, z), z, yaw: 0, s: 0, d: 0, n: 620 }); }

  // ---- the geyser, inside the bend of the longer way after the crossing, and stones round its pool
  const q = cross.q + Math.round((lane.count - cross.q) * 0.34), by = (i: number, d: number): [number, number] => [lane.x[i]! + dcos(lane.psi[i]!) * d, lane.z[i]! - dsin(lane.psi[i]!) * d], [gx, gz] = by(q, 13);
  put('geyser', gx, gz, { n: 1 }, 6); for (let i = 0; i < 9; i++) { const a = i * 0.7 + rng.range(-0.2, 0.2), r = rng.range(3.2, 4.6), x = gx + dcos(a) * r, z = gz + dsin(a) * r; if (!k.onBranch(x, z, 2)) stone(BLOCKS[i & 1]!, x, z, rng.range(0.4, 0.8)); }

  // ---- posts outside the bends, steam beside the road, black columns in the bank all round
  for (const b of k.bends) for (let s = b.s0 - 6; s <= b.s1 + 6; s += 7) { const o = b.dir, d = o * (half(s, o) + 1.7), p = at(s, d); if (s < 6 || Math.abs(s - cross.s) < 42 || k.clearOf(p.x, p.z) < 1.4 || k.onBranch(p.x, p.z, 1.4) || k.props.some(o => o.type === 'crossing' && (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < 16)) continue; put('stika', p.x, p.z, { yaw: p.psi, s, d }, 0.5); out.circle(p.x, p.z, 0.05, p.y + 1, Hit.Pole); }
  for (const [s, d] of [[128, 15], [300, 17], [596, 16], [708, -14], [806, 15], [660, 18]] as const) { const p = at(s, d); if (k.clearOf(p.x, p.z) > 4 && !k.onBranch(p.x, p.z, 5)) { put('vent', p.x, p.z, { n: 0.8 }, 1.4); for (let i = 0; i < 4; i++) stone(BLOCKS[i & 1]!, p.x + dcos(i * 1.6) * 0.7, p.z + dsin(i * 1.6) * 0.7, rng.range(0.3, 0.6)); } }
  for (let s = 0, last = -99; s < k.L; s += 2) { if (s < last || k.carver.n2.at(s / 52, 7.7) < 0.16) continue; const w = WALLS[rng.int(0, 2)]!, psi = at(s, 0).psi, e = 47 + rng.range(-0.8, 0.8), p = at(s, e), scale = rng.range(0.7, 0.95); if (k.clearOf(p.x, p.z) < 34 || k.onBranch(p.x, p.z, 14)) continue; const base = ground.height(at(s, e - 5).x, at(s, e - 5).z); out.add(w, p.x, base - 1.4, p.z, datan2(-dcos(psi), dsin(psi)) + rng.range(-0.08, 0.08), scale, 0.06 * dsin(psi), 0.06 * dcos(psi), rng.next()); zones.push({ x: p.x, z: p.z, r: 5 }); last = s + w.wide * scale * 0.62; }
  for (let i = 0; i < 70; i++) { const s = rng.range(0, k.L), d = rng.chance(0.6) ? rng.range(14, 40) : -rng.range(13, 26), p = at(s, d); if (k.clearOf(p.x, p.z) < 7 || k.onBranch(p.x, p.z, 6) || (p.x - at(cross.s, 0).x) ** 2 + (p.z - at(cross.s, 0).z) ** 2 < 2200 || zones.some(o => o.r > 1.2 && (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < (o.r + 1.5) ** 2)) continue; stone(BLOCKS[i & 1]!, p.x, p.z, rng.range(0.4, 1.3)); }
}
