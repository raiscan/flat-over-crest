import type { Program } from '../gl.ts';
import type { Renderer } from '../renderer.ts';
import { FROM_VERTEX, HEAD, VEIL_GLSL, type Veil, type VeilContext } from '../veil.ts';
import type { Lights } from './lights.ts';

/**
 * Big slow flakes, a few thousand of them, between the fine snow of fx/weather.ts: clumps that sway as they sink and turn golden where they come past
 * the fairy lights. As there, each has its home in a box of air that repeats in all directions and is read around the camera.
 */
const NEAR = 1600, FAR = 3800, /** how many lamps, nearest first, a flake asks */ ASK = 36;

const VERTEX = `${HEAD}${FROM_VERTEX}${VEIL_GLSL}
uniform sampler2D uLit; uniform int uLamps; uniform vec4 uFall; // how many of them, shutter seconds, light of the lamps on snow
out vec2 vUV; out vec3 vRel; flat out vec4 vCol; flat out float vLong;
const vec2 CORNER[6] = vec2[6](vec2(-1.0, -1.0), vec2(1.0, -1.0), vec2(1.0, 1.0), vec2(-1.0, -1.0), vec2(1.0, 1.0), vec2(-1.0, 1.0));
void main() {
  gl_Position = vec4(-3.0, -3.0, 0.5, 1.0); vUV = vec2(0.0); vRel = vec3(0.0); vCol = vec4(0.0); vLong = 0.0;
  float B = gl_InstanceID < ${NEAR} ? 13.0 : 36.0, t = uTime.x; vec4 h = rnd4(uint(gl_InstanceID) * 2654435761u + 71u); vec2 h2 = rnd2(uint(gl_InstanceID) * 40503u + 23u); if (h2.x > uFall.x) return;
  vec3 v = vec3(uWind.x, 0.0, uWind.y) * uWind.z * 1.6 - vec3(0.0, mix(0.55, 0.95, h2.y), 0.0), world = h.xyz * B + v * t + vec3(sin(t * (0.5 + 0.5 * h.x) + h.y * 40.0), 0.25 * sin(t * (0.9 + 0.6 * h.z) + h.x * 23.0), cos(t * (0.45 + 0.5 * h.z) + h.x * 31.0)) * 0.34;
  vec3 rel = mod(world - uCam.xyz, B) - 0.5 * B; float far = length(rel), edge = max(abs(rel.x), max(abs(rel.y), abs(rel.z))) / (0.5 * B), alpha = smoothstep(1.0, 0.8, edge) * smoothstep(0.35, 1.3, far); if (alpha < 0.004) return;
  vec3 camV = uTime.y > 1e-4 ? uCamDelta.xyz / uTime.y : vec3(0.0), smear = (v - camV) * uFall.y; float len = length(smear), size = mix(0.0065, 0.0165, h.w * h.w), pix = far * length(uRay2.xyz) * 2.0 * uRes.w, hw = max(size, pix * 0.6), clear = hw;
  alpha *= size / hw * mix(1.0, 2.0 * hw / (2.0 * hw + len), 0.6); hw += 0.018 * saturate(1.0 - far / 3.2); alpha *= min(1.0, sq(clear / hw) * mix(1.0, 1.7, saturate(hw / clear - 1.0))) * mix(0.35, 1.0, openness(rel + uCam.xyz).x); if (alpha < 0.004) return; // right before the lens it is out of focus: larger and fainter
  vec3 light = speckLight(rel, h.x, 0.5), warm = vec3(0.0);
  for (int i = 0; i < ${ASK}; i++) {
    if (i >= uLamps) break; vec4 a = texelFetch(uLit, ivec2(i * 4, 0), 0), b = texelFetch(uLit, ivec2(i * 4 + 1, 0), 0); vec3 p = rel - a.xyz; p.y -= clamp(p.y, 0.0, b.x * 0.85); float d2 = dot(p, p), gone = dot(p, p) / (b.z * b.z);
    if (gone < 1.0) { vec4 c = texelFetch(uLit, ivec2(i * 4 + 2, 0), 0); float on = texelFetch(uLit, ivec2(i * 4 + 3, 0), 0).w; warm += c.rgb * (b.w * on * sq(1.0 - gone) / (d2 + 0.25 + b.y * b.y * 0.25)); }
  }
  vec3 an = len > 1e-5 ? smear / len : vec3(uViewM[0][1], uViewM[1][1], uViewM[2][1]), side = normalize(cross(an, rel) + vec3(1e-5, 0.0, 0.0)); vec2 k = CORNER[gl_VertexID]; vec3 pos = rel - smear * (0.5 - 0.5 * k.y) + an * k.y * hw + side * k.x * hw;
  gl_Position = uVP * vec4(pos, 1.0); vUV = k; vRel = pos; vLong = len / (2.0 * hw); vCol = vec4(light * 1.15 + warm * uFall.z, alpha * 0.9);
}`;
const FRAGMENT = `${HEAD}${VEIL_GLSL}
in vec2 vUV; in vec3 vRel; flat in vec4 vCol; flat in float vLong; layout(location = 0) out vec4 o;
void main() {
  vec2 q = vec2(vUV.x, max(0.0, abs(vUV.y) * (vLong + 1.0) - vLong)); float a = vCol.a * sq(saturate(1.0 - dot(q, q))) * 1.5 * inFront(gl_FragCoord.xy, 1.0 / gl_FragCoord.w, 0.1);
  if (a < 0.003) discard; o = inAir(vCol.rgb, a, vRel);
}`;

export class Flakes implements Veil {
  order = 41; /** for the sliders: how many (0..1), light of the lamps on them */ force: [number, number] = [1, 0.4]; private p: Program;
  constructor(r: Renderer, private lights: Lights) { this.p = r.g.program('noel:flakes', VERTEX, FRAGMENT); }
  draw(c: VeilContext) {
    if (!this.lights.lit) return; const p = this.p.use(); c.bind(p); c.g.blend('premultiplied');
    p.t('uLit', this.lights.lit).i('uLamps', this.lights.shown).f('uFall', this.force[0], 1 / 140, this.force[1], 0); c.g.drawEmpty(6, NEAR + FAR);
  }
}
