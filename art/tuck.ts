/**
 * The last step for the cars that come out of Blender: small corrections to the finished model, where a part that should be hidden looks out through the paint, or two parts lie in the same plane.
 *   bun art/tuck.ts [ids…]        without ids all cars in the list below. Run it again after every build of one of them
 * Places move, normals turn, triangles go, a dark patch lightens and a bead or a plate can be laid over an edge that came out ragged. It does the same to all three shapes and leaves a note in each file (`asset.extras.tucked`), so a second run changes nothing. Coordinates are those of the game: x right, y up, z backwards, metres.
 */
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { parseGLB } from '../src/gfx/glb.ts';
import { FIXES, type Fix, type Net, type V } from './tuck_list.ts';

const A = `${import.meta.dir}/../assets/car/`, SHAPES = ['car', 'car_lod1', 'car_lod2'];
/** the smaller shapes of older cars have numbers behind the names of their parts */
const plain = (name: string) => name.replace(/\.\d{3}$/, '');
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** The skin of the full shape: how far along a line one has to go from `p` to leave it for good. All three shapes ask the full one, so that they agree */
class Skin {
  tris: V[][] = [];
  constructor(id: string, parts: RegExp) {
    for (const n of parseGLB(new Uint8Array(readFileSync(`${A}${id}/car.glb`)).buffer as ArrayBuffer)) for (const q of n.parts) if (parts.test(`${n.name}/${q.material}`))
      for (let i = 0; i < q.index.length; i += 3) this.tris.push([0, 1, 2].map(j => [0, 1, 2].map(k => q.position[q.index[i + j]! * 3 + k]! + n.translation[k]!) as V));
  }
  /** The farthest crossing within `reach` on both sides of `p`, counted along `way`; undefined where there is no skin */
  out(p: V, way: V, reach: number): number | undefined {
    let far: number | undefined;
    for (const [a, b, c] of this.tris as [V, V, V][]) {
      const u = sub(b, a), v = sub(c, a), h = cross(way, v), det = dot(u, h); if (Math.abs(det) < 1e-12) continue;
      const s = sub(p, a), x = dot(s, h) / det; if (x < -1e-6 || x > 1 + 1e-6) continue;
      const q = cross(s, u), y = dot(way, q) / det; if (y < -1e-6 || x + y > 1 + 1e-6) continue;
      const t = dot(v, q) / det; if (Math.abs(t) < reach && (far === undefined || t > far)) far = t;
    }
    return far;
  }
}

/** A model file with its tables laid open. Every table has a view of its own in the files that Blender writes */
class Model {
  doc: any; data: Uint8Array[];
  constructor(public path: string) {
    const b = readFileSync(path), n = b.readUInt32LE(12), start = 20 + n + 8; this.doc = JSON.parse(b.subarray(20, 20 + n).toString());
    this.data = this.doc.bufferViews.map((v: any) => new Uint8Array(b.subarray(start + (v.byteOffset ?? 0), start + (v.byteOffset ?? 0) + v.byteLength)));
  }
  /** three numbers for each corner: places are written out in full, directions in the newer files as two bytes or one */
  rows(i: number) {
    const a = this.doc.accessors[i], view = this.doc.bufferViews[a.bufferView], d = this.data[a.bufferView]!, v = new DataView(d.buffer, d.byteOffset), T = a.componentType, size = { 5126: 4, 5122: 2, 5120: 1 }[T as number]; if (!size) throw new Error(`${this.path}: table ${i} is written in a way nobody has taught this script`);
    const step = view.byteStride ?? size * 3, one = T === 5122 ? 32767 : 127;
    return {
      n: a.count as number, get: (i: number): V => [0, 1, 2].map(j => i * step + j * size).map(o => T === 5126 ? v.getFloat32(o, true) : (T === 5122 ? v.getInt16(o, true) : v.getInt8(o)) / one) as V,
      set: (i: number, p: V) => p.forEach((x, j) => { const o = i * step + j * size; if (T === 5126) v.setFloat32(o, x, true); else if (T === 5122) v.setInt16(o, Math.round(x * one), true); else v.setInt8(o, Math.round(x * one)); }),
    };
  }
  /** the baked shade is the red of a corner's colour, in one byte or two */
  shade(i: number, k: number, least: number) { const a = this.doc.accessors[i], d = this.data[a.bufferView]!, v = new DataView(d.buffer, d.byteOffset), two = a.componentType === 5123, o = k * (this.doc.bufferViews[a.bufferView].byteStride ?? (two ? 8 : 4)), want = Math.round(least * (two ? 65535 : 255)); if ((two ? v.getUint16(o, true) : d[o]!) >= want) return false; if (two) v.setUint16(o, want, true); else d[o] = want; return true; }
  /** `n` more corners for a part, each at first a copy of its corner `like` in every table; returns the number of the first one */
  more(p: any, n: number, like: number): number {
    let first = 0; for (const i of Object.values(p.attributes) as number[]) { const a = this.doc.accessors[i], d = this.data[a.bufferView]!, row = d.byteLength / a.count, all = new Uint8Array(d.byteLength + n * row); all.set(d); for (let k = 0; k < n; k++) all.set(d.subarray(like * row, like * row + row), d.byteLength + k * row); this.data[a.bufferView] = all; first = a.count; a.count += n; }
    return first;
  }
  index(p: any, list: number[]) { const a = this.doc.accessors[p.indices]; if (a.componentType === 5123 && list.some(i => i > 65534)) a.componentType = 5125; this.data[a.bufferView] = new Uint8Array(new (a.componentType === 5125 ? Uint32Array : Uint16Array)(list).buffer); a.count = list.length; delete a.min; delete a.max; }
  ints(i: number): Uint16Array | Uint32Array { const a = this.doc.accessors[i], d = this.data[a.bufferView]!; return a.componentType === 5125 ? new Uint32Array(d.buffer, d.byteOffset, a.count) : new Uint16Array(d.buffer, d.byteOffset, a.count); }
  write() {
    let at = 0; const parts: Uint8Array[] = [];
    this.doc.bufferViews.forEach((v: any, i: number) => { const d = this.data[i]!, pad = (4 - d.byteLength % 4) % 4; v.byteOffset = at; v.byteLength = d.byteLength; parts.push(d, new Uint8Array(pad)); at += d.byteLength + pad; }); this.doc.buffers[0].byteLength = at;
    const head = Buffer.from(JSON.stringify(this.doc)), j = Buffer.concat([head, Buffer.alloc((4 - head.length % 4) % 4, 32)]), b = Buffer.alloc(28); b.writeUInt32LE(0x46546c67, 0); b.writeUInt32LE(2, 4); b.writeUInt32LE(28 + j.length + at, 8); b.writeUInt32LE(j.length, 12); b.writeUInt32LE(0x4e4f534a, 16);
    const mid = Buffer.alloc(8); mid.writeUInt32LE(at, 0); mid.writeUInt32LE(0x004e4942, 4); writeFileSync(this.path + '.new', Buffer.concat([b.subarray(0, 20), j, mid, ...parts])); renameSync(this.path + '.new', this.path);
  }
}

/** the file says for every part how far it reaches */
function bounds(m: Model, p: any) { const P = m.rows(p.attributes.POSITION), a = m.doc.accessors[p.attributes.POSITION]; a.min = [Infinity, Infinity, Infinity]; a.max = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < P.n; i++) P.get(i).forEach((c, j) => { a.min[j] = Math.min(a.min[j], c); a.max[j] = Math.max(a.max[j], c); }); }

/** A net of new corners. They take the colour of the part's nearest old corner */
function add(m: Model, p: any, at: V, { rows, ring, loop }: Net, light = 0) {
  const P = m.rows(p.attributes.POSITION), from = sub(rows[0]![0]![0], at); let like = 0, best = Infinity; for (let i = 0; i < P.n; i++) { const d = sub(P.get(i), from), l = dot(d, d); if (l < best) { best = l; like = i; } }
  const n = rows.length, across = rows[0]!.length, first = m.more(p, n * across, like), Q = m.rows(p.attributes.POSITION), N = m.rows(p.attributes.NORMAL), list = [...m.ints(p.indices)];
  rows.forEach((row, i) => row.forEach(([place, normal], k) => {
    const o = first + i * across + k, b = first + (i + 1) % n * across, e = (k + 1) % across; Q.set(o, sub(place, at)); N.set(o, normal); m.shade(p.attributes.COLOR_0, o, light);
    if ((loop || i < n - 1) && (ring || k < across - 1)) list.push(o, b + k, b + e, o, b + e, o - k + e);
  }));
  m.index(p, list); return n * across;
}

function tuck(m: Model, fixes: Fix[], skins: Map<RegExp, Skin>, shape: number): string {
  const done = fixes.map(() => 0);
  for (const node of m.doc.nodes) if (node.mesh !== undefined) for (const p of m.doc.meshes[node.mesh].primitives) {
    const part = `${plain(node.name)}/${plain(m.doc.materials[p.material].name)}`, at: V = node.translation ?? [0, 0, 0];
    fixes.forEach((f, k) => {
      if (!f.part.test(part)) return; const skin = f.skin && skins.get(f.skin);
      if (f.add) { for (const net of f.add((p, way, reach = .05) => skin?.out(p, way, reach), shape)) done[k]! += add(m, p, at, net, f.light); bounds(m, p); return; }
      const P = m.rows(p.attributes.POSITION), N = m.rows(p.attributes.NORMAL), inside = new Uint8Array(P.n); let moved = false;
      for (let i = 0; i < inside.length; i++) {
        const [x0, y0, z0] = P.get(i), [nx, ny, nz] = N.get(i), s = !f.one && x0 + at[0] < 0 ? -1 : 1, q: V = [(x0 + at[0]) * s, y0 + at[1], z0 + at[2]], n: V = [nx * s, ny, nz];
        if (q.some((c, j) => c < f.box![j * 2]! - 1e-5 || c > f.box![j * 2 + 1]! + 1e-5) || (f.if && !f.if(q, n))) continue; inside[i] = 1; if (f.light && m.shade(p.attributes.COLOR_0, i, f.light)) done[k]!++; if (!f.to) continue;
        const to = f.to(q, n, skin ? (way, reach = .05) => skin.out([q[0] * s, q[1], q[2]], [way[0] * s, way[1], way[2]], reach) : () => undefined); if (!to) continue;
        const [x, normal] = (Array.isArray(to[0]) ? to : [to, n]) as [V, V]; if (x.every((c, j) => Math.abs(c - q[j]!) < 1e-6)) continue;
        P.set(i, [x[0] * s - at[0], x[1] - at[1], x[2] - at[2]]); if (normal !== n) N.set(i, [normal[0] * s, normal[1], normal[2]]); moved = true; done[k]!++;
      }
      if (f.cut) {
        const I = m.ints(p.indices), keep: number[] = []; for (let i = 0; i < I.length; i += 3) if (inside[I[i]!] && inside[I[i + 1]!] && inside[I[i + 2]!]) done[k]!++; else keep.push(I[i]!, I[i + 1]!, I[i + 2]!);
        if (keep.length < I.length) m.index(p, keep);
      }
      if (moved) bounds(m, p);
    });
  }
  m.doc.asset.extras = { ...m.doc.asset.extras, tucked: true }; m.write(); return done.join(' ');
}

const ids = process.argv.slice(2).filter(a => !a.startsWith('--'));
for (const id of ids.length ? ids : Object.keys(FIXES)) {
  const fixes = FIXES[id]; if (!fixes) { console.log(`${id}: nothing to correct`); continue; }
  const models = SHAPES.map(s => new Model(`${A}${id}/${s}.glb`)); if (models.some(m => m.doc.asset.extras?.tucked)) { console.log(`${id}: has been done already`); continue; }
  const skins = new Map(fixes.flatMap(f => f.skin ? [[f.skin, new Skin(id, f.skin)] as const] : []));
  console.log(`${id}: ${models.map((m, i) => tuck(m, fixes, skins, i)).join(' | ')}`);
}
