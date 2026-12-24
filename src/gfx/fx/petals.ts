import type { Program } from '../gl.ts';
import type { Fallen } from '../fallen.ts';
import { FALLEN_GLSL } from '../fallen.ts';
import type { Renderer } from '../renderer.ts';
import { FROM_VERTEX, HEAD, VEIL_GLSL, type Veil, type VeilContext } from '../veil.ts';

/**
 * Cherry petals on their way down. Like the snow (weather.ts) nothing is stored: every petal has a home in a box of air that repeats, read
 * round the camera. Unlike snow they are leaves: they turn over, slip sideways, light up when the sun stands behind them, and fall only where
 * a tree let go of them. The air a car pushes aside lifts them over its roof and rolls them up behind it.
 */
const NEAR = 1500, MID = 9000, FAR = 9000;

const VERTEX = `${HEAD}${FROM_VERTEX}${VEIL_GLSL}${FALLEN_GLSL}
uniform vec4 uPetals; // how many everywhere, how many under a tree, shutter seconds, speed of the car 0..1
out vec2 vUV; out vec3 vRel; flat out vec4 vCol; flat out vec2 vShape;
const vec2 CORNER[6] = vec2[6](vec2(-1, -1), vec2(1, -1), vec2(1, 1), vec2(-1, -1), vec2(1, 1), vec2(-1, 1));
#define GONE vec4(-3.0, -3.0, 0.5, 1.0)
void main() {
  gl_Position = GONE; vUV = vec2(0.0); vRel = vec3(0.0); vCol = vec4(0.0); vShape = vec2(0.0);
  int id = gl_InstanceID, layer = id < ${NEAR} ? 0 : id < ${NEAR + MID} ? 1 : 2; float B = layer == 0 ? 6.5 : layer == 1 ? 19.0 : 48.0, t = uTime.x;
  vec4 h = rnd4(uint(id) * 2654435761u + 71u), k = rnd4(uint(id) * 40503u + 5u);
  float fall = mix(0.45, 1.05, k.x); vec3 v = vec3(uWind.x, 0.0, uWind.y) * uWind.z * mix(1.3, 2.4, k.y) - vec3(0.0, fall, 0.0), world = h.xyz * B + v * t;
  // it slides off to one side, stops, turns and slides back
  float swing = t * mix(1.1, 2.0, k.z) + h.w * 40.0, yaw = k.w * 6.2832 + 0.6 * sin(t * 0.31 + h.x * 20.0); vec2 way = vec2(cos(yaw), sin(yaw));
  world += vec3(way.x * sin(swing) * 0.26, 0.07 * cos(2.0 * swing), way.y * sin(swing) * 0.26);
  vec3 rel = mod(world - uCam.xyz, B) - 0.5 * B; vec2 at = rel.xz + uCam.xz; float edge = max(abs(rel.x), max(abs(rel.y), abs(rel.z))) / (0.5 * B);
  // what falls here came loose further up the wind; now and then a breath of it shakes the tree
  float up = clamp(rel.y + 2.0, 0.0, 6.0), here = fallenAt(at - v.xz / fall * up * 0.4, 0.5), gust = vnoise(at * 0.045 - uWind.xy * t * 0.35); here = max(here, 0.35 * fallenAt(at, 4.0));
  float want = (uPetals.x + uPetals.y * here) * mix(0.35, 1.45, gust * gust * (3.0 - 2.0 * gust)), rank = fract(h.w * 61.7 + k.y * 3.1) * 0.92, alpha = smoothstep(rank, rank + 0.07, want) * smoothstep(1.0, 0.82, edge);
  if (alpha < 0.01) return;
  vec3 axis = normalize(vec3(way.x, 0.35 * sin(t * 0.8 + k.x * 30.0), way.y)), lift = vec3(0.0);
  float spin = 0.9 * sin(swing + 1.3) + t * mix(0.4, 5.5, sq(k.z)) * (k.w > 0.5 ? 1.0 : -1.0);
  if (uCarPos.w > 0.0) {
    vec3 q = qinv(uCarQuat, rel - (uCarPos.xyz - uCam.xyz)), box = vec3(uMisc0.x, uMisc0.w / 0.85, uMisc0.y); float fast = uPetals.w, top = box.y * mix(0.66, 1.0, smoothstep(-0.38, 0.04, q.z / box.z)); // bonnet, windscreen, roof
    // over the bonnet and the roof…
    float over = smoothstep(-box.z - 4.0, -box.z + 0.6, q.z) * smoothstep(box.z + 5.0, box.z, q.z) * (1.0 - smoothstep(box.x * 0.9, box.x + 0.9, abs(q.x))) * smoothstep(-0.4, 0.3, q.y) * fast; lift.y += over * max(0.0, top + 0.10 + 0.42 * h.y * h.y - q.y);
    // …and into two rollers of air behind it, which spread and tire
    float back = q.z - box.z, in_ = smoothstep(-0.4, 1.2, back) * exp(-max(back, 0.0) * 0.085) * exp(-sq(q.x / (1.5 + 0.10 * max(back, 0.0)))) * exp(-sq(max(0.0, q.y - 0.3) / 1.5)) * fast;
    if (in_ > 0.01) { float s = q.x < 0.0 ? -1.0 : 1.0, a = back * 0.75 - t * 7.0 * (0.6 + 0.8 * k.y) + h.w * 6.28; lift += vec3(s * (0.55 + 0.75 * cos(a)), 0.75 + 0.75 * sin(a), 0.5 * sin(a * 0.6 + h.y * 6.0)) * in_; spin += a * 1.7 * in_; }
    q += lift; if (q.y < top && q.y > -0.1 && abs(q.x) < box.x * 0.98 && abs(q.z) < box.z * 0.98) return; // not through the car
    rel += qrot(uCarQuat, lift);
  }
  float dist = length(rel); alpha *= saturate((dist - 1.1) / 1.3); if (alpha < 0.01) return;
  vec3 u = normalize(cross(axis, vec3(0.0, 1.0, 0.0))), w = cross(axis, u), n = u * cos(spin) + w * sin(spin), side = cross(n, axis);
  float L = mix(0.011, 0.0165, k.x), pix = dist * length(uRay2.xyz) * 2.0 * uRes.w, big = max(L, pix * 0.55); alpha *= sq(L / big);
  // out of focus right in front of the lens
  float blur = 0.012 * saturate(1.0 - dist / 1.6); alpha *= sq(big / (big + blur)) * mix(1.0, 1.5, saturate(blur / big)); big += blur;
  vec2 c = CORNER[gl_VertexID]; vec3 P = axis * c.y * big + side * c.x * big * 0.86;
  // seen edge-on it is a line, never nothing
  vec3 toEye = -rel / max(dist, 1e-3); float flat_ = abs(dot(n, toEye)); if (flat_ < 0.18) P += normalize(cross(toEye, axis)) * c.x * big * (0.18 - flat_);
  vec3 camV = uTime.y > 1e-4 ? uCamDelta.xyz / uTime.y : vec3(0.0), smear = (v - camV) * uPetals.z; float len = length(smear), along = len > 1e-5 ? dot(P, smear) : 0.0;
  P += smear * (along < 0.0 ? -0.5 : 0.5); alpha *= max(0.45, big / (big + 0.4 * len));
  vRel = rel + P; vUV = c; gl_Position = uVP * vec4(vRel, 1.0); vShape = vec2(k.y, pix / big);
  vec3 place = rel + uCam.xyz; vec4 open = openness(place); vec3 face = dot(n, toEye) < 0.0 ? -n : n;
  vec3 E = (shIrradiance(face) * 0.62 + shIrradiance(-face) * 0.38) * max(open.r, 0.3) + uBounce.rgb * 0.45, through = vec3(1.0, 0.66, 0.70);
  if (uSun.w > 0.0) { float s = dot(face, uSun.xyz), lit = sunShadow(rel, vec3(0.0, 1.0, 0.0), h.x); E += uSunCol.rgb * lit / PI * (max(s, 0.0) + max(-s, 0.0) * 0.72 * through + 0.10); }
  vec3 col = mix(vec3(0.86, 0.66, 0.70), vec3(0.90, 0.78, 0.79), k.w); vCol = vec4(col * (E + lampSpeck(rel, 0.4) + carGlow(rel) * 1.5), alpha);
}`;

const FRAGMENT = `${HEAD}${VEIL_GLSL}
in vec2 vUV; in vec3 vRel; flat in vec4 vCol; flat in vec2 vShape; layout(location = 0) out vec4 o;
void main() {
  // narrow where it grew, broad at the other end, with the notch every cherry petal has
  float y = vUV.y * 0.5 + 0.5, x = abs(vUV.x), soft = clamp(vShape.y, 0.10, 0.9), wide = 0.98 * sqrt(max(0.0, 1.0 - sq((y - 0.62) / (y > 0.62 ? 0.40 : 0.64)))), notch = 0.20 * saturate(1.0 - x * 4.5);
  float a = smoothstep(-soft, soft, (wide - x) * 1.4) * smoothstep(0.0, 0.06 + soft * 0.3, 0.98 - notch - y);
  a = mix(a, saturate(1.3 - dot(vUV, vUV)), saturate(vShape.y * 1.2 - 0.6)) * vCol.a * inFront(gl_FragCoord.xy, 1.0 / gl_FragCoord.w, 0.03);
  if (a < 0.004) discard; vec3 c = vCol.rgb * mix(vec3(0.94, 0.70, 0.74), vec3(1.0), smoothstep(0.0, 0.55, y)); o = inAir(c, a, vRel);
}`;

export class Petals implements Veil {
  order = 41; /** 0..1: a few everywhere, many under the trees */ amount = 0; fallen: Fallen | null = null; speed = 0; private p: Program;
  constructor(r: Renderer) { this.p = r.g.program('fx:petals', VERTEX, FRAGMENT); }
  draw(c: VeilContext) {
    if (this.amount <= 0.01 || !this.fallen) return;
    const p = this.p.use(); c.bind(p); this.fallen.bind(p); c.g.blend('premultiplied'); p.f('uPetals', 0.09 * this.amount, 0.95 * this.amount, 1 / 700, Math.min(1, this.speed / 24)); c.g.drawEmpty(6, NEAR + MID + FAR);
  }
}
