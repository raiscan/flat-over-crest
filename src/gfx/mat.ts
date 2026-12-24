/** Plain matrix and vector helpers. Matrices are column-major arrays of 16, held in doubles until they go to the graphics card. */
export type M4 = Float64Array;
export type V3 = [number, number, number];
export const m4 = (): M4 => { const m = new Float64Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; };
export function mul(o: M4, a: ArrayLike<number>, b: ArrayLike<number>): M4 {
  const t = TMP;
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) t[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  o.set(t); return o;
}
const TMP = new Float64Array(16);
export function invert(o: M4, m: ArrayLike<number>): M4 {
  const a = m, b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6];
  const b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
  const d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
  const r = [
    a[5] * b11 - a[6] * b10 + a[7] * b09, a[2] * b10 - a[1] * b11 - a[3] * b09, a[13] * b05 - a[14] * b04 + a[15] * b03, a[10] * b04 - a[9] * b05 - a[11] * b03,
    a[6] * b08 - a[4] * b11 - a[7] * b07, a[0] * b11 - a[2] * b08 + a[3] * b07, a[14] * b02 - a[12] * b05 - a[15] * b01, a[8] * b05 - a[10] * b02 + a[11] * b01,
    a[4] * b10 - a[5] * b08 + a[7] * b06, a[1] * b08 - a[0] * b10 - a[3] * b06, a[12] * b04 - a[13] * b02 + a[15] * b00, a[9] * b02 - a[8] * b04 - a[11] * b00,
    a[5] * b07 - a[4] * b09 - a[6] * b06, a[0] * b09 - a[1] * b07 + a[2] * b06, a[13] * b01 - a[12] * b03 - a[14] * b00, a[8] * b03 - a[9] * b01 + a[10] * b00];
  for (let i = 0; i < 16; i++) o[i] = r[i] * d; return o;
}
/** rotation and position to matrix */
export function compose(o: M4, p: ArrayLike<number>, q: ArrayLike<number>, scale = 1): M4 {
  const [x, y, z, w] = [q[0], q[1], q[2], q[3]], x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
  o[0] = (1 - yy - zz) * scale; o[1] = (xy + wz) * scale; o[2] = (xz - wy) * scale; o[3] = 0; o[4] = (xy - wz) * scale; o[5] = (1 - xx - zz) * scale; o[6] = (yz + wx) * scale; o[7] = 0;
  o[8] = (xz + wy) * scale; o[9] = (yz - wx) * scale; o[10] = (1 - xx - yy) * scale; o[11] = 0; o[12] = p[0]; o[13] = p[1]; o[14] = p[2]; o[15] = 1; return o;
}
export function rotate(q: ArrayLike<number>, v: ArrayLike<number>, o: number[] = [0, 0, 0]): V3 {
  const [x, y, z, w] = [q[0], q[1], q[2], q[3]], tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
  const vx = v[0], vy = v[1], vz = v[2]; o[0] = vx + w * tx + y * tz - z * ty; o[1] = vy + w * ty + z * tx - x * tz; o[2] = vz + w * tz + x * ty - y * tx; return o as V3;
}
export const sub = (a: ArrayLike<number>, b: ArrayLike<number>): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a: ArrayLike<number>, b: ArrayLike<number>, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: ArrayLike<number>, b: ArrayLike<number>): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const length = (a: ArrayLike<number>) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: ArrayLike<number>): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix3 = (a: ArrayLike<number>, b: ArrayLike<number>, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export function quatMul(a: ArrayLike<number>, b: ArrayLike<number>): [number, number, number, number] {
  return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
}
export const quatAxis = (axis: ArrayLike<number>, angle: number): [number, number, number, number] => { const s = Math.sin(angle / 2); return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)]; };
export function quatSlerp(a: ArrayLike<number>, b: ArrayLike<number>, t: number): [number, number, number, number] {
  let c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (c < 0) { c = -c; s = -1; }
  let k0 = 1 - t, k1 = t; if (c < 0.9995) { const an = Math.acos(c), si = Math.sin(an); k0 = Math.sin((1 - t) * an) / si; k1 = Math.sin(t * an) / si; }
  const q: [number, number, number, number] = [a[0] * k0 + b[0] * k1 * s, a[1] * k0 + b[1] * k1 * s, a[2] * k0 + b[2] * k1 * s, a[3] * k0 + b[3] * k1 * s];
  const l = Math.hypot(...q); return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
}
/** camera basis (right, up, back as columns) to quaternion */
export function quatFromBasis(r: ArrayLike<number>, u: ArrayLike<number>, b: ArrayLike<number>): [number, number, number, number] {
  const m00 = r[0], m10 = r[1], m20 = r[2], m01 = u[0], m11 = u[1], m21 = u[2], m02 = b[0], m12 = b[1], m22 = b[2], t = m00 + m11 + m22;
  let q: [number, number, number, number];
  if (t > 0) { const s = 0.5 / Math.sqrt(t + 1); q = [(m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, 0.25 / s]; }
  else if (m00 > m11 && m00 > m22) { const s = 2 * Math.sqrt(1 + m00 - m11 - m22); q = [0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; }
  else if (m11 > m22) { const s = 2 * Math.sqrt(1 + m11 - m00 - m22); q = [(m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s]; }
  else { const s = 2 * Math.sqrt(1 + m22 - m00 - m11); q = [(m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s]; }
  return q;
}
