import type { Ground, StageData } from '../../contracts.ts';
import { HIGH } from '../../shared/arena-set.ts';
import { ArenaGround, type Tile, type Stock } from '../../stage/arena-ground.ts';
import { sphereVisible } from '../frame.ts';
import type { Mesh, Tex } from '../gl.ts';
import { mergeParts, uploadPart, type Part } from '../glb.ts';
import type { IdList } from '../ids.ts';
import { looseSurface, WIDTH } from '../loosedraw.ts';
import type { Extra } from '../place/index.ts';
import type { Renderer } from '../renderer.ts';
import { bindShadow, compileSurface } from '../surface.ts';
import { domino, loo } from './domino.ts';
import { kerbs } from './shapes.ts';
import type { Wares } from './wares.ts';
import { masonry } from './stands.ts';
import { parked } from './tin.ts';

interface Batch { mesh: Mesh; items: number[]; radius: number; bases: Uint32Array; counts: Uint32Array }
interface Hinge { id: number; tile: Tile; y: number; half: number; tilt: number; moved: boolean }

/** Use the loose pieces' light and paint, with one set of poses for the whole ring. */
export class RingView implements Extra {
  private programs;
  private tex!: Tex;
  private data!: Float32Array;
  private batches: Batch[] = [];
  private hinges: Hinge[] = [];
  private stock: (Stock | undefined)[] = [];
  private roofs: (() => void)[] = [];
  private used = 0;
  constructor(private r: Renderer, private atlas: Tex, private wares: Wares | null) {
    this.programs = compileSurface(r.g, looseSurface);
  }

  private batch(part: Part, radius: number): Batch {
    const mesh = uploadPart(this.r.g, part, new Uint8Array(part.position.length / 3 * 4));
    return this.instances(mesh, radius);
  }
  private instances(mesh: Mesh, radius: number): Batch {
    const b = { mesh, radius, items: [], bases: new Uint32Array(13), counts: new Uint32Array(13) };
    this.batches.push(b); return b;
  }

  private add(b: Batch, x: number, y: number, z: number, yaw: number) {
    const id = this.used++, k = id * 20, d = this.data;
    b.items.push(id);
    d[k] = x; d[k + 1] = y; d[k + 2] = z; d[k + 5] = Math.sin(yaw / 2); d[k + 7] = Math.cos(yaw / 2);
    d.copyWithin(k + 8, k, k + 8); d[k + 16] = d[k + 17] = d[k + 18] = 1; d[k + 19] = .42;
    return id;
  }

  async load(_stage: StageData, ground: Ground) {
    if (!(ground instanceof ArenaGround)) throw new Error('The ring needs its floor');
    const g = this.r.g, height = Math.ceil((1 + ground.targets.length) * 5 / WIDTH);
    this.tex = g.texture({ width: WIDTH, height, format: 'rgba32f', filter: 'nearest', name: 'bullring' });
    this.data = new Float32Array(WIDTH * height * 4);
    const building = masonry();
    this.add(this.batch(ground.islands.length ? mergeParts([building, kerbs(ground.islands)]) : building, 120), 0, 0, 0, 0);
    if (this.wares) for (const [name, mesh] of this.wares.whole) {
      const b = this.batch(mesh, 3.65);
      for (const p of ground.stock) if (p.what === name) this.stock[this.add(b, p.x, HIGH, p.z, p.yaw)] = p;
    }
    const tiles = new Map<number, Batch>();
    for (const row of ground.rows) for (const t of row.tiles) {
      const n = row.loo ? 6 : t.hit % 6;
      if (!tiles.has(n)) tiles.set(n, this.batch(row.loo ? loo() : domino(n), 2.75));
      const y = ground.targets[t.hit].pos[1], id = this.add(tiles.get(n)!, t.x, y, t.z, t.yaw);
      this.hinges.push({ id, tile: t, y, half: row.loo ? .575 : .17, tilt: 0, moved: false });
    }
    for (const p of ground.cars) {
      const { mesh, update } = await parked(g, p);
      this.roofs.push(update); this.add(this.instances(mesh, 3.65), p.x, 0, p.z, p.yaw);
    }
    g.upload(this.tex, this.data);
  }
  unload() { const g = this.r.g; for (const b of this.batches) g.freeMesh(b.mesh); if (this.tex) g.freeTexture(this.tex); }

  update() {
    for (const roof of this.roofs) roof();
    const d = this.data; let dirty = false;
    for (const h of this.hinges) {
      const t = h.tile, a = t.tilt, moved = h.tilt !== a;
      if (!moved && !h.moved) continue;
      const k = h.id * 20;
      d.copyWithin(k + 8, k, k + 8); h.moved = moved; dirty = true;
      if (!moved) continue;
      h.tilt = a;
      // Turn round the bottom edge of the face that is going down.
      const s = Math.sin(t.yaw / 2), c = Math.cos(t.yaw / 2), u = -Math.sin(a / 2), v = Math.cos(a / 2), shift = Math.sign(a) * h.half * 2 * u * u;
      d[k] = t.x - t.sin * shift; d[k + 1] = h.y + h.half * Math.abs(2 * u * v); d[k + 2] = t.z - t.cos * shift;
      d[k + 4] = c * u; d[k + 5] = s * v; d[k + 6] = -s * u; d[k + 7] = c * v;
    }
    if (dirty) this.r.g.upload(this.tex, d);
  }
  collect(kind: 'main' | 'shadow' | 'probe', index: number, view: { planes: Float64Array; planeCount: number; pos: ArrayLike<number> }, ids: IdList) {
    const slot = kind === 'main' ? 0 : kind === 'shadow' ? 1 + index : 6 + index;
    const d = this.data, x = view.pos[0], y = view.pos[1], z = view.pos[2];
    for (const b of this.batches) {
      const start = b.bases[slot] = ids.mark;
      for (const id of b.items) {
        const k = id * 20;
        if (this.stock[id] && this.stock[id]!.broken >= 0) continue;
        if (sphereVisible(view.planes, view.planeCount, d[k] - x, d[k + 1] - y, d[k + 2] - z, b.radius)) ids.push(id);
      }
      b.counts[slot] = ids.mark - start;
    }
  }
  draw(pass: 'g' | 'shadow' | 'probe', index: number, ids: IdList) {
    const g = this.r.g, p = this.programs[pass], slot = pass === 'g' ? 0 : pass === 'shadow' ? 1 + index : 6 + index;
    p.use().t('uLoose', this.tex).t('uPropAtlas', this.atlas).t('uPeople', this.atlas).f('uHomely', 0);
    if (pass === 'probe') bindShadow(g, p, this.r.shadows.target.depth);
    p.i('uMode', 0).f('uPivot', 0, 0, 0).f('uBend', 0, 0, 0).f('uRaise', 1);
    g.cull('back');
    for (const b of this.batches) if (b.counts[slot]) { ids.bind(p, b.bases[slot]); g.draw(b.mesh, b.counts[slot]); }
  }
}
