/**
 * Torn bodywork: a sliver of one part that comes through another, or two panels that do not meet along their seam.
 * It draws a vehicle from 24 sides, without a browser or a graphics card, looks at every patch and every open edge, and tells what nobody has looked at yet.
 *
 *   bun tools/torn.ts                   everything that has changed since it was last looked over
 *   bun tools/torn.ts tabby crocula     these, changed or not: a vehicle by its id, a monster truck by its body
 *   bun tools/torn.ts tabby --keep      what it finds there is meant to be so: from now on it keeps quiet about it
 *
 * art/torn.json holds what is known, with the mark of the model it was seen on. What has not changed is not measured again.
 * test/gfx/torn.test.ts asks the same and turns red. Glass counts as solid. The people are left out: the game dresses them itself.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { inflateSync } from 'node:zlib';
import { ALL_CARS, CAR_SPEC, type CarId, type Paint } from '../src/contracts.ts';
import { parseGLB, type Node } from '../src/gfx/glb.ts';
import { assemble } from '../src/gfx/monsters/coach.ts';
import { bodies, team } from '../src/gfx/monsters/rack.ts';
import { paper } from '../src/gfx/monsters/sign.ts';
import { tile } from '../src/gfx/monsters/surface.ts';
import { monsterFrame } from '../src/shared/monsters.ts';
import { ROOT } from './bundle.ts';

type V = [number, number, number];
interface Sheet { w: number; h: number; px: ArrayLike<number> }
interface Coat { color?: Sheet; mask?: Sheet; decals?: Sheet }
interface Finish { base?: ArrayLike<number>; opacity?: number; textures?: Record<string, string> }
/** What the eye needs of a vehicle: its parts, what they are made of, and the three colours the player can choose. `args` is how art/range/look.ts is asked for it */
export interface Model { args: string; nodes: readonly Node[]; table: Record<string, Finish>; coats: Map<string, Coat>; paint: V[] }
/** `a > b`: a sliver of a shows through b. `a | b`: the edges of a and b stand apart. `at` is in metres (right, up, aft), `size` in square millimetres, `from` in degrees: round the vehicle from its front, and up.
 *  Only the `sure` ones are worth a word. The others are kept in the notes, so that one of them does not look new when something else on the vehicle has moved a little */
export interface Place { what: string; at: V; size: number; from: [number, number]; sure: boolean; args: string }
/** what is known of one vehicle: the mark of its model, and for every pair of parts the places in centimetres with their size. Left and right are one */
export interface Known { is: string; places: Record<string, number[][]> }

const NOTES = `${ROOT}/art/torn.json`;
const linear = (c: number) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const colours = (p: Paint) => [p.primary, p.secondary, p.accent].map(s => [1, 3, 5].map(i => linear(parseInt(s.slice(i, i + 2), 16) / 255)) as V);

/** A picture as plain bytes, at most 1024 across. Bun shrinks it and hands it over as a PNG that is not packed */
async function sheet(file: string): Promise<Sheet | undefined> {
  if (!existsSync(file)) return;
  const { width, height } = await new Bun.Image(file).metadata(), k = Math.min(1, 1024 / Math.max(width, height));
  const png = await new Bun.Image(file).resize(Math.round(width * k), Math.round(height * k)).png({ compressionLevel: 0 }).bytes(), v = new DataView(png.buffer, png.byteOffset);
  const w = v.getUint32(16), h = v.getUint32(20), row = w * 4, packed: Uint8Array[] = []; if (png[25] !== 6) throw Error(`${file}: expected four numbers for each point`);
  for (let at = 8, size = 0; at < png.length; at += size + 12) { size = v.getUint32(at); if (v.getUint32(at + 4) === 0x49444154) packed.push(png.subarray(at + 8, at + 8 + size)); }
  const raw = inflateSync(Buffer.concat(packed)), px = new Uint8Array(row * h);
  for (let y = 0; y < h; y++) for (let i = 0, kind = raw[y * (row + 1)], at = y * row; i < row; i++, at++) {
    const a = i < 4 ? 0 : px[at - 4], b = y ? px[at - row] : 0, c = y && i >= 4 ? px[at - row - 4] : 0, pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
    px[at] = raw[at + y + 1] + (kind === 1 ? a : kind === 2 ? b : kind === 3 ? a + b >> 1 : kind === 4 ? pa <= pb && pa <= pc ? a : pb <= pc ? b : c : 0);
  }
  return { w, h, px };
}
const materials = (nodes: readonly Node[]) => [...new Set(nodes.flatMap(n => n.parts.map(p => p.material)))];
async function vehicle(id: CarId): Promise<Model> {
  const home = `${ROOT}/assets/car/${id}/`, nodes = parseGLB(await Bun.file(`${home}car.glb`).arrayBuffer()), table = JSON.parse(readFileSync(`${home}tex/materials.json`, 'utf8')) as Record<string, Finish>;
  const coats = new Map(await Promise.all(materials(nodes).map(async m => { const { color, mask, decals } = table[m]?.textures ?? {}, get = (f?: string) => f ? sheet(`${home}tex/${f}`) : undefined; return [m, { color: await get(color), mask: await get(mask), decals: await get(decals) }] as const; })));
  return { args: id, nodes, table, coats, paint: colours(CAR_SPEC[id].works) };
}
/** every shape of a monster truck's body: on each frame it fits, from near, from farther off and from afar */
function* shapes(key: string): Generator<{ frame: Parameters<typeof assemble>[0]; lod: number; made: ReturnType<typeof assemble> }> {
  const body = bodies.find(b => b.id === key)!;
  for (const frame of [...body.frames, ...key === 'matador' ? ['moonster'] as const : []]) for (const lod of [0, 1, 2]) yield { frame, lod, made: assemble(frame, lod, body) };
}
function* trucks(key: string): Generator<Model> {
  for (const { frame, lod, made: { nodes, table, signs } } of shapes(key)) {
    const { mask, decals } = signs.print(), coats = new Map<string, Coat>(materials(nodes).map(m => [m, m === 'paint' ? { mask: { w: paper, h: paper, px: mask }, decals: { w: paper, h: paper, px: decals } } : { color: tile(m) }]));
    yield { args: `${frame} --body ${key}${lod ? ` --lod ${lod}` : ''}`, nodes, table, coats, paint: colours(team(frame as 'stilts', key)) };
  }
}

interface Part { name: string; material: string; glass: boolean }
/** a vehicle taken apart into bare triangles that stand where they stand: corners with their place, direction and picture, and for every triangle its face, its part and the piece it hangs together with */
interface Soup { P: Float32Array; N: Float32Array; UV: Float32Array; T: Uint32Array; F: Float32Array; part: Uint16Array; piece: Int32Array; parts: Part[]; pieces: number }
const turn = ([x, y, z, s]: ArrayLike<number> & Iterable<number>, v: V): V => { const a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + s * a + y * c - z * b, v[1] + s * b + z * a - x * c, v[2] + s * c + x * b - y * a]; };
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], go = (a: V, b: V, t: number): V => [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t], len = (a: V) => Math.sqrt(dot(a, a));
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: V) => go([0, 0, 0], a, 1 / (len(a) || 1)), corner = (A: Float32Array, i: number): V => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]];
/** the same number for corners less than a sixteenth of a millimetre apart */
const spot = (P: Float32Array, i: number) => ((Math.round(P[i * 3] * 16e3) + 65536) * 2 ** 18 + Math.round(P[i * 3 + 2] * 16e3) + 131072) * 2 ** 17 + Math.round(P[i * 3 + 1] * 16e3) + 65536;

function lay({ nodes, table }: Model): Soup {
  const stand = (n: Node, v: V, move: boolean): V => { const t = turn(n.rotation, v), at = move ? [t[0] + n.translation[0], t[1] + n.translation[1], t[2] + n.translation[2]] as V : t; return n.parent < 0 ? at : stand(nodes[n.parent], at, move); };
  const shown = nodes.filter(n => !/^(crew|hands)/.test(n.name)).flatMap(n => n.parts.map(p => ({ n, p }))), corners = shown.reduce((m, { p }) => m + p.position.length / 3, 0), count = shown.reduce((m, { p }) => m + p.index.length / 3, 0);
  const P = new Float32Array(corners * 3), N = new Float32Array(corners * 3), UV = new Float32Array(corners * 2), T = new Uint32Array(count * 3), F = new Float32Array(count * 3), part = new Uint16Array(count), piece = new Int32Array(count), parts: Part[] = []; let c0 = 0, t0 = 0;
  for (const { n, p } of shown) {
    const c = p.position.length / 3; for (let i = 0; i < c; i++) { P.set(stand(n, corner(p.position, i), true), (c0 + i) * 3); N.set(stand(n, corner(p.normal, i), false), (c0 + i) * 3); }
    if (p.uv) UV.set(p.uv, c0 * 2); for (let i = 0; i < p.index.length; i++) T[t0 * 3 + i] = p.index[i] + c0;
    part.fill(parts.push({ name: `${n.name.replace(/[-.]?\d+$/, '').replace(/_([FRM]?)[LR]$/, (_, axle) => axle && `_${axle}`)}/${p.material}`, material: p.material, glass: (table[p.material]?.opacity ?? 1) < 1 || /glass|visor/.test(p.material) }) - 1, t0, t0 + p.index.length / 3); c0 += c; t0 += p.index.length / 3;
  }
  for (let t = 0; t < count; t++) { const a = corner(P, T[t * 3]); F.set(unit(cross(sub(corner(P, T[t * 3 + 1]), a), sub(corner(P, T[t * 3 + 2]), a))), t * 3); }
  // corners in the same place are one corner, and what hangs together by them is one piece
  const first = new Map<number, number>(), up = new Int32Array(corners), root = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < corners; i++) { const k = spot(P, i), j = first.get(k); if (j === undefined) first.set(k, i); up[i] = j ?? i; }
  for (let t = 0; t < count; t++) { const a = root(T[t * 3]); up[root(T[t * 3 + 1])] = a; up[root(T[t * 3 + 2])] = a; }
  const known = new Map<number, number>(); for (let t = 0; t < count; t++) { const k = root(T[t * 3]) * 65536 + part[t]; let n = known.get(k); if (n === undefined) known.set(k, n = known.size); piece[t] = n; }
  return { P, N, UV, T, F, part, piece, parts, pieces: known.size };
}

/** the edge of one panel that should lie on the edge of another: where they are farthest apart, which way one looks at it, and how large the slit is */
interface Gap { what: string; at: V; out: V; size: number; from: [number, number]; sides: number; face: number }
/** Edges that only one triangle has, and that run beside another such edge at most 9 mm away and come together with it somewhere. Edges the same distance apart all along are a shut line or the thickness of a sheet */
function seams({ P, N, T, F, part, parts }: Soup): Gap[] {
  const points: V[] = [], ways: V[] = [], known = new Map<number, number>(), number = new Int32Array(P.length / 3).fill(-1), edges = new Map<number, number>(), twin = 2 ** 21;
  const point = (i: number) => { let j = number[i]; if (j >= 0) return j; const k = spot(P, i), was = known.get(k); if (was === undefined) { known.set(k, j = points.push(corner(P, i)) - 1); ways.push([0, 0, 0]); } else j = was; ways[j] = go(ways[j], corner(N, i), 1); return number[i] = j; };
  for (let t = 0; t < part.length; t++) { if (parts[part[t]].glass) continue; const q = [point(T[t * 3]), point(T[t * 3 + 1]), point(T[t * 3 + 2])]; if (q[0] === q[1] || q[1] === q[2] || q[2] === q[0]) continue; for (let i = 0; i < 3; i++) { const a = q[i], b = q[(i + 1) % 3], k = Math.min(a, b) * twin + Math.max(a, b); edges.set(k, edges.has(k) ? -1 : t); } }
  const open = [...edges].filter(([, t]) => t >= 0).map(([k, t]) => [Math.floor(k / twin), k % twin, t]), near = .012, cell = ([x, y, z]: V) => (Math.floor(x / near) + 2048) * 2 ** 24 + (Math.floor(y / near) + 2048) * 4096 + Math.floor(z / near) + 2048, beside = new Map<number, number[]>(), gaps: Gap[] = [];
  open.forEach(([a, b], e) => { const d = sub(points[b], points[a]), n = Math.ceil(len(d) / near) || 1; for (let i = 0; i <= n; i++) { const k = cell(go(points[a], d, i / n)), l = beside.get(k); if (!l) beside.set(k, [e]); else if (l[l.length - 1] !== e) l.push(e); } });
  open.forEach(([a, b, t], e) => {
    const p = points[a], d = sub(points[b], p), long = len(d); if (long < .004) return;
    const way = unit(d), n = corner(F, t), out = dot(n, ways[a]) + dot(n, ways[b]) < 0 ? go([0, 0, 0], n, -1) : n, steps = Math.min(12, Math.max(4, Math.ceil(long / .012))), met: { far: number; at: V; to: V; other: number }[] = [];
    for (let i = 0; i <= steps; i++) {
      const at = go(p, d, i / steps), best = { far: near, at, to: at, other: -1 };
      for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) for (const o of beside.get(cell([at[0] + x * near, at[1] + y * near, at[2] + z * near])) ?? []) {
        const [u, v, w] = open[o]; if (o === e || w === t) continue; const q = points[u], f = sub(points[v], q), to = go(q, f, Math.max(0, Math.min(1, dot(sub(at, q), f) / (dot(f, f) || 1)))), g = sub(to, at), far = len(g);
        if (far < best.far && Math.abs(dot(g, way)) <= .5 * far && Math.abs(dot(unit(f), way)) > .8) { best.far = far; best.to = to; best.other = w; }
      }
      if (best.other >= 0) met.push(best);
    }
    if (met.length <= steps * .6) return; const wide = met.reduce((m, q) => q.far > m.far ? q : m), size = met.reduce((n, q) => n + q.far, 0) / met.length * long * 1e6;
    if (size < 8 || wide.far < .0006 || wide.far > .009 || Math.min(...met.map(q => q.far)) > .35 * wide.far || Math.abs(dot(unit(sub(wide.to, wide.at)), out)) > .8) return; // the last: one lies above the other, a step and no slit
    gaps.push({ what: [t, wide.other].map(t => parts[part[t]].name).sort().join(' | '), at: go(wide.at, sub(wide.to, wide.at), .5), out, size, from: [0, 0], sides: 0, face: 0 });
  });
  return gaps;
}

/** the colour of a triangle at a point, in the paint the works give it */
function colouring({ table, coats, paint }: Model, { P, UV, T, part, parts }: Soup) {
  const pick = (s: Sheet, u: number, v: number, c: number) => s.px[(Math.min(s.h - 1, Math.floor((v - Math.floor(v)) * s.h)) * s.w + Math.min(s.w - 1, Math.floor((u - Math.floor(u)) * s.w))) * 4 + c] / 255;
  return (t: number, at: V): V => {
    const { material } = parts[part[t]], { color, mask, decals } = coats.get(material) ?? {}; let c = Array.from(table[material]?.base ?? [.5, .5, .5]) as V; if (!color && !mask && !decals) return c;
    const [i, j, k] = T.subarray(t * 3, t * 3 + 3), a = corner(P, i), e = sub(corner(P, j), a), f = sub(corner(P, k), a), h = sub(at, a), ee = dot(e, e), ef = dot(e, f), ff = dot(f, f), he = dot(h, e), hf = dot(h, f), all = ee * ff - ef * ef || 1;
    const y = (ff * he - ef * hf) / all, z = (ee * hf - ef * he) / all, x = 1 - y - z, [u, v] = [0, 1].map(n => UV[i * 2 + n] * x + UV[j * 2 + n] * y + UV[k * 2 + n] * z);
    if (color) c = c.map((was, n) => was * linear(pick(color, u, v, n))) as V;
    if (mask) c = [0, 1, 2].map(n => paint.reduce((sum, p, m) => sum + p[n] * pick(mask, u, v, m), 0)) as V; else if (decals) c = paint[0];
    return decals ? c.map((was, n) => was + (linear(pick(decals, u, v, n)) - was) * pick(decals, u, v, 3)) as V : c;
  };
}
const apart = (a: V, b: V) => len(sub(a.map(c => c ** (1 / 2.2)) as V, b.map(c => c ** (1 / 2.2)) as V));

/** round the vehicle and up, in degrees: a child's height, a grown-up's, from a window, from a bridge */
const SIDES = [[8, 0, 4], [10, 18, 30], [5, 0, 60], [1, 0, 89]].flatMap(([n, from, up]) => Array.from({ length: n }, (_, i): [number, number] => [from + i * 360 / n, up]));
/** a patch of one piece with another all round it. `meet`: on how much of its rim the two surfaces touch. A screw head stands in front of what is around it, a lining that comes through the paint cuts it */
interface Patch { what: string; at: V; size: number; contrast: number; meet: number; part: number; from: [number, number]; sides: number }
const weight = (p: Patch) => p.size * p.contrast, sure = (p: Patch) => p.sides > 2 && p.contrast > .35 && weight(p) > 25 && p.meet > .6 && p.part < .16;
/** the same place from several sides: the one that shows most of it, and from how many it shows */
function gather(patches: Patch[]): Patch[] { const out: Patch[] = []; for (const p of patches.sort((a, b) => weight(b) - weight(a))) { const q = out.find(q => q.what === p.what && len(sub(q.at, p.at)) < .05); if (q) q.sides++; else out.push(p); } return out; }

/** Everything that looks torn on a vehicle */
export function torn(model: Model): Place[] {
  const soup = lay(model), { P, T, F, part, piece, parts } = soup, count = part.length, colour = colouring(model, soup), gaps = seams(soup), patches: [Patch[], Patch[]] = [[], []];
  const S = new Float32Array(P.length), dx = new Float32Array(count), dy = new Float32Array(count), d0 = new Float32Array(count), whole = new Float64Array(soup.pieces * 2);
  let depth = new Float32Array(0), front = new Int32Array(0), group = new Int32Array(0), size = new Int32Array(0);
  // every side twice, half a point apart: what only just shows in one picture may not show in the next, and is not sure
  for (const from of SIDES) for (const half of [0, 1] as const) {
    // draw it: what stands in front at every point, and how deep
    const [round, rise] = from.map(d => d * Math.PI / 180), eye: V = [Math.sin(round) * Math.cos(rise), Math.sin(rise), -Math.cos(round) * Math.cos(rise)], right: V = [Math.cos(round), 0, Math.sin(round)], up = cross(right, eye); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < P.length; i += 3) { const a = P[i], b = P[i + 1], c = P[i + 2], x = a * right[0] + c * right[2], y = a * up[0] + b * up[1] + c * up[2]; S[i] = x; S[i + 1] = y; S[i + 2] = -(a * eye[0] + b * eye[1] + c * eye[2]); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const px = Math.max(.0027, Math.sqrt((x1 - x0) * (y1 - y0) / 1.5e6)), W = Math.ceil((x1 - x0) / px) + 4, H = Math.ceil((y1 - y0) / px) + 4, all = W * H, h = 1.5 + half / 2; // nothing ever stands in the outermost rows and columns
    if (depth.length < all) { depth = new Float32Array(all); front = new Int32Array(all); group = new Int32Array(all); size = new Int32Array(all); } depth.fill(1e9, 0, all); front.fill(-1, 0, all); size.fill(0, 0, all); whole.fill(0);
    for (let t = 0; t < count; t++) {
      const a = T[t * 3] * 3, b = T[t * 3 + 1] * 3, c = T[t * 3 + 2] * 3, ax = (S[a] - x0) / px + h, ay = (S[a + 1] - y0) / px + h, bx = (S[b] - x0) / px + h, by = (S[b + 1] - y0) / px + h, cx = (S[c] - x0) / px + h, cy = (S[c + 1] - y0) / px + h, area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(area) < 1e-9) continue;
      whole[piece[t] * 2 + (area > 0 ? 1 : 0)] += Math.abs(area) / 2; const az = S[a + 2], bz = S[b + 2] - az, cz = S[c + 2] - az, gx = dx[t] = (bz * (cy - ay) - cz * (by - ay)) / area, gy = dy[t] = (cz * (bx - ax) - bz * (cx - ax)) / area, g0 = d0[t] = az - gx * ax - gy * ay, last = Math.floor(Math.max(ay, by, cy));
      for (let y = Math.ceil(Math.min(ay, by, cy)); y <= last; y++) { // where this row enters the triangle, and where it leaves
        let lo = 1e9, hi = -1e9; if (ay !== by && (y - ay) * (y - by) <= 0) { const x = ax + (bx - ax) * (y - ay) / (by - ay); if (x < lo) lo = x; if (x > hi) hi = x; }
        if (by !== cy && (y - by) * (y - cy) <= 0) { const x = bx + (cx - bx) * (y - by) / (cy - by); if (x < lo) lo = x; if (x > hi) hi = x; } if (cy !== ay && (y - cy) * (y - ay) <= 0) { const x = cx + (ax - cx) * (y - cy) / (ay - cy); if (x < lo) lo = x; if (x > hi) hi = x; }
        for (let x = Math.ceil(lo), i = y * W + x, z = g0 + gx * x + gy * y; x <= hi; x++, i++, z += gx) if (z < depth[i]) { depth[i] = z; front[i] = t; }
      }
    }
    for (const g of gaps) {
      const face = dot(g.out, eye); if (face < .3) continue; // from this side nobody looks at that panel
      const x = Math.round((dot(g.at, right) - x0) / px + h), y = Math.round((dot(g.at, up) - y0) / px + h); if (-dot(g.at, eye) > depth[y * W + x] + .003) continue;
      g.sides++; if (face > g.face) { g.face = face; g.from = from; }
    }
    // what hangs together in the picture, also over a corner
    const top = (i: number) => { while (group[i] !== i) i = group[i] = group[group[i]]; return i; }, same = (i: number, j: number) => front[j] >= 0 && piece[front[j]] === piece[front[i]];
    for (let i = 0; i < all; i++) { if (front[i] < 0) { group[i] = -1; continue; } group[i] = i; for (const j of same(i, i - W) ? [i - 1, i - W] : [i - 1, i - W - 1, i - W + 1]) if (same(i, j)) { const a = top(i), b = top(j); if (a < b) group[b] = a; else group[a] = b; } }
    for (let i = 0; i < all; i++) if (front[i] >= 0) size[group[i] = top(i)]++;
    const full = (g: number) => Math.max(whole[piece[front[g]] * 2], whole[piece[front[g]] * 2 + 1]), lists = new Map<number, number[]>();
    for (let i = 0; i < all; i++) { const g = group[i]; if (g < 0 || size[g] < 5 || size[g] > 6000 || size[g] > .2 * full(g)) continue; const l = lists.get(g); if (l) l.push(i); else lists.set(g, [i]); } // most of that piece is out of sight
    for (const [g, list] of lists) {
      const a = parts[part[front[g]]], round = new Map<number, { edge: number; meet: number }>(); let rim = 0; if (a.glass) continue;
      for (const i of list) for (const j of [i - 1, i + 1, i - W, i + W]) {
        if (group[j] === g) continue; rim++; const t = front[i], o = front[j]; if (o < 0) continue; let q = round.get(piece[o]); if (!q) round.set(piece[o], q = { edge: 0, meet: 0 }); q.edge++;
        const x = j % W, off = Math.abs(d0[t] + dx[t] * x + dy[t] * ((j - x) / W) - depth[j]); if (off < .0012 || off < 1.6 * Math.hypot(dx[t] - dx[o], dy[t] - dy[o])) q.meet++;
      }
      const [other, { edge, meet }] = [...round].reduce((m, q) => q[1].edge > m[1].edge ? q : m, [-1, { edge: 0, meet: 0 }]); if (edge < .7 * rim || meet < .5 * edge) continue;
      const spot = (i: number): V => { const x = (i % W - h) * px + x0, y = (Math.floor(i / W) - h) * px + y0, z = depth[i]; return [0, 1, 2].map(n => x * right[n] + y * up[n] - z * eye[n]) as V; }, step = Math.max(1, Math.floor(list.length / 24)); let at: V = [0, 0, 0], n = 0, differ = 0, pairs = 0, b = a;
      for (let q = 0; q < list.length; q += step) {
        const i = list[q], p = spot(i); at = go(at, p, 1); n++;
        for (let d = 1, j = -1; d < 40 && j < 0; d++) { j = [i + d, i - d, i + d * W, i - d * W].find(j => j >= 0 && j < all && front[j] >= 0 && piece[front[j]] === other) ?? -1; if (j >= 0) { b = parts[part[front[j]]]; differ += apart(colour(front[i], p), colour(front[j], spot(j))); pairs++; } }
      }
      const [home] = a.name.split('/'); if (!pairs || b.glass || b.name.startsWith(`${home}/`) && /^(wheel|axle|interior)/.test(home)) continue; // spokes, bolts and stitches show through each other all the time
      patches[half].push({ what: `${a.name} > ${b.name}`, at: go([0, 0, 0], at, 1 / n), size: list.length * px * px * 1e6, contrast: differ / pairs, meet: meet / edge, part: list.length / full(g), from, sides: 1 });
    }
  }
  const [one, two] = patches.map(gather), places: Place[] = [], args = model.args, again = (p: Patch, l: Patch[]) => l.find(q => q.what === p.what && len(sub(q.at, p.at)) < .05);
  for (const [p, q] of [...one.map(p => [p, again(p, two)] as const), ...two.filter(p => !again(p, one)).map(p => [p] as const)]) if (p.sides > 1 && p.contrast > .25 && weight(p) > 15) places.push({ what: p.what, at: p.at, size: p.size, from: p.from, sure: sure(p) && q !== undefined && sure(q), args });
  // a slit in the paint, unless there is something right behind it: then it is a step or a lining, and nobody looks into the car
  for (const g of gaps) if (g.sides && g.size > 12 && g.what.includes('/paint') && !behind(soup, g)) places.push({ what: g.what, at: g.at, size: g.size, from: g.from, sure: g.sides > 3 && g.size > 20, args });
  return places;
}
/** is there anything within a centimetre behind it */
function behind({ P, T, F, part }: Soup, { at, out }: Gap): boolean {
  const from = go(at, out, .002);
  for (let t = 0; t < part.length; t++) {
    const n = corner(F, t), slope = dot(n, out); if (Math.abs(slope) < 1e-6) continue; const [a, b, c] = [0, 1, 2].map(i => corner(P, T[t * 3 + i])), far = dot(n, sub(from, a)) / slope; if (far < 1e-6 || far > .01) continue;
    const q = go(from, out, -far); if (dot(n, cross(sub(b, a), sub(q, a))) >= 0 && dot(n, cross(sub(c, b), sub(q, b))) >= 0 && dot(n, cross(sub(a, c), sub(q, c))) >= 0) return true;
  }
  return false;
}

const centi = ({ at: [x, y, z], size }: Place) => [Math.round(Math.abs(x) * 100), Math.round(y * 100), Math.round(z * 100), Math.round(size)];
const near = ([x, y, z]: number[], [u, v, w]: number[]) => Math.hypot(x - u, y - v, z - w) <= 6, sorted = (places: readonly Place[]) => [...places].sort((a, b) => b.size - a.size);
/** the sure ones that are not in the notes, or have grown a good deal since. Left and right, and the three shapes of a truck, are told once */
export function fresh(places: readonly Place[], known?: Known): Place[] {
  const out: Place[] = [];
  for (const p of sorted(places)) { const c = centi(p); if (p.sure && !known?.places[p.what]?.some(k => near(k, c) && c[3] <= 2 * k[3] + 100) && !out.some(o => o.what === p.what && near(centi(o), c))) out.push(p); }
  return out;
}
/** how the notes keep them */
export function notes(places: readonly Place[]): Known['places'] {
  const out: Known['places'] = {};
  for (const p of sorted(places)) { const c = centi(p), list = out[p.what] ??= []; if (!list.some(k => near(k, c))) list.push(c); }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a < b ? -1 : 1));
}
const shell = (id: string) => bodies.some(b => b.id === id), file = (id: string) => `${ROOT}/assets/car/${id}/car.glb`;
/** every vehicle with a model of its own, and every body of the monster trucks */
export const everything = () => [...[...ALL_CARS].filter(id => existsSync(file(id))), ...bodies.map(b => b.id)];
/** Twelve figures that stay the same as long as the shape does. The trucks are drawn by the game itself, so theirs counts tenths of a millimetre: the last bit of a sine is not the same on every computer */
export function mark(id: string): string {
  const hash = new Bun.CryptoHasher('sha256');
  if (shell(id)) for (const { frame, lod, made } of shapes(id)) for (const n of made.nodes) { hash.update(`${frame} ${lod} ${n.name} ${n.parent}`); for (const p of [n, ...n.parts]) 'material' in p ? hash.update(p.material).update(Int32Array.from(p.position, v => Math.round(v * 1e4))).update(p.index) : hash.update(Int32Array.from([...p.translation, ...p.rotation], v => Math.round(v * 1e4))); }
  else hash.update(readFileSync(file(id))).update(readFileSync(file(id).replace('car.glb', 'tex/materials.json'), 'utf8').replaceAll('\r', ''));
  return hash.digest('hex').slice(0, 12);
}
type Book = Record<string, Known>;
const read = (): Book => existsSync(NOTES) ? JSON.parse(readFileSync(NOTES, 'utf8')) : {}, changed = (book: Book) => everything().filter(id => book[id]?.is !== mark(id));
async function look(ids: readonly string[]) { const found: Record<string, Place[]> = {}; for (const id of ids) { const list: Place[] = found[id] = []; for (const m of shell(id) ? trucks(id) : [await vehicle(id as CarId)]) list.push(...torn(m)); } return found; }
/** A few seconds for each of them. Helpers share out a longer list, every one a process of its own */
async function measure(ids: readonly string[]): Promise<Record<string, Place[]>> {
  const hands = Math.min(6, availableParallelism() >> 2, ids.length >> 1); if (hands < 2) return look(ids);
  return Object.assign({}, ...await Promise.all(Array.from({ length: hands }, async (_, h) => {
    const p = Bun.spawn([process.execPath, import.meta.path, '--for', ids.filter((_, i) => i % hands === h).join()], { cwd: ROOT, stdin: 'ignore', stdout: 'pipe', stderr: 'inherit' }), said = await new Response(p.stdout).text();
    if (await p.exited) throw Error('one of the helpers of tools/torn.ts gave up'); return JSON.parse(said) as Record<string, Place[]>;
  })));
}
/** What nobody has looked at yet on everything that has changed since the notes were written, in words. This is what the test asks */
export async function news(): Promise<string[]> { const book = read(), ids = changed(book), found = await measure(ids); return ids.map(id => [id, fresh(found[id], book[id])] as const).filter(([, places]) => places.length).map(([id, places]) => tell(id, places)); }
/** in words, with the command that shows it */
export function tell(id: string, places: readonly Place[]): string {
  const cm = (v: number, one: string, other: string) => `${Math.abs(Math.round(v * 100))} cm ${v < 0 ? other : one}`, some = places.slice(0, 6).filter(p => p.args === places[0].args);
  return [`${id}: ${places.length === 1 ? 'one place' : `${places.length} places`} nobody has looked at yet`,
    ...places.slice(0, 12).map(({ what, at, size }) => `  ${what.replace(' > ', ' shows through ').replace(' | ', ' does not meet ')}, ${Math.round(size)} mm², ${cm(at[0], 'right', 'left')}, ${cm(at[1], 'up', 'down')}, ${cm(at[2], 'behind', 'ahead of')} the middle`), ...places.length > 12 ? [`  and ${places.length - 12} more`] : [],
    `  To see ${places.length > 1 ? 'them' : 'it'}:  bun art/range/look.ts ${places[0].args} --views "${some.map(({ at, from }) => [...from, .6, 20, ...[at[1], at[2], at[0]].map(v => +v.toFixed(2))].join(':')).join()}" --size 600x450 --out shots/torn-${id}.jpg`,
    `  Torn? Mend it. Meant to be like that?  bun tools/torn.ts ${id} --keep`].join('\n');
}

if (import.meta.main) {
  const args = Bun.argv.slice(2), named = args.filter(a => !a.startsWith('--')), book = read(), every = everything(), lost = named.filter(id => args[0] !== '--for' && !every.includes(id)), open: string[] = [];
  if (args[0] === '--for') console.log(JSON.stringify(await look(args[1].split(',')))); // one of the helpers
  else if (lost.length) { console.log(`There is no ${lost.join(' and no ')} here, only ${every.join(' ')}`); process.exitCode = 1; }
  else {
    const ids = named.length ? named : changed(book), found = await measure(ids), keep = args.includes('--keep');
    for (const id of ids) { const places = fresh(found[id], book[id]); if (places.length && !keep) { open.push(id); console.log(`${tell(id, places)}\n`); } else book[id] = { is: mark(id), places: notes(found[id]) }; }
    if (ids.length > open.length) writeFileSync(NOTES, `{\n${every.filter(id => book[id]).map(id => `"${id}": ${JSON.stringify(book[id])}`).join(',\n')}\n}\n`);
    console.log(open.length ? `${open.length} of ${ids.length} to look at: ${open.join(' ')}` : !ids.length ? 'Nothing has changed since it was last looked over' : keep ? `Kept: ${ids.join(' ')}` : `${ids.length} looked over, nothing new`); process.exitCode = open.length ? 1 : 0;
  }
}
