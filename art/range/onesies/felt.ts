/** Soft pieces shared by the stuffed hoods. */
import { type Press, type V, plus, mul, sub, steps, Z } from '../press.ts';

export { sides } from '../motorcycle.ts';
export const hood = 'crew_pig_head', coat = 'crew_pig_chest';
export const dye = (base: V, roughness = .87) => ({ base, roughness });
const { cos, sin, PI } = Math;

export function pad(p: Press, node: string, cloth: string, at: V, w: number, h = w, d = w, n = p.count(8, 6, 4)) {
  const shape = (u: number, v: number): V => [cos(u) * cos(v), sin(v), sin(u) * cos(v)];
  p.skin(node, cloth, steps(n, 0, 2 * PI), steps(Math.max(2, n / 2), -1.569, 1.569),
    (u, v) => { const [x, y, z] = shape(u, v); return plus(at, [x * w, y * h, z * d]); },
    (u, v) => { const [x, y, z] = shape(u, v); return [x / w, y / h, z / d]; }, undefined, 1, true);
}

const cross = ([a, b, c]: V, [x, y, z]: V): V => [b * z - c * y, c * x - a * z, a * y - b * x];
const unit = (a: V) => mul(a, 1 / Math.hypot(...a));
export type Station = [number, number, number, number];
/** Curved horn, lock or tail. The fourth number is the radius at that stitch. */
export function taper(p: Press, node: string, cloth: string, line: Station[], n = p.count(8, 5, 4), guide = Z) {
  const path = line.map(([x, y, z]): V => [x, y, z]);
  const rings = line.map(([, , , r], i) => {
    const a = Math.max(i - 1, 0), b = Math.min(i + 1, line.length - 1), t = sub(path[b], path[a]), axis = unit(t);
    const x = unit(cross(axis, guide)), y = cross(axis, x);
    return { r, x, y, slope: mul(axis, (line[a][3] - line[b][3]) / Math.hypot(...t)) };
  });
  const radial = (u: number, i: number) => plus(mul(rings[i].x, cos(u)), rings[i].y, sin(u));
  p.skin(node, cloth, steps(n, 0, 2 * PI), path.map((_, i) => i), (u, i) => plus(path[i], radial(u, i), rings[i].r),
    (u, i) => plus(radial(u, i), rings[i].slope), undefined, 1, true);
}
