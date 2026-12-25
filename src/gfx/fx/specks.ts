import type { VehicleState } from '../../contracts.ts';
import type { Program } from '../gl.ts';
import type { Renderer } from '../renderer.ts';
import { FROM_VERTEX, HEAD, VEIL_GLSL, type Veil, type VeilContext } from '../veil.ts';
import { POOL_GLSL, Pool, pack } from './pool.ts';

/**
 * Small things that fly: drops of water, clods of mud, grit, sparks, leaves, rings where a drop lands.
 * A drop is a millimetre or two across and is seen as the line it draws while the shutter is open (speed x 1/120 s): brightest
 * in the middle, nothing at the ends, sparkling towards the sun and darker than a bright sky. A clod is a crooked lump that
 * hardly smears. Sparks and flames are drawn out further.
 *
 * A stalk is a piece of straw or a splinter: thin and straight, radius = half its length, and instead of the smear half its width in metres.
 *
 * Record: 2 = radius (m), how much of the shutter time it smears over (0..1+), drag (1/s), weight (1 = falls freely)
 *         3 = ground height, strength, colour, kind + random
 */
const CAPACITY = 32768;
export const SPECK = { Drop: 0, Clod: 1, Spark: 2, Flake: 3, Ring: 4, Flame: 5, Stalk: 6 } as const;

const VERTEX = `${HEAD}${FROM_VERTEX}${VEIL_GLSL}${POOL_GLSL(CAPACITY)}
out vec2 vUV; out vec3 vRel; flat out vec4 vCol; flat out vec3 vLight; flat out vec3 vInfo; flat out float vLong; // kind, age 0..1, random
uniform float uShutter; uniform vec4 uCabinTurn; uniform vec3 uCabinAt; // whoever sits in the car: nothing that flies outside comes in through the glass
bool indoors(vec3 rel) {
  if (dot(uCabinTurn, uCabinTurn) < 0.5) return false; vec3 v = rel + uCam.xyz - uCabinAt, q = -uCabinTurn.xyz, t = 2.0 * cross(q, v), p = v + uCabinTurn.w * t + cross(q, t);
  return abs(p.x) < 0.88 && p.y > 0.2 && p.y < 1.5 && p.z < 1.7 && p.z > -1.15 + max(0.0, p.y - 0.9) * 1.5;
}
vec3 placeAt(vec4 a, vec4 b, vec4 c, float age, vec3 wind) {
  float k = max(c.z, 0.02), e = (1.0 - exp(-k * age)) / k; vec3 vt = wind * min(1.0, k) + vec3(0.0, -9.81 * c.w / k, 0.0);
  return a.xyz + vt * age + (b.xyz - vt) * e;
}
void main() {
  int id = particle(); vec4 a = rec(id, 0), b = rec(id, 1), c = rec(id, 2), d = rec(id, 3);
  float age = uTime.x - a.w, life = b.w, t = age / max(life, 1e-3);
  if (life <= 0.0 || age < 0.0 || t >= 1.0) { gl_Position = GONE; return; }
  float seed = fract(d.w), kind = floor(d.w); bool lies = kind == 3.0 || kind == 6.0; vec3 wind = vec3(uWind.x, 0.0, uWind.y) * (uWind.z * 5.0);
  vec2 k = CORNER[gl_VertexID]; vec3 R = camRight(), U = camUp(); float alpha = d.y, size = c.x; vec3 pos, mid; vLong = 0.0;
  if (kind == 4.0) { // a ring lying on the ground, growing
    float r = size * (0.25 + 0.75 * sqrt(t)); mid = a.xyz - uCam.xyz; pos = mid + vec3(k.x, 0.0, k.y) * r + vec3(0.0, 0.015, 0.0); alpha *= (1.0 - t);
  } else {
    vec3 p1 = placeAt(a, b, c, age, wind);
    if (p1.y < d.x - 0.02 && !lies) { gl_Position = GONE; return; }
    if (lies) p1.y = max(p1.y, d.x + 0.01);
    mid = p1 - uCam.xyz; if (indoors(mid)) { gl_Position = GONE; return; } float dist = length(mid), pix = dist * length(uRay2.xyz) * 2.0 * uRes.w;
    float fadeIn = smoothstep(0.0, 0.03, age), fadeOut = kind == 2.0 ? sq(1.0 - t) : smoothstep(1.0, 0.8, t);
    alpha *= fadeIn * fadeOut * saturate((dist - 0.5) / 1.5);
    if (lies) { // a leaf, a tuft, a stalk: it tumbles instead of smearing
      float w = age * (5.0 + seed * 9.0) + seed * 40.0; vec3 ax = normalize(vec3(sin(seed * 31.0), cos(seed * 17.0), sin(seed * 53.0) + 0.2)), t1 = normalize(cross(ax, vec3(0.3, 1.0, 0.2))), t2 = cross(ax, t1);
      float resting = step(p1.y, d.x + 0.012); w *= 1.0 - resting; vec3 n1 = t1 * cos(w) + t2 * sin(w); if (resting > 0.5) { ax = vec3(cos(seed * 91.0), 0.0, sin(seed * 91.0)); n1 = vec3(-ax.z, 0.0, ax.x); }
      if (kind == 6.0) { vec3 side = normalize(cross(ax, mid) + R * 1e-5); float hw = max(c.y, pix * 0.55); alpha *= c.y / hw; pos = mid + ax * k.y * size + side * k.x * hw; }
      else {
      float hw = max(size, pix * 0.7); alpha *= sq(size / hw); pos = mid + (ax * k.x * 1.5 + n1 * k.y) * hw; }
    } else {
      float open = uShutter * c.y * (kind == 2.0 || kind == 5.0 ? 1.7 : 1.0);
      vec3 p0 = placeAt(a, b, c, max(age - open, 0.0), wind) - uCam.xyz + (uCamDelta.xyz / max(uTime.y, 1e-3)) * min(open, age) * step(1e-4, uTime.y);
      vec3 axis = mid - p0; float len = length(axis); vec3 an = len > 1e-4 ? axis / len : U; vec3 side = normalize(cross(an, mid) + R * 1e-5);
      if (kind == 1.0) { len = min(len, size * 3.0); p0 = mid - an * len; } // a lump stays a lump
      float hw = max(size, pix * (kind == 0.0 ? 0.55 : 0.65)), thin = size / hw, share = (2.0 * hw) / (2.0 * hw + len);
      // a drop hides next to nothing; what one sees of it is the light it gathers, laid along its way
      alpha *= kind == 0.0 ? thin * pow(share, 0.35) : thin * thin * (kind == 5.0 ? 1.0 : share);
      pos = mix(p0, mid, k.y * 0.5 + 0.5) + an * k.y * hw + side * k.x * hw; vLong = len / (2.0 * hw);
    }
  }
  if (alpha < 0.002) { gl_Position = GONE; return; }
  gl_Position = uVP * vec4(pos, 1.0); vUV = k; vRel = pos; vCol = vec4(unpack(d.z), alpha); vInfo = vec3(kind, t, seed);
  float g = kind == 0.0 || kind == 4.0 ? 0.78 : 0.1;
  // what glows is told apart from the daylight by being several times brighter than it; at night it needs far less
  if (kind == 2.0 || kind == 5.0) vLight = vec3(0.5 + 3.0 * sqrt(luma(shIrradiance(vec3(0.0, 1.0, 0.0)))));
  else if (kind == 0.0) { // a drop is a little lens: it shows a dim, upside-down world, and throws the sun on towards whoever looks into it
    vec3 dir = normalize(mid); vec4 sky = openness(mid + uCam.xyz); float glint = 2.0 + 40.0 * pow(fract(seed * 7.77), 4.0);
    vLight = ((shIrradiance(vec3(0.0, 1.0, 0.0)) * 0.6 + shIrradiance(-dir) * 0.4) * sky.r + uBounce.rgb * (0.35 + 0.65 * (1.0 - sky.r))) * 0.7 + lampSpeck(mid, 0.8);
    if (uSun.w > 0.0) vLight += uSunCol.rgb * sunShadow(mid, vec3(0.0, 1.0, 0.0), seed) * (phaseHG(dot(dir, uSun.xyz), 0.86) * glint + 0.10);
  } else vLight = speckLight(mid, seed, g);
}`;

const FRAGMENT = `${HEAD}${VEIL_GLSL}
in vec2 vUV; in vec3 vRel; flat in vec4 vCol; flat in vec3 vLight; flat in vec3 vInfo; flat in float vLong;
layout(location = 0) out vec4 o;
void main() {
  vec2 q = vec2(vUV.x, max(0.0, abs(vUV.y) * (vLong + 1.0) - vLong)); float kind = vInfo.x, r2 = dot(q, q), a = vCol.a, w = 1.0 / gl_FragCoord.w;
  a *= inFront(gl_FragCoord.xy, w, 0.06);
  if (kind == 2.0) { // spark: white hot, then orange, then gone
    float core = saturate(1.0 - r2); vec3 hot = mix(vec3(1.0, 0.32, 0.05), vec3(1.0, 0.82, 0.5), sq(1.0 - vInfo.y)); o = inAirGlow(hot * vCol.rgb * vLight * core * core * a * 60.0, vRel); return;
  }
  if (kind == 5.0) { // flame
    // torn at the edges; yellow where it is thick, orange, then a deep red veil. Never white: that is what makes a flame look like a lamp
    float n = vnoise(vUV * vec2(2.6, 3.4) + vInfo.z * 40.0 - vec2(0.0, vInfo.y * 9.0)), core = saturate(1.0 - r2 * (0.7 + 1.1 * n)); core *= core;
    vec3 hot = mix(vec3(0.90, 0.11, 0.012), mix(vec3(1.0, 0.34, 0.05), vec3(1.0, 0.70, 0.30), smoothstep(0.55, 1.0, core)), smoothstep(0.05, 0.5, core));
    o = inAirGlow(hot * vCol.rgb * vLight * core * a * 11.0 * sq(1.0 - vInfo.y), vRel); return;
  }
  if (kind == 4.0) { float r = sqrt(r2); a *= smoothstep(0.55, 0.9, r) * smoothstep(1.0, 0.92, r) + 0.5 * exp(-r2 * 18.0) * (1.0 - vInfo.y); a *= saturate(1.0 - abs(sceneW(gl_FragCoord.xy) - w) * 4.0); }
  else if (kind == 3.0) { a *= step(abs(vUV.y) + 0.12 * sin(vUV.x * 7.0 + vInfo.z * 20.0), (1.0 - vUV.x * vUV.x) * 0.9); } // pointed at both ends, a little crooked
  else if (kind == 0.0) a *= saturate(1.0 - vUV.x * vUV.x) * pow(saturate(1.0 - vUV.y * vUV.y), 1.5); // a line of light: full in the middle, nothing at either end
  else if (kind == 1.0) { float ang = atan(q.y, q.x + 1e-5), s = vInfo.z * 60.0; a *= saturate((0.74 + 0.16 * sin(ang * 3.0 + s) + 0.10 * sin(ang * 5.0 - s * 1.7) - sqrt(r2)) * 4.0); } // a crooked lump
  else if (kind == 6.0) a *= smoothstep(1.0, 0.96, abs(vUV.y));
  else a *= saturate((1.0 - r2) * 2.2);
  if (a < 0.003) discard;
  vec3 c = vCol.rgb * vLight;
  if (kind == 3.0) c *= 0.75 + 0.5 * vUV.y; else if (kind == 6.0) c *= 0.8 + 0.35 * vUV.x;
  o = inAir(c, saturate(a), vRel);
}`;

export class Specks implements Veil {
  order = 30; readonly pool: Pool; private p: Program; shutter = 1 / 120; /** the car whose driver we are */ cabin: VehicleState | null = null;
  constructor(r: Renderer) { this.pool = new Pool(r.g, CAPACITY, 'fx specks'); this.p = r.g.program('fx:speck', VERTEX, FRAGMENT); }
  add(now: number, kind: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, ground: number, size: number, life: number, drag: number, weight: number, smear: number, alpha: number, r: number, g: number, b: number, rnd: number) {
    const d = this.pool.data, o = this.pool.next(now + life);
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = now; d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = life;
    d[o + 8] = size; d[o + 9] = smear; d[o + 10] = drag; d[o + 11] = weight; d[o + 12] = ground; d[o + 13] = alpha; d[o + 14] = pack(r, g, b); d[o + 15] = kind + Math.min(0.999, rnd);
  }
  draw(c: VeilContext) {
    if (c.time > this.pool.aliveUntil) return;
    const g = c.g, p = this.p.use(); c.bind(p); this.pool.bind(p, false); p.f('uShutter', this.shutter); const q = this.cabin?.quat, at = this.cabin?.pos; p.f('uCabinTurn', q?.[0] ?? 0, q?.[1] ?? 0, q?.[2] ?? 0, q?.[3] ?? 0); if (at) p.f('uCabinAt', at[0], at[1], at[2]);
    g.blend('premultiplied'); g.drawEmpty(6, CAPACITY);
  }
}
