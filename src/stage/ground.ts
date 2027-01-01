import { Surface, TILE_CELLS, TILE_N, type Ground, type GroundHit, type StageData, type SurfaceId, type TerrainLevel } from '../contracts.ts';
import { SETS } from '../shared/arena-set.ts';
import { ArenaGround } from './arena-ground.ts';
import { SHORE } from './carve.ts';
import { hard, isStrip } from '../shared/strip.ts';
import { afloat, seaside } from './coast.ts';
import { LATER, PLACE, type Later } from './places.ts';
import { TileIndex } from './tiles.ts';
import { PLANKS, YARD } from './yard.ts';

/** Height and surface queries on the finished tiles: a flat table finds the tile, the finest level wins. */
export function createGround(stage: StageData): Ground {
  const L = stage.terrain.levels, dex = L.map(l => new TileIndex(l)), N = TILE_N, c = N * N, road = stage.road, place = PLACE[stage.spec.place].like;
  const offRoad: SurfaceId = place === 'fjell' ? Surface.DeepSnow : place === 'terra' ? Surface.Dirt : Surface.Grass, inForest: SurfaceId = place === 'fjell' ? Surface.DeepSnow : place === 'terra' ? Surface.Dirt : Surface.Forest;
  const later = LATER[stage.spec.place as keyof typeof LATER] as Later | undefined, open = !!later?.open, trodden = !!later?.drawn?.firm, firm = later?.open?.firm ?? Surface.FirmSand, edgeSurface: SurfaceId = place === 'fjell' ? Surface.Snow : place === 'col' ? Surface.Gravel : Surface.LooseGravel, tarmac = PLACE[stage.spec.place].tarmac, yards = !!later?.drawn, earth = (later?.circuit ?? later?.open)?.plan.earth ?? Surface.Gravel, planks = !!(later?.circuit?.plan.pond?.bridge || later?.circuit?.plan.floor), runway = isStrip(stage.spec);
  // last place found: queries come in clusters round the car
  let lev: TerrainLevel = L[0], base = 0, fx = 0, fz = 0, li = 0;
  const table0 = dex[0].table, ax = dex[0].ix0, az = dex[0].iz0, nx = dex[0].nx, nz = dex[0].nz, h0 = L[0].height;
  const find = (x: number, z: number): boolean => {
    for (let q = 0; q < L.length; q++) {
      const l = L[q], gx = x / l.cell, gz = z / l.cell, ix = Math.floor(gx / TILE_CELLS), iz = Math.floor(gz / TILE_CELLS), t = dex[q].find(ix, iz); if (t < 0) continue;
      const u = gx - ix * TILE_CELLS + 1, v = gz - iz * TILE_CELLS + 1, i = u | 0, j = v | 0; lev = l; li = q; base = t * c + j * N + i; fx = u - i; fz = v - j; return true;
    }
    return false;
  };
  const mix = (a: Float32Array) => { const o = base, p = a[o] + (a[o + 1] - a[o]) * fx, q = a[o + N] + (a[o + N + 1] - a[o + N]) * fx; return p + (q - p) * fz; };
  const byte = (k: number) => { const m = lev.mask, o = base * 4 + k, p = m[o] + (m[o + 4] - m[o]) * fx, q = m[o + N * 4] + (m[o + N * 4 + 4] - m[o + N * 4]) * fx; return (p + (q - p) * fz) / 255; };
  const height = (x: number, z: number): number => {
    // level 0 written out, because the wheels ask thousands of times per frame
    const gx = x * 4, gz = z * 4, ix = Math.floor(gx / 64), iz = Math.floor(gz / 64), tx = ix - ax, tz = iz - az;
    if (tx >= 0 && tz >= 0 && tx < nx && tz < nz) {
      const t = table0[tz * nx + tx];
      if (t >= 0) { const u = gx - ix * 64 + 1, v = gz - iz * 64 + 1, i = u | 0, j = v | 0, o = t * c + j * N + i, a = u - i, b = v - j, p = h0[o] + (h0[o + 1] - h0[o]) * a, q = h0[o + N] + (h0[o + N + 1] - h0[o + N]) * a; return p + (q - p) * b; }
    }
    return find(x, z) ? mix(lev.height) : 0;
  };
  const sample = (x: number, z: number, out: GroundHit): GroundHit => {
    if (!find(x, z)) { out.y = 0; out.nx = 0; out.ny = 1; out.nz = 0; out.surface = offRoad; out.wet = 0; out.s = 0; out.d = 100; return out; }
    const h = lev.height, o = base, a = h[o], b = h[o + 1], p = h[o + N], q = h[o + N + 1], cell = lev.cell;
    const gx = ((b - a) * (1 - fz) + (q - p) * fz) / cell, gz = ((p - a) * (1 - fx) + (q - b) * fx) / cell, inv = 1 / Math.sqrt(gx * gx + gz * gz + 1);
    out.y = (a + (b - a) * fx) * (1 - fz) + (p + (q - p) * fx) * fz; out.nx = -gx * inv; out.ny = inv; out.nz = -gz * inv;
    // halfway between two stretches of road the nearest one changes: there it is one or the other, never something in between
    const S = lev.s, s0 = S[o], s1 = S[o + 1], s2 = S[o + N], s3 = S[o + N + 1], seam = Math.max(s0, s1, s2, s3) - Math.min(s0, s1, s2, s3) > 4 + 3 * cell, near = o + (fx > 0.5 ? 1 : 0) + (fz > 0.5 ? N : 0);
    const d = seam ? lev.d[near] : mix(lev.d), s = seam ? S[near] : li < 2 ? mix(S) : s0, wet = byte(0); out.d = d; out.s = s; out.wet = wet;
    let surface: SurfaceId;
    const f = Math.max(0, Math.min(road.count - 1.001, s - road.s0)), i0 = Math.floor(f), i = Math.round(f), H = d < 0 ? road.halfL : road.halfR, half = H[i0] + (H[i0 + 1] - H[i0]) * (f - i0), ad = Math.abs(d);
    if (stage.spec.practice) {
      const lane = byte(2);
      out.surface = ad <= half ? road.surface[i0] as SurfaceId : lane > .16 && lane < .55 ? Surface.Gravel : byte(1) > .5 ? Surface.DeepSnow : ad < half + .8 ? Surface.LooseGravel : Surface.Grass;
      return out;
    }
    if (runway) { out.surface = hard(x, -z) > 0 ? Surface.Tarmac : byte(1) > .45 ? Surface.Forest : Surface.Grass; return out; }
    if (ad < half + 0.15) {
      surface = road.surface[i] as SurfaceId;
      if (wet > SHORE + 0.12) surface = Surface.Water;
      else if (tarmac) { if (ad > half - 0.12) surface = edgeSurface; }
      else if (ad > half - 0.75 && !open && !trodden) surface = edgeSurface; // a faint track has no loose edge
      else if (wet > 0.7 && surface === Surface.Gravel) surface = Surface.Mud;
      else if (surface === Surface.Gravel && place === 'glen' && ad < half * 0.8 && byte(2) > 0.5) surface = Surface.LooseGravel;
    } else if (wet > 0.96) surface = place === 'fjell' ? Surface.Ice : wet > 0.998 ? Surface.DeepWater : Surface.Water; // a lake is wet through and through, a brook a little less
    else if (byte(2) > 0.5) surface = Surface.Rock;
    else if (open) surface = byte(1) > 0.5 ? Surface.SoftSand : byte(2) > YARD * 0.2 /* also in the seam between the two ways of a fork */ ? earth : firm;
    else if (yards && byte(2) > YARD * 0.66 && byte(3) < 0.25) surface = byte(1) > 0.5 ? Surface.Tarmac : planks && byte(1) > PLANKS * 0.6 ? Surface.Wood : earth; // round the houses
    else if (wet > 0.72 && place !== 'fjell') surface = Surface.Mud;
    else if (ad < half + 0.8 && !tarmac && place !== 'fjell' && !trodden) surface = edgeSurface;
    else surface = byte(1) > 0.45 ? inForest : offRoad;
    if (ad >= half + .15 && later?.drawn?.verge) surface = later.drawn.verge(x, out.y, z, surface);
    out.surface = surface; return out;
  };
  if (stage.spec.arena) return new ArenaGround({ height, sample }, SETS[stage.spec.arena]);
  const sea = seaside(stage.spec); return sea ? afloat({ height, sample }, sea) : { height, sample };
}
