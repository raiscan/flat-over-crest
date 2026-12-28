/**
 * Chooses the smaller shapes of a car: which corners of the full one stay (src/gfx/levels.ts says how that is written down). What lies in assets/ as car_lod1.glb and car_lod2.glb only says how many
 * triangles each part has at least: a door, a wheel, the glass, a lamp. The shape itself is better taken from the full one: nothing has moved, so shut lines, lettering and lamps stay where they are.
 * A part gets more if it would be off by more than one could see, or show something the full one hides.
 */
import { MeshoptSimplifier } from 'meshoptimizer';
import type { Node, Part } from '../src/gfx/glb.ts';
import { levels } from '../src/gfx/levels.ts';

await MeshoptSimplifier.ready;
/** Whose smaller shapes were drawn anew instead of being a thinner copy of the full one, and travel as they are: from near the tank's tracks are a hundred links, from afar a belt */
export const REDRAWN = /^car\/fishtank\//;
/** What a change counts beside a metre out of place: which way the surface looks (the smallest shape is seen from 50 m, there half of it will do), its place in the picture, its dirt. With more, wheels get corners; with less, doors get dents of light */
const LOOKS = 0.1, PLACE = 0.5, DIRT = 0.1;
/** How far anything may be off, in metres, however many triangles that takes: half a point of a 4K screen from where the shapes come in, 16 m and 48 m (src/gfx/car.ts), where a metre has so many points. The blocks on a tyre can use up all it may have, and the rubber under them would be left with eight sides */
const OFF = [0.004, 0.008], FINE = [135, 45];
/** older cars were given numbers behind the names of their parts */
const plain = (name: string) => name.replace(/\.\d{3}$/, ''), triangles = (parts: Part[]) => parts.reduce((a, p) => a + p.index.length / 3, 0);
/** The spokes of a motorbike, which hang beside the wheel with its tyre. Each is thinner than anything one could see, and all of them together fill the wheel: they stay as they are, or a hub floats in an empty ring */
const spokes = (n: Node, p: Part) => p.material === 'metal_bright' && /^wheel_/.test(n.name) && !n.parts.some(q => q.material === 'tyre');
/** who shares triangles: all that belongs to a door, but every lamp has its own, and so has a fire. It is so small that it would go out first, and at night it is all one sees of a car */
const purse = (n: Node, p: Part) => plain(n.name) + (/^(lamp_|ember$)/.test(p.material) || spokes(n, p) ? ' ' + p.material : '');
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

/** Thins these parts of the car out until they have at most `most` triangles, or more if they would be off by more than `off`. One error for all its materials, or its paint would be finer than its rubber. What comes back does it as often as wanted, and some corners can stay in any case: gives the triangles that are left */
function thin(parts: Part[], most: number, looks: number, off: number): (keep: Uint8Array[]) => Uint32Array[] {
  if (!most) return () => parts.map(() => new Uint32Array(0)); if (triangles(parts) <= most) return () => parts.map(p => p.index);
  const ready = parts.map(p => {
    const n = p.position.length / 3, weights = [looks, looks, looks, ...p.uv ? [PLACE, PLACE] : [], ...p.color ? [DIRT, DIRT, DIRT] : []], k = weights.length, all = new Float32Array(n * k);
    for (let i = 0, o = 0; i < n; i++) { for (let j = 0; j < 3; j++) all[o++] = p.normal[i * 3 + j]!; if (p.uv) for (let j = 0; j < 2; j++) all[o++] = p.uv[i * 2 + j]!; if (p.color) for (let j = 0; j < 3; j++) all[o++] = p.color[i * 4 + j]! / 255; }
    return { all, k, weights };
  });
  // Permissive: a corner may leave the edge between two sheets of a picture. Without it a wheel cannot lose its tread and gets eight sides instead
  const at = (error: number, keep?: Uint8Array[]) => parts.map((p, i) => MeshoptSimplifier.simplifyWithAttributes(p.index, p.position, 3, ready[i]!.all, ready[i]!.k, ready[i]!.weights, keep?.[i] ?? null, 0, error, ['ErrorAbsolute', 'Prune', 'Permissive'])[0]), many = (error: number) => at(error).reduce((a, x) => a + x.length / 3, 0);
  let lo = 5e-5, hi = off; if (many(hi) < most) for (let i = 0; i < 12; i++) { const mid = Math.sqrt(lo * hi); if (many(mid) <= most) hi = mid; else lo = mid; }
  return keep => at(hi, keep).map((pick, i) => outward(parts[i]!, pick));
}

type Drawn = Pick<Part, 'material' | 'position' | 'index'>;
/** from where a part is looked at: along the edges of a dice and through its corners */
const SIDES = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 1], [1, 1, -1], [1, -1, 1], [-1, 1, 1]].flatMap(v => [v, v.map(x => -x)]).map(v => {
  const d = v.map(x => x / Math.hypot(...v)), l = Math.hypot(d[0]!, d[2]!), u = l < 0.01 ? [1, 0, 0] : [d[2]! / l, 0, -d[0]! / l]; return [u, [d[1]! * u[2]! - d[2]! * u[1]!, d[2]! * u[0]! - d[0]! * u[2]!, d[0]! * u[1]! - d[1]! * u[0]!], d];
});
/** Where a smaller shape shows what the full one doesn't: a dark lining a few millimetres under the paint comes through between corners that lie far apart, a thin mudguard gets holes. Both are drawn from all sides as large as on the screen, `fine` points a metre. A place counts from two by two points on, and only if the full shape doesn't show the same one point further */
export function through(full: Drawn[], small: Drawn[], fine: number): number[][] {
  const names = [...new Set(full.map(p => p.material))], found: number[][] = []; if (!names.length) return found;
  for (const side of SIDES) {
    const flat = (parts: Drawn[]) => parts.map(({ position: p }) => { const out = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) out[i + k] = (p[i]! * side[k]![0]! + p[i + 1]! * side[k]![1]! + p[i + 2]! * side[k]![2]!) * fine; return out; }), F = flat(full), S = flat(small);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of F) for (let i = 0; i < p.length; i += 3) { x0 = Math.min(x0, p[i]!); x1 = Math.max(x1, p[i]!); y0 = Math.min(y0, p[i + 1]!); y1 = Math.max(y1, p[i + 1]!); }
    x0 = Math.floor(x0) - 2; y0 = Math.floor(y0) - 2; const w = Math.ceil(x1) + 3 - x0, h = Math.ceil(y1) + 3 - y0;
    const draw = (parts: Drawn[], at: Float32Array[]) => {
      const who = new Int16Array(w * h).fill(-1), near = new Float32Array(w * h).fill(-Infinity);
      parts.forEach(({ material, index }, n) => { if (material === 'glass') return; const p = at[n]!, id = names.indexOf(material); for (let t = 0; t < index.length; t += 3) {
        const i = index[t]! * 3, j = index[t + 1]! * 3, k = index[t + 2]! * 3, ax = p[i]! - x0, ay = p[i + 1]! - y0, bx = p[j]! - x0, by = p[j + 1]! - y0, cx = p[k]! - x0, cy = p[k + 1]! - y0, all = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(all) < 1e-9) continue;
        for (let y = Math.ceil(Math.min(ay, by, cy)), Y = Math.max(ay, by, cy); y <= Y; y++) for (let x = Math.ceil(Math.min(ax, bx, cx)), X = Math.max(ax, bx, cx); x <= X; x++) {
          const a = ((bx - x) * (cy - y) - (cx - x) * (by - y)) / all, b = ((cx - x) * (ay - y) - (ax - x) * (cy - y)) / all, c = 1 - a - b; if (a < 0 || b < 0 || c < 0) continue;
          const z = a * p[i + 2]! + b * p[j + 2]! + c * p[k + 2]!, o = y * w + x; if (z > near[o]!) { near[o] = z; who[o] = id; }
        }
      } });
      return { who, near };
    };
    const a = draw(full, F), b = draw(small, S), bad = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, m = b.who[i]!; if (a.who[i] === m) continue; let known = false; for (let k = 0; k < 9 && !known; k++) known = a.who[i + (k % 3 - 1) + (Math.floor(k / 3) - 1) * w] === m; if (known) continue; bad[i] = 1;
      if (bad[i - 1] && bad[i - w] && bad[i - w - 1]) for (const z of new Set([a.near[i]!, b.near[i]!])) if (z > -Infinity) found.push([0, 1, 2].map(k => ((x + x0) * side[0]![k]! + (y + y0) * side[1]![k]! + z * side[2]![k]!) / fine));
    }
  }
  return found;
}
/** all corners less than a step or two from one of these places stay */
function hold(keep: Map<Part, Uint8Array>, places: number[][], step: number): void {
  const key = (x: number, y: number, z: number) => (x * 4001 + y) * 4001 + z, near = new Set<number>(); for (const p of places) { const [x, y, z] = p.map(v => Math.round(v / step)) as [number, number, number]; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) near.add(key(x + i, y + j, z + k)); }
  for (const [{ position: p }, stays] of keep) for (let i = 0; i < p.length; i += 3) if (near.has(key(Math.round(p[i]! / step), Math.round(p[i + 1]! / step), Math.round(p[i + 2]! / step)))) stays[i / 3] = 1;
}

/** the smaller shapes of a car, each made out of the one before with about as many triangles as `budgets` says for every part, and what puts them behind the full one */
export function choose(full: Node[], budgets: Map<string, number>[]): { shapes: Node[][]; behind: (full: Uint8Array) => Uint8Array<ArrayBuffer> } {
  const out = levels(), shapes: Node[][] = []; let last = full;
  budgets.forEach((b, i) => {
    const picks = new Map<Part, Uint32Array>();
    last.forEach((n, at) => {
      const purses = [...Map.groupBy(n.parts, p => purse(n, p))].map(([who, parts]) => ({ parts, left: spokes(n, parts[0]!) && b.get(who) ? () => parts.map(p => p.index) : thin(parts, b.get(who) ?? 0, i ? LOOKS / 2 : LOOKS, OFF[i]!) }));
      const keep = new Map(n.parts.map(p => [p, new Uint8Array(p.position.length / 3)])), whole = full[at]!.parts.filter(p => b.get(purse(n, p)));
      // a corner that stays lets another one go, so it is looked at again, and further round about each time: some plates have their corners far away
      for (let round = 0, places: number[][]; round < 6; round++) {
        for (const { parts, left } of purses) left(parts.map(p => keep.get(p)!)).forEach((pick, k) => picks.set(parts[k]!, pick));
        places = through(whole, n.parts.map(p => ({ ...p, index: picks.get(p)! })), FINE[i]!); if (!places.length) break; hold(keep, places, 3 * 2 ** round / FINE[i]!);
      }
    });
    last = out.add(last, last.flatMap(n => n.parts.map(p => picks.get(p)!))); shapes.push(last);
  });
  return { shapes, behind: out.behind };
}
