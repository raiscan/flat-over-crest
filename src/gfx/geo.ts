import type { Node, Part } from './glb.ts';

/**
 * Models as small as they get without anybody seeing it. `packNodes` runs in the build, `unpackNodes` in the game (in a worker). What is kept: positions in steps of `step` metres,
 * places in the picture in steps of 1/8192 of it, directions as two numbers of `bits` bits (octahedral). What makes it small is guessing: a triangle leans on an edge of one that came just before
 * it, its new corner is expected opposite to that one's, a direction is expected to be that of the triangles around it, and only the difference is written down. Equal kinds of numbers of the whole
 * model stand together, low and high bytes apart, so that deflate finds much more to squeeze. A 14.6 MB car becomes about 1.1 MB.
 *
 * Layout: u32 length of the header, header as JSON, one byte per triangle, loose numbers, then per corner: x, y, z, direction (2), picture (2) with two bytes each, colour (4) with one.
 */
interface Head { step: number; bits: number; /** colours come in this many shades, close together in the dark, where the eye tells them apart and lamps and dials multiply them; 255 = exact */ tint: number; loose: number; nodes: { n: string; t: number[]; r: number[]; p: number; q: number[] }[]; parts: { m: string; v: number; i: number; /** steps are 2^s times as wide */ s: number; lo: number[]; uv: number[] | null; c: boolean; /** directions are guessed from the triangles, not from the corner before */ g: boolean }[] }

/** shuffles vertices and triangles into the order the graphics card likes best; meshoptimizer's reorderMesh, given by the build */
export type Reorder = (index: Uint32Array) => [Uint32Array, number];
const NONE = 0xffffffff, UV = 1 / 8192, sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

/** a direction as two numbers from 0 to `top` (even, so that straight up stays straight up); written so that every browser gets exactly the same */
function octa(x: number, y: number, z: number, top: number, into: Int32Array | Uint16Array, at: number): void {
  const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let a = x / s, b = y / s;
  if (z < 0) { const c = (1 - Math.abs(b)) * (a >= 0 ? 1 : -1); b = (1 - Math.abs(a)) * (b >= 0 ? 1 : -1); a = c; }
  into[at] = Math.floor((a * 0.5 + 0.5) * top + 0.5); into[at + 1] = Math.floor((b * 0.5 + 0.5) * top + 0.5);
}
/** the directions the triangles themselves suggest: large ones count more */
function facing(q: Uint16Array, index: Uint32Array, n: number): Float64Array {
  const out = new Float64Array(n * 3);
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3, A = index[i] * 5, B = index[i + 1] * 5, C = index[i + 2] * 5, x = q[A], y = q[A + 1], z = q[A + 2];
    const ux = q[B] - x, uy = q[B + 1] - y, uz = q[B + 2] - z, vx = q[C] - x, vy = q[C + 1] - y, vz = q[C + 2] - z, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    out[a] += nx; out[a + 1] += ny; out[a + 2] += nz; out[b] += nx; out[b + 1] += ny; out[b + 2] += nz; out[c] += nx; out[c + 1] += ny; out[c + 2] += nz;
  } return out;
}

export function packNodes(nodes: Node[], reorder?: Reorder, step = 0.0001, bits = 12, tint = 255): Uint8Array<ArrayBuffer> {
  const head: Head = { step, bits, tint, loose: 0, nodes: [], parts: [] }, tri: number[] = [], loose: number[] = [], wide: number[][] = Array.from({ length: 7 }, () => []), narrow: number[][] = [[], [], [], []], top = (1 << bits) - 2;
  const zig = (d: number) => { d = (d << 16) >> 16; return ((d << 1) ^ (d >> 31)) & 0xffff; }, varint = (d: number) => { do { loose.push(d > 127 ? (d & 127) | 128 : d); d >>>= 7; } while (d); };
  for (const node of nodes) {
    const list: number[] = [];
    for (const raw of node.parts) {
      if (!raw.index.length) continue;
      const index = raw.index.slice(), [remap, n] = reorder ? reorder(index) : [Uint32Array.from({ length: raw.position.length / 3 }, (_, i) => i), raw.position.length / 3], from = new Uint32Array(n);
      remap.forEach((to, i) => { if (to !== NONE) from[to] = i; });
      /** numbers in whole steps, counted from the smallest; steps get wider where 65535 of them do not reach */
      const whole = (get: (v: number, k: number) => number, size: number, unit: number) => {
        const lo = Array(size).fill(1e9), hi = Array(size).fill(-1e9); for (const v of from) for (let k = 0; k < size; k++) { const x = get(v, k); if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; }
        let s = 0; while (Math.max(...hi.map((h, k) => h - lo[k])) / (unit * 2 ** s) > 65533) s++; const w = unit * 2 ** s, base = lo.map(l => Math.round(l / w)); return { s, base, at: (v: number, k: number) => Math.round(get(v, k) / w) - base[k] };
      };
      const p = whole((v, k) => raw.position[v * 3 + k], 3, step), uv = raw.uv && whole((v, k) => raw.uv![v * 2 + k], 2, UV), q = new Uint16Array(n * 5), many = uv ? 5 : 3;
      from.forEach((v, i) => { for (let k = 0; k < 3; k++) q[i * 5 + k] = p.at(v, k); if (uv) for (let k = 0; k < 2; k++) q[i * 5 + 3 + k] = uv.at(v, k); });
      const corner = (v: number, a: number, b: number, c: number) => { for (let k = 0; k < many; k++) wide[k < 3 ? k : k + 2].push(zig(q[v * 5 + k] - guess(q, k, a, b, c))); };
      const edges: [number, number, number][] = [], last: number[] = []; let seen = 0;
      for (let t = 0; t < index.length; t += 3) {
        let at = 15, turn = 0; for (let e = 0; e < 15 && at === 15; e++) { const x = edges[edges.length - 1 - e]; if (x) for (let r = 0; r < 3; r++) if (index[t + r] === x[0] && index[t + (r + 1) % 3] === x[1]) { at = e; turn = r; break; } }
        const a = index[t + turn], b = index[t + (turn + 1) % 3], c = index[t + (turn + 2) % 3]; index[t] = a; index[t + 1] = b; index[t + 2] = c;
        if (at < 15) {
          const known = last.lastIndexOf(c), back = known < 0 ? 15 : last.length - known, k = c === seen ? 0 : back < 15 ? back : 15; tri.push(at << 4 | k); if (k === 15) varint(seen - c); if (!k) { corner(c, a, b, edges[edges.length - 1 - at][2]); seen++; } if (!k || k === 15) last.push(c);
        } else { tri.push(240); [a, b, c].forEach((v, j) => { varint(seen - v); if (v === seen) { corner(v, j ? a : seen - 1, j > 1 ? b : -1, -1); seen++; } last.push(v); }); edges.push([b, a, c]); }
        edges.push([c, b, a], [a, c, b]);
      }
      // directions both ways round, and the shorter one is kept: what is smooth follows its triangles, what is not follows the corner before
      const real = new Uint16Array(n * 2), bend = facing(q, index, n), idea = new Int32Array(2); from.forEach((v, i) => octa(raw.normal[v * 3], raw.normal[v * 3 + 1], raw.normal[v * 3 + 2], top, real, i * 2));
      const tries = [true, false].map(g => { const out: [number[], number[]] = [[], []]; for (let i = 0; i < n; i++) { if (g) octa(bend[i * 3], bend[i * 3 + 1], bend[i * 3 + 2], top, idea, 0); else { idea[0] = i ? real[i * 2 - 2] : 0; idea[1] = i ? real[i * 2 - 1] : 0; } for (let k = 0; k < 2; k++) out[k].push(zig(real[i * 2 + k] - idea[k])); } return { g, out, cost: sum(out.flat().map(z => Math.log2(z + 1))) }; }), best = tries[0].cost <= tries[1].cost ? tries[0] : tries[1];
      for (let k = 0; k < 2; k++) for (const z of best.out[k]) wide[3 + k].push(z);
      if (raw.color) for (let k = 0; k < 4; k++) { let x = 0; for (const v of from) { const c = tint === 255 ? raw.color[v * 4 + k] : Math.round(Math.sqrt(raw.color[v * 4 + k] / 255) * tint); narrow[k].push((c - x) & 255); x = c; } }
      list.push(head.parts.length); head.parts.push({ m: raw.material, v: n, i: index.length, s: p.s, lo: p.base, uv: uv && [...uv.base, uv.s], c: !!raw.color, g: best.g });
    }
    head.nodes.push({ n: node.name, t: node.translation, r: node.rotation, p: node.parent, q: list });
  }
  head.loose = loose.length; const text = new TextEncoder().encode(JSON.stringify(head)), out = [Uint8Array.from(tri), Uint8Array.from(loose), ...wide.flatMap(w => [Uint8Array.from(w, z => z & 255), Uint8Array.from(w, z => z >> 8)]), ...narrow.map(w => Uint8Array.from(w))];
  const all = new Uint8Array(4 + text.length + sum(out.map(a => a.length))); new DataView(all.buffer).setUint32(0, text.length, true); all.set(text, 4); let o = 4 + text.length; for (const a of out) { all.set(a, o); o += a.length; } return all;
}
/** where the k-th number of a new corner is expected: opposite to c across the edge a-b; -1 = there is no such corner */
const guess = (q: Uint16Array, k: number, a: number, b: number, c: number): number => c >= 0 ? q[a * 5 + k] + q[b * 5 + k] - q[c * 5 + k] : b >= 0 ? (q[a * 5 + k] + q[b * 5 + k]) >> 1 : a >= 0 ? q[a * 5 + k] : 0;

export function unpackNodes(data: Uint8Array): Node[] {
  const size = new DataView(data.buffer, data.byteOffset).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(data.subarray(4, 4 + size))) as Head, count = (f: (p: Head['parts'][0]) => unknown) => sum(head.parts.map(p => f(p) ? p.v : 0)), V = count(() => 1), U = count(p => p.uv), C = count(p => p.c), top = (1 << head.bits) - 2;
  let tri = 4 + size, slack = tri + sum(head.parts.map(p => p.i)) / 3; const P = slack + head.loose, N = P + V * 6, T = N + V * 4, K = T + U * 4; let v0 = 0, u0 = 0, c0 = 0;
  const loose = () => { let d = 0, shift = 0, b: number; do { b = data[slack++]; d |= (b & 127) << shift; shift += 7; } while (b > 127); return d; };
  const edges = new Int32Array(48), last = new Int32Array(16), idea = new Int32Array(2);
  const parts = head.parts.map((p): Part => {
    const n = p.v, q = new Uint16Array(n * 5), index = new Uint32Array(p.i); let seen = 0, e = 0, l = 0;
    const corner = (v: number, a: number, b: number, c: number) => {
      for (let k = 0; k < 3; k++) { const at = P + V * 2 * k + v0 + v, z = data[at] | data[at + V] << 8; q[v * 5 + k] = guess(q, k, a, b, c) + ((z >>> 1) ^ -(z & 1)); }
      if (p.uv) for (let k = 0; k < 2; k++) { const at = T + U * 2 * k + u0 + v, z = data[at] | data[at + U] << 8; q[v * 5 + 3 + k] = guess(q, 3 + k, a, b, c) + ((z >>> 1) ^ -(z & 1)); }
    };
    const edge = (a: number, b: number, c: number) => { const o = (e++ & 15) * 3; edges[o] = a; edges[o + 1] = b; edges[o + 2] = c; }, any = (a: number, b: number) => { const d = loose(), v = seen - d; if (!d) corner(seen++, a, b, -1); last[l++ & 15] = v; return v; };
    for (let i = 0; i < p.i; i += 3) {
      const code = data[tri++], at = code >> 4, k = code & 15; let a: number, b: number, c: number;
      if (at < 15) {
        const o = ((e - 1 - at) & 15) * 3; a = edges[o]; b = edges[o + 1]; if (!k) { c = seen++; corner(c, a, b, edges[o + 2]); last[l++ & 15] = c; } else if (k < 15) c = last[(l - k) & 15]; else { c = seen - loose(); last[l++ & 15] = c; }
      } else { a = any(seen - 1, -1); b = any(a, -1); c = any(a, b); edge(b, a, c); }
      edge(c, b, a); edge(a, c, b); index[i] = a; index[i + 1] = b; index[i + 2] = c;
    }
    const position = new Float32Array(n * 3), normal = new Float32Array(n * 3), uv = p.uv ? new Float32Array(n * 2) : null, color = p.c ? new Uint8Array(n * 4) : null, w = head.step * 2 ** p.s;
    for (let i = 0; i < n; i++) { position[i * 3] = (p.lo[0] + q[i * 5]) * w; position[i * 3 + 1] = (p.lo[1] + q[i * 5 + 1]) * w; position[i * 3 + 2] = (p.lo[2] + q[i * 5 + 2]) * w; }
    if (uv) { const [a, b, s] = p.uv!, t = UV * 2 ** s; for (let i = 0; i < n; i++) { uv[i * 2] = (a + q[i * 5 + 3]) * t; uv[i * 2 + 1] = (b + q[i * 5 + 4]) * t; } }
    const bend = p.g ? facing(q, index, n) : null, scale = 2 / top;
    for (let i = 0, a = N + v0, b = a + V * 2; i < n; i++, a++, b++) {
      if (bend) octa(bend[i * 3], bend[i * 3 + 1], bend[i * 3 + 2], top, idea, 0); const s = data[a] | data[a + V] << 8, t = data[b] | data[b + V] << 8; idea[0] = (idea[0] + ((s >>> 1) ^ -(s & 1))) & 0xffff; idea[1] = (idea[1] + ((t >>> 1) ^ -(t & 1))) & 0xffff; if (!i && !bend) { idea[0] = (s >>> 1) ^ -(s & 1); idea[1] = (t >>> 1) ^ -(t & 1); }
      let x = idea[0] * scale - 1, y = idea[1] * scale - 1; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const h = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = h; } const r = 1 / Math.sqrt(x * x + y * y + z * z); normal[i * 3] = x * r; normal[i * 3 + 1] = y * r; normal[i * 3 + 2] = z * r;
    }
    if (color) for (let k = 0; k < 4; k++) for (let i = 0, at = K + C * k + c0, x = 0; i < n; i++) { x = (x + data[at + i]) & 255; color[i * 4 + k] = head.tint === 255 ? x : Math.round((x / head.tint) ** 2 * 255); }
    v0 += n; if (uv) u0 += n; if (color) c0 += n; return { material: p.m, position, normal, uv, color, index };
  });
  return head.nodes.map(q => ({ name: q.n, translation: q.t as Node['translation'], rotation: q.r as Node['rotation'], parent: q.p, parts: q.q.map(i => parts[i]) }));
}
