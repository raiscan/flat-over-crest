import { HEAD } from '../glsl.ts';
import { IDS_GLSL } from '../ids.ts';
import type { SurfaceDef } from '../surface.ts';

/** waves of the wind in one tile, and how many tiles of different size there are */
export const WAVES = 36, TILES = 3;
/** cells along one side of a piece of sea */
export const CELLS = 32;

/**
 * The waves the wind raises. A tile holds a few dozen real waves, each of which runs at the speed its length gives it and fits the tile a whole
 * number of times. o0: height, slope along x and z, how much the crest is pressed together; o1: how far the water is moved sideways, square of the
 * slope, white crests. The smaller copies of the pictures then hold, for any distance, the mean slope and how much it varies: that is the shine.
 */
export const WAVES_FRAGMENT = `${HEAD}in vec2 vUV; layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
uniform vec4 uWave[${WAVES}]; /* turns per tile along x and z, height in metres, phase */ uniform vec4 uWaveTile; /* metres per tile, sideways, where a crest turns white and how suddenly */
void main() {
  float y = 0.0; vec2 slope = vec2(0.0), side = vec2(0.0); vec3 press = vec3(0.0); vec2 at = vUV * 6.2831853;
  for (int i = 0; i < ${WAVES}; i++) {
    vec4 w = uWave[i]; float a = dot(w.xy, at) + w.w, c = cos(a) * w.z, s = sin(a) * w.z; vec2 k = w.xy * 6.2831853 / uWaveTile.x; float l = length(k); vec2 d = k / l;
    y += c; slope -= k * s; side -= d * s; press -= vec3(k.x * d.x, k.y * d.y, k.x * d.y) * c;
  }
  press *= uWaveTile.y; float fold = (1.0 + press.x) * (1.0 + press.y) - press.z * press.z; slope /= max(vec2(0.45), 1.0 + press.xy); // crests are steeper than hollows
  o0 = vec4(y, slope, fold); o1 = vec4(side * uWaveTile.y, dot(slope, slope), smoothstep(uWaveTile.z, uWaveTile.z - uWaveTile.w, fold));
}`;

/** what both stages know: where the shore is, and the swell that comes in from the ocean */
const SEA_COMMON = `
uniform sampler2D uSwell, uBed; uniform vec4 uShore; /* corner and 1 / size of the picture of the shore */ uniform vec4 uSea; /* level, half the height of the swell, 2 pi / its length, wind waves 0..1 */ uniform vec4 uRun; /* which way it runs (xy) */ uniform vec4 uBeat, uBeatOld; /* its phases now and in the last picture */
struct Shore { float way; /* metres of open water the swell has behind it */ float open; /* how much of it comes here, 0..1 */ float off; /* metres to the shore */ float sand; };
Shore shoreAt(vec2 xz) {
  vec2 uv = (xz - uShore.xy) * uShore.zw, b = min(uv, 1.0 - uv); float in_ = smoothstep(0.0, 0.05, min(b.x, b.y)); vec4 m = textureLod(uSwell, clamp(uv, 0.0, 1.0), 0.0);
  Shore s; s.way = dot(xz, uRun.xy) + m.x * in_; s.open = mix(1.0, m.y, in_); s.off = mix(400.0, m.z, in_); s.sand = m.w * in_; return s;
}
/** metres of water when the sea lies still */
float depthAt(vec2 xz) { vec2 uv = (xz - uMap.xy) * uMap.zw, b = min(uv, 1.0 - uv); float in_ = smoothstep(0.0, 0.02, min(b.x, b.y)); return in_ <= 0.0 ? 19.0 : mix(19.0, uSea.x - textureLod(uBed, uv, 0.0).r, in_); }
/** the three trains of the swell at a place; they are never quite in step, so high waves come in groups, and no crest is endless */
vec3 beats(Shore s, vec2 xz, vec4 beat) { float k = s.way * uSea.z; return vec3(k - beat.x + (vnoise(xz * 0.0057) - 0.5) * 3.4, k * 1.31 - beat.y + (vnoise(xz * 0.0083 + 9.0) - 0.5) * 4.5, k * 0.79 - beat.z + (vnoise(xz * 0.0041 + 17.0) - 0.5) * 4.0); }
/** height of the swell. In shallow water it slows down, grows, and its crests become narrow and steep */
float swellAt(Shore s, float depth, vec3 a) {
  float shoal = smoothstep(9.0, 1.6, depth) * s.sand, sharp = 1.0 + 2.6 * shoal, high = uSea.y * s.open * (1.0 + 0.45 * shoal);
  high = min(high, mix(uSea.y, 0.16 + 0.44 * max(depth, 0.0), s.sand)); float c = 2.0 * pow(0.5 + 0.5 * cos(a.x), sharp) - 1.0 + 0.38 * shoal;
  return high * (c * 0.62 + (cos(a.y) * 0.24 + cos(a.z) * 0.30) * (1.0 - 0.8 * shoal));
}
/** share of a wave's time that has gone by since its crest was here, 0..1 */
float since(float a) { return fract(-a / 6.2831853); }
/** the last thin sheet of water that runs up the sand, and back more slowly */
float swash(Shore s, float depth, float q) { return s.sand * smoothstep(1.3, 0.1, depth) * s.open * uSea.y * (0.62 * smoothstep(1.0, 0.84, q) * exp(-q * 2.3) + 0.62 * smoothstep(0.84, 1.0, q) - 0.12); }
`;

const VERTEX = `
  uint id = fetchId(gl_InstanceID); float size = float(${CELLS}u << (id >> 24u)); vec2 corner = (vec2(float((id >> 12u) & 4095u), float(id & 4095u)) - 2048.0) * size, g = aPosition; float cell = size / ${CELLS}.0;
  vec2 xz = corner + g * cell; float d = length(vec3(xz - uSeaCam.xy, uSeaCam.z)), m = smoothstep(3.65 * size, 4.4 * size, d); xz -= fract(g * 0.5) * 2.0 * cell * m; // towards the edge the pieces take on the shape of their coarser neighbours
  Shore s = shoreAt(xz); float depth = depthAt(xz), calm = smoothstep(9000.0, 5000.0, d); vec3 a = beats(s, xz, uBeat), b = beats(s, xz, uBeatOld);
  float now = (swellAt(s, depth, a) + swash(s, depth, since(a.x))) * calm, old = (swellAt(s, depth, b) + swash(s, depth, since(b.x))) * calm; vec3 move = vec3(0.0);
  float rough = saturate(depth * 0.35) * mix(0.35, 1.0, s.open), lod = log2(max(cell * (1.0 + m), 0.01));
  if (d < 1400.0) { vec3 uv = vec3(xz / uTiles.x, 0.0); float l = max(0.0, lod + log2(256.0 / uTiles.x) + 0.5); vec4 h = textureLod(uWaveA, uv, l), k = textureLod(uWaveB, uv, l); move += vec3(k.x, h.x, k.y) * rough * smoothstep(1400.0, 700.0, d); }
  if (d < 160.0) { vec3 uv = vec3(xz / uTiles.y, 1.0); float l = max(0.0, lod + log2(256.0 / uTiles.y) + 0.5); vec4 h = textureLod(uWaveA, uv, l), k = textureLod(uWaveB, uv, l); move += vec3(k.x, h.x, k.y) * rough * smoothstep(160.0, 80.0, d); }
  rel = vec3(xz.x, uSea.x + now, xz.y) + move - uCam.xyz; prevRel = rel + vec3(0.0, old - now, 0.0) + uCamDelta.xyz; normal = vec3(0.0, 1.0, 0.0); vAt = xz; vDeep = depth + now;
`;

const SURFACE = `
  vec2 xz = vAt; float dist = length(s.rel); vec3 V = -s.rel / dist; Shore h = shoreAt(xz); float depth = depthAt(xz); vec3 a = beats(h, xz, uBeat);
  // ---- the slope of the swell
  float e = 1.0 / (uShore.z * float(textureSize(uSwell, 0).x)); vec2 way = vec2(shoreAt(xz + vec2(e, 0.0)).way - shoreAt(xz - vec2(e, 0.0)).way, shoreAt(xz + vec2(0.0, e)).way - shoreAt(xz - vec2(0.0, e)).way) / (2.0 * e);
  vec2 slope = way * uSea.z * (swellAt(h, depth, a + 0.12 * vec3(1.0, 1.31, 0.79)) - swellAt(h, depth, a - 0.12 * vec3(1.0, 1.31, 0.79))) / 0.24;
  // ---- the slopes of the wind waves, three sizes; the largest is read twice, turned, so that nobody sees the tile from a cliff
  float gust = 0.55 + 0.9 * smoothstep(0.25, 0.75, vnoise(xz * 0.0031 - uWind.xy * uTime.x * 0.018) * 0.6 + vnoise(xz * 0.011 - uWind.xy * uTime.x * 0.05) * 0.4), lee = mix(0.35, 1.0, h.open) * saturate(depth * 0.5 + 0.12);
  const mat2 TURN = mat2(0.829, 0.559, -0.559, 0.829); vec2 q0 = xz / uTiles.x, q1 = TURN * xz / (uTiles.x * 2.31) + 0.37, q2 = xz / uTiles.y, q3 = xz / uTiles.z;
  vec4 a0 = texture(uWaveA, vec3(q0, 0.0)), b0 = texture(uWaveB, vec3(q0, 0.0)), a1 = texture(uWaveA, vec3(q1, 0.0)), b1 = texture(uWaveB, vec3(q1, 0.0)), a2 = texture(uWaveA, vec3(q2, 1.0)), b2 = texture(uWaveB, vec3(q2, 1.0)), a3 = texture(uWaveA, vec3(q3, 2.0)), b3 = texture(uWaveB, vec3(q3, 2.0));
  float g2 = gust * lee; vec2 s0 = a0.yz * 0.82, s1 = a1.yz * TURN * 0.62; float k2 = mix(1.0, 0.22, smoothstep(90.0, 340.0, dist)), k3 = smoothstep(110.0, 30.0, dist); slope += (s0 + s1) * lee + (a2.yz * k2 + a3.yz * k3) * g2; // far off one would see the small tiles repeat: there they only make the shine wider
  float vary = (max(b0.z - dot(a0.yz, a0.yz), 0.0) * 0.67 + max(b1.z - dot(a1.yz, a1.yz), 0.0) * 0.38) * lee * lee + (max(b2.z - dot(a2.yz, a2.yz) * k2 * k2, 0.0) + max(b3.z - dot(a3.yz, a3.yz) * k3 * k3, 0.0)) * g2 * g2 + uShine.x * (0.3 + 0.7 * gust);
  // ---- white water
  float q = since(a.x), high = uSea.y * h.open, whole = max(depth + (s.rel.y + uCam.y - uSea.x), 0.0);
  float cap = max(b0.w, textureLod(uWaveB, vec3(q0 + uWind.xy * 0.012, 0.0), 3.0).w * 1.5) * lee * lee * (0.45 + 0.9 * gust) + b1.w * 0.6 * lee;
  // on sand every wave falls over where the water is little deeper than it is high, and leaves a carpet behind it
  float falls = h.sand * smoothstep(1.75 * high + 1.1, 1.05 * high + 0.5, depth) * smoothstep(0.05, 0.35, h.open), roller = falls * (smoothstep(0.93, 1.0, q) + smoothstep(0.17, 0.02, q)), carpet = falls * exp(-q * 2.6) * 0.95;
  // on rock it is thrown back: a white hem that swells with every wave, and shreds of it far out
  float hem = (1.0 - h.sand) * h.open, beat = exp(-q * 2.2) + smoothstep(0.90, 1.0, q), wide = 3.0 + (7.0 + 9.0 * beat) * high, close = min(h.off, depth * 3.2 + 1.0);
  float surge = hem * (smoothstep(wide, wide * 0.25, close) * (0.35 + 0.75 * beat) + 0.34 * smoothstep(wide * 2.6, wide * 0.6, h.off)), rim = smoothstep(0.32, 0.03, whole) * (0.55 + 0.4 * h.open);
  vec2 drift = uWind.xy * uTime.x * 0.35, warp = (vec2(vnoise(xz * 0.021 + 3.0), vnoise(xz * 0.021 + 31.0)) - 0.5) * 26.0; float rows = smoothstep(0.52, 0.80, vnoise(TURN * (xz + warp) * vec2(0.013, 0.055)) * 0.7 + vnoise((xz + warp * 1.6) * 0.045) * 0.3);
  float old = rows * (hem * 0.62 * smoothstep(170.0, 12.0, h.off) + h.sand * 0.5 * smoothstep(150.0, 30.0, h.off)) * smoothstep(0.1, 0.5, h.open);
  vec2 along = vec2(uWind.y, -uWind.x), lane = vec2(dot(xz + warp * 0.35, uWind.xy) * 0.011, dot(xz + warp * 0.35, along) * 0.16); float streak = uShine.y * smoothstep(0.50, 0.86, vnoise(lane) * 0.6 + vnoise(lane * vec2(2.1, 2.7) + 5.0) * 0.4) * lee;
  // what a boat leaves behind it and where a whale has come down
  float churn = 0.0; for (int i = 0; i < uStirs; i++) { vec4 at = uStir[i], how = uStir[i + 8]; vec2 o = xz - at.xy; float back = clamp(dot(o, at.zw), 0.0, how.x); churn = max(churn, mix(how.z, how.w, back / how.x) * smoothstep(how.y, how.y * 0.15, length(o - at.zw * back))); }
  // how much there is, then the lace of bubbles it is made of
  float thick = saturate(max(max(cap, roller), max(surge * 1.05, churn * churn))), thin = saturate(max(max(max(carpet, old), churn), max(streak, rim))); vec2 f = xz + drift + warp * 0.12;
  float l0 = texture(uLace, f * 0.115).r, l1 = texture(uLace, TURN * f * 0.31 + 0.3).r, l2 = texture(uLace, f * 0.027 + 0.7).r, lace = l0 * 0.5 + l1 * 0.3 + l2 * 0.2, blur = smoothstep(60.0, 420.0, dist), edge = mix(0.10, 0.34, blur);
  float white = max(smoothstep(1.0 - thick, 1.0 - thick + edge + 0.10, lace * 0.62 + 0.38 * thick + 0.12), 0.88 * smoothstep(1.0 - thin * 0.92, 1.0 - thin * 0.92 + edge, lace)); white = saturate(white);
  // ---- the colour that comes out of the water: the ground where it is shallow, and light that has been round among bubbles
  vec3 ground = mix(vec3(0.085, 0.080, 0.062), vec3(0.42, 0.35, 0.24) * 0.62, h.sand), clear = exp(-max(whole, 0.0) * uClear.rgb * 2.1);
  float crest = saturate((s.rel.y + uCam.y - uSea.x) / (uSea.y * 1.6 + 0.4)), through = pow(saturate(dot(-uSun.xyz, V) * 0.5 + 0.5), 3.0) * step(0.5, uSun.w), stir = saturate(max(old, max(carpet, surge)) * 1.3);
  vec3 water = mix(uDeep.rgb, uShallow.rgb, saturate(clear.g * 1.15 + 0.35 * stir)); water += uShallow.rgb * crest * crest * (0.10 + 0.75 * through) * (1.0 - blur * 0.5); water = mix(water, ground, clear * 0.8);
  // seen low over the water, one sees the sides of the waves that lean this way
  float low = 1.0 - saturate(V.y * 3.0), lean = sqrt(max(vary, 1e-5)); slope += V.xz / max(length(V.xz), 1e-3) * lean * 0.85 * low * low;
  vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y)); if (dot(N, V) < 0.03) N = normalize(N + V * (0.03 - dot(N, V) + 0.02));
  float foamy = white * mix(1.0, 0.8, blur); vec3 froth = mix(vec3(0.62, 0.67, 0.67), vec3(0.86, 0.88, 0.87), saturate(lace * 0.7 + thick * 0.5));
  s.albedo = mix(water, froth, foamy); s.rough = mix(clamp(pow(max(vary, 1e-6), 0.25), 0.14, 0.62), 0.92, saturate(foamy * 1.4)); s.ao = mix(1.0, 0.86 + 0.14 * lace, foamy);
  vec2 puff = vec2(texture(uLace, f * 0.115 + vec2(0.006, 0.0)).r - l0, texture(uLace, f * 0.115 + vec2(0.0, 0.006)).r - l0) * thick * (1.0 - blur) * 1.6; s.normal = normalize(mix(N, normalize(vec3(-slope.x * 0.5 - puff.x, 1.0, -slope.y * 0.5 - puff.y)), foamy));
  s.geo = vec3(0.0, 1.0, 0.0); s.model = MODEL_PLAIN; s.param = 0.0;
  #ifdef PASS_PROBE
  s.albedo = mix(s.albedo, vec3(0.40, 0.46, 0.50), 0.30 * (1.0 - foamy)); s.normal = vec3(0.0, 1.0, 0.0); /* nobody works out what the sea mirrors in the mirror of a car */
  #endif
`;

export const seaSurface: SurfaceDef = {
  name: 'sea', passes: ['g', 'probe'], varyings: ['vec2 vAt', 'float vDeep'],
  common: `${SEA_COMMON}uniform sampler2DArray uWaveA, uWaveB; uniform vec4 uTiles;`,
  vertexHead: `${IDS_GLSL}layout(location = 0) in vec2 aPosition; uniform vec4 uSeaCam;`,
  vertex: VERTEX,
  surfaceHead: 'uniform sampler2D uLace; uniform vec4 uShine; /* fine ripples, streaks of foam along the wind */ uniform vec4 uDeep, uShallow, uClear, uStir[16]; uniform int uStirs;',
  surface: SURFACE,
};
export { SEA_COMMON };
