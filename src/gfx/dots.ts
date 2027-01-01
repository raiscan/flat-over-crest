/** The black spots of the Ladybird: one for every final somebody has won in it. Where they sit is found on the car itself: from outside straight at the paint, always in pairs, the largest first. */
import type { Node } from './glb.ts';

export const MOST_DOTS = 12;
/** seen from above (x, z), from the side (y, z) or from behind (x, y), and how large, metres */
const LOOK: readonly (readonly [from: 'top' | 'side' | 'tail', a: number, b: number, r: number])[] = [['top', 0.3, 0.3, 0.17], ['side', 0.74, 1.2, 0.15], ['top', 0.24, -1.15, 0.14], ['side', 0.76, -1.22, 0.12], ['tail', 0.67, 0.78, 0.11], ['top', 0.27, 0.78, 0.12]];

/** Aim at painted panels only. Light clusters and the open lid leave a gap between the rear wings. */
export function spotsOnPaint(nodes: readonly Node[]) {
  let n = 0;
  for (const node of nodes) for (const part of node.parts) if (part.material === 'paint') n += part.index.length;
  const hull = new Float32Array(n * 3);
  let at = 0;
  for (const node of nodes) for (const part of node.parts) if (part.material === 'paint')
    for (const i of part.index) for (let k = 0; k < 3; k++) hull[at++] = node.translation[k] + part.position[3 * i + k];
  return dotsOn(hull);
}

/** `hull`: triangles in car space, nine numbers each. Returns x, y, z and radius of every spot, in the order in which they come; radius 0: there is no paint at that place */
export function dotsOn(hull: Float32Array): Float32Array<ArrayBuffer> {
  const out = new Float32Array(MOST_DOTS * 4); let n = 0;
  for (const [from, a, b, r] of LOOK) for (const side of [1, -1]) {
    const o = from === 'top' ? [a * side, 9, b] : from === 'side' ? [9 * side, a, b] : [a * side, b, 9], d = from === 'top' ? [0, -1, 0] : from === 'side' ? [-side, 0, 0] : [0, 0, -1]; let near = Infinity;
    for (let i = 0; i < hull.length; i += 9) { const t = hit(hull, i, o, d); if (t < near) near = t; }
    if (near < 9) out.set([o[0]! + d[0]! * near, o[1]! + d[1]! * near, o[2]! + d[2]! * near, r], n * 4); n++;
  }
  return out;
}
/** how far along the ray this triangle is; Infinity: beside it */
function hit(t: Float32Array, i: number, o: readonly number[], d: readonly number[]): number {
  const ax = t[i]!, ay = t[i + 1]!, az = t[i + 2]!, ux = t[i + 3]! - ax, uy = t[i + 4]! - ay, uz = t[i + 5]! - az, vx = t[i + 6]! - ax, vy = t[i + 7]! - ay, vz = t[i + 8]! - az;
  const px = d[1]! * vz - d[2]! * vy, py = d[2]! * vx - d[0]! * vz, pz = d[0]! * vy - d[1]! * vx, det = ux * px + uy * py + uz * pz; if (Math.abs(det) < 1e-9) return Infinity;
  const sx = o[0]! - ax, sy = o[1]! - ay, sz = o[2]! - az, u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) return Infinity;
  const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (d[0]! * qx + d[1]! * qy + d[2]! * qz) / det; if (v < 0 || u + v > 1) return Infinity;
  const far = (vx * qx + vy * qy + vz * qz) / det; return far > 0 ? far : Infinity;
}
