import type { Device, Tex } from '../gl.ts';
import { gesture } from './fair.ts';
import { jumpLength, type Spectator } from './crowd.ts';

const BONES = 12;
const ROOT = 4;
const FRAME = ROOT + BONES * 8;
export const POSE_PREVIOUS = FRAME / 4;
export const POSE_WIDTH = POSE_PREVIOUS * 2;
export const POSE_STRIDE = POSE_WIDTH * 4;

/**
 * Where the joints of the twenty people are while their arms hang half out to the side, as they were modelled; written by
 * `art/props/people/make.py -- OUT --joints`. A row: y and z of hips and neck, then x y z of shoulder, elbow, wrist, hip, knee, ankle
 * (x = distance from the middle). Joints: 0 trunk, 1 head, 2 3 left arm, 4 5 right arm, 6 7 8 left leg, 9 10 11 right leg.
 */
const ROW = 22;
const BODIES = [
  .990, .004, 1.582, -.027, .191, 1.436, -.020, .360, 1.243, -.020, .494, 1.116, -.208, .113, .960, .004, .156, .531, -.031, .197, .084, -.017,
  .893, -.018, 1.464, -.018, .161, 1.332, -.023, .325, 1.153, -.028, .440, 1.028, -.170, .099, .863, -.018, .140, .477, -.050, .173, .083, -.030,
  .971, .002, 1.557, -.025, .186, 1.415, -.017, .353, 1.229, -.021, .480, 1.108, -.200, .113, .941, .002, .154, .530, -.030, .190, .082, -.011,
  1.008, .004, 1.609, -.029, .195, 1.460, -.022, .368, 1.262, -.020, .505, 1.131, -.214, .114, .978, .004, .158, .536, -.032, .203, .086, -.020,
  .942, -.006, 1.508, -.030, .178, 1.361, -.017, .338, 1.180, -.016, .460, 1.064, -.187, .107, .912, -.006, .148, .504, -.055, .199, .085, -.016,
  .887, -.019, 1.452, -.027, .160, 1.321, -.032, .324, 1.147, -.039, .439, 1.025, -.183, .100, .858, -.019, .138, .475, -.049, .178, .085, -.029,
  .957, .003, 1.538, -.022, .182, 1.399, -.012, .345, 1.221, -.022, .465, 1.107, -.191, .116, .927, .003, .154, .535, -.028, .180, .080, -.003,
  .869, -.018, 1.424, -.017, .156, 1.295, -.021, .317, 1.121, -.026, .428, .998, -.161, .095, .839, -.018, .135, .467, -.049, .164, .081, -.032,
  1.014, .004, 1.618, -.028, .195, 1.468, -.021, .369, 1.270, -.020, .514, 1.129, -.231, .115, .984, .004, .158, .564, -.032, .215, .087, -.017,
  .865, -.020, 1.410, -.043, .157, 1.284, -.047, .317, 1.120, -.058, .430, 1.004, -.204, .099, .835, -.020, .132, .464, -.048, .183, .086, -.026,
  .932, -.029, 1.500, -.019, .162, 1.362, -.015, .330, 1.175, -.007, .453, 1.058, -.180, .103, .902, -.029, .151, .487, -.054, .194, .092, -.015,
  .948, .016, 1.525, -.020, .186, 1.381, -.008, .352, 1.193, -.009, .482, 1.071, -.192, .111, .918, .016, .153, .505, -.018, .188, .082, -.004,
  .911, -.019, 1.495, -.021, .165, 1.359, -.027, .332, 1.178, -.032, .449, 1.051, -.178, .101, .881, -.019, .143, .488, -.051, .179, .086, -.031,
  1.032, .004, 1.656, -.028, .199, 1.499, -.021, .376, 1.298, -.021, .514, 1.167, -.216, .118, 1.002, .004, .163, .556, -.032, .205, .088, -.016,
  .940, -.017, 1.509, -.024, .174, 1.365, -.017, .337, 1.182, -.013, .469, 1.058, -.197, .106, .910, -.017, .148, .519, -.053, .198, .085, -.015,
  .981, .004, 1.565, -.028, .190, 1.420, -.021, .358, 1.227, -.019, .491, 1.100, -.208, .111, .951, .004, .154, .522, -.032, .198, .084, -.019,
  .984, .004, 1.573, -.026, .189, 1.429, -.018, .357, 1.239, -.020, .488, 1.115, -.205, .114, .954, .004, .155, .532, -.030, .194, .083, -.014,
  .901, -.019, 1.477, -.022, .163, 1.343, -.027, .328, 1.165, -.033, .444, 1.039, -.177, .100, .871, -.019, .141, .482, -.050, .177, .085, -.030,
  .995, .004, 1.590, -.027, .192, 1.444, -.020, .362, 1.250, -.020, .496, 1.123, -.209, .114, .965, .004, .157, .535, -.031, .198, .085, -.016,
  .906, -.018, 1.486, -.019, .164, 1.352, -.025, .330, 1.171, -.029, .446, 1.044, -.173, .101, .876, -.018, .142, .485, -.050, .176, .085, -.031,
];
const STYLES = BODIES.length / ROW;
export function measurements(style: number) { return BODIES.slice(style * ROW, (style + 1) * ROW); }

/** For each person and arm: shoulder, elbow, wrist, both lengths, and the axes of upper arm and forearm (length, hinge). */
const ARM = 23, arms = new Float64Array(STYLES * 2 * ARM);
for (let style = 0; style < STYLES; style++) for (let side = 0; side < 2; side++) {
  const from = style * ROW + 4, o = (style * 2 + side) * ARM, s = side ? 1 : -1;
  for (let k = 0; k < 9; k++) arms[o + k] = BODIES[from + k] * (k % 3 ? 1 : s);
  const ux = arms[o + 3] - arms[o], uy = arms[o + 4] - arms[o + 1], uz = arms[o + 5] - arms[o + 2], ul = Math.hypot(ux, uy, uz);
  const fx = arms[o + 6] - arms[o + 3], fy = arms[o + 7] - arms[o + 4], fz = arms[o + 8] - arms[o + 5], fl = Math.hypot(fx, fy, fz);
  const nx = uy * fz - uz * fy, ny = uz * fx - ux * fz, nz = ux * fy - uy * fx, nl = Math.hypot(nx, ny, nz);
  arms.set([ul, fl, ux / ul, uy / ul, uz / ul, nx / nl, ny / nl, nz / nl, fx / fl, fy / fl, fz / fl], o + 9);
}

/** Quaternion that turns the rest axes (length a, hinge n) into the new ones (length b, hinge m), left in Q. */
const Q = new Float64Array(4);
function turnFrame(ax: number, ay: number, az: number, nx: number, ny: number, nz: number, bx: number, by: number, bz: number, mx: number, my: number, mz: number) {
  const cx = ay * nz - az * ny, cy = az * nx - ax * nz, cz = ax * ny - ay * nx;
  const dx = by * mz - bz * my, dy = bz * mx - bx * mz, dz = bx * my - by * mx;
  const m00 = bx * ax + mx * nx + dx * cx, m01 = bx * ay + mx * ny + dx * cy, m02 = bx * az + mx * nz + dx * cz;
  const m10 = by * ax + my * nx + dy * cx, m11 = by * ay + my * ny + dy * cy, m12 = by * az + my * nz + dy * cz;
  const m20 = bz * ax + mz * nx + dz * cx, m21 = bz * ay + mz * ny + dz * cy, m22 = bz * az + mz * nz + dz * cz;
  const trace = m00 + m11 + m22;
  if (trace > 0) { const s = Math.sqrt(trace + 1) * 2; Q[0] = (m21 - m12) / s; Q[1] = (m02 - m20) / s; Q[2] = (m10 - m01) / s; Q[3] = s / 4; }
  else if (m00 > m11 && m00 > m22) { const s = Math.sqrt(1 + m00 - m11 - m22) * 2; Q[0] = s / 4; Q[1] = (m01 + m10) / s; Q[2] = (m02 + m20) / s; Q[3] = (m21 - m12) / s; }
  else if (m11 > m22) { const s = Math.sqrt(1 + m11 - m00 - m22) * 2; Q[0] = (m01 + m10) / s; Q[1] = s / 4; Q[2] = (m12 + m21) / s; Q[3] = (m02 - m20) / s; }
  else { const s = Math.sqrt(1 + m22 - m00 - m11) * 2; Q[0] = (m02 + m20) / s; Q[1] = (m12 + m21) / s; Q[2] = s / 4; Q[3] = (m10 - m01) / s; }
}

/** Places a joint: its own turn (in Q) after its parent's, about the pivot j, which has moved to n in the parent's rest frame. */
function place(data: Float32Array, base: number, joint: number, parent: number, jx: number, jy: number, jz: number, nx: number, ny: number, nz: number) {
  let qx = Q[0], qy = Q[1], qz = Q[2], qw = Q[3], worldX = nx, worldY = ny, worldZ = nz;
  if (parent >= 0) {
    const o = base + ROOT + parent * 8;
    const ax = data[o], ay = data[o + 1], az = data[o + 2], aw = data[o + 3];
    const ux = 2 * (ay * nz - az * ny), uy = 2 * (az * nx - ax * nz), uz = 2 * (ax * ny - ay * nx);
    worldX += data[o + 4] + aw * ux + ay * uz - az * uy;
    worldY += data[o + 5] + aw * uy + az * ux - ax * uz;
    worldZ += data[o + 6] + aw * uz + ax * uy - ay * ux;
    const bx = qx, by = qy, bz = qz, bw = qw;
    qx = aw * bx + ax * bw + ay * bz - az * by;
    qy = aw * by - ax * bz + ay * bw + az * bx;
    qz = aw * bz + ax * by - ay * bx + az * bw;
    qw = aw * bw - ax * bx - ay * by - az * bz;
  }
  const tx = 2 * (qy * jz - qz * jy), ty = 2 * (qz * jx - qx * jz), tz = 2 * (qx * jy - qy * jx);
  const i = base + ROOT + joint * 8;
  data[i] = qx; data[i + 1] = qy; data[i + 2] = qz; data[i + 3] = qw;
  data[i + 4] = worldX - jx - qw * tx - qy * tz + qz * ty;
  data[i + 5] = worldY - jy - qw * ty - qz * tx + qx * tz;
  data[i + 6] = worldZ - jz - qw * tz - qx * ty + qy * tx;
}

/** A joint turned by three angles; x swings forward, z out to the right; the last three move the pivot. */
function bone(data: Float32Array, base: number, joint: number, parent: number, jx: number, jy: number, jz: number, x: number, y: number, z: number, ox = 0, oy = 0, oz = 0) {
  const cx = Math.cos(x * .5), sx = Math.sin(x * .5);
  const cy = y ? Math.cos(y * .5) : 1, sy = y ? Math.sin(y * .5) : 0;
  const cz = z ? Math.cos(z * .5) : 1, sz = z ? Math.sin(z * .5) : 0;
  Q[0] = sx * cy * cz + cx * sy * sz; Q[1] = cx * sy * cz - sx * cy * sz;
  Q[2] = cx * cy * sz + sx * sy * cz; Q[3] = cx * cy * cz - sx * sy * sz;
  place(data, base, joint, parent, jx, jy, jz, jx + ox, jy + oy, jz + oz);
}

/**
 * What both hands are after: the wrist seen from the shoulder in arm lengths (x outward, y up, z back), where the elbow points
 * and how far the forearm is rolled. `reach` mixes the next wish into what is there.
 */
const wish = new Float64Array(14);
function reach(side: number, w: number, x: number, y: number, z: number, ex: number, ey: number, ez: number, roll = 0) {
  if (w <= 0) return;
  const o = side * 7, round = w * (1 - w) * Math.abs(y - wish[o + 1]) * 1.1; // a hand on its way up goes round in front, not through the shoulder
  wish[o] += (x - wish[o]) * w; wish[o + 1] += (y - wish[o + 1]) * w; wish[o + 2] += (z - wish[o + 2]) * w - round;
  wish[o + 3] += (ex - wish[o + 3]) * w; wish[o + 4] += (ey - wish[o + 4]) * w; wish[o + 5] += (ez - wish[o + 5]) * w;
  wish[o + 6] += (roll - wish[o + 6]) * w;
}

function arm(data: Float32Array, base: number, style: number, side: number) {
  const o = (style * 2 + side) * ARM, w = side * 7, s = side ? 1 : -1, joint = 2 + side * 2;
  const sx = arms[o], sy = arms[o + 1], sz = arms[o + 2], a = arms[o + 9], b = arms[o + 10], full = a + b;
  let hx = wish[w] * s * full, hy = wish[w + 1] * full, hz = wish[w + 2] * full, d = Math.sqrt(hx * hx + hy * hy + hz * hz);
  if (d < 1e-4) { hy = -full; hx = hz = 0; d = full; }
  const len = Math.min(full * .992, Math.max(full * .34, d)); hx /= d; hy /= d; hz /= d;
  let px = wish[w + 3] * s, py = wish[w + 4], pz = wish[w + 5]; const along = px * hx + py * hy + pz * hz;
  px -= along * hx; py -= along * hy; pz -= along * hz; const pl = Math.sqrt(px * px + py * py + pz * pz) || 1; px /= pl; py /= pl; pz /= pl;
  const u = (len * len + a * a - b * b) / (2 * len), h = Math.sqrt(Math.max(0, a * a - u * u));
  const ex = hx * u + px * h, ey = hy * u + py * h, ez = hz * u + pz * h;
  let nx = py * hz - pz * hy, ny = pz * hx - px * hz, nz = px * hy - py * hx;
  turnFrame(arms[o + 11], arms[o + 12], arms[o + 13], arms[o + 14], arms[o + 15], arms[o + 16], ex / a, ey / a, ez / a, nx, ny, nz);
  place(data, base, joint, 0, sx, sy, sz, sx, sy, sz);
  const fx = (hx * len - ex) / b, fy = (hy * len - ey) / b, fz = (hz * len - ez) / b, roll = wish[w + 6] * s;
  if (roll) {
    const c = Math.cos(roll), t = Math.sin(roll), qx = fy * nz - fz * ny, qy = fz * nx - fx * nz, qz = fx * ny - fy * nx;
    nx = nx * c + qx * t; ny = ny * c + qy * t; nz = nz * c + qz * t;
  }
  turnFrame(arms[o + 17], arms[o + 18], arms[o + 19], arms[o + 14], arms[o + 15], arms[o + 16], fx, fy, fz, nx, ny, nz);
  place(data, base, joint + 1, 0, arms[o + 3], arms[o + 4], arms[o + 5], sx + ex, sy + ey, sz + ez);
}

export const flagged = (style: number) => style === 3 || style === 12;
const horned = (style: number) => style === 8 || style === 15;

/** What the shader shows in the right hand: 1 a telephone, 2 a flag, 3 the camera with the long lens. */
const ONE_ARM = 0, BOTH_ARMS = 1, CLAP = 2, FILM = 3, LEAN = 4, POINT = 5, HOP = 6;
/** What somebody does when the car comes: no two neighbours the same, and only one in four throws up both arms. */
function reaction(p: Spectator, q: number) {
  if (p.style >= 18) return FILM;
  if (p.style >= 16 || flagged(p.style) || horned(p.style)) return ONE_ARM;
  switch (p.act) {
    case 0: return ONE_ARM;
    case 1: return q < .8 ? CLAP : LEAN;
    case 2: return BOTH_ARMS;
    case 3: return FILM;
    case 4: return q < .7 ? BOTH_ARMS : HOP;
    default: return q < .35 ? POINT : q < .85 ? LEAN : HOP;
  }
}
/** What is in the right hand: 1 a telephone, 2 a flag, 3 a long lens, 4 a cup. */
export function inHand(p: Spectator) {
  if (p.duty && p.duty.role !== 'starter') return 0;
  if (p.style >= 16) return p.style >= 18 ? 3 : 0;
  if (flagged(p.style)) return 2;
  if (horned(p.style)) return 0;
  const kind = reaction(p, p.phase * 53.71 % 1);
  return kind === FILM ? 1 : kind === LEAN ? 4 : 0;
}

/** How wide the mouth opens for it. */
const SHOUT = [.8, 1, .45, .12, .2, .65, 1];

/** Each person's own small memory sits in the unused fourth numbers of the arm joints: since when they are excited, how much, and the last time. */
const MOUTH = ROOT + 1 * 8 + 7, SINCE = ROOT + 2 * 8 + 7, LEVEL = ROOT + 3 * 8 + 7, LAST = ROOT + 4 * 8 + 7;

export function writePose(data: Float32Array, id: number, p: Spectator, time: number, reset: boolean) {
  const base = id * POSE_STRIDE, style = p.style % STYLES, B = style * ROW;
  if (!reset) data.copyWithin(base + FRAME, base, base + FRAME);
  const gait = Math.min(1, p.speed / 1.33), run = Math.min(1, Math.max(0, (p.speed - 1.4) / 3.7));
  const walk = gait * (1 - run), still = 1 - gait;
  // The leap out of the way is for everybody; when they jump for joy, some go high, some a little and most stay on the ground.
  const flight = p.jump > 0 ? Math.sin(Math.min(1, p.jump / jumpLength(p.phase)) * Math.PI) : 0, fleeing = p.escaping || p.hold > 0;
  const bouncy = p.phase * 211.3 % 1, jump = fleeing ? flight : flight * (p.style > 15 ? 0 : bouncy > .75 ? .9 : bouncy > .4 ? .3 : 0);
  const knee = p.duty ? p.duty.bend : p.style === 19 ? still : p.duck ? still * Math.max(0, Math.min(1, (.54 - p.duck) * 8, p.duck * 5)) : 0;
  const stride = p.stride + p.phase * 6.28;
  const step = Math.sin(stride), bounce = Math.abs(Math.cos(stride));
  // a few numbers of their own for everybody: which leg carries, how they stand, what the hands do while nothing happens
  const own = p.phase * 97.31 % 1, own2 = p.phase * 41.77 % 1, own3 = p.phase * 733.1 % 1, own4 = p.phase * 53.71 % 1;
  // Excitement: everybody starts at a moment of their own, holds it for a time of their own, takes a breath and starts again.
  const kind = reaction(p, own4), awake = p.look > .1 || p.jump !== 0 && !p.escaping, hold = 1.1 + 2.7 * own3, pause = kind === FILM ? 0 : .5 + 1.5 * own2;
  let since = data[base + SINCE], level = data[base + LEVEL]; // since < 0: nothing going on
  if (reset) since = awake ? time - 6 * own4 : -1;
  else if (!awake) since = -1;
  else if (since < 0) since = time;
  const into = since < 0 ? -1 : time - since - 1.2 * own, want = into < 0 ? 0 : into % (hold + pause) < hold ? 1 : .12;
  const pace = Math.max(0, time - data[base + LAST]) * (1.3 + 1.1 * own2);
  level = reset ? want : level + Math.max(-pace, Math.min(pace, want - level));
  data[base + SINCE] = since; data[base + LEVEL] = level; data[base + LAST] = time;
  level *= level * (3 - 2 * level); // arms neither start nor stop with a jerk
  const swing = time * (2.0 + p.phase * .7) + p.phase * 17.4;
  const wave = Math.sin(swing * 2.85), sway = Math.sin(swing * .7), breath = Math.sin(swing * .9);
  const thrill = level * (.45 + .55 * p.look) * still;
  const camera = p.style >= 18, flag = flagged(p.style), horn = horned(p.style), marshal = p.style === 16 || p.style === 17;
  const free = !flag && !horn && !marshal; // nothing in the right hand that would be in the way
  const filming = kind === FILM ? still : 0;
  // The leap out of the way spreads the arms.
  const leap = fleeing ? jump : 0, joy = jump - leap;
  const armsUp = kind === BOTH_ARMS || kind === HOP && own > .5 ? thrill : 0;
  const oneArm = kind !== ONE_ARM ? 0 : flag ? Math.max(.72 * still, thrill) : marshal ? thrill * .8 : thrill;
  const clapping = kind === CLAP || kind === HOP && own <= .5 ? Math.min(1, thrill * 1.3) : 0, pointing = kind === POINT ? thrill : 0;
  const leaning = (kind === LEAN ? .36 : .04) * thrill;
  const idle = still * (1 - jump) * (1 - knee), carry = own < .5 ? -1 : 1;
  const hipShift = carry * (.018 + .028 * own2 + .006 * sway) * idle;

  data[base] = p.x;
  data[base + 1] = p.y - knee * .43 * p.scale + (jump * (.23 + .12 * p.phase) + bounce * (.023 * walk + .052 * run)) * p.scale;
  data[base + 2] = p.z;
  data[base + 3] = p.yaw;
  const pelvisY = BODIES[B], pelvisZ = BODIES[B + 1];
  bone(data, base, 0, -1, 0, pelvisY, pelvisZ, -.20 * run - .04 * walk - .12 * jump - leaning + knee * .11 + .012 * breath, .06 * sway * idle + .10 * step * gait + (own3 - .5) * .22 * idle,
    -carry * (.03 + .035 * own2) * idle + .012 * sway * idle, hipShift);
  bone(data, base, 1, 0, 0, BODIES[B + 2], BODIES[B + 3], .06 * p.look + .10 * run - .10 * knee + .8 * leaning - .04 * breath * idle + .14 * joy + .05 * armsUp, p.head - (own3 - .5) * .22 * idle,
    carry * .05 * idle + .035 * sway * idle);

  // Hands. Hanging loosely first, each arm a little differently.
  const half = BODIES[B + 4] / (arms[(style * 2) * ARM + 9] + arms[(style * 2) * ARM + 10]); // the middle of the chest seen from a shoulder
  const full = arms[style * 2 * ARM + 9] + arms[style * 2 * ARM + 10]; // the wrist of a hand in the pocket, seen from the shoulder
  const pocketX = (BODIES[B + 13] + .055 - BODIES[B + 4]) / full, pocketY = (BODIES[B + 14] + .115 - BODIES[B + 5]) / full, pocketZ = (BODIES[B + 15] - .02 - BODIES[B + 6]) / full;
  for (let side = 0; side < 2; side++) {
    const o = side * 7, mine = side ? own : own3; wish.fill(0, o, o + 7);
    reach(side, 1, .125 + .05 * mine, -.965 + .035 * mine, -.05 - .10 * own2 + .015 * sway, .3, -.05, 1, .35);
    const busy = side === 1 && !free; // a horn, a flag or a board does not go into a pocket
    const habit = (own2 * 7 + side * (own3 > .45 ? 0 : 2.6)) % 7;
    if (own3 > .84 && free) reach(side, idle, -half + .05, -.70 + .03 * side, -.36, 1, -.25, .5, .5); // both hands folded before the belly
    else if (habit < 3.2 && !busy) reach(side, idle, pocketX, pocketY, pocketZ, 1, 0, .9, .15); // in the pocket of the jacket
    const swingArm = (side ? 1 : -1) * step;
    reach(side, walk, .16, -.90, -.10 - .22 * swingArm, .3, 0, 1, .35);
    reach(side, run, .10 - .10 * Math.max(0, swingArm), -.52 + .10 * swingArm, -.18 - .42 * swingArm, .35, -.3, 1, .3);
  }
  // a cup of something warm, held before the chest; nobody is thrilled all the time, so now and then a sip
  if (kind === LEAN) {
    const sip = Math.max(0, Math.min(1, (Math.sin(swing * .21 + own * 30) - .72) * 6)) * (1 - level) * idle;
    reach(1, 1 - .7 * run, -half + .17, -.40 + .015 * sway, -.56, .6, -.8, .3, .75);
    reach(1, sip, -half + .13, .02, -.50, .6, -1, .2, .75);
  }
  // clapping: palms meet before the chest
  if (clapping > 0) {
    const open = Math.max(0, Math.sin(swing * 4.4 + p.phase * 5)) * .20, high = -.18 + .22 * own2;
    for (let side = 0; side < 2; side++) reach(side, clapping, -half + .055 + open * (side ? 1 : .8), high + (side ? .03 : -.02), -.62, .85, -.8, .15, .9);
  }
  // watching through a telephone, or the photographer behind the long lens
  if (filming > 0) {
    if (camera) {
      reach(1, filming, -half + .16, .20, -.36, .8, -1, 0, .5);
      reach(0, filming, -half - .01, .17, -.64, .35, -1, 0, 1.3);
    } else {
      // held low while nothing comes, up before the chin for the car
      const up = .2 + .8 * level, high = -.34 + (.36 + .16 * own2) * up, out = -.60 - .12 * up;
      reach(1, filming, -half + .22, high, out, .7, -1, 0, .7);
      if (own3 > .6) reach(0, filming, -half + .20, high, out, .7, -1, 0, .7);
    }
  }
  if (pointing > 0) { // at the car, with the arm on its side; when it has gone by the other arm takes over
    const right = Math.min(1, Math.max(0, .5 - p.head * 2.5)), away = Math.sin(p.head) * .93, ahead = -Math.cos(p.head) * .93;
    reach(1, pointing * right, -away, .06 + .05 * wave * own, ahead, .3, -1, .2, .5);
    reach(0, pointing * (1 - right), away, .06 + .05 * wave * own, ahead, .3, -1, .2, .5);
  }
  if (armsUp > 0) for (let side = 0; side < 2; side++) {
    const mine = side ? own : own3, pump = Math.sin(swing * 3.1 + mine * 2.4 + side * .5) * (1 - joy * .6);
    reach(side, armsUp, .30 + .30 * mine + .06 * pump, .74 - .22 * mine + .12 * pump * mine + .05 * joy, -.24 + .12 * own2, 1, -.35, .05 + .3 * mine, .3);
  }
  if (oneArm > 0) {
    const side = !free || own2 > .35 ? 1 : 0;
    if (flag) reach(1, oneArm, .30 + .20 * wave * thrill, .60 + .10 * p.look, -.42, 1, -.6, .1, .2);
    else if (horn) reach(1, oneArm, .30 + .10 * own, .78 + .04 * wave, -.22, 1, -.5, .1, .4); // the air horn, well away from the ears
    else if (marshal) reach(1, oneArm, .34 + .06 * sway, -.10, -.62, .7, -1, .1, .4); // the board held out
    else if (own3 > .5) reach(side, oneArm, .42 + .20 * wave, .70, -.24, 1, -.5, .1, .5); // waving
    else reach(side, oneArm, .22, .52 + .24 * wave, -.40, .8, -.8, .1, .3); // a fist in the air
  }
  if (p.duty || p.point) gesture(p, reach);
  if (leap > 0) { reach(0, leap, .72, .12, -.38, .4, -1, .3, .2); reach(1, leap, .66, .24, -.30, .4, -1, .3, .2); }
  arm(data, base, style, 0); arm(data, base, style, 1);

  // The mouth: open for a shout, now and then a few words to a neighbour.
  const words = Math.max(0, Math.sin(swing * .31 + own * 40) - .55) * idle * (1 - level) * (p.style > 15 ? .3 : .9);
  data[base + MOUTH] = Math.min(1, SHOUT[kind] * thrill * (.72 + .28 * Math.sin(swing * 2.3 + own2 * 9)) + words * Math.abs(Math.sin(swing * 3.7)) + leap * .8);

  // Legs: the feet stay where they are while the hips move over the leg that carries.
  const hipX = BODIES[B + 13], hipY = BODIES[B + 14], hipZ = BODIES[B + 15], kneeX = BODIES[B + 16], kneeY = BODIES[B + 17], kneeZ = BODIES[B + 18], footX = BODIES[B + 19], footY = BODIES[B + 20], footZ = BODIES[B + 21];
  const strideLength = .42 * walk + .89 * run, tilt = Math.atan2(hipShift, hipY - footY);
  for (let side = 0; side < 2; side++) {
    const s = side ? 1 : -1, j = 6 + side * 3, forward = side ? -step : step, rests = s === carry ? 0 : idle;
    const shin = -Math.max(0, side ? step : -step) * (.60 * walk + 1.14 * run) - (side ? .41 : .56) * jump - (side ? .88 : 1.16) * knee - rests * (.16 + .20 * own) - .05 * idle;
    const thigh = forward * strideLength + (side ? .13 : .43) * jump + (side ? 1.48 : -.38) * knee + rests * (.10 + .16 * own) + .025 * idle;
    const inward = -s * (.075 - .05 * own3 * idle - rests * .07 * own2) - tilt;
    bone(data, base, j, -1, s * hipX, hipY, hipZ, thigh, (side ? -1 : 1) * (.06 + rests * .22 * own2), inward, hipShift);
    bone(data, base, j + 1, j, s * kneeX, kneeY, kneeZ, shin, 0, 0);
    bone(data, base, j + 2, j + 1, s * footX, footY, footZ, -(thigh + shin) * (rests ? 1 : .62 + knee * .38) - (rests ? 0 : 0), 0, -inward * .8);
  }
  if (reset) data.copyWithin(base + FRAME, base, base + FRAME);
}

/** One row per spectator. The picture is collected before the shadows, so the first view sets the pace. */
export class Poses {
  readonly data: Float32Array;
  private readonly rows: Float32Array[];
  private readonly seen: Uint32Array;
  private readonly posed: Float64Array;
  private readonly moved: Uint8Array;
  private readonly bounds: { y: number; height: number };
  private readonly dirty: Uint8Array;
  private frame = 1; private time = 0;
  constructor(private people: Spectator[]) {
    const n = people.length;
    this.data = new Float32Array(POSE_STRIDE * Math.max(1, n));
    this.seen = new Uint32Array(n); this.posed = new Float64Array(n); this.moved = new Uint8Array(n);
    // Start the upload on a multiple of 64 rows to need only a few views, all made here.
    this.rows = Array.from({ length: Math.ceil(n / 64) }, (_, i) => this.data.subarray(i * 64 * POSE_STRIDE));
    this.dirty = new Uint8Array(this.rows.length); this.bounds = { y: 0, height: 0 };
  }
  begin(time: number) { this.frame++; this.time = time; }
  show(i: number, hz: number, main: boolean, cut: boolean) {
    if (this.seen[i] === this.frame) return;
    // A shadow map can go several pictures between turns. That is not a camera cut.
    const p = this.people[i], reset = cut || !this.seen[i] || main && this.seen[i] + 1 !== this.frame;
    this.seen[i] = this.frame;
    // Stagger the smaller figures by their own phase. Never hold a leap or a duck.
    if (reset || p.escaping || p.hold || p.jump || p.duck || p.speed > .01
      || Math.floor(this.time * hz + p.phase) !== Math.floor(this.posed[i] * hz + p.phase)) {
      writePose(this.data, i, p, this.time, reset);
      this.posed[i] = this.time; this.moved[i] = 1;
    } else {
      if (!main || !this.moved[i]) return;
      // A held pose has no motion in the picture. The shadow only reads the current pose.
      const base = i * POSE_STRIDE;
      this.data.copyWithin(base + FRAME, base, base + FRAME);
      this.moved[i] = 0;
    }
    this.dirty[i >> 6] = 1;
  }
  upload(g: Device, texture: Tex) {
    // Two neighbours on the road can have a thousand rows of empty space between them.
    for (let i = 0; i < this.dirty.length; i++) if (this.dirty[i]) {
      const start = i;
      while (this.dirty[i + 1] || this.dirty[i + 2]) i++;
      this.bounds.y = start * 64; this.bounds.height = Math.min(this.people.length, (i + 1) * 64) - this.bounds.y;
      g.upload(texture, this.rows[start], this.bounds);
      this.dirty.fill(0, start, i + 1);
    }
  }
}
