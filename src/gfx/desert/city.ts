import type { Ground, StageData } from '../../contracts.ts';
import { SET, SQUARE_SIDE } from '../../stage/place/earth.ts';
import { spawnWorker, fetchImage, shut, together } from '../../shared/files.ts';
import { bring } from '../folded.ts';
import { sphereVisible } from '../frame.ts';
import type { Mesh, Program, Tex } from '../gl.ts';
import { uploadPart, type Part } from '../glb.ts';
import { IDS_GLSL, type IdList } from '../ids.ts';
import type { Extra } from '../place/index.ts';
import type { Renderer } from '../renderer.ts';
import { bindShadow, compileSurface, type SurfaceDef, type SurfacePrograms } from '../surface.ts';
import { buildWalls, hash, type Wall, type Plot, type V3 } from './clay.ts';
import { Things, type Kind, type One } from '../things.ts';

/** the earth of the walls (EARTHS in src/stage/place/earth.ts), each as light as it is in the sun; no two walls quite alike */
const EARTH = `const vec3 CLAY[8] = vec3[8](vec3(0.53, 0.400, 0.245), vec3(0.45, 0.318, 0.185), vec3(0.42, 0.262, 0.130), vec3(0.44, 0.255, 0.172), vec3(0.355, 0.155, 0.086), vec3(0.255, 0.160, 0.096), vec3(0.64, 0.59, 0.50), vec3(0.19, 0.32, 0.50));
vec3 earth(int i, float seed) { vec3 c = CLAY[clamp(i, 0, 7)]; float g = dot(c, vec3(0.33)); return mix(vec3(g), c, 0.90 + 0.18 * fract(seed * 7.3)) * (0.88 + 0.24 * fract(seed * 13.7)); }
`;

const walls: SurfaceDef = {
  name: 'earth', varyings: ['vec2 vUV', 'vec3 vAt', 'vec4 vHow', 'vec4 vWhat', 'float vTop'],
  vertexHead: `layout(location = 0) in vec3 aPosition; layout(location = 1) in vec3 aNormal; layout(location = 3) in vec2 aUv; layout(location = 4) in vec4 aColor; layout(location = 5) in uvec4 aExtra; uniform vec4 uAt; /* where its zero lies */`,
  // colour: light it gets, lime up to (0.05 m), relief (which, and where its top is); extra: earth, hand, seed, height of the wall (0.08 m)
  vertex: `rel = uAt.xyz - uCam.xyz + aPosition; prevRel = rel + uCamDelta.xyz; normal = aNormal; vUV = aUv; vHow = aColor * 255.0; vWhat = vec4(aExtra); vTop = float(aExtra.w) * 0.08; vAt = aPosition + mod(uAt.xyz, 64.0);`,
  surfaceHead: `uniform sampler2DArray uWallC, uWallN; ${EARTH}`,
  surface: `
  float dist = length(s.rel), seed = vWhat.z / 255.0, light = vHow.x / 255.0, high = vUV.y, flat_ = smoothstep(0.55, 0.85, s.geo.y); int kind = int(vWhat.x + 0.5), hand = int(vWhat.y + 0.5) & 1; bool blue = (int(vWhat.y + 0.5) & 2) > 0;
  vec2 p = vUV + vec2(seed * 31.0, seed * 17.0), uv = p * vec2(0.5, -0.5);
  // the picture lies along the wall: which way it runs on the screen gives the bumps their direction
  vec3 dx = dFdx(s.rel), dy = dFdy(s.rel); vec2 ux = dFdx(uv), uy = dFdy(uv); float px = max(length(dx), length(dy)); vec3 ex = cross(dy, s.geo), ey = cross(s.geo, dx), T = ex * ux.x + ey * uy.x, B = ex * ux.y + ey * uy.y; float k = max(dot(T, T), dot(B, B));
  float wide = vnoise(p * 0.31), mid_ = vnoise(p * 0.9 + 7.0), fine = vnoise(p * 3.7 + 3.0), old = fract(seed * 5.1);
  vec3 one = vec3(uv, float(hand)), two = vec3(uv.yx * vec2(1.0, 1.0) + 0.37, 0.0); vec4 c1 = texture(uWallC, one), n1 = texture(uWallN, one); vec3 base = earth(kind, seed);
  // somebody has mended it: a field of younger plaster, a little lighter or darker, with an edge
  float mend = smoothstep(0.004, 0.030, wide * 0.65 + mid_ * 0.35 + (fine - 0.5) * 0.06 - 0.56 - 0.10 * (1.0 - old)); vec4 c2 = texture(uWallC, two), n2 = texture(uWallN, two); vec3 c = c1.rgb / 0.42 * base; c = mix(c, c2.rgb / 0.42 * base * mix(vec3(0.80, 0.78, 0.76), vec3(1.20, 1.18, 1.12), step(0.5, fract(seed * 23.0))), mend * 0.85); vec4 n = mix(n1, vec4(n2.y, n2.x, n2.zw), mend);
  // where the rain gets at it, at the foot, along the top and here and there, it has come off: there are the bricks
  float weak = 0.30 * smoothstep(0.95, 0.10, high) + 0.26 * smoothstep(1.1, 0.0, vTop - high) + 0.42 * smoothstep(0.50, 0.95, mid_ * 0.55 + vnoise(p * 0.47 + 31.0) * 0.45) + 0.20 * old - 0.22, thin = weak + (n1.b - 0.5) * 0.26 + (fine - 0.5) * 0.22, off_ = smoothstep(0.215, 0.250, thin) * (1.0 - flat_) * step(0.5, light + 0.35);
  if (off_ > 0.0) { vec3 q = vec3(uv * 1.0 + 0.21, 2.0); vec4 c3 = texture(uWallC, q), n3 = texture(uWallN, q); c = mix(c, c3.rgb / 0.40 * base * vec3(0.86, 0.80, 0.74), off_); n = mix(n, n3, off_); }
  float lip = smoothstep(0.165, 0.215, thin) * (1.0 - smoothstep(0.235, 0.275, thin)) * (1.0 - flat_); c *= 1.0 - 0.34 * lip;
  // a band of relief under the roof
  if (vHow.z < 200.0) { float top = vHow.w * 0.08, y = (top - high) / 0.62; if (y > 0.0 && y < 1.0) { vec3 q = vec3(uv.x * 0.8, (vHow.z + y) * 0.25, 3.0); vec4 c3 = textureGrad(uWallC, q, ux * 0.8, uy * 0.8), n3 = textureGrad(uWallN, q, ux * 0.8, uy * 0.8); c = c3.rgb / 0.40 * base; n = n3; light *= 0.55 + 0.45 * smoothstep(0.1, 0.7, n3.b); } }
  // lime from the foot up, brushed on every spring and washed off by every winter
  float lime = vHow.y * 0.05; if (lime > 0.0) { float edge = lime + (vnoise(vec2(p.x * 1.3, 2.0)) - 0.5) * 0.35 + (vnoise(vec2(p.x * 9.0, p.y * 2.0)) - 0.5) * 0.20, on = smoothstep(0.03, -0.03, high - edge) * (1.0 - 0.85 * off_) * (1.0 - 0.7 * smoothstep(0.58, 0.80, fine * 0.5 + mid_ * 0.5)) * (1.0 - flat_), wash = 0.82 + 0.30 * vnoise(vec2(p.x * 2.0, p.y * 14.0)); c = mix(c, (blue ? vec3(0.130, 0.270, 0.470) : vec3(0.66, 0.63, 0.56)) * wash * (0.55 + 0.45 * c1.g / 0.42), on * 0.90); }
  // years: bleached at the top, streaks below the edge, splashes and damp at the foot, dust on everything that lies flat
  c *= mix(0.90, 1.12, smoothstep(0.0, max(1.0, vTop), high)) * (0.86 + 0.28 * wide); float run = smoothstep(0.52, 0.82, vnoise(vec2(p.x * 2.1, p.y * 0.16)) * 0.7 + vnoise(vec2(p.x * 7.0, p.y * 0.4)) * 0.3) * smoothstep(2.6, 0.1, vTop - high) * (1.0 - flat_); c *= 1.0 - 0.38 * run;
  float damp = smoothstep(0.62, 0.05, high + (vnoise(vec2(p.x * 0.8, 5.0)) - 0.5) * 0.55 + (fine - 0.5) * 0.18) * (1.0 - flat_); c = mix(c, c * vec3(0.52, 0.47, 0.43), damp); float splash = smoothstep(0.30, 0.02, high + (fine - 0.5) * 0.25) * (1.0 - flat_); c = mix(c, vec3(0.40, 0.275, 0.165), splash * 0.45);
  c = mix(c, vec3(0.50, 0.365, 0.225) * (0.80 + 0.4 * fine), flat_ * 0.62);
  // close by there is grit in it, and chopped straw
  float near = 1.0 - smoothstep(0.004, 0.014, px); vec2 nn = (n.xy * 2.0 - 1.0) * 1.15; if (near > 0.0) { vec4 g = texture(uWallN, vec3(uv * 3.7 + 0.13, 0.0)); nn += (g.xy * 2.0 - 1.0) * 0.80 * near; c *= 1.0 + near * 0.75 * (texture(uWallC, vec3(uv * 3.7 + 0.13, 0.0)).g / 0.42 - 1.0); }
  if (k > 1e-16) { k = inversesqrt(k); s.normal = normalize(T * (k * nn.x) - B * (k * nn.y) + s.geo); }
  light *= mix(0.80, 1.0, smoothstep(0.15, 0.55, n.b)); c *= 0.94 + 0.12 * smoothstep(0.2, 0.8, n.b); s.albedo = max(c, vec3(0.012)) * mix(0.62, 1.0, light); s.ao = light; s.rough = 0.95;`,
};

/** what the kit is painted with (art/place_medina/sheet.py): layers of its sheet; +16 gives off light, +32 lime round an opening, +48 thin, with holes */
const kit: SurfaceDef = {
  name: 'medina', varyings: ['vec2 vUV', 'vec3 vTint', 'flat vec4 vPaint', 'flat int vTile'],
  vertexHead: `${IDS_GLSL}
uniform sampler2D uSpots; uniform int uMove;
layout(location=0) in vec3 aPosition; layout(location=1) in vec3 aNormal; layout(location=3) in vec2 aUv; layout(location=4) in vec4 aColor;
vec3 turned(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s); }
/* what hangs moves a little in the evening air: 1 its lower end swings, 2 its middle breathes, 3 leaves nod at their tips */
vec3 moved(vec3 q, vec3 p, float t, float seed) {
  float w = 0.4 + uWind.z; if (uMove == 1) return q + vec3(0.0, 0.0, (0.030 * sin(t * 1.7 + q.x * 2.2 + seed * 20.0) + 0.016 * sin(t * 3.9 + q.x * 5.0 + seed * 9.0)) * w * -min(p.y, 0.0));
  if (uMove == 2) return q + vec3(0.0, (0.10 * sin(t * 1.3 + seed * 20.0 + p.z * 3.0) + 0.05 * sin(t * 2.9 + p.x * 7.0 + seed * 8.0)) * w * (1.0 - 4.0 * p.x * p.x), 0.0);
  if (uMove == 3) { float up = smoothstep(1.0, 9.0, p.y), out_ = length(p.xz) * 0.25; return q + vec3(sin(t * 0.9 + seed * 20.0) * 0.10 * up, sin(t * 1.9 + p.x * 1.7 + p.z * 2.3 + seed * 11.0) * 0.12 * out_, cos(t * 0.8 + seed * 13.0) * 0.08 * up) * w; }
  return q;
}`,
  vertex: `
  uint id = fetchId(gl_InstanceID); ivec2 at = ivec2(int(id & 63u) * 3, int(id >> 6u)); vec4 a = texelFetch(uSpots, at, 0), b = texelFetch(uSpots, at + ivec2(1, 0), 0), c = texelFetch(uSpots, at + ivec2(2, 0), 0);
  vec3 q = aPosition * b.xyz, base = a.xyz - uCam.xyz; rel = base + turned(moved(q, aPosition, uTime.x, c.w), a.w); prevRel = base + uCamDelta.xyz + turned(moved(q, aPosition, uTime.w, c.w), a.w);
  normal = turned(aNormal / max(abs(b.xyz), vec3(1e-3)), a.w); vUV = aUv; vTint = aColor.rgb; vTile = int(aColor.a * 255.0 + 0.5); vPaint = c;`,
  surfaceHead: `uniform sampler2DArray uSheetC, uSheetN; uniform float uHomely; ${EARTH}
const vec3 DYE[12] = vec3[12](vec3(0.200, 0.120, 0.070), vec3(0.040, 0.165, 0.420), vec3(0.045, 0.300, 0.300), vec3(0.050, 0.200, 0.085), vec3(0.370, 0.046, 0.026), vec3(0.460, 0.235, 0.040), vec3(0.035, 0.052, 0.190), vec3(0.560, 0.490, 0.370), vec3(0.700, 0.060, 0.270), vec3(0.760, 0.215, 0.030), vec3(0.300, 0.050, 0.360), vec3(0.700, 0.380, 0.030));`,
  surface: `
  int m = vTile & 15, does = vTile >> 4; vec3 at = vec3(vUV, float(m)); vec4 col = texture(uSheetC, at), bump = texture(uSheetN, at); if (does == 3 && m > 12 && col.a < 0.45) discard;
  vec3 dx = dFdx(s.rel), dy = dFdy(s.rel); vec2 ux = dFdx(vUV), uy = dFdy(vUV); vec3 ex = cross(dy, s.geo), ey = cross(s.geo, dx), T = ex * ux.x + ey * uy.x, B = ex * ux.y + ey * uy.y; float k = max(dot(T, T), dot(B, B)); vec2 n = bump.xy * 2.0 - 1.0;
  if (k > 1e-16) { k = inversesqrt(k); s.normal = normalize(T * (k * n.x) - B * (k * n.y) + s.geo * sqrt(max(0.05, 1.0 - dot(n, n)))); }
  vec3 paint = DYE[clamp(int(vPaint.x + 0.5), 0, 11)] * (0.80 + 0.40 * vPaint.w); vec3 world = s.rel + uCam.xyz; float worn = vnoise(world.xz * 1.7 + world.y * 1.3) * 0.5 + vnoise(world.xz * 5.1 + world.y * 4.3) * 0.5, light = max(vTint.r, max(vTint.g, vTint.b)); s.ao = clamp(light, 0.15, 1.0); s.rough = clamp(bump.b, 0.05, 1.0); s.albedo = col.rgb * vTint;
  if (does == 1) { float flame = m == 5 ? 1.0 : 0.30; s.model = MODEL_GLOW; s.albedo = saturate((m == 5 ? vec3(0.9) : col.rgb) * vTint); s.param = min(0.95, uHomely * flame / 64.0); return; }
  if (m == 0) { vec3 clay = earth(int(mod(vPaint.y + 0.5, 8.0)), vPaint.w); if (does == 2) { /* washed with lime where the house is (its earth counts on from 8), and the mud comes through where rain and shoulders rub it */ float on = step(7.5, vPaint.y) * smoothstep(0.34, 0.52, vnoise(world.xz * 3.1 + world.y * 2.3 + vPaint.w * 9.0) * 0.55 + vnoise(world.xz * 13.0 + world.y * 11.0) * 0.30 + 0.20 * bump.y); clay = mix(clay * mix(0.92, 1.20, fract(vPaint.w * 5.0)), vec3(0.60, 0.55, 0.455), on * 0.88); } s.albedo = col.rgb / 0.42 * clay * vTint; s.rough = 0.95; return; }
  if (m == 2 || m == 3) { s.albedo = mix(col.rgb, col.rgb / 0.56 * paint, bump.b) * vTint; s.rough = mix(0.82, 0.52, bump.b); if (does == 2) { s.albedo = paint * 0.55 * vTint; s.rough = 0.08; } return; }
  if (m == 9 || m == 8 || m == 14) { bool dyed = m != 8 || light < 1.001 && min(vTint.r, min(vTint.g, vTint.b)) > light - 0.02; if (dyed) s.albedo = mix(col.rgb, col.rgb / 0.60 * paint, bump.b) * vTint; s.rough = 0.88; }
  if (m >= 8 && m <= 12) { s.model = MODEL_CLOTH; s.param = 0.2; s.rough = 0.9; }
  if (m == 5) { s.param = 0.85; return; }
  if (does == 3) { s.model = MODEL_LEAF; s.param = m == 13 ? 0.45 : 0.55; s.rough = m == 13 ? 0.55 : 0.85; }
  if (m != 13 && m != 14) s.albedo = mix(s.albedo, vec3(0.46, 0.335, 0.21), 0.30 * smoothstep(0.35, 0.95, s.geo.y) * worn); // dust`,
  shadow: `int m = vTile & 15; if (vTile >> 4 == 3 && m > 12 && texture(uSheetC, vec3(vUV, float(m))).a < 0.45) discard;`,
};

/** the same things far away, all of one square in one shape: what else says a list of places says the corner itself (extra: paint, earth, seed) */
const afar: SurfaceDef = { ...kit, name: 'medina:afar',
  vertexHead: `layout(location=0) in vec3 aPosition; layout(location=1) in vec3 aNormal; layout(location=3) in vec2 aUv; layout(location=4) in vec4 aColor; layout(location=5) in uvec4 aExtra; uniform vec4 uAt;`,
  vertex: `rel = uAt.xyz - uCam.xyz + aPosition; prevRel = rel + uCamDelta.xyz; normal = aNormal; vUV = aUv; vTint = aColor.rgb; vTile = int(aColor.a * 255.0 + 0.5); vPaint = vec4(float(aExtra.x), float(aExtra.y), 0.0, float(aExtra.z) / 255.0);` };

/** the square of the town in which a place lies */
const squareOf = (x: number, z: number): number => (Math.floor(x / SQUARE_SIDE) + 128) * 256 + Math.floor(-z / SQUARE_SIDE) + 128;
const WARM = [1, 0.52, 0.20], IN_SHOP = { at: [-0.5, 1.6, 0.1], reach: 6, color: WARM, much: 1.6, size: 0.5 };
/** what of the kit moves, what gives off light, and how it is brought: lists of numbers instead of one thing after the other */
const MEDINA: Kind = {
  surface: kit, file: 'medina', crowded: { square: o => squareOf(o.x, o.z) }, homely: () => 1.35, moves: { rug_a: 1, rug_b: 1, rug_c: 1, lamp_hang: 1, sail: 2, sail_plain: 2, bunting: 1, palm_a: 3, palm_b: 3, dyed: 1 },
  lights: {
    lamp_wall: [{ at: [0, -0.35, -0.42], reach: 6, color: WARM, much: 1.7, size: 0.22 }], lamp_hang: [{ at: [0, -1.2, 0], reach: 9, color: WARM, much: 3.2, size: 0.3 }], shop: [IN_SHOP], shop_pots: [IN_SHOP], shop_cloth: [IN_SHOP], beacon: [{ at: [0, 1.6, 0], reach: 16, color: WARM, much: 26, size: 1.2 }], door_open: [{ at: [0, 1.2, 0.5], reach: 4, color: WARM, much: 0.8, size: 0.5 }],
    stall: [{ at: [0.5, 1.8, -0.3], reach: 5, color: WARM, much: 1.2, size: 0.3 }], stall_spice: [{ at: [0, 1.85, -0.2], reach: 6, color: WARM, much: 1.7, size: 0.5 }], stall_tea: [{ at: [-0.5, 1.7, -0.2], reach: 5, color: WARM, much: 1.4, size: 0.3 }], stall_lamps: [{ at: [-0.6, 2.1, 0], reach: 8, color: WARM, much: 2.6, size: 0.7 }, { at: [0.7, 1.8, 0.2], reach: 8, color: [1, 0.45, 0.18], much: 2.2, size: 0.7 }], fire: [{ at: [0, 1.1, 0], reach: 9, color: [1, 0.40, 0.11], much: 3.4, size: 0.45 }], kiln: [{ at: [0, 0.5, -1.5], reach: 5, color: [1, 0.36, 0.09], much: 2, size: 0.5 }],
  },
  pieces(stage) {
    const all = new Map<string, One[]>(); for (const p of stage.props) { if (!p.type.startsWith('set:')) continue; const list: One[] = [], v = p.path!; for (let i = 0; i < v.length; i += SET) list.push({ x: v[i]!, y: v[i + 1]!, z: v[i + 2]!, yaw: v[i + 3]!, sx: v[i + 4]!, sy: v[i + 5]!, sz: v[i + 6]!, rise: 0, r: v[i + 7]!, g: v[i + 8]!, b: 0, seed: hash(v[i]!, v[i + 1]!, v[i + 2]!) }); all.set(p.type.slice(4), list); } return all;
  },
};

const VIEWS = 13, slotOf = (kind: 'main' | 'shadow' | 'probe', i: number) => kind === 'main' ? 0 : kind === 'shadow' ? 1 + i : 6 + i;
/** so near the edge of a square everything in it has its full shape. What sits in the holes must have become a flat picture in front of them before that: `near` in Things */
const NEAR = 66;
interface Square { id: number; near: Mesh | null; far: Mesh | null; things: Mesh | null; x: number; y: number; z: number; r: number }

/** The Mud City: its walls, and everything that stands in them, on them and before them */
export class City implements Extra {
  readonly things: Things; readonly veils; private p: SurfacePrograms; private a: SurfacePrograms; private squares: Square[] = []; private seen = new Uint8Array(0); private color: Tex | null = null; private bump: Tex | null = null; private turn = 0; private readonly near = new Uint8Array(65536);
  constructor(private r: Renderer) { this.things = new Things(r, undefined, MEDINA); this.veils = [this.things.lanterns]; this.p = compileSurface(r.g, walls); this.a = compileSurface(r.g, afar); }
  async load(stage: StageData, ground: Ground): Promise<void> {
    this.unload(); const turn = ++this.turn, g = this.r.g, list = stage.props.filter(p => p.type === 'earth'); if (!list.length) return;
    // everything that stands somewhere, sorted by squares
    interface Pile { lo: V3; hi: V3; paths: number[][]; things: { part: Part; o: One }[] } const piles = new Map<number, Pile>(), pile = (id: number): Pile => { let p = piles.get(id); if (!p) piles.set(id, p = { lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], paths: [], things: [] }); return p; }, reach = (p: Pile, x: number, y: number, z: number, r: number) => { [x, y, z].forEach((v, i) => { p.lo[i] = Math.min(p.lo[i]!, v - r); p.hi[i] = Math.max(p.hi[i]!, v + r); }); };
    // where the road never comes near nobody ever sees the full shapes: there four by four squares are one, and have none
    const { road } = stage, never = (x: number, z: number): number | null => { const a = (Math.floor(x / SQUARE_SIDE) + 0.5) * SQUARE_SIDE, b = (Math.floor(z / SQUARE_SIDE) + 0.5) * SQUARE_SIDE; for (let i = 0; i < road.count; i += 12) if ((road.x[i]! - a) ** 2 + (road.z[i]! - b) ** 2 < 175 * 175) return null; const S = SQUARE_SIDE * 4; return -1 - (Math.floor(x / S) + 64) * 256 - Math.floor(z / S) - 64; }, lone = new Map<number, number | null>(), idOf = (x: number, z: number): number => { const id = squareOf(x, z); let big = lone.get(id); if (big === undefined) lone.set(id, big = never(x, z)); return big ?? id; };
    for (const { path } of list) pile(idOf(...middle(path!))).paths.push(path!);
    const jobs = Array.from(piles, ([id, p]) => ({ paths: p.paths, fine: id >= 0 }));
    const [built, , colors, bumps] = await together([raise(jobs, () => turn === this.turn), this.things.load(stage, ground), fetchImage('props/medina_wall_col.webp'), bring(['props/medina_wall_nr.jpg'])], shut); if (turn !== this.turn) { shut(colors); shut(bumps); return; }
    const paint = g.texture({ width: colors.width, height: colors.height, format: 'srgb8a', name: 'walls sheet' }); g.upload(paint, colors); this.color = this.things.cut(paint, 'srgb8a', 'walls colour', 1); this.bump = this.things.cut(bumps.make(g)[0]!, 'rgba8', 'walls bumps', 1); shut(colors); shut(bumps);
    for (const { part, list: all, size } of this.things.plain?.values() ?? []) for (const o of all) { const p = pile(idOf(o.x, o.z)), r = size * Math.max(o.sx, o.sy, o.sz); reach(p, o.x, o.y, o.z, Math.min(r, 6)); if (r > 0.42) p.things.push({ part, o }); } this.things.plain = null;
    let next = 0, until = performance.now() + 14;
    for (const [id, p] of piles) {
      if (performance.now() > until) { await new Promise(resolve => setTimeout(resolve, 0)); if (turn !== this.turn) return; until = performance.now() + 14; }
      const made = built[next++], v = made?.[0]?.p;
      if (v) for (let i = 0; i < v.length; i++) { const a = i % 3; p.lo[a] = Math.min(p.lo[a]!, v[i]!); p.hi[a] = Math.max(p.hi[a]!, v[i]!); }
      const at = [0, 1, 2].map(i => (p.lo[i]! + p.hi[i]!) / 2) as V3, up = (c?: Wall) => {
        if (!c?.p.length) return null;
        const position = new Float32Array(c.p.length); for (let i = 0; i < position.length; i++) position[i] = c.p[i]! - at[i % 3]!;
        return uploadPart(g, { ...c, material: '', position }, c.extra);
      };
      this.squares.push({ id: Math.max(0, id), near: id < 0 ? null : up(made?.[0]), far: up(made?.[id < 0 ? 0 : 1]), things: p.things.length ? melt(g, p.things, at) : null, x: at[0], y: at[1], z: at[2], r: Math.hypot(p.hi[0] - p.lo[0], p.hi[1] - p.lo[1], p.hi[2] - p.lo[2]) / 2 });
    } this.seen = new Uint8Array(VIEWS * this.squares.length); this.things.near = this.near;
  }
  unload(): void { this.turn++; this.things.unload(); const g = this.r.g; for (const s of this.squares) for (const m of [s.near, s.far, s.things]) g.freeMesh(m); this.squares.length = 0; g.freeTexture(this.color); g.freeTexture(this.bump); this.color = this.bump = null; }
  /** 1 full shapes, 2 plain ones, 3 only the walls. Shadows that fall far away, and what a car's paint mirrors, make do with plain ones everywhere */
  collect(kind: 'main' | 'shadow' | 'probe', index: number, v: { planes: Float64Array; planeCount: number; pos: ArrayLike<number> }, ids: IdList): void {
    const { squares } = this, slot = slotOf(kind, index) * squares.length, e = this.r.view.pos, near = NEAR * (kind === 'main' ? Math.min(1.6, this.r.view.zoom) : 1), fine = kind === 'main' || kind === 'shadow' && index === 0;
    for (let i = 0; i < squares.length; i++) { const b = squares[i]!, far = Math.sqrt((b.x - e[0]) ** 2 + (b.y - e[1]) ** 2 + (b.z - e[2]) ** 2) - b.r, here = fine && far < near; this.near[b.id] = here ? 1 : 0; this.seen[slot + i] = far > (kind === 'main' ? 9000 : kind === 'shadow' ? 260 : 110) || !sphereVisible(v.planes, v.planeCount, b.x - v.pos[0]!, b.y - v.pos[1]!, b.z - v.pos[2]!, b.r) ? 0 : here ? 1 : far < (kind === 'main' ? 330 : kind === 'shadow' ? index < 2 ? 90 : 0 : 0) ? 2 : 3; }
    this.things.collect(kind, index, v, ids);
  }
  draw(pass: 'g' | 'shadow' | 'probe', index: number, ids: IdList): void {
    this.things.draw(pass, index, ids); const { squares } = this, slot = slotOf(pass === 'g' ? 'main' : pass, index) * squares.length, g = this.r.g;
    const all = (programs: SurfacePrograms, mesh: (b: Square, how: number) => Mesh | null, bind: (p: Program) => void) => { let p: Program | null = null; for (let i = 0; i < squares.length; i++) { const b = squares[i]!, how = this.seen[slot + i]!, m = how ? mesh(b, how) : null; if (!m) continue; if (!p) { p = programs[pass].use(); g.cull('back'); bind(p); if (pass === 'probe') bindShadow(g, p, this.r.shadows.target.depth); } p.f('uAt', b.x, b.y, b.z, 1); g.draw(m); } };
    all(this.p, (b, how) => how === 1 ? b.near : b.far, p => { if (pass !== 'shadow') p.t('uWallC', this.color!).t('uWallN', this.bump!); }); all(this.a, (b, how) => how === 2 ? b.things : null, p => this.things.dress(p));
  }
}
/** somewhere in the first piece of a list of walls */
const middle = (v: readonly number[]): [number, number] => v[0] === 0 ? [mean(v, 2, v[1]!), mean(v, 3, v[1]!)] : [v[1]!, v[2]!], mean = (v: readonly number[], from: number, n: number) => { let a = 0; for (let i = 0; i < n; i++) a += v[from + i * 2]!; return a / n; };
/** the plainest shapes of many things as one */
function melt(g: Renderer['g'], list: readonly { part: Part; o: One }[], at: V3): Mesh {
  let n = 0, m = 0; for (const { part } of list) { n += part.position.length / 3; m += part.index.length; } const position = new Float32Array(n * 3), normal = new Float32Array(n * 3), uv = new Float32Array(n * 2), color = new Uint8Array(n * 4), index = new Uint32Array(m), extra = new Uint8Array(n * 4); let v = 0, k = 0;
  for (const { part, o } of list) { const c = Math.cos(o.yaw), s = Math.sin(o.yaw), { position: P, normal: N } = part, x0 = o.x - at[0], y0 = o.y - at[1], z0 = o.z - at[2], count = P.length / 3; for (let i = 0; i < count; i++) { const q = i * 3, w = (v + i) * 3, x = P[q]! * o.sx, z = P[q + 2]! * o.sz, a = N[q]! / o.sx, b = N[q + 1]! / o.sy, d = N[q + 2]! / o.sz, l = Math.hypot(a, b, d) || 1; position[w] = x0 + x * c + z * s; position[w + 1] = y0 + P[q + 1]! * o.sy; position[w + 2] = z0 + z * c - x * s; normal[w] = (a * c + d * s) / l; normal[w + 1] = b / l; normal[w + 2] = (d * c - a * s) / l; extra[(v + i) * 4] = o.r; extra[(v + i) * 4 + 1] = o.g; extra[(v + i) * 4 + 2] = o.seed * 255; }
    uv.set(part.uv!, v * 2); color.set(part.color!, v * 4); for (let i = 0; i < part.index.length; i++) index[k++] = part.index[i]! + v; v += count; }
  return uploadPart(g, { material: '', position, normal, uv, color, index }, extra);
}

/** A square at a time, in the order of the map however long each one takes. */
async function raise(jobs: Plot[], wanted: () => boolean): Promise<Wall[][]> {
  const out: Wall[][] = []; let next = 0;
  const work = async () => {
    const w = spawnWorker('gfx'); if (!w) return;
    try {
      while (next < jobs.length && wanted()) {
        const i = next++;
        out[i] = await new Promise<Wall[]>((resolve, reject) => {
          w.onmessage = e => resolve(e.data); w.onerror = reject; w.postMessage(jobs[i]);
        });
      }
    } catch (e) { console.warn('Building the remaining walls here', e); } finally { w.terminate(); }
  };
  await Promise.all(Array.from({ length: Math.min(4, globalThis.navigator?.hardwareConcurrency || 2) }, work));
  for (let i = 0; i < jobs.length && wanted(); i++) if (!out[i]) { out[i] = buildWalls(jobs[i]!); if (i % 4 === 3) await new Promise(resolve => setTimeout(resolve, 0)); }
  return out;
}
