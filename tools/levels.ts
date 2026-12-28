/**
 * Chooses the smaller shapes of a car: which corners of the full one stay (src/gfx/levels.ts says how that is written down). What lies in assets/ as car_lod1.glb and car_lod2.glb only says how many
 * triangles each part may have: a door, a wheel, the glass, a lamp. The shape itself is better taken from the full one: nothing has moved, so shut lines, lettering and lamps stay where they are.
 */
import { MeshoptSimplifier } from 'meshoptimizer';
import type { Node, Part } from '../src/gfx/glb.ts';
import { levels } from '../src/gfx/levels.ts';

await MeshoptSimplifier.ready;
/** Whose smaller shapes were drawn anew instead of being a thinner copy of the full one, and travel as they are: from near the tank's tracks are a hundred links, from afar a belt */
export const REDRAWN = /^car\/fishtank\//;
/** What a change counts beside a metre out of place: which way the surface looks (the smallest shape is seen from 50 m, there half of it will do), its place in the picture, its dirt. With more, wheels get corners; with less, doors get dents of light */
const LOOKS = 0.1, PLACE = 0.5, DIRT = 0.1;
/** How far a wheel may be off, in metres, however many triangles that takes. The blocks on a tyre can use up all it may have, and the rubber under them is left with eight sides. With this no edge of a tyre is off by more than a point of a 4K screen from where the shapes come in, 16 m and 48 m (src/gfx/car.ts) */
const WHEEL = [0.004, 0.008];
/** older cars were given numbers behind the names of their parts */
const plain = (name: string) => name.replace(/\.\d{3}$/, ''), triangles = (parts: Part[]) => parts.reduce((a, p) => a + p.index.length / 3, 0);
/** who shares triangles: all that belongs to a door, but every lamp has its own. It is so small that it would go out first, and at night it is all one sees of a car */
const purse = (n: Node, p: Part) => plain(n.name) + (p.material.startsWith('lamp_') ? ' ' + p.material : '');
/** how many triangles each part of a shape has */
export function budget(nodes: Node[]): Map<string, number> { const m = new Map<string, number>(); for (const n of nodes) for (const p of n.parts) m.set(purse(n, p), (m.get(purse(n, p)) ?? 0) + p.index.length / 3); return m; }

/** Between corners that lie far apart a new triangle may end up with its back to the outside, which shows as a dark slit in the paint: it is turned round. Those the full shape has like that stay as they are */
export function outward({ index, position: p, normal }: Part, pick: Uint32Array): Uint32Array {
  const n = p.length / 3, key = (a: number, b: number, c: number) => a < b && a < c ? (a * n + b) * n + c : b < c ? (b * n + c) * n + a : (c * n + a) * n + b, known = new Set<number>(), out = pick.slice(); for (let i = 0; i < index.length; i += 3) known.add(key(index[i], index[i + 1], index[i + 2]));
  for (let i = 0; i < out.length; i += 3) {
    const [a, b, c] = [out[i], out[i + 1], out[i + 2]], u = [0, 1, 2].map(k => p[b * 3 + k] - p[a * 3 + k]), v = [0, 1, 2].map(k => p[c * 3 + k] - p[a * 3 + k]), looks = (k: number) => normal[a * 3 + k] + normal[b * 3 + k] + normal[c * 3 + k];
    if ((u[1] * v[2] - u[2] * v[1]) * looks(0) + (u[2] * v[0] - u[0] * v[2]) * looks(1) + (u[0] * v[1] - u[1] * v[0]) * looks(2) < 0 && !known.has(key(a, b, c))) { out[i + 1] = c; out[i + 2] = b; }
  }
  return out;
}

/** the corners of these parts of the car that stay, so that it has at most `most` triangles, or more if it would be off by more than `limit`; one error for all its materials, or its paint would be finer than its rubber */
function thin(parts: Part[], most: number, looks: number, limit = Infinity): Uint32Array[] {
  if (!most) return parts.map(() => new Uint32Array(0)); if (triangles(parts) <= most) return parts.map(p => p.index);
  const ready = parts.map(p => {
    const n = p.position.length / 3, weights = [looks, looks, looks, ...p.uv ? [PLACE, PLACE] : [], ...p.color ? [DIRT, DIRT, DIRT] : []], k = weights.length, all = new Float32Array(n * k);
    for (let i = 0, o = 0; i < n; i++) { for (let j = 0; j < 3; j++) all[o++] = p.normal[i * 3 + j]!; if (p.uv) for (let j = 0; j < 2; j++) all[o++] = p.uv[i * 2 + j]!; if (p.color) for (let j = 0; j < 3; j++) all[o++] = p.color[i * 4 + j]! / 255; }
    return { all, k, weights };
  });
  // Permissive: a corner may leave the edge between two sheets of a picture. Without it a wheel cannot lose its tread and gets eight sides instead
  const at = (error: number) => parts.map((p, i) => MeshoptSimplifier.simplifyWithAttributes(p.index, p.position, 3, ready[i]!.all, ready[i]!.k, ready[i]!.weights, null, 0, error, ['ErrorAbsolute', 'Prune', 'Permissive'])[0]);
  let lo = 5e-5, hi = 0.5, best = at(hi); for (let i = 0; i < 12; i++) { const mid = Math.sqrt(lo * hi), r = at(mid); if (r.reduce((a, x) => a + x.length / 3, 0) <= most) { best = r; hi = mid; } else lo = mid; }
  return (hi > limit ? at(limit) : best).map((pick, i) => outward(parts[i]!, pick));
}

/** the smaller shapes of a car, each made out of the one before with as many triangles as `budgets` allows every part, and what puts them behind the full one */
export function choose(full: Node[], budgets: Map<string, number>[]): { shapes: Node[][]; behind: (full: Uint8Array) => Uint8Array<ArrayBuffer> } {
  const out = levels(), shapes: Node[][] = []; let last = full;
  budgets.forEach((b, i) => {
    const picks = new Map<Part, Uint32Array>(); for (const n of last) for (const [who, parts] of Map.groupBy(n.parts, p => purse(n, p))) thin(parts, b.get(who) ?? 0, i ? LOOKS / 2 : LOOKS, n.name.startsWith('wheel_') ? WHEEL[i] : undefined).forEach((pick, k) => picks.set(parts[k]!, pick));
    last = out.add(last, last.flatMap(n => n.parts.map(p => picks.get(p)!))); shapes.push(last);
  });
  return { shapes, behind: out.behind };
}
