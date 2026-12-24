/**
 * Draws stages so that they can be judged by eye, without the game.
 *   bun tools/stage-map.ts <stage> [--only map,profile,sections,eye,detail] [--at s1,s2,...] [--out dir] [--name text]
 * <stage> is an id from EVERY (glen-1) or place:seed[:length[:difficulty]] (glen:123:3000:0.5).
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PLACES, type Ground, type GroundHit, type PlaceId, type ScatterGroup, type StageData, type StageSpec } from '../src/contracts.ts';
import { EVERY, createGround, generateStage, stageById } from '../src/stage/index.ts';
import { PLACE, type OldPlace } from '../src/stage/places.ts';
import { SPECIES, treesOf } from '../src/stage/species.ts';
import { TileIndex } from '../src/stage/tiles.ts';
import { Noise2 } from '../src/shared/noise.ts';
import { hash01 } from '../src/shared/rng.ts';

type RGB = [number, number, number];
/** a later place's own tree or bush, which none of the names below knows: what its table says about it */
const newcomer = (p: PlaceId, kind: string) => {
  if (/spruce|pine|birch|larch|olive|dead_tree/.test(kind)) return null;
  const all = SPECIES[p], own = Object.entries(all).flatMap(([list, of]) => (of as readonly { kind: string; height: number }[]).filter(s => s.kind === kind).map(s => ({ list, height: s.height })))[0];
  return own ? { ...own, tree: treesOf(p).has(kind) } : null;
};
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x), lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------------------------------------ pictures
class Img {
  px: Uint8Array;
  constructor(public w: number, public h: number, fill: RGB = [20, 22, 24]) { this.px = new Uint8Array(w * h * 3); for (let i = 0; i < w * h; i++) this.px.set(fill, i * 3); }
  set(x: number, y: number, c: RGB, a = 1) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const o = (y * this.w + x) * 3; for (let k = 0; k < 3; k++) this.px[o + k] = clamp(lerp(this.px[o + k], c[k], a), 0, 255); }
  rect(x: number, y: number, w: number, h: number, c: RGB, a = 1) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c, a); }
  dot(x: number, y: number, r: number, c: RGB, a = 1) { for (let j = Math.floor(-r); j <= r; j++) for (let i = Math.floor(-r); i <= r; i++) if (i * i + j * j <= r * r) this.set(x + i, y + j, c, a); }
  line(x0: number, y0: number, x1: number, y1: number, c: RGB, w = 1, a = 1) { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 1.5) + 1; for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), y = lerp(y0, y1, i / n); if (w <= 1.2) this.set(x, y, c, a); else this.dot(x, y, w / 2, c, a); } }
  blit(o: Img, x: number, y: number) { for (let j = 0; j < o.h; j++) { if (y + j < 0 || y + j >= this.h) continue; this.px.set(o.px.subarray(j * o.w * 3, (j * o.w + Math.min(o.w, this.w - x)) * 3), ((y + j) * this.w + x) * 3); } }
  text(x: number, y: number, s: string, c: RGB = [255, 255, 255], k = 2, shade = true) { s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase(); if (shade) this.rect(x - k, y - k, s.length * 4 * k + k, 7 * k, [0, 0, 0], 0.55); for (const ch of s) { const g = FONT[ch] ?? 0; for (let i = 0; i < 15; i++) if ((g >> (14 - i)) & 1) this.rect(x + (i % 3) * k, y + ((i / 3) | 0) * k, k, k, c); x += 4 * k; } }
  save(file: string) {
    const raw = new Uint8Array((this.w * 3 + 1) * this.h); for (let y = 0; y < this.h; y++) raw.set(this.px.subarray(y * this.w * 3, (y + 1) * this.w * 3), y * (this.w * 3 + 1) + 1);
    const chunk = (type: string, data: Uint8Array) => { const b = Buffer.alloc(data.length + 12); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); b.set(data, 8); b.writeUInt32BE(Number(Bun.hash.crc32(b.subarray(4, data.length + 8))) >>> 0, data.length + 8); return b; };
    const head = Buffer.alloc(13); head.writeUInt32BE(this.w, 0); head.writeUInt32BE(this.h, 4); head[8] = 8; head[9] = 2;
    writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 5 })), chunk('IEND', new Uint8Array(0))])); console.log(file);
  }
}
const FONT: Record<string, number> = {}; { // three by five dots each
  const g: Record<string, string> = { A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100', Q: '010101101111011', R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010', Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110', 4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001110', '-': '000000111000000', '.': '000000000000010', ',': '000000000010100', "'": '010010000000000', '/': '001001010100100', '%': '101001010100101', ':': '000010000010000', '+': '000010111010000', '(': '010100100100010', ')': '010001001001010' };
  for (const k in g) FONT[k] = parseInt(g[k], 2);
}
const GRADE_COLOR: RGB[] = [[255, 40, 180], [235, 40, 40], [245, 110, 30], [250, 180, 30], [220, 225, 50], [120, 215, 80], [90, 190, 235]];

// ------------------------------------------------------------------------------------------------ map from above
function drawMap(st: StageData, g: Ground, size = 1500): Img {
  const r = st.road; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < r.count; i++) { x0 = Math.min(x0, r.x[i]); x1 = Math.max(x1, r.x[i]); z0 = Math.min(z0, r.z[i]); z1 = Math.max(z1, r.z[i]); }
  const pad = 160, m = Math.max(x1 - x0, z1 - z0) / 2 + pad, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; x0 = cx - m; z0 = cz - m; const k = size / (2 * m), img = new Img(size, size), out: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, wet: 0, s: 0, d: 0 };
  const mask = maskReader(st), snow = PLACE[st.spec.place].snow, dry = PLACE[st.spec.place].like === 'terra';
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const X = x0 + (x + 0.5) / k, Z = z0 + (y + 0.5) / k, e = 1.5 / k, h = g.height(X, Z), gx = (g.height(X + e, Z) - h) / e, gz = (g.height(X, Z + e) - h) / e;
    const l = (0.75 + 0.55 * (gx * 0.7 + gz * 0.7)) / Math.sqrt(1 + gx * gx + gz * gz), q = mask(X, Z), can = q[1] / 255, rock = q[2] / 255, grow = q[3] / 255;
    let c: RGB = snow ? [205, 212, 224] : dry ? [190, 128, 84] : [150, 138, 98]; const mix = (d: RGB, t: number) => { c = [lerp(c[0], d[0], t), lerp(c[1], d[1], t), lerp(c[2], d[2], t)]; };
    mix(dry ? [168, 140, 88] : snow ? [190, 200, 215] : [124, 130, 78], grow * 0.7); mix([58, 78, 56], can * 0.6); mix([128, 126, 124], rock * 0.85);
    let light = clamp(l * 1.25, 0.25, 1.6); if (st.terrain.lakes.some(a => h < a.y && (X - a.x) ** 2 + (Z - a.z) ** 2 < a.radius ** 2)) { c = [70, 98, 122]; light = 1; } else if (q[0] > 200) mix([86, 104, 120], 0.6);
    const con = Math.abs(((h % 20) + 20) % 20); if (con < Math.hypot(gx, gz) / k * 0.8) light *= 0.86; img.set(x, y, [c[0] * light, c[1] * light, c[2] * light]);
  }
  void out; const P = (x: number, z: number): [number, number] => [(x - x0) * k, (z - z0) * k];
  const woods = treesOf(st.spec.place);
  for (const s of st.scatter) { const tree = woods.has(s.kind), rock = /boulder|kopje|termite/.test(s.kind), own = newcomer(st.spec.place, s.kind), broad = /birch|olive|acacia/.test(s.kind) || !!own && !/spruce|pine/.test(own.list); if (!tree && !rock) continue; for (let i = 0; i < s.count; i++) { const [x, y] = P(s.data[i * 8], s.data[i * 8 + 2]); img.dot(x, y, tree ? Math.max(0.6, 1.5 * k) : 0.5, tree ? (broad ? [150, 128, 50] : [26, 48, 34]) : [190, 190, 185], tree ? 0.75 : 0.9); } }
  // road coloured by the note that governs it
  const paint = new Uint8Array(r.count).fill(9); for (const n of st.notes) if (n.kind === 'corner') { const half = Math.max(6, n.apex - n.s); for (let s = n.s; s < n.apex + half; s++) { const i = Math.round(s - r.s0); if (i >= 0 && i < r.count) paint[i] = n.grade!; } }
  for (let i = 1; i < r.count; i++) { const [a, b] = P(r.x[i - 1], r.z[i - 1]), [c, d] = P(r.x[i], r.z[i]), s = i + r.s0, live = s >= 0 && s <= r.length; img.line(a, b, c, d, !live ? [150, 150, 150] : paint[i] < 9 ? GRADE_COLOR[paint[i]] : [250, 250, 245], Math.max(2.4, 7 * k)); }
  const PC: Record<string, RGB> = { crowd: [255, 90, 200], wall: [40, 40, 40], tape: [255, 230, 0], arrow_L: [255, 0, 0], arrow_R: [255, 0, 0], marshal: [255, 150, 0], barn: [170, 30, 20], cabin: [170, 80, 40], timber: [160, 100, 40], parked: [60, 120, 255], parapet: [30, 30, 30], barrier: [220, 220, 255], fence: [90, 60, 30], bale: [230, 210, 110], bridge: [0, 0, 0], lit: [255, 170, 30], house: [170, 30, 20], church: [120, 20, 160], star: [255, 60, 0], sleigh: [220, 0, 0], reindeer: [120, 70, 30], snowman: [0, 120, 255], lantern: [255, 220, 90] };
  for (const p of st.props) { const c = PC[p.type]; if (p.path) for (let i = 3; i < p.path.length; i += 3) { const [a, b] = P(p.path[i - 3], p.path[i - 1]), [d, e] = P(p.path[i], p.path[i + 2]); img.line(a, b, d, e, c ?? [200, 200, 200], 2); } else if (c) { const [a, b] = P(p.x, p.z); img.dot(a, b, 2.5, c); } }
  for (const c of st.cameras) { const [a, b] = P(c.x, c.z); img.dot(a, b, 3, c.kind === 'heli' ? [170, 120, 255] : [0, 230, 255]); }
  const spot = (s: number, d: number) => { const i = clamp(Math.round(s - r.s0), 0, r.count - 1); return P(r.x[i] + Math.cos(r.psi[i]) * d, r.z[i] - Math.sin(r.psi[i]) * d); };
  for (const n of st.notes) { const [x, y] = spot(n.apex, (n.dir === 'L' ? 1 : -1) * 26), t = n.kind === 'corner' ? `${n.dir}${n.grade === 0 ? 'H' : n.grade}${n.mods.includes('tightens') ? '-' : n.mods.includes('opens') ? '+' : ''}${n.mods.includes('overcrest') ? ' OC' : ''}` : n.kind.toUpperCase(); img.text(x - t.length * 4, y - 5, t, n.kind === 'corner' ? GRADE_COLOR[n.grade!] : [255, 255, 255]); }
  for (let s = 0; s <= r.length; s += 500) { const [x, y] = spot(s, 0); img.dot(x, y, 4, [0, 0, 0]); img.text(x + 6, y + 6, `${s}`, [180, 255, 255]); }
  { const [x, y] = spot(0, 0); img.text(x - 20, y - 24, 'START', [120, 255, 120], 3); const [a, b] = spot(r.length, 0); img.text(a - 20, b - 24, 'FINISH', [255, 120, 120], 3); }
  img.text(12, 12, `${st.spec.name}  ${st.spec.id}  ${Math.round(r.length)} M  SEED ${st.spec.seed}  D ${st.spec.difficulty}`, [255, 255, 255], 3); img.rect(12, size - 20, 200 * k, 4, [255, 255, 255]); img.text(14, size - 40, '200 M'); return img;
}
function maskReader(st: StageData) { // finest level, blended between samples as the renderer does
  const L = st.terrain.levels, dex = L.map(l => new TileIndex(l)), out = [0, 0, 0, 0];
  return (x: number, z: number, from = 0): number[] => { for (let q = from; q < 5; q++) { const l = L[q], ix = Math.floor(x / l.cell / 64), iz = Math.floor(z / l.cell / 64), t = dex[q].find(ix, iz); if (t < 0) continue; const u = x / l.cell - ix * 64 + 1, v = z / l.cell - iz * 64 + 1, i = u | 0, j = v | 0, a = u - i, b = v - j, o = (t * 4489 + j * 67 + i) * 4, m = l.mask; for (let k = 0; k < 4; k++) out[k] = (m[o + k] * (1 - a) + m[o + 4 + k] * a) * (1 - b) + (m[o + 268 + k] * (1 - a) + m[o + 272 + k] * a) * b; return out; } out.fill(0); return out; };
}

// ------------------------------------------------------------------------------------------------ height profile and cross-sections
function drawProfile(st: StageData, g: Ground, w = 1500, h = 330): Img {
  const img = new Img(w, h, [245, 245, 240]), r = st.road; let lo = 1e9, hi = -1e9; const side: Float32Array[] = [new Float32Array(r.count), new Float32Array(r.count)];
  for (let i = 0; i < r.count; i++) { for (const q of [0, 1]) side[q][i] = g.height(r.x[i] + Math.cos(r.psi[i]) * (q ? 14 : -14), r.z[i] - Math.sin(r.psi[i]) * (q ? 14 : -14)); lo = Math.min(lo, r.y[i], side[0][i], side[1][i]); hi = Math.max(hi, r.y[i], side[0][i], side[1][i]); }
  const Y = (v: number) => h - 30 - ((v - lo) / Math.max(10, hi - lo)) * (h - 70), X = (i: number) => (i / (r.count - 1)) * (w - 20) + 10;
  for (let i = 1; i < r.count; i++) { img.line(X(i - 1), Y(side[0][i - 1]), X(i), Y(side[0][i]), [150, 190, 130]); img.line(X(i - 1), Y(side[1][i - 1]), X(i), Y(side[1][i]), [190, 160, 120]); }
  for (let i = 1; i < r.count; i++) img.line(X(i - 1), Y(r.y[i - 1]), X(i), Y(r.y[i]), [30, 30, 30], 2);
  for (const n of st.notes) if (n.kind !== 'corner') img.text(X(n.apex - r.s0) - 10, Y(r.y[clamp(Math.round(n.apex - r.s0), 0, r.count - 1)]) - 22, n.kind, [255, 255, 255], 2);
  for (let s = 0; s < r.length; s += 250) img.text(X(s - r.s0), h - 18, `${s}`, [255, 255, 255], 2); img.text(10, 8, `HEIGHT ${lo.toFixed(0)} - ${hi.toFixed(0)} M   GREEN 14 M LEFT  BROWN 14 M RIGHT`, [255, 255, 255], 2); return img;
}
function drawSections(st: StageData, g: Ground): Img {
  const r = st.road, n = Math.ceil(r.length / 100), cols = 4, W = 470, H = 150, img = new Img(W * cols, H * Math.ceil(n / cols), [245, 245, 240]), hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, wet: 0, s: 0, d: 0 };
  for (let q = 0; q < n; q++) {
    const s = q * 100 + 20, i = Math.round(s - r.s0), ox = (q % cols) * W, oy = ((q / cols) | 0) * H, k = 18, base = r.y[i]; img.rect(ox, oy, W - 3, 1, [120, 120, 120]); let py = 0;
    for (let x = 0; x < W - 4; x++) { const d = (x - W / 2) / k, X = r.x[i] + Math.cos(r.psi[i]) * d, Z = r.z[i] - Math.sin(r.psi[i]) * d; g.sample(X, Z, hit); const y = clamp(oy + H * 0.6 - (hit.y - base) * k, oy + 2, oy + H - 2), on = Math.abs(hit.d) < (hit.d < 0 ? r.halfL[i] : r.halfR[i]); for (let v = Math.round(y); v < oy + H - 2; v++) img.set(ox + x, v, hit.wet > 0.76 ? [90, 140, 200] : on ? [150, 145, 135] : hit.surface === 12 ? [110, 110, 115] : [150, 130, 95]); if (x) img.line(ox + x - 1, py, ox + x, y, [20, 20, 20]); py = y; }
    img.text(ox + 6, oy + 6, `S ${s}  (13 M EACH SIDE)`, [255, 255, 255], 2);
  }
  return img;
}

// ------------------------------------------------------------------------------------------------ what the driver sees
interface Look { sky: RGB; low: RGB; fog: number; sun: [number, number, number]; sunColor: RGB; amb: RGB; ground: RGB; grass: RGB; road: RGB; rock: RGB; floor: RGB; fuzz: number }
const LOOK: Record<OldPlace, Look> = {
  glen: { sky: [172, 178, 182], low: [196, 199, 198], fog: 1 / 520, sun: [0.3, 0.75, -0.5], sunColor: [60, 60, 58], amb: [150, 154, 158], ground: [92, 78, 52], grass: [112, 102, 58], road: [128, 122, 112], rock: [112, 112, 108], floor: [66, 54, 40], fuzz: 0.4 },
  jarvi: { sky: [150, 178, 208], low: [240, 214, 168], fog: 1 / 2600, sun: [-0.75, 0.28, -0.5], sunColor: [190, 140, 74], amb: [92, 104, 124], ground: [120, 104, 62], grass: [150, 132, 66], road: [196, 176, 142], rock: [140, 136, 130], floor: [96, 88, 52], fuzz: 0.35 },
  fjell: { sky: [84, 106, 150], low: [150, 160, 186], fog: 1 / 1500, sun: [0.4, 0.7, 0.4], sunColor: [36, 44, 66], amb: [138, 156, 190], ground: [225, 230, 238], grass: [222, 228, 236], road: [206, 212, 222], rock: [110, 112, 120], floor: [220, 225, 234], fuzz: 0.05 },
  col: { sky: [150, 168, 190], low: [205, 212, 216], fog: 1 / 2400, sun: [0.5, 0.7, -0.4], sunColor: [130, 122, 104], amb: [112, 122, 134], ground: [108, 100, 74], grass: [116, 118, 70], road: [70, 72, 76], rock: [138, 134, 128], floor: [94, 84, 58], fuzz: 0.2 },
  terra: { sky: [140, 172, 208], low: [232, 208, 178], fog: 1 / 3200, sun: [0.7, 0.42, 0.45], sunColor: [180, 144, 98], amb: [96, 98, 108], ground: [172, 112, 70], grass: [168, 142, 84], road: [188, 112, 66], rock: [156, 104, 72], floor: [150, 110, 72], fuzz: 0.2 },
};

/** corner points of the coarsest mesh of a stone or wall piece, three numbers each */
const rockCache = new Map<string, Float32Array>();
function rockMesh(kind: string): Float32Array {
  const hit = rockCache.get(kind); if (hit) return hit; let out = new Float32Array(0);
  try {
    const f = readFileSync(join(import.meta.dir, `../assets/rocks/${kind}.glb`)), b = f.buffer.slice(f.byteOffset, f.byteOffset + f.length), v = new DataView(b), jl = v.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, jl))), bin = 28 + jl, m = j.meshes.at(-1).primitives[0], pa = j.accessors[m.attributes.POSITION], ia = j.accessors[m.indices], pv = j.bufferViews[pa.bufferView], iv = j.bufferViews[ia.bufferView];
    const po = bin + (pv.byteOffset ?? 0) + (pa.byteOffset ?? 0), st = pv.byteStride ?? 12, io = bin + (iv.byteOffset ?? 0) + (ia.byteOffset ?? 0); out = new Float32Array(ia.count * 3);
    for (let i = 0; i < ia.count; i++) { const k = ia.componentType === 5123 ? v.getUint16(io + i * 2, true) : v.getUint32(io + i * 4, true); for (let q = 0; q < 3; q++) out[i * 3 + q] = v.getFloat32(po + k * st + q * 4, true); }
  } catch { /* no model yet: nothing drawn */ }
  rockCache.set(kind, out); return out;
}

export class Eye {
  private mask; private n = new Noise2(5); private trees: { kind: string; d: Float32Array; i: number }[] = [];
  constructor(private st: StageData, private g: Ground) { this.mask = maskReader(st); }
  view(x: number, y: number, z: number, psi: number, pitch: number, W = 960, H = 540, fov = 62): Img {
    const st = this.st, g = this.g, L = LOOK[PLACE[st.spec.place].like], img = new Img(W, H), depth = new Float32Array(W * H).fill(1e9), f = W / 2 / Math.tan((fov * Math.PI) / 360), hz = H / 2 + f * Math.tan(pitch), fx = -Math.sin(psi), fz = -Math.cos(psi), rx = Math.cos(psi), rz = -Math.sin(psi), r = st.road, n = this.n, snow = st.spec.place === 'fjell';
    const sl = Math.hypot(...L.sun), sun = L.sun.map(v => v / sl), fogged = (c: RGB, t: number): RGB => { const k = 1 - Math.exp(-t * L.fog); return [lerp(c[0], L.low[0], k), lerp(c[1], L.low[1], k), lerp(c[2], L.low[2], k)]; };
    for (let v = 0; v < H; v++) { const t = clamp((hz - v) / (H * 0.7), 0, 1); for (let u = 0; u < W; u++) img.set(u, v, [lerp(L.low[0], L.sky[0], t), lerp(L.low[1], L.sky[1], t), lerp(L.low[2], L.sky[2], t)]); }
    const shadeAt = (X: number, Z: number, t: number): { c: RGB; lift: number } => {
      const e = Math.max(0.12, t * 0.004), h = g.height(X, Z), gx = (g.height(X + e, Z) - g.height(X - e, Z)) / (2 * e), gz = (g.height(X, Z + e) - g.height(X, Z - e)) / (2 * e), inv = 1 / Math.sqrt(1 + gx * gx + gz * gz), q = this.mask(X, Z, t > 160 ? 1 : 0), wet = q[0] / 255, can = q[1] / 255, rock = q[2] / 255, grow = q[3] / 255;
      let c: RGB; const speck = 1 + (0.2 * n.at(X * 5.1, Z * 5.1) + 0.16 * n.at(X * 1.3, Z * 1.3) + 0.12 * n.at(X / 7, Z / 7)) * (t < 200 ? 1 : 0.4); let lift = 0; this.hit(X, Z); const on = this.onRoad;
      const base: RGB = [lerp(L.ground[0], L.floor[0], can), lerp(L.ground[1], L.floor[1], can), lerp(L.ground[2], L.floor[2], can)];
      c = [lerp(base[0], L.grass[0], grow), lerp(base[1], L.grass[1], grow), lerp(base[2], L.grass[2], grow)];
      if (grow > 0.05 && t < 90) { const b = n.at(X * 7.3, Z * 7.3) * 0.5 + n.at(X * 2.2, Z * 2.2) * 0.5; lift = L.fuzz * grow * Math.max(0, 0.45 + b) * (1 - smooth(50, 90, t)); c = [c[0] * (0.72 + 0.5 * (b + 0.4)), c[1] * (0.72 + 0.5 * (b + 0.4)), c[2] * (0.72 + 0.5 * (b + 0.4))]; }
      c = [lerp(c[0], L.rock[0], rock), lerp(c[1], L.rock[1], rock), lerp(c[2], L.rock[2], rock)]; c = [lerp(c[0], L.road[0], on), lerp(c[1], L.road[1], on), lerp(c[2], L.road[2], on)];
      const dl = Math.max(0, (-gx * sun[0] + sun[1] - gz * sun[2]) * inv), up = 0.55 + 0.45 * inv, sh = 1 - can * 0.45; const dark = 1 - 0.38 * smooth(0.25, 0.74, wet) * (snow ? 0 : 1);
      for (let k = 0; k < 3; k++) c[k] = (c[k] / 165) * (L.amb[k] * up * up + L.sunColor[k] * dl * 1.3) * sh * speck * dark;
      const lake = st.terrain.lakes.some(a => h < a.y + 0.02 && (X - a.x) ** 2 + (Z - a.z) ** 2 < a.radius ** 2);
      if (wet > 0.75 || lake) { const k = lake ? 0.8 : smooth(0.75, 0.8, wet) * lerp(0.35, 0.85, clamp(t / 14, 0, 1)); c = [lerp(c[0] * 0.6, L.sky[0] * 0.92, k), lerp(c[1] * 0.6, L.sky[1] * 0.92, k), lerp(c[2] * 0.6, L.sky[2] * 0.92, k)]; lift = 0; }
      return { c: fogged(c, t), lift };
    };
    for (let u = 0; u < W; u++) {
      const a = (u + 0.5 - W / 2) / f, dx = fx + rx * a, dz = fz + rz * a, len = Math.hypot(dx, dz); let top = H, t = 0.8, prev: RGB | null = null;
      while (t < 9000 && top > 0) {
        const X = x + dx * t, Z = z + dz * t; let h = this.lakeTop(X, Z, g.height(X, Z)); const v0 = hz - (f * (h + 0.6 - y)) / t;
        if (v0 < top) { const s = shadeAt(X, Z, t * len); h += s.lift; const v = Math.max(0, Math.ceil(hz - (f * (h - y)) / t)); if (v < top) { const p = prev ?? s.c, span = Math.min(H, top) - v; for (let q = v; q < top && q < H; q++) { const k = span > 1 ? (q - v) / span : 0, o = q * W + u; depth[o] = t; img.px[o * 3] = clamp(lerp(s.c[0], p[0], k), 0, 255); img.px[o * 3 + 1] = clamp(lerp(s.c[1], p[1], k), 0, 255); img.px[o * 3 + 2] = clamp(lerp(s.c[2], p[2], k), 0, 255); } top = v; prev = s.c; } }
        t += Math.max(0.03, t * 0.0045);
      }
    }
    const project = (X: number, Y: number, Z: number): [number, number, number] => { const a = X - x, b = Z - z, w = a * fx + b * fz, s = a * rx + b * rz; return [W / 2 + (f * s) / w, hz - (f * (Y - y)) / w, w]; };
    const put = (u: number, v: number, t: number, c: RGB) => { if (u < 0 || v < 0 || u >= W || v >= H) return; const o = (v | 0) * W + (u | 0); if (depth[o] < t) return; depth[o] = t; const q = fogged(c, t); img.px[o * 3] = clamp(q[0], 0, 255); img.px[o * 3 + 1] = clamp(q[1], 0, 255); img.px[o * 3 + 2] = clamp(q[2], 0, 255); };
    const lit = (c: RGB, k: number): RGB => [(c[0] / 165) * (L.amb[0] + L.sunColor[0] * 0.6) * k, (c[1] / 165) * (L.amb[1] + L.sunColor[1] * 0.6) * k, (c[2] / 165) * (L.amb[2] + L.sunColor[2] * 0.6) * k];
    // ---- plants as shaded cut-outs, stones and walls as the coarse meshes the game has
    const meshes: ScatterGroup[] = [];
    for (const s of st.scatter) {
      const K = s.kind, own = newcomer(st.spec.place, K), mine = own?.tree && !/acacia/.test(K) ? own.list : '', conifer = /^spruce|snow_spruce|larch/.test(K) || mine === 'spruce', pine = /scots_pine/.test(K) || mine === 'pine', broad = /birch|olive|acacia|dead_tree/.test(K) || !!mine && !conifer && !pine, rock = /boulder|cliff|kopje|termite/.test(K), wall = /^wall/.test(K), young = /young|sapling|dwarf/.test(K), low = !conifer && !pine && !broad && !rock && !wall && !young;
      const H0 = own && !/boulder|cliff|^wall/.test(K) ? own.height : conifer ? (K.endsWith('2') ? 21 : K.endsWith('3') ? 14 : 18) : pine ? 19 : broad ? (/dead/.test(K) ? 6.5 : /olive/.test(K) ? 7 : 13) : young ? 2 : wall ? 1.1 : rock ? (K.endsWith('a') || K.endsWith('3') ? 0.45 : K.endsWith('c') || K.endsWith('4') ? 1.3 : 0.75) : /log|branch|root/.test(K) ? 0.3 : /stump/.test(K) ? 0.5 : 0.62;
      const R0 = conifer ? H0 * 0.16 : pine ? 3.4 : broad ? H0 * (/olive|acacia/.test(K) ? 0.55 : 0.27) : young ? 0.8 : wall ? 1 : rock ? H0 * 1.15 : /log/.test(K) ? 1.7 : 0.62;
      if (rock || wall) { meshes.push(s); continue; }
      for (let i = 0; i < s.count; i++) {
        const o = i * 8, X = s.data[o], Y = s.data[o + 1], Z = s.data[o + 2], sc = s.data[o + 4], rnd = s.data[o + 7], lx = s.data[o + 5], lz = s.data[o + 6], a = X - x, b = Z - z, w = a * fx + b * fz; if (w < 1.2 || w > 2600 || (low && w > 110) || (young && w > 260)) continue; const side = a * rx + b * rz; if (Math.abs(side) > w * (W / 2 / f) + 6) continue;
        const h = H0 * sc, rad = R0 * sc, px = f / w, u = W / 2 + side * px, v1 = hz - (Y - y) * px, v0 = v1 - h * px, tone = 0.8 + 0.4 * rnd, sway = lx * rz - lz * rx; if (h * px < 0.7) continue;
        for (let v = Math.max(0, Math.floor(v0)); v <= Math.min(H - 1, v1); v++) {
          const q = clamp((v1 - v) / (h * px), 0, 1); let half = 0, c: RGB = [60, 60, 60], dens = 1; const mid = u + sway * q * h * px;
          if (conifer) { const bare = K.endsWith('1') ? 0.12 : 0.18; if (q < bare) { half = 0.18; c = [70, 58, 48]; } else { const e = (q - bare) / (1 - bare), saw = 0.72 + 0.4 * (((e * h * 0.95 + rnd * 9) % 1)); half = rad * Math.pow(1 - e, 0.85) * saw + 0.05; c = /snow_/.test(K) ? [168, 178, 190] : snow ? [92, 108, 116] : /larch/.test(K) ? [176, 140, 62] : [40, 56, 38]; dens = 0.93; } }
          else if (pine) { if (q < 0.52) { half = 0.2; c = q > 0.3 ? [150, 96, 60] : [96, 78, 64]; } else { const e = (q - 0.52) / 0.48; half = rad * Math.sqrt(Math.max(0, 1 - (e * 2 - 0.8) ** 2 / 1.5)) * (0.7 + 0.3 * n.at(e * 5, rnd * 40)); c = [62, 78, 54]; dens = 0.72; } }
          else if (/acacia/.test(K)) { if (q < 0.62) { half = 0.18 + 0.9 * Math.max(0, q - 0.4); c = [112, 92, 74]; dens = q > 0.4 ? 0.4 : 1; } else { const e = (q - 0.62) / 0.38; half = rad * (e < 0.35 ? 0.55 + e * 1.3 : Math.sqrt(Math.max(0, 1 - ((e - 0.35) / 0.65) ** 2))) * (0.85 + 0.25 * n.at(e * 6, rnd * 40)); c = [104, 108, 62]; dens = 0.8; } }
          else if (broad) { if (q < 0.25) { half = 0.12; c = [200, 196, 186]; } else { const e = (q - 0.25) / 0.75; half = rad * Math.sqrt(Math.max(0, 1 - (e * 2 - 0.85) ** 2 / 1.35)) * (0.75 + 0.4 * n.at(e * 6, rnd * 40)); c = st.spec.place === 'jarvi' ? [206, 160, 52] : st.spec.place === 'terra' ? [118, 122, 84] : [142, 112, 66]; dens = /bare|dead/.test(K) ? 0.16 : st.spec.place === 'glen' ? 0.42 : 0.7; } }
          else if (young) { half = rad * (1 - q); c = [58, 78, 48]; dens = 0.85; }
          else if (wall) { half = rad; c = [112, 110, 104]; }
          else if (rock) { half = rad * Math.sqrt(Math.max(0, 1 - q * q)); c = st.spec.place === 'terra' ? [168, 108, 74] : [122, 124, 114]; }
          else { half = rad * Math.sqrt(Math.max(0, 1 - q * q)) * (0.7 + 0.5 * n.at(q * 5, rnd * 60)); c = /bracken/.test(K) ? [140, 80, 38] : /fern/.test(K) ? [82, 104, 48] : /heather/.test(K) ? [104, 74, 70] : /snow/.test(K) ? [190, 198, 208] : /thorn/.test(K) ? [122, 112, 78] : /log|branch|stump|root/.test(K) ? [96, 76, 58] : [78, 88, 48]; dens = 0.75; }
          const hw = Math.max(half * px, 0.35); for (let p = Math.ceil(mid - hw); p <= mid + hw; p++) { const e = (p - mid) / hw; if (dens < 1) { const n1 = hash01(p * 3 + ((rnd * 9999) | 0), v * 7, 5); if (n1 > dens * (1.15 - 0.45 * e * e)) continue; } const cell = n.at((p - u) / px / 0.45 + rnd * 77, q * h / 0.3), k = tone * (0.72 + 0.32 * q + 0.22 * cell) * (1 - 0.22 * e * (sun[0] * rx + sun[2] * rz > 0 ? -1 : 1)); put(p, v, w - 0.2, lit(c, k)); }
        }
      }
    }
    // ---- props as simple blocks
    const box = (X: number, Y: number, Z: number, yaw: number, w: number, h: number, d: number, c: RGB, lift = 0) => {
      const ax = Math.cos(yaw), az = -Math.sin(yaw), bx = -Math.sin(yaw), bz = -Math.cos(yaw), P = (i: number, j: number, k: number) => [X + ax * i * w / 2 + bx * j * d / 2, Y + lift + k * h, Z + az * i * w / 2 + bz * j * d / 2] as const;
      const face = (p: readonly (readonly [number, number, number])[], k: number) => { quad(p[0], p[1], p[2], p[3], lit(c, k)); };
      face([P(-1, 1, 0), P(1, 1, 0), P(1, 1, 1), P(-1, 1, 1)], 0.95); face([P(-1, -1, 0), P(1, -1, 0), P(1, -1, 1), P(-1, -1, 1)], 0.85); face([P(-1, -1, 0), P(-1, 1, 0), P(-1, 1, 1), P(-1, -1, 1)], 0.75); face([P(1, -1, 0), P(1, 1, 0), P(1, 1, 1), P(1, -1, 1)], 0.8); face([P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)], 1.2);
    };
    type V = readonly [number, number, number];
    const quad = (a: V, b: V, c: V, d: V, col: RGB) => { tri(a, b, c, col); tri(a, c, d, col); };
    const tri = (a: V, b: V, c: V, col: RGB) => { const p = [a, b, c].map(q => project(q[0], q[1], q[2])); if (p.some(q => q[2] < 0.4)) return; const x0 = Math.max(0, Math.floor(Math.min(p[0][0], p[1][0], p[2][0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(p[0][0], p[1][0], p[2][0]))), y0 = Math.max(0, Math.floor(Math.min(p[0][1], p[1][1], p[2][1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(p[0][1], p[1][1], p[2][1]))), ar = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1]); if (Math.abs(ar) < 1e-6) return;
      for (let v = y0; v <= y1; v++) for (let u = x0; u <= x1; u++) { const w1 = ((u - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (v - p[0][1])) / ar, w2 = ((p[1][0] - p[0][0]) * (v - p[0][1]) - (u - p[0][0]) * (p[1][1] - p[0][1])) / ar; if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue; put(u, v, 1 / ((1 - w1 - w2) / p[0][2] + w1 / p[1][2] + w2 / p[2][2]) - 0.05, col); } };
    for (const m of meshes) {
      const M = rockMesh(m.kind), base: RGB = /^wall/.test(m.kind) ? [112, 110, 104] : st.spec.place === 'terra' ? [168, 108, 74] : /cliff/.test(m.kind) ? [134, 132, 126] : [122, 124, 114];
      for (let i = 0; i < m.count; i++) {
        const o = i * 8, X = m.data[o], Y = m.data[o + 1], Z = m.data[o + 2], sc = m.data[o + 4], a = X - x, b = Z - z, w = a * fx + b * fz; if (w < -8 || w > (/cliff|kopje/.test(m.kind) ? 1500 : 160) || Math.abs(a * rx + b * rz) > Math.max(w, 0) * (W / 2 / f) + 12) continue;
        const cy = Math.cos(m.data[o + 3]), sy = Math.sin(m.data[o + 3]), lx = m.data[o + 5], lz = m.data[o + 6], at = (q: number): V => { const px = M[q] * sc, py = M[q + 1] * sc, pz = M[q + 2] * sc, wx = px * cy + pz * sy, wz = -px * sy + pz * cy; return [X + wx + lz * -py, Y + py + (lz * wx - lx * wz), Z + wz + lx * py]; };
        for (let q = 0; q < M.length; q += 9) { const A = at(q), B = at(q + 3), C = at(q + 6), ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, len = Math.hypot(nx, ny, nz) || 1; if ((A[0] - x) * nx + (A[1] - y) * ny + (A[2] - z) * nz > 0) continue; tri(A, B, C, lit(base, 0.55 + 0.25 * (ny / len) + 0.6 * Math.max(0, (nx * sun[0] + ny * sun[1] + nz * sun[2]) / len))); }
      }
    }
    for (const p of st.props) {
      if (Math.hypot(p.x - x, p.z - z) > 700) continue; const T = p.type;
      if (p.path && T !== 'wall') { const Q = p.path; if (T === 'crowd') { const total = p.n ?? 10; for (let i = 0; i < total; i++) { const q = hash01(i, p.seed ?? 0, 3) * (Q.length / 3 - 1), j = Math.floor(q), e = q - j, X = lerp(Q[j * 3], Q[Math.min(Q.length - 3, j * 3 + 3)], e) + hash01(i, 5, 1) - 0.5, Z = lerp(Q[j * 3 + 2], Q[Math.min(Q.length - 1, j * 3 + 5)], e) + hash01(i, 6, 1) - 0.5, Y = g.height(X, Z), C: RGB[] = [[180, 40, 40], [40, 70, 160], [210, 180, 40], [60, 120, 70], [220, 220, 220], [60, 60, 70]]; box(X, Y, Z, 0, 0.45, 1.15, 0.3, C[i % 6], 0.35); box(X, Y, Z, 0, 0.25, 0.28, 0.25, [220, 180, 150], 1.5); box(X, Y, Z, 0, 0.35, 0.8, 0.25, [50, 54, 70]); } } else { const h = T === 'tape' ? [0.85, 1] : T === 'fence' ? [0.9, 1.05] : T === 'barrier' ? [0.45, 0.8] : [0, 0.85], c: RGB = T === 'tape' ? [250, 230, 60] : T === 'parapet' ? [150, 146, 138] : [190, 194, 198]; for (let i = 3; i < Q.length; i += 3) quad([Q[i - 3], Q[i - 2] + h[0], Q[i - 1]], [Q[i], Q[i + 1] + h[0], Q[i + 2]], [Q[i], Q[i + 1] + h[1], Q[i + 2]], [Q[i - 3], Q[i - 2] + h[1], Q[i - 1]], lit(c, 1.1)); } continue; }
      if (T === 'start' || T === 'finish') { const w = (p.n ?? 8) + 2.2, ax = Math.cos(p.yaw), az = -Math.sin(p.yaw); for (const q of [-1, 1]) box(p.x + ax * q * w / 2, p.y, p.z + az * q * w / 2, p.yaw, 0.4, 5, 0.4, [220, 60, 40]); box(p.x, p.y, p.z, p.yaw, w, 0.9, 0.35, T === 'start' ? [40, 150, 70] : [220, 60, 40], 4.4); }
      else if (T.startsWith('arrow')) box(p.x, p.y, p.z, p.yaw, 1.2, 0.6, 0.06, [240, 200, 30], 0.7); else if (T === 'split') box(p.x, p.y, p.z, p.yaw, 0.9, 0.9, 0.06, [220, 50, 40], 1); else if (T === 'marshal') box(p.x, p.y, p.z, p.yaw, 0.5, 1.75, 0.35, [255, 130, 20]); else if (T === 'photographer') box(p.x, p.y, p.z, p.yaw, 0.5, 1.75, 0.35, [70, 100, 200]); else if (T === 'barn') { box(p.x, p.y - 0.5, p.z, p.yaw, 11, 4.5, 7.5, st.spec.place === 'jarvi' ? [160, 50, 38] : [128, 124, 116]); box(p.x, p.y, p.z, p.yaw, 11.5, 1.6, 4, [92, 92, 96], 4); } else if (T === 'cabin') { box(p.x, p.y - 0.5, p.z, p.yaw, 7, 3.2, 5.5, [190, 186, 174]); box(p.x, p.y, p.z, p.yaw, 7.5, 1.6, 3, [80, 82, 88], 2.7); }
      else if (T === 'timber') box(p.x, p.y, p.z, p.yaw, 2.4, 2.1, p.n ?? 6, [164, 122, 78]); else if (T === 'parked') { box(p.x, p.y, p.z, p.yaw, 1.9, 1.1, 4.6, [[190, 60, 50], [70, 90, 130], [210, 210, 205], [60, 100, 70]][(p.n ?? 0) % 4] as RGB, 0.35); box(p.x, p.y, p.z, p.yaw, 1.7, 0.7, 2.8, [60, 70, 80], 1.4); } else if (T === 'tent') box(p.x, p.y, p.z, p.yaw, 4, 2.6, 4, [235, 235, 230]); else if (T === 'bale') box(p.x, p.y, p.z, p.yaw, 1.2, 0.9, 0.9, [214, 190, 110]); else if (T === 'flags') box(p.x, p.y, p.z, p.yaw, 0.08, 4, 0.08, [230, 230, 230]); else if (T === 'snowpole') box(p.x, p.y, p.z, p.yaw, 0.07, 1.9, 0.07, [240, 80, 30]); else if (T === 'sign') box(p.x, p.y, p.z, p.yaw, 0.7, 0.7, 0.05, [240, 240, 240], 1.3); else if (T === 'gate') box(p.x, p.y, p.z, p.yaw, 0.1, 1.1, 3.6, [150, 150, 146]); else if (T === 'bridge') { const w = p.n ?? 8; for (const q of [-1, 1]) box(p.x + Math.cos(p.yaw) * q * w / 2, p.y, p.z - Math.sin(p.yaw) * q * w / 2, p.yaw, 0.35, 1, 9, [134, 130, 122]); }
    }
    return img;
  }
  private onRoad = 0; private last = 0;
  /** share of road surface at a point: d comes from the tiles through the ground query */
  private o: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, wet: 0, s: 0, d: 0 };
  private hit(X: number, Z: number) { this.g.sample(X, Z, this.o); const r = this.st.road, i = clamp(Math.round(this.o.s - r.s0), 0, r.count - 1), h = this.o.d < 0 ? r.halfL[i] : r.halfR[i]; this.onRoad = Math.abs(this.o.d) > 60 ? 0 : 1 - smooth(h - 0.25, h + 0.35, Math.abs(this.o.d) + 0.3 * this.n.at(X * 1.1, Z * 1.1)); }
  private lakeTop(X: number, Z: number, h: number) { for (const a of this.st.terrain.lakes) if (h < a.y && (X - a.x) ** 2 + (Z - a.z) ** 2 < a.radius ** 2) return a.y; return h; }
  drive(s: number, up = 1.35, W = 960, H = 540, back = 0): Img {
    const r = this.st.road, i = clamp(Math.round(s - r.s0), 0, r.count - 1), j = Math.min(r.count - 1, i + 24), a = Math.atan2(-(r.x[j] - r.x[i]), -(r.z[j] - r.z[i])); void back;
    const x = r.x[i], z = r.z[i], y = this.g.height(x, z) + up, img = this.view(x, y, z, a, Math.atan((r.y[Math.min(r.count - 1, i + 30)] - r.y[i]) / 30) * 0.7 - 0.05 + 0.02, W, H); img.text(8, 8, `S ${Math.round(s)}`, [255, 255, 255], 2); return img;
  }
}

function sheet(pics: Img[], cols: number): Img { const w = pics[0].w, h = pics[0].h, out = new Img(cols * w + (cols - 1) * 4, Math.ceil(pics.length / cols) * (h + 4) - 4); pics.forEach((p, i) => out.blit(p, (i % cols) * (w + 4), ((i / cols) | 0) * (h + 4))); return out; }

if (import.meta.main) {
  const args = process.argv.slice(2), flag = (n: string) => { const i = args.indexOf(`--${n}`); return i < 0 ? undefined : args[i + 1]; }, what = args[0] ?? 'glen-1', only = (flag('only') ?? 'map,profile,sections,eye').split(',');
  let spec: StageSpec | undefined = stageById(what); if (!spec) { const [place, seed, length, difficulty] = what.split(':'); if (!PLACES.includes(place as PlaceId)) throw new Error(`no stage ${what}`); spec = { id: `${place}-s${seed}`, name: place, place: place as PlaceId, look: EVERY.find(s => s.place === place)!.look, seed: Number(seed) || 1, length: Number(length) || 3000, difficulty: difficulty === undefined ? 0.5 : Number(difficulty) }; }
  const t0 = performance.now(), st = await generateStage(spec), g = createGround(st), dir = flag('out') ?? join(import.meta.dir, '..', 'art', 'stage'), name = flag('name') ?? spec.id; mkdirSync(dir, { recursive: true }); console.log(`${spec.id} generated in ${Math.round(performance.now() - t0)} ms`);
  if (only.includes('map')) { const m = drawMap(st, g), p = drawProfile(st, g), out = new Img(m.w, m.h + p.h); out.blit(m, 0, 0); out.blit(p, 0, m.h); out.save(join(dir, `${name}-map.png`)); }
  if (only.includes('sections')) drawSections(st, g).save(join(dir, `${name}-sections.png`));
  const eye = new Eye(st, g), at = flag('at')?.split(',').map(Number);
  if (only.includes('eye')) { const list = at ?? Array.from({ length: 8 }, (_, i) => Math.round((st.road.length * (i + 0.3)) / 8)); sheet(list.map(s => eye.drive(s)), 2).save(join(dir, `${name}-eye.png`)); }
  if (only.includes('low')) sheet((at ?? [60, 400, 900, 1300]).map(s => eye.drive(s, 0.55)), 2).save(join(dir, `${name}-low.png`));
  if (only.includes('big')) for (const s of at ?? [200]) eye.drive(s, 1.35, 1600, 900).save(join(dir, `${name}-big-${s}.png`));
  if (only.includes('cams')) { const r = st.road; sheet(st.cameras.slice(0, 12).map(c => { const i = clamp(Math.round(c.s - r.s0 - (c.kind === 'heli' ? 70 : 16)), 0, r.count - 1), dx = r.x[i] - c.x, dz = r.z[i] - c.z, dy = r.y[i] + 0.8 - c.y; const im = eye.view(c.x, c.y, c.z, Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)), 640, 360, 50); im.text(6, 6, `${c.kind} ${Math.round(c.s)}`); return im; }), 3).save(join(dir, `${name}-cams.png`)); }
  // stand beside the road: --stand s,d,up,look;s,d,up,look (look = road position to look at, height is above the ground there)
  const stand = args.indexOf('--stand') >= 0 ? args[args.indexOf('--stand') + 1] : ''; if (stand) sheet(stand.split(';').map(q => {
    const [s, d, up, look] = q.split(',').map(Number), r = st.road, i = clamp(Math.round(s - r.s0), 0, r.count - 1), j = clamp(Math.round(look - r.s0), 0, r.count - 1), x = r.x[i] + Math.cos(r.psi[i]) * d, z = r.z[i] - Math.sin(r.psi[i]) * d, y = g.height(x, z) + up, dx = r.x[j] - x, dz = r.z[j] - z;
    const im = eye.view(x, y, z, Math.atan2(-dx, -dz), Math.atan2(r.y[j] + 0.3 - y, Math.hypot(dx, dz)), 960, 540, 60); im.text(8, 8, `S ${s} D ${d}`); return im;
  }), 2).save(join(dir, `${name}-stand.png`));
  if (only.includes('notes')) for (const n of st.notes) console.log(String(Math.round(n.s)).padStart(5), n.text);
}
