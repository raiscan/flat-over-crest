/**
 * What bounces along on a rope behind the tractor: a wooden rocking horse. It slides on its rockers, hops over every bump, turns over and picks
 * itself up again. All of it is for the eye only: the tractor does not feel the pull, so nothing in here can change a time.
 *
 * World axes, metres, seconds. The horse is one rigid body that touches the ground with a handful of points; the rope is a chain of short pieces.
 */
import { Surface, type Ground, type GroundHit, type SurfaceId, type Vec3, type VehicleState } from '../contracts.ts';

type Quat = [number, number, number, number];
export interface Pose { q: Quat; at: Vec3 }

/** the model's nodes (docs/CARS.md): the horse's origin lies this high above the lowest point of its rockers, and the ring for the rope here */
const HIGH = 0.40, RING: Vec3 = [0, 0.10, -0.44];
/** where it stands before the start, in the car's frame */
const BEHIND: Vec3 = [0, HIGH, 3.70];
/** and in the garage: on the side one sees, or the big wheel would hide it, looking at whoever comes in */
const GARAGE_AT: Vec3 = [-1.18, HIGH, 2.72], GARAGE_TURN = -0.62;
/** how far it reaches there to the side and to the back, car frame: the camera makes room for it */
export const GARAGE_REACH = [-1.68, 3.31] as const;
export const PIECES = 8, PIECE = 0.22;
const LENGTH = PIECES * PIECE;
/** it is heavy below, so it likes to come back onto its rockers: the middle of its weight is this far under the origin */
const LOW = 0.15, MASS = 24, INERTIA: Vec3 = [3.6, 2.7, 1.5];
/** the points that can touch something, from the origin: both rockers, muzzle, ears, rump, saddle */
const TOUCH: Vec3[] = [...[-0.17, 0.17].flatMap(x => [[x, -0.29, -0.55], [x, -0.375, -0.28], [x, -0.40, 0], [x, -0.375, 0.28], [x, -0.29, 0.55]] as Vec3[]), [0, 0.36, -0.58], [0, 0.61, -0.36], [-0.12, 0.2, 0.42], [0.12, 0.2, 0.42], [0, 0.34, 0.04]];
/** the tractor as a box, car frame: half its width, its back, its front, its height */
const BOX = { half: 1.0, back: 1.74, front: -1.6, top: 2.2 };
const GRAVITY = 9.81, STEP = 1 / 240, BOUNCE = 0.3, RUB = 0.42;

const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mul = (a: Quat, b: Quat): Quat => [a[3] * b[0] + b[3] * a[0] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] + b[3] * a[1] + a[2] * b[0] - a[0] * b[2], a[3] * b[2] + b[3] * a[2] + a[0] * b[1] - a[1] * b[0], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const back = (q: Quat): Quat => [-q[0], -q[1], -q[2], q[3]];
const turn = (q: Quat, v: Vec3): Vec3 => { const t = cross([q[0], q[1], q[2]], v), u: Vec3 = [2 * t[0], 2 * t[1], 2 * t[2]], w = cross([q[0], q[1], q[2]], u); return [v[0] + q[3] * u[0] + w[0], v[1] + q[3] * u[1] + w[1], v[2] + q[3] * u[2] + w[2]]; };
/** the turn that lays +z along a direction */
function along(d: Vec3): Quat {
  const l = Math.hypot(...d) || 1, x = d[0] / l, y = d[1] / l, z = d[2] / l; if (z < -0.9999) return [0, 1, 0, 0]; // straight back: half a turn about y
  const w = 1 + z, n = Math.hypot(-y, x, w); return [-y / n, x / n, 0, w / n];
}

export class Tow {
  /** the middle of its weight, and how it moves */
  private pos: Vec3 = [0, 0, 0]; private vel: Vec3 = [0, 0, 0]; private quat: Quat = [0, 0, 0, 1]; private spin: Vec3 = [0, 0, 0];
  private rope: Vec3[] = Array.from({ length: PIECES + 1 }, () => [0, 0, 0] as Vec3); private ropeWas: Vec3[] = this.rope.map(p => [...p] as Vec3);
  private hookWas: Vec3 | null = null; private carAt: Vec3 = [0, 0, 0]; private carTurn: Quat = [0, 0, 0, 1];
  private hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: Surface.Gravel, wet: 0, s: 0, d: 0 };
  private lying = 0; private hops = 0;
  /** what its rockers stir up, in the words of a car with two wheels (src/gfx/fx) */
  readonly marks = { quat: [0, 0, 0, 1] as Quat, vel: this.vel, way: 0, /** how hard it has just hit the ground, m/s */ knock: 0, wheels: [0, 1].map(() => ({ contact: false, surface: Surface.Gravel as SurfaceId, wet: 0, px: 0, py: 0, pz: 0, slipLong: 0, slipLat: 0, load: 0 })) };
  private readonly parked: Pose[];

  constructor(private readonly hook: Vec3) { this.parked = this.stand(); }

  /** forget everything: it stands behind the car at the next picture */
  reset() { this.hookWas = null; }

  update(car: VehicleState, ground: Ground, dt: number) {
    const q = [...car.quat] as Quat, at = turn(q, this.hook), hook: Vec3 = [car.pos[0] + at[0], car.pos[1] + at[1], car.pos[2] + at[2]], was = this.hookWas; this.carAt = [...car.pos]; this.carTurn = q; this.marks.knock = 0;
    if (!was || Math.hypot(hook[0] - was[0], hook[1] - was[1], hook[2] - was[2]) > 3 + Math.hypot(...car.vel) * dt * 1.4) { this.place(car, hook); return; }
    if (dt <= 0) return; this.hookWas = hook;
    const n = Math.min(24, Math.max(1, Math.round(dt / STEP))), h = Math.min(dt, 0.1) / n, pull: Vec3 = [(hook[0] - was[0]) / dt, (hook[1] - was[1]) / dt, (hook[2] - was[2]) / dt];
    for (let i = 1; i <= n; i++) { const t = i / n; this.step(h, [was[0] + (hook[0] - was[0]) * t, was[1] + (hook[1] - was[1]) * t, was[2] + (hook[2] - was[2]) * t], pull, car, ground); }
    this.marks.vel = this.vel; this.chain(hook, was, dt, ground);
  }

  private place(car: VehicleState, hook: Vec3) {
    const q = this.quat = [...car.quat] as Quat, at = turn(q, [BEHIND[0], BEHIND[1] - LOW, BEHIND[2]]); this.pos = [car.pos[0] + at[0], car.pos[1] + at[1] + 0.03, car.pos[2] + at[2]]; this.vel = [0, 0, 0]; this.spin = [0, 0, 0]; this.lying = 0; this.hookWas = hook;
    const ring = this.point(RING); this.rope.forEach((p, i) => { const t = i / PIECES; for (let k = 0; k < 3; k++) p[k] = hook[k]! + (ring[k]! - hook[k]!) * t; p[1]! -= Math.sin(t * Math.PI) * 0.35; this.ropeWas[i] = [...p]; });
    for (const w of this.marks.wheels) w.contact = false;
  }
  /** a point of the horse in the world */
  private point(p: Vec3): Vec3 { const r = turn(this.quat, [p[0], p[1] + LOW, p[2]]); return [this.pos[0] + r[0], this.pos[1] + r[1], this.pos[2] + r[2]]; }

  /** an impulse at `r` from the middle, along `n`; answers with how much speed one unit of it gives that point */
  private give(r: Vec3, n: Vec3): number { const a = this.easy(cross(r, n)); return 1 / MASS + dot(cross(a, r), n); }
  private easy(t: Vec3): Vec3 { const l = turn(back(this.quat), t); return turn(this.quat, [l[0] / INERTIA[0], l[1] / INERTIA[1], l[2] / INERTIA[2]]); }
  private push(r: Vec3, n: Vec3, j: number) { const a = this.easy(cross(r, n)); for (let k = 0; k < 3; k++) { this.vel[k]! += n[k]! * j / MASS; this.spin[k]! += a[k]! * j; } }
  private speedAt(r: Vec3): Vec3 { const s = cross(this.spin, r); return [this.vel[0] + s[0], this.vel[1] + s[1], this.vel[2] + s[2]]; }

  private step(h: number, hook: Vec3, pull: Vec3, car: VehicleState, ground: Ground) {
    const v = this.vel, s = this.spin, p = this.pos, hit = this.hit; v[1] -= GRAVITY * h; const fast = Math.hypot(...v), air = Math.max(0, 1 - 0.004 * fast * h), still = Math.exp(-0.9 * h); for (let k = 0; k < 3; k++) { v[k]! *= air; s[k]! *= still; }
    ground.sample(p[0], p[2], hit); if (hit.surface === Surface.DeepWater) hit.y -= 0.35; const n: Vec3 = [hit.nx, hit.ny, hit.nz], up = turn(this.quat, [0, 1, 0]), flat = Math.hypot(v[0], v[2]);
    // ---- the ground, one plane under the horse and small bumps in it that the terrain does not know about
    const marks = this.marks.wheels; for (const w of marks) w.contact = false; let touching = 0; const rough = 0.021 * Math.min(1, flat / 6);
    for (const [i, t] of TOUCH.entries()) {
      const r = turn(this.quat, [t[0], t[1] + LOW, t[2]]), x = p[0] + r[0], y = p[1] + r[1], z = p[2] + r[2], low = hit.y - (n[0] * r[0] + n[2] * r[2]) / n[1] + rough * (Math.sin(x * 4.1 + Math.sin(z * 2.3) * 2) * Math.sin(z * 4.7) - 0.6), deep = low - y;
      if (deep <= 0) continue; touching++;
      const w = this.speedAt(r), down = dot(w, n), want = (down < -0.9 ? -BOUNCE * down : 0) + Math.min(1.6, deep * 14); if (-down > this.marks.knock) this.marks.knock = -down;
      const j = Math.max(0, (want - down) / this.give(r, n)); if (j > 0) this.push(r, n, j / 1.6);
      const w2 = this.speedAt(r), dn = dot(w2, n), side: Vec3 = [w2[0] - n[0] * dn, w2[1] - n[1] * dn, w2[2] - n[2] * dn], slide = Math.hypot(...side); if (slide > 1e-3) { const d: Vec3 = [side[0] / slide, side[1] / slide, side[2] / slide]; this.push(r, d, -Math.min(RUB * (j / 1.6 + MASS * GRAVITY * h / 4), slide / this.give(r, d) / 2)); }
      const lift = Math.min(0.03, deep * 0.12); p[0] += n[0] * lift; p[1] += n[1] * lift; p[2] += n[2] * lift;
      const m = marks[x * this.carTurn[3] < p[0] * this.carTurn[3] ? 0 : 1]!; if (i < 10 && !m.contact || i % 5 === 2) { m.contact = true; m.px = x; m.py = low; m.pz = z; m.surface = hit.surface; m.wet = hit.wet; m.slipLong = -flat * 0.35; m.load = 2600; }
    }
    // ---- a horse that lies on its side for long gives itself a kick; and in the air it turns its feet to the ground, like a cat
    const right = cross(up, [0, 1, 0]); if (!touching) for (let k = 0; k < 3; k++) s[k]! += right[k]! * 9 * h; this.lying = up[1] < 0.55 && flat > 3 ? this.lying + h : 0;
    if (this.lying > 1.1 + (this.hops % 3) * 0.35) { this.hops++; this.lying = 0; v[1] += 2.7; const side = up[1] < -0.8 ? turn(this.quat, [0, 0, 5.5]) : [right[0] * 5.5, right[1] * 5.5, right[2] * 5.5]; for (let k = 0; k < 3; k++) s[k]! += side[k]!; }
    // ---- the rope: it only pulls
    const ring = turn(this.quat, [RING[0], RING[1] + LOW, RING[2]]), d: Vec3 = [p[0] + ring[0] - hook[0], p[1] + ring[1] - hook[1], p[2] + ring[2] - hook[2]], far = Math.hypot(...d);
    if (far > LENGTH) {
      const e: Vec3 = [d[0] / far, d[1] / far, d[2] / far], w = this.speedAt(ring), away = dot(w, e) - dot(pull, e), want = -Math.min(5, (far - LENGTH) * 30); if (away > want) this.push(ring, e, (want - away) / this.give(ring, e));
      const much = far - LENGTH * 1.05; if (much > 0) for (let k = 0; k < 3; k++) p[k]! -= e[k]! * much;
    }
    // ---- when the tractor brakes the horse does not: it knocks at the back or slides past, but never through
    const inv = back(this.carTurn); for (const t of TOUCH) {
      const r = turn(this.quat, [t[0], t[1] + LOW, t[2]]), c = turn(inv, [p[0] + r[0] - car.pos[0], p[1] + r[1] - car.pos[1], p[2] + r[2] - car.pos[2]]); if (Math.abs(c[0]) >= BOX.half || c[2] >= BOX.back || c[2] <= BOX.front || c[1] > BOX.top) continue;
      const rear = BOX.back - c[2], side = BOX.half - Math.abs(c[0]), out = turn(this.carTurn, rear < side ? [0, 0, 1] : [Math.sign(c[0]) || 1, 0, 0]), deep = Math.min(rear, side), w = this.speedAt(r), into = (w[0] - car.vel[0]) * out[0] + (w[1] - car.vel[1]) * out[1] + (w[2] - car.vel[2]) * out[2];
      if (into < 0) this.push(r, out, -into * 1.2 / this.give(r, out)); for (let k = 0; k < 3; k++) p[k]! += out[k]! * Math.min(0.05, deep);
    }
    const whirl = Math.hypot(...s); if (whirl > 13) for (let k = 0; k < 3; k++) s[k]! *= 13 / whirl; const speed = Math.hypot(...v); if (speed > 70) for (let k = 0; k < 3; k++) v[k]! *= 70 / speed;
    for (let k = 0; k < 3; k++) p[k]! += v[k]! * h;
    const dq = mul([s[0], s[1], s[2], 0], this.quat), q = this.quat; for (let k = 0; k < 4; k++) q[k]! += dq[k]! * h / 2; const l = Math.hypot(...q); for (let k = 0; k < 4; k++) q[k]! /= l;
    this.marks.way += flat * h;
  }

  /** the rope between hook and ring: it hangs, whips and lies on the road */
  private chain(hook: Vec3, was: Vec3, dt: number, ground: Ground | null) {
    const { rope, ropeWas } = this, ring = this.point(RING), keep = Math.exp(-3 * dt), fall = GRAVITY * dt * dt;
    for (let i = 1; i < PIECES; i++) { const p = rope[i]!, o = ropeWas[i]!, t = i / PIECES; for (let k = 0; k < 3; k++) { const on = hook[k]! - was[k]!, v = p[k]! - o[k]! - on; o[k] = p[k]!; p[k]! += on + v * keep * (1 - 0.2 * t); } p[1]! -= fall; }
    rope[0] = [...hook]; rope[PIECES] = ring; ropeWas[0] = [...hook]; ropeWas[PIECES] = [...ring];
    this.tie(14, ground ? (x, z) => ground.height(x, z) : () => 0);
  }
  private tie(rounds: number, floor: (x: number, z: number) => number) {
    const { rope } = this, lows = rope.map(p => floor(p[0], p[2]) + 0.013);
    for (let n = 0; n < rounds; n++) {
      for (let i = 0; i < PIECES; i++) { const a = rope[i]!, b = rope[i + 1]!, d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1e-6, f = (l - PIECE) / l, ka = i ? i + 1 < PIECES ? 0.5 : 1 : 0, kb = i + 1 < PIECES ? i ? 0.5 : 1 : 0; for (let k = 0; k < 3; k++) { a[k]! += d[k]! * f * ka; b[k]! -= d[k]! * f * kb; } }
      for (let i = 1; i < PIECES; i++) { const p = rope[i]!; if (p[1] < lows[i]!) p[1] = lows[i]!; }
    }
  }

  /** the horse and the rope where they stand in the garage; car frame */
  private stand(): Pose[] {
    const q: Quat = [0, Math.sin(GARAGE_TURN / 2), 0, Math.cos(GARAGE_TURN / 2)]; this.quat = q; this.pos = [GARAGE_AT[0], GARAGE_AT[1] - LOW, GARAGE_AT[2]]; const ring = this.point(RING), { hook, rope } = this;
    rope.forEach((p, i) => { const t = i / PIECES; for (let k = 0; k < 3; k++) p[k] = hook[k]! + (ring[k]! - hook[k]!) * t; p[0] -= Math.sin(t * Math.PI) * 0.5; p[2] += Math.sin(t * Math.PI) * 0.25; });
    for (let n = 0; n < 60; n++) { for (let i = 1; i < PIECES; i++) rope[i]![1] -= 0.02; rope[0] = [...hook]; rope[PIECES] = [...ring]; this.tie(8, () => 0); }
    return [{ q, at: [...GARAGE_AT] }, ...this.links()];
  }
  private links(): Pose[] { return Array.from({ length: PIECES }, (_, i) => { const a = this.rope[i]!, b = this.rope[i + 1]!; return { q: along([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), at: [...a] as Vec3 }; }); }

  /** where everything is, in the frame of the car: the horse first, then the pieces of the rope from the hook on */
  poses(garage: boolean): Pose[] {
    if (garage || !this.hookWas) return this.parked; const inv = back(this.carTurn), o = this.carAt, local = (q: Quat, p: Vec3): Pose => ({ q: mul(inv, q), at: turn(inv, [p[0] - o[0], p[1] - o[1], p[2] - o[2]]) });
    return [local(this.quat, this.point([0, 0, 0])), ...this.links().map(l => local(l.q, l.at))];
  }
}
