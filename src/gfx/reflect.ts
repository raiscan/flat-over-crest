import { FrameBlock, moveShadows, View } from './frame.ts';
import type { Device, Program, Target, Tex } from './gl.ts';
import { COMMON, FULL_VERTEX, GBUFFER_READ, HEAD, SURFACE, UNCOVERED } from './glsl.ts';
import { CAR_TRACE_GLSL } from './carrays.ts';
import { MAPS_GLSL } from './maps.ts';
import type { V3 } from './mat.ts';
import { DUST_GLSL } from './fx/puffs.ts';
import { SKY_GLSL, type Sky } from './sky.ts';

const FACES: [V3, V3][] = [[[1, 0, 0], [0, -1, 0]], [[-1, 0, 0], [0, -1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, -1]], [[0, 0, 1], [0, -1, 0]], [[0, 0, -1], [0, -1, 0]]];

/** The world as seen from the car, all round, redrawn one side per frame. Two finished pictures are blended while a third is being made. */
export class Probe {
  private cubes: { tex: Tex; faces: Target[]; pos: V3 }[] = []; private next = 0; private face = 0; private blend = 0; ready = 0;
  readonly views: View[]; readonly blocks: FrameBlock[]; readonly skyP: Program;
  constructor(private g: Device, clip: boolean, readonly size = 256) {
    const depth = g.texture({ width: size, height: size, format: 'd24', filter: 'nearest' });
    for (let i = 0; i < 3; i++) { const tex = g.texture({ kind: 'cube', width: size, height: size, format: 'r11g11b10f', levels: 0, filter: 'mip', name: 'surroundings' }); this.cubes.push({ tex, faces: FACES.map((_, f) => g.target([tex], depth, { layer: f })), pos: [0, 0, 0] }); }
    this.views = FACES.map(() => new View(clip)); this.blocks = FACES.map(() => new FrameBlock(g));
    this.skyP = g.program('probe:sky', FULL_VERTEX, `${HEAD}${COMMON}${SKY_GLSL}in vec2 vUV; layout(location = 0) out vec4 o0; void main() { vec3 d = normalize(viewRay(vUV)), c = skyAt(d, 2.0); if (d.y < 0.0) c = mix(c, uBounce.rgb, saturate(-d.y * 6.0)); vec3 T = fogThrough(fogSky(d)); o0 = vec4(min(c * T + (fogAmbient(d) + fogSun(d)) * (1.0 - T), vec3(500.0)), 1.0); }`);
  }
  restart() { this.ready = 0; this.face = 0; this.blend = 0; }
  /** where the next side will be drawn from; returns the sides to draw this frame */
  plan(at: V3, main: FrameBlock, cam: V3, shadow: ArrayLike<number> | null): number[] {
    const target = this.cubes[this.next]; if (this.face === 0) target.pos = [...at]; const faces = this.ready < 2 ? [0, 1, 2, 3, 4, 5] : [this.face]; if (this.ready < 2) target.pos = [...at];
    for (const f of faces) {
      const v = this.views[f], b = this.blocks[f], [fw, up] = FACES[f], right: V3 = [fw[1] * up[2] - fw[2] * up[1], fw[2] * up[0] - fw[0] * up[2], fw[0] * up[1] - fw[1] * up[0]];
      v.basis(target.pos, right, up, [-fw[0], -fw[1], -fw[2]]); v.fov = Math.PI / 2; v.aspect = 1; v.near = 0.4; v.update(); v.keep(); b.copy(main); v.write(b, this.size, this.size);
      if (shadow) moveShadows(b, shadow, [target.pos[0] - cam[0], target.pos[1] - cam[1], target.pos[2] - cam[2]]);
    }
    return faces;
  }
  render(faces: number[], sky: Sky, draw: (face: number) => void) {
    const g = this.g, c = this.cubes[this.next];
    for (const f of faces) { g.setTarget(c.faces[f]); this.blocks[f].use(); g.blend('none'); this.skyP.use().t('uSky', sky.tex).f('uSkyTurn', sky.turn); g.full(this.skyP); g.clearDepth(); g.depth(true, true); draw(f); }
    if (this.ready < 2) { g.mips(c.tex); this.ready++; this.next = (this.next + 1) % 3; this.blend = 1; this.face = 0; return; }
    this.face++; this.blend = Math.min(1, this.blend + 1 / 6); if (this.face === 6) { g.mips(c.tex); this.face = 0; this.next = (this.next + 1) % 3; this.blend = 0; }
  }
  /** newest finished, and the one before it */
  bind(p: Program, cam: V3) {
    const b = this.cubes[(this.next + 2) % 3], a = this.cubes[(this.next + 1) % 3]; p.t('uProbeA', a.tex).t('uProbeB', b.tex).f('uProbeOn', this.ready > 1 ? 1 : 0);
    p.f('uProbePosA', a.pos[0] - cam[0], a.pos[1] - cam[1], a.pos[2] - cam[2], 0).f('uProbePosB', b.pos[0] - cam[0], b.pos[1] - cam[1], b.pos[2] - cam[2], Math.min(1, this.blend + 1 / 6));
  }
}

export const PROBE_GLSL = `uniform samplerCube uProbeA, uProbeB; uniform vec4 uProbePosA, uProbePosB; uniform float uProbeOn;
/** the surroundings in direction d; hit = where that ray ends (camera-relative), so that near things line up */
vec3 probeAt(vec3 hit, vec3 d, float dist, float lod) { vec3 a = dist < 900.0 ? hit - uProbePosA.xyz : d, b = dist < 900.0 ? hit - uProbePosB.xyz : d; return mix(textureLod(uProbeA, a, lod).rgb, textureLod(uProbeB, b, lod).rgb, uProbePosB.w); }
`;

/** One mirrored ray per pixel: first through the picture itself, then through the map of the hills and the forest, then the sky. */
export const REFLECT_FRAGMENT = `${HEAD}${COMMON}${SURFACE}${GBUFFER_READ}${SKY_GLSL}${MAPS_GLSL}${PROBE_GLSL}
in vec2 vUV; layout(location = 0) out vec4 o0; uniform sampler2D uPrev, uVel; uniform vec4 uTrace; uniform float uDustOn; // scale, trace world, max roughness
${CAR_TRACE_GLSL}${DUST_GLSL}
vec3 toScreen(vec3 rel) { vec4 c = uVP * vec4(rel, 1.0); return vec3(c.xy / c.w * 0.5 + 0.5, uCam.w / c.w); }
/** bends the mirror direction the way a rough surface would (samples the visible part of the bumps) */
vec3 bend(vec3 V, vec3 N, float a, vec2 u) {
  mat3 B = basisOf(N); vec3 v = V * B; vec3 vh = normalize(vec3(a * v.x, a * v.y, max(v.z, 1e-3))); float phi = 6.2831853 * u.x, z = fma1(1.0 - u.y, 1.0 + vh.z, -vh.z), s = sqrt(saturate(1.0 - z * z)); vec3 h = vec3(s * cos(phi), s * sin(phi), z) + vh; h = normalize(vec3(a * h.x, a * h.y, max(h.z, 0.0)));
  return reflect(-V, normalize(B * h));
}
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy * uTrace.x); float z = texelFetch(uDepth, px, 0).r; if (z <= 0.0) { o0 = vec4(0.0); return; }
  Surf s = readSurf(px); float rough = s.model == MODEL_COAT ? 0.05 : s.rough; if (rough > uTrace.z || s.model == MODEL_GLOW) { o0 = vec4(0.0); return; }
  vec2 uv = (vec2(px) + 0.5) * uRes.zw; vec3 rel = viewRay(uv) * linearDepth(z), V = -normalize(rel), N = s.normal; if (dot(N, V) < 0.02) N = normalize(N + V * (0.02 - dot(N, V)));
  float a = rough * rough; vec2 u = vec2(ign(gl_FragCoord.xy), ign(gl_FragCoord.yx + 47.3)); u.y *= 0.85; vec3 R = rough < 0.045 ? reflect(-V, N) : bend(V, N, a, u);
  if (R.y < -0.02 && N.y > 0.7) R = normalize(vec3(R.x, 0.01, R.z)); // rays into the ground come back out
  vec3 from = rel + s.normal * (0.004 + 0.002 * linearDepth(z)); float w0 = linearDepth(z); vec3 color = vec3(0.0); float dist = -1.0;
  // ---- through the picture
  { float far = 120.0; vec3 fwd = uRay0.xyz + uRay1.xyz * uJitter.x + uRay2.xyz * uJitter.y; float dw = dot(R, normalize(fwd)); if (dw < 0.0) far = min(far, (w0 - uCam.w * 1.5) / -dw);
    vec3 A = toScreen(from), Bs = toScreen(from + R * far); vec3 D = Bs - A; vec2 lim = max((1.0 - A.xy) / max(D.xy, 1e-6), -A.xy / min(D.xy, -1e-6)); lim = vec2(D.x > 0.0 ? (1.0 - A.x) / D.x : D.x < 0.0 ? -A.x / D.x : 1e9, D.y > 0.0 ? (1.0 - A.y) / D.y : D.y < 0.0 ? -A.y / D.y : 1e9); float end = min(1.0, min(lim.x, lim.y));
    const int N1 = 36; float prev = 0.0, jit = fract(u.x * 3.7 + 0.2), best = -1.0; float pix = length(D.xy * uRes.xy) * end; float pw = pix > 200.0 ? 1.6 : 1.0;
    if (pix > 2.0) for (int i = 0; i < N1; i++) {
      float t = pow((float(i) + jit) / float(N1), pw) * end; vec3 q = A + D * t; float zb = texelFetch(uDepth, ivec2(q.xy * uRes.xy), 0).r; float wr = uCam.w / max(q.z, 1e-7), wb = linearDepth(zb);
      if (wr > wb && zb > 0.0) { float thick = 0.12 + wb * 0.02 + abs(uCam.w / max(A.z + D.z * prev, 1e-7) - wr);
        if (wr - wb < thick) { float lo = prev, hi = t; for (int k = 0; k < 5; k++) { float m = 0.5 * (lo + hi); vec3 qm = A + D * m; if (uCam.w / max(qm.z, 1e-7) > linearDepth(texelFetch(uDepth, ivec2(qm.xy * uRes.xy), 0).r)) hi = m; else lo = m; } best = hi; break; } }
      prev = t; }
    if (best >= 0.0) { vec3 q = A + D * best; ivec2 hp = ivec2(q.xy * uRes.xy); vec3 hr = viewRay(q.xy) * linearDepth(texelFetch(uDepth, hp, 0).r); vec3 hn = octDecode(texelFetch(uG1, hp, 0).xy); vec2 pv = q.xy - texelFetch(uVel, hp, 0).rg; vec2 e = min(pv, 1.0 - pv);
      if (min(e.x, e.y) > 0.0 && dot(hn, R) < 0.25) { color = min(textureLod(uPrev, pv, 0.0).rgb, vec3(40.0)); dist = max(0.02, length(hr - rel)); } }
  }
  // ---- through the world
  if (dist < 0.0) {
    float tHit = 2000.0; vec3 world = from + uCam.xyz; bool tree = false;
    vec3 carColor; float carT = seeCar(from, R, s.normal, 60.0, carColor); if (carT < 0.0) carT = 1e9;
    if (uTrace.y > 0.5) { float t = 0.25 + 0.6 * u.x, last = 0.0, tau = 0.0, cut = -log(max(1e-3, 1.0 - u.x * 0.98));
      for (int i = 0; i < 30; i++) { if (t > carT) break; vec3 p = world + R * t; vec2 m = (p.xz - uMap.xy) * uMap.zw; if (any(lessThan(m, vec2(0.0))) || any(greaterThan(m, vec2(1.0))) || p.y > world.y + 60.0) break; float gr = textureLod(uGroundMap, m, 0.0).r; if (p.y < gr - 0.15) { tHit = t; break; }
        vec3 c = textureLod(uCanopyMap, m, min(3.0, t * 0.02)).rgb; float up = p.y - gr; float dens = up < c.r ? (up > c.b ? c.g * 0.75 : c.g * 0.09) : 0.0; tau += dens * (t - last); if (tau > cut) { tHit = t; tree = true; break; } last = t; t += 0.45 + t * 0.17; } }
    if (carT < tHit) { color = carColor; dist = carT; }
    else { float lod = sqrt(rough) * 5.0; vec3 hit = from + R * min(tHit, 2000.0);
      if (tHit > 1500.0) { vec3 d = normalize(vec3(R.x, max(R.y, 0.0), R.z)); color = skyAt(d, 1.0 + rough * 6.0); vec3 T = fogThrough(fogSky(d)); color = color * T + (fogAmbient(d) + fogSun(d)) * (1.0 - T); dist = 1500.0; }
      else { color = uProbeOn > 0.5 ? probeAt(hit, R, tHit, lod) : uBounce.rgb; if (tree) { float od = fogDepth(hit); vec3 T = fogThrough(od), dark = vec3(0.022, 0.028, 0.017) * shIrradiance(vec3(0.0, 1.0, 0.0)) * 1.6; vec3 seen = dark * T + (fogAmbient(R) + fogSun(R)) * (1.0 - T); color = mix(seen, min(color, seen * 2.5 + 0.02), 0.6); } dist = tHit; } }
  }
  if (uDustOn > 0.5) { vec4 du = dustMirror(rel, R, uDepth); color = color * (1.0 - du.a) + du.rgb; } // dust, spray and snow hang in front of what is mirrored
  o0 = vec4(color, dist);
}`.replace('fma1(1.0 - u.y, 1.0 + vh.z, -vh.z)', '((1.0 - u.y) * (1.0 + vh.z) - vh.z)');

/** steadies the single noisy rays: neighbours now, and what this spot mirrored before */
export const REFLECT_BLEND_FRAGMENT = `${HEAD}${COMMON}${SURFACE}${GBUFFER_READ}${UNCOVERED}
in vec2 vUV; layout(location = 0) out vec4 o0; uniform sampler2D uNow, uHist, uVel; uniform vec4 uTrace; uniform float uReset;
vec3 sq3(vec3 c) { return c / (1.0 + luma(c)); } vec3 un3(vec3 c) { return c / max(1.0 - luma(c), 1e-3); }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), top = textureSize(uNow, 0) - 1; vec4 c = texelFetch(uNow, p, 0); if (c.a <= 0.0) { o0 = vec4(0.0); return; }
  ivec2 px = ivec2(gl_FragCoord.xy * uTrace.x); Surf s = readSurf(px); float rough = s.model == MODEL_COAT ? 0.05 : s.rough, z = texelFetch(uDepth, px, 0).r, w = linearDepth(z); vec3 rel = viewRay((vec2(px) + 0.5) * uRes.zw) * w;
  vec3 sum = sq3(c.rgb), m1 = sum, m2 = sum * sum; float ws = 1.0, n = 1.0; float rad = rough < 0.06 ? 1.0 : 1.0 + rough * 5.0; float d = c.a;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { if (i == 0 && j == 0) continue; ivec2 q = clamp(p + ivec2(round(vec2(i, j) * rad)), ivec2(0), top); vec4 t = texelFetch(uNow, q, 0); if (t.a <= 0.0) continue; ivec2 qx = ivec2((vec2(q) + 0.5) * uTrace.x); float wq = linearDepth(texelFetch(uDepth, qx, 0).r); vec3 nq = octDecode(texelFetch(uG1, qx, 0).xy); vec3 k = sq3(t.rgb); m1 += k; m2 += k * k; n += 1.0;
    float g = max(0.0, 1.0 - abs(wq - w) / (0.03 * w)) * pow(saturate(dot(nq, s.normal)), mix(400.0, 12.0, saturate(rough * 3.0))) * (rough < 0.045 ? 0.12 : 0.75); sum += k * g; ws += g; d = min(d, t.a); }
  vec3 cur = sum / ws; m1 /= n; m2 /= n; vec3 sd = sqrt(max(m2 - m1 * m1, 0.0));
  vec2 uv = (vec2(px) + 0.5) * uRes.zw, vel = texelFetch(uVel, px, 0).rg; vec3 virt = rel + normalize(rel) * min(c.a, 400.0) * saturate(1.0 - rough * 3.0); vec4 pc = uPrevVPn * vec4(virt + uCamDelta.xyz, 1.0), pn = uVPn * vec4(virt, 1.0); vec2 mirrorV = (pn.xy / pn.w - pc.xy / pc.w) * 0.5;
  bool carried = length(vel) < 0.35 * length(mirrorV) - 0.0005 && s.model != MODEL_PLAIN; vec2 back = carried ? vel : mirrorV, huv = uv - back;
  vec3 o = cur; float cnt = 1.0;
  if (uReset < 0.5 && all(greaterThan(huv, vec2(0.0))) && all(lessThan(huv, vec2(1.0)))) { vec4 h = textureLod(uHist, huv, 0.0); if (h.a > 0.0 && !uncovered(uDepth, uVel, huv, (uPrevVPn * vec4(rel + uCamDelta.xyz, 1.0)).w, back, 1.5 * uTrace.x * uRes.zw)) { float g = 1.6; vec3 hc = clamp(sq3(h.rgb), m1 - sd * g - 0.01, m1 + sd * g + 0.01); cnt = min(h.a + 1.0, rough < 0.06 ? 8.0 : 20.0); o = mix(hc, cur, 1.0 / cnt); } }
  o0 = vec4(un3(o), cnt);
}`;
