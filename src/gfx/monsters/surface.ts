/** Repeating colour and tangent-space relief for small areas. A tile is just 128 texels across, shared by all the pieces in that material. */
import type { Node } from '../glb.ts';
import { tau } from './kit.ts';

const area = 128, count = area * area;
export const textures = ['wood', 'fur', 'scales', 'rubber', 'fabric', 'matt', 'privet', 'torch'];
const cache = new Map<string, { w: number; h: number; px: Uint8Array; bump: Uint8Array }>();
export const tileSize = area;
const weave = (name: string) => name === 'wool' ? 'fur' : name;
export function tile(name: string) {
  name = weave(name);
  const found = cache.get(name);
  if (found || !textures.includes(name)) return found;
  const px = new Uint8Array(count * 4), bump = new Uint8Array(count * 4), relief = new Float32Array(count);
  for (let j = 0; j < area; j++) for (let i = 0; i < area; i++) {
    const q = j * area + i, x = i / area, y = j / area;
    const rnd = (Math.imul(q ^ (q << 9), 15485863) >>> 16) / 65536 - .5;
    let h = .34 + rnd * .36;
    if (name === 'wood') {
      const d = y + .021 * Math.sin(tau * x) * Math.cos(2 * tau * y) + .009 * Math.sin(tau * (x + 3 * y));
      h += .16 * Math.sin(15 * tau * d) + .1 * Math.sin(31 * tau * d);
    } else if (name === 'fur') {
      const d = x + .026 * Math.sin(tau * (y + x)) + .013 * Math.cos(tau * 3 * y);
      h += .172 * Math.cos(tau * (d * 43 + y)) + .18 * Math.sin(tau * 27 * d);
    } else if (name === 'scales') {
      const l = y * 8, u = (x * 8 + .5 * (Math.floor(l) % 2)) % 1 - .5;
      h = Math.min(1, Math.max(.02, 1.22 - u * u * 1.6 - (l % 1))) + .1 * rnd;
    } else if (name === 'privet') {
      // Overlapping pairs, a pale vein and the dark fold where a leaf slips under its neighbour.
      const row = y * 6, u = (x * 6 + .5 * (Math.floor(row) % 2)) % 1 - .5, v = row % 1 - .5;
      const spine = Math.abs(v + Math.abs(u) * .62 - .145);
      h = .19 + rnd * .26 + .76 * Math.max(0, 1 - 4 * u * u - 1.75 * spine) + .26 * Math.max(0, 1 - spine * 22);
    } else if (name === 'fabric' || name === 'torch') h += .16 * Math.sin(tau * x * 32) + .16 * Math.cos(tau * y * 32);
    relief[q] = h;
    px[q * 4] = px[q * 4 + 1] = px[q * 4 + 2] = Math.min(255, 163 + 119 * h);
    px[q * 4 + 3] = 255;
  }
  for (let q = 0; q < count; q++) {
    const h = relief[q], f = name === 'matt' ? 15 : name === 'rubber' ? 45 : 87;
    bump[q * 4] = 128 + f * (h - relief[q + 1 - (q % area === area - 1 ? area : 0)]);
    bump[q * 4 + 1] = 128 + f * (h - relief[(q + area) % count]);
    bump[q * 4 + 2] = 235 - 44 * h; bump[q * 4 + 3] = 255;
  }
  const out = { w: area, h: area, px, bump };
  cache.set(name, out); return out;
}
export function grain(nodes: Node[]) {
  for (const n of nodes) for (const p of n.parts) {
    if (!textures.includes(weave(p.material)) || !p.uv) continue;
    const f = p.material === 'wood' ? 1.4 : 3.15;
    for (let j = 0; j < p.position.length; j += 3) {
      const x = p.position[j], y = p.position[j + 1], z = p.position[j + 2], u = j / 3 * 2;
      p.uv[u] = f * (z + .714 * x); p.uv[u + 1] = f * (y + .142 * z - .11 * x);
    }
  }
}
