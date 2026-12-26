import type { PropPlacement, StageData, Vec3 } from '../../contracts.ts';
import { fetchJSON } from '../../shared/files.ts';
import { sphereVisible } from '../frame.ts';
import type { Device, Program, Tex } from '../gl.ts';
import { FROM_VERTEX, GBUFFER_READ, HEAD, SURFACE } from '../glsl.ts';
import type { Drawable, Renderer } from '../renderer.ts';
import { bindShadow, compileSurface, type SurfacePrograms } from '../surface.ts';
import { VEIL_GLSL, type Veil, type VeilContext } from '../veil.ts';
import { HOUSES } from './houses.ts';

/**
 * Fairy lights. Every bulb of the place stands in one table: a drawing of a string is a first bulb and a count. What they throw on snow, needles
 * and cars is worked out per pixel in the lit picture: a tree in lights shines like a few rings of its crown, and on the tree itself the three
 * nearest bulbs count one by one, found through a small map of the crown. So thousands of bulbs cost no more than a few dozen lamps.
 */
interface Strings { [tree: string]: { height: number; pitch: number; bulbs: number[] } }
/** bulbs drawn together: a tree, the eaves of a house, a garland */
interface Strand { first: number; count: number; x: number; y: number; z: number; r: number }
export interface Lamp {
  x: number; y: number; z: number; /** height and foot of a crown in lights; 0 and the size of the flame for a single lamp */ h: number; r: number; reach: number; power: number; color: readonly [number, number, number];
  first: number; yaw: number; /** which map of nearest bulbs */ map: number; on: number;
}
export const WARM = [1, 0.55, 0.20] as const, CANDLE = [1, 0.47, 0.13] as const, RED = [1, 0.035, 0.02] as const, MIXED = [1, 0.40, 0.24] as const;

const WIDE = 1024, NEAR_W = 96, NEAR_H = 128, MOST = 128, REACH = 260, /** lights that move: a few lanterns, then sparks that fade, group by group */ FEW = 8, SPARKS = 160, GROUPS = 8;
/** what one bulb sends in every direction (light on a surface facing it = this / distance²) */
const BULB = 0.020;

const TONES = `
const vec3 TONE[6] = vec3[6](vec3(1.0, 0.60, 0.24), vec3(1.0, 0.03, 0.02), vec3(0.05, 0.75, 0.12), vec3(0.06, 0.20, 1.0), vec3(1.0, 0.42, 0.04), vec3(1.0, 0.16, 0.32));
uniform sampler2D uBulbs;
vec4 bulb(int i) { return texelFetch(uBulbs, ivec2(i & ${WIDE - 1}, i >> 10), 0); }
/** a slow breath, never a blink */
vec3 tone(float w) { return TONE[int(w)] * (1.0 + 0.10 * sin(uTime.x * 1.3 + fract(w) * 60.0)); }
const vec2 CORNER[6] = vec2[6](vec2(-1.0, -1.0), vec2(1.0, -1.0), vec2(1.0, 1.0), vec2(-1.0, -1.0), vec2(1.0, 1.0), vec2(-1.0, 1.0));
`;

const BULB_VERTEX = `${HEAD}${FROM_VERTEX}${VEIL_GLSL}${TONES}
uniform ivec2 uRun; uniform float uForce; out vec2 vAt; flat out vec4 vLight;
void main() {
  vec4 b = bulb(uRun.x + gl_InstanceID * uRun.y); vec3 rel = b.xyz - uCam.xyz; float w = -(uViewM * vec4(rel, 0.0)).z; vec2 k = CORNER[gl_VertexID]; vAt = k * 3.0; vLight = vec4(0.0); if (w < 0.1) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float px = w * length(uRay2.xyz) * 2.0 * uRes.w, size = max(0.013, px * 0.75); // far away a bulb is smaller than a pixel: it keeps its light, not its size
  vLight = vec4(tone(b.w) * fogThrough(fogDepth(rel)) * (uForce * float(uRun.y) / (6.2832 * size * size)), w);
  gl_Position = uVP * vec4(rel, 1.0); gl_Position.xy += k * size * 3.0 / (vec2(length(uRay1.xyz), length(uRay2.xyz))); }`;
const BULB_FRAGMENT = `${HEAD}${VEIL_GLSL}
in vec2 vAt; flat in vec4 vLight; layout(location = 0) out vec4 o;
void main() { float d = dot(vAt, vAt), k = exp(-0.5 * d) - 0.011; if (k <= 0.0) discard; k *= saturate((sceneW(gl_FragCoord.xy) - vLight.w + 0.20) / 0.14); /* a bulb just under the snow still shines through it */ o = vec4(vLight.rgb * k, 0.25 * k); }`;

const GLOW_VERTEX = `${HEAD}${FROM_VERTEX}${VEIL_GLSL}${TONES}
uniform sampler2D uLit; flat out vec4 vA; flat out vec4 vB; flat out vec4 vC; flat out vec4 vD;
void main() {
  int i = gl_InstanceID * 4; vA = texelFetch(uLit, ivec2(i, 0), 0); vB = texelFetch(uLit, ivec2(i + 1, 0), 0); vC = texelFetch(uLit, ivec2(i + 2, 0), 0); vD = texelFetch(uLit, ivec2(i + 3, 0), 0);
  vec2 k = CORNER[gl_VertexID]; vec3 c = vA.xyz + vec3(0.0, vB.x * 0.42, 0.0); float d = length(c), R = vB.z;
  if (d < R * 1.05 + 0.3) { gl_Position = vec4(k, 0.5, 1.0); return; }
  vec3 f = c / d, r = normalize(cross(f, vec3(0.0, 1.0, 0.001))), u = cross(r, f); gl_Position = uVP * vec4(c + (r * k.x + u * k.y) * (R * d / sqrt(d * d - R * R)), 1.0);
}`;
const GLOW_FRAGMENT = `${HEAD}${VEIL_GLSL}${SURFACE}${GBUFFER_READ.replace('uniform sampler2D uG0, uG1, uDepth;', 'uniform sampler2D uG0, uG1;')}${TONES}
uniform sampler2D uCrowns; uniform vec4 uForce; flat in vec4 vA; flat in vec4 vB; flat in vec4 vC; flat in vec4 vD; layout(location = 0) out vec4 o;
/** what the player's car lets past on the way from a to b */
float pastCar(vec3 a, vec3 b) {
  if (uCarPos.w < 0.5) return 1.0; vec3 p = a - (uCarPos.xyz - uCam.xyz); if (dot(p, p) > 90.0) return 1.0;
  p = qinv(uCarQuat, p); vec3 e = qinv(uCarQuat, b - a); e += vec3(greaterThanEqual(e, vec3(0.0))) * 2e-4 - 1e-4; vec3 lo = vec3(-uMisc0.x, uMisc0.z, -uMisc0.y), hi = vec3(uMisc0.x, uMisc0.w, uMisc0.y), s = (lo - p) / e, t = (hi - p) / e, n = min(s, t), f = max(s, t);
  float through = max(0.0, min(min(f.x, min(f.y, f.z)), 1.0) - max(max3(n), 0.0)) * length(e); return exp(-1.7 * through);
}
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy); float z = texelFetch(uDepth, at, 0).r; vec3 ray = viewRay(gl_FragCoord.xy * uRes.zw); float len = length(ray), far = z > 0.0 ? linearDepth(z) * len : 1e5; vec3 d = ray / len, rel = d * far, sum = vec3(0.0);
  float h = vB.x, r = vB.y, reach = vB.z; vec3 mid = vA.xyz + vec3(0.0, h * 0.42, 0.0), p = rel - vA.xyz, from = rel - mid; float gone = dot(from, from) / (reach * reach);
  if (gone < 1.0) {
    Surf s = readSurf(at);
    if (s.model != MODEL_GLOW) {
      bool soft = s.model == MODEL_SNOW || s.model == MODEL_LEAF, shiny = s.model == MODEL_COAT || s.rough < 0.35; float wrap = soft ? 0.35 : 0.05, a = sq(max(s.rough, 0.10)), nv = max(dot(s.normal, -d), 0.05), dull = 0.0, gloss = 0.0; vec2 way = p.xz / max(length(p.xz), 1e-3);
      int rings = h > 0.0 ? 5 : 1;
      for (int i = 0; i < 5; i++) {
        if (i >= rings) break; float t = (float(i) + 0.5) / 5.0; vec3 l = h > 0.0 ? vec3(way.x * r * (1.02 - t) * 0.8, t * h, way.y * r * (1.02 - t) * 0.8) - p : -p; float share = h > 0.0 ? (1.1 - t) / 3.0 : 1.0, d2 = dot(l, l); l *= inversesqrt(max(d2, 1e-6));
        float nl = dot(s.normal, l), fall = share / (d2 + (h > 0.0 ? 0.35 : r * r)); dull += fall * saturate((nl + wrap) / (1.0 + wrap));
        if (shiny && nl > 0.0) { vec3 m = normalize(l - d); float wide = saturate(a + (h > 0.0 ? 0.10 : 0.03)); gloss += fall * nl * ggxD(saturate(dot(s.normal, m)), wide * wide) * ggxV(nv, nl, wide) * (0.045 + 0.955 * pow(1.0 - saturate(dot(-d, m)), 5.0)); }
      }
      vec3 light = vC.rgb * (vB.w * dull * mix(0.45, 1.0, s.ao)); sum = vC.rgb * vB.w * gloss;
      if (vD.z >= 0.0 && dot(p.xz, p.xz) < sq(r * 1.45) && p.y < h * 1.04) { // on the tree itself: the three nearest bulbs
        float c = cos(vD.x), k = sin(vD.x); vec2 q = vec2(c * p.x - k * p.z, k * p.x + c * p.z); ivec2 cell = ivec2(int(fract(atan(q.y, q.x) / (2.0 * PI)) * ${NEAR_W}.0), int(clamp(p.y / h, 0.0, 0.999) * ${NEAR_H}.0) + int(vD.z) * ${NEAR_H}); vec3 who = texelFetch(uCrowns, cell, 0).xyz;
        for (int i = 0; i < 3; i++) { vec4 b = bulb(int(vC.w) + int(i == 0 ? who.x : i == 1 ? who.y : who.z)); vec3 l = b.xyz - uCam.xyz - rel; float d2 = dot(l, l), edge = saturate(1.0 - d2 / 0.72); light += tone(b.w) * (uForce.x * vD.y * saturate((dot(s.normal, l) * inversesqrt(d2 + 1e-6) + 0.5) / 1.5) * edge * edge / (d2 + 0.006)); }
      }
      float shade = sq(1.0 - gone * gone) * pastCar(rel + s.normal * 0.06, vA.xyz + vec3(0.0, h * 0.25, 0.0)); sum = (sum + light * s.albedo / PI) * shade;
    }
  }
  // the frost in the air shines as well: light along the way to the surface, in one piece
  float b = dot(mid, d), off = dot(mid, mid) - b * b, core = sqrt(off + sq(r * 0.55 + 0.30)), halo = (atan((min(far, b + reach) - b) / core) + atan(b / core)) / core; sum += vC.rgb * (vB.w * uForce.y * max(halo, 0.0) * sq(saturate(1.0 - off / (reach * reach))));
  o = vec4(sum * fogThrough(fogDepth(d * min(far, max(b, 0.1)))) * vD.w, 0.0);
}`;

const probeSurface = {
  name: 'noel:bulb', passes: ['probe'] as ('probe')[], varyings: ['vec2 vAt', 'flat vec4 vLight'], common: TONES, vertexHead: 'uniform ivec2 uRun; uniform float uForce;', twoSided: true,
  vertex: `vec4 b = bulb(uRun.x + gl_InstanceID * uRun.y); rel = b.xyz - uCam.xyz; float d = length(rel), size = max(0.018, d * 0.0052); vec3 f = rel / max(d, 1e-3), r = normalize(cross(f, vec3(0.0, 1.0, 0.01))), u = cross(r, f); vec2 k = CORNER[gl_VertexID]; vAt = k; vLight = vec4(tone(b.w), min(uForce * float(uRun.y) / (PI * size * size) / 64.0, 0.99)); rel += (r * k.x + u * k.y) * size; prevRel = rel; normal = -f;`,
  surface: `if (dot(vAt, vAt) > 1.0) discard; s.model = MODEL_GLOW; s.albedo = vLight.rgb; s.param = vLight.a;`,
};

export class Lights implements Veil, Drawable {
  order = 2; /** for the sliders: light of a bulb, light in the air */ force: [number, number] = [BULB, 0.0011];
  readonly lamps: Lamp[] = []; private strands: Strand[] = []; private bulbs: Tex | null = null; private near: Tex | null = null; private data = new Float32Array(MOST * 16); private table: number[] = [];
  private bulbP: Program; private glowP: Program; private probeP: SurfacePrograms; private seen: { s: Strand; step: number }[][] = [];
  /** the lamps of this picture, four numbers four times each, the nearest first, and how many they are */ lit: Tex | null = null; shown = 0;
  private g: Device;
  constructor(private r: Renderer) {
    const g = this.g = r.g; this.bulbP = g.program('noel:bulbs', BULB_VERTEX, BULB_FRAGMENT); this.glowP = g.program('noel:glow', GLOW_VERTEX, GLOW_FRAGMENT); this.probeP = compileSurface(g, probeSurface);
  }

  private strand(points: [number, number, number][], tone: (i: number) => number) {
    if (!points.length) return -1; const first = this.table.length / 4; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    points.forEach(([x, y, z], i) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); this.table.push(x, y, z, tone(i) + (i * 0.618034 % 1) * 0.99); });
    this.strands.push({ first, count: points.length, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 }); return first;
  }
  lamp(x: number, y: number, z: number, power: number, reach: number, color: Lamp['color'], r = 0.12) { return this.lamps.push({ x, y, z, h: 0, r, reach, power, color, first: 0, yaw: 0, map: -1, on: 1 }) - 1; }

  /** everything that shines, from the stage; the answer: which lamp belongs to which placement */
  async load(stage: StageData): Promise<Map<PropPlacement, number>> {
    const strings = await fetchJSON<Strings>('noel/strings.json'), of = new Map<PropPlacement, number>(), maps: string[] = []; this.lamps.length = this.strands.length = this.table.length = 0;
    const trees = new Map<string, { kind: string; o: number; d: Float32Array }>(); for (const g of stage.scatter) if (strings[g.kind]) for (let i = 0; i < g.count; i++) trees.set(`${Math.round(g.data[i * 8] * 4)},${Math.round(g.data[i * 8 + 2] * 4)}`, { kind: g.kind, o: i * 8, d: g.data });
    const old = [0, 1, 4, 2, 3, 5]; // the order of colours on an old string: white, red, amber, green, blue, rose
    for (const p of stage.props) {
      const c = Math.cos(p.yaw), k = Math.sin(p.yaw), at = (x: number, y: number, z: number): [number, number, number] => [p.x + c * x + k * z, p.y + y, p.z - k * x + c * z], gay = p.n ?? 0;
      if (p.type === 'lit') {
        const t = trees.get(`${Math.round(p.x * 4)},${Math.round(p.z * 4)}`); if (!t) continue; const { d, o } = t, S = d[o + 4], cy = Math.cos(d[o + 3]), sy = Math.sin(d[o + 3]), s = strings[t.kind], big = t.kind === 'noel_tree', pts: [number, number, number][] = []; let wide = 0;
        for (let i = 0; i < s.bulbs.length; i += 3) { // as flora.ts turns and leans a plant
          let x = s.bulbs[i], y = s.bulbs[i + 1], z = s.bulbs[i + 2]; wide = Math.max(wide, Math.hypot(x, z)); [x, z] = [cy * x + sy * z, -sy * x + cy * z]; [y, z] = [y - z * d[o + 5], z + y * d[o + 5]]; [x, y] = [x - y * d[o + 6], y + x * d[o + 6]]; pts.push([d[o] + x * S, d[o + 1] + y * S, d[o + 2] + z * S]);
        }
        const first = this.strand(pts, i => gay ? old[i % 6] : 0); if (!maps.includes(t.kind)) maps.push(t.kind);
        of.set(p, this.lamps.push({ x: d[o], y: d[o + 1], z: d[o + 2], h: s.height * S, r: wide * S, reach: big ? 34 * S : 9 + s.height * S * 0.75, power: this.force[0] * pts.length * 0.62, color: gay ? MIXED : WARM, first, yaw: d[o + 3], map: maps.indexOf(t.kind), on: 1 }) - 1);
      } else if (p.type === 'glow') this.lamp(p.x, p.y, p.z, p.n ?? 1.5, 9, WARM, 0.4); // a lamp that belongs to something else
      else if (p.type === 'lantern') of.set(p, this.lamp(...at(0.34, 1.56, 0), 1.5, 9, CANDLE));
      else if (p.type === 'sleigh') { for (const s of [-1, 1]) this.lamp(...at(s * 0.70, 1.22, -0.94), 0.5, 6, CANDLE); }
      else if (p.type === 'stall') of.set(p, this.lamp(...at(0, 1.92, -0.95), 2.4, 9, WARM, 0.3));
      else if (p.type === 'church') { for (const s of [-1, 1]) this.lamp(...at(s * 1.15, 2.5, -9.75), 1.6, 9, CANDLE); for (const s of [-1, 1]) this.lamp(...at(s * 4.6, 2.4, 0), 2.6, 12, WARM, 1.6); this.lamp(...at(0, 9, -10.6), 1.2, 9, WARM, 0.8); }
      else if (p.type === 'chapel') { for (const s of [-1, 1]) { this.lamp(...at(s * 1.0, 2.2, -4.0), 1.3, 8, CANDLE); this.lamp(...at(s * 3.3, 1.9, 0), 2.2, 11, WARM, 1.4); } this.lamp(...at(0, 1.6, -6), 1.6, 9, WARM, 1); this.lamp(...at(0, 7.4, -3.9), 1.0, 8, WARM, 0.7); }
      else if (p.type === 'house') {
        const H = HOUSES[gay % 3], pts: [number, number, number][] = [], line = (a: [number, number, number], b: [number, number, number]) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.round(l / 0.27); for (let i = 0; i <= n; i++) { const t = i / n; pts.push(at(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 0.05 * Math.abs(Math.sin(t * l * 1.7)), a[2] + (b[2] - a[2]) * t)); } };
        const e = H.half + 0.55 + 0.10, g = H.long + 0.55 + 0.10, turn = (u: number, y: number, v: number): [number, number, number] => H.gable ? [u, y, v] : [v, y, -u]; // u = across the ridge, v = along it
        for (const s of H.gable ? [-1, 1] : [1]) line(turn(s * e, H.low - 0.06, -g), turn(s * e, H.low - 0.06, g)); for (const v of H.gable ? [-1] : [-1, 1]) for (const s of [-1, 1]) line(turn(s * e, H.low - 0.02, v * g), turn(0, H.ridge - 0.02, v * g));
        const old_ = ((p.seed ?? 0) >>> 3) % 4 === 0; this.strand(pts, i => old_ ? old[i % 6] : 0);
        this.lamp(...at(H.door + 0.80, 2.25, -H.d / 2 - 0.22), 1.1, 7, CANDLE); this.lamp(...at(0, 1.7, -H.d / 2 - 1.5), 2.6, 11, old_ ? MIXED : WARM, 1.4); for (const s of [-1, 1]) this.lamp(...at(s * (H.w / 2 + 1.2), 1.6, 0), 1.3, 9, WARM, 1.2);
      } else if (p.type === 'garland' && p.path) this.strand(hang(p.path, 0.30), i => gay ? old[i % 6] : 0);
    }
    const g = this.g, rows = 1 + Math.max(1, Math.ceil(this.table.length / 4 / WIDE)) /* the last row belongs to what moves */, all = new Float32Array(WIDE * rows * 4); all.set(this.table);
    this.lit = g.texture({ width: MOST * 4, height: 1, format: 'rgba32f', filter: 'nearest', name: 'noel lamps' });
    this.bulbs = g.texture({ width: WIDE, height: rows, format: 'rgba32f', filter: 'nearest', name: 'noel bulbs' }); g.upload(this.bulbs, all);
    this.near = g.texture({ width: NEAR_W, height: NEAR_H * Math.max(1, maps.length), format: 'rgba32f', filter: 'nearest', name: 'noel crowns' }); const n = new Float32Array(NEAR_W * NEAR_H * Math.max(1, maps.length) * 4); maps.forEach((m, i) => nearest(strings[m], n, i * NEAR_W * NEAR_H * 4)); g.upload(this.near, n);
    return of;
  }
  dispose() { this.lamps.length = this.strands.length = this.seen.length = 0; this.g.freeTexture(this.bulbs); this.g.freeTexture(this.near); this.g.freeTexture(this.lit); this.bulbs = this.near = this.lit = null; }

  private moving = 0; private trailing = false; private row = new Float32Array(WIDE * 4);
  /** lights in the air: x, y, z, colour of a few, and where the i-th spark is (null = none) */
  trail(few: number[], spark: ((i: number) => Vec3) | null) {
    this.moving = Math.min(FEW, few.length / 4); this.trailing = !!spark; if (!this.bulbs || !this.moving && !spark) return; const d = this.row; d.set(few.slice(0, FEW * 4));
    if (spark) for (let i = 0; i < SPARKS; i++) { const p = spark(i), o = (FEW + i) * 4; d[o] = p[0]; d[o + 1] = p[1]; d[o + 2] = p[2]; d[o + 3] = i * 0.618034 % 1 * 0.99; }
    this.g.upload(this.bulbs, d, { y: this.bulbs.height - 1, width: WIDE, height: 1 });
  }
  private list(out: { s: Strand; step: number }[], v: { planes: Float64Array; planeCount: number; pos: ArrayLike<number> }, most: number, zoom: number) {
    out.length = 0; for (const s of this.strands) { const x = s.x - v.pos[0], y = s.y - v.pos[1], z = s.z - v.pos[2], d = Math.max(0, Math.hypot(x, y, z) - s.r) / zoom; if (d < most && sphereVisible(v.planes, v.planeCount, x, y, z, s.r)) out.push({ s, step: d < 70 ? 1 : d < 150 ? 2 : d < 320 ? 4 : 8 }); }
  }
  collect(kind: 'main' | 'shadow' | 'probe', index: number, v: { planes: Float64Array; planeCount: number; pos: ArrayLike<number>; zoom?: number }) { if (kind === 'main') this.list(this.seen[0] ??= [], v, 900, v.zoom ?? 1); else if (kind === 'probe') this.list(this.seen[1 + index] ??= [], v, 60, 1); }
  draw(a: VeilContext | 'g' | 'shadow' | 'probe', index = 0) {
    if (typeof a !== 'string') { this.shine(a); return; } const l = this.seen[1 + index]; if (a !== 'probe' || !l?.length || !this.bulbs) return;
    const g = this.g, p = this.probeP.probe.use().t('uBulbs', this.bulbs).f('uForce', this.force[0]); bindShadow(g, p, this.r.shadows.target.depth); g.cull('none'); for (const { s, step } of l) { p.i('uRun', s.first, step); g.drawEmpty(6, Math.floor(s.count / step)); }
  }
  private shine(c: VeilContext) {
    if (!this.bulbs || !this.near || !this.lit) return; const g = c.g, v = this.r.view, d = this.data, [cx, cy, cz] = v.pos; let n = 0;
    const near = this.lamps.map(l => { const x = l.x - cx, y = l.y - cy, z = l.z - cz; return { l, x, y, z, far: Math.hypot(x, y, z) / v.zoom }; }).filter(({ l, x, y, z, far }) => l.on > 0 && far < REACH && sphereVisible(v.planes, v.planeCount, x, y + l.h * 0.42, z, l.reach)).sort((a, b) => a.far - b.far).slice(0, MOST);
    for (const { l, x, y, z, far } of near) {
      const o = n++ * 16; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = 0; d[o + 4] = l.h; d[o + 5] = l.r; d[o + 6] = l.reach; d[o + 7] = l.power; d[o + 8] = l.color[0]; d[o + 9] = l.color[1]; d[o + 10] = l.color[2]; d[o + 11] = l.first; d[o + 12] = l.yaw; d[o + 13] = 1; d[o + 14] = far < 90 ? l.map : -1; d[o + 15] = l.on * Math.min(1, (REACH - far) / 50);
    }
    this.shown = n; if (n) { g.upload(this.lit, d.subarray(0, MOST * 16)); const p = this.glowP.use(); c.bind(p); p.t('uG0', c.solid[0]).t('uG1', c.solid[1]).t('uLit', this.lit).t('uBulbs', this.bulbs).t('uCrowns', this.near).f('uForce', this.force[0], this.force[1], 0, 0); g.drawEmpty(6, n); }
    const p = this.bulbP.use(); c.bind(p); p.t('uBulbs', this.bulbs).f('uForce', this.force[0]); for (const { s, step } of this.seen[0] ?? []) { p.i('uRun', s.first, step); g.drawEmpty(6, Math.floor(s.count / step)); }
    const row = (this.bulbs.height - 1) * WIDE; if (this.moving) { p.f('uForce', this.force[0] * 14).i('uRun', row, 1); g.drawEmpty(6, this.moving); } if (this.trailing) for (let i = 0; i < GROUPS; i++) { p.f('uForce', this.force[0] * 5 * (1 - i / GROUPS) ** 2).i('uRun', row + FEW + i * SPARKS / GROUPS, 1); g.drawEmpty(6, SPARKS / GROUPS); }
  }
}

/** points every so many metres along a rope that hangs between the corners of a path */
export function hang(path: number[], gap: number): [number, number, number][] {
  const out: [number, number, number][] = []; for (let i = 0; i + 5 < path.length; i += 3) { const [x, y, z, X, Y, Z] = path.slice(i, i + 6), l = Math.hypot(X - x, Y - y, Z - z), n = Math.max(1, Math.round(l / gap)); for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n; out.push([x + (X - x) * t, y + (Y - y) * t - l * 0.09 * 4 * t * (1 - t), z + (Z - z) * t]); } } return out;
}
/** for every spot of a crown (way round, height): its three nearest bulbs */
function nearest(s: Strings[string], out: Float32Array, at: number) {
  const n = s.bulbs.length / 3, turn = new Float32Array(n), wide = new Float32Array(n); for (let i = 0; i < n; i++) { turn[i] = Math.atan2(s.bulbs[i * 3 + 2], s.bulbs[i * 3]) / (2 * Math.PI); wide[i] = Math.hypot(s.bulbs[i * 3], s.bulbs[i * 3 + 2]) * 2 * Math.PI; }
  for (let j = 0; j < NEAR_H; j++) for (let i = 0; i < NEAR_W; i++) {
    const a = (i + 0.5) / NEAR_W, y = (j + 0.5) / NEAR_H * s.height; let d0 = 1e9, d1 = 1e9, d2 = 1e9, b0 = 0, b1 = 0, b2 = 0;
    for (let k = 0; k < n; k++) { const h = s.bulbs[k * 3 + 1] - y; if (h > 1.4 || h < -1.4) { if (d2 < 1.9) continue; } let t = a - turn[k]; t -= Math.round(t); const w = t * wide[k], d = w * w + h * h; if (d < d0) { d2 = d1; b2 = b1; d1 = d0; b1 = b0; d0 = d; b0 = k; } else if (d < d1) { d2 = d1; b2 = b1; d1 = d; b1 = k; } else if (d < d2) { d2 = d; b2 = k; } }
    const o = at + (j * NEAR_W + i) * 4; out[o] = b0; out[o + 1] = b1; out[o + 2] = b2;
  }
}
