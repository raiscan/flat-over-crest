import { cityKit } from './loosemarket.ts';
import type { Ground, PlaceId, StageData } from '../contracts.ts';
import { fetchImage, shut, together } from '../shared/files.ts';
import type { Fallen } from './fallen.ts';
import { FALLEN_GLSL, PETALS_GLSL } from './fallen.ts';
import { sphereVisible } from './frame.ts';
import { bring } from './folded.ts';
import type { Device, Mesh, Program, Tex } from './gl.ts';
import { loadGLB, mergeParts, uploadPart, type Part } from './glb.ts';
import { FULL_VERTEX, HEAD } from './glsl.ts';
import { IDS_GLSL, type IdList } from './ids.ts';
import { LAMP, Lanterns } from './lanterns.ts';
import type { Extra } from './place/index.ts';
import type { Renderer } from './renderer.ts';
import { bindShadow, compileSurface, type SurfaceDef } from './surface.ts';

/**
 * Things that stand in one place of the world only: houses, gates, lanterns, rails. The generator sets them down as props whose type begins with
 * `own:`; the models and the sheet they are painted from lie in assets/props/<place>*. Sixteen materials, one square each (art/place_sakura/sheet.py).
 */
export const OWN = 'own:';
/** pieces that are drawn out along a path, and what stands at its joints */
const POSTS: Record<string, [name: string, every: number]> = { rail: ['rail_post', 1], fence: ['fence_post', 1], bridge_rail: ['bridge_post', 2], stair: ['step', 1] };
const MOVES: Record<string, number> = { carp: 1, lamp_line: 2, cable: 3 };
/** how high the model of a wall is, and how far it leans back for every metre of height */ const WALL_TOP = 1.1, WALL_LEAN = 0.22;
/** where a thing gives off light: x y z in its own axes, reach, colour, how much, size of the flame's shade */
const WARM = [1, 0.50, 0.20], ROSE = [1, 0.33, 0.17], COOL = [0.80, 0.92, 1];
const LIGHTS: Record<string, { at: number[]; reach: number; color: number[]; much: number; size: number }[]> = {
  toro: [{ at: [0, 1.73, 0], reach: 6.5, color: WARM, much: 1.5, size: 0.3 }], yukimi: [{ at: [0, 0.58, 0], reach: 3.6, color: WARM, much: 0.6, size: 0.3 }],
  bonbori: [{ at: [0, 2, 0], reach: 8.5, color: [1, 0.55, 0.28], much: 2.4, size: 0.25 }], lamp_post: [{ at: [0.72, 2.6, 0], reach: 6.5, color: ROSE, much: 1.4, size: 0.25 }],
  lamp_line: [{ at: [-0.32, -0.75, 0], reach: 6, color: ROSE, much: 1.5, size: 0.8 }, { at: [0, -0.9, 0], reach: 6, color: WARM, much: 1.7, size: 0.8 }, { at: [0.32, -0.75, 0], reach: 6, color: ROSE, much: 1.5, size: 0.8 }],
  house_a: [{ at: [-1.6, 1.5, -4.3], reach: 8, color: WARM, much: 2.6, size: 1.2 }, { at: [2.3, 1.4, -3.9], reach: 6, color: WARM, much: 1.4, size: 0.8 }], house_b: [{ at: [0.6, 1.4, -4], reach: 8, color: WARM, much: 2.6, size: 1 }],
  shrine: [{ at: [0, 1.9, -1.9], reach: 6.5, color: WARM, much: 1.8, size: 0.8 }], vending: [{ at: [0, 1.3, -0.75], reach: 7, color: COOL, much: 2, size: 0.6 }],
};
/** the colours of a family of carp: father black, mother red, then the children */
const CARP = [[0.10, 0.11, 0.13], [0.90, 0.10, 0.07], [0.06, 0.22, 0.75], [0.10, 0.50, 0.22], [0.95, 0.42, 0.06], [0.52, 0.16, 0.55]];

const ROW = 64, TEXELS = 3, VIEWS = 12, LEVELS = 3, SQUARE = 512;

const surface: SurfaceDef = {
  name: 'own', varyings: ['vec2 vUV', 'vec3 vTint', 'flat vec4 vPaint', 'flat int vTile'],
  vertexHead: `${IDS_GLSL}
uniform sampler2D uSpots; uniform int uMove;
layout(location=0) in vec3 aPosition; layout(location=1) in vec3 aNormal; layout(location=3) in vec2 aUv; layout(location=4) in vec4 aColor;
vec3 turned(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s); }
/** a paper carp fills with wind: the head pulls at the ring, a wave runs down to the tail, and when the wind drops it sinks */
vec3 swim(vec3 q, float u, float size, float t, float seed) {
  float gust = 0.5 + 0.5 * sin(t * 0.63 + seed * 9.0) * sin(t * 0.29 + seed * 4.0), k = u * u * (1.4 - 0.4 * u), a = t * 4.1 - u * 6.2 + seed * 12.0;
  return q + vec3(-0.10 * k, -k * mix(0.62, 0.10, gust) + 0.055 * u * sin(a * 0.83 + 1.0), 0.105 * u * sin(a) + 0.06 * k * sin(t * 0.9 + seed * 5.0)) * size;
}
vec3 moved(vec3 q, vec3 p, vec4 size, float t, float seed) {
  if (uMove == 1) return swim(q, p.x, size.x, t, seed);
  if (uMove == 2) return q + vec3(0.0, 0.0, (0.05 + 0.10 * uWind.z) * -p.y * sin(t * 1.35 + p.x * 9.0 + seed * 20.0)); // the whole line swings a little, the lowest most
  return q;
}`,
  vertex: `
  uint id = fetchId(gl_InstanceID); ivec2 at = ivec2(int(id & ${ROW - 1}u) * ${TEXELS}, int(id >> 6u)); vec4 a = texelFetch(uSpots, at, 0), b = texelFetch(uSpots, at + ivec2(1, 0), 0), c = texelFetch(uSpots, at + ivec2(2, 0), 0);
  float yaw = uMove == 1 ? atan(-uWind.y, uWind.x) + 0.22 * sin(uTime.x * 0.41 + c.w * 7.0) : a.w, before = uMove == 1 ? atan(-uWind.y, uWind.x) + 0.22 * sin(uTime.w * 0.41 + c.w * 7.0) : a.w;
  vec3 q = aPosition * b.xyz; q.y += aPosition.x * b.w; vec3 base = a.xyz - uCam.xyz;
  rel = base + turned(moved(q, aPosition, b, uTime.x, c.w), yaw); prevRel = base + uCamDelta.xyz + turned(moved(q, aPosition, b, uTime.w, c.w), before);
  normal = turned(vec3((aNormal.x - aNormal.y * b.w / b.y) / b.x, aNormal.y / b.y, aNormal.z / b.z), yaw);
  vUV = aUv; vTint = aColor.rgb; vTile = int(aColor.a * 255.0 + 0.5); vPaint = c;`,
  surfaceHead: `${FALLEN_GLSL}${PETALS_GLSL}
uniform sampler2DArray uSheetC, uSheetN; uniform float uHomely;`,
  surface: `
  int m = vTile & 15, does = vTile >> 4; vec3 at = vec3(vUV, float(m)); vec4 col = texture(uSheetC, at), bump = texture(uSheetN, at);
  vec3 dx = dFdx(s.rel), dy = dFdy(s.rel); vec2 ux = dFdx(vUV), uy = dFdy(vUV), wx = dFdx(s.rel.xz), wy = dFdy(s.rel.xz); float dist = length(s.rel), px = max(max(abs(wx.x), abs(wy.x)), max(abs(wx.y), abs(wy.y)));
  vec3 ex = cross(dy, s.geo), ey = cross(s.geo, dx), T = ex * ux.x + ey * uy.x, B = ex * ux.y + ey * uy.y; float k = max(dot(T, T), dot(B, B)); vec2 n = bump.xy * 2.0 - 1.0;
  if (k > 1e-16) { k = inversesqrt(k); s.normal = normalize(T * (k * n.x) - B * (k * n.y) + s.geo * sqrt(max(0.05, 1.0 - dot(n, n)))); }
  s.albedo = col.rgb * vTint; s.rough = clamp(bump.b, 0.05, 1.0); vec3 world = s.rel + uCam.xyz;
  if (does == 1) { // paper and glass: by day pale, in the evening somebody is at home, though not in every room
    float home = m == 10 ? step(0.30, fract(vPaint.w * 7.31 + floor(vUV.x + 0.001) * 0.37 + dot(s.geo.xz, vec2(3.1, 5.7)))) * 0.75 : m == 15 ? 1.6 : 1.0; vec3 flame = m == 15 ? vec3(0.92, 0.98, 1.0) : m == 10 ? vec3(1.0, 0.62, 0.30) : vec3(1.0, 0.68, 0.40);
    if (bump.b > 0.5 && uHomely * home > 0.0) { s.model = MODEL_GLOW; s.albedo = saturate(col.rgb * vTint * flame); s.param = min(0.95, uHomely * home / 64.0); return; }
    if (bump.b > 0.5) { s.model = MODEL_CLOTH; s.param = 0.12; s.rough = m == 15 ? 0.12 : 0.8; if (m == 10) s.albedo *= 0.85; } else s.rough = 0.62; return;
  }
  if (does == 2) { s.albedo = vec3(0.90, 0.915, 0.92); s.rough = 0.035; s.param = 0.98; s.normal = s.geo; return; }
  if (m == 12) { s.albedo = mix(col.rgb, col.rgb * vPaint.rgb * 1.5, bump.b) * vTint; s.rough = 0.62; }
  if (does == 3) { s.model = MODEL_LEAF; s.param = m == 12 ? 0.55 : 0.4; return; }
  if (m == 6) s.albedo *= 0.62 + 0.76 * (vnoise(world.xz * 0.31 + world.y * 0.45) * 0.6 + vnoise(world.xz * 1.3 + world.y * 1.1) * 0.4); // no wall is one colour from end to end
  if (m == 11) { s.model = MODEL_CLOTH; s.param = 0.2; return; }
  if (m == 4) { s.model = MODEL_COAT; s.param = 0.10; }
  // what years in the damp leave on everything that lies flat
  float up = smoothstep(0.35, 0.9, s.geo.y), green = up * smoothstep(0.46, 0.66, vnoise(world.xz * 2.7 + world.y * 1.9) * 0.6 + vnoise(world.xz * 11.0) * 0.4) * (m == 5 || m == 6 ? 0.85 : m == 0 ? 0.35 : m == 14 ? 0.5 : 0.0);
  s.albedo = mix(s.albedo, vec3(0.062, 0.088, 0.024), green); s.rough = mix(s.rough, 0.95, green);
  float fell = fallenAt(world.xz, 1.0) * up * (0.25 + 0.75 * vnoise(world.xz * 1.6)); petalsOn(s.albedo, s.rough, world.xz + world.y, fell * 0.75, dist, px);
  float wet = uWeather.x; s.albedo *= 1.0 - 0.2 * wet; s.rough = mix(s.rough, s.rough * 0.6, wet);`,
};

export interface One { x: number; y: number; z: number; yaw: number; sx: number; sy: number; sz: number; rise: number; seed: number; r: number; g: number; b: number }
interface Batch { move: number; lods: Mesh[]; list: { id: number; x: number; y: number; z: number; r: number; square: number; next: number }[]; far: number; near: [number, number]; pick: Uint32Array[]; count: Int32Array; base: Int32Array; some: Int32Array; small: boolean }
interface Scene { batches: Batch[]; spots: Tex; color: Tex; bump: Tex }

/** a family of things: how they are painted, the name of its files, what moves and what gives off light, how bright its lamps are against middle grey, and where they stand */
export interface Kind { surface: SurfaceDef; file?: string; moves: Record<string, number>; lights: Record<string, readonly { at: number[]; reach: number; color: number[]; much: number; size: number }[]>; homely(r: Renderer): number; /** a crowded place: its things stand in squares (`square` says in which), only those of near squares are drawn one by one, and whoever draws the squares far away gets the plainest shape of each (`plain`) */ crowded?: { square(o: One): number }; pieces(stage: StageData): Map<string, One[]> }
const cube = (n: number) => ({ sx: n, sy: n, sz: n });
/** the props of a stage as single pieces, by the name of their model */
export function pieces(stage: StageData): Map<string, One[]> {
  const all = new Map<string, One[]>(), add = (name: string, o: Partial<One> & { x: number; y: number; z: number; yaw: number }) => { const list = all.get(name) ?? []; if (!list.length) all.set(name, list); list.push({ sx: 1, sy: 1, sz: 1, rise: 0, seed: 0, r: 1, g: 1, b: 1, ...o }); };
  for (const p of stage.props) {
    if (!p.type.startsWith(OWN)) continue; const name = p.type.slice(OWN.length), n = p.n ?? 1, seed = ((p.seed ?? 0) & 1023) / 1024, path = p.path;
    if (!path) { add(name, { x: p.x, y: p.y, z: p.z, yaw: p.yaw, ...cube(n), seed }); continue; }
    if (name === 'cable') { // the family hangs from it, the biggest first, and none too near the poles
      const [ax, ay, az, bx, by, bz] = path, long = Math.hypot(bx - ax, bz - az), k = Math.max(1, p.n ?? 0);
      for (let i = 0; i < (p.n ?? 0); i++) { const t = 0.16 + (0.66 * i) / Math.max(1, k - 1), c = CARP[i % CARP.length]; add('carp', { x: ax + (bx - ax) * t, y: ay + (by - ay) * t - (long / 14) * 4 * t * (1 - t) - 0.05, z: az + (bz - az) * t, yaw: 0, ...cube(3.7 * 0.86 ** i), seed: (seed + i * 0.29) % 1, r: c[0], g: c[1], b: c[2] }); }
    }
    const post = POSTS[name], last = path.length / 3 - 1;
    for (let i = 0; i <= last; i++) {
      const o = i * 3, k = i < last ? o : o - 3, dx = path[k + 3] - path[k], dy = path[k + 4] - path[k + 1], dz = path[k + 5] - path[k + 2], yaw = Math.atan2(-dz, dx), long = Math.hypot(dx, dz);
      if (post && (i % post[1] === 0 || i === last)) add(post[0], { x: path[o], y: path[o + 1], z: path[o + 2], yaw, seed });
      if (i < last && long > 0.05 && name !== 'stair') {
        // a wall leans back: where it grows, it slopes and turns a little, so that top and stones meet those of the next piece
        const wall = name === 'bank_wall', h0 = p.tall?.[i] ?? n, h1 = p.tall?.[i + 1] ?? n, h = wall ? (h0 + h1) / 2 : 1, grows = wall ? (h1 - h0) * WALL_TOP : 0;
        let open = 0; if (wall) for (const j of [i - 1, i + 1]) if (j >= 0 && j < last) { const ex = path[j * 3 + 3] - path[j * 3], ez = path[j * 3 + 5] - path[j * 3 + 2]; open = Math.max(open, (j > i ? 1 : -1) * (ex * dz - ez * dx) / (Math.hypot(ex, ez) * long) * WALL_LEAN * 0.6 * h); } // outside a bend the tops would part like the staves of a barrel
        add(name, { x: path[o] + dx / 2, y: path[o + 1] + dy / 2, z: path[o + 2] + dz / 2, yaw: yaw - Math.atan2(grows * WALL_LEAN, long), sx: long * (name === 'cable' || name === 'lamp_line' ? 1 : 1.004) + 2 * open, sy: name === 'cable' ? long / 14 : h, sz: h, rise: dy + grows, seed: (seed + i * 0.382) % 1 });
      }
    }
  }
  return all;
}

const OLD: Kind = { surface, moves: MOVES, lights: LIGHTS, homely: r => (r.air.windows ?? 0) * 0.18 / r.air.exposure, pieces };

export class Things implements Extra {
  private s: Scene | null = null; private programs: ReturnType<typeof compileSurface>; private cutter: Program; readonly lanterns: Lanterns; /** a crowded place: which squares are near, and the plainest shape of every thing, until somebody has taken them */ near: Uint8Array | null = null; plain: Map<string, { part: Part; list: One[]; size: number }> | null = null; fallen: Fallen | null = null; private homely = 0; private turn = 0;
  constructor(private r: Renderer, /** whose things they are, where another place has borrowed them */ private readonly from?: PlaceId, private readonly kind = OLD) {
    this.programs = compileSurface(r.g, kind.surface); this.lanterns = new Lanterns(r);
    this.cutter = r.g.program('own:cut', FULL_VERTEX, `${HEAD}out vec4 o; uniform sampler2D uSheet; uniform ivec2 uAt; void main() { o = texelFetch(uSheet, ivec2(gl_FragCoord.xy) + uAt, 0); }`);
  }
  /** a sheet of four by four squares as sixteen layers, so that each of them can repeat; `across`: so many squares side by side */
  cut(sheet: Tex, format: 'srgb8a' | 'rgba8', name: string, across = 4): Tex {
    const g = this.r.g, q = sheet.width / across, depth = across * Math.round(sheet.height / q), t = g.texture({ kind: 'array', width: q, height: q, depth, format, levels: 0, filter: 'mip', wrap: 'repeat', aniso: 8, name }), p = this.cutter; g.blend('none'); g.colorWrite(true);
    for (let i = 0; i < depth; i++) { const layer = g.target([t], null, { layer: i }); g.setTarget(layer); p.use().t('uSheet', sheet).i('uAt', (i % across) * q, Math.floor(i / across) * q); g.full(p); g.freeTarget(layer, false); }
    g.freeTexture(sheet); g.mips(t); return t;
  }

  async load(stage: StageData, _ground: Ground) {
    const turn = ++this.turn, g = this.r.g, place = this.kind.file ?? this.from ?? stage.spec.place, { moves, lights, crowded } = this.kind, all = this.kind.pieces(stage); this.lanterns.lamps = new Float32Array(0);
    if (!all.size) return;
    const [nodes, colors, bumps] = await together([place === 'medina' ? cityKit(stage) : loadGLB(`props/${place}.glb`), fetchImage(`props/${place}_col.webp`), bring([`props/${place}_nr.jpg`])], shut); if (turn !== this.turn) { shut(colors); shut(bumps); return; }
    const paint = g.texture({ width: colors.width, height: colors.height, format: 'srgb8a', name: 'own sheet' }); g.upload(paint, colors); const color = this.cut(paint, 'srgb8a', 'own colour'), bump = this.cut(bumps.make(g)[0], 'rgba8', 'own bumps'); shut(colors); shut(bumps);
    let total = 0; for (const list of all.values()) total += list.length; const rows = Math.ceil(total / ROW), data = new Float32Array(ROW * TEXELS * rows * 4), batches: Batch[] = [], lamps: number[] = [], homely = this.homely = this.kind.homely(this.r); let id = 0;
    for (const [name, list] of all) {
      const models = [0, 1, 2].map(q => nodes.find(n => n.name === `${name}/${q}`)).filter(n => !!n); if (!models.length) { console.warn(`No model for ${name}`); continue; }
      const p = models[0]!.parts, low = [1e9, 1e9, 1e9], high = [-1e9, -1e9, -1e9]; for (const q of p) for (let i = 0; i < q.position.length; i++) { const v = q.position[i], a = i % 3; if (v < low[a]) low[a] = v; if (v > high[a]) high[a] = v; }
      const mid = (low[1] + high[1]) / 2, R = Math.hypot(Math.max(-low[0], high[0]), (high[1] - low[1]) / 2, Math.max(-low[2], high[2])), entries: Batch['list'] = []; let big = 0;
      for (const o of list) {
        data.set([o.x, o.y, o.z, o.yaw, o.sx, o.sy, o.sz, o.rise, o.r, o.g, o.b, o.seed], id * TEXELS * 4); const size = R * Math.max(o.sx, o.sy, o.sz) + (moves[name] === 1 ? o.sx * 0.7 : 0) + Math.abs(o.rise) / 2; big = Math.max(big, size); entries.push({ id: id++, x: o.x, y: o.y + mid * o.sy, z: o.z, r: size, square: crowded?.square(o) ?? 0, next: 0 });
        if (homely) for (const l of lights[name] ?? []) { const c = Math.cos(o.yaw), q = Math.sin(o.yaw), x = l.at[0] * o.sx, z = l.at[2] * o.sz, k = homely * l.much; lamps.push(o.x + x * c + z * q, o.y + l.at[1] * o.sy, o.z + z * c - x * q, l.reach, l.color[0] * k, l.color[1] * k, l.color[2] * k, l.size); }
      }
      // The builder works down a street. Skip the whole run in a distant square, in the original draw order.
      if (crowded) for (let i = entries.length - 1; i >= 0; i--) {
        const o = entries[i]!, next = entries[i + 1]; o.next = next?.square === o.square ? next.next : i + 1;
      }
      if (crowded) (this.plain ??= new Map()).set(name, { part: mergeParts(models[models.length - 1]!.parts), list, size: R });
      batches.push({ move: moves[name] ?? 0, lods: models.map(m => uploadPart(g, m!.parts.length === 1 ? m!.parts[0] : mergeParts(m!.parts))), list: entries, far: 150 + 150 * big, near: crowded ? [9 + 6 * big, Math.min(60, 24 + 16 * big)] : [12 + 6 * big, 34 + 16 * big], pick: models.map(() => new Uint32Array(entries.length)), count: new Int32Array(VIEWS * LEVELS), base: new Int32Array(VIEWS * LEVELS), some: new Int32Array(LEVELS), small: big < 1.3 });
    }
    const spots = g.texture({ width: ROW * TEXELS, height: rows, format: 'rgba32f', filter: 'nearest', name: 'own places' }); g.upload(spots, data); this.s = { batches, spots, color, bump }; this.lanterns.lamps = Float32Array.from(lamps); if (lamps.length % LAMP) throw new Error('lamps');
  }
  unload() { this.turn++; this.fallen = this.near = this.plain = null; this.lanterns.lamps = new Float32Array(0); const s = this.s, g: Device = this.r.g; this.s = null; if (!s) return; for (const b of s.batches) b.lods.forEach(m => g.freeMesh(m)); g.freeTexture(s.spots); g.freeTexture(s.color); g.freeTexture(s.bump); }

  collect(kind: 'main' | 'shadow' | 'probe', index: number, view: { planes: Float64Array; planeCount: number; pos: ArrayLike<number> }, ids: IdList) {
    if (!this.s) return; const main = kind === 'main', slot = (main ? 0 : kind === 'shadow' ? 1 + index : 6 + index) * LEVELS, [cx, cy, cz] = [view.pos[0], view.pos[1], view.pos[2]], eye = this.r.view.pos, zoom = main ? Math.min(2, this.r.view.zoom) : 1;
    for (const b of this.s.batches) {
      b.count.fill(0, slot, slot + LEVELS); if (this.near && (kind === 'probe' || kind === 'shadow' && index > 0)) continue; if (kind === 'probe' && b.small || kind === 'shadow' && index > 1 && index < 4 && b.small) continue; b.some.fill(0); const far = main ? b.far * zoom : kind === 'probe' ? Math.min(400, b.far) : b.far;
      for (let i = 0; i < b.list.length;) {
        const o = b.list[i++]!; if (this.near && !this.near[o.square]) { i = o.next; continue; }
        const d = (o.x - eye[0]) ** 2 + (o.y - eye[1]) ** 2 + (o.z - eye[2]) ** 2; if (d > far * far || !sphereVisible(view.planes, view.planeCount, o.x - cx, o.y - cy, o.z - cz, o.r)) continue;
        const l0 = b.near[0] * zoom, l1 = b.near[1] * zoom, l = Math.min(b.lods.length - 1, (d < l0 * l0 ? 0 : d < l1 * l1 ? 1 : 2) + (main ? 0 : 1)); b.pick[l][b.some[l]++] = o.id;
      }
      for (let l = 0; l < b.lods.length; l++) { const n = b.some[l]; if (!n || !ids.room(n)) continue; b.base[slot + l] = ids.mark; b.count[slot + l] = n; for (let i = 0; i < n; i++) ids.push(b.pick[l][i]); }
    }
  }
  /** gives a program what the things are painted from */
  dress(p: Program) { const s = this.s; if (s) p.t('uSheetC', s.color).t('uSheetN', s.bump).f('uHomely', this.homely); }
  draw(pass: 'g' | 'shadow' | 'probe', index: number, ids: IdList) {
    const s = this.s; if (!s) return; const g = this.r.g, slot = (pass === 'g' ? 0 : pass === 'shadow' ? 1 + index : 6 + index) * LEVELS, p = this.programs[pass].use().t('uSpots', s.spots).t('uSheetC', s.color).t('uSheetN', s.bump).f('uHomely', this.homely);
    this.fallen?.bind(p); if (pass === 'probe') bindShadow(g, p, this.r.shadows.target.depth); g.cull('back');
    for (const b of s.batches) for (let l = 0; l < b.lods.length; l++) { const n = b.count[slot + l]; if (!n) continue; p.i('uMove', b.move); ids.bind(p, b.base[slot + l]); g.draw(b.lods[l], n); }
  }
}
