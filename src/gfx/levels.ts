import type { Node, Part } from './glb.ts';
import { unpackNodes } from './geo.ts';

/**
 * The two smaller shapes of a car in the words of its full one: which of the corners stay, and the triangles between them; the smallest in the words of the middle one. No corner is described
 * twice, so both together take a fifth of what they took as shapes of their own. `levels` runs in the build (tools/levels.ts does the choosing), `unpackShapes` in the game (in a worker).
 *
 * Layout: four zeros (no shape alone begins so, its head is never empty), u32 length of the full shape, the full shape as in geo.ts, u32 lengths of the first four of these, then all five:
 * triangles per part, corners that stay (a bit each), triangles (a byte each, as in geo.ts), loose numbers, how far a new corner lies behind the first one nobody has used.
 */
const EDGES = 15;

/** a part with only these of its corners, in the order they had */
function only(p: Part, from: Uint32Array, index: Uint32Array): Part {
  const take = <T extends Float32Array | Uint8Array>(a: T, k: number): T => { const out = new (a.constructor as new (n: number) => T)(from.length * k); for (let i = 0, o = 0; i < from.length; i++) for (let j = from[i] * k, end = j + k; j < end; j++) out[o++] = a[j]; return out; };
  return { material: p.material, position: take(p.position, 3), normal: take(p.normal, 3), uv: p.uv && take(p.uv, 2), color: p.color && take(p.color, 4), index };
}

export interface Levels { /** one more shape: for every part of the last one its triangles, in the numbers of that part's corners; none = the part stays away. Gives it back as the game will have it */ add(last: Node[], picks: Uint32Array[]): Node[]; /** the full shape, already packed, with all of them behind it */ behind(full: Uint8Array): Uint8Array<ArrayBuffer> }
export function levels(): Levels {
  const count: number[] = [], bits: number[] = [], tri: number[] = [], loose: number[] = [], skew: number[] = [], varint = (to: number[], d: number) => { do { to.push(d > 127 ? (d & 127) | 128 : d); d >>>= 7; } while (d); };
  const write = (p: Part, pick: Uint32Array): Part => {
    const n = p.position.length / 3, kept = new Uint8Array(n), rank = new Uint32Array(n); for (const v of pick) kept[v] = 1; for (let i = 0; i < n; i += 8) { let b = 0; for (let k = 0; k < 8 && i + k < n; k++) b |= kept[i + k] << k; bits.push(b); }
    const from = Uint32Array.from(Array.from(kept.keys()).filter(i => kept[i])), index = new Uint32Array(pick.length), m = from.length, born = new Int32Array(m).fill(-1), edges: [number, number][] = [], last: number[] = []; from.forEach((v, i) => { rank[v] = i; }); let low = 0, seen = 0;
    const fresh = (v: number) => { while (born[low] >= 0) low++; varint(skew, v - low); born[v] = seen++; };
    for (let t = 0; t < pick.length; t += 3) {
      const c = [rank[pick[t]], rank[pick[t + 1]], rank[pick[t + 2]]]; let at = EDGES, turn = 0; for (let e = 0; e < EDGES && at === EDGES; e++) { const x = edges[edges.length - 1 - e]; if (x) for (let r = 0; r < 3; r++) if (c[r] === x[0] && c[(r + 1) % 3] === x[1]) { at = e; turn = r; break; } }
      const [a, b, d] = [c[turn], c[(turn + 1) % 3], c[(turn + 2) % 3]]; index.set([a, b, d], t);
      if (at < EDGES) { const known = last.lastIndexOf(d), back = known < 0 ? 15 : last.length - known, k = born[d] < 0 ? 0 : back < 15 ? back : 15; tri.push(at << 4 | k); if (k === 15) varint(loose, seen - born[d]); if (!k) fresh(d); if (!k || k === 15) last.push(d); }
      else { tri.push(EDGES << 4); for (const v of [a, b, d]) { if (born[v] < 0) { varint(loose, 0); fresh(v); } else varint(loose, seen - born[v]); last.push(v); } edges.push([b, a]); }
      edges.push([d, b], [a, d]); if (edges.length > 64) edges.splice(0, 32); if (last.length > 64) last.splice(0, 32);
    }
    return only(p, from, index);
  };
  return {
    add(last, picks) { let i = 0; return last.map(n => ({ ...n, parts: n.parts.flatMap(p => { const pick = picks[i++]; varint(count, pick.length / 3); return pick.length ? [write(p, pick)] : []; }) })); },
    behind(full) {
      const lists = [count, bits, tri, loose, skew], lengths = [0, full.length, ...lists.slice(0, 4).map(l => l.length)], out = new Uint8Array(24 + full.length + lists.reduce((a, l) => a + l.length, 0)), head = new DataView(out.buffer); head.setUint32(4, full.length, true); out.set(full, 8);
      let at = 8 + full.length; for (const n of lengths.slice(2)) { head.setUint32(at, n, true); at += 4; } for (const l of lists) { out.set(l, at); at += l.length; } return out;
    },
  };
}

/** the shapes in there: only the full one, or that and its smaller ones */
export function unpackShapes(data: Uint8Array): Node[][] {
  const lengths = new DataView(data.buffer, data.byteOffset, data.length), u32 = (at: number) => lengths.getUint32(at, true); if (u32(0)) return [unpackNodes(data)];
  const all = [unpackNodes(data.subarray(8, 8 + u32(4)))], head = 8 + u32(4); let count = head + 16, bit = count + u32(head), tri = bit + u32(head + 4), slack = tri + u32(head + 8), skew = slack + u32(head + 12); const end = bit, damaged = () => new Error('a shape came damaged'); if (skew > data.length) throw damaged();
  const read = (p: Part, triangles: number): Part => {
    const n = p.position.length / 3, stay = new Uint32Array(n); let m = 0; for (let i = 0; i < n; i++) if (data[bit + (i >> 3)] >> (i & 7) & 1) stay[m++] = i; bit += (n + 7) >> 3;
    const index = new Uint32Array(triangles * 3), used = new Uint8Array(m), order = new Uint32Array(m), edges = new Int32Array(32), last = new Int32Array(16); let low = 0, seen = 0, e = 0, l = 0;
    const fresh = () => { let d = 0, shift = 0, b: number; do { b = data[skew++]; d |= (b & 127) << shift; shift += 7; } while (b > 127); while (used[low]) low++; const v = low + d; used[v] = 1; order[seen++] = v; return v; };
    const known = () => { let d = 0, shift = 0, b: number; do { b = data[slack++]; d |= (b & 127) << shift; shift += 7; } while (b > 127); return d ? order[seen - d] : fresh(); }, edge = (a: number, b: number) => { const o = (e++ & 15) * 2; edges[o] = a; edges[o + 1] = b; };
    for (let i = 0; i < index.length; i += 3) {
      const code = data[tri++], at = code >> 4, k = code & 15; let a: number, b: number, c: number;
      if (at < EDGES) { const o = ((e - 1 - at) & 15) * 2; a = edges[o]; b = edges[o + 1]; c = !k ? fresh() : k < 15 ? last[(l - k) & 15] : known(); if (!k || k === 15) last[l++ & 15] = c; }
      else { a = last[l++ & 15] = known(); b = last[l++ & 15] = known(); c = last[l++ & 15] = known(); edge(b, a); }
      edge(c, b); edge(a, c); index[i] = a; index[i + 1] = b; index[i + 2] = c;
    }
    return only(p, stay.subarray(0, m), index);
  };
  for (let from = count; count < end; from = count) { all.push(all[all.length - 1].map(node => ({ ...node, parts: node.parts.flatMap(p => { let n = 0, shift = 0, b: number; do { b = data[count++]; n |= (b & 127) << shift; shift += 7; } while (b > 127); return n ? [read(p, n)] : []; }) }))); if (count === from) throw damaged(); }
  if (skew > data.length) throw damaged(); return all;
}
