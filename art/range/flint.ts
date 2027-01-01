/** The rounded bits of the Plinth. The knots are drawn round the poles, including the crossings. */
import { type Press, type V, plus, mul, sub, steps } from './press.ts';

export const { PI, sin, cos, abs } = Math, tau = PI * 2;
const cross = ([a, b, c]: V, [d, e, f]: V): V => [b * f - c * e, c * d - a * f, a * e - b * d];
const unit = (a: V) => mul(a, 1 / (Math.hypot(...a) || 1));

export function pebble(p: Press, node: string, m: string, at: V, size: V, n = p.count(10, 7, 5), tilt = 0, shade = 1) {
  const a = sin(tilt), b = cos(tilt);
  const shape = (u: number, v: number, normal = false): V => {
    const x = sin(u) * cos(v) * (normal ? 1 / size[0] : size[0]), y = sin(v) * (normal ? 1 / size[1] : size[1]), z = cos(u) * cos(v) * (normal ? 1 / size[2] : size[2]);
    const d: V = [b * x - a * y, b * y + a * x, z];
    return normal ? d : plus(at, d);
  };
  p.skin(node, m, steps(n, 0, tau), steps(Math.max(3, Math.round(n / 2)), -1.5707, 1.5707), shape, (u, v) => shape(u, v, true), undefined, shade, true);
}

export function thread(p: Press, node: string, m: string, line: V[], r: number, pole: V, n = p.count(6, 4, 3), shade = 1, tips = false) {
  const rings = line.map((q, i) => {
    const axis = unit(sub(line[Math.min(line.length - 1, i + 1)], line[Math.max(0, i - 1)]));
    const a = unit(cross(axis, pole)), b = cross(axis, a);
    return (v: number) => plus(mul(a, cos(v)), b, sin(v));
  });
  const braid = m === 'cord' && !p.lod, length = [0];
  if (braid) for (let i = 1; i < line.length; i++)
    length.push(length[i-1] + Math.hypot(...sub(line[i], line[i-1])));
  p.skin(node, m, steps(n, 0, tau), line.map((_, i) => i), (u, i) =>
    plus(line[i], rings[i](u), r * (tips && (!i || i === line.length - 1) ? .1 : 1)), (u, i) => rings[i](u),
    braid ? (_, u, i) => [u / tau, length[i] / .18] : undefined, shade, true);
}

/** The first turn goes under the second. A last hitch round the two pulls them together. */
export function lash(p: Press, node: string, at: V, axis: V, u: V, radius: number, turns = 4) {
  const v = cross(axis, u), n = p.count(16, 10, 6), width = .016, side = radius + width * .7;
  if (p.lod === 2) {
    p.lathe(node, 'cord', at, axis, [[-.053, radius], [-.049, side + width], [.049, side + width], [.053, radius]], n);
    return;
  }
  const on = (h: number, a: number, r: number) => plus(plus(plus(at, axis, h), u, r * cos(a)), v, r * sin(a));
  thread(p, node, 'cord', steps(turns * n, 0, turns).map(t => on((t - turns / 2) * width * 1.82, tau * t, side + .002 * sin(tau * 3 * t))), width, axis, p.count(7, 4, 3));
  if (p.lod) return;
  thread(p, node, 'twine', steps(n, -1, 1).map(t => on(-.071 * t, 1.7 * t, side + .025)), .014, axis, 6);
  thread(p, node, 'cord', steps(n, -1, 1).map(t => on(.045 * t, .18 + t, side + .029 + .022 * cos(PI * t * .68))), .013, axis, 6);
  p.tube(node, 'twine', on(.036, -.15, side + .033), on(.085, -.42, side + .03), .012, 6, true);
}
