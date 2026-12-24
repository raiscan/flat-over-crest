import type { Ground, StageData } from '../../contracts.ts';
import { Rng } from '../../shared/rng.ts';
import { smoothstep } from '../../shared/mathx.ts';
import { coastOf } from '../../stage/coast.ts';
import type { Bird, Flock } from '../animals/birds.ts';
import { boatAt } from './show.ts';

/** Birds that live from the wind and the water: gulls that hang in the air where it streams up over the edge, gannets that circle a rock and drop into the sea. */
export type SeaWay = 'hang' | 'dive' | 'follow';
/** kind, flocks on 3.5 km, birds in each */
export interface SeaLife { hang: [string, number, number]; dive: [string, number, number] }

/** Puts the flocks where a driver has them before him for a while. A die of its own, so nothing else changes. */
export function seaFlocks(stage: StageData, ground: Ground, life: SeaLife, put: (kind: string, way: SeaWay, x: number, y: number, z: number, s: number, count: number) => Flock): void {
  const R = stage.road, coast = coastOf(stage.spec), rng = new Rng(stage.spec.seed, 8233), share = Math.max(0.7, R.length / 3500), at = (s: number) => Math.max(0, Math.min(R.count - 1, Math.round(s - R.s0)));
  /** 0..1: how far in the middle of the driver's picture it is, 0 when a hill stands before it */
  const seen = (s: number, x: number, y: number, z: number, far: number) => {
    const i = at(s), ex = R.x[i], ey = R.y[i] + 1.3, ez = R.z[i], dx = x - ex, dz = z - ez, d = Math.hypot(dx, dz), ahead = (dx * -Math.sin(R.psi[i]) + dz * -Math.cos(R.psi[i])) / d; if (d < 14 || d > far || ahead < 0.8 || (y - ey) / d > 0.2) return 0;
    for (let t = 0.12; t < 1; t += 0.1) if (ground.height(ex + dx * t, ez + dz * t) > ey + (y - ey) * t) return 0; return (ahead - 0.8) * 5;
  };
  { const [kind, many, count] = life.hang, list: { x: number; y: number; z: number; s: number; v: number }[] = [];
    for (let t = 0; t < 500; t++) { const s = rng.range(10, R.length - 20), i = at(s), a = rng.range(0, 6.283), d = rng.range(12, 60), x = R.x[i] + Math.cos(a) * d, z = R.z[i] + Math.sin(a) * d, e = coast.edge(x, z); if (e > 5 || e < -14) continue; const y = Math.max(R.y[i], ground.height(x, z)) + rng.range(2.6, 8); if (R.y[i] < coast.level + 11) continue;
      let v = 0; for (const back of [25, 55, 85, 120, 160]) v += seen(s - back, x, y, z, 260); if (v > 0.8) list.push({ x, y, z, s, v }); }
    list.sort((p, q) => q.v - p.v); const kept: typeof list = []; for (const q of list) { if (kept.length >= Math.round(many * share)) break; if (kept.some(o => Math.hypot(o.x - q.x, o.z - q.z) < 210)) continue; kept.push(q); put(kind, 'hang', q.x, q.y, q.z, q.s, count); } }
  { const [kind, many, count] = life.dive, list = coast.isles.filter(q => !q.far).map(q => { let v = 0; for (let s = 0; s < R.length; s += 40) v += seen(s, q.x, coast.level + q.high + 9, q.z, 340); return { q, v }; }).filter(o => o.v > 0.5).sort((a, b) => b.v - a.v); let made = 0;
    for (const { q } of list) { if (made >= Math.max(1, Math.round(many * share))) break; let s = 0, best = 1e18; for (let i = 0; i < R.count; i += 8) { const d = (R.x[i] - q.x) ** 2 + (R.z[i] - q.z) ** 2; if (d < best) { best = d; s = i + R.s0; } } const f = put(kind, 'dive', q.x, coast.level + q.high + 12, q.z, s, count); f.dx = q.r; f.dz = coast.level; made++; } }
  for (const p of stage.props) if (p.type === 'trawler') { const f = put(life.hang[0], 'follow', p.x, coast.level, p.z, p.s, 11); f.dx = p.yaw; } // where fish is gutted
}

const BOAT = { x: 0, z: 0, yaw: 0, type: 'trawler' }, SPOT = [0, 0];
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Moves one of them; its place follows from the clock alone. `wind` = which way it blows. Fills in the heading as well: a gull that hangs in the wind looks into it, whichever way it drifts. */
export function flySea(f: Flock, b: Bird, n: number, time: number, dt: number, beat: number, wind: readonly [number, number]): void {
  const late = b.late * 6.283, e = dt > 0 ? Math.min(1, dt * 6) : 1; let x: number, y: number, z: number, yaw: number, bank: number, pitch: number, power: number, fold = 0;
  if (f.way === 'hang') { // into the wind, a little to and fro, now and then one lets itself be carried off sideways and works its way back
    const q = time * 0.23 + late, slip = Math.max(0, Math.sin(time * 0.11 + late * 3) - 0.6) * 2.5, side = (n - (f.count - 1) / 2) * 3.1 + Math.sin(q) * 2.4 + slip * 9 * (b.seed % 2 ? 1 : -1), out = Math.sin(q * 0.7 + 1.3) * 2.2 + (b.seed % 7) - 3 + slip * 3;
    x = f.x - wind[1] * side - wind[0] * out; z = f.z + wind[0] * side - wind[1] * out; y = f.y + (n % 3) * 1.5 + Math.sin(q * 1.9) * 0.8 + Math.sin(time * 1.3 + late) * 0.22 - slip * 1.2;
    yaw = Math.atan2(wind[0], wind[1]) + 0.22 * Math.sin(q * 1.4); bank = 0.16 * Math.sin(time * 0.9 + late) + slip * 0.4 * (b.seed % 2 ? 1 : -1); pitch = 0.05 + 0.07 * Math.sin(time * 1.1 + late * 2); power = Math.sin(time * 0.5 + late * 5) > 0.82 ? 0.5 : 0.03;
  } else if (f.way === 'follow') { // round and round over the wake, and now and then one drops to the water for what is thrown over
    BOAT.x = f.x; BOAT.z = f.z; BOAT.yaw = f.dx; const h = boatAt(BOAT, time, SPOT), bx = Math.sin(h), bz = Math.cos(h), w = 0.55 + 0.35 * b.late, a = late + time * w * (b.seed % 2 ? 1 : -1), long = 7 + (n % 4) * 2.4, wide = 3.6 + (n % 3) * 2.1, back = 6 + (n % 5) * 3.2, u = back + Math.cos(a) * long, v = Math.sin(a) * wide, dip = Math.max(0, Math.sin(time * 0.37 + late * 5) - 0.72) / 0.28;
    x = SPOT[0] + bx * u + bz * v; z = SPOT[1] + bz * u - bx * v; y = f.y + 3.2 + (n % 4) * 1.5 + Math.sin(time * 0.7 + late * 2) * 1.1; y += (f.y + 0.9 - y) * dip * dip;
    const turn = b.seed % 2 ? w : -w, du = -Math.sin(a) * long * turn - 3.1, dv = Math.cos(a) * wide * turn, vx = bx * du + bz * dv, vz = bz * du - bx * dv; yaw = Math.atan2(-vx, -vz); bank = 0.3 * Math.sin(a) * (b.seed % 2 ? 1 : -1); pitch = -0.35 * dip; power = dip > 0.02 ? 0.9 : Math.sin(time * 0.9 + late * 4) > -0.1 ? 0.7 : 0.05;
  } else {
    const round = 19 + 11 * b.late, turn = time / round + b.late, k = turn - Math.floor(turn), r = f.dx + 24 + (b.seed % 5) * 7, w = 0.30, a = late + time * w * (12 / r), high = f.y + (n % 4) * 3, sea = f.dz, drop = 0.66, under = 0.735, rise = 0.80; // most of its time it circles; then it closes its wings
    const cx = f.x + Math.cos(a) * r, cz = f.z + Math.sin(a) * r, tx = -Math.sin(a), tz = Math.cos(a); x = cx; z = cz; y = high + Math.sin(time * 0.4 + late) * 1.6; yaw = Math.atan2(-tx, -tz); bank = 0.32; pitch = 0; power = Math.sin(time * 0.55 + late * 3) > 0.25 ? 0.55 : 0.03;
    if (k > drop && k <= under) { const q = (k - drop) / (under - drop); y = high + (sea - 2 - high) * q * q; pitch = -1.35 * smoothstep(0, 0.35, q); fold = smoothstep(0.35, 0.8, q) * 0.85; bank = 0; power = 0; }
    else if (k > under && k <= rise) y = sea - 6;
    else if (k > rise) { const q = (k - rise) / (1 - rise); y = sea + 0.3 + (high - sea) * smoothstep(0, 1, q); pitch = 0.22 * Math.sin(q * 3.14); power = 1; }
  }
  if (b.pitch === 0 && b.bank === 0 && b.power === 0) b.yaw = yaw; b.yaw += wrap(yaw - b.yaw) * e; b.bank += (bank - b.bank) * e; b.pitch += (pitch - b.pitch) * e; b.fold += (fold - b.fold) * e; b.power += (power - b.power) * e; b.beat = (b.beat + dt * 6.2832 * beat * (0.9 + 0.2 * b.late)) % 6.2832; b.x = x; b.y = y; b.z = z;
}
