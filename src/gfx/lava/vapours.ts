import type { PropPlacement, SceneFrame, VehicleState } from '../../contracts.ts';
import type { OwnAir, Tools } from '../fx/index.ts';
import { SPECK } from '../fx/specks.ts';
import { Where } from './where.ts';

type RGB = [number, number, number];
const STEAM: RGB = [0.80, 0.82, 0.84], WATER: RGB = [0.78, 0.84, 0.90], WHITE: RGB = [1, 1, 1];
/** seconds of a geyser: it swells, it throws, it rests */
const SWELL = 0.8, JET = 3.0, REST = 21;
/** metres from which it is woken up, so that it stands highest when the car is a stone's throw away */
const WAKE = 135;

/** Steam from the ground, a geyser, sparks over the lava, and what happens to a car that drives into it: a hiss, a great deal of steam, no harm. */
export class Vapours implements OwnAir {
  private vents: { x: number; y: number; z: number; much: number }[] = []; private geysers: { x: number; y: number; z: number; much: number; t: number }[] = []; private falls: { x: number; y: number; z: number; ux: number; uz: number; tall: number; half: number }[] = []; private stoves: [x: number, y: number, z: number, size: number][] = []; private where = new Where();
  /** seconds the car goes on steaming after it was in the lava */ private hot = 0;
  /** at the camera, 0..1 */ loud = 0;
  private o!: Tools;
  load(all: readonly PropPlacement[]) {
    this.where = new Where(all); this.hot = this.loud = 0;
    this.stoves = all.filter(p => p.type === 'turf' && p.n! < 1).map(p => { const m = p.n!, c = Math.cos(p.yaw) * m, s = Math.sin(p.yaw) * m; return [p.x + c * 0.6 - s * 5.2, p.y + 4.8 * m, p.z - s * 0.6 - c * 5.2, m]; }); this.falls = all.filter(p => p.type === 'fall').map(p => ({ x: p.x, y: p.y, z: p.z, ux: Math.sin(p.yaw), uz: Math.cos(p.yaw), tall: p.n ?? 9, half: p.wide?.[0] ?? 1.7 })); this.vents = all.filter(p => p.type === 'vent').map(p => ({ x: p.x, y: p.y, z: p.z, much: p.n ?? 1 })); this.geysers = all.filter(p => p.type === 'geyser').map(p => ({ x: p.x, y: p.y, z: p.z, much: p.n ?? 1, t: REST }));
  }
  private sym() { return this.o.rnd() * 2 - 1; }

  /** true when the splash was one into lava and has been dealt with */
  splash(o: Tools, x: number, z: number, vx: number, vz: number, size: number, now: number): boolean {
    this.o = o; const n = this.where.runs.length ? this.where.near(x, z, 14) : null; if (!n || n.e > 0.6) return false;
    const y = n.y, k = Math.max(0.4, Math.min(2, size * 1.6));
    for (let i = 0; i < 22 * k; i++) { const a = o.rnd() * 6.2832, s = 1 + 3.5 * o.rnd(); o.puff(now, x + this.sym(), y + 0.3, z + this.sym(), vx * 0.3 + Math.cos(a) * s, 2 + 4.5 * o.rnd(), vz * 0.3 + Math.sin(a) * s, y, STEAM, 0.5 + 0.3 * o.rnd(), 3.2 + 2 * o.rnd(), 3 + 3 * o.rnd(), 1.8, 0, 1.5, 1.4); }
    this.sparks(now, x, y + 0.1, z, vx * 0.3, vz * 0.3, Math.round(46 * k), 4.5, 6.5, 0.9); this.hot = 5; return true;
  }
  private sparks(now: number, x: number, y: number, z: number, vx: number, vz: number, count: number, spread: number, up: number, weight: number) {
    const o = this.o; for (let i = 0; i < count; i++) { const a = o.rnd() * 6.2832, s = spread * Math.sqrt(o.rnd()); o.specks.add(now, SPECK.Spark, x + this.sym() * 0.4, y, z + this.sym() * 0.4, vx + Math.cos(a) * s, up * (0.25 + 0.75 * o.rnd()), vz + Math.sin(a) * s, y - 1, 0.004 + 0.007 * o.rnd() * o.rnd(), 0.7 + 1.1 * o.rnd(), 0.5, weight, 1, 1, WHITE[0], WHITE[1], WHITE[2], o.rnd()); }
  }

  update(o: Tools, scene: SceneFrame, dt: number, now: number, wind: number) {
    this.o = o; const c = scene.camera.pos, car = scene.car, wx = 0.8 * wind, wz = 0.6 * wind;
    const ear = (x: number, z: number, much: number, far: number) => { this.loud = Math.max(this.loud, much / (1 + ((x - c[0]) ** 2 + (z - c[2]) ** 2) / (far * far))); }; this.loud = 0;
    // ---- steam from cracks in the ground: it leans with the wind and drifts over the road
    this.vents.forEach((v, i) => {
      const d = Math.hypot(v.x - c[0], v.z - c[2]); if (d > 320) return; ear(v.x, v.z, 0.4 * v.much, 7); const gust = 0.7 + 0.45 * Math.sin(now * 0.31 + i * 2.1) + 0.2 * Math.sin(now * 0.83 + i);
      for (let n = o.due(i % 12, (d < 160 ? 5.5 : 3) * v.much * gust, dt, 2); n > 0; n--) o.puff(now - o.rnd() * dt, v.x + this.sym() * 0.35, v.y + 0.1, v.z + this.sym() * 0.35, wx * 0.3 + this.sym() * 0.35, 2.2 + 1.6 * o.rnd() * v.much, wz * 0.3 + this.sym() * 0.35, v.y - 0.3, STEAM, 0.22 + 0.16 * o.rnd(), (2.0 + 2.2 * o.rnd()) * (0.7 + 0.3 * v.much), 5 + 3.5 * o.rnd(), 0.85 * gust, o.rnd() < 0.6 ? 1 : 0, 1.1, 0.85);
    });
    // ---- somebody very small is at home
    this.stoves.forEach(([x, y, z, m], i) => { if (Math.hypot(x - c[0], z - c[2]) < 280 * Math.sqrt(m)) for (let n = o.due(16 + (i & 7), 2.4, dt, 1), k = Math.sqrt(m); n > 0; n--) o.puff(now, x + this.sym() * 0.08 * m, y, z + this.sym() * 0.08 * m, wx * 0.3 * k, (0.8 + 0.4 * o.rnd()) * k, wz * 0.3 * k, y - 6, [0.62, 0.63, 0.66], 0.17 * k, (2.2 + 1.4 * o.rnd()) * k, (9 + 5 * o.rnd()) * k, 0.7, 1, 0.5, 0.5); });
    // ---- white spray where the water comes down, and what of it drifts along the stream
    for (const f of this.falls) { const d = Math.hypot(f.x - c[0], f.z - c[2]); if (d > 260) continue; ear(f.x, f.z, 0.75, 20); const land = 0.25 + 1.5 * Math.sqrt(f.tall * 0.204);
      for (let n = o.due(13, d < 130 ? 13 : 6, dt, 3); n > 0; n--) { const side = this.sym() * f.half, out = land + this.sym() * 0.5; o.puff(now - o.rnd() * dt, f.x + f.ux * out + f.uz * side, f.y + 0.15, f.z + f.uz * out - f.ux * side, f.ux * (0.6 + 1.6 * o.rnd()) + this.sym() * 0.8, 0.8 + 1.7 * o.rnd(), f.uz * (0.6 + 1.6 * o.rnd()) + this.sym() * 0.8, f.y - 0.2, WATER, 0.4 + 0.3 * o.rnd(), 1.8 + 1.6 * o.rnd(), 2.2 + 2.4 * o.rnd(), 0.75, o.rnd() < 0.5 ? 1 : 0, 1, 0.1); }
      if (d < 90) for (let n = o.due(14, 150, dt, 12); n > 0; n--) { const side = this.sym() * f.half, out = land + this.sym() * 0.4, a = o.rnd() * 6.2832, s = 1.6 * o.rnd(); o.specks.add(now, SPECK.Drop, f.x + f.ux * out + f.uz * side, f.y + 0.1, f.z + f.uz * out - f.ux * side, Math.cos(a) * s, 1 + 2.2 * o.rnd(), Math.sin(a) * s, f.y - 0.1, 0.002, 0.8, 0.4, 1, 1, 0.8, WATER[0], WATER[1], WATER[2], o.rnd()); } }
    // ---- the geyser
    for (const q of this.geysers) {
      const near = car ? Math.hypot(q.x - car.pos[0], q.z - car.pos[2]) : Math.hypot(q.x - c[0], q.z - c[2]), before = q.t; q.t += dt; if (q.t >= REST) { if (near > WAKE) { this.simmer(q, now, dt); continue; } q.t = 0; }
      const t = q.t, m = q.much; if (Math.hypot(q.x - c[0], q.z - c[2]) > 700) continue;
      if (t < SWELL) { // a blue bell of water swells and bursts
        const k = t / SWELL; for (let n = o.due(30, 260 * k, dt, 24); n > 0; n--) { const a = o.rnd() * 6.2832; o.specks.add(now, SPECK.Drop, q.x + Math.cos(a) * k, q.y + 0.1 + k * 0.9 * o.rnd(), q.z + Math.sin(a) * k, Math.cos(a) * 1.6 * k, 1.2 + 2.4 * k * o.rnd(), Math.sin(a) * 1.6 * k, q.y - 0.2, 0.004, 0.9, 0.4, 1, 1, 0.9, WATER[0], WATER[1], WATER[2], o.rnd()); }
        for (let n = o.due(31, 9 * k, dt, 2); n > 0; n--) o.puff(now, q.x + this.sym() * 0.6, q.y + 0.3 + 0.5 * k, q.z + this.sym() * 0.6, this.sym(), 1.6 + 2 * k, this.sym(), q.y, WATER, 0.5 + 0.4 * k, 1.8, 1.6, 1.6, 0, 1.4, 0.6);
      } else if (t < SWELL + JET) {
        const u = (t - SWELL) / JET, k = Math.min(1, (t - SWELL) * 5) * (1 - 0.75 * u * u), pulse = 0.82 + 0.18 * Math.sin(t * 9), v0 = 26 * Math.sqrt(m) * k * pulse; ear(q.x, q.z, k, 32);
        for (let n = o.due(30, 1500 * k, dt, 60); n > 0; n--) { const a = o.rnd() * 6.2832, s = 1.9 * o.rnd(), f = 0.35 + 0.65 * Math.sqrt(o.rnd()); o.specks.add(now - o.rnd() * dt, SPECK.Drop, q.x + this.sym() * 0.3, q.y + 0.2, q.z + this.sym() * 0.3, Math.cos(a) * s, v0 * f * 1.05, Math.sin(a) * s, q.y - 0.1, 0.0035 + 0.005 * o.rnd(), 4.6, 0.12, 1, 1, 0.95, WATER[0], WATER[1], WATER[2], o.rnd()); }
        for (let n = o.due(31, 46 * k, dt, 4); n > 0; n--) { const f = 0.35 + 0.65 * o.rnd(); o.puff(now - o.rnd() * dt, q.x + this.sym() * 0.3, q.y + 0.4, q.z + this.sym() * 0.3, this.sym() * 0.9 + wx * 0.1, v0 * f * 1.25, this.sym() * 0.9 + wz * 0.1, q.y - 0.4, STEAM, 0.55 + 0.3 * o.rnd(), 2.6 + 3.2 * f, 4 + 3.5 * o.rnd(), 1.9, o.rnd() < 0.35 ? 1 : 0, 0.85, 0.35); }
        if (before < SWELL + JET && t > SWELL + 0.7) for (let n = o.due(32, 26 * k, dt, 3); n > 0; n--) { const a = o.rnd() * 6.2832, r = 1 + 4 * o.rnd(); o.specks.add(now, SPECK.Ring, q.x + Math.cos(a) * r, q.y, q.z + Math.sin(a) * r, 0, 0, 0, q.y + 0.02, 0.5, 0.5, 1, 0, 0, 0.4, WATER[0], WATER[1], WATER[2], o.rnd()); }
      } else this.simmer(q, now, dt);
    }
    if (car && this.hot > 0) ear(car.pos[0], car.pos[2], 0.9 * Math.min(1, this.hot / 4), 14);
    if (!this.where.runs.length) return;
    // ---- sparks that the hot air carries up from the cracks
    const n = this.where.near(c[0] - scene.camera.back[0] * 16, c[2] - scene.camera.back[2] * 16, 60);
    if (n && n.heat > 0.3) { const x0 = n.x, y0 = n.y, z0 = n.z, half = n.half, dx = n.dx, dz = n.dz; for (let i = o.due(33, 26 * n.heat, dt, 4); i > 0; i--) {
      const along = this.sym() * 26, side = this.sym() * half * 0.85, q = this.where.near(x0 + dx * along - dz * side, z0 + dz * along + dx * side, 30); if (!q || q.e > -0.2) continue;
      o.specks.add(now, SPECK.Spark, x0 + dx * along - dz * side, q.y + 0.1, z0 + dz * along + dx * side, this.sym() * 0.5 + wx * 0.2, 0.8 + 2.4 * o.rnd() * o.rnd(), this.sym() * 0.5 + wz * 0.2, y0 - 6, 0.004 + 0.006 * o.rnd() * o.rnd(), 1.6 + 2.6 * o.rnd(), 0.7, -0.09 - 0.09 * o.rnd(), 1, 0.8, WHITE[0], WHITE[1], WHITE[2], o.rnd());
    } }
    // ---- where the lava has eaten its way into wet ground the bank steams, and the steam takes its colour from below
    const bank = this.where.near(c[0] - scene.camera.back[0] * 16, c[2] - scene.camera.back[2] * 16, 60); if (bank) { const x0 = bank.x, z0 = bank.z, dx = bank.dx, dz = bank.dz, fx = -scene.camera.back[0], fz = -scene.camera.back[2], sense = Math.sign(dx * fx + dz * fz) || 1; for (let i = o.due(36, 15, dt, 3); i > 0; i--) {
      const along = (o.rnd() * 95 - 12) * sense, q = this.where.near(x0 + dx * along, z0 + dz * along, 40); if (!q || q.heat < 0.2) continue; const side = o.rnd() < 0.5 ? -1 : 1, off = q.half * (0.92 + 0.16 * o.rnd());
      o.puff(now, q.x - q.dz * side * off, q.y + 0.1, q.z + q.dx * side * off, wx * 0.35 + this.sym() * 0.3, 0.7 + 0.9 * o.rnd(), wz * 0.35 + this.sym() * 0.3, q.y - 0.5, STEAM, 1.0 + 0.8 * o.rnd(), 5 + 4 * o.rnd(), 5 + 4 * o.rnd(), 0.20, 1, 0.9, 0.5);
    } }
    if (car) this.bath(car, now, dt);
  }
  /** between two throws the pool only steams */
  private simmer(q: { x: number; y: number; z: number }, now: number, dt: number) { const o = this.o; for (let n = o.due(31, 2.2, dt, 1); n > 0; n--) o.puff(now, q.x + this.sym() * 0.9, q.y + 0.15, q.z + this.sym() * 0.9, this.sym() * 0.3, 1.1 + o.rnd(), this.sym() * 0.3, q.y - 0.2, STEAM, 0.4, 2 + 1.5 * o.rnd(), 5 + 2 * o.rnd(), 0.7, 1, 1.1, 0.6); }

  private bath(car: VehicleState, now: number, dt: number) {
    const o = this.o, [x, y, z] = car.pos, n = this.where.near(x, z, 14), sits = !!n && n.e < -0.2 && y < n.y + 0.55, vx = car.vel[0], vz = car.vel[2];
    if (sits) { // it hisses and steams from all four sides, and a few sparks jump
      this.hot = 5; const level = n.y;
      for (let i = o.due(34, 34, dt, 5); i > 0; i--) { const a = o.rnd() * 6.2832; o.puff(now, x + Math.cos(a) * 1.2, level + 0.2, z + Math.sin(a) * 2, vx * 0.4 + Math.cos(a) * 1.4, 1.8 + 3 * o.rnd(), vz * 0.4 + Math.sin(a) * 1.4, level, STEAM, 0.45 + 0.3 * o.rnd(), 2.6 + 2.2 * o.rnd(), 3 + 3 * o.rnd(), 1.6, 0, 1.2, 1.3); }
      for (let i = o.due(35, 30, dt, 4); i > 0; i--) { const a = o.rnd() * 6.2832; this.sparks(now, x + Math.cos(a) * 1.1, level + 0.1, z + Math.sin(a) * 1.9, vx * 0.2, vz * 0.2, 1, 1.6, 3.4, 0.7); }
    } else if (this.hot > 0) { // back on the road it goes on steaming for a while, less and less
      const k = this.hot / 5; this.hot -= dt; for (let i = o.due(34, 24 * k, dt, 3); i > 0; i--) o.puff(now, x + this.sym() * 0.7, y + 0.5 + 0.4 * o.rnd(), z + this.sym() * 1.2, vx * 0.55 + this.sym() * 0.3, 1.1 + o.rnd(), vz * 0.55 + this.sym() * 0.3, y - 0.4, STEAM, 0.35 + 0.15 * o.rnd(), 1.8 + 1.2 * o.rnd(), 2.2 + 1.8 * o.rnd(), 1.7 * k + 0.15, 1, 1.2, 0.9);
    }
  }
}
