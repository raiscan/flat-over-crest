import { Grip, SEATS, type Seat } from './grip.ts';

/**
 * Arms, wrists and hands of the people at the road. Everything here is a right arm, in metres and in the resting trunk: x runs outwards,
 * y up, z back. A left arm is the mirror image of one.
 */
const { sin, cos, sqrt, min, max, abs, atan2 } = Math;

/** Quaternion that turns the rest axes (length a, hinge n) into the new ones (length b, hinge m), left in Q. */
export const Q = new Float64Array(4);
export function turnFrame(ax: number, ay: number, az: number, nx: number, ny: number, nz: number, bx: number, by: number, bz: number, mx: number, my: number, mz: number) {
  const cx = ay * nz - az * ny, cy = az * nx - ax * nz, cz = ax * ny - ay * nx;
  const dx = by * mz - bz * my, dy = bz * mx - bx * mz, dz = bx * my - by * mx;
  const m00 = bx * ax + mx * nx + dx * cx, m01 = bx * ay + mx * ny + dx * cy, m02 = bx * az + mx * nz + dx * cz;
  const m10 = by * ax + my * nx + dy * cx, m11 = by * ay + my * ny + dy * cy, m12 = by * az + my * nz + dy * cz;
  const m20 = bz * ax + mz * nx + dz * cx, m21 = bz * ay + mz * ny + dz * cy, m22 = bz * az + mz * nz + dz * cz;
  const trace = m00 + m11 + m22;
  if (trace > 0) { const s = sqrt(trace + 1) * 2; Q[0] = (m21 - m12) / s; Q[1] = (m02 - m20) / s; Q[2] = (m10 - m01) / s; Q[3] = s / 4; }
  else if (m00 > m11 && m00 > m22) { const s = sqrt(1 + m00 - m11 - m22) * 2; Q[0] = s / 4; Q[1] = (m01 + m10) / s; Q[2] = (m02 + m20) / s; Q[3] = (m21 - m12) / s; }
  else if (m11 > m22) { const s = sqrt(1 + m11 - m00 - m22) * 2; Q[0] = (m01 + m10) / s; Q[1] = s / 4; Q[2] = (m12 + m21) / s; Q[3] = (m02 - m20) / s; }
  else { const s = sqrt(1 + m22 - m00 - m11) * 2; Q[0] = (m02 + m20) / s; Q[1] = (m12 + m21) / s; Q[2] = s / 4; Q[3] = (m10 - m01) / s; }
}

/** A point or a direction, wherever one is handed back. */
export const V = new Float64Array(3);
function rotate(q: ArrayLike<number>, o: number, x: number, y: number, z: number) {
  const a = q[o], b = q[o + 1], c = q[o + 2], w = q[o + 3], u = 2 * (b * z - c * y), v = 2 * (c * x - a * z), t = 2 * (a * y - b * x);
  V[0] = x + w * u + b * t - c * v; V[1] = y + w * v + c * u - a * t; V[2] = z + w * t + a * v - b * u;
}

/** The forearm seen from the resting hand (length, and the side of the thumb beside it), and how much of a turn it takes over from the wrist. */
const FORE = [-.0796, .9958, -.0452] as const, SIDE = [.99682, .07952, -.00361] as const, SHARE = .62;
/** The hand all others are sizes of belongs to a forearm of this length. */
const MADE = .2588;

/** For everybody: shoulder, elbow, wrist, both lengths, the axes of upper arm and forearm (length, hinge), size of the hand, and the hand at rest. */
const ARM = 25; let arms = new Float64Array(0);
export function measure(bodies: readonly number[], row: number) {
  const n = bodies.length / row; arms = new Float64Array(n * ARM);
  for (let i = 0; i < n; i++) {
    const o = i * ARM; for (let k = 0; k < 9; k++) arms[o + k] = bodies[i * row + 4 + k];
    const ux = arms[o + 3] - arms[o], uy = arms[o + 4] - arms[o + 1], uz = arms[o + 5] - arms[o + 2], ul = Math.hypot(ux, uy, uz);
    const fx = arms[o + 6] - arms[o + 3], fy = arms[o + 7] - arms[o + 4], fz = arms[o + 8] - arms[o + 5], fl = Math.hypot(fx, fy, fz);
    const nx = uy * fz - uz * fy, ny = uz * fx - ux * fz, nz = ux * fy - uy * fx, nl = Math.hypot(nx, ny, nz);
    arms.set([ul, fl, ux / ul, uy / ul, uz / ul, nx / nl, ny / nl, nz / nl, fx / fl, fy / fl, fz / fl, max(.84, min(1.04, fl / MADE))], o + 9);
  }
}
export const handSize = (style: number) => arms[style * ARM + 20];
export const shoulder = (style: number, k: number) => arms[style * ARM + k];
export const armLength = (style: number) => arms[style * ARM + 9] + arms[style * ARM + 10];
/** Where a point of the hand is while the body stands as it was modelled: for the end that is sewn to the forearm. */
export function atRest(style: number, x: number, y: number, z: number) {
  const o = style * ARM, fx = arms[o + 17], fy = arms[o + 18], fz = arms[o + 19], nx = arms[o + 14], ny = arms[o + 15], nz = arms[o + 16], k = arms[o + 20];
  turnFrame(...FORE, ...SIDE, fx, fy, fz, ny * fz - nz * fy, nz * fx - nx * fz, nx * fy - ny * fx);
  rotate(Q, 0, x * k, y * k, z * k); V[0] += arms[o + 6]; V[1] += arms[o + 7]; V[2] += arms[o + 8]; return V;
}

/**
 * What both hands are after. Wrist, the way the elbow points, then the hand itself: either seen from its forearm (twist: thumb inwards,
 * flex: to the palm, lean: to the thumb) or turned to something out there (a quaternion and how much that counts), and two grips with a mix.
 */
const SLOT = 17, TWIST = 6, TURN = 9, HELD = 13, GRIP = 14;
const wish = new Float64Array(2 * SLOT);
export function relax(side: number) { const o = side * SLOT; wish.fill(0, o, o + SLOT); wish[o + TURN + 3] = 1; }

/** Part of the way to another place. */
export function reach(side: number, w: number, x: number, y: number, z: number, ex: number, ey: number, ez: number) {
  if (w <= 0) return;
  const o = side * SLOT, round = w * (1 - w) * (abs(y - wish[o + 1]) + abs(x - wish[o])) * 1.1; // on its way up or across a hand goes round in front, not through the body
  wish[o] += (x - wish[o]) * w + round * .3; wish[o + 1] += (y - wish[o + 1]) * w; wish[o + 2] += (z - wish[o + 2]) * w - round;
  wish[o + 3] += (ex - wish[o + 3]) * w; wish[o + 4] += (ey - wish[o + 4]) * w; wish[o + 5] += (ez - wish[o + 5]) * w;
}
/** The hand as it comes with the arm. */
export function wrist(side: number, w: number, twist: number, flex: number, lean = 0) {
  if (w <= 0) return;
  const o = side * SLOT + TWIST;
  wish[o] += (twist - wish[o]) * w; wish[o + 1] += (flex - wish[o + 1]) * w; wish[o + 2] += (lean - wish[o + 2]) * w;
  wish[side * SLOT + HELD] *= 1 - w;
}
/** The turn that is in Q. */
function towards(side: number, w: number) {
  const o = side * SLOT + TURN, h = side * SLOT + HELD, all = wish[h] + (1 - wish[h]) * w, t = w / all;
  const s = wish[o] * Q[0] + wish[o + 1] * Q[1] + wish[o + 2] * Q[2] + wish[o + 3] * Q[3] < 0 ? -t : t; let l = 0;
  for (let k = 0; k < 4; k++) { wish[o + k] += Q[k] * s - wish[o + k] * t; l += wish[o + k] * wish[o + k]; }
  l = 1 / sqrt(l); for (let k = 0; k < 4; k++) wish[o + k] *= l;
  wish[h] = all;
}
/** Fingers this way, palm that way. */
export function face(side: number, w: number, fx: number, fy: number, fz: number, px: number, py: number, pz: number) {
  if (w <= 0) return;
  let l = 1 / sqrt(fx * fx + fy * fy + fz * fz); fx *= l; fy *= l; fz *= l;
  const k = px * fx + py * fy + pz * fz; px -= k * fx; py -= k * fy; pz -= k * fz; l = 1 / sqrt(px * px + py * py + pz * pz);
  turnFrame(0, 1, 0, 0, 0, 1, fx, fy, fz, px * l, py * l, pz * l);
  towards(side, w);
}
/** One grip gives way to the next. Of three, the weakest is dropped. */
export function grasp(side: number, w: number, grip: Grip) {
  if (w <= 0) return;
  const o = side * SLOT + GRIP, a = wish[o], b = wish[o + 1], t = wish[o + 2], was = (1 - t) * (1 - w), then = t * (1 - w);
  if (w >= 1) { wish[o] = grip; wish[o + 1] = grip; wish[o + 2] = 0; }
  else if (grip === a) wish[o + 2] = then;
  else if (grip === b) wish[o + 2] = then + w;
  else if (was >= then) { wish[o + 1] = grip; wish[o + 2] = w / (was + w); }
  else { wish[o] = b; wish[o + 1] = grip; wish[o + 2] = w / (then + w); }
}
/** The hand goes where it holds a thing: the middle of it here, its own two axes that way. */
export function carry(side: number, w: number, style: number, grip: Grip, ox: number, oy: number, oz: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, ex: number, ey: number, ez: number) {
  if (w <= 0) return;
  const seat = SEATS[grip] as Seat, k = handSize(style); let l = 1 / sqrt(ax * ax + ay * ay + az * az); ax *= l; ay *= l; az *= l;
  const d = ax * bx + ay * by + az * bz; bx -= d * ax; by -= d * ay; bz -= d * az; l = 1 / sqrt(bx * bx + by * by + bz * bz);
  turnFrame(seat.a[0], seat.a[1], seat.a[2], seat.b[0], seat.b[1], seat.b[2], ax, ay, az, bx * l, by * l, bz * l);
  rotate(Q, 0, seat.o[0] * k, seat.o[1] * k, seat.o[2] * k);
  reach(side, w, ox - V[0], oy - V[1], oz - V[2], ex, ey, ez); towards(side, w); grasp(side, w, grip);
}

/** The head's own turn in the trunk. Then a way or a point in front of the face, seen from the neck and coming along with it (x to the right). */
const nod = new Float64Array(4); let neckY = 0, neckZ = 0;
export function head(q: ArrayLike<number>, y: number, z: number) { for (let k = 0; k < 4; k++) nod[k] = q[k]; neckY = y; neckZ = z; }
export function ahead(x: number, y: number, z: number) { rotate(nod, 0, x, y, z); }
export function before(x: number, y: number, z: number) { rotate(nod, 0, x, y, z); V[1] += neckY; V[2] += neckZ; }

/** Places a joint: its own turn (in Q) after its parent's, about the pivot j, which has moved to n in the parent's rest frame. */
export const ROOT = 4;
export function place(data: Float32Array, base: number, joint: number, parent: number, jx: number, jy: number, jz: number, nx: number, ny: number, nz: number) {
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

/**
 * Neighbours. The space between two people is divided by an upright plane (room.ts): its way, seen in the resting trunk with x to the
 * right, and how far the owner's side goes. No elbow, hand or finger crosses it. `room`: what that leaves to the left and to the right.
 */
const borders = new Float64Array(4 * 12); let many = 0;
export const room = new Float64Array(2);
export function alone() { many = 0; room[0] = room[1] = 9; }
export function border(x: number, y: number, z: number, far: number) {
  if (many === 12 || far > 1.05) return;
  borders[4 * many] = x; borders[4 * many + 1] = y; borders[4 * many + 2] = z; borders[4 * many++ + 3] = far;
  if (abs(x) > .5) { const side = x > 0 ? 1 : 0; room[side] = min(room[side], far / abs(x)); }
}
/** What sticks out beside the hand that holds it. */
const WIDE: Partial<Record<Grip, number>> = { [Grip.Side]: .06, [Grip.Pole]: .02, [Grip.Can]: .02, [Grip.Wave]: .03 };

/** Where both hands have got to, for the second one to join in: a quaternion, the wrist and the size. */
const got = new Float64Array(16);
/** A point of one hand, or a direction, in the trunk as the other hand sees it (x outwards there too). */
export function spot(side: number, x: number, y: number, z: number) {
  const o = side * 8, k = got[o + 7]; rotate(got, o, x * k, y * k, z * k); V[0] = -V[0] - got[o + 4]; V[1] += got[o + 5]; V[2] += got[o + 6];
}
export function way(side: number, x: number, y: number, z: number) { rotate(got, side * 8, x, y, z); V[0] = -V[0]; }

/** Joints 2 3 are the left arm, 4 5 the right one, 12 and 13 the hands. */
export function arm(data: Float32Array, base: number, style: number, side: number) {
  const o = style * ARM, w = side * SLOT, s = side ? 1 : -1, joint = 2 + side * 2;
  const sx = arms[o], sy = arms[o + 1], sz = arms[o + 2], a = arms[o + 9], b = arms[o + 10], full = a + b;
  let hx = wish[w] - sx, hy = wish[w + 1] - sy, hz = wish[w + 2] - sz, d = sqrt(hx * hx + hy * hy + hz * hz);
  if (many) {
    // Fingers that are turned to something reach on from the wrist, others go the way of the arm.
    const held = wish[w + HELD], long = .18 * arms[o + 20], wide = .045 + (WIDE[wish[w + GRIP] as Grip] ?? 0), fx = hx / (d + .01), fy = hy / (d + .01), fz = hz / (d + .01);
    rotate(wish, w + TURN, 0, long, 0); const lx = V[0] * held + fx * long * (1 - held), ly = V[1] * held + fy * long * (1 - held), lz = V[2] * held + fz * long * (1 - held);
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < many; i++) {
      const x = s * borders[4 * i], y = borders[4 * i + 1], z = borders[4 * i + 2], over = x * (sx + hx) + y * (sy + hy) + z * (sz + hz) + max(0, x * lx + y * ly + z * lz) + wide - borders[4 * i + 3];
      if (over > 0) { hx -= x * over; hy -= y * over; hz -= z * over; }
    }
    d = sqrt(hx * hx + hy * hy + hz * hz);
  }
  if (d < 1e-4) { hy = -full; hx = hz = 0; d = full; }
  const len = min(full * .994, max(full * .30, d)); hx /= d; hy /= d; hz /= d;
  let px = wish[w + 3], py = wish[w + 4], pz = wish[w + 5]; const along = px * hx + py * hy + pz * hz;
  px -= along * hx; py -= along * hy; pz -= along * hz; const pl = sqrt(px * px + py * py + pz * pz) || 1; px /= pl; py /= pl; pz /= pl;
  const u = (len * len + a * a - b * b) / (2 * len), h = sqrt(max(0, a * a - u * u));
  if (h > .01) for (let i = 0; i < many; i++) { // the elbow turns round the line from shoulder to wrist until it is on its own side
    const x = s * borders[4 * i], y = borders[4 * i + 1], z = borders[4 * i + 2], k = x * hx + y * hy + z * hz; let qx = x - k * hx, qy = y - k * hy, qz = z - k * hz; const ql = sqrt(qx * qx + qy * qy + qz * qz);
    if (ql < .1) continue; qx /= ql; qy /= ql; qz /= ql;
    const most = max(-.35, (borders[4 * i + 3] - .055 - x * (sx + hx * u) - y * (sy + hy * u) - z * (sz + hz * u)) / (h * ql)), now = px * qx + py * qy + pz * qz; if (now <= most) continue;
    let rx = px - now * qx, ry = py - now * qy, rz = pz - now * qz, rl = sqrt(rx * rx + ry * ry + rz * rz);
    if (rl < .05) { rx = -(qy * hz - qz * hy); ry = -(qz * hx - qx * hz); rz = -(qx * hy - qy * hx); rl = 1; }
    const rest = sqrt(1 - most * most) / rl; px = qx * most + rx * rest; py = qy * most + ry * rest; pz = qz * most + rz * rest;
  }
  const ex = hx * u + px * h, ey = hy * u + py * h, ez = hz * u + pz * h;
  const nx = py * hz - pz * hy, ny = pz * hx - px * hz, nz = px * hy - py * hx; // the hinge
  const mirror = () => { if (s < 0) { Q[1] = -Q[1]; Q[2] = -Q[2]; } };
  turnFrame(arms[o + 11], arms[o + 12], arms[o + 13], arms[o + 14], arms[o + 15], arms[o + 16], ex / a, ey / a, ez / a, nx, ny, nz);
  mirror(); place(data, base, joint, 0, s * sx, sy, sz, s * sx, sy, sz);
  const fx = (hx * len - ex) / b, fy = (hy * len - ey) / b, fz = (hz * len - ez) / b;
  const tx = ny * fz - nz * fy, ty = nz * fx - nx * fz, tz = nx * fy - ny * fx; // the side of the thumb, neither palm up nor palm down

  // The hand as it would come with the arm, and from there to where it is wanted.
  const ct = cos(wish[w + 6]), st = sin(wish[w + 6]), cf = cos(wish[w + 7]), sf = sin(wish[w + 7]), cl = cos(wish[w + 8]), sl = sin(wish[w + 8]);
  const Tx = tx * ct - nx * st, Ty = ty * ct - ny * st, Tz = tz * ct - nz * st, Px = -nx * ct - tx * st, Py = -ny * ct - ty * st, Pz = -nz * ct - tz * st;
  const Fx = fx * cf + Px * sf, Fy = fy * cf + Py * sf, Fz = fz * cf + Pz * sf;
  turnFrame(FORE[0], FORE[1], FORE[2], SIDE[0], SIDE[1], SIDE[2], Fx * cl + Tx * sl, Fy * cl + Ty * sl, Fz * cl + Tz * sl, Tx * cl - Fx * sl, Ty * cl - Fy * sl, Tz * cl - Fz * sl);
  const g = side * 8, share = wish[w + HELD]; let q0 = Q[0], q1 = Q[1], q2 = Q[2], q3 = Q[3];
  if (share > 0) {
    const r = w + TURN, t = q0 * wish[r] + q1 * wish[r + 1] + q2 * wish[r + 2] + q3 * wish[r + 3] < 0 ? -share : share;
    q0 += wish[r] * t - q0 * share; q1 += wish[r + 1] * t - q1 * share; q2 += wish[r + 2] * t - q2 * share; q3 += wish[r + 3] * t - q3 * share;
    const l = 1 / sqrt(q0 * q0 + q1 * q1 + q2 * q2 + q3 * q3); q0 *= l; q1 *= l; q2 *= l; q3 *= l;
  }
  got[g] = q0; got[g + 1] = q1; got[g + 2] = q2; got[g + 3] = q3; got[g + 4] = sx + hx * len; got[g + 5] = sy + hy * len; got[g + 6] = sz + hz * len; got[g + 7] = arms[o + 20];

  // The two bones of a forearm turn round each other: most of a turn of the hand is spread along it.
  rotate(got, g, FORE[0], FORE[1], FORE[2]); const vx = V[0], vy = V[1], vz = V[2]; rotate(got, g, SIDE[0], SIDE[1], SIDE[2]);
  const k = (V[0] * fx + V[1] * fy + V[2] * fz) / max(.05, 1 + vx * fx + vy * fy + vz * fz), rx = V[0] - k * (vx + fx), ry = V[1] - k * (vy + fy), rz = V[2] - k * (vz + fz);
  const roll = max(-1.6, min(1.5, atan2(-(rx * nx + ry * ny + rz * nz), rx * tx + ry * ty + rz * tz))) * SHARE, c = cos(roll), t = sin(roll);
  turnFrame(arms[o + 17], arms[o + 18], arms[o + 19], arms[o + 14], arms[o + 15], arms[o + 16], fx, fy, fz, nx * c + tx * t, ny * c + ty * t, nz * c + tz * t);
  mirror(); place(data, base, joint + 1, 0, s * arms[o + 3], arms[o + 4], arms[o + 5], s * (sx + ex), sy + ey, sz + ez);

  Q[0] = q0; Q[1] = q1; Q[2] = q2; Q[3] = q3; mirror();
  place(data, base, 12 + side, 0, 0, 0, 0, s * got[g + 4], got[g + 5], got[g + 6]);
  data[base + ROOT + (12 + side) * 8 + 7] = wish[w + GRIP] * 32 + wish[w + GRIP + 1] + .999 * max(0, min(1, wish[w + GRIP + 2]));
}
/** A point of the hand goes there, fingers this way, palm that way. */
export function put(side: number, w: number, style: number, hx: number, hy: number, hz: number, x: number, y: number, z: number,
  fx: number, fy: number, fz: number, px: number, py: number, pz: number, ex: number, ey: number, ez: number) {
  if (w <= 0) return;
  const k = handSize(style); face(side, w, fx, fy, fz, px, py, pz);
  rotate(Q, 0, hx * k, hy * k, hz * k); reach(side, w, x - V[0], y - V[1], z - V[2], ex, ey, ez);
}
