import type { Device, Program, Target, Tex } from '../gl.ts';
import { FULL_VERTEX } from '../glsl.ts';
import type { Rear } from '../rear.ts';
import type { Renderer } from '../renderer.ts';
import { bindShadow } from '../surface.ts';
import { FROM_VERTEX, HEAD, VEIL_GLSL, type Veil, type VeilContext } from '../veil.ts';
import { POOL_GLSL, Pool, pack } from './pool.ts';

/**
 * Dust, mist, spray clouds, powder snow, smoke: big soft pictures of clouds that always face the camera. Each picture carries the
 * light it would get from six directions, so one puff has a bright rim against the sun and a dark heart, and many together read
 * as one rolling mass. They cover much of the screen many times over, so they are drawn into a picture of half the size and
 * joined with the scene by depth (a third of the size on a 4K picture).
 *
 * Record: 2 = size at birth, size at the end (metres, half width), drag (1/s), lift (m/s, what is left once the throw has died)
 *         3 = ground height, thickness (optical depth at birth), colour, kind (0 billow, 1 wisp, 2 hugging the ground) + random
 */
const CAPACITY = 4096;

const VERTEX = `${HEAD}${FROM_VERTEX}${VEIL_GLSL}${POOL_GLSL(CAPACITY)}
out vec2 vUV; out vec3 vSun; flat out vec3 vFloor; flat out vec3 vL; flat out vec3 vTop; flat out vec3 vSide; flat out vec3 vLow; out vec3 vLamp; flat out vec4 vCol; flat out vec4 vSoft; flat out vec3 vWisp; flat out vec3 vFogT; flat out vec3 vFogS;
uniform vec3 uNear; uniform float uShade, uThin;
void main() {
  int id = particle(); vec4 a = rec(id, 0), b = rec(id, 1), c = rec(id, 2), d = rec(id, 3);
  float age = uTime.x - a.w, life = b.w, t = age / max(life, 1e-3);
  if (life <= 0.0 || age < 0.0 || t >= 1.0) { gl_Position = GONE; return; }
  float seed = fract(d.w), kind = floor(d.w), drag = max(c.z, 0.05), e = (1.0 - exp(-drag * age)) / drag;
  vec3 wind = vec3(uWind.x, 0.0, uWind.y) * (uWind.z * 5.0);
  vec3 p = a.xyz + b.xyz * e + (wind + vec3(0.0, c.w, 0.0)) * (age - e);
  // the air rolls: neighbours are carried together, more the longer they hang
  vec3 q = a.xyz * 0.21 + vec3(seed * 0.7, age * 0.11, seed * 1.3); float grow = min(age, 6.0) * (kind > 1.5 ? 0.25 : 0.5);
  p += (vec3(vnoise3(q), vnoise3(q + 17.0), vnoise3(q + 41.0)) - 0.5) * vec3(1.0, 0.55, 1.0) * grow;
  float s = mix(c.x, c.y, pow(t, 0.55));
  p.y = max(p.y, d.x + s * (kind > 1.5 ? 0.12 : 0.34));
  float od = d.y * pow(c.x / s, 0.8) * smoothstep(0.02, 0.24, age) * pow(1.0 - t, 1.3) * uThin;
  vec3 rel = p - uCam.xyz; float dist = length(rel);
  od *= saturate((dist - uNear.x - s * 0.2) / (uNear.y + s * 0.9)); // never a wall of colour right in front of the lens
  if (od < 0.004) { gl_Position = GONE; return; }
  if (uShade > 0.5) { // the shadow the puff throws: a soft dark patch on the ground, down-sun of it
    float drop = min((p.y - d.x) / max(uSun.y, 0.08), 14.0); vec3 at = p - uSun.xyz * drop; at.y = d.x + 0.03; vec2 away = normalize(uSun.xz + vec2(1e-4, 0.0)); float longer = min(1.0 / max(uSun.y, 0.25), 3.0);
    vec2 kk = CORNER[gl_VertexID]; vec3 ps = at - uCam.xyz + (vec3(away.x, 0.0, away.y) * kk.y * longer + vec3(-away.y, 0.0, away.x) * kk.x) * s;
    gl_Position = uVP * vec4(ps, 1.0); float tl = floor(fract(seed * 13.7) * 12.0); vUV = (vec2(mod(tl, 4.0), 3.0 - floor(tl * 0.25)) + vec2(kk.x * 0.5 + 0.5, 0.5 - kk.y * 0.5)) * 0.25;
    vCol = vec4(0.0, 0.0, 0.0, min(od, 1.5) * 0.30 / longer * (kind == 1.0 ? 0.4 : 1.0)); vSoft = vec4(-1.0, 0.0, 0.0, 0.0); vFloor = vec3(0.0); vSun = vec3(0.0); vL = vec3(0.0); vTop = vec3(0.0); vSide = vec3(0.0); vLow = vec3(0.0); vLamp = vec3(0.0); vWisp = vec3(0.0); vFogT = vec3(1.0); vFogS = vec3(0.0); return;
  }
  float ang = seed * 6.2831853 + age * (fract(seed * 7.13) - 0.5) * 0.45, ca = cos(ang), sa = sin(ang);
  vec3 R = camRight(), U = camUp(), B = camBack(), r2 = R * ca + U * sa, u2 = U * ca - R * sa;
  vec2 k = CORNER[gl_VertexID]; vec3 pos = rel + (r2 * k.x + u2 * k.y * (kind > 1.5 ? 0.45 : 1.0)) * s;
  // seen through an open shutter: whatever moves fast against the camera is drawn out along its way
  vec3 vel = b.xyz * exp(-drag * age) + (wind + vec3(0.0, c.w, 0.0)) * (1.0 - exp(-drag * age)), camV = uTime.y > 1e-4 ? uCamDelta.xyz / uTime.y : vec3(0.0), sm = (vel - camV) * uNear.z;
  vec2 s2 = vec2(dot(sm, R), dot(sm, U)), cd = vec2(dot(r2, R) * k.x + dot(u2, R) * k.y, dot(r2, U) * k.x + dot(u2, U) * k.y); float sl = min(length(s2), s * 3.0 + 0.5);
  if (sl > 1e-3) { vec2 sn = s2 / length(s2); pos += (R * sn.x + U * sn.y) * sl * 0.5 * sign(dot(cd, sn)); od *= s / (s + 0.35 * sl); }
  gl_Position = uVP * vec4(pos, 1.0);
  float tile = kind == 1.0 ? 12.0 + floor(fract(seed * 13.7) * 4.0) : floor(fract(seed * 13.7) * 12.0);
  vUV = (vec2(mod(tile, 4.0), 3.0 - floor(tile * 0.25)) + vec2(k.x * 0.5 + 0.5, 0.5 - k.y * 0.5)) * 0.25;
  vL = vec3(dot(uSun.xyz, r2), dot(uSun.xyz, u2), dot(uSun.xyz, B));
  vec4 open = openness(p); open.x = max(open.x, 0.4); /* along a road light comes in sideways too */ vec3 dir = rel / max(dist, 1e-3);
  float lit = uSun.w > 0.0 ? sunShadow(pos, vec3(0.0, 1.0, 0.0), fract(seed * 91.7 + dot(k, vec2(0.185, 0.37)))) : 0.0; // by corner, not by point: the two triangles share two corners, and where those disagree a straight edge stands in the dust
  vSun = uSunCol.rgb * lit;
  float high = saturate((p.y - d.x) / (1.0 + s * 0.8)); // deep in the plume less of the sky is seen
  vTop = shIrradiance(vec3(0.0, 1.0, 0.0)) * open.x * mix(0.6, 1.0, high);
  vSide = (shIrradiance(normalize(vec3(-dir.x, 0.25, -dir.z))) * 0.6 + shIrradiance(normalize(vec3(dir.x, 0.25, dir.z))) * 0.4) * mix(0.6, 1.0, open.x) + uBounce.rgb * (1.0 - open.x);
  vLow = uBounce.rgb * 2.2 + vTop * 0.22 + vSun * 0.06;
  vLamp = lampSpeck(pos, 0.45) + carGlow(pos) + lavaGlow(pos);
  vCol = vec4(unpack(d.z), od); vSoft = vec4(max(0.12, s * 0.45), dot(dir, uSun.xyz), ang, d.x - uCam.y); // how gently it ends at something solid, how near the sun, how far it is turned, where the ground is
  vFogT = fogThrough(fogDepth(rel)); vec3 haze = fogAmbient(dir); vFogS = (haze + fogSun(dir)) * (1.0 - vFogT); vFloor = haze * 0.55; // a cloud is never darker than half the mist behind it: the same sky lights both
  if (uLampCol.w > 0.0) { // looking into the lamps, the lit air between the camera and the puff lies over it like over everything else
    vec3 glow = vec3(0.0), L; for (int i = 1; i <= 3; i++) { vec3 at = rel * (float(i) * 0.25); vec3 c = lampAt(at, L); glow += c * phaseHG(dot(dir, L), 0.6); }
    vFogS += glow * (1.0 / 3.0) * (1.0 - exp(-fogDepth(rel) * uFog1.xyz * 2.0));
  } // the haze between the puff and the camera, once per puff
  vWisp = vec3(seed * 37.0, seed * 91.0, age * 0.22);
}`;

const FRAGMENT = `${HEAD}${VEIL_GLSL}
in vec2 vUV; in vec3 vSun; flat in vec3 vFloor; flat in vec3 vL; flat in vec3 vTop; flat in vec3 vSide; flat in vec3 vLow; in vec3 vLamp; flat in vec4 vCol; flat in vec4 vSoft; flat in vec3 vWisp; flat in vec3 vFogT; flat in vec3 vFogS;
uniform sampler2D uPuffA, uPuffB; uniform vec2 uScale;
layout(location = 0) out vec4 o;
/** How much of a lamp's light this spot hands on; from = towards the lamp. Tyre smoke is many thin puffs in a heap: lit evenly, as thin dust is, the thickest cloud would be a flat white shape. Here each puff has a light and a dark side, and so the cloud has too */
float billow(vec3 from, vec3 A, vec3 B) {
  vec3 q = mat3(uViewM) * from; float c = cos(vSoft.z), s = sin(vSoft.z); q.xy = vec2(q.x * c + q.y * s, q.y * c - q.x * s); vec3 w = q * q; // as the puff is turned
  float x = (q.x > 0.0 ? A.r : B.r) * w.x + (q.y > 0.0 ? A.g : B.g) * w.y + (q.z > 0.0 ? B.b : A.b) * w.z; return x * x * x;
}
void main() {
  vec4 A = textureLod(uPuffA, vUV, 0.0);
  if (vSoft.x < 0.0) { float a = vCol.a * A.a * saturate(1.0 - abs(sceneW(gl_FragCoord.xy * uScale.x) - 1.0 / gl_FragCoord.w) * 2.5); if (a < 0.003) discard; o = vec4(0.0, 0.0, 0.0, a); return; }
  // the edge of every puff is torn by a finer, drifting pattern, so no two look alike and none stands still
  vec2 e = vUV * 37.0 + vWisp.xy; float tear = vnoise(e + vec2(vWisp.z, -vWisp.z * 0.7)) * 0.6 + vnoise(e * 2.3 - vec2(vWisp.z * 1.3, 0.0)) * 0.4;
  A.a = saturate(A.a * 1.02 - 0.02); A.a *= mix(1.0, smoothstep(0.12, 0.72, tear) * 1.25, (1.0 - A.a) * 0.85); float od = vCol.a, alpha = 1.0 - exp(od * log(max(1.0 - A.a, 0.002)));
  alpha *= inFront(gl_FragCoord.xy * uScale.x, 1.0 / gl_FragCoord.w, vSoft.x);
  if (alpha < 0.003) discard;
  vec3 B = textureLod(uPuffB, vUV, 0.0).rgb; A.rgb *= A.rgb; B *= B;
  // a thin veil of dust is lit right through; only a thick one has a dark side
  // pale stuff (snow, spray) passes light on from grain to grain and never gets a really dark side
  float thick = smoothstep(0.0, 1.1, od) * 0.92 * (1.0 - 0.55 * sq(luma(vCol.rgb))); vec3 w = vL * vL;
  float sun = (vL.x > 0.0 ? A.r : B.r) * w.x + (vL.y > 0.0 ? A.g : B.g) * w.y + (vL.z > 0.0 ? B.b : A.b) * w.z; sun = mix(1.0, sun, thick);
  float through = mix(1.0, A.b, thick) * (phaseHG(vSoft.y, 0.72) * 0.85 + phaseHG(vSoft.y, 0.35) * 0.3); // towards the sun it glows
  // snow and spray hand the light of the sky on from grain to grain: a white cloud under a grey sky is as bright as the snow it rose from
  vec3 light = vSun * (sun * 0.30 + through)
    + (vTop * mix(1.0, A.g, thick) * 0.46 + vSide * mix(1.0, (A.r + B.r + A.b + B.b) * 0.25, thick) * 0.40 + vLow * mix(1.0, B.g, thick) * 0.16) * (1.0 + 0.55 * sq(luma(vCol.rgb)))
    + vLamp * mix(1.0, (B.b + A.b) * 0.5, thick) * 2.0;
  if (uMasts.x + uBlaze[0].w + uBlaze[1].w > 0.0) { // lamps on masts shine down on it, and the cloud itself keeps their light from what is low in it
    vec3 rel = viewRay(gl_FragCoord.xy * uScale.x * uRes.zw) / gl_FragCoord.w;
    light += uMasts * (0.5 * billow(vec3(0.0, 1.0, 0.0), A.rgb, B) * mix(0.2, 1.0, saturate((rel.y - vSoft.w) / 2.8)));
    for (int k = 0; k < 2; k++) if (uBlaze[k].w > 0.0) { // open fire makes what is near it glow, and the smoke in between swallows the rest
      vec3 v = uBlaze[k].xyz - uCam.xyz - rel; float d = max(length(v), 1e-3); light += BLAZE * (uBlaze[k].w / (d * d + 2.5) * exp(-0.3 * d) * 0.45 * billow(v / d, A.rgb, B));
    }
  }
  o = vec4((vCol.rgb * max(light, vFloor) * vFogT + vFogS) * alpha, alpha);
}`;

/** join the half-size picture with the scene: each pixel takes the neighbours that lie at its own depth */
const JOIN = `${HEAD}${VEIL_GLSL}
in vec2 vUV; uniform sampler2D uLow; uniform int uDiv; layout(location = 0) out vec4 o;
void main() {
  vec4 soft = textureLod(uLow, vUV, 0.0); if (soft.a < 0.002 && max3(soft.rgb) < 1e-4) discard;
  ivec2 size = textureSize(uLow, 0), full = textureSize(uDepth, 0); vec2 q = gl_FragCoord.xy / float(uDiv) - 0.5; ivec2 base = ivec2(floor(q)); vec2 f = q - vec2(base);
  float z = texelFetch(uDepth, ivec2(gl_FragCoord.xy), 0).r, mine = z > 0.0 ? linearDepth(z) : 1e5; vec4 sum = vec4(0.0); float total = 0.0;
  for (int i = 0; i < 4; i++) {
    ivec2 off = ivec2(i & 1, i >> 1), t = clamp(base + off, ivec2(0), size - 1); float zz = texelFetch(uDepth, min(t * uDiv + uDiv / 2, full - 1), 0).r, theirs = zz > 0.0 ? linearDepth(zz) : 1e5;
    float wgt = (off.x == 1 ? f.x : 1.0 - f.x) * (off.y == 1 ? f.y : 1.0 - f.y) / (0.02 + abs(theirs - mine) / min(theirs, mine));
    sum += texelFetch(uLow, t, 0) * wgt; total += wgt;
  }
  o = sum / max(total, 1e-6);
}`;

/**
 * For whoever draws mirror images (puddles, wet tarmac, paint): the clouds as the camera saw them one frame ago, so that a mirror
 * can show the dust too and not a clean car in the middle of a cloud. Include DUST_GLSL, call fx.dust.bind(program).
 */
export const DUST_GLSL = `uniform sampler2D uDustSeen;
/** the cloud a mirror shows. rel = the mirror's own place (camera-relative), R = the mirrored direction (unit length),
 *  depth = the scene's depth picture (reversed, as everywhere). Premultiplied: image = image * (1.0 - d.a) + d.rgb.
 *  Looks at four places along R, 0.35 to 4.7 m out. A place the camera cannot see (behind or under the car) tells nothing and is
 *  left out; where none can be seen, the nearest one stands in with whatever dust hangs in front of what hides it. */
vec4 dustMirror(vec3 rel, vec3 R, sampler2D depth) {
  vec4 sum = vec4(0.0), first = vec4(0.0); float n = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 c = uVP * vec4(rel + R * (0.35 * exp2(float(i) * 1.25)), 1.0); if (c.w <= 1e-3) continue;
    vec2 q = c.xy / c.w * 0.5 + 0.5; if (any(notEqual(q, clamp(q, 0.0, 1.0)))) continue;
    float z = textureLod(depth, q, 0.0).r, seen = clamp(((z > 0.0 ? uCam.w / z : 1e6) + 0.3 - c.w) / 0.3, 0.0, 1.0);
    vec4 d = textureLod(uDustSeen, q, 0.0); if (i == 0) first = d;
    sum += d * seen; n += seen;
  }
  return n >= 1.0 ? sum / n : sum + first * (1.0 - n);
}
`;

/** the same laid over all level ground by the effects themselves (see Puffs.mirror): right on a puddle, too sharp and too strong on
 *  rough wet gravel, which only the lighting knows apart. For trying out, off by default. */
const MIRROR = `${HEAD}${VEIL_GLSL}${DUST_GLSL}
in vec2 vUV; uniform float uMirror; layout(location = 0) out vec4 o;
void main() {
  float z = texelFetch(uDepth, ivec2(gl_FragCoord.xy), 0).r; vec3 rel = viewRay(vUV) * linearDepth(max(z, 1e-6));
  vec3 n = normalize(cross(dFdx(rel), dFdy(rel)) + vec3(0.0, 1e-9, 0.0)); float dist = length(rel);
  if (z <= 0.0 || dist > 80.0) discard;
  float level = smoothstep(0.9, 0.985, abs(n.y)); vec3 d = rel / dist;
  vec3 q = qinv(uCarQuat, rel - (uCarPos.xyz - uCam.xyz)); if (uCarPos.w > 0.5 && abs(q.x) < 1.05 && abs(q.z) < 2.5 && q.y > 0.1 && q.y < 1.8) level = 0.0; // not the car's own roof and bonnet
  float F = 0.02 + 0.98 * pow(1.0 - saturate(-d.y), 5.0), much = min(uMirror * level * F, 1.0);
  if (much < 0.002) discard;
  vec4 c = dustMirror(rel, vec3(d.x, abs(d.y), d.z), uDepth); o = c * much;
}`;

export interface PuffSpec { size: number; grow: number; life: number; drag: number; lift: number; thick: number; r: number; g: number; b: number; kind: number }

export class Puffs implements Veil {
  order = 20;
  readonly pool: Pool; private p: Program; private join: Program; private glass: Program; private none: Tex; private drawn = false; private low: Target | null = null; private a: Tex | null = null; private b: Tex | null = null;
  /** newest first: set when the newest puffs are the farthest from the camera */
  reverse = false; half = true; /** dark patches on the ground under the dust */ shadows = true; /** metres from the camera where puffs begin to show, and over how many more they reach full strength */ near: [number, number] = [0.2, 0.6]; /** seconds the shutter stays open */ shutter = 1 / 60;
  /** for trying out: lay the clouds' mirror image over all level ground (1 = as water would show it) */ mirror = 0;
  constructor(private r: Renderer) {
    const g = r.g; this.pool = new Pool(g, CAPACITY, 'fx puffs');
    this.p = g.program('fx:puff', VERTEX, FRAGMENT); this.join = g.program('fx:puffJoin', FULL_VERTEX, JOIN); this.glass = g.program('fx:puffMirror', FULL_VERTEX, MIRROR);
    this.none = g.texture({ width: 1, height: 1, format: 'rgba8', filter: 'linear', name: 'fx no dust' }); g.upload(this.none, new Uint8Array(4));
  }
  /** for a shader that includes DUST_GLSL */
  bind(p: Program) { p.t('uDustSeen', this.low ? this.low.color[0] : this.none, this.r.g.linearSampler); }
  async load() { [this.a, this.b] = await Promise.all([this.r.pictures.get('fx/puff_a.webp', 'data', 'clamp', 1), this.r.pictures.get('fx/puff_b.webp', 'data', 'clamp', 1)]); }

  add(now: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, ground: number, s: PuffSpec, rnd: number) {
    const d = this.pool.data, o = this.pool.next(now + s.life);
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = now; d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = s.life;
    d[o + 8] = s.size; d[o + 9] = s.grow; d[o + 10] = s.drag; d[o + 11] = s.lift; d[o + 12] = ground; d[o + 13] = s.thick; d[o + 14] = pack(s.r, s.g, s.b); d[o + 15] = s.kind + Math.min(0.999, rnd);
  }

  draw(c: VeilContext) {
    const g = c.g, hdr = this.r.hdr, half = this.half;
    if (!this.a || !this.b || c.time > this.pool.aliveUntil) { // nothing in the air: the picture kept for mirrors must not show old clouds
      if (this.drawn && this.low) { g.setTarget(this.low); g.clearColor(0, 0, 0, 0, 0); g.setTarget(hdr); } this.drawn = false; return;
    }
    const div = half ? (c.h >= 1800 ? 3 : 2) : 1; // soft clouds do not need every pixel, least of all on a 4K picture
    if (half) {
      const w = Math.ceil(c.w / div), h = Math.ceil(c.h / div);
      if (!this.low || this.low.width !== w || this.low.height !== h) { g.freeTarget(this.low); this.low = g.target([g.texture({ width: w, height: h, format: 'rgba16f', filter: 'linear', name: 'fx puffs' })], null); }
      g.setTarget(this.low); g.clearColor(0, 0, 0, 0, 0);
    }
    g.blend('premultiplied'); g.depth(false, false); g.cull('none');
    const p = this.p.use(); c.bind(p); this.pool.bind(p, this.reverse); p.t('uPuffA', this.a).t('uPuffB', this.b).f('uScale', div, 0).f('uNear', this.near[0], this.near[1], this.shutter).f('uThin', 1);
    if (this.r.air.sunGain > 0 && this.shadows) { p.f('uShade', 1); g.drawEmpty(6, CAPACITY); }
    p.f('uShade', 0); g.drawEmpty(6, CAPACITY);
    if (half) { g.setTarget(hdr); const j = this.join.use(); j.t('uLow', this.low!.color[0], g.linearSampler).t('uDepth', c.depth).i('uDiv', div); g.blend('premultiplied'); g.full(j); this.drawn = true;
      if (this.mirror > 0) { const m = this.glass.use(); c.bind(m); this.bind(m); m.f('uMirror', this.mirror); g.full(m); }
    }
  }
  /** the same clouds once more, into the picture behind the car that its mirrors show */
  behind(rear: Rear) {
    const r = this.r, g = r.g; if (!this.a || !this.b || r.time > this.pool.aliveUntil) return;
    g.blend('premultiplied'); g.depth(false, false); g.cull('none'); const p = this.p.use(); p.t('uDepth', rear.target.depth!); bindShadow(g, p, r.shadows.target.depth, r.lamps.target.depth); r.maps?.bind(p);
    this.pool.bind(p, false); p.t('uPuffA', this.a).t('uPuffB', this.b).f('uScale', 1, 0).f('uNear', 8, 30, this.shutter).f('uThin', 0.4).f('uShade', 0); g.drawEmpty(6, CAPACITY); g.blend('none'); // the mirror looks right along the plume: thin and well behind the car, or there would be nothing but dust in it
  }
  dispose() { this.r.g.freeTarget(this.low); this.low = null; this.drawn = false; }
}
export type { Device };
