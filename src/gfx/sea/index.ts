import type { StageData } from '../../contracts.ts';
import { Rng } from '../../shared/rng.ts';
import type { Coast } from '../../stage/coast.ts';
import { boxVisible } from '../frame.ts';
import type { Device, Mesh, Program, Target, Tex } from '../gl.ts';
import { FULL_VERTEX } from '../glsl.ts';
import type { IdList } from '../ids.ts';
import type { Drawable, Renderer } from '../renderer.ts';
import { bindShadow, compileSurface, type SurfacePrograms } from '../surface.ts';
import type { Wakes } from './afloat.ts';
import { CELLS, seaSurface, TILES, WAVES, WAVES_FRAGMENT } from './shaders.ts';
import { traceSwell, Waters, type ShoreMap } from './shore.ts';

/** how the sea looks and moves on one kind of day */
export interface SeaLook {
  /** half the height of the ocean's swell in metres, and its length */ swell: number; length: number;
  /** how steep the wind's waves are: mean square of the slope of the large, the middle and the small ones, and of the ripples no picture shows */ steep: [number, number, number, number];
  /** share of the crests that are white, and of the streaks of foam the wind draws out */ caps: number; streaks: number;
  /** colour of deep water, of water over sand or full of air, and how fast red, green and blue are lost on the way through it, per metre */ deep: [number, number, number]; shallow: [number, number, number]; clear: [number, number, number];
}

/** metres per tile of the wind's waves: no two have a common measure */
const TILE = [163, 29.3, 5.9];
const LEAF = CELLS, TOP = 10, G = 9.81, SIZE = 256;

const MADE: { waves: Program | null } = { waves: null };
/** everything the sea needs from the card's compiler */
export function seaPrograms(g: Device): { waves: Program; sea: SurfacePrograms } { MADE.waves ??= g.program('sea:waves', FULL_VERTEX, WAVES_FRAGMENT); return { waves: MADE.waves, sea: compileSurface(g, seaSurface) }; }

/**
 * The open sea of a place that ends at a coast: from the foot of the cliffs to the horizon.
 *  - the swell of the ocean comes in from far away, turns towards the beaches, breaks on sand and is thrown back by rock (shore.ts);
 *  - the waves of the wind are real waves too, drawn once per picture into three small tiles;
 *  - the surface is made of squares that are small near the camera and large far away, and only where there is water.
 */
export class Sea implements Drawable {
  private p: ReturnType<typeof seaPrograms>; private a: Tex; private b: Tex; private targets: Target[] = []; private swell: Tex; private lace: Tex; private block: Mesh; private waters: Waters; readonly shore: ShoreMap;
  private waves = Array.from({ length: TILES }, () => ({ data: new Float32Array(WAVES * 4), speed: new Float64Array(WAVES), start: new Float64Array(WAVES), white: 0, soft: 1 }));
  private selected = new Uint32Array(1024); private count = 0; private lists: { base: number; count: number }[] = Array.from({ length: 14 }, () => ({ base: 0, count: 0 })); private cam = [0, 0, 0]; private beat = new Float32Array(4); private beatOld = new Float32Array(4); private last = -1;
  readonly k: number; readonly pace: [number, number, number];
  /** white water that boats and whales have made (afloat.ts) */ wakes: Wakes | null = null;

  constructor(private r: Renderer, stage: StageData, readonly coast: Coast, readonly look: SeaLook) {
    const g = r.g; this.p = seaPrograms(g); this.k = 2 * Math.PI / look.length; const w = Math.sqrt(G * this.k); this.pace = [w, w * Math.sqrt(1.31), w * Math.sqrt(0.79)];
    const t = { kind: 'array', width: SIZE, height: SIZE, depth: TILES, format: 'rgba16f', levels: 0, filter: 'mip', wrap: 'repeat', aniso: 4 } as const; this.a = g.texture({ ...t, name: 'waves' }); this.b = g.texture({ ...t, name: 'waves, moved' }); for (let i = 0; i < TILES; i++) this.targets.push(g.target([this.a, this.b], null, { layer: i }));
    const s = this.shore = traceSwell(coast, coast.half || Math.ceil((stage.spec.length * 0.36 + 1500) / 256) * 256, coast.half > 4000 ? 1024 : 512, this.k); this.swell = g.texture({ width: s.n, height: s.n, format: 'rgba32f', name: 'swell' }); g.upload(this.swell, s.data);
    this.lace = lace(g); this.waters = new Waters(coast); this.raise(new Rng(stage.spec.seed, 7117));
    const n = CELLS + 1, v = new Float32Array(n * n * 2), idx = new Uint16Array(CELLS * CELLS * 6); for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++) { v[o++] = i; v[o++] = j; }
    for (let j = 0, o = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx[o++] = a; idx[o++] = c; idx[o++] = d; idx[o++] = a; idx[o++] = d; idx[o++] = b; }
    this.block = g.mesh({ data: [{ bytes: v, stride: 8, attributes: [{ name: 'position', loc: 0, size: 2, type: 'f32', offset: 0 }] }], index: idx });
  }

  /** the wind's waves: most run with the wind, some aslant, none against it */
  private raise(rng: Rng) {
    for (let t = 0; t < TILES; t++) {
      const w = this.waves[t], tile = TILE[t], most = t === 2 ? 21 : 14, sum = this.look.steep[t], list: [number, number, number][] = []; let all = 0;
      for (let i = 0; i < WAVES; i++) {
        const n = 2.6 * (most / 2.6) ** ((i + rng.next()) / WAVES); let a = 0; do a = rng.range(-1.5, 1.5); while (rng.next() > Math.cos(a) ** (t === 0 ? 5 : t === 1 ? 2.5 : 1)); a += Math.atan2(this.coast.windZ, this.coast.windX);
        let x = Math.round(Math.cos(a) * n), z = Math.round(Math.sin(a) * n); if (!x && !z) x = Math.max(1, Math.round(n)); const share = 0.5 + rng.next(); list.push([x, z, share]); all += share;
      }
      list.forEach(([x, z, share], i) => { const k = Math.hypot(x, z) * 2 * Math.PI / tile; w.data[i * 4] = x; w.data[i * 4 + 1] = z; w.data[i * 4 + 2] = Math.sqrt(2 * sum * share / all) / k; w.speed[i] = Math.sqrt(G * k); w.start[i] = rng.range(0, 6.283); });
      // a crest is white where it is pressed together more than all but the wanted share of them
      const push = t === 0 ? 1.25 : 1, spread = push * Math.sqrt(sum); w.white = 1 - spread * quantile(this.look.caps); w.soft = Math.max(0.02, spread * 0.8);
    }
  }

  /** phase of the first train of the swell at a place, 0..1 since its last crest: what the spray goes by */
  since(way: number, noise: number, time: number) { const q = -(way * this.k - time * this.pace[0] + noise) / (2 * Math.PI); return q - Math.floor(q); }

  /** once per picture, before anything is drawn */
  private roll() {
    const { r, look } = this, g = r.g, t = r.time; if (t === this.last) return; const skip = this.last < 0 || r.reset; this.last = t; this.beatOld.set(this.beat);
    for (let i = 0; i < 3; i++) this.beat[i] = (t * this.pace[i]) % (2 * Math.PI); if (skip) this.beatOld.set(this.beat); else for (let i = 0; i < 3; i++) if (this.beatOld[i] > this.beat[i]) this.beatOld[i] -= 2 * Math.PI;
    g.time('waves', () => {
      const p = this.p.waves; g.blend('none'); for (let i = 0; i < TILES; i++) { const w = this.waves[i]; for (let n = 0; n < WAVES; n++) w.data[n * 4 + 3] = (w.start[n] - t * w.speed[n]) % (2 * Math.PI); g.setTarget(this.targets[i]); p.use().v('uWave', w.data).f('uWaveTile', TILE[i], i === 0 ? 1.25 : 1, look.caps > 0 && i === 0 ? w.white : -9, w.soft); g.full(p); }
      g.mips(this.a); g.mips(this.b);
    });
  }

  private visit(level: number, ix: number, iz: number) {
    const size = LEAF * 2 ** level, x = ix * size, z = iz * size; if (!this.waters.wet(x, z, size)) return;
    if (level > 0) { const [cx, cz, h] = this.cam, dx = Math.max(x - cx, 0, cx - x - size), dz = Math.max(z - cz, 0, cz - z - size), far = 2.2 * size; if (dx * dx + dz * dz + h * h < far * far) { for (let q = 0; q < 4; q++) this.visit(level - 1, ix * 2 + (q & 1), iz * 2 + (q >> 1)); return; } }
    if (this.count < this.selected.length) this.selected[this.count++] = (level << 24) | ((ix + 2048) << 12) | (iz + 2048);
  }

  collect(kind: 'main' | 'shadow' | 'probe', index: number, view: { planes: Float64Array; planeCount: number; pos: ArrayLike<number> }, ids: IdList) {
    if (kind === 'shadow') return; const level = this.coast.level;
    if (kind === 'main') { this.roll(); const p = this.r.view.pos; this.cam[0] = p[0]; this.cam[1] = p[2]; this.cam[2] = p[1] - level; this.count = 0; for (let q = 0; q < 4; q++) this.visit(TOP, (q & 1) - 1, (q >> 1) - 1); }
    const list = this.lists[kind === 'main' ? 0 : 1 + index], [cx, cy, cz] = [view.pos[0], view.pos[1], view.pos[2]], up = this.look.swell * 1.6 + 1.6; list.base = ids.mark;
    for (let i = 0; i < this.count; i++) { const id = this.selected[i], size = LEAF * 2 ** (id >>> 24), x = (((id >>> 12) & 4095) - 2048) * size - cx, z = ((id & 4095) - 2048) * size - cz; if (boxVisible(view.planes, view.planeCount, x - 2, level - up - cy, z - 2, x + size + 2, level + up - cy, z + size + 2)) ids.push(id); }
    list.count = ids.mark - list.base;
  }

  /** gives a program all that SEA_COMMON asks for */
  bind(p: Program) { const s = this.shore, c = this.coast; p.t('uSwell', this.swell).t('uBed', this.r.maps!.ground).f('uShore', s.x0 - s.size / (s.n - 1) / 2, s.z0 - s.size / (s.n - 1) / 2, (s.n - 1) / s.n / s.size, (s.n - 1) / s.n / s.size).f('uSea', c.level, this.look.swell, this.k, 1).f('uRun', c.swellX, c.swellZ, 0, 0).v('uBeat', this.beat).v('uBeatOld', this.beatOld); }

  draw(pass: 'g' | 'shadow' | 'probe', index: number, ids: IdList) {
    if (pass === 'shadow' || !this.r.maps) return; const list = this.lists[pass === 'g' ? 0 : 1 + index]; if (!list.count) return; const { r, look } = this, g = r.g, p = this.p.sea[pass].use();
    this.bind(p); p.t('uWaveA', this.a).t('uWaveB', this.b).t('uLace', this.lace).f('uTiles', TILE[0], TILE[1], TILE[2], 0).f('uSeaCam', this.cam[0], this.cam[1], this.cam[2], 0).f('uShine', look.steep[3], look.streaks, 0, 0).f('uDeep', ...look.deep, 0).f('uShallow', ...look.shallow, 0).f('uClear', ...look.clear, 0).i('uStirs', this.wakes?.stirs ?? 0); if (this.wakes) p.v('uStir', this.wakes.stir);
    if (pass === 'probe') bindShadow(g, p, r.shadows.target.depth); ids.bind(p, list.base); g.cull('back'); g.draw(this.block, list.count);
  }
  dispose() { const g = this.r.g; for (const t of this.targets) g.freeTarget(t, false); for (const t of [this.a, this.b, this.swell, this.lace]) g.freeTexture(t); g.freeMesh(this.block); }
}

/** how many standard deviations a share of a bell curve lies out */
function quantile(share: number): number { if (share <= 0) return 9; const t = Math.sqrt(-2 * Math.log(Math.min(0.5, share))); return t - (2.30753 + 0.27061 * t) / (1 + 0.99229 * t + 0.04481 * t * t); }

/** the net of bubbles foam is made of when it has lain a while: walls between round holes of three sizes. Repeats without a seam */
function lace(g: Device): Tex {
  const N = 256, out = new Uint8Array(N * N), sum = new Float32Array(N * N), rng = new Rng(90210); let share = 0.5;
  for (const cells of [7, 15, 33]) {
    const px = new Float32Array(cells * cells), pz = new Float32Array(cells * cells), big = new Float32Array(cells * cells); for (let i = 0; i < px.length; i++) { px[i] = rng.next(); pz[i] = rng.next(); big[i] = 0.35 * rng.next(); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i / N * cells, z = j / N * cells, cx = Math.floor(x), cz = Math.floor(z); let a = 9, b = 9; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const q = ((cz + v + cells) % cells) * cells + (cx + u + cells) % cells, d = Math.hypot(cx + u + px[q] - x, cz + v + pz[q] - z) - big[q]; if (d < a) { b = a; a = d; } else if (d < b) b = d; } sum[j * N + i] += share * Math.max(0, 1 - (b - a) * 1.9); }
    share *= 0.62;
  }
  const order = [...sum.keys()].sort((p, q) => sum[p] - sum[q]); order.forEach((o, i) => { out[o] = Math.round(i / (N * N - 1) * 255); }); // evenly spread: the wanted share of white is then what one gets
  const t = g.texture({ width: N, height: N, format: 'r8', levels: 0, filter: 'mip', wrap: 'repeat', aniso: 8, name: 'foam' }); g.upload(t, out); g.mips(t); return t;
}
