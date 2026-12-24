import type { Node, Part } from './glb.ts';

/**
 * Models as small as they get without anybody seeing it: positions in 65535 steps across each part, normals in 16-bit
 * octahedral form, every number stored as the difference to the one before, high and low bytes apart, so that deflate finds
 * much more to squeeze. A 14.6 MB car becomes about 3 MB. `packNodes` runs in the build, `unpackNodes` in the game.
 *
 * Layout: u32 length of the header, header as JSON, then for each part: positions, normals, uv, colours, triangles.
 */
interface Head { nodes: { n: string; t: number[]; r: number[]; p: number; q: number[] }[]; parts: { m: string; v: number; i: number; lo: number[]; hi: number[]; uv: number[] | null; c: boolean; b: number }[] }

/** shuffles vertices and triangles into the order the graphics card likes best; meshoptimizer's reorderMesh, given by the build */
export type Reorder = (index: Uint32Array) => [Uint32Array, number];
const NONE = 0xffffffff;

export function packNodes(nodes: Node[], reorder?: Reorder): Uint8Array<ArrayBuffer> {
  const head: Head = { nodes: [], parts: [] }, out: Uint8Array[] = [];
  /** one number per vertex: low bytes of all differences, then the high bytes */
  const stream = (n: number, at: (i: number) => number, bytes: 1 | 2) => {
    const a = new Uint8Array(n * bytes); let last = 0;
    for (let i = 0; i < n; i++) {
      const v = at(i); if (bytes === 2) { const d = ((v - last) << 16) >> 16, z = ((d << 1) ^ (d >> 31)) & 0xffff; a[i] = z & 255; a[n + i] = z >> 8; } else a[i] = (v - last) & 255;
      last = v;
    }
    out.push(a);
  };
  for (const node of nodes) {
    const list: number[] = [];
    for (const raw of node.parts) {
      if (!raw.index.length) continue;
      const index = raw.index.slice(), [remap, n] = reorder ? reorder(index) : [Uint32Array.from({ length: raw.position.length / 3 }, (_, i) => i), raw.position.length / 3], from = new Uint32Array(n);
      remap.forEach((to, i) => { if (to !== NONE) from[to] = i; });
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], uv = raw.uv ? [1e9, 1e9, -1e9, -1e9] : null;
      for (const i of from) { for (let k = 0; k < 3; k++) { const v = raw.position[i * 3 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } if (uv) for (let k = 0; k < 2; k++) { const v = raw.uv![i * 2 + k]; if (v < uv[k]) uv[k] = v; if (v > uv[k + 2]) uv[k + 2] = v; } }
      const step = (v: number, a: number, b: number) => b > a ? Math.round((v - a) / (b - a) * 65535) : 0;
      for (let k = 0; k < 3; k++) stream(n, i => step(raw.position[from[i] * 3 + k], lo[k], hi[k]), 2);
      for (let k = 0; k < 2; k++) stream(n, i => {
        const o = from[i] * 3, x = raw.normal[o], y = raw.normal[o + 1], z = raw.normal[o + 2], s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let a = x / s, b = y / s;
        if (z < 0) { const c = (1 - Math.abs(b)) * (a >= 0 ? 1 : -1); b = (1 - Math.abs(a)) * (b >= 0 ? 1 : -1); a = c; }
        return Math.round(((k ? b : a) * 0.5 + 0.5) * 65534); // an even number of steps, so that straight up stays straight up
      }, 2);
      if (uv) for (let k = 0; k < 2; k++) stream(n, i => step(raw.uv![from[i] * 2 + k], uv[k], uv[k + 2]), 2);
      if (raw.color) for (let k = 0; k < 4; k++) stream(n, i => raw.color![from[i] * 4 + k], 1);
      // triangles: how far below the highest vertex seen so far; a new vertex is simply 0
      const code: number[] = []; let top = 0;
      for (const v of index) { let d = top - v; if (d < 0) throw new Error('vertices are not in the order of their first use'); if (v === top) top++; do { code.push(d > 127 ? (d & 127) | 128 : d); d >>>= 7; } while (d); }
      out.push(Uint8Array.from(code)); list.push(head.parts.length); head.parts.push({ m: raw.material, v: n, i: index.length, lo, hi, uv, c: !!raw.color, b: code.length });
    }
    head.nodes.push({ n: node.name, t: node.translation, r: node.rotation, p: node.parent, q: list });
  }
  const text = new TextEncoder().encode(JSON.stringify(head)), all = new Uint8Array(4 + text.length + out.reduce((a, b) => a + b.length, 0)); new DataView(all.buffer).setUint32(0, text.length, true); all.set(text, 4);
  let o = 4 + text.length; for (const a of out) { all.set(a, o); o += a.length; } return all;
}

export function unpackNodes(data: Uint8Array): Node[] {
  const n = new DataView(data.buffer, data.byteOffset).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(data.subarray(4, 4 + n))) as Head; let o = 4 + n;
  /** the k-th of `size` numbers of every vertex */
  const numbers = (count: number, into: Float32Array, k: number, size: number, base: number, scale: number) => { const high = o + count; for (let i = 0, last = 0, at = k; i < count; i++, at += size) { const z = data[o + i] | data[high + i] << 8; last = (last + ((z >>> 1) ^ -(z & 1))) & 0xffff; into[at] = base + last * scale; } o += count * 2; };
  const parts = head.parts.map((p): Part => {
    const position = new Float32Array(p.v * 3), normal = new Float32Array(p.v * 3), uv = p.uv ? new Float32Array(p.v * 2) : null, color = p.c ? new Uint8Array(p.v * 4) : null, index = new Uint32Array(p.i);
    for (let k = 0; k < 3; k++) numbers(p.v, position, k, 3, p.lo[k], (p.hi[k] - p.lo[k]) / 65535);
    for (let k = 0; k < 2; k++) numbers(p.v, normal, k, 3, -1, 2 / 65534);
    for (let i = 0; i < normal.length; i += 3) { let x = normal[i], y = normal[i + 1]; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const a = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = a; } const l = 1 / Math.sqrt(x * x + y * y + z * z); normal[i] = x * l; normal[i + 1] = y * l; normal[i + 2] = z * l; }
    if (uv) for (let k = 0; k < 2; k++) numbers(p.v, uv, k, 2, p.uv![k], (p.uv![k + 2] - p.uv![k]) / 65535);
    if (color) for (let k = 0; k < 4; k++) { for (let i = 0, last = 0; i < p.v; i++) color[i * 4 + k] = last = (last + data[o + i]) & 255; o += p.v; }
    for (let i = 0, top = 0, at = o; i < p.i; i++) { let d = 0, shift = 0, b: number; do { b = data[at++]; d |= (b & 127) << shift; shift += 7; } while (b > 127); const v = top - d; if (!d) top++; index[i] = v; }
    o += p.b; return { material: p.m, position, normal, uv, color, index };
  });
  return head.nodes.map(q => ({ name: q.n, translation: q.t as Node['translation'], rotation: q.r as Node['rotation'], parent: q.p, parts: q.q.map(i => parts[i]) }));
}
