import { AIR_GLSL } from './air.ts';
import { COMMON, FULL_VERTEX, GBUFFER_READ, HEAD, LAMP_GLSL, SHADOW, SURFACE } from './glsl.ts';
import { MAPS_GLSL } from './maps.ts';
import { PROBE_GLSL } from './reflect.ts';
import { CLOUDS_GLSL } from './sea/clouds.ts';
import { SKY_GLSL } from './sky.ts';

/** Light every pixel from the pictures the first pass left behind. */
export const LIGHT_FRAGMENT = `${HEAD}${COMMON}${SURFACE}${GBUFFER_READ}${SHADOW}${SKY_GLSL}${MAPS_GLSL}${PROBE_GLSL}${LAMP_GLSL}${AIR_GLSL}${CLOUDS_GLSL}
in vec2 vUV; layout(location = 0) out vec4 o0;
uniform sampler2D uAO, uRefl, uFarSun; uniform vec4 uWide, uPetal; // sunlight that came through a petal; w = 0 where nothing blooms
/** beyond the shadow pictures: is the sun behind trees or a hill? */
float farSun(vec3 world, bool leaf) { vec2 uv = (world.xz - uWide.xy) * uWide.zw; if (uWide.z <= 0.0 || any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return 1.0; vec2 v = textureLod(uFarSun, uv, 0.0).rg; return leaf ? v.g : v.r; }
/** how much of the sky a car leaves to the ground beside and under it. size: half width, half length, gap under the sills, height */
float shadeOf(vec3 rel, vec4 pos, vec4 turn, vec4 size) {
  if (pos.w < 0.5) return 1.0; vec3 q = rel - (pos.xyz - uCam.xyz); if (dot(q, q) > 40.0) return 1.0; q = qinv(turn, q); if (q.y > 0.28) return 1.0; float gap = size.z - q.y, top = size.w - q.y; vec2 d = abs(q.xz) - size.xy;
  if (max(d.x, d.y) < 0.0) { vec4 t = vec4(-d, size.xy * 2.0 + d); vec4 k = 0.5 * (1.0 - t / sqrt(t * t + gap * gap)); return saturate(k.x + k.y + k.z + k.w); }
  float t = length(max(d, 0.0)); return 1.0 - 0.5 * (1.0 - t / sqrt(t * t + top * top)) * (min(d.x, d.y) > 0.0 ? 0.8 : 1.0);
}
/** the red (and, going backwards, the white) of a car's tail on what lies behind it. m: tail, back, half length, half the distance between the lamps */
vec3 tailOf(vec3 rel, vec3 N, vec4 pos, vec4 turn, vec4 m) {
  vec3 c = vec3(0.0); if (m.x + m.y <= 0.0) return c; vec3 q = rel - (pos.xyz - uCam.xyz); if (dot(q, q) > 700.0) return c; q = qinv(turn, q); if (q.z < m.z - 0.05) return c; vec3 n = qinv(turn, N);
  for (int i = 0; i < 2; i++) { vec3 v = vec3(i == 0 ? -m.w : m.w, 0.72, m.z) - q; float d2 = dot(v, v); v *= inversesqrt(d2); c += (vec3(1.0, 0.035, 0.012) * m.x + m.y) * sq(saturate(-v.z)) * saturate(dot(n, v)) / (d2 + 0.5) / PI; } return c;
}
/** The other car's head lamps, as one. They throw no shadows but that of our own car, which is a box here. uRivPos.w = 1 + how strong they are */
vec3 rivalLamp(vec3 rel, out vec3 L) {
  L = vec3(0.0, 1.0, 0.0); float power = uRivPos.w - 1.0; if (power <= 0.0) return vec3(0.0); vec3 nose = uRivPos.xyz - uCam.xyz + qrot(uRivQuat, vec3(0.0, 0.68, -uRivSize.y - 0.06)), v = nose - rel; float d2 = dot(v, v); if (d2 > 26000.0) return vec3(0.0);
  L = v * inversesqrt(d2); float k = beam(qinv(uRivQuat, -L)) * 2.0 / (1.7 + d2 * 0.0085); if (k <= 0.0) return vec3(0.0);
  if (uCarPos.w > 0.5) { vec3 h = vec3(uMisc0.x, uMisc0.w * 0.5, uMisc0.y), o = qinv(uCarQuat, rel - (uCarPos.xyz - uCam.xyz)) - vec3(0.0, h.y + 0.15, 0.0), d = qinv(uCarQuat, v), t = 1.0 / (d + (1.0 - step(1e-6, abs(d))) * 1e-6), a = (-h - o) * t, b = (h - o) * t, mn = min(a, b), mx = max(a, b); float from = max3(mn), to = min(mx.x, min(mx.y, mx.z)); if (from > 0.0 && from < 1.0 && from < to) return vec3(0.0); }
  return vec3(1.10, 0.90, 0.64) * (power * k);
}
vec3 probe(vec3 rel, vec3 d, float rough, float seen) {
  if (uProbeOn < 0.5) return skyAt(d, 1.0 + rough * 7.0) * mix(seen, 1.0, saturate(d.y * 1.5));
  return probeAt(rel + d * 30.0, d, 30.0, sqrt(rough) * 6.0);
}
/** small shadows the shadow pictures are too coarse for: a short walk through the depth picture towards the sun */
float contact(vec3 rel, vec3 N, float w, float noise) {
  float way = clamp(0.06 + w * 0.022, 0.1, 0.9), st = way / 8.0; vec3 p0 = rel + N * (0.004 + 0.0016 * w);
  for (int i = 0; i < 8; i++) { vec3 p = p0 + uSun.xyz * st * (float(i) + 0.3 + noise * 0.7); vec4 c = uVPn * vec4(p, 1.0); vec2 uv = c.xy / c.w * 0.5 + 0.5; if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return 1.0; float d = textureLod(uDepth, uv, 0.0).r; if (d <= 0.0) continue; float gap = c.w - linearDepth(d); if (gap > 0.004 + 0.0025 * w && gap < 0.12 + way * 0.8) return float(i) / 8.0 * 0.5; }
  return 1.0;
}
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy); float z = texelFetch(uDepth, px, 0).r; vec3 ray = viewRay(vUV), dir = normalize(ray); float pixel = length(dFdx(dir));
  if (z <= 0.0) {
    vec3 c = skyAt(dir, 0.0); float night = max(uWeather.w, uMisc3.w); if (night > 0.0) c += stars(dir, pixel) * 0.42 * night; float cs = dot(dir, uSun.xyz);
    if (uSunCol.w > 0.0 && uSun.w > 0.0) { float ang = acos(clamp(cs, -1.0, 1.0)); c += uSunCol.rgb * smoothstep(0.0055, 0.0040, ang) * 900.0 * smoothstep(0.03, 0.012, uSunCol.w); }
    o0 = vec4(throughAir(c, dir, px, z, fogSky(dir), min(fogDepth(ray * uAir.y), fogSky(dir))), 0.0); return;
  }
  Surf s = readSurf(px); float zw = linearDepth(z), od = fogDepth(ray * zw), odNear = zw > uAir.y ? fogDepth(ray * uAir.y) : od; vec3 rel = ray * zw, world = rel + uCam.xyz, V = -dir, N = s.normal; float nv = saturate(abs(dot(N, V)) + 1e-4);
  float ao = texture(uAO, vUV).r; vec4 open = openness(world);
  float noise = ign(gl_FragCoord.xy);
  if (s.model == MODEL_GLOW) { vec3 c = s.albedo * s.param * 64.0; o0 = vec4(throughAir(c, dir, px, z, od, odNear), 0.0); return; }
  bool leaf = s.model == MODEL_LEAF; float bloom = leaf ? uPetal.w * smoothstep(0.0, 0.06, min(s.albedo.r, s.albedo.b * 1.25) - s.albedo.g) : 0.0; // pink and thin: more light goes through than through any leaf
  float gloss = leaf ? saturate((0.85 - s.rough) * 4.0) : 1.0; // one leaf shines; a whole crown, seen from afar, does not
  bool coat = s.model == MODEL_COAT; float metal = s.model == MODEL_PLAIN ? s.param : 0.0, clean = 1.0;
  if (coat) { metal = s.param >= 0.5 ? 1.0 : 0.0; clean = saturate((s.param - 0.5 * metal) / 0.49); }
  vec3 base = s.albedo * (1.0 - metal), f0 = mix(vec3(0.04), s.albedo, metal); float rough = max(s.rough, 0.03), a = rough * rough;
  float dull = s.model == MODEL_PLAIN && s.param < 0.002 ? smoothstep(0.62, 0.88, rough) : 0.0; // turf, dust and gravel are full of holes: towards a low sun they glow, they do not shine like a lake. Cars write a little more than 0
  // ---- the sky's light, cut down by trees, banks and nearby things
  float occ = mix(min(ao, s.ao), 1.0, bloom * 0.45); vec3 bounced = 1.0 / (1.0 - s.albedo * 0.7 * (1.0 - occ)); // light between close surfaces keeps their colour
  float seen = open.r; vec3 lean = open.gba; float side = 0.75 + 0.5 * dot(N, lean);
  vec3 skyE = shIrradiance(normalize(N + lean * 0.35 * (1.0 - seen))) * seen * mix(1.0, side, 1.0 - seen);
  vec3 woodE = vec3(0.16, 0.17, 0.12) * uBounce.w * (1.0 - seen) * 0.75 + uBounce.rgb * saturate(0.5 - 0.5 * N.y) * mix(0.35, 1.0, seen) * (uSun.w > 0.0 ? 1.0 - 0.52 * saturate(0.35 - dot(N.xz, uSun.xz) / max(length(uSun.xz), 1e-3)) : 1.0); // from the forest and the ground; whatever faces away from the sun looks at ground in its own shadow
  vec3 E = (skyE + woodE) * occ * bounced * mix(1.0, shadeOf(rel, uCarPos, uCarQuat, uMisc0) * shadeOf(rel, uRivPos, uRivQuat, uRivSize), saturate(N.y * 2.0 - 0.6));
  const vec3 PETALS = vec3(1.05, 0.965, 0.985); if (bloom > 0.0) E = mix(E, luma(E) * PETALS * 1.18, 0.75 * bloom); // inside a cloud of flowers light comes from other flowers, not from the blue sky
  vec3 c = base * E;
  if (leaf) { vec3 behind = shIrradiance(-N); c += base * s.param * mix(behind, luma(behind) * PETALS, 0.75 * bloom) * seen * occ * mix(0.5, 0.95, bloom); }
  // ---- sun
  float sh = 1.0;
  if (uSun.w > 0.0) {
    float nl = dot(N, uSun.xyz), nlg = dot(s.geo, uSun.xyz); vec3 H = normalize(uSun.xyz + V);
    if (nl > 0.0 || leaf || s.model == MODEL_SNOW) {
      sh = sunShadow(rel, N, noise); if (sh > 0.0 && zw < 90.0 && nl > 0.0) sh *= mix(contact(rel, s.geo, zw, noise), 1.0, smoothstep(50.0, 90.0, zw)); if (zw > 380.0) sh = min(sh, mix(1.0, farSun(world, leaf), smoothstep(380.0, 460.0, zw))); if (uFog3.x > 0.0) sh *= cloudShade(world); sh = mix(sh, 1.0, 0.24 * bloom);
      float l = saturate(nl); vec3 S = uSunCol.rgb * sh;
      if (leaf) l = saturate(nl * 0.8 + 0.2);
      float nh = saturate(dot(N, H)), vh = saturate(dot(V, H)); vec3 F = schlick(f0, vh); F = mix(F, f0, 0.8 * dull);
      c += S * l * (base * (1.0 - F) / PI + F * ggxD(nh, a * a) * ggxV(nv, max(l, 1e-3), a) * gloss);
      if (coat) { float Fc = (0.04 + 0.96 * pow(1.0 - vh, 5.0)) * clean; c = c * (1.0 - Fc) + S * l * Fc * ggxD(nh, 0.0004) * ggxV(nv, max(l, 1e-3), 0.02); }
      if (leaf) { float through = saturate(-nl) * 0.7 + 0.3 * pow(saturate(dot(-uSun.xyz, V)), 4.0); c += S * base * s.param * through / PI * mix(vec3(1.05, 1.1, 0.75), uPetal.rgb, bloom); }
    }
  }
  // ---- the car's own lamps, and the red of its tail on the road behind
  if (uLampCol.w > 0.0) {
    vec3 L, S = lampAt(rel, L), own = abs(qinv(uCarQuat, rel - (uCarPos.xyz - uCam.xyz)) - vec3(0.0, 0.76, 0.0)); /* the car does not light itself */
    if (max3(S) > 1e-4 && any(greaterThan(own, vec3(1.15, 0.62, 2.6)))) {
      float nl = dot(N, L), l = saturate(nl); if (l > 0.0 || leaf) { c += S * base * ((0.02 + 0.08 * uWeather.z) * (0.4 + 0.6 * l) / PI); /* lit snow throws a little of the light on into the shadows */ /* where the light only grazes the ground, a hand's breadth is lifted out: real lamps are wide and snow glows, so ruts throw no ink */ S *= lampShadowSoft(rel + N * (0.02 + zw * 0.0015) + s.geo * (min(0.18, 0.02 + zw * 0.008) * (1.0 - smoothstep(0.05, 0.22, dot(s.geo, L)))), ign(gl_FragCoord.xy + 31.0)); vec3 H = normalize(L + V); float nh = saturate(dot(N, H)); vec3 F = schlick(f0, saturate(dot(V, H))); if (leaf) l = saturate(nl * 0.7 + 0.3);
        c += S * l * (base / PI + F * ggxD(nh, max(a * a, 0.002)) * ggxV(nv, max(l, 1e-3), a)); if (leaf) c += S * base * s.param * saturate(-nl) * 0.5 / PI; } }
  }
  c += base * (tailOf(rel, N, uCarPos, uCarQuat, uMisc1) + tailOf(rel, N, uRivPos, uRivQuat, uRivLamp));
  if (uRivPos.w > 1.0) { vec3 L, S = rivalLamp(rel, L); float l = saturate(dot(N, L)); if (l > 0.0 && max3(S) > 1e-4) { vec3 H = normalize(L + V); c += S * l * (base / PI + schlick(f0, saturate(dot(V, H))) * ggxD(saturate(dot(N, H)), max(a * a, 0.002)) * ggxV(nv, max(l, 1e-3), a)); } }
  // ---- what it mirrors
  vec3 R = reflect(-V, N); float horizon = saturate(1.0 + 1.3 * dot(R, s.geo)); vec3 dom = normalize(mix(N, R, saturate((1.0 - a) * (sqrt(1.0 - a) + a))));
  float specOcc = saturate(pow(nv + occ, exp2(-16.0 * a - 1.0)) - 1.0 + occ) * horizon * horizon; if (s.model == MODEL_CLOTH) specOcc *= 0.25; if (leaf) specOcc *= mix(0.12, 0.45, gloss); // a crown shades its own gloss
  vec3 mirror = probe(rel, dom, rough, seen) * mix(1.0, mix(0.35, 1.0, seen), smoothstep(0.3, 0.7, rough));
  vec4 near = texture(uRefl, vUV); float traced = near.a > 0.0 ? 1.0 - smoothstep(0.50, 0.60, rough) : 0.0; if (coat && near.a > 0.0) traced = 1.0; mirror = mix(mirror, near.rgb, traced);
  float follow = coat ? uWeather.w * 0.05 / (1.0 + zw * zw / 70.0) : 0.0; c += base * follow * nv; /* at night a faint light goes with the camera, for the paint alone */
  if (!coat) c += mirror * envBrdf(f0, rough, nv) * specOcc * (1.0 - 0.6 * dull);
  else { float Fc = (0.04 + 0.96 * pow(1.0 - nv, 5.0)) * clean * (metal > 0.5 ? 0.5 : 1.0); vec3 soft = probe(rel, dom, max(rough, metal > 0.5 ? 0.18 : 0.35), seen); if (metal > 0.5) { soft = mix(soft, mirror, 0.65 * clean); soft = mix(soft, luma(soft) * vec3(1.10, 1.0, 0.86), mix(0.45, 0.85, uWeather.w)) + vec3(1.08, 1.0, 0.88) * follow * mix(0.18, 1.0, nv * nv); } /* under green northern lights, and a little under blue sky, a golden car would turn green; the eye knows better */ c += soft * (metal > 0.5 ? mix(envBrdf(f0, rough, nv), f0 * envBrdf(vec3(1.0), rough, nv), 0.75) : envBrdf(f0, rough, nv)) * specOcc; /* real gold keeps its colour even where one looks along it */ c = c * (1.0 - Fc) + mirror * Fc * specOcc; }
  if (uMisc3.x > 0.5) { int m = int(uMisc3.x + 0.5); vec3 q = m == 1 ? s.albedo : m == 2 ? N * 0.5 + 0.5 : m == 3 ? vec3(rough) : m == 4 ? vec3(ao) : m == 5 ? vec3(seen) : m == 6 ? E : m == 7 ? mirror : m == 8 ? vec3(sh) : lean * 0.5 + 0.5; o0 = vec4(q, 0.0); return; }
  // ---- air
  o0 = vec4(throughAir(c, dir, px, z, od, odNear), 0.0);
}`;

/** Soft shade in corners and under things, from the depth picture, at half size. */
export const AO_FRAGMENT = `${HEAD}${COMMON}
in vec2 vUV; layout(location = 0) out vec4 o0; uniform sampler2D uDepth, uG1; uniform vec4 uHalf;
vec3 at(vec2 uv) { float d = textureLod(uDepth, uv, 0.0).r; return viewRay(uv) * linearDepth(d); }
void main() {
  float z = textureLod(uDepth, vUV, 0.0).r; if (z <= 0.0) { o0 = vec4(1.0); return; }
  vec3 P = viewRay(vUV) * linearDepth(z), N = octDecode(textureLod(uG1, vUV, 0.0).xy), V = normalize(-P); P += N * 0.002 * length(P) ; float w = linearDepth(z);
  float radius = 2.2, px = radius / w / length(uRay2.xyz) * 0.5; px = min(px, 0.22); float asp = uRes.y * uRes.z; float noise = ign(gl_FragCoord.xy), noise2 = fract(noise * 7.13 + 0.37), sum = 0.0;
  const int SLICES = 3, STEPS = 5;
  for (int i = 0; i < SLICES; i++) {
    float phi = (float(i) + noise) * PI / float(SLICES); vec2 om = vec2(cos(phi), sin(phi));
    vec3 D = normalize(uRay1.xyz) * om.x + normalize(uRay2.xyz) * om.y, ortho = D - dot(D, V) * V, axis = normalize(cross(D, V)), pn = N - axis * dot(N, axis); float pl = length(pn), sg = sign(dot(ortho, pn)), n = sg * acos(clamp(dot(pn, V) / max(pl, 1e-4), -1.0, 1.0));
    float vis = 0.0;
    for (int side = 0; side < 2; side++) {
      float dirs = side == 0 ? -1.0 : 1.0, low = cos(n + dirs * PI * 0.5), h = low;
      for (int j = 0; j < STEPS; j++) {
        float t = (float(j) + noise2) / float(STEPS); t *= t; vec2 o = vec2(om.x * asp, om.y) * px * (t + 0.006) * dirs; vec2 q = vUV + o; if (any(lessThan(q, vec2(0.0))) || any(greaterThan(q, vec2(1.0)))) break;
        vec3 S = at(q) - P; float l = length(S), k = saturate(1.0 - l / radius); float c = dot(S / max(l, 1e-4), V); h = max(h, mix(low, c, k));
      }
      float ha = n + clamp(dirs * acos(clamp(h, -1.0, 1.0)) - n, -PI * 0.5, PI * 0.5); vis += (cos(n) + 2.0 * ha * sin(n) - cos(2.0 * ha - n)) * 0.25;
    }
    sum += vis * pl;
  }
  o0 = vec4(pow(saturate(sum / float(SLICES)), 1.4), 0.0, 0.0, 1.0);
}`;
export const AO_BLUR_FRAGMENT = `${HEAD}${COMMON}
in vec2 vUV; layout(location = 0) out vec4 o0; uniform sampler2D uT, uDepth; uniform vec4 uHalf;
void main() { // 4x4 box over the dither pattern, respecting edges
  float w = linearDepth(textureLod(uDepth, vUV, 0.0).r), sum = 0.0, k = 0.0;
  for (int j = -2; j < 2; j++) for (int i = -2; i < 2; i++) { vec2 q = vUV + (vec2(i, j) + 0.5) * uHalf.zw; float d = linearDepth(textureLod(uDepth, q, 0.0).r); float g = max(0.02, 1.0 - abs(d - w) / (0.04 * w)); sum += textureLod(uT, q, 0.0).r * g; k += g; }
  o0 = vec4(sum / k, 0.0, 0.0, 1.0);
}`;
export { FULL_VERTEX };
