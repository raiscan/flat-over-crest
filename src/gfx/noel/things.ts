import { Hit, type Ground, type PropPlacement, type SceneFrame, type SimEvent, type StageData, type Vec3, type VehicleState } from '../../contracts.ts';
import { fetchImage } from '../../shared/files.ts';
import { Rng } from '../../shared/rng.ts';
import { sphereVisible } from '../frame.ts';
import type { Device, Mesh, Tex } from '../gl.ts';
import { loadGLB, uploadPart, type Part } from '../glb.ts';
import type { IdList } from '../ids.ts';
import type { Drawable, Renderer } from '../renderer.ts';
import { bindShadow, compileSurface, type SurfacePrograms } from '../surface.ts';
import { hang } from './lights.ts';
import { thingSurface } from './surface.ts';

type Turn = [number, number, number, number];
/** one thing in the world. `flight` = it has been hit and is on its way down */
interface Thing { model: string; x: number; y: number; z: number; q: Turn; s: number; seed: number; out: boolean; flight: Flight | null; home: { x: number; y: number; z: number; q: Turn; s: number } }
interface Flight { v: Vec3; /** turning, rad/s */ w: Vec3; /** how far its middle stays above the ground */ r: number; still: number }
interface Batch { lods: Mesh[]; list: Thing[]; ids: number[]; mid: number; r: number; range: number; big: boolean }

/** placement → model; how far it is drawn; `soft`: the car sends it flying, and how heavy it is (share of the car's speed it takes) */
export const SORTS: Record<string, { model: (p: PropPlacement) => string; range: number; soft?: number; r?: number }> = {
  snowman: { model: p => 'snowman' + ((p.seed ?? 0) >>> 4) % 3, range: 320, soft: 0, r: 0 }, cane: { model: () => 'cane', range: 260, soft: 0.75, r: 0.12 }, lantern: { model: () => 'lantern', range: 260, soft: 0.7, r: 0.12 }, gift: { model: p => 'parcel' + ((p.seed ?? 0) >>> 4) % 3, range: 240, soft: 0.8, r: 0.24 },
  sleigh: { model: () => 'sleigh', range: 500 }, house: { model: p => 'house' + (p.n ?? 0) % 3, range: 1200 }, church: { model: () => 'church', range: 2000 }, chapel: { model: () => 'chapel', range: 1200 }, stall: { model: () => 'stall', range: 600 }, mast: { model: () => 'post', range: 400 }, sledge: { model: () => 'sledge', range: 200, soft: 0.8, r: 0.15 }, star: { model: () => 'star', range: 1200 },
};
/** what comes along with those, and from how far one sees it */
const ALSO: Record<string, number> = { deer: 2500, santa: 2500, baubles: 600 };
const CHUNKS = 30, MOST = 1024;
const yawed = (a: number): Turn => [0, Math.sin(a / 2), 0, Math.cos(a / 2)];
const times = (a: Turn, b: Turn): Turn => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const tilt = (x: number, y: number, z: number): Turn => { const l = Math.hypot(x, y, z), k = l > 1e-6 ? Math.sin(l / 2) / l : 0; return [x * k, y * k, z * k, Math.cos(l / 2)]; };

export class Things implements Drawable {
  private g: Device; private p: SurfacePrograms; private batches: Batch[] = []; private atlas: Tex | null = null; private picture: Tex | null = null; private table: Tex | null = null; private all: Thing[] = []; private data = new Float32Array(0);
  private runs: { b: Batch; lod: number; base: number; count: number }[][] = []; private ground: Ground | null = null; private moving = new Set<Thing>(); private soft: { p: PropPlacement; t: Thing; hat: Thing | null; r: number; weight: number }[] = []; private chunks: Thing[] = []; private next = 0; private rng = new Rng(1, 24); private fresh = true;
  /** the sleigh in the sky: the sleigh itself, then the deer, front to back */ readonly team: Thing[] = []; /** …and who drives it */ rider: Thing | null = null;
  /** a lantern has gone out, or everything is as it was */ onOut: ((p: PropPlacement | null) => void) | null = null; homely = 1.4;
  constructor(private r: Renderer) { this.g = r.g; this.p = compileSurface(this.g, thingSurface); }

  async load(stage: StageData, ground: Ground) {
    const [nodes, picture, own] = await Promise.all([loadGLB('props/noel.glb'), fetchImage('props/surfaces.webp'), fetchImage('props/noel.webp')]), g = this.g; this.dispose(); this.ground = ground;
    this.atlas = g.texture({ width: picture.width, height: picture.height, format: 'srgb8a', levels: 6, filter: 'mip', aniso: 4, name: 'noel pictures' }); g.upload(this.atlas, picture); g.mips(this.atlas); picture.close();
    this.picture = g.texture({ width: own.width, height: own.height, format: 'srgb8a', levels: 4, filter: 'mip', aniso: 4, name: 'noel face' }); g.upload(this.picture, own); g.mips(this.picture); own.close();
    const groups = new Map<string, Thing[]>(), add = (model: string, x: number, y: number, z: number, q: Turn, s: number, seed: number) => { const t: Thing = { model, x, y, z, q, s, seed, out: false, flight: null, home: { x, y, z, q, s } }; const l = groups.get(model); if (l) l.push(t); else groups.set(model, [t]); this.all.push(t); return t; };
    for (const p of stage.props) {
      const k = SORTS[p.type]; if (!k) continue; const rng = new Rng(p.seed ?? 1, 77), s = p.type === 'snowman' ? rng.range(0.86, 1.14) : p.type === 'gift' ? rng.range(0.7, 1.15) : 1, lean = k.soft !== undefined && p.type !== 'gift' ? 0.05 : 0, tall = p.type === 'star' && p.n || 1 /* so many times as large as on the square of the village */;
      const q = times(yawed(p.yaw), tilt(rng.range(-lean, lean), 0, rng.range(-lean, lean))), model = k.model(p), t = add(model, p.x, p.y + (p.type === 'star' ? 17.35 * tall : 0), p.z, q, s * tall, rng.next()); if (p.type === 'sleigh' && p.n) add('santa', p.x, p.y, p.z, q, 1, 0.5);
      if (p.type === 'star') add('baubles', p.x, p.y, p.z, yawed(stage.props.find(t => t.type === 'lit' && t.x === p.x && t.z === p.z)?.yaw ?? 0), tall, 0.5); // on the boughs of just this tree
      let hat: Thing | null = null;
      if (p.type === 'snowman') { const kind = rng.int(0, 2), up = [1.715, 1.655, 1.700][kind] * s, turn = times(q, tilt(rng.range(-0.10, 0.10), rng.range(-0.5, 0.5), rng.range(-0.16, 0.16))); hat = add('hat' + kind, p.x + 2 * (q[0] * q[1] - q[3] * q[2]) * up, p.y + up, p.z + 2 * (q[1] * q[2] + q[3] * q[0]) * up, turn, s, rng.next()); }
      if (k.soft !== undefined) this.soft.push({ p, t, hat, r: k.r!, weight: k.soft });
    }
    for (let i = 0; i < CHUNKS; i++) this.chunks.push(add('chunk' + i % 2, 0, -500, 0, [0, 0, 0, 1], 0, i / CHUNKS));
    if (stage.props.some(p => p.type === 'crossing')) { this.team.push(add('sleigh', 0, -500, 0, [0, 0, 0, 1], 0, 0.37)); for (let i = 0; i < 9; i++) this.team.push(add('deer', 0, -500, 0, [0, 0, 0, 1], 0, i / 9)); this.rider = add('santa', 0, -500, 0, [0, 0, 0, 1], 0, 0.5); }
    const lines = stage.props.filter(p => p.type === 'garland' && p.path), known = new Map(nodes.map(n => [n.name, n]));
    for (const [model, list] of groups) { const lods = [0, 1, 2].map(i => known.get(`${model}/${i}`)).filter(n => n?.parts.length).map(n => n!.parts[0]); if (!lods.length) throw new Error('no model called ' + model); this.batch(lods, list, Object.values(SORTS).find(k => k.model({ n: 0 } as PropPlacement).replace(/\d$/, '') === model.replace(/\d$/, ''))?.range ?? ALSO[model] ?? 220); }
    for (const l of lines) { const x = l.path![0], y = l.path![1], z = l.path![2]; const t: Thing = { model: 'line', x, y, z, q: [0, 0, 0, 1], s: 1, seed: 0, out: false, flight: null, home: { x, y, z, q: [0, 0, 0, 1], s: 1 } }; this.all.push(t); this.batch([rope(hang(l.path!, 0.9), x, y, z)], [t], 260); }
    if (this.all.length > MOST) throw new Error('too many things'); this.all.forEach((t, i) => { for (const b of this.batches) { const at = b.list.indexOf(t); if (at >= 0) b.ids[at] = i; } });
    const rows = Math.ceil(this.all.length / 32) || 1; this.data = new Float32Array(rows * 128 * 4); this.table = g.texture({ width: 128, height: rows, format: 'rgba32f', filter: 'nearest', name: 'noel things' }); this.fresh = true;
  }
  private batch(parts: Part[], list: Thing[], range: number) {
    let r = 0, lo = 1e9, hi = -1e9; const p = parts[0].position; for (let i = 0; i < p.length; i += 3) { r = Math.max(r, Math.hypot(p[i], p[i + 2])); lo = Math.min(lo, p[i + 1]); hi = Math.max(hi, p[i + 1]); }
    this.batches.push({ lods: parts.map(q => uploadPart(this.g, q)), list, ids: [], mid: (lo + hi) / 2, r: Math.hypot(r, (hi - lo) / 2), range, big: r > 0.8 && hi - lo > 0.8 });
  }

  // ------------------------------------------------------------------------------------------------ knocked over
  /** everything stands again */
  reset() { this.moving.clear(); for (const t of this.all) { Object.assign(t, t.home); t.q = [...t.home.q]; t.out = false; t.flight = null; } this.onOut?.(null); this.fresh = true; }
  private fling(t: Thing, v: Vec3, spin: number, r: number) { const { rng } = this; t.flight = { v, w: [rng.range(-spin, spin), rng.range(-spin, spin), rng.range(-spin, spin)], r, still: 0 }; this.moving.add(t); }
  /** what a car has run into; the answer: clouds of powder for the effects */
  private hit(e: SimEvent, car: VehicleState, more: SimEvent[]) {
    if (e.type !== 'impact' || e.kind !== Hit.Post && e.kind !== Hit.Bush && e.kind !== Hit.Bale) return; let best: (typeof this.soft)[number] | null = null, d = 2.6; for (const k of this.soft) { const q = Math.hypot(k.p.x - e.pos[0], k.p.z - e.pos[2]); if (q < d && !k.t.flight && k.t.s > 0) { d = q; best = k; } } if (!best) return;
    const { rng } = this, { t, hat, p } = best, [vx, , vz] = car.vel, fast = Math.hypot(vx, vz), nx = -e.normal[0], nz = -e.normal[2], side = Math.min(5, 1 + fast * 0.12);
    if (p.type === 'snowman') {
      t.s = 0; this.fresh = true; for (let i = 0; i < 11; i++) { const c = this.chunks[this.next++ % CHUNKS], high = 0.3 + 1.4 * i / 10; c.x = t.home.x + rng.range(-0.3, 0.3); c.y = t.home.y + high; c.z = t.home.z + rng.range(-0.3, 0.3); c.s = t.home.s * rng.range(0.45, 1.5); c.q = [0, 0, 0, 1]; this.fling(c, [vx * rng.range(0.35, 0.85) + nx * rng.range(0, side) + rng.range(-2, 2), 1.2 + high * 1.5 + rng.range(0, 2.2), vz * rng.range(0.35, 0.85) + nz * rng.range(0, side) + rng.range(-2, 2)], 7, 0.12 * c.s); }
      if (hat) this.fling(hat, [vx * 0.45 + rng.range(-1.4, 1.4), 5.2 + Math.min(3.5, fast * 0.12), vz * 0.45 + rng.range(-1.4, 1.4)], 6, 0.10);
      for (const y of [0.5, 1.3]) more.push({ type: 'impact', kind: Hit.SnowBank, speed: 7 + Math.min(9, fast * 0.4), pos: [t.home.x, t.home.y + y, t.home.z], normal: e.normal });
    } else { this.fling(t, [vx * best.weight + nx * side * 0.6, 2.2 + Math.min(4, fast * 0.10), vz * best.weight + nz * side * 0.6], p.type === 'gift' ? 9 : 7, best.r); if (p.type === 'lantern') { t.out = true; this.onOut?.(p); } }
  }
  update(scene: SceneFrame): SimEvent[] {
    const more: SimEvent[] = [], dt = Math.min(scene.dt, 0.05), ground = this.ground; if (!ground || scene.dt <= 0) return more;
    if (scene.car) for (const e of scene.events) this.hit(e, scene.car, more); if (scene.rival) for (const e of scene.rival.events) this.hit(e, scene.rival.car, more);
    for (const t of this.moving) {
      const f = t.flight!, slow = 1 - 0.25 * dt; f.v[1] -= 9.81 * dt; f.v[0] *= slow; f.v[2] *= slow; t.x += f.v[0] * dt; t.y += f.v[1] * dt; t.z += f.v[2] * dt; t.q = times(tilt(f.w[0] * dt, f.w[1] * dt, f.w[2] * dt), t.q); const l = Math.hypot(...t.q) || 1; t.q = t.q.map(v => v / l) as Turn;
      const floor = ground.height(t.x, t.z) + f.r; if (t.y < floor) { t.y = floor; const hard = -f.v[1]; f.v = [f.v[0] * 0.62, hard > 0.8 ? hard * 0.30 : 0, f.v[2] * 0.62]; f.w = f.w.map(v => v * 0.55) as Vec3; if (hard <= 0.8 && Math.hypot(f.v[0], f.v[2]) < 0.4) f.still += 1; }
      if (f.still > 6) this.moving.delete(t);
    }
    return more;
  }
  /** has something changed since the last picture? then everything goes to the card again; places of a moment ago stay in the table for the blur of movement */
  private send() {
    const d = this.data, alive = this.moving.size > 0 || this.team.length > 0 && this.team[0].s > 0; if (!this.table || !alive && !this.fresh && !this.was) return; this.was = alive || this.fresh;
    this.all.forEach((t, i) => { const o = i * 16; if (this.fresh) { d[o] = t.x; d[o + 1] = t.y; d[o + 2] = t.z; d.set(t.q, o + 4); } d[o + 8] = d[o]; d[o + 9] = d[o + 1]; d[o + 10] = d[o + 2]; for (let k = 0; k < 4; k++) d[o + 12 + k] = d[o + 4 + k]; d[o] = t.x; d[o + 1] = t.y; d[o + 2] = t.z; d[o + 3] = t.s; d.set(t.q, o + 4); d[o + 11] = Math.min(0.999, t.seed) + (t.out ? 1 : 0); });
    this.fresh = false; this.g.upload(this.table, d);
  }
  private was = false;

  // ------------------------------------------------------------------------------------------------ drawing
  collect(kind: 'main' | 'shadow' | 'probe', index: number, v: { planes: Float64Array; planeCount: number; pos: ArrayLike<number> }, ids: IdList) {
    const slot = kind === 'main' ? 0 : kind === 'shadow' ? 1 + index : 6 + index, runs = this.runs[slot] ??= [], main = kind === 'main', eye = this.r.view.pos, zoom = main ? Math.min(2, this.r.view.zoom) : 1; runs.length = 0; if (main) this.send();
    const near = kind === 'shadow' ? (index < 2 || index === 4 ? 115 : 420) : kind === 'probe' ? 300 : 1e9;
    for (const b of this.batches) {
      if (!b.big && (kind === 'probe' && b.r < 0.6 || kind === 'shadow' && index > 1 && index < 4)) continue; const step = Math.max(1, Math.min(3.2, b.r * 0.8)), lists: number[][] = b.lods.map(() => []);
      b.list.forEach((t, i) => { if (t.s <= 0) return; const d = Math.hypot(t.x - eye[0], t.y - eye[1], t.z - eye[2]) / zoom; if (d > Math.min(near, b.range) || !sphereVisible(v.planes, v.planeCount, t.x - v.pos[0], t.y + b.mid * t.s - v.pos[1], t.z - v.pos[2], b.r * t.s * (t.flight ? 2 : 1))) return; let l = d < 13 * step ? 0 : d < 38 * step ? 1 : 2; if (!main) l++; lists[Math.min(l, b.lods.length - 1)].push(b.ids[i]); });
      lists.forEach((l, lod) => { if (!l.length || !ids.room(l.length)) return; runs.push({ b, lod, base: ids.mark, count: l.length }); for (const i of l) ids.push(i); });
    }
  }
  draw(pass: 'g' | 'shadow' | 'probe', index: number, ids: IdList) {
    const runs = this.runs[pass === 'g' ? 0 : pass === 'shadow' ? 1 + index : 6 + index]; if (!runs?.length || !this.table || !this.atlas) return; const g = this.g, p = this.p[pass].use().t('uThings', this.table).t('uPropAtlas', this.atlas).t('uPicture', this.picture).f('uHomely', this.homely); if (pass === 'probe') bindShadow(g, p, this.r.shadows.target.depth); g.cull('back');
    for (const { b, lod, base, count } of runs) { ids.bind(p, base); p.i('uMoves', b.list[0].model === 'deer' ? 1 : b.list[0].model === 'santa' ? 2 : 0); g.draw(b.lods[lod], count); }
  }
  dispose() { for (const b of this.batches) for (const m of b.lods) this.g.freeMesh(m); this.g.freeTexture(this.atlas); this.g.freeTexture(this.picture); this.g.freeTexture(this.table); this.atlas = this.picture = this.table = null; this.rider = null; this.batches.length = this.all.length = this.soft.length = this.chunks.length = this.team.length = 0; this.moving.clear(); this.runs.length = 0; }
}

/** a black cable along these points */
function rope(points: [number, number, number][], x: number, y: number, z: number): Part {
  const n = points.length, position = new Float32Array(n * 9), normal = new Float32Array(n * 9), color = new Uint8Array(n * 12), index: number[] = [];
  points.forEach(([a, b, c], i) => { const [p, q] = [points[Math.max(0, i - 1)], points[Math.min(n - 1, i + 1)]], l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1, ux = -(q[2] - p[2]) / l, uz = (q[0] - p[0]) / l;
    for (let k = 0; k < 3; k++) { const t = k * 2.0944 + 1.5708, s = Math.cos(t), h = Math.sin(t), o = (i * 3 + k) * 3; position.set([a - x + ux * s * 0.011, b - y + h * 0.011, c - z + uz * s * 0.011], o); normal.set([ux * s, h, uz * s], o); color.set([3, 3, 4, 0], (i * 3 + k) * 4); const m = (k + 1) % 3; if (i < n - 1) index.push(i * 3 + k, i * 3 + 3 + k, i * 3 + m, i * 3 + m, i * 3 + 3 + k, i * 3 + 3 + m); } });
  return { material: '', position, normal, uv: new Float32Array(n * 6), color, index: Uint32Array.from(index) };
}
