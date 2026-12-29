/** The gravel tyre carries two rows of blocks, as drawn in art/range/quad.ts. On snow two studs go into each block. */
import type { CarSpec } from '../contracts.ts';
import { ring, roadTyre, Shape, type At, type V3 } from './farmtyres.ts';
import type { Node, Part } from './glb.ts';

function studs(r: number, w: number, level: number): Part[] {
  if (level > 1) return []; // the farthest shape has no blocks
  const pin = new Shape('steel_worn'), count = level ? 4 : 6;
  for (let j = 0; j < 24; j++) for (const k of [-1, 1]) {
    const a = (j + k * .14) * Math.PI / 12, c = Math.cos(a), s = Math.sin(a), out: V3 = [0, c, s];
    for (const d of [-.2, .2]) {
      const x = (k * .43 + .94 * d) * w, along = k * .34 * d * w, at = (u: number, v: number, h: number): V3 => [x + u, c * h - s * (along + v), s * h + c * (along + v)];
      const cap = Array.from({ length: count }, (_, i) => {
        const b = i * 2 * Math.PI / count, u = Math.cos(b), v = Math.sin(b), top = at(u * .0045, v * .0045, .9955 * r + .005), face = pin.add(top, out, 0, 0, 250, 25);
        if (!level) { const n: V3 = [u, -s * v, c * v]; pin.add(top, n, 0, 0, 215, 30); pin.add(at(u * .005, v * .005, .994 * r), n, 0, 0, 115, 70); }
        return face;
      });
      for (let i = 2; i < count; i++) pin.tri(cap[0]!, cap[i - 1]!, cap[i]!);
      if (!level) cap.forEach((p, i) => { const q = cap[(i + 1) % count]!; pin.quad(p + 1, q + 1, q + 2, p + 2); });
    }
  }
  return [pin.part];
}

/** Same order as the tractor (PIECE_OF), with studs in place of chains. The two back axles of the six take the same wide tyres. */
export function quadTyres(wheels: Node[], spec: CarSpec, level: number): Node[][] {
  const groups: Node[][] = [[], [], [], [], [], []];
  for (const wheel of wheels) {
    const [r, w] = wheel.name[6] !== 'F' && spec.rear || [spec.radius, spec.tyre], side = wheel.name[7] === 'L' ? -1 : 1;
    const wall: [At, At] = [[.85 * r, .906 * w], [.89 * r, .837 * w]], flat: [At, At] = [[.85 * r, .948 * w], [.89 * r, .964 * w]];
    // Turn the lettering the same way as on the original, and keep the same rolling radius right out to the shoulders.
    const road = roadTyre({ road: [[.5 * r, w], [.68 * r, w], [.83 * r, .94 * w], [.92 * r, .976 * w], [.976 * r, .947 * w], [r, .844 * w], [r, 0]], v: [0, 1 / 9, 2 / 9], grooves: [0, w * .46], groove: [.005, .008] }, -side, level);
    const all = [[ring('ring_road', flat, side, level)], road, [ring('ring_gravel', wall, side, level)], wheel.parts.filter(p => p.material === 'tyre'), studs(r, w, level), [ring('ring_snow', wall, side, level)]];
    all.forEach((parts, i) => groups[i]!.push({ ...wheel, parts }));
  }
  return groups;
}
