import { findTurn, turn, type Turn } from './turns.ts';
import type { Node, Part } from './glb.ts';

/**
 * Models as small as they get without anybody seeing it. `packNodes` runs in the build, `unpackNodes` in the game (in a worker). What is kept: positions in steps of `step` metres,
 * places in the picture in steps of 1/8192 of it, directions as two numbers of `bits` bits (octahedral). What makes it small is guessing: a triangle leans on an edge of one that came just before
 * it, its new corner is expected opposite to that one's, a direction is expected to be that of the triangles around it, and only the difference is written down. Equal kinds of numbers of the whole
 * model stand together, low and high bytes apart, so that the compressor finds much more to squeeze.
 *
 * A corner can borrow its position and sometimes its direction from an earlier one, straight or reflected in x. Where the direction agrees, the shade is often similar too.
 * For the picture and the direction the build tries several guesses per part. A wrong guess only costs bytes, since we always send the difference.
 * The order of corners and triangles stays fixed, including the numbers used by the smaller shapes in levels.ts.
 *
 * Layout: u32 length of the header, header as JSON, one byte per triangle, loose numbers, then per corner: x, y, z, direction (2), picture (2) with two bytes each, colour (4) with one.
 * Positions and picture coordinates start at the front for corners across an edge, at the back for the others. Borrowed values leave no space.
 * The two lists at the end say which to borrow and which to turn about a spindle.
 */
interface Head { step: number; bits: number; /** colours come in this many shades, close together in the dark, where the eye tells them apart and lamps and dials multiply them; 255 = exact */ tint: number; loose: number; turns?: number; /** positions and directions written out */ own?: [number, number]; nodes: { n: string; t: number[]; r: number[]; p: number; q: number[] }[]; parts: { m: string; v: number; i: number; /** steps are 2^s times as wide */ s: number; lo: number[]; /** origin, power of two, optional projection flag */ uv: number[] | null; c: boolean; /** how to guess a direction */ g: number; r?: Turn }[] }

/** shuffles vertices and triangles into the order the graphics card likes best; meshoptimizer's reorderMesh, given by the build */
export type Reorder = (index: Uint32Array) => [Uint32Array, number];
const NONE = 0xffffffff, UV = 1 / 8192, sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

/** a direction as two numbers from 0 to `top` (even, so that straight up stays straight up); written so that every browser gets exactly the same */
function octa(x: number, y: number, z: number, top: number, into: Int32Array | Uint16Array, at: number): void {
  const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let a = x / s, b = y / s;
  if (z < 0) { const c = (1 - Math.abs(b)) * (a >= 0 ? 1 : -1); b = (1 - Math.abs(a)) * (b >= 0 ? 1 : -1); a = c; }
  into[at] = Math.floor((a * 0.5 + 0.5) * top + 0.5); into[at + 1] = Math.floor((b * 0.5 + 0.5) * top + 0.5);
}
// Parts have different kinds of shading. Even a very thin triangle can have a wide angle and count for much of a smooth corner.
const PREVIOUS = 0, AREA = 1, ANGLE = 2, EDGE = 3;

/** Angle at a corner, divided by the length of the cross product. Both ends must round identically.
 * Use twice the arctangent of the half-angle tangent, a polynomial on [0, 1], and reflect obtuse angles. */
function weight(length: number, dot: number): number {
  const t = length / (Math.sqrt(length * length + dot * dot) + Math.abs(dot)), s = t * t;
  const angle = 2 * t * (.999866 + s * (-.3302995 + s * (.180141 + s * (-.085133 + s * .0208351))));
  return (dot < 0 ? Math.PI - angle : angle) / length;
}

function facing(q: Uint16Array, index: Uint32Array, n: number, angles: boolean): Float64Array {
  const out = new Float64Array(n * 3);
  for (let i = 0; i < index.length; i += 3) {
    const A = index[i] * 5, B = index[i + 1] * 5, C = index[i + 2] * 5, x = q[A], y = q[A + 1], z = q[A + 2];
    const ux = q[B] - x, uy = q[B + 1] - y, uz = q[B + 2] - z, vx = q[C] - x, vy = q[C + 1] - y, vz = q[C + 2] - z, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const length = angles ? Math.sqrt(nx * nx + ny * ny + nz * nz) : 1, dot = ux * vx + uy * vy + uz * vz;
    if (!length) continue;
    for (let j = 0; j < 3; j++) {
      const at = index[i + j] * 3, w = !angles ? 1 : weight(length, !j ? dot : j === 1 ? ux * ux + uy * uy + uz * uz - dot : vx * vx + vy * vy + vz * vz - dot);
      out[at] += nx * w; out[at + 1] += ny * w; out[at + 2] += nz * w;
    }
  }
  return out;
}

/** Opposite across the edge, but no lighter or darker than either end. Also works on the two numbers of a direction. */
function bounded(values: Uint8Array | Uint16Array, at: number, stride: number, a: number, b: number, c: number): number {
  if (a < 0) return 0;
  const x = values[at + a * stride]; if (b < 0) return x;
  const y = values[at + b * stride]; if (c < 0) return (x + y + 1) >> 1;
  return Math.max(Math.min(x, y), Math.min(Math.max(x, y), x + y - values[at + c * stride]));
}

/** On a flat surface the new corner often follows the same map from space to picture as the triangle across the edge.
 * Write its projection in the basis AB, AC and use those same two weights in the picture. */
function picture(q: Uint16Array, v: number, a: number, b: number, c: number, project: boolean, into: Int32Array) {
  if (project && c >= 0) {
    const A = 5 * a, B = 5 * b, C = 5 * c, V = 5 * v;
    const x = q[B] - q[A], y = q[B + 1] - q[A + 1], z = q[B + 2] - q[A + 2];
    const u = q[C] - q[A], w = q[C + 1] - q[A + 1], t = q[C + 2] - q[A + 2];
    const dx = q[V] - q[A], dy = q[V + 1] - q[A + 1], dz = q[V + 2] - q[A + 2];
    const bb = x * x + y * y + z * z, bc = x * u + y * w + z * t, cc = u * u + w * w + t * t, det = bb * cc - bc * bc;
    if (det > 0) {
      const bv = x * dx + y * dy + z * dz, cv = u * dx + w * dy + t * dz, h = (cv * bb - bc * bv) / det, g = (bv - h * bc) / bb;
      for (let k = 3; k < 5; k++) into[k - 3] = Math.round(q[A + k] + g * (q[B + k] - q[A + k]) + h * (q[C + k] - q[A + k]));
      return;
    }
  }
  for (let k = 3; k < 5; k++) into[k - 3] = guess(q, k, a, b, c);
}

/** Compare the whole numbers before they become floats. Seams and opposite sides of a car can share a place even when their shading and picture differ.
 * Prefer the same direction, then a number close to the one after the last match. Only the build does the search. */
function pairs(top: number) {
  const places = new Map<string, number[]>(), directions: number[] = [], refs: number[] = [];
  let last = -1;
  function add(lo: number[], q: Uint16Array, real: Uint16Array): Int32Array {
    // Lender plus one. A negative number borrows the direction as well.
    const take = new Int32Array(real.length / 2);
    for (let i = 0; i < take.length; i++) {
      const x = lo[0] + q[i * 5], y = lo[1] + q[i * 5 + 1], z = lo[2] + q[i * 5 + 2], key = Math.abs(x) + '/' + y + '/' + z;
      const u = x < 0 ? top - real[i * 2] : real[i * 2], v = real[i * 2 + 1], at = directions.length / 2;
      let list = places.get(key); if (!list) places.set(key, list = []);
      // A signed number (plus one) keeps the side. A folded direction needs only its first number reflected.
      let best = 0, cost = Infinity, same = false;
      // Bound the search even if a part puts thousands of corners in one place.
      for (let k = list.length - 1; k >= 0 && k >= list.length - 64 && cost; k--) {
        const other = Math.abs(list[k]) - 1, equal = u === directions[2 * other] && v === directions[2 * other + 1];
        const bits = 32 - Math.clz32(Math.abs(other - last - 1)) + (equal ? 0 : 16);
        if (bits < cost) { best = list[k]; cost = bits; same = equal; }
      }
      if (best) {
        const other = Math.abs(best) - 1, d = other - last - 1, flip = (best < 0) !== (x < 0);
        // Zero means a new place. Otherwise the two low bits after subtracting one say whether to flip x and whether to take the direction.
        let code = 1 + (((d << 1) ^ (d >> 31)) << 2) + (flip ? 2 : 0) + (same ? 1 : 0);
        while (code > 127) { refs.push((code & 127) | 128); code >>>= 7; }
        refs.push(code); last = other; take[i] = same ? -other - 1 : other + 1;
      } else refs.push(0);
      list.push(x < 0 ? -at - 1 : at + 1); directions.push(u, v);
    }
    return take;
  }
  return { add, refs };
}

export function packNodes(nodes: Node[], reorder?: Reorder, step = 0.0001, bits = 12, tint = 255, mirror = false): Uint8Array<ArrayBuffer> {
  const head: Head = { step, bits, tint, loose: 0, nodes: [], parts: [] }, tri: number[] = [], loose: number[] = [], wide: number[][] = Array.from({ length: 7 }, () => []), narrow: number[][] = [[], [], [], []], top = (1 << bits) - 2, matches = mirror ? pairs(top) : null;
  const zig = (d: number) => { d = (d << 16) >> 16; return ((d << 1) ^ (d >> 31)) & 0xffff; }, varint = (d: number, into = loose) => { do { into.push(d > 127 ? (d & 127) | 128 : d); d >>>= 7; } while (d); };
  const turns: number[] = [], back: number[][] = wide.map(() => []), colours = new Uint8Array(sum(nodes.flatMap(n => n.parts.map(p => p.position.length / 3))) * 4);
  let v0 = 0;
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
      const p = whole((v, k) => raw.position[v * 3 + k], 3, step), uv = raw.uv && whole((v, k) => raw.uv![v * 2 + k], 2, UV), q = new Uint16Array(n * 5);
      from.forEach((v, i) => { for (let k = 0; k < 3; k++) q[i * 5 + k] = p.at(v, k); if (uv) for (let k = 0; k < 2; k++) q[i * 5 + 3 + k] = uv.at(v, k); });
      const real = new Uint16Array(n * 2); from.forEach((v, i) => octa(raw.normal[v * 3], raw.normal[v * 3 + 1], raw.normal[v * 3 + 2], top, real, i * 2));
      const take = matches?.add(p.base, q, real);
      const links = new Int32Array(3 * n), costs = new Float64Array(n), predicted = new Int32Array(3), projected = uv && new Uint16Array(2 * n);
      let saving = 0;
      if (raw.color) from.forEach((v, i) => {
        for (let k = 0; k < 4; k++) {
          const x = raw.color![4 * v + k];
          colours[(v0 + i) * 4 + k] = tint === 255 ? x : Math.round(Math.sqrt(x / 255) * tint);
        }
      });
      const corner = (v: number, a: number, b: number, c: number) => {
        links[v * 3] = a; links[v * 3 + 1] = b; links[v * 3 + 2] = c;
        const lender = take?.[v];
        if (!lender) for (let k = 0; k < 3; k++) costs[v] += Math.log2(1 + zig(q[v * 5 + k] - guess(q, k, a, b, c)));
        if (projected) {
          picture(q, v, a, b, c, true, predicted);
          for (let k = 0; k < 2; k++) {
            const x = q[v * 5 + 3 + k], z = zig(x - predicted[k]);
            projected[2 * v + k] = z;
            saving += Math.log2(1 + zig(x - guess(q, 3 + k, a, b, c))) - 1.1 * Math.log2(1 + z);
          }
        }
      };
      const edges: [number, number, number][] = [], last: number[] = []; let seen = 0;
      for (let t = 0; t < index.length; t += 3) {
        let at = 15, turn = 0; for (let e = 0; e < 15 && at === 15; e++) { const x = edges[edges.length - 1 - e]; if (x) for (let r = 0; r < 3; r++) if (index[t + r] === x[0] && index[t + (r + 1) % 3] === x[1]) { at = e; turn = r; break; } }
        const a = index[t + turn], b = index[t + (turn + 1) % 3], c = index[t + (turn + 2) % 3]; index[t] = a; index[t + 1] = b; index[t + 2] = c;
        if (at < 15) {
          const known = last.lastIndexOf(c), back = known < 0 ? 15 : last.length - known, k = c === seen ? 0 : back < 15 ? back : 15; tri.push(at << 4 | k); if (k === 15) varint(seen - c); if (!k) { corner(c, a, b, edges[edges.length - 1 - at][2]); seen++; } if (!k || k === 15) last.push(c);
        } else { tri.push(240); [a, b, c].forEach((v, j) => { varint(seen - v); if (v === seen) { corner(v, j ? a : seen - 1, j > 1 ? b : -1, -1); seen++; } last.push(v); }); edges.push([b, a, c]); }
        edges.push([c, b, a], [a, c, b]);
      }
      const spin = findTurn(q, p.base, take, costs), chart = uv && [...uv.base, uv.s];
      // Allow for the flag and keep the regular patterns of brickwork unless the new guess is at least a tenth better.
      const project = saving > 28; if (chart && project) chart.push(1);
      for (let i = 0; i < n; i++) {
        const a = links[i * 3], b = links[i * 3 + 1], c = links[i * 3 + 2], out = c < 0 ? back : wide;
        const lender = take?.[i] ?? 0;
        if (raw.color) for (let k = 0; k < 4; k++) {
          const shade = lender < 0 ? colours[(-lender - 1) * 4 + k] : bounded(colours, v0 * 4 + k, 4, a, b, c);
          narrow[k].push((colours[(v0 + i) * 4 + k] - shade) & 255);
        }
        if (!lender) {
          const code = spin?.codes[i] ?? 0;
          if (spin) varint(code, turns);
          if (spin && code) turn(q, i, code, spin.r, predicted);
          for (let k = 0; k < 3; k++) out[k].push(zig(q[i * 5 + k] - (code ? predicted[k] : guess(q, k, a, b, c))));
        }
        if (projected) for (let k = 0; k < 2; k++) out[5 + k].push(project ? projected[2 * i + k] : zig(q[i * 5 + 3 + k] - guess(q, 3 + k, a, b, c)));
      }
      // Choose once per part. Only the choice travels, so the game never has to compare costs.
      let best = PREVIOUS, cost = Infinity, residual = new Uint16Array(n * 2);
      for (const method of [PREVIOUS, AREA, ANGLE, EDGE]) {
        const bend = method === AREA || method === ANGLE ? facing(q, index, n, method === ANGLE) : null, trial = new Uint16Array(n * 2);
        let size = 0;
        for (let i = 0; i < n; i++) {
          if ((take?.[i] ?? 0) < 0) continue;
          if (bend) octa(bend[i * 3], bend[i * 3 + 1], bend[i * 3 + 2], top, predicted, 0);
          for (let k = 0; k < 2; k++) {
            const norm = bend ? predicted[k] : method === EDGE ? bounded(real, k, 2, links[3 * i], links[3 * i + 1], links[3 * i + 2]) : i ? real[2 * i + k - 2] : 0;
            const z = zig(real[2 * i + k] - norm); trial[2 * i + k] = z; size += Math.log2(1 + z);
          }
        }
        if (size < cost) { cost = size; best = method; residual = trial; }
      }
      for (let i = 0; i < n; i++) if ((take?.[i] ?? 0) >= 0) for (let k = 0; k < 2; k++) wide[3 + k].push(residual[2 * i + k]);
      v0 += n;
      list.push(head.parts.length); head.parts.push({ m: raw.material, v: n, i: index.length, s: p.s, lo: p.base, uv: chart, c: !!raw.color, g: best, r: spin?.r });
    }
    head.nodes.push({ n: node.name, t: node.translation, r: node.rotation, p: node.parent, q: list });
  }
  for (let k = 0; k < wide.length; k++) wide[k] = wide[k].concat(back[k].reverse());
  if (matches && wide[0].length < matches.refs.length) head.own = [wide[0].length, wide[3].length];
  if (turns.length) head.turns = turns.length;
  head.loose = loose.length; const text = new TextEncoder().encode(JSON.stringify(head)), out = [Uint8Array.from(tri), Uint8Array.from(loose), ...wide.flatMap(w => [Uint8Array.from(w, z => z & 255), Uint8Array.from(w, z => z >> 8)]), ...narrow.map(w => Uint8Array.from(w))];
  if (matches && head.own) out.push(Uint8Array.from(matches.refs));
  if (turns.length) out.push(Uint8Array.from(turns));
  const all = new Uint8Array(4 + text.length + sum(out.map(a => a.length))); new DataView(all.buffer).setUint32(0, text.length, true); all.set(text, 4); let o = 4 + text.length; for (const a of out) { all.set(a, o); o += a.length; } return all;
}
/** where the k-th number of a new corner is expected: opposite to c across the edge a-b; -1 = there is no such corner */
const guess = (q: Uint16Array, k: number, a: number, b: number, c: number): number => c >= 0 ? q[a * 5 + k] + q[b * 5 + k] - q[c * 5 + k] : b >= 0 ? (q[a * 5 + k] + q[b * 5 + k]) >> 1 : a >= 0 ? q[a * 5 + k] : 0;

export function unpackNodes(data: Uint8Array): Node[] {
  const size = new DataView(data.buffer, data.byteOffset, data.length).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(data.subarray(4, 4 + size))) as Head, count = (f: (p: Head['parts'][0]) => unknown) => sum(head.parts.map(p => f(p) ? p.v : 0)), V = count(() => 1), U = count(p => p.uv), C = count(p => p.c), top = (1 << head.bits) - 2;
  let tri = 4 + size; const slack = tri + sum(head.parts.map(p => p.i)) / 3;
  const [places, directions] = head.own ?? [V, V], P = slack + head.loose, N = P + places * 6, T = N + directions * 4, K = T + U * 4;
  if (K + C * 4 + (head.turns ?? 0) > data.length) throw new Error('a shape came damaged');
  // Put the origin back before sharing places across parts. Only the low 16 bits matter when the next part subtracts its origin.
  const earlier = head.own ? new Uint16Array(V * 5) : null;
  // Keep the original shade numbers for the next borrower, even when they expand to different bytes on screen.
  const colours = new Uint8Array(C ? V * 4 : 0), mapped = new Int32Array(3);
  let other = -1, v0 = 0, c0 = 0, pos = 0, lastPos = places, tex = 0, lastTex = U, dir = 0;
  const numbers = (at: number) => () => { let d = 0, shift = 0, b: number; do { b = data[at++]; d |= (b & 127) << shift; shift += 7; } while (b > 127); return d; };
  const loose = numbers(slack), pair = numbers(K + C * 4), rotation = numbers(data.length - (head.turns ?? 0));
  const edges = new Int32Array(48), last = new Int32Array(16), idea = new Int32Array(2);
  const parts = head.parts.map((p): Part => {
    const n = p.v, q = new Uint16Array(n * 5), index = new Uint32Array(p.i), use = earlier && new Int32Array(n); let seen = 0, e = 0, l = 0;
    // This rule needs the triangle again when we get to the directions. The other three need no such tables.
    const links = p.g === EDGE ? new Int32Array(3 * n) : null, known = links && new Uint16Array(2 * n);
    const corner = (v: number, a: number, b: number, c: number) => {
      if (links) { links[v * 3] = a; links[v * 3 + 1] = b; links[v * 3 + 2] = c; }
      const code = earlier ? pair() : 0;
      if (earlier && code) {
        const flags = code - 1, d = flags >>> 2, sign = flags & 2 ? -1 : 1; other += 1 + ((d >>> 1) ^ -(d & 1));
        const src = other * 5;
        for (let k = 0; k < 3; k++) q[v * 5 + k] = (k ? 1 : sign) * earlier[src + k] - p.lo[k];
        if (flags & 1) use![v] = sign * (src + 3);
      } else {
        const i = c < 0 ? --lastPos : pos++, spin = p.r ? rotation() : 0;
        if (p.r && spin) turn(q, v, spin, p.r, mapped);
        for (let k = 0; k < 3; k++) { const at = P + places * 2 * k + i, z = data[at] | data[at + places] << 8; q[v * 5 + k] = (spin ? mapped[k] : guess(q, k, a, b, c)) + ((z >>> 1) ^ -(z & 1)); }
      }
      if (earlier) for (let k = 0; k < 3; k++) earlier[(v0 + v) * 5 + k] = q[v * 5 + k] + p.lo[k];
      if (p.uv) {
        const i = c < 0 ? --lastTex : tex++;
        picture(q, v, a, b, c, !!p.uv[3], mapped);
        for (let k = 0; k < 2; k++) { const at = T + U * 2 * k + i, z = data[at] | data[at + U] << 8; q[v * 5 + 3 + k] = mapped[k] + ((z >>> 1) ^ -(z & 1)); }
      }
      if (p.c) for (let k = 0; k < 4; k++) {
        const shade = use?.[v] ? colours[other * 4 + k] : bounded(colours, v0 * 4 + k, 4, a, b, c);
        colours[(v0 + v) * 4 + k] = shade + data[K + C * k + c0 + v];
      }
    };
    const edge = (a: number, b: number, c: number) => { const o = (e++ & 15) * 3; edges[o] = a; edges[o + 1] = b; edges[o + 2] = c; }, any = (a: number, b: number) => { const d = loose(), v = seen - d; if (!d) corner(seen++, a, b, -1); last[l++ & 15] = v; return v; };
    for (let i = 0; i < p.i; i += 3) {
      const code = data[tri++], at = code >> 4, k = code & 15; let a: number, b: number, c: number;
      if (at < 15) {
        const o = ((e - 1 - at) & 15) * 3; a = edges[o]; b = edges[o + 1]; if (!k) { c = seen++; corner(c, a, b, edges[o + 2]); last[l++ & 15] = c; } else if (k < 15) c = last[(l - k) & 15]; else { c = seen - loose(); last[l++ & 15] = c; }
      } else { a = any(seen - 1, -1); b = any(a, -1); c = any(a, b); edge(b, a, c); }
      edge(c, b, a); edge(a, c, b); index[i] = a; index[i + 1] = b; index[i + 2] = c;
    }
    const position = new Float32Array(n * 3), normal = new Float32Array(n * 3), uv = p.uv ? new Float32Array(n * 2) : null, color = p.c ? colours.slice(v0 * 4, (v0 + n) * 4) : null, w = head.step * 2 ** p.s;
    for (let i = 0; i < n; i++) { position[i * 3] = (p.lo[0] + q[i * 5]) * w; position[i * 3 + 1] = (p.lo[1] + q[i * 5 + 1]) * w; position[i * 3 + 2] = (p.lo[2] + q[i * 5 + 2]) * w; }
    if (uv) { const [a, b, s] = p.uv!, t = UV * 2 ** s; for (let i = 0; i < n; i++) { uv[i * 2] = (a + q[i * 5 + 3]) * t; uv[i * 2 + 1] = (b + q[i * 5 + 4]) * t; } }
    const bend = p.g === AREA || p.g === ANGLE ? facing(q, index, n, p.g === ANGLE) : null, scale = 2 / top;
    idea.fill(0);
    for (let i = 0; i < n; i++) {
      const src = use?.[i];
      if (earlier && src) {
        idea[0] = src < 0 ? top - earlier[-src] : earlier[src]; idea[1] = earlier[Math.abs(src) + 1];
      } else {
        if (bend) octa(bend[i * 3], bend[i * 3 + 1], bend[i * 3 + 2], top, idea, 0);
        else if (known && links) for (let k = 0; k < 2; k++) idea[k] = bounded(known, k, 2, links[3 * i], links[3 * i + 1], links[3 * i + 2]);
        const a = N + dir++, b = a + directions * 2, s = data[a] | data[a + directions] << 8, t = data[b] | data[b + directions] << 8;
        idea[0] = (idea[0] + ((s >>> 1) ^ -(s & 1))) & 0xffff; idea[1] = (idea[1] + ((t >>> 1) ^ -(t & 1))) & 0xffff;
      }
      if (known) { known[2 * i] = idea[0]; known[2 * i + 1] = idea[1]; }
      if (earlier) { const o = (v0 + i) * 5; earlier[o + 3] = idea[0]; earlier[o + 4] = idea[1]; }
      let x = idea[0] * scale - 1, y = idea[1] * scale - 1; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const h = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = h; } const r = 1 / Math.sqrt(x * x + y * y + z * z); normal[i * 3] = x * r; normal[i * 3 + 1] = y * r; normal[i * 3 + 2] = z * r;
    }
    if (color && head.tint !== 255) for (let i = 0; i < color.length; i++) color[i] = Math.round((color[i] / head.tint) ** 2 * 255);
    v0 += n; if (color) c0 += n; return { material: p.m, position, normal, uv, color, index };
  });
  return head.nodes.map(q => ({ name: q.n, translation: q.t as Node['translation'], rotation: q.r as Node['rotation'], parent: q.p, parts: q.q.map(i => parts[i]) }));
}
