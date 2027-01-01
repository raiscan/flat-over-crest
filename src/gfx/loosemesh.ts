/**
 * The shapes of the broken pieces. They are cut out of the models that stand beside the road while a stage is loaded, so nothing more has to be fetched and a piece
 * looks exactly like the thing it was a moment ago; only what nobody has seen before (torn ends, lumps of straw) is made here.
 */
import { hash01 } from '../shared/rng.ts';
import { mergeParts, type Node, type Part } from './glb.ts';
import { BREAK, SHAPES } from './loose.ts';

type V3 = readonly [number, number, number];
/** tiles of the props picture, see art/props/materials.py */
const PLAIN = 0, ZINC = 1, WOOD = 2, STRAW = 5, PAINT = 14;
const OLD = [0x9d, 0x96, 0x81], TORN = [0xd2, 0xb4, 0x82], METAL = [0x77, 0x7f, 0x7c], CORE = [0xd8, 0xcf, 0xbc];

/** collects faces; anticlockwise as seen from outside */
export class Clay {
  private p: number[] = []; private n: number[] = []; private t: number[] = []; private c: number[] = []; private i: number[] = [];
  face(points: V3[], tile: number, color: readonly number[], uv: readonly (readonly [number, number])[] = [[0, 0], [1, 0], [1, 1], [0, 1]], normal?: V3): void {
    const at = this.p.length / 3, [a, b, c] = points, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = normal ?? [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = 1 / (Math.hypot(n[0], n[1], n[2]) || 1);
    points.forEach((q, k) => { this.p.push(...q); this.n.push(n[0] * l, n[1] * l, n[2] * l); this.t.push(...uv[k % uv.length]); for (const x of color) this.c.push(Math.round((x / 255) ** 2.2 * 255)); this.c.push(tile); });
    for (let k = 1; k + 1 < points.length; k++) this.i.push(at, at + k, at + k + 1);
  }
  /** the end of something that broke: a bundle of spikes on a rectangle round `o`; u x v points outwards, both reach to its edge */
  torn(o: V3, u: V3, v: V3, out: V3, across: number, deep: number, long: number, seed: number, tile: number, color: readonly number[]): void {
    for (let i = 0; i < across; i++) for (let j = 0; j < deep; j++) {
      const R = (k: number) => hash01(i * 7 + j, k, seed), at = (a: number, b: number): V3 => [0, 1, 2].map(k => o[k] + u[k] * a + v[k] * b) as unknown as V3, a0 = i / across * 2 - 1, a1 = (i + 1) / across * 2 - 1, b0 = j / deep * 2 - 1, b1 = (j + 1) / deep * 2 - 1;
      const foot = [at(a0, b0), at(a1, b0), at(a1, b1), at(a0, b1)], m = at(a0 + (a1 - a0) * R(1), b0 + (b1 - b0) * R(2)), far = long * (0.15 + 0.85 * R(3) * R(4) + (R(5) > 0.75 ? 0.3 : 0)), tip = [0, 1, 2].map(k => m[k] + out[k] * far) as unknown as V3;
      for (let k = 0; k < 4; k++) this.face([foot[k], foot[(k + 1) % 4], tip], tile, color, [[0.3 * k, 0], [0.3 * k + 0.25, 0], [0.3 * k + 0.12, 0.5]]);
    }
  }
  part(): Part { return { material: '', position: new Float32Array(this.p), normal: new Float32Array(this.n), uv: new Float32Array(this.t), color: new Uint8Array(this.c), index: new Uint32Array(this.i) }; }
}

/** only the triangles for which `keep` says so, given their first corner's number and their middle */
function pick(p: Part, keep: (corner: number, x: number, y: number, z: number) => boolean): Part {
  const index: number[] = [], q = p.position;
  for (let i = 0; i < p.index.length; i += 3) { const [a, b, c] = [p.index[i], p.index[i + 1], p.index[i + 2]], m = [0, 1, 2].map(k => (q[a * 3 + k] + q[b * 3 + k] + q[c * 3 + k]) / 3); if (keep(a, m[0], m[1], m[2])) index.push(a, b, c); }
  return tidy({ ...p, index: new Uint32Array(index) });
}
/** without the corners nobody uses any more */
function tidy(p: Part): Part {
  const to = new Map<number, number>(), index = p.index.map(i => { let n = to.get(i); if (n === undefined) to.set(i, n = to.size); return n; }), n = to.size, out: Part = { material: p.material, position: new Float32Array(n * 3), normal: new Float32Array(n * 3), uv: new Float32Array(n * 2), color: new Uint8Array(n * 4).fill(255), index };
  for (const [a, b] of to) { for (let k = 0; k < 3; k++) { out.position[b * 3 + k] = p.position[a * 3 + k]; out.normal[b * 3 + k] = p.normal[a * 3 + k]; } if (p.uv) for (let k = 0; k < 2; k++) out.uv![b * 2 + k] = p.uv[a * 2 + k]; if (p.color) for (let k = 0; k < 4; k++) out.color![b * 4 + k] = p.color[a * 4 + k]; } return out;
}
/** the middle of the connected piece every corner belongs to */
function islands(p: Part): Float32Array {
  const n = p.position.length / 3, root = Uint32Array.from({ length: n }, (_, i) => i), find = (i: number) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; }; for (let i = 0; i < p.index.length; i += 3) { const a = find(p.index[i]); root[find(p.index[i + 1])] = a; root[find(p.index[i + 2])] = a; }
  const sum = new Float32Array(n * 3), count = new Uint32Array(n), out = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const r = find(i); count[r]++; for (let k = 0; k < 3; k++) sum[r * 3 + k] += p.position[i * 3 + k]; } for (let i = 0; i < n; i++) { const r = find(i); for (let k = 0; k < 3; k++) out[i * 3 + k] = sum[r * 3 + k] / count[r]; } return out;
}
/** what is above the height y, or below it; the cut stays open */
export function slice(p: Part, y: number, above: boolean): Part {
  type Corner = number[]; const s = above ? 1 : -1, corner = (i: number): Corner => [p.position[i * 3], p.position[i * 3 + 1], p.position[i * 3 + 2], p.normal[i * 3], p.normal[i * 3 + 1], p.normal[i * 3 + 2], p.uv?.[i * 2] ?? 0, p.uv?.[i * 2 + 1] ?? 0, ...(p.color ? [0, 1, 2, 3].map(k => p.color![i * 4 + k]) : [255, 255, 255, 0])], all: Corner[] = [], index: number[] = [];
  for (let i = 0; i < p.index.length; i += 3) {
    const t = [0, 1, 2].map(k => corner(p.index[i + k])), kept: Corner[] = [];
    t.forEach((a, k) => { const b = t[(k + 1) % 3], da = (a[1] - y) * s, db = (b[1] - y) * s; if (da >= 0) kept.push(a); if (da * db < 0) { const f = da / (da - db); kept.push(a.map((v, j) => j === 11 ? v : v + (b[j] - v) * f)); } });
    for (let k = 1; k + 1 < kept.length; k++) { index.push(all.length, all.length + 1, all.length + 2); all.push(kept[0], kept[k], kept[k + 1]); }
  }
  const flat = (from: number, n: number) => all.flatMap(c => c.slice(from, from + n)); return { material: '', position: new Float32Array(flat(0, 3)), normal: new Float32Array(flat(3, 3)), uv: new Float32Array(flat(6, 2)), color: new Uint8Array(flat(8, 4).map(Math.round)), index: new Uint32Array(index) };
}

/** a lump of pressed straw: a box with soft corners, dented, with stalks standing off it */
function lump(seed: number, [hx, hy, hz]: V3): Part {
  const rows = 8, sides = 12, R = (a: number, b: number) => hash01(a, b, seed), soft = (v: number, k: number) => Math.sign(v) * Math.abs(v) ** k, position: number[] = [], uv: number[] = [], color: number[] = [], index: number[] = [];
  const skin = (r: number, k: number): V3 => { const f = (r / rows - 0.5) * Math.PI, th = (k % sides) / sides * 2 * Math.PI, end = r === 0 || r === rows, d = end ? 0.92 : 0.84 + 0.26 * R(r * sides + k % sides, 1) + (r % 2 ? 0.03 : -0.03), c = soft(Math.cos(f), 0.55); return [hx * soft(Math.cos(th), 0.6) * c * d, hy * soft(Math.sin(f), 0.7) * (end ? 0.9 : 0.93 + 0.14 * R(r, k % sides + 50)), hz * soft(Math.sin(th), 0.6) * c * d]; };
  for (let r = 0; r <= rows; r++) for (let k = 0; k <= sides; k++) { position.push(...skin(r, k)); uv.push(k / sides * 2.6, r / rows * 1.1); const v = 0.72 + 0.24 * R(r * 31 + k % sides, 2) + 0.05 * (r / rows); for (const x of [v, v * 0.985, v * 0.94]) color.push(Math.round(Math.min(1, x) ** 2.2 * 255)); color.push(STRAW); }
  for (let r = 0; r < rows; r++) for (let k = 0; k < sides; k++) { const a = r * (sides + 1) + k, b = a + sides + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
  const normal = new Float32Array(position.length), key = (i: number) => { const r = Math.floor(i / (sides + 1)), k = i % (sides + 1); return r === 0 || r === rows ? r * (sides + 1) : r * (sides + 1) + k % sides; };
  for (let i = 0; i < index.length; i += 3) { const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3], u = [0, 1, 2].map(k => position[b + k] - position[a + k]), v = [0, 1, 2].map(k => position[c + k] - position[a + k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const j of [a, b, c]) for (let k = 0; k < 3; k++) normal[key(j / 3) * 3 + k] += n[k]; }
  for (let i = 0; i < normal.length / 3; i++) { const j = key(i) * 3, l = Math.hypot(normal[j], normal[j + 1], normal[j + 2]) || 1; if (j === i * 3) for (let k = 0; k < 3; k++) normal[j + k] /= l; else for (let k = 0; k < 3; k++) normal[i * 3 + k] = normal[j + k]; }
  const c = new Clay(); for (let i = 0; i < 46; i++) {
    const a = skin(1 + Math.floor(R(i, 3) * (rows - 1)), Math.floor(R(i, 4) * sides)), l = Math.hypot(...a), out: V3 = [a[0] / l, a[1] / l, a[2] / l], w = 0.0035 + 0.003 * R(i, 5), long = 0.05 + 0.12 * R(i, 6), d = out.map((x, k) => x * 0.7 + (R(i, 7 + k) - 0.5) * 1.5), tip = a.map((x, k) => x + d[k] * long) as unknown as V3, side = [d[1] * 0.6 - d[2], d[2] * 0.3 - d[0] * 0.6, d[0] - d[1] * 0.3], sl = w / (Math.hypot(...side) || 1);
    const p = a.map((x, k) => x - side[k] * sl) as unknown as V3, q = a.map((x, k) => x + side[k] * sl) as unknown as V3, tone = [[0xd9, 0xc0, 0x8a], [0xc8, 0xac, 0x74], [0xe6, 0xd3, 0xa4], [0xb8, 0x9c, 0x68]][Math.floor(R(i, 11) * 4)]; c.face([p, q, tip], PLAIN, tone, undefined, out); c.face([q, p, tip], PLAIN, tone, undefined, out);
  }
  return mergeParts([{ material: '', position: new Float32Array(position), normal, uv: new Float32Array(uv), color: new Uint8Array(color), index: new Uint32Array(index) }, c.part()]);
}

/** a rail one metre long, whole or splintered at its far end */
function rail(broken: boolean): Part {
  const c = new Clay(), y = 0.045, z = 0.022, b = broken ? 0.42 : 0.5, v = broken ? 0.5 : 1; const long = [[0, 0], [1, 0], [1, v], [0, v]] as const, turned = [[0, 0], [0, v], [1, v], [1, 0]] as const;
  c.face([[-0.5, -y, -z], [-0.5, y, -z], [b, y, -z], [b, -y, -z]], WOOD, OLD, long); c.face([[-0.5, -y, z], [b, -y, z], [b, y, z], [-0.5, y, z]], WOOD, OLD, turned); c.face([[-0.5, y, -z], [-0.5, y, z], [b, y, z], [b, y, -z]], WOOD, OLD, long); c.face([[-0.5, -y, z], [-0.5, -y, -z], [b, -y, -z], [b, -y, z]], WOOD, OLD, long);
  c.face([[-0.5, -y, -z], [-0.5, -y, z], [-0.5, y, z], [-0.5, y, -z]], WOOD, OLD); if (broken) c.torn([b, 0, 0], [0, y, 0], [0, 0, z], [1, 0, 0], 4, 2, 0.17, 5, WOOD, TORN); else c.face([[b, -y, z], [b, -y, -z], [b, y, -z], [b, y, z]], WOOD, OLD); return c.part();
}
function shard(): Part {
  const c = new Clay(), y = 0.014, z = 0.009; c.torn([0, 0, 0], [0, y, 0], [0, 0, z], [1, 0, 0], 2, 1, 0.24, 9, WOOD, TORN); c.torn([0, 0, 0], [0, 0, z], [0, y, 0], [-1, 0, 0], 1, 2, 0.24, 12, WOOD, TORN); return c.part();
}

/** Every piece this stage may need, by name; boards go by the name of their model. What does not stand here is left out. */
export function pieceParts(catalog: ReadonlyMap<string, Node>): Map<string, Part> {
  const out = new Map<string, Part>(), whole = (name: string) => { const n = catalog.get(name + '/0'); return n && n.parts.length ? n.parts.length === 1 ? n.parts[0] : mergeParts(n.parts) : null; }, up = (o: V3, a: number, b: number, across: number, deep: number, long: number, seed: number, tile: number, color: number[]) => { const c = new Clay(); c.torn(o, [0, 0, b], [a, 0, 0], [0, 1, 0], deep, across, long, seed, tile, color); return c.part(); }, down = (o: V3, a: number, b: number, across: number, deep: number, long: number, seed: number, tile: number, color: number[]) => { const c = new Clay(); c.torn(o, [a, 0, 0], [0, 0, b], [0, -1, 0], across, deep, long, seed, tile, color); return c.part(); };
  // the ring of loose straw round the foot of a bale lies flat on the ground and stays there
  const fallen = (p: Part, i: number, y: number) => y < 0.12 && p.color![i * 4 + 3] === PLAIN && p.normal[i * 3 + 1] > 0.98;
  const drum = whole('bale0'), stack = whole('bale1'), post = whole('fence_post'), pole = whole('snowpole'), stake = whole('stake'), flag = whole('flags'), tape = whole('tape');
  // For things sold in lots, one of each, centred over its foot. Everything comes from the kit.
  for (const name of ['cart', 'vat', 'plant', 'skeins']) { const part = whole('market:' + name); if (part) out.set(name, part); }
  const stall = whole('market:stall_spice'), crate = whole('market:crate'), basket = whole('market:baskets'), sack = whole('market:sacks'), jar = whole('market:jar');
  const move = (p: Part, x: number, y: number, z: number) => {
    for (let i = 0; i < p.position.length; i += 3) { p.position[i] += x; p.position[i + 1] += y; p.position[i + 2] += z; } return p;
  };
  if (stall) {
    const pole = (i: number, x: number, z: number) => Math.abs(x) > 1.3 && Math.abs(z) > .74 && stall.color![4 * i + 3] === WOOD;
    out.set('upright', move(pick(stall, (i, x, _, z) => x > 0 && z < 0 && pole(i, x, z)), -1.35, 0, .85));
    out.set('awning', pick(stall, (i, x, y, z) => y > 1.45 && !pole(i, x, z)));
    out.set('counter', pick(stall, (i, x, y, z) => y <= 1.45 && !pole(i, x, z)));
  }
  if (crate) {
    out.set('crate', pick(crate, (_, __, y) => y < .36));
    // The leftmost melon in the top crate. The fruit overlaps, so take the skin of just this one.
    const q = crate.position, melon = move(pick(crate, i => Math.abs(((q[3 * i] + .12) / .135) ** 2 + ((q[3 * i + 1] - .7) / .125) ** 2 + ((q[3 * i + 2] + .09) / .135) ** 2 - 1) < .001), .12, -.7, .09);
    out.set('melon', melon);
    const color = melon.color!.slice();
    for (let i = 0; i < color.length; i += 4) { color[i] = 245; color[i + 1] = 69; color[i + 2] = 3; }
    out.set('orange', { ...melon, color, position: melon.position.map(a => a * .41) });
  }
  if (basket) out.set('basket', move(pick(basket, (i, x, _, z) => x > -.1 && z > -.11 && basket.color![i * 4 + 3] === STRAW), -.24, 0, -.25));
  if (sack) out.set('sack', move(pick(sack, (_, x, __, z) => (x - .08) ** 2 + (z + .06) ** 2 < .31 ** 2), -.08, 0, .06));
  if (jar) out.set('clay', move(pick(jar, (_, x, y, z) => z > .23 && Math.abs(x) < .16 && y > .24 && y < .57), 0, -.4, -.35));
  if (drum) { out.set('drum', pick(drum, (i, _, y) => !fallen(drum, i, y))); out.set('skirt0', pick(drum, (i, _, y) => fallen(drum, i, y))); }
  if (stack) {
    const of = islands(stack); out.set('skirt1', pick(stack, (i, _, y) => fallen(stack, i, y)));
    for (let k = 0; k < 4; k++) out.set('small' + k, pick(stack, (i, _, y) => !fallen(stack, i, y) && (of[i * 3 + 1] > 0.313 ? of[i * 3] < 0 ? 2 : 3 : of[i * 3 + 2] < 0 ? 0 : 1) === k));
  }
  if (drum || stack) for (const k of [0, 1, 2] as const) out.set('lump' + k, lump(31 + k * 17, SHAPES[`lump${k}`].half));
  if (post) {
    const y = BREAK.post; out.set('rail', rail(false)); out.set('half', rail(true)); out.set('shard', shard()); out.set('post', post);
    out.set('postTop', mergeParts([slice(post, y, true), down([0, y, 0], 0.058, 0.056, 4, 4, 0.12, 21, WOOD, TORN)])); out.set('postStump', mergeParts([slice(post, y, false), up([0, y, 0], 0.058, 0.056, 4, 4, 0.13, 22, WOOD, TORN)]));
  }
  for (const [names, stump, x] of [[['arrow_L', 'arrow_R'], 'arrowStump', 0.3638], [['sign', 'split'], 'signStump', 0.2686]] as const) for (const name of names) {
    const board = whole(name), y = BREAK.board; if (!board) continue; const ends = (f: typeof up, seed: number) => [-x, x].map((o, i) => f([o, y, 0], 0.0205, 0.027, 2, 2, 0.05, seed + i, ZINC, METAL));
    out.set(name, mergeParts([slice(board, y, true), ...ends(down, 31)])); if (!out.has(stump)) out.set(stump, mergeParts([slice(board, y, false), ...ends(up, 34)]));
  }
  if (pole) { const y = BREAK.pole; out.set('pole', mergeParts([slice(pole, y, true), down([0, y, 0], 0.016, 0.016, 2, 2, 0.07, 41, PAINT, CORE)])); out.set('poleStump', mergeParts([slice(pole, y, false), up([0, y, 0], 0.016, 0.016, 2, 2, 0.08, 42, PAINT, CORE)])); }
  for (const name of ['block0', 'block1']) { const block = whole(name); if (block) out.set(name, block); }
  if (stake) out.set('stake', stake); if (flag) out.set('flag', flag); if (tape) out.set('tape', tape); return out;
}
