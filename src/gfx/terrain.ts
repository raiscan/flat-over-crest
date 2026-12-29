import { TRACK_GLSL } from './fx/tracks.ts';
import { Surface, TILE_N, type RoadData, type StageData, type TerrainData } from '../contracts.ts';
import { clamp } from '../shared/mathx.ts';
import { boxVisible } from './frame.ts';
import type { Device, Mesh, Program, Tex } from './gl.ts';
import { HEAD } from './glsl.ts';
import { IDS_GLSL, type IdList } from './ids.ts';
import { compileSurface, type SurfaceDef, type SurfacePrograms } from './surface.ts';
import type { GroundLook } from './places.ts';

const N2 = TILE_N * TILE_N;
/** room in the table of tiles; the longest random stage (12 km) has about 3450, a lap of the island 6800 */
const MOST = 8192;
/** how far from the camera each level of detail reaches, metres */
const REACH = [34, 150, 720, 3200, 1e9];

/** shaders that need the ground's height at any place can use this: finest tile through a coarse lookup */
export const TERRAIN_GLSL = `
uniform highp sampler2DArray uTileH; uniform sampler2DArray uTileS; uniform sampler2DArray uTileM; uniform sampler2D uTileInfo;
/* four tiles lie in every layer: long stages have more than the 2048 layers most cards allow */
ivec3 tileCell(ivec2 c, int tile) { return ivec3(c.x + (tile & 1) * ${TILE_N}, c.y + ((tile >> 1) & 1) * ${TILE_N}, tile >> 2); }
vec3 tileUV(vec2 grid, int tile) { return vec3((grid.x + 1.5 + float((tile & 1) * ${TILE_N})) / ${2 * TILE_N}.0, (grid.y + 1.5 + float(((tile >> 1) & 1) * ${TILE_N})) / ${2 * TILE_N}.0, float(tile >> 2)); }
`;

export const terrainSurface = (look: GroundLook): SurfaceDef => ({
  name: 'terrain', varyings: ['vec2 vGrid', 'flat float vLayer', 'flat vec4 vParent', 'float vMorph'],
  defines: { LAYERS: look.layers.length, ...look.defines },
  vertexHead: `${IDS_GLSL}${TERRAIN_GLSL}\nlayout(location = 0) in vec2 aPosition; uniform vec2 uLod[5]; uniform vec2 uLodCam;`,
  vertex: TERRAIN_VERTEX, surfaceHead: `${TERRAIN_GLSL}${groundHead(look)}`, surface: groundSurface(look.layers.length),
});

export class Terrain {
  readonly tiles: number;
  /** per tile: level, world corner */
  private level: Uint8Array; private x0: Float32Array; private z0: Float32Array; private cell: Float32Array;
  private child: Int32Array; private lo: Float32Array; private hi: Float32Array; private roots: number[] = [];
  readonly heights: Tex; readonly shape: Tex; readonly mask: Tex; readonly info: Tex;
  private block: Mesh;
  private programs: SurfacePrograms;
  private selected = new Uint32Array(16384); private count = 0;
  private lookup: Map<number, number>[] = [];
  lodCam: [number, number] = [0, 0];

  constructor(private g: Device, stage: StageData, private look: GroundLook, layers: { color: Tex; normal: Tex }) {
    this.layers = layers;
    const t = stage.terrain, n = this.tiles = t.levels.reduce((a, l) => a + l.count, 0), sheets = Math.ceil(n / 4); if (n > MOST) throw new Error(`Too much ground: ${n} tiles`);
    this.level = new Uint8Array(n); this.x0 = new Float32Array(n); this.z0 = new Float32Array(n); this.cell = new Float32Array(n);
    this.child = new Int32Array(n * 16).fill(-1); this.lo = new Float32Array(n * 16); this.hi = new Float32Array(n * 16);
    this.heights = g.texture({ kind: 'array', width: TILE_N * 2, height: TILE_N * 2, depth: sheets, format: 'rg32f', filter: 'nearest', name: 'tile heights' });
    this.shape = g.texture({ kind: 'array', width: TILE_N * 2, height: TILE_N * 2, depth: sheets, format: 'rgba16f', name: 'tile shape' });
    this.mask = g.texture({ kind: 'array', width: TILE_N * 2, height: TILE_N * 2, depth: sheets, format: 'rgba8', name: 'tile mask' });
    this.info = g.texture({ width: MOST, height: 2, format: 'rgba32f', filter: 'nearest', name: 'tile info' });
    this.load(t, stage.road, stage.spec.practice);
    this.block = this.makeBlock();
    this.programs = compileSurface(g, terrainSurface(look));
  }
  private layers: { color: Tex; normal: Tex };

  private key(ix: number, iz: number) { return (ix + 32768) * 65536 + (iz + 32768); }

  private load(t: TerrainData, road: RoadData, practice = false) {
    let tile = 0;
    const g = this.g, info = new Float32Array(MOST * 2 * 4), h2 = new Float32Array(N2 * 2), shape = new Float16Array(N2 * 4), bytes = new Uint16Array(shape.buffer);
    const first: number[] = [];
    for (const L of t.levels) { first[L.level] = tile; const map = new Map<number, number>(); for (let i = 0; i < L.count; i++) map.set(this.key(L.ix[i], L.iz[i]), tile + i); this.lookup[L.level] = map; tile += L.count; }
    tile = 0;
    for (const L of t.levels) {
      const span = L.cell * 64, parents = this.lookup[L.level + 1];
      for (let i = 0; i < L.count; i++, tile++) {
        const ix = L.ix[i], iz = L.iz[i], at = i * N2, H = L.height, C = L.coarse, k = 0.5 / L.cell;
        this.level[tile] = L.level; this.x0[tile] = ix * span; this.z0[tile] = iz * span; this.cell[tile] = L.cell;
        for (let j = 0, o = 0; j < TILE_N; j++) for (let a = 0; a < TILE_N; a++, o++) {
          h2[o * 2] = H[at + o]; h2[o * 2 + 1] = C[at + o];
          const l = a > 0 ? o - 1 : o, r = a < TILE_N - 1 ? o + 1 : o, u = j > 0 ? o - TILE_N : o, d = j < TILE_N - 1 ? o + TILE_N : o;
          const w = a > 0 && a < TILE_N - 1 ? k : 2 * k, v = j > 0 && j < TILE_N - 1 ? k : 2 * k;
          shape[o * 4] = (H[at + l] - H[at + r]) * w; shape[o * 4 + 1] = (H[at + u] - H[at + d]) * v;
          const dd = L.d[at + o]; shape[o * 4 + 2] = dd;
          const q = clamp(L.s[at + o] - road.s0, 0, road.count - 1.001), q0 = Math.floor(q), side = dd > 0 ? road.halfR : road.halfL; shape[o * 4 + 3] = Math.abs(dd) - (side[q0] + (side[q0 + 1] - side[q0]) * (q - q0)); // between two metres, or a painted edge turns into stairs
          if (practice && road.surface[q0] === Surface.Snow) shape[o * 4 + 3] = 4; // leave the snow bare, without a layer of tar over it
        }
        const to = { x: (tile & 1) * TILE_N, y: ((tile >> 1) & 1) * TILE_N, z: tile >> 2, width: TILE_N, height: TILE_N }; g.upload(this.heights, h2, to); g.upload(this.shape, bytes, to); g.upload(this.mask, L.mask.subarray(at * 4, (at + N2) * 4), to);
        const p = parents?.get(this.key(Math.floor(ix / 4), Math.floor(iz / 4))) ?? -1, px = ((ix % 4) + 4) % 4, pz = ((iz % 4) + 4) % 4;
        info.set([ix * span, iz * span, L.cell, L.level], tile * 4); info.set([p, px * 16, pz * 16, 0], (MOST + tile) * 4);
        if (p >= 0) this.child[p * 16 + pz * 4 + px] = tile; else this.roots.push(tile);
        for (let b = 0; b < 16; b++) {
          const bx = (b & 3) * 16 + 1, bz = (b >> 2) * 16 + 1; let lo = 1e9, hi = -1e9;
          for (let j = bz; j <= bz + 16; j++) for (let a = bx; a <= bx + 16; a++) { const y = H[at + j * TILE_N + a], c = C[at + j * TILE_N + a]; if (y < lo) lo = y; if (y > hi) hi = y; if (c < lo) lo = c; if (c > hi) hi = c; }
          this.lo[tile * 16 + b] = lo; this.hi[tile * 16 + b] = hi;
        }
      }
    }
    g.upload(this.info, info);
  }

  private makeBlock(): Mesh {
    const v = new Float32Array(17 * 17 * 2), idx = new Uint16Array(16 * 16 * 6);
    for (let j = 0, o = 0; j < 17; j++) for (let i = 0; i < 17; i++) { v[o++] = i; v[o++] = j; }
    for (let j = 0, o = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const a = j * 17 + i, b = a + 1, c = a + 17, d = c + 1; idx[o++] = a; idx[o++] = c; idx[o++] = d; idx[o++] = a; idx[o++] = d; idx[o++] = b; }
    return this.g.mesh({ data: [{ bytes: v, stride: 8, attributes: [{ name: 'position', loc: 0, size: 2, type: 'f32', offset: 0 }] }], index: idx });
  }

  /** choose the level of detail for every piece of ground round the camera */
  select(x: number, z: number) {
    this.lodCam[0] = x; this.lodCam[1] = z; this.count = 0;
    for (const r of this.roots) this.visit(r, x, z);
  }
  private visit(tile: number, x: number, z: number) {
    const lv = this.level[tile], c = this.cell[tile] * 16, reach = lv > 0 ? REACH[lv - 1] : 0;
    for (let b = 0; b < 16; b++) {
      const kid = this.child[tile * 16 + b];
      if (kid >= 0) {
        const bx = this.x0[tile] + (b & 3) * c, bz = this.z0[tile] + (b >> 2) * c, dx = Math.max(bx - x, 0, x - bx - c), dz = Math.max(bz - z, 0, z - bz - c);
        if (dx * dx + dz * dz < reach * reach) { this.visit(kid, x, z); continue; }
      }
      if (this.count < this.selected.length) this.selected[this.count++] = tile * 16 + b;
    }
  }
  /** those of the selected pieces that a view can see; returns how many were added to the list */
  list(ids: IdList, planes: Float64Array, planeCount: number, cam: ArrayLike<number>, maxDistance = 1e9): number {
    const from = ids.mark, [cx, cy, cz] = [cam[0], cam[1], cam[2]];
    for (let i = 0; i < this.count; i++) {
      const id = this.selected[i], tile = id >> 4, b = id & 15, c = this.cell[tile] * 16, x = this.x0[tile] + (b & 3) * c - cx, z = this.z0[tile] + (b >> 2) * c - cz;
      if (maxDistance < 1e8) { const dx = Math.max(x, 0, -x - c), dz = Math.max(z, 0, -z - c); if (dx * dx + dz * dz > maxDistance * maxDistance) continue; }
      if (boxVisible(planes, planeCount, x, this.lo[id] - cy, z, x + c, this.hi[id] - cy, z + c)) ids.push(id);
    }
    return ids.mark - from;
  }
  draw(pass: 'g' | 'shadow' | 'probe', ids: IdList, base: number, count: number, setup?: (p: Program) => void) {
    if (!count) return; const g = this.g, p = this.programs[pass].use();
    ids.bind(p, base); p.t('uTileH', this.heights).t('uTileInfo', this.info).f('uLodCam', this.lodCam[0], this.lodCam[1]).v('uLod', LODS);
    if (pass !== 'shadow') { p.t('uTileS', this.shape).t('uTileM', this.mask).t('uLayC', this.layers.color).t('uLayN', this.layers.normal).v('uTile', this.look.tileSizes); setup?.(p); }
    g.cull('back'); g.draw(this.block, count);
  }
  /** heights seen from above, one level at a time, for the world maps */
  drawFlat(level: number, bounds: [number, number, number, number]) {
    const g = this.g, first = this.level.indexOf(level); if (first < 0) return; let n = 0; while (first + n < this.tiles && this.level[first + n] === level) n++;
    flatProgram(g).use().t('uTileH', this.heights).t('uTileInfo', this.info).f('uMapB', ...bounds).i('uFirst', first); g.draw(this.block, n * 16);
  }
  /** finest tile over a point, for placing things: [tile index, level] or -1 */
  find(x: number, z: number): number { for (let lv = 0; lv < 5; lv++) { const s = 16 * 4 ** lv, t = this.lookup[lv]?.get(this.key(Math.floor(x / s), Math.floor(z / s))); if (t !== undefined) return t; } return -1; }
  corner(tile: number) { return { x: this.x0[tile], z: this.z0[tile], cell: this.cell[tile] }; }
  dispose() { for (const t of [this.heights, this.shape, this.mask, this.info]) this.g.freeTexture(t); this.g.freeMesh(this.block); }
}

const FLAT: { p: Program | null } = { p: null };
export const flatProgram = (g: Device): Program => FLAT.p ??= g.program('terrain:flat', `${HEAD}layout(location = 0) in vec2 aPosition; ${TERRAIN_GLSL} uniform vec4 uMapB; uniform int uFirst; out float vY;
void main() { int layer = uFirst + (gl_InstanceID >> 4), b = gl_InstanceID & 15; ivec2 g = ivec2(b & 3, b >> 2) * 16 + ivec2(aPosition); vec4 i = texelFetch(uTileInfo, ivec2(layer, 0), 0); vY = texelFetch(uTileH, tileCell(g + 1, layer), 0).r; gl_Position = vec4(((i.xy + vec2(g) * i.z - uMapB.xy) * uMapB.zw) * 2.0 - 1.0, 0.0, 1.0); }`, `${HEAD}in float vY; layout(location = 0) out vec4 o; void main() { o = vec4(vY, 0.0, 0.0, 1.0); }`);
const LODS = new Float32Array([REACH[0] * 0.62, REACH[0] * 0.97, REACH[1] * 0.66, REACH[1] * 0.97, REACH[2] * 0.66, REACH[2] * 0.97, REACH[3] * 0.66, REACH[3] * 0.97, 1e8, 2e8]);

const TERRAIN_VERTEX = `
  uint id = fetchId(gl_InstanceID); int layer = int(id >> 4u); ivec2 g = ivec2(id & 3u, (id >> 2u) & 3u) * 16 + ivec2(aPosition);
  vec4 info = texelFetch(uTileInfo, ivec2(layer, 0), 0);
  vec2 h = texelFetch(uTileH, tileCell(g + 1, layer), 0).rg, w = info.xy + vec2(g) * info.z;
  vec2 lod = uLod[int(info.w)]; float m = smoothstep(lod.x, lod.y, distance(w, uLodCam));
  rel = vec3(w.x, mix(h.x, h.y, m), w.y) - uCam.xyz; prevRel = rel + uCamDelta.xyz; normal = vec3(0.0, 1.0, 0.0);
  vGrid = vec2(g); vLayer = float(layer); vMorph = m; vParent = texelFetch(uTileInfo, ivec2(layer, 1), 0);
`;

function groundHead(look: GroundLook) {
  return `
uniform sampler2DArray uLayC, uLayN; uniform vec2 uTile[LAYERS]; // 1 / metres per repeat, normal strength
${TRACK_GLSL}
#ifndef SILT
#define SILT vec3(0.009, 0.013, 0.013) // what one sees in deep water
#endif
#ifndef GROOVE
#define GROOVE 0.018 // metres a tyre sinks in
#endif
struct Lay { vec3 c; float h; vec3 n; float r; float ao; };
/** one ground material without visible repeats: two shifted copies (shift.xy and shift.zw), mixed by slow noise f where they meet */
Lay layer(int i, vec2 xz, vec2 dx, vec2 dz, vec4 shift, float f) {
  float k = uTile[i].x, q = float(i); vec2 uv = xz * k; dx *= k; dz *= k; vec4 c, n;
  if (f < 0.22 || f > 0.78) { vec3 at = vec3(uv + (f < 0.5 ? shift.xy : shift.zw), q); c = textureGrad(uLayC, at, dx, dz); n = textureGrad(uLayN, at, dx, dz); }
  else {
    vec3 a = vec3(uv + shift.xy, q), b = vec3(uv + shift.zw, q); vec4 ca = textureGrad(uLayC, a, dx, dz), cb = textureGrad(uLayC, b, dx, dz);
    float t = smoothstep(0.34, 0.66, f + 0.3 * (cb.a - ca.a) * smoothstep(0.22, 0.36, f) * smoothstep(0.78, 0.64, f));
    c = mix(ca, cb, t); n = mix(textureGrad(uLayN, a, dx, dz), textureGrad(uLayN, b, dx, dz), t);
  }
  Lay o; o.c = c.rgb; o.h = c.a; vec2 xy = (n.xy * 2.0 - 1.0) * uTile[i].y; o.n = vec3(xy, sqrt(max(0.05, 1.0 - dot(xy, xy)))); o.r = n.z; o.ao = n.w; return o;
}
${look.head ?? ''}
`;
}

/** Shared by every place: works out how much of each layer there is, then lets the taller stones win. */
/** The layers are written out one by one: in a loop the arrays would live in slow memory. */
const groundSurface = (layers: number) => { const each = (f: (i: number) => string) => Array.from({ length: layers }, (_, i) => `  ${f(i)}\n`).join(''); return `
  vec3 uvl = tileUV(vGrid, int(vLayer)); vec4 shape = texture(uTileS, uvl), mask = texture(uTileM, uvl); vec2 slopeXZ = shape.xy;
  if (vMorph > 0.0 && vParent.x >= 0.0) { vec4 ps = texture(uTileS, tileUV(vParent.yz + vGrid * 0.25, int(vParent.x))); slopeXZ = mix(slopeXZ, ps.xy, vMorph); }
  vec3 N = normalize(vec3(slopeXZ.x, 1.0, slopeXZ.y)); vec3 world = s.rel + uCam.xyz; vec2 xz = world.xz, dx = dFdx(xz) * 0.6, dz = dFdy(xz) * 0.6; // a little sharper than one sample per pixel: the frames before fill in the rest
  float dist = length(s.rel), d = shape.z, e = shape.w, wetMask = mask.r, canopy = mask.g, rocky = mask.b, growth = mask.a;
  float n1 = vnoise(xz * 0.31), n2 = fbm2(xz * 1.7), n3 = vnoise(xz * 0.043 + 9.0), pick = vnoise(xz * 0.23 + 31.0);
  // steep ground is read from the side: from above, a hand's breadth of the picture would cover a metre of it. Each pixel reads from one side only, chosen by dither where two meet
  float cliff = smoothstep(0.88, 0.70, N.y); vec2 P = xz, Px = dx, Py = dz; mat2 turn = mat2(1.0); vec3 T = normalize(vec3(1.0, 0.0, 0.0) - N * N.x), B = cross(N, T); // T is +x, B is -z: "up" in the pictures
  if (cliff > 0.0) {
    n1 = mix(n1, vnoise3(world * 0.31), cliff); n2 = mix(n2, vnoise3(world * 1.7) * 0.6 + vnoise3(world * 3.6 + 3.7) * 0.4, cliff);
    if (ign(gl_FragCoord.xy) < cliff) {
      vec3 px = dFdx(s.rel) * 0.6, py = dFdy(s.rel) * 0.6, up = normalize(vec3(0.0, 1.0, 0.0) - N * N.y), side = T; const vec2 F = vec2(1.0, -1.0);
      if (abs(N.x) - abs(N.z) > (ign(gl_FragCoord.yx + 47.0) - 0.5) * 0.24) { side = normalize(vec3(0.0, 0.0, 1.0) - N * N.z); P = world.zy * F; Px = px.zy * F; Py = py.zy * F; } else { P = world.xy * F; Px = px.xy * F; Py = py.xy * F; }
      turn = mat2(dot(side, T), dot(side, B), dot(up, T), dot(up, B));
    }
  }
  float w[LAYERS]; for (int i = 0; i < LAYERS; i++) w[i] = 0.0;
  float puddle = 0.0;
  groundWeights(w, puddle, d, e, wetMask, canopy, rocky, growth, N, xz, n1, n2, n3);
  #ifdef FROZEN
  wetMask = 0.0;
  #endif
  float f8 = pick * 8.0, pickA = floor(f8); vec4 shift = sin(vec4(3.0, 7.0, 3.0, 7.0) * vec4(pickA, pickA, pickA + 1.0, pickA + 1.0)) * 7.3; f8 -= pickA;
  float top = 0.0, dull = 0.0, all = 1e-4; const Lay NONE = Lay(vec3(0.0), 0.0, vec3(0.0), 0.0, 0.0);
${each(i => `Lay L${i} = NONE; if (w[${i}] > 0.015) { L${i} = layer(${i}, P, Px, Py, shift, f8); dull += L${i}.r * w[${i}]; all += w[${i}]; w[${i}] += L${i}.h * 0.55 * min(1.0, w[${i}] * 6.0); top = max(top, w[${i}]); }`)}
  vec3 c = vec3(0.0), n = vec3(0.0); float r = 0.0, ao = 0.0, sum = 0.0, height = 0.0, soft = 0.0;
${each(i => `if (w[${i}] > 0.015) { float k = max(0.0, w[${i}] - top + 0.22); k *= k; c += L${i}.c * k; n += L${i}.n * k; r += L${i}.r * k; ao += L${i}.ao * k; height += L${i}.h * k; sum += k;${i === 3 || i === 4 || i === 5 || i === 7 ? ' soft += k;' : ''} }`)}
  n.xy = turn * n.xy;
  soft /= sum; c /= sum; n = normalize(n); r = mix(r / sum, dull / all, 0.8); ao /= sum; height /= sum; // stones have borders, shine has none
  c *= 0.82 + 0.36 * mix(n3, n1, 0.35);
  #ifdef PAINT
  groundPaint(c, r, d, e, world, N, n1, n2, n3, dist);
  #endif
  // where tyres have been: pressed grooves, stones thrown aside, rubber on the tarmac, a line wiped dry
  vec4 mark = vec4(0.0); vec2 rut = vec2(0.0);
  #ifdef PASS_G
  if (uTrack.w > 0.0 && dist < 70.0) {
    mark = trackAt(xz) * smoothstep(70.0, 45.0, dist);
    #ifdef TARMAC
    c *= 1.0 - 0.55 * mark.r; r = mix(r, 0.62, mark.r * 0.6);
    #else
    const float E = 0.0469; float reach = max(E, dist * 0.004); vec4 mx = trackAt(xz + vec2(reach, 0.0)), mz = trackAt(xz + vec2(0.0, reach)); rut = clamp(GROOVE / reach * vec2((mx.r - mark.r) - 0.6 * (mx.a - mark.a), (mz.r - mark.r) - 0.6 * (mz.a - mark.a)), vec2(-1.1), vec2(1.1));
    #ifdef SNOWY
    c = mix(c, c * vec3(0.74, 0.82, 0.92), mark.r * 0.8); r = mix(r, 0.42, mark.r * 0.7); c = mix(c, vec3(0.80, 0.84, 0.88), mark.a * 0.6);
    #else
    c *= 1.0 - 0.36 * mark.r - 0.12 * mark.b; c *= 1.0 + 0.22 * mark.a; r = mix(r, r * 0.86, mark.r);
    #endif
    #endif
  }
  #endif
  // damp ground: darker, shinier; then standing water, flat and mirror-like
  float damp = saturate(uWeather.x * (0.55 + 0.6 * n1) + wetMask * 0.9) * (1.0 - 0.35 * mark.g);
  float porous = saturate(r * 1.6 - 0.5); 
  #ifdef TARMAC
  c *= mix(1.0, mix(mix(0.72, 0.42, porous), 0.74, soft), damp); // grass is leaves: water darkens them less than earth or tar
  #else
  c *= mix(1.0, mix(0.72, 0.42, porous), damp);
  #endif
  #ifdef TARMAC
  r = mix(r, r * mix(0.55, 0.22, damp), damp); // a film of water fills the grain: under real rain the road is a rough mirror
  #else
  r = mix(r, r * mix(0.74, 0.56, damp), damp); // every wet stone shines, but each in another direction: the road as a whole stays dull until water stands on it
  #endif
  r = mix(r, max(r, 0.70), max(soft, smoothstep(0.02, 0.12, 1.0 - N.y))); // wet plants scatter light, only stone and mud shine; broken rock on a bank does not shine like a slab
  float fade = 1.0 / (1.0 + dist * dist * 0.0004);
  vec3 bumpy = normalize(T * n.x * fade + B * n.y * fade + N * n.z + vec3(rut.x, 0.0, rut.y));
  float level = puddle - (height - 0.45) * 0.22 * (1.0 - smoothstep(0.1, 0.5, puddle)); float water = smoothstep(-0.02, 0.04, level), film = smoothstep(-0.9, 0.02, level) * (1.0 - 0.7 * mark.g);
  c = mix(c, c * 0.62, film * (1.0 - water)); r = mix(r, 0.16, film * 0.8);
  if (water > 0.0) {
    float depth = saturate(level * 1.6), lake = smoothstep(0.55, 0.90, level); c = mix(c, c * mix(0.55, 0.22, depth) + vec3(0.012, 0.010, 0.007) * depth, water); c = mix(c, SILT, lake);
    vec2 rip = vec2(0.0); groundRipples(rip, xz, dist);
    // open water: where the breeze touches it the small waves turn their faces to the eye and mirror the darker sky higher up; between lie calm, bright streaks
    float breeze = 0.0, t = uTime.x;
    if (lake > 0.0) { // ragged at the edges, or the gusts look like dunes. What is finer than the piece of water behind a pixel is left out: it would only glitter
      float deep = dist * dist * 0.0009 / max(-s.rel.y, 0.6);
      float gust = vnoise(xz * vec2(0.011, 0.034) + t * 0.012) * 0.50 + vnoise(xz * vec2(0.052, 0.13) - t * 0.03) * 0.26 + mix(0.5, vnoise(xz * vec2(0.23, 0.61) + t * 0.07), 1.0 / (1.0 + deep * deep * 0.6)) * 0.15 + mix(0.5, vnoise(xz * vec2(0.9, 2.3) - t * 0.16), 1.0 / (1.0 + deep * deep * 8.0)) * 0.09;
      breeze = smoothstep(0.43, 0.57, gust + (uWind.z - 0.35) * 0.25) * lake;
    }
    rip *= 1.0 + 1.6 * breeze; rip -= s.rel.xz / max(length(s.rel.xz), 1e-3) * lake * mix(0.006, 0.05 + 0.07 * uWind.z, breeze) * smoothstep(2.0, 25.0, dist);
    vec3 flatN = normalize(vec3(rip.x, 1.0, rip.y));
    bumpy = normalize(mix(bumpy, flatN, water)); r = mix(r, 0.035 + 0.07 * breeze, water); ao = mix(ao, 1.0, water);
    // where a stream tumbles down a slope it is no mirror: it breaks white over the stones (the generator marks such water as rock)
    float fall = smoothstep(0.55, 0.92, rocky) * smoothstep(0.996, 0.965, N.y) * water;
    if (fall > 0.0) {
      float run = vnoise(vec2(world.y * 4.2 + uTime.x * 5.0, (xz.x - xz.y) * 1.3)) * 0.42 + vnoise(xz * 4.6 + vec2(uTime.x * 1.4, 0.0)) * 0.33 + vnoise(vec2(world.y * 15.0 + uTime.x * 13.0, (xz.x - xz.y) * 7.0)) * 0.25, foam = smoothstep(0.38, 0.66, run);
      c = mix(c, mix(vec3(0.045, 0.050, 0.045), vec3(0.60, 0.64, 0.66), foam), fall); r = mix(r, 0.22 + 0.45 * foam, fall); bumpy = normalize(mix(bumpy, N + vec3(run - 0.5, 0.0, vnoise(xz * 5.3 + 9.0) - 0.5) * 0.9, fall));
    }
  }
  s.albedo = c; s.normal = bumpy; s.geo = N; s.rough = clamp(r, 0.03, 1.0); s.ao = ao; s.param = 0.0; s.model = MODEL_PLAIN; if (soft * (1.0 - water) > 0.5) { s.model = MODEL_CLOTH; s.param = 0.5; }
`; };
