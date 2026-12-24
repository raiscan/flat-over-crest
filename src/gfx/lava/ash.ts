import type { Program } from '../gl.ts';
import type { Renderer } from '../renderer.ts';
import { FROM_VERTEX, HEAD, VEIL_GLSL, type Veil, type VeilContext } from '../veil.ts';

/** Flakes of ash that sink out of the smoke, a few of them still alight. Made like the falling snow (src/gfx/fx/weather.ts): each has a home in a box of air that repeats and is read round the camera. */
const EACH = 2600;
const VERTEX = `${HEAD}${FROM_VERTEX}${VEIL_GLSL}
uniform vec4 uAsh; // how much, seconds the shutter is open, how bright a spark is, share that glows
out vec2 vUV; out vec3 vRel; flat out vec4 vCol; flat out vec3 vHot; flat out float vLong; flat out vec2 vRag;
const vec2 CORNER[6] = vec2[6](vec2(-1, -1), vec2(1, -1), vec2(1, 1), vec2(-1, -1), vec2(1, 1), vec2(-1, 1));
void main() {
  int layer = gl_InstanceID / ${EACH}; float B = layer == 0 ? 9.0 : 30.0; vec4 h = rnd4(uint(gl_InstanceID) * 2654435761u + 71u); vec2 h2 = rnd2(uint(gl_InstanceID) * 40503u + 29u);
  gl_Position = vec4(-3.0, -3.0, 0.5, 1.0); if (h2.x > uAsh.x) return;
  float t = uTime.x, hot = step(1.0 - uAsh.w, h2.y), fall = mix(0.45, 1.0, h2.y) * (1.0 - 1.5 * hot);
  vec3 v = vec3(uWind.x, 0.0, uWind.y) * uWind.z * 4.0 + vec3(0.0, -fall, 0.0), world = h.xyz * B + v * t + vec3(sin(t * (0.6 + h.x) + h.y * 40.0), 0.3 * sin(t * (0.9 + h.z) + h.x * 23.0), cos(t * (0.5 + h.z) + h.x * 31.0)) * 0.32;
  vec3 rel = mod(world - uCam.xyz, B) - 0.5 * B; float dist = length(rel), edge = max(abs(rel.x), max(abs(rel.y), abs(rel.z))) / (0.5 * B), alpha = smoothstep(1.0, 0.8, edge) * saturate((dist - 0.5) / 1.2);
  vec3 camV = uTime.y > 1e-4 ? uCamDelta.xyz / uTime.y : vec3(0.0), smear = (v - camV) * uAsh.y * 0.5; float size = mix(0.0032, layer == 0 ? 0.0085 : 0.0150, h.w * h.w) * (1.0 - 0.55 * hot), pix = dist * length(uRay2.xyz) * 2.0 * uRes.w, hw = max(size, pix * 0.6), len = length(smear);
  alpha *= sq(size / hw) * (2.0 * hw) / (2.0 * hw + len) * openness(rel + uCam.xyz).x; float sharp = hw; hw += 0.012 * saturate(1.0 - dist / 2.6); alpha *= sq(sharp / hw); if (alpha < 0.004) return;
  vec3 an = len > 1e-5 ? smear / len : vec3(uViewM[0][1], uViewM[1][1], uViewM[2][1]), side = normalize(cross(an, rel) + vec3(1e-5, 0.0, 0.0)); vec2 k = CORNER[gl_VertexID]; float flat_ = 0.35 + 0.65 * abs(sin(t * (1.5 + 3.0 * h.y) + h.z * 9.0)); // it tumbles, broad side and edge
  vec3 pos = rel - smear * (0.5 - 0.5 * k.y) + an * k.y * hw + side * k.x * hw * mix(flat_, 1.0, saturate(len / hw - 1.0)); gl_Position = uVP * vec4(pos, 1.0); vUV = k; vRel = pos; vLong = len / (2.0 * hw); vRag = h.zw * 40.0;
  vCol = vec4(speckLight(rel, h.x, 0.35) * vec3(0.34, 0.33, 0.33), alpha * (1.0 - hot)); vHot = vec3(1.0, 0.34, 0.06) * hot * uAsh.z * min(alpha * 3.0, 1.5);
}`;
const FRAGMENT = `${HEAD}${VEIL_GLSL}
in vec2 vUV; in vec3 vRel; flat in vec4 vCol; flat in vec3 vHot; flat in float vLong; flat in vec2 vRag; layout(location = 0) out vec4 o;
void main() {
  vec2 q = vec2(vUV.x, max(0.0, abs(vUV.y) * (vLong + 1.0) - vLong)); float r = dot(q, q) * (0.75 + 0.7 * vnoise(vUV * 2.2 + vRag)), a = smoothstep(1.0, 0.45, r) * inFront(gl_FragCoord.xy, 1.0 / gl_FragCoord.w, 0.1);
  if (a < 0.01) discard; o = inAir(vCol.rgb, vCol.a * a, vRel) + inAirGlow(vHot * a, vRel);
}`;
export class Ash implements Veil {
  order = 41; /** 0..1 */ much = 0; /** share of the flakes that glow */ sparks = 0.03; private p: Program;
  constructor(private r: Renderer) { this.p = r.g.program('lava:ash', VERTEX, FRAGMENT); }
  draw(c: VeilContext) { if (this.much <= 0) return; const p = this.p.use(); c.bind(p); p.f('uAsh', this.much, 1 / 65, 0.18 / this.r.air.exposure * 14, this.sparks); c.g.blend('premultiplied'); c.g.drawEmpty(6, EACH * 2); }
}
