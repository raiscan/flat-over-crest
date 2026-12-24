import type { RoadData, StageSpec } from '../contracts.ts';
import { clamp, saturate, smoothstep } from '../shared/mathx.ts';
import { Rng } from '../shared/rng.ts';
import type { Coast, Turn } from './coast.ts';
import { dcos, dsin, datan2 } from './dmath.ts';
import { hillHeight, type Land } from './land.ts';

/** how much of its length a road may at most be as the gull flies */
const ROOM = 0.76;

/**
 * What a road along the sea wants, for `searchRoute`. It sets out on top of a cape with the whole coast before it, keeps close to the edge,
 * goes away behind a hill now and then so that the sea can come back as a surprise, comes down to every beach, and ends before the lighthouse.
 */
export class CoastRoad {
  /** the cape on which it begins */ readonly first: Turn;
  private legs: { until: number; want: number }[] = []; private u0: number; private u1: number; private s = [0, 0, 0];

  constructor(private spec: StageSpec, private coast: Coast) {
    const L = spec.length, rng = new Rng(spec.seed, 4409), capes = coast.turns.filter(t => t.w < -200 && t.high > 0.5 && t.u < 0); this.u1 = coast.along(coast.light.x, coast.light.z);
    this.first = capes.reduce((a, b) => Math.abs(b.u + 0.3 * L) < Math.abs(a.u + 0.3 * L) ? b : a); this.u0 = Math.max(this.first.u - 60, this.u1 - 70 - ROOM * L); // a short road begins further along on the cape, or it would have no metre left for a bend
    // near the edge at the start and for the last stretch; between them away from it for a while, two or three times
    let at = rng.range(300, 430); this.legs.push({ until: at, want: 24 });
    while (at < L - 520) { at += rng.range(150, 270); this.legs.push({ until: at, want: rng.range(85, 180) }); at += rng.range(420, 720); this.legs.push({ until: at, want: rng.range(17, 30) }); }
    this.legs.push({ until: 1e9, want: 26 });
  }

  /** a place to begin: a little before the end of the cape, looking along the coast */
  begin(rng: Rng): { x: number; z: number; psi: number } {
    const u = this.u0 + rng.range(-150, 30), w = this.coast.shore(u, this.s)[0] + rng.range(35, 120), p = this.coast.place(u, w);
    return { ...p, psi: datan2(-this.coast.dirX, -this.coast.dirZ) + rng.range(-0.55, 0.55) };
  }

  /** cost per metre of being here: psi = where the road heads, s = how far it has come */
  cost(x: number, z: number, psi: number, s: number): number {
    const c = this.coast, e = c.rough(x, z), L = this.spec.length; let i = 0; while (this.legs[i].until < s) i++; const want = this.legs[i].want; let cost = 0;
    if (e < 26) cost += (26 - e) * (26 - e) * 0.05 + 0.3; if (e < 8) cost += 12; // never over the edge
    cost += 1.5 * Math.min(1.6, Math.abs(e - want) / (30 + want * 0.5)); if (e > 420) cost += (e - 420) * 0.004; if (want < 60) cost -= 1.3 * smoothstep(75, 35, e); // the edge itself is worth something
    const fx = -dsin(psi), fz = -dcos(psi); if (e > 22 && c.rough(x + fx * 150, z + fz * 150) < -10) cost -= 0.7; // …and so is driving straight at the open sea before the road turns away
    // it gets on at an even pace, or it would arrive at the lighthouse half way or never
    const u = c.along(x, z), due = this.u0 + (this.u1 - 70 - this.u0) * clamp(s / L, 0, 1); cost += 0.9 * saturate((Math.abs(u - due) - 90) / 260); return cost + 0.35 * Math.max(0, -(fx * c.dirX + fz * c.dirZ));
  }

  /** what is wrong with this place for the finishing line: the lighthouse should stand before the driver, not beside or behind */
  finish(x: number, z: number, psi: number): number {
    const dx = this.coast.light.x - x, dz = this.coast.light.z - z, d = Math.sqrt(dx * dx + dz * dz) || 1, ahead = (dx * -dsin(psi) + dz * -dcos(psi)) / d;
    return 45 * smoothstep(30, 330, Math.abs(d - 215)) + 14 * saturate((0.9 - ahead) / 0.9);
  }
}

/** the lamp of the lighthouse above the ground it stands on, for what one can see of it */
const LAMP = 21;
/**
 * What a road shows of the sea, as points for `judge`: how much of the way one sees it, how often one drives straight at it, how often it comes
 * back as a surprise after a hill has hidden it, whether it lies there at the start, and whether the lighthouse stands over the finish.
 * The finish is tied to the lighthouse, so a road can become too long or too short for that; this costs points as well.
 */
export function panorama(land: Land, road: RoadData, wanted: number): number {
  const c = land.coast!, first = Math.round(-road.s0), last = Math.min(road.count - 1, Math.round(road.length - road.s0)), lx = c.light.x, lz = c.light.z, ly = hillHeight(land, lx, lz) + LAMP;
  const open = (i: number, x: number, y: number, z: number, far: number) => { const ex = road.x[i], ey = road.y[i] + 1.4, ez = road.z[i]; for (let d = 12; d < far - 6; d += Math.max(7, d * 0.14)) { const u = d / far; if (hillHeight(land, ex + (x - ex) * u, ez + (z - ez) * u) > ey + (y - ey) * u) return false; } return true; };
  let n = 0, sea = 0, ahead = 0, lamp = 0, hidden = 0, back = 0, start = 0, end = 0;
  for (let i = first; i <= last; i += 20) {
    n++; let some = 0, mid = false; for (const a of [-0.55, -0.3, -0.08, 0.08, 0.3, 0.55]) { const sx = dsin(road.psi[i] + a), sz = dcos(road.psi[i] + a); for (const d of [70, 130, 220, 380, 700, 1400]) { const x = road.x[i] - sx * d, z = road.z[i] - sz * d; if (c.rough(x, z) > -15 || !open(i, x, c.level, z, d)) continue; some++; if (Math.abs(a) < 0.35) mid = true; break; } }
    if (some >= 2) { sea++; if (hidden >= 5) back++; hidden = 0; } else hidden++; if (mid) ahead++;
    const dx = lx - road.x[i], dz = lz - road.z[i], far = Math.sqrt(dx * dx + dz * dz), seen = -dx * dsin(road.psi[i]) - dz * dcos(road.psi[i]) > 0.85 * far && open(i, lx, ly, lz, far); if (seen) lamp++;
    if (i < first + 40 && some >= 2) start += 0.5; if (i > last - 80 && seen) end += 0.25 * (0.35 + 0.65 * smoothstep(480, 270, far));
  }
  return 60 * Math.min(0.7, sea / n) + 30 * Math.min(0.5, ahead / n) + 4 * Math.min(3, back) + 26 * Math.min(0.5, lamp / n) + 16 * start + 26 * Math.min(1, end) - Math.max(0, Math.abs(road.length - wanted) - 90);
}
