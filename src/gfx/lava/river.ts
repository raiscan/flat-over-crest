import type { PropPlacement } from '../../contracts.ts';
import { boxVisible, type FrameBlock } from '../frame.ts';
import { ATTR, type Mesh, type Program, type Tex } from '../gl.ts';
import { GBUFFER_READ, SURFACE } from '../glsl.ts';
import type { Drawable, Renderer } from '../renderer.ts';
import { bindShadow, compileSurface, type SurfacePrograms } from '../surface.ts';
import { FROM_VERTEX, HEAD, VEIL_GLSL, type Veil, type VeilContext } from '../veil.ts';
import { Where } from './where.ts';

/** metres the crust picture covers (art/lava/crust.py), and how fast a plate drifts where nothing hurries it, m/s */
const TILE = 10, SPEED = 0.62;
/** metres between two rows of points, cells across, and rows in a piece that is drawn or left out as one */
const ROW = 0.5, ACROSS = 20, PIECE = 48;

/**
 * Lava as it looks from a road: a dark crust that has cooled in plates, carried along by the melt under it. The middle drifts as one raft, a slower one
 * goes at each side, and the rim stands still; between them the crust is torn all the time and the melt shows. It is brighter where it falls and where it is young.
 * Everything is worked out from how long the crust has been on its way, so nothing is ever drawn out of shape however long one watches.
 */
const LAVA_GLSL = `
uniform sampler2D uCrustA, uCrustB; uniform vec2 uMelt; // how bright open melt is, in the light of this evening; seconds
const float CRUST = ${(1 / TILE).toFixed(3)};
/** the colour of something this hot: 0.3 dark red, 0.7 orange, 1 and more yellow */
vec3 ember(float h) { h = max(h, 0.0); return vec3(pow(h, 1.8), 0.34 * pow(h, 3.0), 0.020 * pow(h, 5.0)); }
/** at: metres along, metres off the middle, half width, heat. x = metres to the next seam between two rafts, y = its speed, z = which one: 0 middle, 1 beside it, 2 rim */
vec3 raft(vec4 at) {
  float m = abs(at.y), side = at.y < 0.0 ? 3.7 : 21.3, w = vnoise(vec2(at.x * 0.13, side)) - 0.5, f = vnoise(vec2(at.x * 0.9, side + 5.0)) - 0.5;
  float r1 = at.z * (0.64 + 0.22 * w) + 0.30 * f, r2 = at.z * (0.89 + 0.10 * w) + 0.24 * f;
  return m < r1 ? vec3(r1 - m, 1.0, 0.0) : m < r2 ? vec3(min(m - r1, r2 - m), 0.46, 1.0) : vec3(m - r2, 0.0, 2.0);
}
/** where on the crust picture this spot is now. gone = metres the crust has come since the spring, at full speed */
vec2 crustAt(vec4 at, float gone, vec3 r) {
  float side = at.y < 0.0 ? 0.0 : 1.0;
  return r.z < 0.5 ? vec2(at.y, gone - uMelt.y * ${SPEED}) * CRUST : r.z < 1.5 ? vec2(at.y * 1.35 + 3.3 + 4.1 * side, gone * 1.2 - uMelt.y * ${SPEED} * 0.552) * CRUST : vec2(at.y * 1.6 + 7.7 * side, at.x * 1.5) * CRUST;
}
`;
/** needs derivatives: fragment stage only */
const MELT_GLSL = `
struct Melt { float hot; /** share of the ground that is crust */ float crust; vec2 slope; float high; float id; };
Melt melt(vec4 at, float gone, float fall) {
  vec2 still = vec2(at.y, at.x) * CRUST, gx = dFdx(still), gy = dFdy(still); float foot = sqrt(max(dot(gx, gx), dot(gy, gy))) * ${TILE}.0, slant = sqrt(min(dot(gx, gx), dot(gy, gy))) * ${TILE}.0;
  vec3 r = raft(at); vec2 q = crustAt(at, gone, r); vec4 a = textureGrad(uCrustA, q, gx, gy), b = textureGrad(uCrustB, q, gx, gy);
  float crack = a.r * a.r * 0.60, fine = a.g * a.g * 0.20, t = uMelt.y;
  // some of the crust is young and torn, some old and thick; that travels with it
  vec2 m = q * ${TILE}.0; float young = vnoise(m * 0.15 + vec2(7.0, t * 0.012)), burst = vnoise(m * 0.47 + vec2(t * 0.03, 3.0)); young = saturate(young * 1.7 - 0.42) * (0.55 + 0.75 * burst);
  float heat = at.w, open = heat * (0.012 + 0.135 * young * young + 0.018 * burst) * (r.z > 1.5 ? 0.35 : 1.0) + fall * heat * 0.30, soft = 0.012 + foot * 0.6;
  float gap = 1.0 - smoothstep(open * 0.45 - soft, open + soft, crack), rim = exp(-max(crack - open, 0.0) / (0.022 + open * 0.55));
  float hot = gap * (0.80 + 0.42 * saturate(1.0 - crack / (open + 0.02))) * (0.88 + 0.24 * b.b);
  hot = max(hot, 0.50 * rim * smoothstep(0.004, 0.05, open)); hot = max(hot, 0.66 * saturate(1.0 - fine / (0.004 + open * 0.16 + foot * 0.2)) * saturate(1.0 - crack / (0.10 + open * 2.2)) * smoothstep(0.02, 0.08, open));
  // the seams between the rafts are torn afresh all the time
  float tear = heat * (0.02 + 0.20 * sq(vnoise(vec2(at.x * 0.21 - t * 0.09, at.y < 0.0 ? 2.0 : 9.0))) + fall * 0.2), seam = 1.0 - smoothstep(tear * 0.35 - soft, tear + soft + 0.01, r.x);
  hot = max(hot, seam * (0.74 + 0.34 * saturate(1.0 - r.x / (tear + 0.02)))); hot = max(hot, 0.46 * heat * exp(-r.x / (0.05 + tear * 0.8)));
  // from far away the cracks are too fine to be seen one by one: then their glow together counts
  float far = smoothstep(0.05, 0.40, slant), share = 1.0 - exp(-2.4 * open - 1.3 * exp(-r.x * 2.0) * tear); hot = mix(hot, 1.02 * pow(share, 0.55), far);
  float bank = at.z - abs(at.y); hot = max(hot, 0.46 * heat * exp(-abs(bank - 0.05) / 0.09) * vnoise(vec2(at.x * 0.7, 4.0)) * (0.35 + 1.1 * vnoise(vec2(at.x * 4.3, at.y * 3.0))));
  Melt o; o.hot = hot; o.crust = 1.0 - saturate(gap + seam); o.slope = (b.rg - 0.5) * 5.0 * (1.0 - 0.8 * far); o.high = b.b; o.id = a.b; return o;
}
`;
const VERTEX = `
  vec4 at = aUv; vec3 r = raft(at); vec2 q = crustAt(at, aTangent.w, r); float inside = saturate((at.z - abs(at.y)) * 1.6);
  float up = (textureLod(uCrustB, q, 4.0).b - 0.5) * 0.36 + (r.z < 0.5 ? 0.10 * saturate(r.x * 1.5) : r.z < 1.5 ? 0.02 : -0.03);
  vec3 p = aPosition + vec3(0.0, 0.05 + up * inside, 0.0); rel = p - uCam.xyz;
`;

const GLOW_VERTEX = `${HEAD}${FROM_VERTEX}${VEIL_GLSL}${LAVA_GLSL}
in vec3 aPosition; in vec4 aUv, aTangent; out vec4 vAt; out vec2 vGone; out vec3 vRel;
void main() { vec3 rel; { ${VERTEX} } vAt = aUv; vGone = vec2(aTangent.w, aTangent.z); vRel = rel; gl_Position = uVP * vec4(rel, 1.0); }`;
const GLOW_FRAGMENT = `${HEAD}${VEIL_GLSL}${LAVA_GLSL}${MELT_GLSL}
in vec4 vAt; in vec2 vGone; in vec3 vRel; layout(location = 0) out vec4 o;
void main() {
  Melt m = melt(vAt, vGone.x, vGone.y); float w = 1.0 / gl_FragCoord.w, seen = saturate((sceneW(gl_FragCoord.xy) - w) / (0.10 + w * 0.004) + 1.0);
  if (seen * m.hot < 0.02) discard; o = inAirGlow(ember(m.hot) * uMelt.x * seen, vRel);
}`;

/**
 * What the lava lights up. Each stretch is a line of light a little above the crust (the melt and the glowing fumes over it), and a box round it as far as it reaches:
 * for every pixel in the box the light of the whole line is added up at once. The same box holds the fumes that glow over the crust.
 */
const REACH = 30, STRETCH = 7;
const LIGHT_VERTEX = `${HEAD}${FROM_VERTEX}${VEIL_GLSL}
in vec4 aInstance, aExtra2; flat out vec4 vA; flat out vec4 vB; flat out float vKeep;
void main() {
  const int FACE[36] = int[36](0,2,1, 1,2,3, 4,5,6, 5,7,6, 0,1,4, 1,5,4, 2,6,3, 3,6,7, 0,4,2, 2,4,6, 1,3,5, 3,7,5);
  int c = FACE[gl_VertexID]; vec3 a = aInstance.xyz - uCam.xyz, b = aExtra2.xyz - uCam.xyz, lo = min(a, b) - vec3(${REACH}.0, 9.0, ${REACH}.0), hi = max(a, b) + vec3(${REACH}.0, 15.0, ${REACH}.0);
  float dist = length((a + b) * 0.5); vKeep = smoothstep(460.0, 320.0, dist); vA = vec4(a, aInstance.w); vB = vec4(b, aExtra2.w * (0.93 + 0.07 * sin(uTime.x * 1.7 + float(gl_InstanceID) * 2.4)));
  gl_Position = vKeep <= 0.0 ? vec4(-3.0, -3.0, 0.5, 1.0) : uVP * vec4(mix(lo, hi, vec3(c & 1, (c >> 1) & 1, c >> 2)), 1.0);
}`;
const LIGHT_FRAGMENT = `${HEAD}${VEIL_GLSL}${SURFACE}${GBUFFER_READ.replace('uG0, uG1, uDepth', 'uG0, uG1')}
flat in vec4 vA; flat in vec4 vB; flat in float vKeep; uniform vec4 uGlowing; // rgb light of a metre of lava, how thickly the fumes hang
layout(location = 0) out vec4 o;
void main() {
  if (gl_FrontFacing) discard; // the far sides of the box: they are there even when the camera is inside
  ivec2 px = ivec2(gl_FragCoord.xy); float z = texelFetch(uDepth, px, 0).r, w = z > 0.0 ? linearDepth(z) : 1e5; vec3 ray = viewRay(gl_FragCoord.xy * uRes.zw), rel = ray * w, sum = vec3(0.0);
  vec3 u = vB.xyz - vA.xyz; float L = length(u), power = vB.w * vKeep; u /= L;
  if (z > 0.0) {
    vec3 a = vA.xyz + vec3(0.0, 1.8 + 0.16 * vA.w, 0.0) - rel; float along = dot(a, u), near = clamp(-along, 0.0, L), d = length(a + u * near);
    if (d < ${REACH}.0) {
      Surf s = readSurf(px); vec3 n = s.normal; float q2 = max(dot(a, a) - along * along, 0.0) + 0.5 + 0.10 * vA.w * vA.w, s0 = sqrt(along * along + q2), e = along + L, s1 = sqrt(e * e + q2), an = dot(a, n), un = dot(u, n), q = sqrt(q2);
      float line = (an - along * un) * (e / s1 - along / s0) / q2 - un * (1.0 / s1 - 1.0 / s0), about = (atan(e / q) - atan(along / q)) / q, fade = sq(1.0 - sq(sq(d / ${REACH}.0)));
      bool leaf = s.model == MODEL_LEAF, coat = s.model == MODEL_COAT; float metal = s.model == MODEL_PLAIN || coat ? s.param : 0.0;
      vec3 c = s.model == MODEL_GLOW ? vec3(0.0) : s.albedo * (1.0 - metal * 0.6) * (max(line, leaf ? -0.5 * line : 0.0) * 0.8 + about * (leaf ? 0.20 : 0.12)) / PI;
      if (!leaf && !coat && s.rough > 0.12 && s.model != MODEL_GLOW) { // the long glint on wet sand and glassy stones: towards the point of the line that the mirror sees nearest
        vec3 v = -normalize(rel), rd = reflect(-v, n); float ur = dot(u, rd), t = clamp((dot(a, rd) * ur - along) / max(1.0 - ur * ur, 0.02), 0.0, L); vec3 l = a + u * t; float d2 = dot(l, l) + 0.3; l /= sqrt(d2);
        vec3 h = normalize(l + v); float nl = saturate(dot(n, l)), nv = saturate(dot(n, v)) + 1e-3, rough = sq(s.rough), wide = saturate(rough + vA.w * 0.35 / sqrt(d2)); c += schlick(mix(vec3(0.04), s.albedo, metal), saturate(dot(v, h))) * (ggxD(saturate(dot(n, h)), wide * wide) * ggxV(nv, nl, wide) * nl * rough / wide * min(L, 6.0) / d2);
      }
      float on = rel.y - (vA.y + u.y * near); c *= mix(0.22, 1.0, max(smoothstep(0.35, 0.8, on), smoothstep(vA.w, vA.w + 0.6, length((rel - vA.xyz - u * near).xz)))); // the crust is not lit by itself
      sum = c * s.ao * fade * uGlowing.rgb * power * fogThrough(fogDepth(rel));
    }
  }
  if (uGlowing.w > 0.0) { // fumes: the ray through the slab of air over this stretch, looked at in a few places
    vec2 f = normalize(u.xz), g = vec2(-f.y, f.x); float Lh = length((vB.xyz - vA.xyz).xz), wide = vA.w + 7.0;
    vec3 from = vec3(dot(-vA.xz, f), dot(-vA.xz, g), -vA.y), way = vec3(dot(ray.xz, f), dot(ray.xz, g), ray.y); way += vec3(equal(way, vec3(0.0))) * 1e-5;
    vec3 k0 = (vec3(0.0, -wide, min(u.y * L, 0.0) - 1.0) - from) / way, k1 = (vec3(Lh, wide, 9.5) - from) / way, lo = min(k0, k1), hi = max(k0, k1); float n0 = max(max(lo.x, lo.y), max(lo.z, 0.05)), n1 = min(min(hi.x, hi.y), min(hi.z, w));
    if (n1 > n0) {
      float jit = ign(gl_FragCoord.xy), fume = 0.0, slope = u.y / max(length(u.xz), 0.1);
      for (int i = 0; i < 3; i++) { float k = mix(n0, n1, (float(i) + jit) / 3.0); vec3 p = from + way * k; float up = max(p.z - p.x * slope, 0.0); vec3 at = ray * k + uCam.xyz; fume += exp(-sq(p.y / (vA.w * 0.8 + 0.9 + up * 0.35)) - up / 2.3) * (0.25 + 1.3 * sq(vnoise3(at * 0.42 - vec3(uWind.x * 0.5, 0.75, uWind.y * 0.5) * uTime.x))); }
      sum += uGlowing.rgb * power * uGlowing.w * fume * min((n1 - n0) * length(ray), 26.0) / 3.0 * fogThrough(fogDepth(ray * n0));
    }
  }
  if (max3(sum) < 1e-5) discard; o = vec4(min(sum, vec3(60.0)), 0.0);
}`;

interface Piece { first: number; count: number; far: number; farCount: number; lo: [number, number, number]; hi: [number, number, number] }

/** All the lava of a stage. */
export class River implements Drawable {
  private s: SurfacePrograms; private glowP: Program; private lightP: Program; private mesh: Mesh | null = null; private lines: Mesh | null = null; private count = 0; private pieces: Piece[] = []; private seen: number[][] = Array.from({ length: 8 }, () => []);
  private a: Tex | null = null; private b: Tex | null = null; private where = new Where();
  /** open melt against a white sheet in this light; the light it throws; fumes. For trying out */ bright = 8; throws = 7; fumes = 0.004;
  readonly light: Veil; readonly glow: Veil;
  constructor(private r: Renderer) {
    const g = r.g;
    this.s = compileSurface(g, { name: 'lava', varyings: ['vec4 vAt', 'vec2 vGone', 'vec2 vDir'], common: LAVA_GLSL, passes: ['g', 'probe'], vertexHead: 'in vec3 aPosition; in vec4 aUv, aTangent;',
      vertex: `${VERTEX} prevRel = rel + uCamDelta.xyz - vec3(aTangent.x, 0.0, aTangent.y) * (${SPEED} * r.y * uTime.y); normal = normalize(vec3(aTangent.x * aTangent.z, 1.0, aTangent.y * aTangent.z)); vAt = at; vGone = vec2(aTangent.w, aTangent.z); vDir = aTangent.xy;`,
      surfaceHead: MELT_GLSL, surface: `
  Melt m = melt(vAt, vGone.x, vGone.y); vec2 d = normalize(vDir); vec3 along = vec3(d.x, 0.0, d.y), across = vec3(-d.y, 0.0, d.x);
  s.normal = normalize(s.geo - across * m.slope.x * 0.8 - along * m.slope.y * 0.8); s.rough = mix(0.45, mix(0.66, 0.92, m.id), m.crust); s.albedo = mix(vec3(0.010, 0.008, 0.007), vec3(0.019, 0.018, 0.019) * (0.65 + 0.9 * m.id) * (0.7 + 0.6 * m.high), m.crust); s.ao = mix(0.55, 1.0, saturate(m.high * 1.6 - 0.1));
#ifdef PASS_PROBE
  vec3 e = ember(m.hot) * uMelt.x; float k = max3(e); if (k > 0.02) { s.model = MODEL_GLOW; s.param = k / (0.04 * 64.0); s.albedo = e / (s.param * 64.0); }
#endif
` });
    this.glowP = g.program('lava:glow', GLOW_VERTEX, GLOW_FRAGMENT); this.lightP = g.program('lava:light', LIGHT_VERTEX, LIGHT_FRAGMENT);
    this.light = { order: -20, draw: c => this.shine(c) }; this.glow = { order: -19, draw: c => this.burn(c) };
  }
  get here() { return this.count > 0; }

  async load(props: readonly PropPlacement[]): Promise<void> {
    const g = this.r.g; this.clear(); this.where = new Where(props); if (!this.where.runs.length) return;
    [this.a, this.b] = await Promise.all([this.r.pictures.get('lava/crust_a.jpg', 'data', 'repeat', 8), this.r.pictures.get('lava/crust_b.jpg', 'data', 'repeat', 8)]);
    const v: number[] = [], index: number[] = [], lines: number[] = []; let seed = 0;
    for (const { path, wide } of this.where.runs) {
      const n = path.length / 3, W = ACROSS + 1, base = v.length / 11, per = Math.round(2 / ROW), rows = (n - 1) * per + 1; let gone = (seed += 137.3), run = 0;
      const at = (i: number, k: number) => path[Math.max(0, Math.min(n - 1, i)) * 3 + k];
      for (let j = 0; j < rows; j++) {
        const q = j / per, i = Math.min(n - 2, Math.floor(q)), f = q - i;
        // a curve through the points and its direction, so that a bend is a bend
        const pos = [0, 1, 2].map(k => { const p0 = at(i - 1, k), p1 = at(i, k), p2 = at(i + 1, k), p3 = at(i + 2, k); return p1 + 0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0))); });
        const dir = [0, 2].map(k => { const p0 = at(i - 1, k), p1 = at(i, k), p2 = at(i + 1, k), p3 = at(i + 2, k); return 0.5 * (p2 - p0 + f * (2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) + 3 * f * (3 * (p1 - p2) + p3 - p0))); }), l = Math.hypot(dir[0], dir[1]) || 1, dx = dir[0] / l, dz = dir[1] / l;
        const drop = Math.max(0, (at(Math.max(0, i - 1), 1) - at(Math.min(n - 1, i + 2), 1)) / 6), fall = Math.min(1, Math.max(0, (drop - 0.07) * 2.2)), half = wide[i * 2] + (wide[i * 2 + 2] - wide[i * 2]) * f, heat = wide[i * 2 + 1] + (wide[i * 2 + 3] - wide[i * 2 + 1]) * f;
        run += ROW; gone += ROW / (1 + 2.2 * fall); // where it hurries it is drawn out
        for (let c = 0; c < W; c++) {
          const u = (c / ACROSS) * 2 - 1, e = u * 1.13, off = e * half, low = Math.max(0, Math.abs(e) - 1) * 4.5;
          v.push(pos[0] - dz * off, pos[1] - low, pos[2] + dx * off, run, off, half, heat, dx, dz, fall, gone);
        }
      }
      for (let j0 = 0; j0 < rows - 1; j0 += PIECE) {
        const j1 = Math.min(rows - 1, j0 + PIECE), cells = (rs: number, cs: number) => { const first = index.length; for (let j = j0; j < j1; j += rs) for (let c = 0; c < ACROSS; c += cs) { const a = base + j * W + c, b = a + cs, k = base + Math.min(j1, j + rs) * W + c; index.push(a, k, b, b, k, k + cs); } return first; };
        const first = cells(1, 1), far = cells(4, 4), lo: [number, number, number] = [1e9, 1e9, 1e9], hi: [number, number, number] = [-1e9, -1e9, -1e9];
        for (let j = j0; j <= j1; j++) for (const c of [0, ACROSS]) for (let k = 0; k < 3; k++) { const x = v[(base + j * W + c) * 11 + k]; lo[k] = Math.min(lo[k], x); hi[k] = Math.max(hi[k], x); } lo[1] -= 0.3; hi[1] += 1;
        this.pieces.push({ first, count: far - first, far, farCount: index.length - far, lo, hi });
      }
      for (let i = 0; i < n - 1; i += STRETCH) { const e = Math.min(n - 1, i + STRETCH), m = (i + e) >> 1, len = Math.hypot(at(e, 0) - at(i, 0), at(e, 2) - at(i, 2)); if (len < 1) continue; const heat = wide[m * 2 + 1], drop = Math.max(0, (at(i, 1) - at(e, 1)) / len - 0.07); if (heat > 0.03) lines.push(at(i, 0), at(i, 1), at(i, 2), wide[m * 2], at(e, 0), at(e, 1), at(e, 2), heat * (0.5 + 0.09 * wide[m * 2] + Math.min(1.2, drop * 4))); }
    }
    this.mesh = g.mesh({ data: [{ bytes: new Float32Array(v), stride: 44, attributes: [{ name: 'aPosition', loc: ATTR.position, size: 3, type: 'f32', offset: 0 }, { name: 'aUv', loc: ATTR.uv, size: 4, type: 'f32', offset: 12 }, { name: 'aTangent', loc: ATTR.tangent, size: 4, type: 'f32', offset: 28 }] }], index: new Uint32Array(index) });
    this.count = lines.length / 8; this.lines = g.mesh({ data: [{ bytes: new Float32Array(lines), stride: 32, attributes: [{ name: 'aInstance', loc: ATTR.instance, size: 4, type: 'f32', offset: 0, divisor: 1 }, { name: 'aExtra2', loc: ATTR.extra2, size: 4, type: 'f32', offset: 16, divisor: 1 }] }], count: 36 });
  }
  clear() { const g = this.r.g; for (const t of [this.a, this.b]) if (t) this.r.pictures.drop(t); this.a = this.b = null; g.freeMesh(this.mesh); g.freeMesh(this.lines); this.mesh = this.lines = null; this.count = 0; this.pieces = []; this.where = new Where(); for (const l of this.seen) l.length = 0; }

  /** middle grey of this look: how bright something has to be to look as bright as it should at dusk and under ash alike */
  private get grey() { return 0.18 / this.r.air.exposure; }
  /** tells dust, steam and flakes near the camera about the lava beside them */
  write(b: FrameBlock) {
    const c = this.r.view.pos, n = this.count ? this.where.near(c[0], c[2], 100) : null, away = n ? Math.max(0, n.e) : 1e9;
    if (!n || away > 85) { b.set4('Lava0', 0, 0, 0, 0); return; } const len = 26, keep = Math.min(1, (85 - away) / 35) * n.heat;
    b.set4('Lava0', n.x - n.dx * len - c[0], n.y + 0.6 - c[1], n.z - n.dz * len - c[2], this.grey * this.throws * 0.22 * (8 + n.half * 2.2) * keep).set4('Lava1', n.dx * 2 * len, 0, n.dz * 2 * len, 6 + n.half * n.half * 0.4);
  }

  collect(kind: 'main' | 'shadow' | 'probe', index: number, v: { planes: Float64Array; planeCount: number; pos: ArrayLike<number> }) {
    if (kind === 'shadow') return; const list = this.seen[kind === 'main' ? 0 : index + 1]; list.length = 0; const [x, y, z] = [v.pos[0], v.pos[1], v.pos[2]];
    this.pieces.forEach((p, i) => { const d = Math.hypot(Math.max(p.lo[0] - x, 0, x - p.hi[0]), Math.max(p.lo[2] - z, 0, z - p.hi[2])); if (kind === 'probe' && d > 110) return; if (boxVisible(v.planes, v.planeCount, p.lo[0] - x, p.lo[1] - y, p.lo[2] - z, p.hi[0] - x, p.hi[1] - y, p.hi[2] - z)) list.push(d < 38 && kind === 'main' ? i : ~i); });
  }
  private pour(list: number[]) { const g = this.r.g, m = this.mesh!; for (const i of list) { const p = this.pieces[i < 0 ? ~i : i]; if (i < 0) g.draw(m, 1, p.far, p.farCount); else g.draw(m, 1, p.first, p.count); } }
  private set(p: Program) { return p.t('uCrustA', this.a!).t('uCrustB', this.b!).f('uMelt', this.grey * this.bright, this.r.time); }
  draw(pass: 'g' | 'shadow' | 'probe', index: number) {
    const list = this.seen[pass === 'g' ? 0 : index + 1]; if (pass === 'shadow' || !this.mesh || !list.length) return;
    const g = this.r.g, p = this.set(this.s[pass].use()); if (pass === 'probe') bindShadow(g, p, this.r.shadows.target.depth, this.r.lamps.target.depth); g.cull('none'); this.pour(list);
  }
  private burn(c: VeilContext) { if (!this.mesh || !this.seen[0].length) return; const p = this.set(this.glowP.use()); c.bind(p); this.pour(this.seen[0]); }
  private shine(c: VeilContext) {
    if (!this.lines) return; const p = this.lightP.use(), k = this.grey * this.throws; c.bind(p); p.t('uG0', c.solid[0]).t('uG1', c.solid[1]).f('uGlowing', k, k * 0.335, k * 0.055, this.fumes);
    c.g.blend('add'); c.g.draw(this.lines, this.count, 0, 36); c.g.blend('premultiplied');
  }
}
