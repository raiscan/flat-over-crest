import { ENDS, Grip, SEATS, type Seat } from './grip.ts';

/**
 * Arms, wrists and hands of the people at the road. Everything here is a right arm, in metres and in the resting trunk: x runs outwards,
 * y up, z back. A left arm is the mirror image of one.
 */
const { sin, cos, sqrt, min, max, abs, atan2, acos } = Math;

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

/** For everybody: shoulder, elbow, wrist, both lengths, the axes of upper arm and forearm (length, hinge), size of the hand, the hand at rest, thigh and shin. */
const ARM = 27; let arms = new Float64Array(0);
export function measure(bodies: readonly number[], row: number) {
  const n = bodies.length / row; arms = new Float64Array(n * ARM);
  for (let i = 0; i < n; i++) {
    const o = i * ARM; for (let k = 0; k < 9; k++) arms[o + k] = bodies[i * row + 4 + k];
    const ux = arms[o + 3] - arms[o], uy = arms[o + 4] - arms[o + 1], uz = arms[o + 5] - arms[o + 2], ul = Math.hypot(ux, uy, uz);
    const fx = arms[o + 6] - arms[o + 3], fy = arms[o + 7] - arms[o + 4], fz = arms[o + 8] - arms[o + 5], fl = Math.hypot(fx, fy, fz);
    const nx = uy * fz - uz * fy, ny = uz * fx - ux * fz, nz = ux * fy - uy * fx, nl = Math.hypot(nx, ny, nz);
    arms.set([ul, fl, ux / ul, uy / ul, uz / ul, nx / nl, ny / nl, nz / nl, fx / fl, fy / fl, fz / fl, max(.84, min(1.04, fl / MADE))], o + 9);
    arms[o + 25] = bodies[i * row + 14] - bodies[i * row + 17]; arms[o + 26] = bodies[i * row + 17] - bodies[i * row + 20];
  }
}
export const handSize = (style: number) => arms[style * ARM + 20];
export const shoulder = (style: number, k: number) => arms[style * ARM + k];
export const armLength = (style: number) => arms[style * ARM + 9] + arms[style * ARM + 10];
/** How far the body comes down when somebody goes so far (0 to 1) down on one knee: as far as the leg in front folds, slowly at first. */
export const sunk = (style: number, knee: number) => arms[style * ARM + 25] * (1 - Math.cos(1.48 * knee)) + arms[style * ARM + 26] * (1 - Math.cos(.6 * knee));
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
/** How a hand turns (left in Q) that holds a thing with these two axes, and the way from its wrist to the middle of the thing (in V). */
function seize(style: number, grip: Grip, ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
  const seat = SEATS[grip] as Seat, k = handSize(style); let l = 1 / sqrt(ax * ax + ay * ay + az * az); ax *= l; ay *= l; az *= l;
  const d = ax * bx + ay * by + az * bz; bx -= d * ax; by -= d * ay; bz -= d * az; l = 1 / sqrt(bx * bx + by * by + bz * bz);
  turnFrame(seat.a[0], seat.a[1], seat.a[2], seat.b[0], seat.b[1], seat.b[2], ax, ay, az, bx * l, by * l, bz * l);
  rotate(Q, 0, seat.o[0] * k, seat.o[1] * k, seat.o[2] * k);
}
/** The hand goes where it holds a thing: the middle of it here, its own two axes that way. */
export function carry(side: number, w: number, style: number, grip: Grip, ox: number, oy: number, oz: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, ex: number, ey: number, ez: number) {
  if (w <= 0) return;
  seize(style, grip, ax, ay, az, bx, by, bz); reach(side, w, ox - V[0], oy - V[1], oz - V[2], ex, ey, ez); towards(side, w); grasp(side, w, grip);
}

/**
 * A thing for both hands has to be where both get to: with their arms, and beside the neighbours. First what each of them holds, that far
 * from the middle of the thing (x outwards for either, as in carry()); then shared() moves the middle there and leaves it in V.
 */
const pair = new Float64Array(14); let agreed = false;
/** Both hands are where shared() has put them, and neither gives way by itself. */
export function agree(yes: boolean) { agreed = yes; }
export function half(side: number, style: number, grip: Grip, x: number, y: number, z: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
  const o = 7 * side, s = side ? 1 : -1; seize(style, grip, ax, ay, az, bx, by, bz); pair[o] = s * (x - V[0]); pair[o + 1] = y - V[1]; pair[o + 2] = z - V[2]; pair[o + 6] = .045 + (WIDE[grip] ?? 0);
  rotate(Q, 0, 0, FINGERS * handSize(style), 0); pair[o + 3] = s * V[0]; pair[o + 4] = V[1]; pair[o + 5] = V[2];
}
export function shared(style: number, x: number, y: number, z: number) {
  const i = style * ARM, full = armLength(style); let near = 0;
  for (let pass = -1; pass < 6; pass++) {
    const wasX = x, wasY = y, wasZ = z;
    for (let side = 0; side < 2; side++) {
      const o = 7 * side;
      if (pass >= 0) {
        const dx = x + pair[o] - (side ? 1 : -1) * arms[i], dy = y + pair[o + 1] - arms[i + 1], dz = z + pair[o + 2] - arms[i + 2], d = sqrt(dx * dx + dy * dy + dz * dz) + 1e-6, k = 1 - max(NEAR * full, min(.985 * full, d)) / d; x -= dx * k; y -= dy * k; z -= dz * k;
        for (let j = 0; j < 4 * many; j += 4) {
          const a = borders[j], b = borders[j + 1], c = borders[j + 2], over = a * (x + pair[o]) + b * (y + pair[o + 1]) + c * (z + pair[o + 2]) + max(0, a * pair[o + 3] + b * pair[o + 4] + c * pair[o + 5]) + pair[o + 6] - borders[j + 3];
          if (over > 0) { x -= a * over; y -= b * over; z -= c * over; }
        }
      }
      hand[0] = x + pair[o]; hand[1] = y + pair[o + 1]; hand[2] = z + pair[o + 2]; leave(side, pair[o + 3], pair[o + 4], pair[o + 5], 1, pass < 0, true);
      x = hand[0] - pair[o]; y = hand[1] - pair[o + 1]; z = hand[2] - pair[o + 2];
      const far = inside(x, y, z, .05, 1, true); if (pass < 0) near = far; else if (far > near) z -= far - near; // the thing itself, before the face
    }
    if (pass >= 0 && abs(x - wasX) + abs(y - wasY) + abs(z - wasZ) < 1e-6) break;
  }
  V[0] = x; V[1] = y; V[2] = z;
}

/** The head's own turn in the trunk. Then a way or a point in front of the face, seen from the neck and coming along with it (x to the right). */
const nod = new Float64Array(4), skull = new Float64Array(3); let neckY = 0, neckZ = 0, egg = 1;
export function head(q: ArrayLike<number>, y: number, z: number, large: number) { for (let k = 0; k < 4; k++) nod[k] = q[k]; neckY = y; neckZ = z; egg = large; before(0, .09 * egg, -.036 * egg); skull.set(V); }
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
 * right, and how far the owner's side goes. No elbow, hand or finger crosses it. But an arm always keeps some place `beside` its own
 * body, which goes `wide` to the side and `deep` to the front.
 */
const borders = new Float64Array(4 * 12); let many = 0, wide = 0, deep = 0, high = 0, hips = 0, seat = 0;
/** Before the arms of the next one: how large the body is at the waist, to the front and at the hips, how high those are, nobody beside it yet, and so many seconds since their last picture. */
export function begin(seconds: number, style: number, x: number, z: number, below: number, hipY: number) { many = 0; wide = x; deep = z; hips = below; seat = hipY; high = arms[style * ARM + 1]; passed = seconds; agreed = false; }
export function border(x: number, y: number, z: number, far: number, beside: number) {
  if (many === 12 || far > 1.05) return; far = max(far, sqrt(x * x * wide * wide + z * z * deep * deep) + y * high + beside);
  borders[4 * many] = x; borders[4 * many + 1] = y; borders[4 * many + 2] = z; borders[4 * many++ + 3] = far;
}
/** Half as thick as a sleeve: so far an elbow stays out of the own chest. How far fingers reach on from the wrist. How near a wrist comes to its shoulder, in arms. */
const CHEST = .05, FINGERS = .18, NEAR = .30;
/** What sticks out beside the hand that holds it. */
const WIDE: Partial<Record<Grip, number>> = { [Grip.Side]: .06, [Grip.Pole]: .02, [Grip.Can]: .02, [Grip.Wave]: .03 };

/**
 * The own body as a hand feels it: the trunk an oval that narrows from the shoulders to the neck, the head an egg. The way out for a point so
 * thick is left in `out`, straight from the middle or, for what both hands hold, to the front; how long it is comes back. x runs to the
 * right, or outwards for the arm on side s.
 */
const out = new Float64Array(3), hand = new Float64Array(3), meant = new Float64Array(4), BEHIND = .14, THICK = [.02, .035];
function inside(x: number, y: number, z: number, thick: number, s: number, front: boolean) {
  const up = (y - high) / (neckY - high); let a = x, b = 0, c = z, w = 1, d = 1, h = 1, q = 1;
  if (up < 1) {
    const k = 1 - .55 * max(0, up); w = wide * k + (hips - wide) * max(0, min(1, (seat + .08 - y) * 12)) + thick; d = (z < 0 ? deep : BEHIND) * k + thick;
    q = x * x / (w * w) + z * z / (d * d); if (front) d = deep * k + thick;
  }
  if (q >= 1) {
    a -= s * skull[0]; b = y - skull[1]; c -= skull[2]; w = d = .10 * egg + thick; h = .125 * egg + thick;
    q = (a * a + c * c) / (w * w) + b * b / (h * h); if (q >= 1) return 0;
  }
  if (front) { out[0] = out[1] = 0; out[2] = -c - d * sqrt(max(0, 1 - a * a / (w * w) - b * b / (h * h))); return max(0, -out[2]); }
  const k = 1 / max(.1, sqrt(q)) - 1; out[0] = a * k; out[1] = b * k; out[2] = c * k; return k * sqrt(a * a + b * b + c * c);
}
/** The arm to a wrist in `hand`: the way there and how long it is, how far along it and beside it the elbow is, and which way. In V what fingers do from there: those that are turned to something reach on that way, others along the forearm. */
const line = new Float64Array(9);
function bend(o: number, w: number) {
  const a = arms[o + 9], b = arms[o + 10], full = a + b, held = wish[w + HELD], long = FINGERS * arms[o + 20];
  let x = hand[0] - arms[o], y = hand[1] - arms[o + 1], z = hand[2] - arms[o + 2], d = sqrt(x * x + y * y + z * z); if (d < 1e-4) { x = z = 0; y = -full; d = full; }
  const len = min(full * .994, max(full * NEAR, d)), u = (len * len + a * a - b * b) / (2 * len), h = sqrt(max(0, a * a - u * u)); x /= d; y /= d; z /= d;
  let px = wish[w + 3], py = wish[w + 4], pz = wish[w + 5]; const along = px * x + py * y + pz * z; px -= along * x; py -= along * y; pz -= along * z; const l = sqrt(px * px + py * py + pz * pz) || 1; px /= l; py /= l; pz /= l;
  line[0] = x; line[1] = y; line[2] = z; line[3] = len; line[4] = u; line[5] = h; line[6] = px; line[7] = py; line[8] = pz;
  rotate(wish, w + TURN, 0, long * held, 0); const t = (1 - held) * long / b; V[0] += (x * (len - u) - px * h) * t; V[1] += (y * (len - u) - py * h) * t; V[2] += (z * (len - u) - pz * h) * t;
}
/** The hand whose wrist is in `hand`, with fingers that way, leaves the own body as far as its gesture did not mean to be there. First that is noted (`note`). Was there anything to do? */
function leave(side: number, fx: number, fy: number, fz: number, s: number, note: boolean, front = false) {
  let went = false;
  for (let k = 0; k < 2; k++) {
    const far = inside(hand[0] + .5 * k * fx, hand[1] + .5 * k * fy, hand[2] + .5 * k * fz, THICK[k], s, front), i = 2 * side + k;
    if (note) meant[i] = far; else if (far > meant[i]) { const t = 1 - meant[i] / far; hand[0] += out[0] * t; hand[1] += out[1] * t; hand[2] += out[2] * t; went = true; }
  }
  return went;
}

/** Where both hands have got to, for the second one to join in: a quaternion, the wrist and the size. */
const got = new Float64Array(16);
/** A point of one hand, or a direction, in the trunk as the other hand sees it (x outwards there too). */
export function spot(side: number, x: number, y: number, z: number) {
  const o = side * 8, k = got[o + 7]; rotate(got, o, x * k, y * k, z * k); V[0] = -V[0] - got[o + 4]; V[1] += got[o + 5]; V[2] += got[o + 6];
}
export function way(side: number, x: number, y: number, z: number) { rotate(got, side * 8, x, y, z); V[0] = -V[0]; }

/**
 * Arms swing, they don't jump: a hand moves no faster than this in metres a second, elbow, forearm and hand turn no faster in radians a second.
 * For that they look at their last picture, unless it is more than a second old. The elbow's place and the forearm's turn are kept in the
 * unused fourth numbers of trunk and legs.
 */
const MOVE = 5, ELBOW = 10, HURRY = 2.5, ROLL = 14, HAND = 18, KEPT = [0, 5, 6, 7, 8, 9, 10, 11].map(joint => ROOT + joint * 8 + 7); let passed = 9;
/** The last picture's arm as today's trunk sees it: the turn of the hand, the wrist, the elbow (from the shoulder), the forearm's turn. */
const last = new Float64Array(11), back = new Float64Array(4);
function recall(data: Float32Array, base: number, side: number, s: number) {
  const r = base + ROOT, i = r + (12 + side) * 8, a = back[0] = -data[r], b = back[1] = -data[r + 1], c = back[2] = -data[r + 2], w = back[3] = data[r + 3], x = data[i], y = data[i + 1], z = data[i + 2], v = data[i + 3];
  last[0] = w * x + a * v + b * z - c * y; last[1] = s * (w * y - a * z + b * v + c * x); last[2] = s * (w * z + a * y - b * x + c * v); last[3] = w * v - a * x - b * y - c * z;
  rotate(back, 0, data[i + 4] - data[r + 4], data[i + 5] - data[r + 5], data[i + 6] - data[r + 6]); last[4] = s * V[0]; last[5] = V[1]; last[6] = V[2];
  for (let k = 0; k < 4; k++) last[7 + k] = data[base + KEPT[side * 4 + k]];
}

const mirror = (s: number) => { if (s < 0) { Q[1] = -Q[1]; Q[2] = -Q[2]; } };

/** Joints 2 3 are the left arm, 4 5 the right one, 12 and 13 the hands. */
export function arm(data: Float32Array, base: number, style: number, side: number) {
  const o = style * ARM, w = side * SLOT, s = side ? 1 : -1, joint = 2 + side * 2;
  const sx = arms[o], sy = arms[o + 1], sz = arms[o + 2], a = arms[o + 9], b = arms[o + 10], full = a + b, old = passed < 1; if (old) recall(data, base, side, s);
  hand[0] = wish[w]; hand[1] = wish[w + 1]; hand[2] = wish[w + 2]; const g = w + GRIP; bend(o, w); leave(side, V[0], V[1], V[2], s, true);
  if (many && !agreed) {
    const thick = .045 + (WIDE[wish[g] as Grip] ?? 0) * (1 - wish[g + 2]) + (WIDE[wish[g + 1] as Grip] ?? 0) * wish[g + 2];
    const least = min(.85 * line[3], .62 * full); // an arm that is pushed in swings down or up, and at the height of the shoulder to the front: it doesn't fold like a wing
    for (let pass = 0; pass < 3; pass++) {
      let went = false;
      for (let i = 0; i < 4 * many; i += 4) {
        const x = s * borders[i], y = borders[i + 1], z = borders[i + 2], over = x * hand[0] + y * hand[1] + z * hand[2] + max(0, x * V[0] + y * V[1] + z * V[2]) + thick - borders[i + 3];
        if (over > 0) { hand[0] -= x * over; hand[1] -= y * over; hand[2] -= z * over; went = true; }
      }
      const y = hand[1] - sy, z = hand[2] - sz, rest = least * least - (hand[0] - sx) ** 2 - z * z;
      if (y * y < rest) { const c = sqrt(rest), t = max(-1, min(1, y / (.75 * c))); hand[1] = sy + c * t; hand[2] += abs(z) - sqrt(z * z + rest * (1 - t * t)); went = true; }
      if (went) bend(o, w);
      if (leave(side, V[0], V[1], V[2], s, false)) bend(o, w); else if (!went) break;
    }
  }
  if (old) {
    const x = hand[0] - last[4], y = hand[1] - last[5], z = hand[2] - last[6], k = MOVE * passed / sqrt(x * x + y * y + z * z);
    if (k < 1) {
      hand[0] = last[4]; hand[1] = last[5]; hand[2] = last[6]; bend(o, w); const a = meant[2 * side], b = meant[2 * side + 1]; leave(side, V[0], V[1], V[2], s, true); // out of a pocket, say, no faster than an arm moves
      meant[2 * side] = max(a, meant[2 * side] - .5 * MOVE * passed); meant[2 * side + 1] = max(b, meant[2 * side + 1] - .5 * MOVE * passed);
      hand[0] += x * k; hand[1] += y * k; hand[2] += z * k; bend(o, w); leave(side, V[0], V[1], V[2], s, false);
      const X = hand[0] - last[4], Y = hand[1] - last[5], Z = hand[2] - last[6], far = 1.1 * MOVE * passed / sqrt(X * X + Y * Y + Z * Z); if (far < 1) { hand[0] = last[4] + X * far; hand[1] = last[5] + Y * far; hand[2] = last[6] + Z * far; }
      bend(o, w);
    }
  }
  const hx = line[0], hy = line[1], hz = line[2], len = line[3], u = line[4], h = line[5]; let px = line[6], py = line[7], pz = line[8];
  let lx = px, ly = py, lz = pz; // where the elbow was, seen along the arm as it is now: that of a bent arm keeps its place, that of a straight one its side
  if (old) {
    const vx = last[4] - sx, vy = last[5] - sy, vz = last[6] - sz, m = (last[7] * vx + last[8] * vy + last[9] * vz) / (vx * vx + vy * vy + vz * vz + 1e-6);
    let x = last[7] - m * vx, y = last[8] - m * vy, z = last[9] - m * vz; const t = max(0, min(1, sqrt(x * x + y * y + z * z) * 12 - .7)) * m;
    x += t * vx; y += t * vy; z += t * vz; const k = x * hx + y * hy + z * hz; x -= k * hx; y -= k * hy; z -= k * hz; const l = sqrt(x * x + y * y + z * z);
    if (l > .003) { lx = x / l; ly = y / l; lz = z / l; }
  }
  if (h > .01) for (let again = 0; again < 2; again++) {
    for (let i = 0; i <= many; i++) { // the elbow turns round the line from shoulder to wrist until it is on its own side, and an arm across the chest until it lies before it, not in it
      let x = 0, y = 0, z = 0, far = 0, least = -.35;
      if (i < many) { x = s * borders[4 * i]; y = borders[4 * i + 1]; z = borders[4 * i + 2]; far = borders[4 * i + 3] - .055; }
      else {
        const a = sx + hx * u + px * h, b = sz + hz * u + pz * h, w = wide + CHEST, d = deep + CHEST; if (a > .8 * wide || hy * u + py * h > .06 || a * a / (w * w) + b * b / (d * d) >= 1) break;
        x = -a / (w * w); z = max(.02, -b) / (d * d); const l = sqrt(x * x + z * z); x /= l; z /= l; far = -sqrt(x * x * w * w + z * z * d * d); least = -1;
      }
      const k = x * hx + y * hy + z * hz; let qx = x - k * hx, qy = y - k * hy, qz = z - k * hz; const ql = sqrt(qx * qx + qy * qy + qz * qz);
      if (ql < .1) continue; qx /= ql; qy /= ql; qz /= ql;
      const most = max(least, (far - x * (sx + hx * u) - y * (sy + hy * u) - z * (sz + hz * u)) / (h * ql)), now = px * qx + py * qy + pz * qz; if (now <= most) continue;
      // Two ways lead round. The last one stays until the other is clearly shorter.
      const rx = hy * qz - hz * qy, ry = hz * qx - hx * qz, rz = hx * qy - hy * qx, rest = sqrt(1 - most * most) * (px * rx + py * ry + pz * rz + .5 * (lx * rx + ly * ry + lz * rz) < 0 ? -1 : 1);
      px = qx * most + rx * rest; py = qy * most + ry * rest; pz = qz * most + rz * rest;
    }
    if (!old) break;
    const turn = atan2(hx * (ly * pz - lz * py) + hy * (lz * px - lx * pz) + hz * (lx * py - ly * px), lx * px + ly * py + lz * pz), most = ELBOW * passed * (again ? HURRY : 1); if (abs(turn) <= most) break;
    const c = cos(most), t = turn < 0 ? -sin(most) : sin(most); px = lx * c + (hy * lz - hz * ly) * t; py = ly * c + (hz * lx - hx * lz) * t; pz = lz * c + (hx * ly - hy * lx) * t; // and from there once more: rather fast than in somebody else
  }
  const ex = hx * u + px * h, ey = hy * u + py * h, ez = hz * u + pz * h, kept = side * 4; data[base + KEPT[kept]] = ex; data[base + KEPT[kept + 1]] = ey; data[base + KEPT[kept + 2]] = ez;
  const nx = py * hz - pz * hy, ny = pz * hx - px * hz, nz = px * hy - py * hx; // the hinge
  turnFrame(arms[o + 11], arms[o + 12], arms[o + 13], arms[o + 14], arms[o + 15], arms[o + 16], ex / a, ey / a, ez / a, nx, ny, nz);
  mirror(s); place(data, base, joint, 0, s * sx, sy, sz, s * sx, sy, sz);
  const fx = (hx * len - ex) / b, fy = (hy * len - ey) / b, fz = (hz * len - ez) / b;
  const tx = ny * fz - nz * fy, ty = nz * fx - nx * fz, tz = nx * fy - ny * fx; // the side of the thumb, neither palm up nor palm down

  // The hand as it would come with the arm, and from there to where it is wanted.
  const ct = cos(wish[w + 6]), st = sin(wish[w + 6]), cf = cos(wish[w + 7]), sf = sin(wish[w + 7]), cl = cos(wish[w + 8]), sl = sin(wish[w + 8]);
  const Tx = tx * ct - nx * st, Ty = ty * ct - ny * st, Tz = tz * ct - nz * st, Px = -nx * ct - tx * st, Py = -ny * ct - ty * st, Pz = -nz * ct - tz * st;
  const Fx = fx * cf + Px * sf, Fy = fy * cf + Py * sf, Fz = fz * cf + Pz * sf;
  turnFrame(FORE[0], FORE[1], FORE[2], SIDE[0], SIDE[1], SIDE[2], Fx * cl + Tx * sl, Fy * cl + Ty * sl, Fz * cl + Tz * sl, Tx * cl - Fx * sl, Ty * cl - Fy * sl, Tz * cl - Fz * sl);
  const at = side * 8, share = wish[w + HELD]; let q0 = Q[0], q1 = Q[1], q2 = Q[2], q3 = Q[3];
  if (share > 0) {
    const r = w + TURN, t = q0 * wish[r] + q1 * wish[r + 1] + q2 * wish[r + 2] + q3 * wish[r + 3] < 0 ? -share : share;
    q0 += wish[r] * t - q0 * share; q1 += wish[r + 1] * t - q1 * share; q2 += wish[r + 2] * t - q2 * share; q3 += wish[r + 3] * t - q3 * share;
    const l = 1 / sqrt(q0 * q0 + q1 * q1 + q2 * q2 + q3 * q3); q0 *= l; q1 *= l; q2 *= l; q3 *= l;
  }
  // A hand that isn't where its gesture wants it might go into the own body with its palm or a finger. It lies down there instead.
  const X = sx + hx * len, Y = sy + hy * len, Z = sz + hz * len, off = min(1, 25 * sqrt((X - wish[w]) ** 2 + (Y - wish[w + 1]) ** 2 + (Z - wish[w + 2]) ** 2) - .25), ends = ENDS[wish[wish[g + 2] < .5 ? g : g + 1]];
  if (off > 0 && ends && !agreed) for (let i = 0; i < 5; i++) {
    const e = ends[i], z = arms[o + 20]; Q[0] = q0; Q[1] = q1; Q[2] = q2; Q[3] = q3; rotate(Q, 0, e[0] * z, e[1] * z, e[2] * z);
    const vx = V[0], vy = V[1], vz = V[2]; if (!inside(X + vx, Y + vy, Z + vz, i ? .01 : .03, s, false)) continue;
    const mx = vx + out[0] * off, my = vy + out[1] * off, mz = vz + out[2] * off; let a = vy * mz - vz * my, b = vz * mx - vx * mz, c = vx * my - vy * mx, d = vx * mx + vy * my + vz * mz + sqrt((vx * vx + vy * vy + vz * vz) * (mx * mx + my * my + mz * mz));
    const l = 1 / sqrt(a * a + b * b + c * c + d * d); a *= l; b *= l; c *= l; d *= l;
    q0 = d * Q[0] + a * Q[3] + b * Q[2] - c * Q[1]; q1 = d * Q[1] - a * Q[2] + b * Q[3] + c * Q[0]; q2 = d * Q[2] + a * Q[1] - b * Q[0] + c * Q[3]; q3 = d * Q[3] - a * Q[0] - b * Q[1] - c * Q[2];
  }
  if (old) {
    const t = last[0] * q0 + last[1] * q1 + last[2] * q2 + last[3] * q3, turn = 2 * acos(min(1, abs(t))), most = HAND * passed;
    if (turn > most) {
      const k = most / turn, n = t < 0 ? -k : k; q0 = last[0] * (1 - k) + q0 * n; q1 = last[1] * (1 - k) + q1 * n; q2 = last[2] * (1 - k) + q2 * n; q3 = last[3] * (1 - k) + q3 * n;
      const l = 1 / sqrt(q0 * q0 + q1 * q1 + q2 * q2 + q3 * q3); q0 *= l; q1 *= l; q2 *= l; q3 *= l;
    }
  }
  got[at] = q0; got[at + 1] = q1; got[at + 2] = q2; got[at + 3] = q3; got[at + 4] = X; got[at + 5] = Y; got[at + 6] = Z; got[at + 7] = arms[o + 20];

  // The two bones of a forearm turn round each other: most of a turn of the hand is spread along it.
  rotate(got, at, FORE[0], FORE[1], FORE[2]); const vx = V[0], vy = V[1], vz = V[2]; rotate(got, at, SIDE[0], SIDE[1], SIDE[2]);
  const k = (V[0] * fx + V[1] * fy + V[2] * fz) / max(.05, 1 + vx * fx + vy * fy + vz * fz), rx = V[0] - k * (vx + fx), ry = V[1] - k * (vy + fy), rz = V[2] - k * (vz + fz);
  let roll = max(-1.6, min(1.5, atan2(-(rx * nx + ry * ny + rz * nz), rx * tx + ry * ty + rz * tz))) * SHARE;
  if (old) roll = max(last[10] - ROLL * passed, min(last[10] + ROLL * passed, roll));
  data[base + KEPT[kept + 3]] = roll; const c = cos(roll), t = sin(roll);
  turnFrame(arms[o + 17], arms[o + 18], arms[o + 19], arms[o + 14], arms[o + 15], arms[o + 16], fx, fy, fz, nx * c + tx * t, ny * c + ty * t, nz * c + tz * t);
  mirror(s); place(data, base, joint + 1, 0, s * arms[o + 3], arms[o + 4], arms[o + 5], s * (sx + ex), sy + ey, sz + ez);

  Q[0] = q0; Q[1] = q1; Q[2] = q2; Q[3] = q3; mirror(s);
  place(data, base, 12 + side, 0, 0, 0, 0, s * got[at + 4], got[at + 5], got[at + 6]);
  data[base + ROOT + (12 + side) * 8 + 7] = wish[w + GRIP] * 32 + wish[w + GRIP + 1] + .999 * max(0, min(1, wish[w + GRIP + 2]));
}
/** A point of the hand goes there, fingers this way, palm that way. */
export function put(side: number, w: number, style: number, hx: number, hy: number, hz: number, x: number, y: number, z: number,
  fx: number, fy: number, fz: number, px: number, py: number, pz: number, ex: number, ey: number, ez: number) {
  if (w <= 0) return;
  const k = handSize(style); face(side, w, fx, fy, fz, px, py, pz);
  rotate(Q, 0, hx * k, hy * k, hz * k); reach(side, w, x - V[0], y - V[1], z - V[2], ex, ey, ez);
}
