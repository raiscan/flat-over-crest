/** Felt shapes sewn round a line of stuffing. Distances in the local frame of the limb. */
import { type Press, type V, plus, mul, sub, Z } from '../press.ts';

export const head = 'crew_pig_head', chest = 'crew_pig_chest';
export const dye = (base: V, roughness = .84, metallic = 0) => ({ base, roughness, metallic });
const { cos, sin, PI } = Math;
const cross = ([a, b, c]: V, [d, e, f]: V): V => [b * f - c * e, c * d - a * f, a * e - b * d];
const unit = (v: V) => mul(v, 1 / Math.hypot(...v));

export function puff(p: Press, name: string, m: string, at: V, r: V, n = p.count(12, 8, 6)) {
  const sphere = (u: number, v: number): V => {
    const a = u * 2 * PI, b = (v - .5) * 3.14;
    return [cos(b) * sin(a), sin(b), cos(b) * cos(a)];
  };
  p.skin(name, m, n, Math.ceil(n / 2), (u, v) => {
    const [x, y, z] = sphere(u, v);
    return plus(at, [x * r[0], y * r[1], z * r[2]]);
  }, (u, v) => {
    const [x, y, z] = sphere(u, v);
    return [x / r[0], y / r[1], z / r[2]];
  }, undefined, 1, true);
}

// Cross-sections give centre, half width and half thickness. The last axis points out of the broad face.
export type Row = [number, number, number, number, number?];
export function curl(p: Press, name: string, m: string | string[], rows: Row[], face = Z, n = p.count(10, 6, 4)) {
  const pts = rows.map(([x, y, z]): V => [x, y, z]);
  const frames = pts.map((_, i) => {
    const along = unit(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(0, i - 1)]));
    const across = unit(cross(along, face));
    return [across, cross(across, along)];
  });
  const ring = (u: number, i: number, tangent = false) => {
    const [x, y] = frames[i], w = rows[i][3], d = rows[i][4] ?? w, a = u * 2 * PI;
    return plus(mul(x, w * (tangent ? -sin(a) : cos(a))), y, d * (tangent ? cos(a) : sin(a)));
  };
  const point = (u: number, i: number) => plus(pts[i], ring(u, i));
  const normal = (u: number, i: number) => cross(sub(point(u, Math.min(i + 1, pts.length - 1)), point(u, Math.max(0, i - 1))), ring(u, i, true));
  const all = rows.map((_, i) => i);
  if (typeof m === 'string') p.skin(name, m, n, all, point, normal, undefined, 1, true);
  else for (let i = 0; i < rows.length - 1; i++) p.skin(name, m[i], n, [i, i + 1], point, normal, undefined, 1, true);
}
