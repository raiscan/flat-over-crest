import type { Ground, StageData, VehicleState } from '../../contracts.ts';
import type { Animal } from './mind.ts';
import { bone, heightOf, type Rig } from './pose.ts';
import type { Species } from './species.ts';

/**
 * Kangaroos. They have two ways of getting about: small hops from tuft to tuft, and bounds eight metres long, both feet together, the tail beating against them.
 * When a car comes the mob bounds along beside the road for a while, one after the other; some mobs cross it far ahead of the car. Nobody can hit one: whoever has
 * not time enough to be across twice over waits until the car is gone, and `live` in mind.ts keeps them out of its way like all the others.
 */
export const hops = (k: Species) => k.hurry === 'hop';

// ------------------------------------------------------------------------------------------------ how it moves
/** the share of a hop in which the feet are on the ground; hops a second when it is in a hurry; metres of the smallest hop */
const DOWN = 0.3, BEAT = 1.5, SHORT = 0.75;
/** strides per metre: the faster, the longer they get, always to the same beat */
export const hopRate = (speed: number) => 1 / Math.max(SHORT, speed / BEAT);

/** the hind leg through one hop, against the way it stands: moment, thigh, shank and foot, each turned in the world and not against the bone above it. Feet touch down in front, push, trail behind, swing forward again */
const LEG = [[0, 0.30, 0.35, 0], [DOWN / 2, 0.42, -0.02, 0], [DOWN, -0.90, -0.02, -0.95], [0.55, -0.55, -1.0, -1.7], [0.80, 0.55, -0.35, -0.45], [1, 0.30, 0.35, 0]];
const angle = [0, 0, 0];
function leg(u: number) { let i = 1; while (LEG[i]![0]! < u) i++; const a = LEG[i - 1]!, b = LEG[i]!, t = (u - a[0]!) / (b[0]! - a[0]!), s = t * t * (3 - 2 * t); for (let k = 0; k < 3; k++) angle[k] = a[k + 1]! + (b[k + 1]! - a[k + 1]!) * s; }

/** sets both hind legs for a moment of the hop; how high the body has to be for its feet to stand on the ground */
function feet(d: Float32Array, base: number, rig: Rig, u: number, much: number, lean: number): number {
  const j = rig.joint, f = rig.file.base; leg(u); const A = angle[0]! * much, W = angle[1]! * much, F = angle[2]! * much; let low = 1e9;
  for (let n = 15; n <= 18; n += 3) {
    bone(d, base, j, n, A + lean, 0, 0); bone(d, base, j, n + 1, W - A, 0, 0); bone(d, base, j, n + 2, F - W, 0, 0);
    const side = n === 15 ? -f[2] : f[2]; low = Math.min(low, heightOf(d, base, n + 2, side, 0, -f[1]), heightOf(d, base, n + 2, side, 0, j[(n + 2) * 3 + 2]!));
  }
  return -low;
}

const sin = Math.sin;
/** in place of the legs, neck and tail of all the others; t = its own time. Bones as in pose.ts */
export function hopPose(d: Float32Array, base: number, a: Animal, rig: Rig, t: number, own: number) {
  const k = a.kind, j = rig.joint, move = Math.min(1, a.speed / (k.walk * 0.6)), fast = Math.min(1, Math.max(0, (a.speed / k.walk - 1.3) / 1.6)), much = move * (0.38 + 0.62 * fast), still = 1 - move, look = a.look * (1 - 0.5 * fast), u = a.stride - Math.floor(a.stride), beat = u * 6.2832;
  const feed = a.feed * (1 - look) * still, idle = (1 - look) * (1 - feed) * still, about = sin(t * 0.23 + own * 7) * 0.8 + sin(t * 0.61) * 0.2, aim = a.aim * look, breath = 0.012 * sin(t * 1.4) * still, chew = sin(t * 5.6 + own * 5) * feed;
  const lean = 0.62 * much + 0.80 * feed + 0.10 * much * sin(beat + 0.7) - 0.10 * look * still; // a car is worth standing up for
  bone(d, base, j, 0, breath - lean, 0, 0.02 * sin(t * 0.31 + own * 9) * still);
  // the head stays level whatever the body does, and goes down to the grass in the end
  bone(d, base, j, 1, 0.34 * lean - 0.75 * feed + 0.06 * look, aim * 0.34 + about * 0.2 * idle, 0); bone(d, base, j, 2, 0.28 * lean - 0.50 * feed + 0.05 * look, aim * 0.30 + about * 0.15 * idle, 0);
  bone(d, base, j, 3, 0.34 * lean - 0.62 * feed + 0.05 * chew + a.lift * look * 0.5 - 0.05 * much * sin(beat + 0.4), aim * 0.36 + about * 0.35 * idle, 0.05 * about * idle); bone(d, base, j, 4, -0.10 * Math.max(0, chew), 0, 0);
  const flick = (q: number) => { q = (t * 0.45 + q) % 3; return q < 0.35 ? sin(q / 0.35 * 9.42) * 0.5 : 0; }; bone(d, base, j, 5, 0.10 * look - 0.5 * fast, flick(own * 3) + 0.3 * aim, 0); bone(d, base, j, 6, 0.10 * look - 0.5 * fast, 0.3 * aim - flick(own * 7 + 1.3), 0);
  // the tail lies on the ground like a third leg; in the air it goes down when the legs come forward and up when they push
  bone(d, base, j, 7, 0.72 * feed + much * (0.14 + 0.36 * sin(beat + 0.6)), 0.05 * sin(t * 0.7 + own * 4) * still, 0); bone(d, base, j, 8, 0.06 * feed + much * (-0.10 + 0.30 * sin(beat - 0.5)), 0.12 * sin(t * 0.9 + own * 6) * still, 0);
  // little arms: they hang, are tucked up on the run, reach for the ground while it eats; and now and then it scratches its belly
  const itch = Math.max(0, sin(t * 0.21 + own * 23) - 0.8) * 5 * idle, scratch = sin(t * 17) * 0.24 * itch;
  for (let n = 9; n <= 12; n += 3) { const one = n === (own > 0.5 ? 9 : 12) ? 1 : 0; bone(d, base, j, n, 0.55 * feed + 0.20 * much + 0.16 * much * sin(beat + 2) + 0.25 * itch * one, 0, 0); bone(d, base, j, n + 1, -0.2 * feed + 0.55 * much + (0.75 * itch + scratch) * one, 0, 0); bone(d, base, j, n + 2, 0.35 * feed - 0.35 * much, 0, 0); }
  for (let n = 21; n < 24; n++) bone(d, base, j, n, 0, 0, 0);
  // in the air its middle flies as anything flies: from where the feet have left the ground to where they come down
  let up: number; if (much < 0.01) up = feet(d, base, rig, 0, 0, lean);
  else { const y0 = feet(d, base, rig, 0, much, lean), y1 = feet(d, base, rig, DOWN, much, lean); up = feet(d, base, rig, u, much, lean); if (u > DOWN) { const q = (u - DOWN) / (1 - DOWN), T = (1 - DOWN) / Math.max(0.8, a.speed * hopRate(a.speed)); up = y1 + (y0 - y1) * q + 9.81 * T * T / 2 * q * (1 - q) * much * much; } }
  d[base + 1] += up * a.scale;
}

// ------------------------------------------------------------------------------------------------ where it goes
/** Which way a mob goes when a car comes: points beside the road from where it stands, ten metres apart, and across it when `over`. x z pairs; null when there is no room */
export function trailOf(stage: StageData, ground: Ground, x: number, z: number, s: number, over: boolean, good: (x: number, z: number) => boolean, free: (x: number, z: number) => boolean): { points: number[]; cross: number } | null {
  const r = stage.road, n = r.count; let i = Math.max(0, Math.min(n - 1, Math.round(s - r.s0))), best = 1e9; for (let q = Math.max(0, i - 90); q < Math.min(n, i + 90); q++) { const d = (r.x[q]! - x) ** 2 + (r.z[q]! - z) ** 2; if (d < best) { best = d; i = q; } }
  const at = (q: number, d: number): [number, number] => [r.x[q]! + Math.cos(r.psi[q]!) * d, r.z[q]! - Math.sin(r.psi[q]!) * d]; let d = (x - r.x[i]!) * Math.cos(r.psi[i]!) - (z - r.z[i]!) * Math.sin(r.psi[i]!); const points = [x, z]; let cross = -1, last = ground.height(x, z);
  for (let step = 1; step <= 10; step++) {
    const q = i + step * 10; if (q > n - 30) break; let found = false;
    if (over && step === 4) { // straight over to the other side: nothing in the way, no bank to climb
      let ok = true; const to = -d; for (let t = 1; t <= 12 && ok; t++) { const [px, pz] = at(q - 10 + Math.round(t / 12 * 14), d + (to - d) * t / 12); if (!free(px, pz) || Math.abs(ground.height(px, pz) - last) > 2.2) ok = false; } if (!ok) return null;
      const p = at(Math.min(n - 1, q + 4), to); if (!good(...p)) return null; cross = points.length / 2; d = to; points.push(...p); last = ground.height(...p); continue;
    }
    for (const more of [0, 2.5, -2, 5, 8, 12]) { const e = d + Math.sign(d) * more, p = at(q, e), h = ground.height(...p); if (Math.abs(h - last) > 3 || !good(...p)) continue; d = e; last = h; points.push(...p); found = true; break; }
    if (!found) break;
  }
  return points.length < 8 || over && cross < 0 ? null : { points, cross };
}

/** Where a kangaroo with a trail wants to go now: the speed is the answer, the direction goes into `way`; 0 = it stays. `far` = metres to the car */
export function bound(a: Animal, way: number[], dt: number, car: VehicleState | null, far: number): number {
  const p = a.trail!, n = p.length / 2, k = a.kind;
  if (!a.leg) {
    a.calm = Math.max(0, a.calm - dt); if (!car || far > 330 || a.calm > 0) return 0; // it has just come: the same car does not send it back
    const v = Math.hypot(car.vel[0], car.vel[2]), coming = (a.x - car.pos[0]) * car.vel[0] + (a.z - car.pos[2]) * car.vel[2] > 0.5 * far * v; if (v < 5 || !coming || far > (a.cross >= 0 ? Math.max(60, 4.8 * v) : 38 + 1.7 * v)) return 0;
    a.leg = 1; a.wait = 0.06 + (a.seed % 11) * 0.10; // the first one goes, and then all of them
  }
  if (a.wait > 0) { a.wait -= dt; return 0; }
  const i = a.back ? n - 1 - a.leg : a.leg, over = a.cross >= 0 && a.leg === (a.back ? n - a.cross : a.cross), dx = p[i * 2]! - a.x, dz = p[i * 2 + 1]! - a.z, l = Math.hypot(dx, dz);
  if (over && !a.crossing) { // at the edge of the road: is there time, and as much again?
    const v = car ? Math.hypot(car.vel[0], car.vel[2]) : 0, coming = car && (a.x - car.pos[0]) * car.vel[0] + (a.z - car.pos[2]) * car.vel[2] > 0; if (car && far < 330 && (coming ? far < Math.max(30, v * (2 * l / k.run + 0.6)) : far < 22)) return 0; a.crossing = true;
  }
  if (l < 1.1 + a.speed * 0.07) { a.crossing = false; if (++a.leg >= n) { a.leg = 0; a.back = !a.back; a.calm = 14; a.act = 0; a.wait = 3 + a.seed % 5; a.spots.length = 2; a.spots[0] = a.x; a.spots[1] = a.z; a.spot = 0; } return a.speed > 1 ? a.speed : 0; }
  way[0] = dx / l; way[1] = dz / l; return k.run * (0.9 + (a.seed & 7) * 0.02) * Math.min(1, 0.35 + l / 6 + (a.leg < n - 1 ? 1 : 0));
}
