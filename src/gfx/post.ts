import { LENS_GLSL } from './fx/lens.ts';
import { COMMON, HEAD, UNCOVERED } from './glsl.ts';

/** Joins this frame's jittered samples with everything seen before: smooths edges and rebuilds a larger picture from a smaller one. */
export const TAA_FRAGMENT = `${HEAD}${COMMON}${UNCOVERED}
in vec2 vUV; layout(location = 0) out vec4 o0; uniform sampler2D uNow, uVel, uDepth, uHist; uniform vec4 uOut; uniform float uReset;
vec3 toY(vec3 c) { return vec3(dot(c, vec3(0.25, 0.5, 0.25)), dot(c, vec3(0.5, 0.0, -0.5)), dot(c, vec3(-0.25, 0.5, -0.25))); }
vec3 fromY(vec3 c) { return vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }
/** one broken number would spread over the whole picture */ vec3 clean(vec3 c) { return any(isnan(c)) ? vec3(0.0) : clamp(c, 0.0, 6e4); }
vec3 squash(vec3 c) { return c / (1.0 + max3(c)); } vec3 unsquash(vec3 c) { return c / max(1.0 - max3(c), 1e-3); }
vec4 history(vec2 uv) { // sharp cubic lookup in five taps
  vec2 p = uv * uOut.xy, c = floor(p - 0.5) + 0.5, f = p - c, f2 = f * f, f3 = f2 * f, w0 = f2 - 0.5 * (f3 + f), w1 = 1.5 * f3 - 2.5 * f2 + 1.0, w3 = 0.5 * (f3 - f2), w2 = 1.0 - w0 - w1 - w3, w12 = w1 + w2;
  vec2 t0 = (c - 1.0) * uOut.zw, t12 = (c + w2 / w12) * uOut.zw, t3 = (c + 2.0) * uOut.zw;
  vec4 r = textureLod(uHist, vec2(t12.x, t0.y), 0.0) * w12.x * w0.y + textureLod(uHist, vec2(t0.x, t12.y), 0.0) * w0.x * w12.y + textureLod(uHist, t12, 0.0) * w12.x * w12.y + textureLod(uHist, vec2(t3.x, t12.y), 0.0) * w3.x * w12.y + textureLod(uHist, vec2(t12.x, t3.y), 0.0) * w12.x * w3.y;
  float k = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y; return max(r / k, 0.0);
}
void main() {
  vec2 size = uRes.xy, pos = vUV * size, jp = uJitter.xy * 0.5 * size, sp = pos + jp; ivec2 i0 = ivec2(floor(sp)), top = ivec2(size) - 1;
  vec3 sum = vec3(0.0), m1 = vec3(0.0), m2 = vec3(0.0), lo = vec3(1e9), hi = vec3(-1e9); float ws = 0.0, best = 0.0, zNear = -1.0, react = 0.0; ivec2 pn = i0;
  float scale = uOut.x / size.x, sharp = 1.6 * min(scale, 1.6);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    ivec2 p = clamp(i0 + ivec2(i, j), ivec2(0), top); vec4 t = texelFetch(uNow, p, 0); vec3 c = toY(squash(clean(t.rgb)));
    vec2 d = vec2(p) + 0.5 - sp; float w = exp(-dot(d, d) * sharp); sum += c * w; ws += w; best = max(best, w); m1 += c; m2 += c * c; lo = min(lo, c); hi = max(hi, c); react = max(react, t.a);
    float z = texelFetch(uDepth, p, 0).r; if (z > zNear) { zNear = z; pn = p; }
  }
  vec3 cur = sum / ws;
  vec2 vel; if (zNear <= 0.0) { vec3 r = viewRay(vUV); vec4 q = uPrevVPn * vec4(r, 0.0); vel = vUV - (q.xy / q.w * 0.5 + 0.5); } else vel = texelFetch(uVel, pn, 0).rg;
  vec2 huv = vUV - vel; float speed = length(vel * uOut.xy);
  // what hardly moves can be looked at longer, and with a wider glance: a twig before the sky must not vanish from the comparison in the frames in which no sample hits it
  float still = 1.0 - smoothstep(0.4, 3.0, speed), many = 9.0; if (still > 0.0) for (int q = 0; q < 8; q++) { ivec2 o = q < 4 ? ivec2(q < 2 ? -2 : 2, (q & 1) * 2 - 1) : ivec2((q & 1) * 2 - 1, q < 6 ? -2 : 2); vec3 c = toY(squash(clean(texelFetch(uNow, clamp(i0 + o, ivec2(0), top), 0).rgb))); m1 += c * still; m2 += c * c * still; many += still; lo = min(lo, mix(lo, c, still)); hi = max(hi, mix(hi, c, still)); }
  m1 /= many; m2 /= many; vec3 sd = sqrt(max(m2 - m1 * m1, 0.0));
  if (uReset > 0.5 || any(lessThan(huv, vec2(0.0))) || any(greaterThan(huv, vec2(1.0)))) { o0 = vec4(unsquash(fromY(cur)), 1.0); return; }
  vec4 h = history(huv); vec3 hc = toY(squash(clean(h.rgb))); float n = isnan(h.a) ? 0.0 : h.a;
  float gamma = mix(1.45, 0.95, saturate(speed * 0.06)) + 0.55 * still; vec3 a = max(lo, m1 - sd * gamma), b = min(hi, m1 + sd * gamma); a = min(a, cur); b = max(b, cur);
  vec3 mid = 0.5 * (a + b), ext = 0.5 * (b - a) + 1e-4, dv = hc - mid, u = abs(dv / ext); float over = max3(u); vec3 clipped = over > 1.0 ? mid + dv / over : hc;
  n = min(n, mix(32.0, 10.0, saturate(speed * 0.04)) + 28.0 * still); n *= over > 1.0 ? 1.0 / (1.0 + (over - 1.0) * 0.45) : 1.0; n = mix(n, 1.0, saturate(react * 0.75));
  if (uncovered(uDepth, uVel, huv, zNear > 0.0 ? (uPrevVPn * vec4(viewRay(vUV) * linearDepth(zNear) + uCamDelta.xyz, 1.0)).w : linearDepth(0.0), vel, 1.5 * uRes.zw)) { n = 0.0; cur = clipped = mix(cur, m1, 0.5); } // one look alone is coarse: it borrows from its neighbours
  float conf = saturate(best * 1.15); float k = conf / (n + conf); k = max(k, mix(0.035, 0.016, still) * conf);
  float lc = cur.x, lh = clipped.x; // calm twinkling edges
  k *= 1.0 - 0.35 * saturate(abs(lc - lh) / max(max(lc, lh), 0.08)) * step(speed, 1.5);
  vec3 o = mix(clipped, cur, saturate(k)); o0 = vec4(unsquash(fromY(o)), n + conf);
}`;

/** brightness of the whole picture, for the eye's adjustment */
export const METER_FRAGMENT = `${HEAD}${COMMON} in vec2 vUV; layout(location = 0) out vec4 o0; uniform sampler2D uT;
void main() { vec3 c = textureLod(uT, vUV, 0.0).rgb; vec2 q = (vUV - vec2(0.5, 0.42)) * vec2(1.5, 1.7); float w = exp(-dot(q, q) * 2.2) + 0.08; o0 = vec4(log2(clamp(luma(c), 1e-4, 200.0)) * w, w, 0.0, 1.0); }`;
export const ADAPT_FRAGMENT = `${HEAD}${COMMON} layout(location = 0) out vec4 o0; uniform sampler2D uT, uOld; uniform vec4 uK; // top level, amount, base exposure, reset
void main() { vec2 m = textureLod(uT, vec2(0.5), uK.x).rg; float avg = m.x / max(m.y, 1e-4), want = uK.z * exp2((-2.35 - avg) * uK.y); float old = texelFetch(uOld, ivec2(0), 0).r;
  float rate = want > old ? 1.1 : 2.2; o0 = vec4(uK.w > 0.5 || !(old > 0.0) ? want : old * pow(want / old, 1.0 - exp(-uTime.y * rate)), 0.0, 0.0, 1.0); }`;

/**
 * Local exposure: how bright it is around each place of the picture, kept apart by brightness, so that a lit window does not brighten the
 * dark wall next to it. 48 x 27 squares, 16 steps of brightness (from 8 stops below middle grey to 8 above) lying side by side in one picture;
 * each cell holds (sum of stops, count). The last pass reads it and brings very dark and very bright surroundings closer to the middle, the
 * way an eye wanders over a scene; what is small keeps its contrast.
 */
const GRID = 'const int GX = 48, GY = 27, GZ = 16;';
export const GRID_FILL_FRAGMENT = `${HEAD}${COMMON}${GRID} layout(location = 0) out vec4 o0; uniform sampler2D uT, uExposure;
void main() { ivec2 p = ivec2(gl_FragCoord.xy); int slice = p.x / GX; vec2 cell = vec2(p.x - slice * GX, p.y), sum = vec2(0.0); float middle = log2(0.18 / max(texelFetch(uExposure, ivec2(0), 0).r, 1e-6));
  for (int j = 0; j < 5; j++) for (int i = 0; i < 5; i++) { vec2 m = textureLod(uT, (cell + (vec2(i, j) + 0.5) / 5.0) / vec2(GX, GY), 0.0).rg; float L = m.x / max(m.y, 1e-4) - middle, w = max(0.0, 1.0 - abs(clamp((L + 8.0) * 0.9375, 0.0, 15.0) - float(slice))); sum += vec2(L, 1.0) * w; }
  o0 = vec4(sum / 25.0, 0.0, 1.0); }`;
export const GRID_BLUR_FRAGMENT = `${HEAD}${COMMON}${GRID} layout(location = 0) out vec4 o0; uniform sampler2D uT; uniform vec4 uWay;
void main() { ivec2 p = ivec2(gl_FragCoord.xy); int slice = p.x / GX; ivec2 c = ivec2(p.x - slice * GX, p.y); vec2 sum = vec2(0.0);
  for (int k = -4; k <= 4; k++) { ivec2 q = clamp(c + k * ivec2(uWay.xy), ivec2(0), ivec2(GX - 1, GY - 1)); float w = exp(-float(k * k) * 0.13); for (int s = -1; s <= 1; s++) { int z = slice + s; if (z < 0 || z >= GZ) continue; sum += texelFetch(uT, ivec2(z * GX + q.x, q.y), 0).rg * w * (s == 0 ? 1.0 : 0.6); } }
  o0 = vec4(sum / 13.0, 0.0, 1.0); }`;

export const DOWN_FRAGMENT = `${HEAD}${COMMON} in vec2 vUV; layout(location = 0) out vec4 o0; uniform sampler2D uT; uniform vec4 uTexel; uniform float uFirst;
vec3 g(float x, float y) { vec3 c = textureLod(uT, vUV + vec2(x, y) * uTexel.zw, 0.0).rgb; return min(c, vec3(400.0)); }
vec3 k4(vec3 a, vec3 b, vec3 c, vec3 d) { if (uFirst < 0.5) return (a + b + c + d) * 0.25; float wa = 1.0 / (1.0 + luma(a)), wb = 1.0 / (1.0 + luma(b)), wc = 1.0 / (1.0 + luma(c)), wd = 1.0 / (1.0 + luma(d)); return (a * wa + b * wb + c * wc + d * wd) / (wa + wb + wc + wd); }
void main() { vec3 a = g(-2., 2.), b = g(0., 2.), c = g(2., 2.), d = g(-2., 0.), e = g(0., 0.), f = g(2., 0.), h = g(-2., -2.), i = g(0., -2.), j = g(2., -2.), k = g(-1., 1.), l = g(1., 1.), m = g(-1., -1.), n = g(1., -1.);
  o0 = vec4(k4(k, l, m, n) * 0.5 + (k4(a, b, d, e) + k4(b, c, e, f) + k4(d, e, h, i) + k4(e, f, i, j)) * 0.125, 1.0); }`;
export const UP_FRAGMENT = `${HEAD}${COMMON} in vec2 vUV; layout(location = 0) out vec4 o0; uniform sampler2D uT, uBase; uniform vec4 uTexel; uniform float uMix;
void main() { vec2 t = uTexel.zw; vec3 s = textureLod(uT, vUV, 0.0).rgb * 4.0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) if (i != 0 || j != 0) s += textureLod(uT, vUV + vec2(i, j) * t, 0.0).rgb * (i == 0 || j == 0 ? 2.0 : 1.0); o0 = vec4(mix(textureLod(uBase, vUV, 0.0).rgb, s / 16.0, uMix), 1.0); }`;

/** Smears what moves, the way a film camera's shutter does. First the largest movement in each small square, then the smear itself. */
export const TILE_FRAGMENT = `${HEAD}${COMMON} in vec2 vUV; layout(location = 0) out vec4 o0; uniform sampler2D uVel, uDepth; uniform vec4 uK; // tile px, strength
vec2 vel(ivec2 p) { float z = texelFetch(uDepth, p, 0).r; if (z > 0.0) return texelFetch(uVel, p, 0).rg; vec2 uv = (vec2(p) + 0.5) * uRes.zw; vec4 q = uPrevVPn * vec4(viewRay(uv), 0.0); return uv - (q.xy / q.w * 0.5 + 0.5); }
void main() { ivec2 b = ivec2(gl_FragCoord.xy) * int(uK.x), top = ivec2(uRes.xy) - 1; vec2 m = vec2(0.0); float l = 0.0; int st = max(1, int(uK.x) / 8); for (int j = 0; j < int(uK.x); j += st) for (int i = 0; i < int(uK.x); i += st) { vec2 v = vel(min(b + ivec2(i, j), top)) * uK.y; float k = dot(v, v); if (k > l) { l = k; m = v; } } o0 = vec4(m, 0.0, 1.0); }`;
export const NEIGHBOUR_FRAGMENT = `${HEAD}${COMMON} in vec2 vUV; layout(location = 0) out vec4 o0; uniform sampler2D uT;
void main() { ivec2 p = ivec2(gl_FragCoord.xy), top = textureSize(uT, 0) - 1; vec2 m = vec2(0.0); float l = -1.0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 v = texelFetch(uT, clamp(p + ivec2(i, j), ivec2(0), top), 0).rg; float k = dot(v, v); if (k > l) { l = k; m = v; } } o0 = vec4(m, 0.0, 1.0); }`;
export const MOTION_FRAGMENT = `${HEAD}${COMMON} in vec2 vUV; layout(location = 0) out vec4 o0; uniform sampler2D uT, uVel, uDepth, uTiles, uNow; uniform vec4 uK, uOut; // tile px, strength, max (uv); uNow.a = how much dust, spray or smoke hangs there
/** a cloud was drawn out along its own way already: it must not be smeared again with the ground behind it */
float firm(vec2 uv) { return 1.0 - 0.92 * smoothstep(0.03, 0.45, textureLod(uNow, uv, 0.0).a); }
vec2 vel(vec2 uv, float z) { if (z > 0.0) return textureLod(uVel, uv, 0.0).rg * uK.y; vec4 q = uPrevVPn * vec4(viewRay(uv), 0.0); return (uv - (q.xy / q.w * 0.5 + 0.5)) * uK.y; }
vec2 lim(vec2 v) { float l = length(v); return l > uK.z ? v * uK.z / l : v; }
void main() {
  vec3 here = textureLod(uT, vUV, 0.0).rgb; float n0 = ign(gl_FragCoord.xy); vec2 jt = (vec2(n0, fract(n0 * 5.77)) - 0.5) * uK.x * uRes.zw * 0.9; vec2 big = lim(textureLod(uTiles, vUV + jt, 0.0).rg);
  float px = length(big * uOut.xy); if (px < 0.75) { o0 = vec4(here, 1.0); return; }
  float zc = textureLod(uDepth, vUV, 0.0).r, wc = linearDepth(zc); vec2 vc = lim(vel(vUV, zc)) * firm(vUV); float lc = length(vc * uOut.xy);
  const int N = 12; float k0 = 1.0 / max(lc, 1.0) + 0.04; vec3 sum = here * k0; float ws = k0; float noise = ign(gl_FragCoord.xy + 17.0) - 0.5;
  for (int i = 0; i < N; i++) {
    float t = (float(i) + 0.5 + noise) / float(N) - 0.5; vec2 dirv = (i & 1) == 0 ? big : (lc > 0.6 ? vc : big); vec2 q = vUV + dirv * t; if (any(lessThan(q, vec2(0.0))) || any(greaterThan(q, vec2(1.0)))) continue;
    float zs = textureLod(uDepth, q, 0.0).r, w = linearDepth(zs), ls = length(lim(vel(q, zs)) * uOut.xy) * firm(q), dist = abs(t) * length(dirv * uOut.xy);
    float front = saturate(1.0 + (wc - w) / (0.03 * min(wc, w) + 0.05)), behind = saturate(1.0 + (w - wc) / (0.03 * min(wc, w) + 0.05));
    float a = front * saturate(1.0 - dist / max(ls, 0.5) + 0.5) + behind * saturate(1.0 - dist / max(lc, 0.5) + 0.5) * saturate(lc) + (saturate(1.0 - dist / max(ls, 0.5)) * saturate(1.0 - dist / max(lc, 0.5))) * 2.0;
    sum += min(textureLod(uT, q, 0.0).rgb, vec3(60.0)) * a; ws += a;
  }
  o0 = vec4(sum / max(ws, 1e-3), 1.0);
}`;

/** What lies nearer or farther than the focus melts into soft discs. Two passes: the discs, then a small one that calms the grain they leave. */
export const DEFOCUS_FRAGMENT = `${HEAD}${COMMON} in vec2 vUV; layout(location = 0) out vec4 o0; uniform sampler2D uT, uDepth; uniform vec4 uK, uOut; // focus metres, disc size far away (px), largest disc (px), pass
float disc(float w) { return min(abs(w - uK.x) / max(w, 0.05) * uK.y, uK.z); }
void main() {
  float wc = linearDepth(textureLod(uDepth, vUV, 0.0).r), cc = disc(wc); vec3 sum = min(textureLod(uT, vUV, 0.0).rgb, vec3(80.0)); float n = 1.0, spin = ign(gl_FragCoord.xy + uK.w * 37.0) * 6.2831853, R = uK.w < 0.5 ? uK.z : clamp(cc * 0.22, 0.8, 7.0);
  int N = uK.w < 0.5 ? 96 : 10; if (uK.w > 0.5 && cc < 0.6) { o0 = vec4(sum, 1.0); return; }
  if (uK.w < 0.5) { R = cc; for (int i = 0; i < 12; i++) { float a = float(i) * 2.39996 + spin; vec2 q = vUV + vec2(cos(a), sin(a)) * uK.z * sqrt((float(i) + 0.5) / 12.0) * uOut.zw; float w = linearDepth(textureLod(uDepth, q, 0.0).r); if (w < wc) R = max(R, disc(w)); } if (R < 0.6) { o0 = vec4(sum, 1.0); return; } }
  for (int i = 0; i < N; i++) {
    float rr = sqrt((float(i) + 0.5) / float(N)) * R, a = float(i) * 2.39996 + spin; vec2 q = vUV + vec2(cos(a), sin(a)) * rr * uOut.zw; float w = linearDepth(textureLod(uDepth, q, 0.0).r), c = disc(w);
    if (w > wc) c = min(c, cc * 1.6); // things behind do not spill over sharper things in front
    vec3 col = min(textureLod(uT, q, 0.0).rgb, vec3(80.0)); float m = uK.w < 0.5 ? smoothstep(rr - 0.8, rr + 0.8, c) : smoothstep(0.0, 1.0, c / max(cc, 0.3)); sum += mix(sum / n, col, m); n += 1.0;
  }
  o0 = vec4(sum / n, 1.0);
}`;

/** Film-like response, colour, lens and grain. `glass`: water, mud and snow sit on the camera. */
export const finalFragment = (glass: boolean) => `${HEAD}${COMMON}${glass ? `#define GLASS\n${LENS_GLSL}` : ''}
in vec2 vUV; layout(location = 0) out vec4 o0; uniform sampler2D uT, uBloom, uExposure, uGrid; uniform vec4 uLocal; // how much of the surroundings' distance from middle grey stays: above it, below it
uniform vec4 uOut, uGradeA, uLift, uGain, uLens; // contrast sat warmth grain | bloom vignette aberration sharpen
const mat3 TO2020 = mat3(vec3(0.6274, 0.0691, 0.0164), vec3(0.3293, 0.9195, 0.0880), vec3(0.0433, 0.0113, 0.8956)), FROM2020 = mat3(vec3(1.6605, -0.1246, -0.0182), vec3(-0.5876, 1.1329, -0.1006), vec3(-0.0728, -0.0083, 1.1187));
const mat3 INSET = mat3(vec3(0.856627153315983, 0.137318972929847, 0.11189821299995), vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903), vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859));
const mat3 OUTSET = mat3(vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826), vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294), vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405));
vec3 curve(vec3 x) { vec3 x2 = x * x, x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232; }
vec3 film(vec3 c) {
  // contrast = how many stops the film covers: 1 is a flat log picture (16.5 stops); mid grey stays where it is
  c = INSET * (TO2020 * max(c, 0.0)); c = saturate((log2(max(c, 1e-10)) + 2.47393) * uGradeA.x / 16.5 + 0.60606); c = curve(c);
  c = max(c * uGain.rgb + uLift.rgb, 0.0); float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = l + (c - l) * uGradeA.y * 1.12;
  c = OUTSET * c; return saturate(FROM2020 * pow(max(c, 0.0), vec3(2.2)));
}
vec3 fetch(vec2 uv) { return textureLod(uT, uv, 0.0).rgb; }
/** stops above middle grey around this place, among things about as bright as L */
float around(vec2 uv, float L) {
  float z = clamp((L + 8.0) * 0.9375, 0.0, 14.999), z0 = floor(z); vec2 q = clamp(uv * vec2(48.0, 27.0), vec2(0.5), vec2(47.5, 26.5)) / vec2(768.0, 27.0);
  vec2 m = mix(textureLod(uGrid, q + vec2(z0 / 16.0, 0.0), 0.0).rg, textureLod(uGrid, q + vec2((z0 + 1.0) / 16.0, 0.0), 0.0).rg, z - z0); return m.y > 1e-5 ? m.x / m.y : L;
}
void main() {
  vec2 q = vUV - 0.5, at = vUV; float r2 = dot(q, q); vec2 shift = q * r2 * uLens.z;
#ifdef GLASS
  vec4 wet = lensDrops(vUV); at = clamp(vUV + wet.xy * 0.6, 0.001, 0.999);
#endif
  vec3 c = fetch(at);
  if (uLens.z > 0.0) { c.r = fetch(at - shift).r; c.b = fetch(at + shift).b; }
  if (uLens.w > 0.0) { // sharpen only where there is room to
    vec3 a = fetch(at + vec2(0, uOut.w)), b = fetch(at - vec2(0, uOut.w)), d = fetch(at + vec2(uOut.z, 0)), e = fetch(at - vec2(uOut.z, 0));
    float lc = luma(c), la = luma(a), lb = luma(b), ld = luma(d), le = luma(e), mn = min(lc, min(min(la, lb), min(ld, le))), mx = max(lc, max(max(la, lb), max(ld, le))); float amt = sqrt(saturate(min(mn, 4.0 - mx) / max(mx, 1e-4))) * uLens.w * 0.2;
    float s = (lc + (4.0 * lc - la - lb - ld - le) * amt); c *= clamp(s / max(lc, 1e-4), 0.5, 2.0);
  }
#ifdef GLASS
  if (wet.z > 0.004) { /* the glass is far too close to be sharp: a drop is a soft smear of what lies behind it, without a rim */
    vec3 b = vec3(0.0); float R = 0.005 + 0.017 * wet.z; for (int i = 0; i < 14; i++) { float a = float(i) * 2.39996, k = sqrt((float(i) + 0.5) / 14.0) * R; b += min(fetch(clamp(at + vec2(cos(a) / uLensFx2.x, sin(a)) * k, 0.001, 0.999)), vec3(40.0)); }
    c = mix(c, b / 14.0, smoothstep(0.0, 0.30, wet.z));
  }
#endif
  if (uMisc3.x > 0.5) { o0 = vec4(pow(saturate(fetch(vUV)), vec3(1.0 / 2.2)), 1.0); return; }
  vec3 bloom = textureLod(uBloom, vUV, 0.0).rgb; float ex = texelFetch(uExposure, ivec2(0), 0).r, near = around(at, log2(max(luma(c), 1e-7) * ex / 0.18));
  c *= exp2(clamp(near * ((near > 0.0 ? uLocal.x : uLocal.y) - 1.0), -2.5, 2.5)); c = mix(c, bloom, uLens.x); c *= ex * exp2(uLift.w); c *= mix(vec3(1.0), vec3(1.06, 1.0, 0.92), uGradeA.z * 4.0);
#ifdef GLASS
  // a drop is a small lens: a dark rim below, the sky gathered above; snow is milky; mud lets next to nothing through
  c *= 1.0 - 0.16 * wet.z * (1.0 - wet.z); c = mix(c, c * 0.6 + vec3(0.25) * dot(c, vec3(0.33)) + 0.02, uLensFx.z * wet.z * 0.7); c = mix(c, c * vec3(0.46, 0.41, 0.35), wet.w * 0.85);
#endif
  c *= 1.0 - uLens.y * smoothstep(0.12, 0.62, r2 * 1.35);
  c = film(c); c = pow(c, vec3(1.0 / 2.2));
  float g = hash21(gl_FragCoord.xy + fract(uTime.x * 7.13) * 511.0) + hash21(gl_FragCoord.xy * 1.37 + fract(uTime.x * 3.7) * 311.0) - 1.0; float l = luma(c);
  c += g * (uGradeA.w * 0.62 * (0.35 + 0.65 * (1.0 - abs(2.0 * l - 1.0))) + 1.0 / 255.0);
  o0 = vec4(c, 1.0);
}`;
