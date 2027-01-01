import { PLACES, TILE_N, type PropPlacement, type StageData, type TerrainLevel } from '../../contracts.ts';
import { fetchJSON } from '../../shared/files.ts';
import { boxVisible } from '../frame.ts';
import type { Device, Mesh, Tex } from '../gl.ts';
import type { IdList } from '../ids.ts';
import { PLACE } from '../../stage/places.ts';
import { lateLook } from '../place/index.ts';
import { GROUNDS } from '../places.ts';
import type { Drawable, Renderer } from '../renderer.ts';
import { compileSurface, type SurfacePrograms } from '../surface.ts';
import { makeTufts } from './tufts.ts';
import { grass, tufts, debris, fronds } from './shaders.ts';

export interface Cover extends Drawable {
  load(stage: StageData): Promise<void>;
  reach: number;
  dispose(): void;
}

type View = { planes: Float64Array; planeCount: number; pos: ArrayLike<number> };

interface Pattern extends Mesh { indicesPerItem: number }

// Each ribbon has two vertices per joint and a single point at its end.
// A whole square is one instance. The shader scatters the roots within it.
function ribbons(g: Device, count: number, joints: number, card = false): Pattern {
  const v: number[] = [], idx: number[] = [];
  for (let i = 0; i < count; i++) {
    const a = v.length / 4;
    for (let j = 0; j < joints; j++) {
      const b = a + 2 * j;
      v.push(-1, j / joints, i, 0, 1, j / joints, i, 0);
      idx.push(b, b + 1, b + 2);
      if (j + 1 < joints || card) idx.push(b + 2, b + 1, b + 3);
    }
    if (card) v.push(-1, 1, i, 0, 1, 1, i, 0);
    else v.push(0, 1, i, 0);
  }
  return mesh(g, v, idx, count);
}

function chips(g: Device, count: number): Pattern {
  const v: number[] = [], idx: number[] = [];
  // Irregular pentagonal base and a broken bevel. Also used for clods, cones and moss.
  for (let i = 0; i < count; i++) {
    const a = v.length / 4;
    for (let j = 0; j < 5; j++) {
      const t = j * Math.PI * 0.4, b = a + j * 2, c = a + (j + 1) % 5 * 2;
      v.push(Math.cos(t), -0.45, i, Math.sin(t), 0.7 * Math.cos(t + 0.29), 0.59, i, 0.7 * Math.sin(t + 0.29));
      idx.push(b, b + 1, c, c, b + 1, c + 1, b + 1, a + 10, c + 1);
    }
    v.push(0.07, 1, i, -0.1);
  }
  return mesh(g, v, idx, count);
}

function mesh(g: Device, v: number[], idx: number[], count: number): Pattern {
  const result = g.mesh({ data: [{ bytes: new Float32Array(v), stride: 16, attributes: [
    { name: 'position', loc: 0, size: 4, offset: 0, type: 'f32' },
  ] }], index: new Uint16Array(idx) });
  return { ...result, indicesPerItem: idx.length / count };
}

// Rasterise only at stage load. Cells on the far side of a tile edge must also
// see a wall whose centreline lies in the adjacent tile.
export function coverMask(levels: readonly Pick<TerrainLevel, 'cell' | 'count' | 'ix' | 'iz'>[], s: Float32Array, props: readonly PropPlacement[]) {
  const depth = levels.reduce((n, l) => n + l.count, 0);
  const sheets = Math.ceil(depth / 4), data = new Uint8Array(sheets * 16384); // four tiles in a sheet, like the ground's own pictures
  let first = 0;
  for (const l of levels) {
    const step = l.cell, span = step * 64, key = (x: number, z: number) => (x + 4096) * 8192 + z + 4096, tiles = new Map<number, number>();
    for (let i = 0; i < l.count; i++) tiles.set(key(l.ix[i], l.iz[i]), first + i);
    const pad = step * 0.71 + 0.07;
    function block(xa: number, za: number, xb: number, zb: number, radius: number, square = false) {
      const r = radius + pad, dx = xb - xa, dz = zb - za, inv = 1 / Math.max(0.0001, dx * dx + dz * dz);
      const end = square ? pad * Math.sqrt(inv) : Infinity;
      const x0 = Math.min(xa, xb) - r, x1 = Math.max(xa, xb) + r, z0 = Math.min(za, zb) - r, z1 = Math.max(za, zb) + r;
      for (let tz = Math.floor(z0 / span); tz <= Math.floor(z1 / span); tz++) for (let tx = Math.floor(x0 / span); tx <= Math.floor(x1 / span); tx++) {
        const tile = tiles.get(key(tx, tz)); if (tile === undefined) continue;
        const x = tx * span, z = tz * span, ax = xa - x, az = za - z, right = Math.min(63, (x1 - x) / step), base = (tile >> 2) * 16384 + ((tile >> 1) & 1) * 8192 + (tile & 1) * 64;
        for (let b = Math.max(0, Math.floor((z0 - z) / step)); b <= Math.min(63, (z1 - z) / step); b++) {
          for (let a = Math.max(0, Math.floor((x0 - x) / step)); a <= right; a++) {
            const u = (a + 0.5) * step - ax, v = (b + 0.5) * step - az, along = (u * dx + v * dz) * inv;
            if (along < -end || along > 1 + end) continue;
            const t = Math.max(0, Math.min(1, along));
            if ((u - t * dx) ** 2 + (v - t * dz) ** 2 < r * r) data[base + b * 128 + a] = 255;
          }
        }
      }
    }
    for (let j = 0; j < s.length; j += 7) block(s[j], s[j + 1], s[j + 2], s[j + 3], s[j + 4]);
    // The floor extends beyond the posts or the solid walls, towards local -Z.
    // Keep the grass in the gaps between the separate concrete pads.
    function slab(p: PropPlacement, halfWidth: number, halfDepth: number, forward = 0) {
      const c = Math.cos(p.yaw), sn = Math.sin(p.yaw), x = p.x - forward * sn, z = p.z - forward * c;
      block(x - halfWidth * c, z + halfWidth * sn, x + halfWidth * c, z - halfWidth * sn, halfDepth, true);
    }
    for (const p of props) {
      if (p.type === 'roadhouse') slab(p, 6.55, 4.6, .9);
      else if (p.type === 'bowser') block(p.x, p.z, p.x, p.z, .5);
      else if (p.type === 'own:bus_stop') slab(p, 1.85, 1.05, .1);
      else if (p.type === 'own:vending') slab(p, .58, .44);
    }
    first += l.count;
  }
  return data;
}

function obstacles(g: Device, stage: StageData) {
  const data = coverMask(stage.terrain.levels.slice(0, 2), stage.colliders.segments, stage.props), sheets = data.length / 16384;
  const tex = g.texture({ kind: 'array', width: 128, height: 128, depth: sheets, format: 'r8', filter: 'nearest', name: 'cover exclusions' });
  g.upload(tex, data, { depth: sheets });
  return tex;
}

class Batch {
  base = new Int32Array(3);
  count = new Int32Array(3);
  constructor(readonly geo: Pattern, readonly programs: SurfacePrograms, readonly size: number, readonly range: number, readonly salt: number) {}
}

class Verge implements Cover {
  reach = 1;
  private readonly batches: Batch[];
  private readonly foliage: Tex;
  private exclusions: Tex | null = null;
  private palette = new Float32Array(8 * 3);
  private place = 0; private verge: [number, number, number, number] = [0, 0, 0, 0]; private lane = 0; private fresh = 0; private clumps = 0;
  private fraction = new Float32Array(3);
  // Bounds per 2, 4 and 8 m square near the road, coarsest alone in the
  // distance. Include both ends of the terrain morph when testing visibility.
  private lo = new Float32Array(0);
  private hi = new Float32Array(0);
  private growth = new Uint8Array(0);
  private firstCoarse = 0;
  constructor(private r: Renderer) {
    const g = r.g, blades = compileSurface(g, grass), cards = compileSurface(g, tufts), loose = compileSurface(g, debris);
    this.foliage = makeTufts(g);
    this.batches = [
      new Batch(ribbons(g, 4400, 5), blades, 2, 3.85, 1),
      new Batch(ribbons(g, 1280, 3), blades, 2, 8.6, 2),
      new Batch(ribbons(g, 1024, 2), blades, 4, 18, 3),
      new Batch(chips(g, 672), loose, 4, 12, 4),
      new Batch(ribbons(g, 192, 6, true), loose, 4, 10, 5),
      new Batch(ribbons(g, 144, 5, true), compileSurface(g, fronds), 4, 15, 7),
      new Batch(ribbons(g, 736, 1, true), cards, 8, 74, 6),
    ];
  }
  async load(stage: StageData) {
    const late = lateLook(stage.spec.place), own = late?.cover; this.place = PLACES.indexOf(own?.as ?? PLACE[stage.spec.place].like); this.lane = own?.lane ? 1 : 0; this.verge = late?.verge ?? [0, 0, 0, 0]; this.fresh = late?.fresh ?? 0; this.clumps = late?.clumps ? 1 : 0;
    const materials = await fetchJSON<Record<string, { averageAlbedoRgb: number[] }>>('ground/ground.json');
    GROUNDS[stage.spec.place].layers.forEach((l, i) => {
      const a = materials[l.name].averageAlbedoRgb;
      for (let j = 0; j < 3; j++) this.palette[i * 3 + j] = a[j] * (l.tint?.[j] ?? 1);
    });
    const levels = stage.terrain.levels.slice(0, 2);
    this.firstCoarse = levels[0].count;
    const n = levels.reduce((n, l) => n + l.count * 84, 0);
    this.lo = new Float32Array(n); this.hi = new Float32Array(n); this.growth = new Uint8Array(n);
    let tile = 0;
    for (const l of levels) {
      for (let i = 0; i < l.count; i++, tile++) {
        let slot = tile * 84;
        for (let size = l.level ? 8 : 2; size <= 8; size *= 2) {
          const width = 64 * l.cell / size, cells = size / l.cell;
          for (let b = 0; b < width; b++) for (let a = 0; a < width; a++, slot++) {
            let low = 1e9, high = -1e9, grow = 0;
            for (let j = 0; j <= cells; j++) for (let k = 0; k <= cells; k++) {
              const at = (i * TILE_N + b * cells + j + 1) * TILE_N + a * cells + k + 1;
              low = Math.min(low, l.height[at], l.coarse[at]); high = Math.max(high, l.height[at], l.coarse[at]);
              grow = Math.max(grow, l.mask[at * 4 + 3]);
            }
            this.lo[slot] = low; this.hi[slot] = high; this.growth[slot] = grow;
          }
        }
      }
    }
    this.r.g.freeTexture(this.exclusions);
    this.exclusions = obstacles(this.r.g, stage);
  }

  collect(kind: 'main' | 'shadow' | 'probe', index: number, view: View, ids: IdList) {
    if (kind === 'probe' || (kind === 'shadow' && index > 1)) return;
    const slot = kind === 'main' ? 0 : index + 1, terrain = this.r.terrain!;
    const eye = this.r.view.pos, p = view.pos, reach = Math.min(1.5, this.reach) * (slot ? 1 : Math.min(2.2, this.r.view.zoom));
    let total = 0;
    for (let i = 0; i < this.batches.length; i++) {
      const batch = this.batches[i], size = batch.size, start = ids.mark;
      batch.base[slot] = start; batch.count[slot] = 0;
      if (reach <= 0 || !this.exclusions) continue;
      // The nearest square resolves individual blades. Beyond it only the
      // tuft silhouettes are large enough to land in the shadow map.
      const bladeShadow = slot === 1 && batch.salt === 3;
      if (slot && !bladeShadow && batch.salt !== 6) continue;
      if (batch.salt === 7 && this.place > 1) continue;
      if (batch.salt === 6 && this.place === 2) continue; // tufts under snow are only white lumps
      const radius = slot ? Math.min(batch.range * reach, bladeShadow ? 10 : slot === 1 ? 19 : 37) : batch.range * reach;
      const x0 = Math.floor((eye[0] - radius) / size), x1 = Math.floor((eye[0] + radius) / size);
      const z0 = Math.floor((eye[2] - radius) / size), z1 = Math.floor((eye[2] + radius) / size);
      for (let j = z0; j <= z1; j++) for (let k = x0; k <= x1; k++) {
        const x = k * size, z = j * size;
        const dx = Math.max(0, x - eye[0], eye[0] - x - size), dz = Math.max(0, z - eye[2], eye[2] - z - size);
        if (dx * dx + dz * dz >= radius * radius) continue;
        const tile = terrain.find(x, z);
        if (tile < 0 || tile * 84 >= this.lo.length) continue;
        // A tile ID and two 6-bit metre offsets fit in one entry of IdList.
        const mask = tile < this.firstCoarse ? 15 : 63, u = x & mask, v = z & mask;
        const block = tile * 84 + (mask === 63 ? (v & 56) + (u >> 3) :
          size === 2 ? (v >> 1) * 8 + (u >> 1) : size === 4 ? 64 + (v & 12) + (u >> 2) : 80 + (v >> 3) * 2 + (u >> 3));
        if (!this.growth[block] && batch.salt !== 4 && batch.salt !== 5) continue;
        const dy = Math.max(0, this.lo[block] - eye[1], eye[1] - this.hi[block]);
        if (dx * dx + dz * dz + dy * dy >= radius * radius) continue;
        if (!boxVisible(view.planes, view.planeCount, x - p[0] - 0.65, this.lo[block] - p[1] - 0.15, z - p[2] - 0.65,
          x - p[0] + size + 0.65, this.hi[block] - p[1] + 1.2, z - p[2] + size + 0.65)) continue;
        ids.push((tile << 12) | (v << 6) | u);
      }
      batch.count[slot] = ids.mark - start;
      total += batch.geo.triangles * batch.count[slot];
    }
    // Trim the same random prefix across all cells in unusually wide views.
    this.fraction[slot] = Math.min(1, (slot ? 220000 : 2050000) / Math.max(total, 1));
  }

  draw(pass: 'g' | 'shadow' | 'probe', index: number, ids: IdList) {
    if (pass === 'probe' || (pass === 'shadow' && index > 1) || !this.exclusions) return;
    const slot = pass === 'g' ? 0 : index + 1, t = this.r.terrain!, g = this.r.g, eye = this.r.view.pos;
    g.cull('none');
    let last = null;
    for (let i = 0; i < this.batches.length; i++) {
      const b = this.batches[i], n = b.count[slot];
      if (!n) continue;
      const p = b.programs[pass];
      if (p !== last) {
        p.use().t('uTileH', t.heights).t('uTileS', t.shape).t('uTileM', t.mask).t('uTileInfo', t.info)
          .t('uBlocked', this.exclusions).t('uTufts', this.foliage).v('uGround', this.palette)
          .i('uPlace', this.place).f('uLane', this.lane).f('uFresh', this.fresh).f('uClumps', this.clumps).f('uVerge', ...this.verge).f('uEye', eye[0], eye[1], eye[2], 1 / (Math.min(1.5, this.reach) * (slot ? 1 : Math.min(2.2, this.r.view.zoom))));
        last = p;
      }
      ids.bind(p, b.base[slot]);
      p.f('uBatch', b.size, b.range, b.salt, slot);
      const stride = b.geo.indicesPerItem;
      const coverage = slot === 2 ? 0.63 : slot === 1 ? 0.76 : 1;
      const items = Math.floor(this.fraction[slot] * coverage * b.geo.count / stride);
      g.draw(b.geo, n, 0, stride * items);
    }
  }

  dispose() {
    const g = this.r.g;
    for (const b of this.batches) g.freeMesh(b.geo);
    g.freeTexture(this.foliage); g.freeTexture(this.exclusions); this.exclusions = null;
  }
}

export function createCover(r: Renderer): Cover { return new Verge(r); }

