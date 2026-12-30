import { FRAME_GLSL } from './frame.ts';

export const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; precision highp sampler3D;
precision highp samplerCube; precision highp sampler2DShadow; precision highp usampler2D; precision highp usampler2DArray;
`;

export const COMMON = `${FRAME_GLSL}
#define PI 3.14159265359
#define saturate(x) clamp(x, 0.0, 1.0)
float sq(float x) { return x * x; }
float max3(vec3 v) { return max(v.x, max(v.y, v.z)); }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

// ---- numbers that look random
uint pcg(uint v) { uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float rnd1(uint v) { return float(pcg(v) >> 8u) * (1.0 / 16777216.0); }
vec2 rnd2(uint v) { uint a = pcg(v), b = pcg(a ^ 0x9e3779b9u); return vec2(a >> 8u, b >> 8u) * (1.0 / 16777216.0); }
vec4 rnd4(uint v) { uint a = pcg(v), b = pcg(a), c = pcg(b), d = pcg(c); return vec4(a >> 8u, b >> 8u, c >> 8u, d >> 8u) * (1.0 / 16777216.0); }
uint cellSeed(ivec2 c) { return pcg(uint(c.x) * 73856093u ^ pcg(uint(c.y) * 19349663u + 77u)); }
/** per-pixel dither that changes every frame and averages out over neighbours and time */
float ign(vec2 p) { p += 5.588238 * mod(uTime.z, 64.0); return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float ignStill(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

float hash21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y); }
float hash31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash31(i), hash31(i + vec3(1, 0, 0)), f.x), mix(hash31(i + vec3(0, 1, 0)), hash31(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash31(i + vec3(0, 0, 1)), hash31(i + vec3(1, 0, 1)), f.x), mix(hash31(i + vec3(0, 1, 1)), hash31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm2(vec2 p) { return vnoise(p) * 0.55 + vnoise(p * 2.13 + 7.7) * 0.29 + vnoise(p * 4.41 + 3.1) * 0.16; }

// ---- directions
vec2 octEncode(vec3 n) { n /= abs(n.x) + abs(n.y) + abs(n.z); return n.z >= 0.0 ? n.xy : (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0); }
vec3 octDecode(vec2 e) { vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y)); float t = max(-n.z, 0.0); n.xy += vec2(n.x >= 0.0 ? -t : t, n.y >= 0.0 ? -t : t); return normalize(n); }
vec3 qrot(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec3 qinv(vec4 q, vec3 v) { return qrot(vec4(-q.xyz, q.w), v); }
mat3 basisOf(vec3 n) { float s = n.z >= 0.0 ? 1.0 : -1.0, a = -1.0 / (s + n.z), b = n.x * n.y * a; return mat3(vec3(1.0 + s * n.x * n.x * a, s * b, -s * n.x), vec3(b, s + n.y * n.y * a, -n.y), n); }
vec2 equirect(vec3 d) { return vec2(atan(d.x, -d.z) * (0.5 / PI) + 0.5, 0.5 - asin(clamp(d.y, -1.0, 1.0)) / PI); }

// ---- depth: 1 at the near plane, 0 at infinity
float linearDepth(float d) { return uCam.w / max(d, 1e-7); }
/** camera-relative direction through a point of the picture (uv 0..1, y up); its length makes depth along the view axis 1 */
vec3 viewRay(vec2 uv) { vec2 n = uv * 2.0 - 1.0; return uRay0.xyz + uRay1.xyz * n.x + uRay2.xyz * n.y; }

// ---- sky light as spherical harmonics (radiance, two bands)
vec3 shRadiance(vec3 d) {
  return max(uSH[0].rgb * 0.282095 + (uSH[1].rgb * d.y + uSH[2].rgb * d.z + uSH[3].rgb * d.x) * 0.488603
    + (uSH[4].rgb * d.x * d.y + uSH[5].rgb * d.y * d.z + uSH[7].rgb * d.x * d.z) * 1.092548 + uSH[6].rgb * 0.315392 * (3.0 * d.z * d.z - 1.0) + uSH[8].rgb * 0.546274 * (d.x * d.x - d.y * d.y), 0.0);
}
/** light arriving on a surface facing n, divided by pi (multiply by albedo to get the colour you see) */
vec3 shIrradiance(vec3 d) {
  return max(uSH[0].rgb * 0.282095 + (uSH[1].rgb * d.y + uSH[2].rgb * d.z + uSH[3].rgb * d.x) * 0.325735
    + (uSH[4].rgb * d.x * d.y + uSH[5].rgb * d.y * d.z + uSH[7].rgb * d.x * d.z) * 0.273137 + uSH[6].rgb * 0.078848 * (3.0 * d.z * d.z - 1.0) + uSH[8].rgb * 0.136569 * (d.x * d.x - d.y * d.y), 0.0);
}

// ---- surfaces
float ggxD(float nh, float a2) { float d = (nh * a2 - nh) * nh + 1.0; return a2 / (PI * d * d); }
float ggxV(float nv, float nl, float a) { return 0.5 / max(mix(2.0 * nl * nv, nl + nv, a), 1e-4); }
vec3 schlick(vec3 f0, float vh) { float f = pow(1.0 - vh, 5.0); return f0 + (1.0 - f0) * f * saturate(f0.g * 50.0); }
/** how much of an evenly lit surrounding a surface reflects */
vec3 envBrdf(vec3 f0, float rough, float nv) {
  vec4 r = rough * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04); float a = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y; vec2 ab = vec2(-1.04, 1.04) * a + r.zw; return f0 * ab.x + ab.y * saturate(f0.g * 50.0);
}
/** one of four numbers. Not v[i]: used on two kinds of vectors in one shader, Chrome on Windows writes its helper for that twice, and Direct3D refuses the shader */
float part(vec4 v, int i) { return i < 2 ? (i == 0 ? v.x : v.y) : (i == 2 ? v.z : v.w); }
float phaseHG(float c, float g) { float g2 = g * g; return (1.0 - g2) / (4.0 * PI * pow(max(1.0 + g2 - 2.0 * g * c, 1e-4), 1.5)); }

// ---- air
/** optical depth from the camera to a camera-relative point */
float fogDepth(vec3 rel) {
  float t = length(rel), b = uFog0.y, k = b * rel.y, base = uFog0.x * exp(-clamp(b * (uCam.y - uFog0.z), -6.0, 40.0));
  float slope = abs(k) > 1e-3 ? (1.0 - exp(-clamp(k, -30.0, 60.0))) / k : 1.0 - 0.5 * k;
  return max(0.0, base * t * slope + uFog0.w * t);
}
vec3 fogThrough(float od) { return exp(-od * uFog1.xyz); }
/** haze in front of the sky. The photographed sky has a haze of its own and the air ends some hundred metres up, so ours thins out quickly above the horizon */
float fogSky(vec3 d) { return min(fogDepth(d * 9000.0) - uFog0.w * (9000.0 - 240.0 / (max(d.y, 0.0) + 0.0267)), 6.0); }
/** colour the air itself glows with, looking along d, not counting the sun's direct light */
vec3 fogAmbient(vec3 d) { return shRadiance(normalize(vec3(d.x, max(d.y, 0.02) * 0.6 + 0.04, d.z))) * uFog2.xyz; }
vec3 fogSun(vec3 d) { float c = dot(d, uSun.xyz); return uSunCol.rgb * (phaseHG(c, uFog1.w) * 0.75 + phaseHG(c, 0.15) * 0.25) * uFog2.w; }
`;

/**
 * What the last pictures say about a spot is worth nothing if something nearer stood in its way there: the road beside our own car, uncovered a moment ago, would drag the car's colours along.
 * Whatever keeps up with the camera still stands where it stood, and so the depths of this picture will do. It has to stay behind while the spot itself moves on, or else every twig would count.
 */
export const UNCOVERED = `
/** old: where the spot was in the last picture, was: how far away, moved: how far it has come since, wide: the distance between two looks */
bool uncovered(sampler2D depth, sampler2D moves, vec2 old, float was, vec2 moved, vec2 wide) {
  float slow = 0.1 * dot(moved, moved); vec2 looks = moved / wide; if (dot(looks, looks) < 0.25) return false; // three quarters of a pixel: too narrow to see, and the sky trembles by as much even when all stands still
  for (int i = 0; i < 5; i++) { // the middle, then the four corners
    vec2 q = old + (i == 0 ? vec2(0.0) : vec2(i & 1, (i >> 1) & 1) * 2.0 - 1.0) * wide; if (linearDepth(textureLod(depth, q, 0.0).r) > 0.96 * was) continue;
    vec2 v = textureLod(moves, q, 0.0).rg; if (dot(v, v) < slow) return true;
  }
  return false;
}
`;

/** What a surface shader fills in. */
export const SURFACE = `
struct Surf {
  vec3 albedo; vec3 normal; float rough; float param; float ao; float model; vec3 rel; vec3 geo; bool front;
};
#define MODEL_PLAIN 0.0    // param = metalness
#define MODEL_LEAF 1.0     // param = how much light comes through
#define MODEL_COAT 2.0     // lacquered paint, param = metalness of the base
#define MODEL_GLOW 3.0     // albedo gives off light, param = strength (0..1 -> 0..64)
#define MODEL_SNOW 4.0     // param = sparkle
#define MODEL_CLOTH 5.0    // param = fuzz
`;

export const GBUFFER_WRITE = `
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; layout(location = 2) out vec2 o2;
void writeSurf(Surf s, vec4 now, vec4 before) {
  o0 = vec4(s.albedo, s.ao); o1 = vec4(octEncode(s.normal), s.rough, s.model + min(s.param, 0.995));
  vec2 a = now.xy / now.w, b = before.xy / before.w; o2 = before.w > 0.01 ? (a - b) * 0.5 : vec2(0.0);
}
`;
export const GBUFFER_READ = `
uniform sampler2D uG0, uG1, uDepth;
Surf readSurf(ivec2 p) {
  vec4 a = texelFetch(uG0, p, 0), b = texelFetch(uG1, p, 0); Surf s; s.albedo = a.rgb; s.ao = a.a; s.normal = octDecode(b.xy); s.rough = b.z; s.model = floor(b.w); s.param = b.w - s.model; s.geo = s.normal; s.front = true; s.rel = vec3(0.0); return s;
}
`;

/** Sun shadows: four squares in one atlas, sharp near the camera and wide far away, with a penumbra that grows with distance. */
export const SHADOW = `
uniform sampler2DShadow uShadow; uniform sampler2D uShadowRaw;
const vec2 POISSON[8] = vec2[8](vec2(-0.326, -0.406), vec2(-0.840, -0.074), vec2(-0.696, 0.457), vec2(-0.203, 0.621), vec2(0.962, -0.195), vec2(0.473, -0.480), vec2(0.519, 0.767), vec2(0.185, -0.893));
/** 1 = lit. n = surface normal, noise 0..1 */
float sunShadow(vec3 rel, vec3 n, float noise) {
  if (uSun.w <= 0.0) return 1.0;
  int c = -1;
  vec3 q = vec3(0.0); vec2 cell = vec2(0.0);
  float slope = 1.0 - saturate(dot(n, uSun.xyz));
  for (int i = 0; i < 4; i++) {
    vec3 p = rel + n * uCascadeTexel[i] * (0.8 + 2.2 * slope); vec4 h = uShadowM[i] * vec4(p, 1.0); q = h.xyz; cell = vec2(i & 1, i >> 1) * 0.5;
    vec2 l = q.xy - cell; if (all(greaterThan(l, vec2(0.004))) && all(lessThan(l, vec2(0.496))) && q.z > 0.0 && q.z < 1.0) { c = i; break; }
  }
  if (c < 0) return 1.0;
  float a = noise * 6.2831853; mat2 rot = mat2(cos(a), sin(a), -sin(a), cos(a));
  float unit = 0.5 / 2048.0, size = uCascadeTexel[c] * 2048.0; // metres across this square
  vec2 lo = cell + 0.003, hi = cell + 0.497;
  // how far above is whatever blocks the light?
  float search = clamp(uSunCol.w * 14.0 / size * 0.5, unit * 1.5, unit * 24.0), found = 0.0, near = 0.0;
  for (int i = 0; i < 6; i++) { float d = textureLod(uShadowRaw, clamp(q.xy + rot * POISSON[i] * search, lo, hi), 0.0).r; if (d > q.z + 0.0004) { near += d; found += 1.0; } }
  float gap = found > 0.0 ? max(0.0, near / found - q.z) * uSun.w : 0.0; // metres
  float radius = clamp(uSunCol.w * gap / size * 0.5, unit * 0.9, unit * 24.0);
  float lit = 0.0;
  for (int i = 0; i < 8; i++) lit += texture(uShadow, vec3(clamp(q.xy + rot * POISSON[i] * radius, lo, hi), q.z));
  return lit * 0.125;
}
`;

/** Put before LAMP_GLSL in a vertex shader. Chrome on Windows turns textureLod of a shadow picture into a command that Direct3D only knows for pixels; the vertex stage has no levels to choose from anyway. */
export const FROM_VERTEX = '#define SHADOW_AT(map, at) texture(map, at)\n';

/** The car's own lamps. uLamp0/uLamp1: camera-relative position (xyz) of the left and right pair and w = cosine and sine of their turn; uLampM: into the lamps' shadow picture. */
export const LAMP_GLSL = `
#ifndef SHADOW_AT
#define SHADOW_AT(map, at) textureLod(map, at, 0.0)
#endif
/** how much of one lamp goes in a direction, seen from the car */
float beam(vec3 q) {
  if (q.z > -0.02) return 0.0; float side = q.x / -q.z, up = q.y / -q.z;
  /* the lower the ray the weaker, so that the road is lit evenly from the bumper on; the main beam reaches into the distance */
  float wide = 1.15 * exp(-side * side * 1.5) * (up < 0.0 ? 1.0 / (1.0 + sq(up / 0.05)) : exp(-up * up * 260.0)), far = 2.4 * exp(-side * side * 11.0 - sq(up + 0.002) * (up < 0.0 ? 300.0 : 120.0)); return wide + far;
}
/** light of the lamps arriving at a point facing them; L = direction towards them */
vec3 lampAt(vec3 rel, out vec3 L) {
  L = vec3(0.0, 1.0, 0.0); if (uLampCol.w <= 0.0) return vec3(0.0); vec3 sum = vec3(0.0), way = vec3(0.0);
  for (int i = 0; i < 2; i++) { vec4 at = i == 0 ? uLamp0 : uLamp1; vec3 v = rel - at.xyz; float d2 = dot(v, v); vec3 l = v * inversesqrt(d2); vec3 q = qinv(uCarQuat, l);
    if (uLamp1.w != 0.0) q.xz = mat2(uLamp0.w, uLamp1.w, -uLamp1.w, uLamp0.w) * q.xz;
    q.x -= (i == 0 ? -0.035 : 0.035); // beams spread a little
    float k = beam(q) / (1.7 + d2 * 0.0085); if (k <= 0.0) continue; sum += uLampCol.rgb * k; way -= l * k; }
  L = normalize(way + vec3(0.0, 1e-4, 0.0)); return sum * uLampCol.w;
}
uniform highp sampler2DShadow uLampShadow;
/** 1 = the lamps see this point */
float lampShadow(vec3 rel) {
  vec4 h = uLampM * vec4(rel, 1.0); if (h.w < 0.25) return 1.0; vec2 uv = h.xy / h.w * 0.5 + 0.5; if (any(lessThan(uv, vec2(0.002))) || any(greaterThan(uv, vec2(0.998)))) return 1.0;
  return SHADOW_AT(uLampShadow, vec3(uv, 0.2 / (h.w * 0.997 - 0.03)));
}
/** the same with the soft edge of real lamps, which are not points: four looks, turned at every pixel */
float lampShadowSoft(vec3 rel, float turn) {
  vec4 h = uLampM * vec4(rel, 1.0); if (h.w < 0.25) return 1.0; vec2 uv = h.xy / h.w * 0.5 + 0.5; if (any(lessThan(uv, vec2(0.01))) || any(greaterThan(uv, vec2(0.99)))) return 1.0;
  float z = 0.2 / (h.w * 0.997 - 0.03), a = turn * 6.2831853, sum = 0.0; vec2 k = vec2(cos(a), sin(a)) * (0.0012 + 0.0045 * smoothstep(4.0, 45.0, h.w));
  sum += SHADOW_AT(uLampShadow, vec3(uv + k, z)) + SHADOW_AT(uLampShadow, vec3(uv - k, z)); k = vec2(-k.y, k.x) * 0.5;
  return (sum + SHADOW_AT(uLampShadow, vec3(uv + k, z)) + SHADOW_AT(uLampShadow, vec3(uv - k, z))) * 0.25;
}
/** light of the lava near the camera on a speck or a puff: uLava0 = where a stretch of it begins, seen from the camera, and how strong; uLava1 = along it, and how blunt its edge is */
vec3 lavaGlow(vec3 rel) { if (uLava0.w <= 0.0) return vec3(0.0); vec3 u = uLava1.xyz, a = uLava0.xyz - rel, v = a + u * clamp(-dot(a, u) / max(dot(u, u), 1e-3), 0.0, 1.0); return vec3(1.0, 0.335, 0.055) * uLava0.w / (uLava1.w + dot(v, v)); }
/** the light round the car itself: what its lamps light up throws a little back on everything near, and the tail lamps colour the cloud behind it */
vec3 carGlow(vec3 rel) {
  vec3 c = vec3(0.0); if (uLampCol.w > 0.0) { vec3 v = rel - (uLamp0.xyz + uLamp1.xyz) * 0.5; c = uLampCol.rgb * (uLampCol.w * 0.0016 / (1.0 + dot(v, v) * 0.03)); }
  if (uMisc1.x + uMisc1.y > 0.0) { vec3 q = qinv(uCarQuat, rel - (uCarPos.xyz - uCam.xyz)); for (int i = 0; i < 2; i++) { vec3 v = q - vec3(i == 0 ? -uMisc1.w : uMisc1.w, 0.72, uMisc1.z); float d2 = dot(v, v); c += (vec3(1.0, 0.045, 0.016) * uMisc1.x + uMisc1.y) * sq(saturate(v.z * inversesqrt(d2 + 0.02))) / (d2 + 0.5) * 0.11; } }
  return c;
}
vec3 lampSpeck(vec3 rel, float g) { vec3 L; vec3 c = lampAt(rel, L); return uLampCol.w <= 0.0 ? vec3(0.0) : c * lampShadow(rel) * (0.04 + phaseHG(dot(normalize(rel), L), g)); }
`;

/** Vertex shader for passes that cover the whole picture. */
export const FULL_VERTEX = `${HEAD}
out vec2 vUV;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUV = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }
`;
