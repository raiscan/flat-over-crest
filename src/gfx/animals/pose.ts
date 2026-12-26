import { hopPose, hopRate, hops } from './hop.ts';
import type { Animal } from './mind.ts';
import { resting, restPose } from './rest.ts';
import type { RigFile, Species } from './species.ts';

export const BONES = 24;
/** texels: two for the whole body, two for each bone; then the same for the picture before */
export const POSE_BEFORE = 2 + BONES * 2, POSE_WIDTH = 128, POSE_STRIDE = POSE_WIDTH * 4;
const HALF = POSE_BEFORE * 4;
/** 0 body, 1-3 neck and head, 4 jaw or first part of a trunk, 5 6 ears, 7 8 tail, 9 12 15 18 legs of three bones (front left, front right, hind left, hind right), 21-23 the rest of a trunk */
const PARENT = [-1, 0, 1, 2, 3, 3, 3, 0, 7, 0, 9, 10, 0, 12, 13, 0, 15, 16, 0, 18, 19, 4, 21, 22];

export interface Rig { file: RigFile; joint: Float32Array; /** how far neck and head go down to feed: neck, upper neck, head */ down: [number, number, number]; /** full stride length for each leg radian */ leg: number }

const sin = Math.sin, cos = Math.cos;
/** yaw, then pitch (positive lifts the nose, swings a leg forwards), then roll, about the bone's own joint */
export function bone(d: Float32Array, base: number, j: Float32Array, n: number, pitch: number, yaw: number, roll: number) {
  const cx = cos(pitch / 2), sx = sin(pitch / 2), cy = cos(yaw / 2), sy = sin(yaw / 2), cz = cos(roll / 2), sz = sin(roll / 2);
  const w0 = cy * cx, x0 = cy * sx, y0 = sy * cx, z0 = -sy * sx; let x = x0 * cz + y0 * sz, y = y0 * cz - x0 * sz, z = z0 * cz + w0 * sz, w = w0 * cz - z0 * sz;
  const jx = j[n * 3], jy = j[n * 3 + 1], jz = j[n * 3 + 2], p = PARENT[n]; let wx = jx, wy = jy, wz = jz;
  if (p >= 0) {
    const o = base + 8 + p * 8, ax = d[o], ay = d[o + 1], az = d[o + 2], aw = d[o + 3], ux = 2 * (ay * jz - az * jy), uy = 2 * (az * jx - ax * jz), uz = 2 * (ax * jy - ay * jx);
    wx += d[o + 4] + aw * ux + ay * uz - az * uy; wy += d[o + 5] + aw * uy + az * ux - ax * uz; wz += d[o + 6] + aw * uz + ax * uy - ay * ux;
    const bx = x, by = y, bz = z, bw = w; x = aw * bx + ax * bw + ay * bz - az * by; y = aw * by - ax * bz + ay * bw + az * bx; z = aw * bz + ax * by - ay * bx + az * bw; w = aw * bw - ax * bx - ay * by - az * bz;
  }
  const tx = 2 * (y * jz - z * jy), ty = 2 * (z * jx - x * jz), tz = 2 * (x * jy - y * jx), i = base + 8 + n * 8;
  d[i] = x; d[i + 1] = y; d[i + 2] = z; d[i + 3] = w; d[i + 4] = wx - jx - w * tx - y * tz + z * ty; d[i + 5] = wy - jy - w * ty - z * tx + x * tz; d[i + 6] = wz - jz - w * tz - x * ty + y * tx;
}
/** height of a point of the body at rest after bone n has moved it */
export function heightOf(d: Float32Array, base: number, n: number, px: number, py: number, pz: number) {
  const o = base + 8 + n * 8, x = d[o], y = d[o + 1], z = d[o + 2], w = d[o + 3], ux = 2 * (y * pz - z * py), uy = 2 * (z * px - x * pz), uz = 2 * (x * py - y * px); return py + d[o + 5] + w * uy + z * ux - x * uz;
}

export function makeRig(file: RigFile, k: Species): Rig {
  const joint = Float32Array.from(file.joints), rig: Rig = { file, joint, down: [0, 0, 0], leg: (file.legs[0] + file.legs[1]) / 2 }, d = new Float32Array(POSE_STRIDE);
  if (k.feed === 'browse') rig.down = [-0.16, -0.10, 0.42];
  else if (k.feed === 'graze') {
    // the neck reaches forward and down, both parts of it nearly in line, the face a little steeper, until the mouth is at the grass or the neck is as steep as a neck goes
    const m = file.mouth, P = [joint[4], -joint[5], joint[7], -joint[8], joint[10], -joint[11], m[1], -m[2]], rest = [0, 1, 2].map(i => Math.atan2(P[i * 2 + 2] - P[i * 2], P[i * 2 + 3] - P[i * 2 + 1])); let lo = 0, hi = 1.15;
    for (let i = 0; i < 18; i++) { const f = (lo + hi) / 2, a = -f * 0.88 - rest[0], b = -f - rest[1] - a; rig.down = [a, b, -Math.min(1.42, f + 0.30) - rest[2] - a - b]; bone(d, 0, joint, 0, 0, 0, 0); for (let n = 1; n < 4; n++) bone(d, 0, joint, n, rig.down[n - 1], 0, 0); if (heightOf(d, 0, 3, m[0], m[1], m[2]) > file.height * 0.035) lo = f; else hi = f; }
  }
  return rig;
}

/** share of a stride at which each leg is set down: front left, front right, hind left, hind right */
const ORDER = { walk: [0.25, 0.75, 0, 0.5], pace: [0.14, 0.64, 0, 0.5], trot: [0.5, 0, 0, 0.5], amble: [0.2, 0.7, 0, 0.5], gallop: [0.52, 0.66, 0, 0.13], hop: [0, 0, 0, 0] /* see hop.ts */ } as const;

/** strides per metre at this speed */
export function strideRate(k: Species, rig: Rig, scale: number, speed: number) { if (hops(k)) return hopRate(speed); const fast = Math.min(1, Math.max(0, (speed / k.walk - 1.3) / 1.6)), swing = 0.30 + 0.20 * fast, duty = 0.64 - 0.24 * fast; return duty / (2 * rig.leg * scale * sin(swing)); }

export function writePose(d: Float32Array, id: number, a: Animal, rig: Rig, time: number, fresh: boolean) {
  const base = id * POSE_STRIDE, k = a.kind, j = rig.joint, f = rig.file; if (!fresh) d.copyWithin(base + HALF, base, base + HALF);
  const own = (a.seed % 997) / 997, t = time + own * 60, move = Math.min(1, a.speed / (k.walk * 0.6)), fast = Math.min(1, Math.max(0, (a.speed / k.walk - 1.3) / 1.6)), look = a.look * (1 - 0.3 * fast), still = 1 - move;
  const s2 = a.stride * 6.2832, gallop = k.hurry === 'gallop' ? fast : 0, shift = sin(t * 0.31 + own * 9) * still;
  d[base] = a.x; d[base + 1] = a.y; d[base + 2] = a.z; d[base + 3] = a.yaw; d[base + 4] = a.scale; d[base + 5] = a.sx; d[base + 6] = a.sz; d[base + 7] = own;
  if (resting(k)) { d[base + 1] += restPose((n, pitch, yaw, roll) => bone(d, base, j, n, pitch, yaw, roll), a, t, own); if (fresh) d.copyWithin(base + HALF, base, base + HALF); return; }
  if (hops(k)) { hopPose(d, base, a, rig, t, own); if (fresh) d.copyWithin(base + HALF, base, base + HALF); return; }
  bone(d, base, j, 0, gallop * 0.07 * sin(s2 + 0.6), 0, 0.012 * shift + 0.018 * move * sin(s2));
  // ---- neck and head
  const feed = a.feed * (1 - look), chew = sin(t * 5.2 + own * 5) * feed, breath = sin(t * 1.3), nod = move * (0.045 * sin(s2 * 2 + 1) * (1 - fast) + 0.09 * fast * sin(s2 + 1.6)), aim = a.aim * look, idle = (1 - look) * (1 - feed) * still;
  const about = sin(t * 0.23 + own * 7) * 0.8 + sin(t * 0.61) * 0.2, sweep = sin(t * 0.37 + own * 4) * 0.30 * feed;
  if (k.feed === 'trunk') {
    const alert = look, up = Math.min(1, a.horn) * (own > 0.25 || k.name === 'calf' ? 1 : 0.2), meal = Math.max(0, sin(t * 0.55 + own * 6)) ** 0.7 * feed, curl = Math.max(0, meal * 1.5 - 0.5), sway = sin(t * 0.9 + own * 3);
    bone(d, base, j, 1, 0.05 * alert - 0.10 * feed * (1 - curl) + nod * 0.7, aim * 0.35 + about * 0.10 * idle, 0); bone(d, base, j, 2, 0.05 * alert, aim * 0.30 + about * 0.10 * idle, 0); bone(d, base, j, 3, 0.10 * alert + 0.10 * up - 0.06 * feed + nod * 0.5, aim * 0.35 + about * 0.12 * idle, 0.02 * sway);
    // the trunk: swings, gathers grass and brings it to the mouth, and goes up when somebody honks
    const reach = feed * (1 - curl), calm = 1 - up; bone(d, base, j, 4, calm * (0.05 * sway + 0.10 * reach - 0.10 * curl + 0.06 * alert) + up * 1.05, 0.06 * sway * calm, 0.05 * sway * calm);
    bone(d, base, j, 21, calm * (0.06 * sway + 0.12 * reach - 0.55 * curl) + up * 0.62, 0, 0.10 * sin(t * 0.9 + 1 + own * 3) * calm); bone(d, base, j, 22, calm * (0.07 * sin(t * 1.1) + 0.30 * reach - 1.05 * curl) + up * 0.30, 0, 0.12 * sin(t * 0.9 + 1.8) * calm); bone(d, base, j, 23, calm * (0.25 + 0.55 * reach - 1.1 * curl + 0.2 * sin(t * 1.7)) - up * 0.55, 0, 0);
    // big ears: fans in the heat, spread wide when something is up
    const flap = Math.max(0, sin(t * 1.9 + own * 5)) * 0.34 * (0.4 + 0.6 * Math.max(0, sin(t * 0.21 + own * 8))), spread = 0.62 * alert + 0.25 * up * sin(t * 6) + flap * (1 - 0.6 * alert) + 0.03 * breath;
    bone(d, base, j, 5, 0, -spread, 0); bone(d, base, j, 6, 0, spread, 0);
  } else if (k.feed === 'swim') {
    const dip = Math.max(0, sin(t * 0.33 + own * 6) - 0.55) * 2.2 * feed; bone(d, base, j, 1, -0.9 * dip + 0.10 * look, aim * 0.25 + about * 0.2 * idle, 0); bone(d, base, j, 2, -0.9 * dip, aim * 0.25, 0); bone(d, base, j, 3, 0.3 * dip + 0.05 * breath, aim * 0.5 + about * 0.5 * idle, 0); bone(d, base, j, 4, 0, 0, 0); bone(d, base, j, 5, 0, 0, 0); bone(d, base, j, 6, 0, 0, 0); for (let n = 21; n < 24; n++) bone(d, base, j, n, 0, 0, 0);
  } else {
    const g = rig.down, tall = k.feed === 'browse', pull = tall ? sin(t * 1.4 + own * 4) * 0.05 * feed : 0, raise = look * (tall ? 0.03 : 0.10);
    bone(d, base, j, 1, g[0] * feed + raise + nod - 0.06 * fast + pull * 0.5 + 0.03 * about * idle, aim * (tall ? 0.18 : 0.34) + about * 0.22 * idle + sweep * (tall ? 0.6 : 0.5), 0);
    bone(d, base, j, 2, g[1] * feed + raise * 0.8 + nod * 0.5, aim * (tall ? 0.24 : 0.30) + about * 0.15 * idle + sweep * 0.5, 0);
    bone(d, base, j, 3, g[2] * feed - raise * 0.8 - nod * 1.2 + pull + a.lift * look * 0.6 + (tall ? 0.25 * sin(t * 0.5 + own * 3) * feed : 0) + 0.03 * chew, aim * (tall ? 0.58 : 0.36) + about * 0.30 * idle, 0.02 * chew + 0.05 * about * idle);
    bone(d, base, j, 4, 0, 0, 0);
    // ears: a flick now and then, both towards the car when it is seen
    const fl = (o: number) => { const q = (t * 0.45 + o) % 3; return q < 0.35 ? sin(q / 0.35 * 9.42) * 0.55 : 0; }, turn = look * Math.max(-0.7, Math.min(0.7, a.aim * 0.4)) - 0.7 * fast;
    bone(d, base, j, 5, 0.12 * look, turn * 0.5 + fl(own * 3), 0.10 * look - 0.35 * fast); bone(d, base, j, 6, 0.12 * look, turn * 0.5 - fl(own * 7 + 1.3), -0.10 * look + 0.35 * fast);
    for (let n = 21; n < 24; n++) bone(d, base, j, n, 0, 0, 0);
  }
  const wag = sin(t * (2.1 + own)) * (0.10 + 0.30 * Math.max(0, sin(t * 0.4 + own * 11))); bone(d, base, j, 7, -0.55 * gallop, 0, wag); bone(d, base, j, 8, -0.3 * gallop, 0, wag * 0.8 + 0.2 * sin(t * 2.1 + own - 0.9) * 0.3);
  // ---- legs
  if (k.feed === 'swim') { for (let n = 9; n < 21; n++) bone(d, base, j, n, n % 3 === 0 && n < 15 ? 0 : 0, 0, 0); if (fresh) d.copyWithin(base + HALF, base, base + HALF); return; }
  const swing = (0.30 + 0.20 * fast) * move, duty = 0.64 - 0.24 * fast, slow = ORDER[k.gait], quick = ORDER[k.hurry]; let low = 1e9; const rest = still * (own > 0.35 && k.feed !== 'trunk' ? Math.max(0, Math.min(1, sin(t * 0.11 + own * 20) * 3)) : 0) * (1 - look), tired = own > 0.65 ? 2 : 3;
  for (let l = 0; l < 4; l++) {
    const off = slow[l] + (quick[l] - slow[l]) * (fast > 0.5 ? 1 : 0), p = a.stride - off, u = p - Math.floor(p), n = 9 + l * 3, hind = l > 1; let th: number, lift = 0;
    if (u < duty) th = 1 - 2 * u / duty; else { const q = (u - duty) / (1 - duty); th = -1 + 2 * q * q * (3 - 2 * q); lift = sin(Math.PI * Math.min(1, q * 1.12)); }
    const A = th * swing, big = (0.55 + 0.65 * fast) * lift * move * (k.feed === 'trunk' ? 0.55 : 1), ease = l === tired ? rest : 0;
    if (hind) { bone(d, base, j, n, A * 1.02 + big * 0.62 + ease * 0.16, 0, 0); bone(d, base, j, n + 1, -big * 1.15 - ease * 0.42, 0, 0); bone(d, base, j, n + 2, big * 0.75 + ease * 0.34 - 0.25 * Math.max(0, -th) * swing, 0, 0); }
    else { bone(d, base, j, n, A - big * 0.18, 0, 0); bone(d, base, j, n + 1, big * 0.75, 0, 0); bone(d, base, j, n + 2, -big * 1.45, 0, 0); }
    const side = l % 2 ? 1 : -1, y = heightOf(d, base, n + 2, side * f.base[2], 0, -(hind ? f.base[1] : f.base[0])); if (y < low) low = y;
  }
  d[base + 1] -= low * a.scale - gallop * 0.05 * f.height * a.scale * Math.max(0, sin(s2 * 1 + 2.4));
  if (fresh) d.copyWithin(base + HALF, base, base + HALF);
}
