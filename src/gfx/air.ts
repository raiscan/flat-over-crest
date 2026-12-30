import { INVERSION } from './place/cloud.ts';
import type { Device, Tex } from './gl.ts';
import { COMMON, HEAD, LAMP_GLSL, SHADOW } from './glsl.ts';
import { MAPS_GLSL } from './maps.ts';

/** how far the air is walked through step by step; beyond this a formula does */
export const AIR_REACH = 170;

/** The air itself, walked through at half size: haze with the trees' shadows in it, mist lying on the ground, the beams of the lamps. rgb = light gathered, a = what gets through. */
export const AIR_FRAGMENT = `${HEAD}${COMMON}${SHADOW}${MAPS_GLSL}${LAMP_GLSL}
in vec2 vUV; layout(location = 0) out vec4 o0; uniform sampler2D uDepth; uniform highp sampler3D uNoise; uniform vec4 uAir; // mist on the ground, reach, strength of lamp beams
${INVERSION}
float sunTap(vec3 rel) {
  for (int i = 0; i < 4; i++) { vec3 q = (uShadowM[i] * vec4(rel, 1.0)).xyz; vec2 cell = vec2(i & 1, i >> 1) * 0.5, l = q.xy - cell; if (all(greaterThan(l, vec2(0.003))) && all(lessThan(l, vec2(0.497))) && q.z > 0.0 && q.z < 1.0) return textureLod(uShadow, q, 0.0); }
  return 1.0;
}
void main() {
  ivec2 full = min(ivec2(gl_FragCoord.xy) * 2 + 1, ivec2(uRes.xy) - 1); float z = texelFetch(uDepth, full, 0).r; vec3 ray = viewRay((vec2(full) + 0.5) * uRes.zw); float len = length(ray), far = z > 0.0 ? min(linearDepth(z), uAir.y) : uAir.y; vec3 dir = ray / len;
  float noise = ign(gl_FragCoord.xy), T = 1.0, prev = 0.0; vec3 L = vec3(0.0), amb = fogAmbient(dir), sun = fogSun(dir); const int N = 16;
  for (int i = 0; i < N; i++) {
    float t1 = far * pow(float(i + 1) / float(N), 1.7), t = mix(prev, t1, noise), dt = (t1 - prev) * len; prev = t1; vec3 rel = ray * t, world = rel + uCam.xyz;
    float dens = uFog0.x * exp(-clamp(uFog0.y * (world.y - uFog0.z), -6.0, 40.0)) + uFog0.w;
    if (uAir.x > 0.0) { float up = world.y - textureLod(uGroundMap, (world.xz - uMap.xy) * uMap.zw, 2.0).r; vec3 q = vec3(world.x + uWind.x * uTime.x * uWind.z * 1.4, world.y * 2.2 - uTime.x * 0.05, world.z + uWind.y * uTime.x * uWind.z * 1.4);
      float n = textureLod(uNoise, q * (1.0 / 74.0), 0.0).r * 0.65 + textureLod(uNoise, q * (1.0 / 23.0), 0.0).r * 0.35; dens += uAir.x * smoothstep(0.44, 0.74, n) * exp(-max(up, 0.0) * 0.42) * smoothstep(1.5, 9.0, t); }
    float open = openness(world).x; vec3 S = amb; if (uSun.w > 0.0) S = mix(luma(amb) * vec3(1.04, 1.0, 0.80), amb, open * open); /* below sunlit crowns the haze is lit by them, not by the blue of the sky alone */ S *= mix(0.4, 1.0, open); if (uSun.w > 0.0) S += sun * sunTap(rel);
    if (uLampCol.w > 0.0) { vec3 way, c = lampAt(rel, way); if (max3(c) > 1e-4) S += c * lampShadow(rel) * (0.06 + phaseHG(dot(dir, way), 0.45)) * uAir.z; }
    float st = exp(-dens * dt); L += T * (1.0 - st) * S; T *= st;
  }
  if (uLayer.y > 0.0) {
    vec4 lid = inversion(dir, z > 0.0 ? linearDepth(z) * len : 14000.0, noise, amb);
    L += T * lid.rgb; T *= lid.a;
  }
  o0 = vec4(L, T);
}`;
export const AIR_BLUR_FRAGMENT = `${HEAD}${COMMON}
in vec2 vUV; layout(location = 0) out vec4 o0; uniform sampler2D uT, uDepth;
float w(ivec2 q, ivec2 full) { float d = texelFetch(uDepth, min(q * 2 + 1, full), 0).r; return d > 0.0 ? min(linearDepth(d), 400.0) : 400.0; }
void main() { ivec2 p = ivec2(gl_FragCoord.xy), full = ivec2(uRes.xy) - 1, top = textureSize(uT, 0) - 1; float here = w(p, full), ks = 0.0; vec4 sum = vec4(0.0);
  for (int j = -2; j < 2; j++) for (int i = -2; i < 2; i++) { ivec2 q = clamp(p + ivec2(i, j), ivec2(0), top); float k = max(1e-3, 1.0 - abs(w(q, full) - here) / (0.12 * here)); sum += texelFetch(uT, q, 0) * k; ks += k; }
  o0 = sum / ks; }`;

/** for the light pass: the walked air at a full-size pixel, not smeared over edges; then the rest of the way by formula */
export const AIR_GLSL = `uniform sampler2D uAirT; uniform vec4 uAir;
vec4 airAt(ivec2 px, float z) {
  vec2 p = (vec2(px) + 0.5) * 0.5 - 0.5; ivec2 b = ivec2(floor(p)), top = textureSize(uAirT, 0) - 1, full = ivec2(uRes.xy) - 1; vec2 f = p - vec2(b); float w = z > 0.0 ? min(linearDepth(z), 400.0) : 400.0, ks = 0.0; vec4 sum = vec4(0.0);
  for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) { ivec2 q = clamp(b + ivec2(i, j), ivec2(0), top); float d = texelFetch(uDepth, min(q * 2 + 1, full), 0).r, dw = d > 0.0 ? min(linearDepth(d), 400.0) : 400.0; float k = (i == 0 ? 1.0 - f.x : f.x) * (j == 0 ? 1.0 - f.y : f.y) + 1e-3; k /= 0.03 + abs(dw - w) / w; sum += texelFetch(uAirT, q, 0) * k; ks += k; }
  return sum / ks;
}
/** c = colour of whatever is behind, od = haze on the whole way to it, reach = share of the way that was walked */
vec3 throughAir(vec3 c, vec3 dir, ivec2 px, float z, float od, float odNear) {
  vec4 a = airAt(px, z); vec3 T = fogThrough(max(od - odNear, 0.0)); c = c * T + (fogAmbient(dir) + fogSun(dir)) * (1.0 - T); return c * pow(vec3(max(a.a, 1e-4)), uFog1.xyz) + a.rgb;
}
`;

/** soft clouds that repeat without a seam, 64 cubed */
export function noise3D(g: Device): Tex {
  const N = 64, out = new Uint8Array(N * N * N), rnd = (seed: number) => { let s = seed; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
  const sum = new Float32Array(N * N * N); let amp = 0.5;
  for (const cells of [4, 8, 16]) {
    const r = rnd(cells * 77), v = new Float32Array(cells ** 3).map(() => r()), at = (x: number, y: number, z: number) => v[(x % cells) + (y % cells) * cells + (z % cells) * cells * cells], ax: { i: number; f: number }[] = [];
    for (let i = 0; i < N; i++) { const p = i / N * cells, k = Math.floor(p), f = p - k; ax.push({ i: k, f: f * f * (3 - 2 * f) }); }
    for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, o++) { const X = ax[x], Y = ax[y], Z = ax[z], l = (a: number, b: number, t: number) => a + (b - a) * t;
      sum[o] += amp * l(l(l(at(X.i, Y.i, Z.i), at(X.i + 1, Y.i, Z.i), X.f), l(at(X.i, Y.i + 1, Z.i), at(X.i + 1, Y.i + 1, Z.i), X.f), Y.f), l(l(at(X.i, Y.i, Z.i + 1), at(X.i + 1, Y.i, Z.i + 1), X.f), l(at(X.i, Y.i + 1, Z.i + 1), at(X.i + 1, Y.i + 1, Z.i + 1), X.f), Y.f), Z.f); }
    amp *= 0.5;
  }
  let lo = 9, hi = -9; for (const x of sum) { if (x < lo) lo = x; if (x > hi) hi = x; } for (let i = 0; i < sum.length; i++) out[i] = Math.round((sum[i] - lo) / (hi - lo) * 255);
  const t = g.texture({ kind: '3d', width: N, height: N, depth: N, format: 'r8', filter: 'linear', wrap: 'repeat', name: 'mist' }); g.upload(t, out, { depth: N }); return t;
}
