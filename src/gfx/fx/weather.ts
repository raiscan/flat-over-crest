import type { Program } from '../gl.ts';
import type { Renderer } from '../renderer.ts';
import { FROM_VERTEX, HEAD, VEIL_GLSL, type Veil, type VeilContext } from '../veil.ts';

/**
 * Rain and falling snow. Nothing is stored: every drop has a home in a box of air that repeats in all directions, and the box is
 * always read around the camera, so a drop keeps falling along its own line however fast the camera travels. Each drop is drawn as
 * the line it covers while the shutter is open, measured against the moving camera: rain comes at a fast car almost level.
 * Three boxes, small to large, give near streaks, a middle field and a far, fine curtain.
 */
const PER_LAYER = 5000;

const VERTEX = `${HEAD}${FROM_VERTEX}${VEIL_GLSL}
uniform vec4 uFall; // amount 0..1, 0 rain / 1 snow, shutter seconds, unused
out vec2 vUV; out vec3 vRel; flat out vec4 vCol; flat out float vLong;
const vec2 CORNER[6] = vec2[6](vec2(-1, -1), vec2(1, -1), vec2(1, 1), vec2(-1, -1), vec2(1, 1), vec2(-1, 1));
#define GONE vec4(-3.0, -3.0, 0.5, 1.0)
void main() {
  int layer = gl_InstanceID / ${PER_LAYER}; float B = layer == 0 ? 6.0 : layer == 1 ? 17.0 : 44.0, snow = min(uFall.y, 1.0), mote = step(1.5, uFall.y);
  vec4 h = rnd4(uint(gl_InstanceID) * 2654435761u + 17u); vec2 h2 = rnd2(uint(gl_InstanceID) * 40503u + 9u);
  if (h2.x > uFall.x * (layer == 0 && uFall.y < 0.5 ? 0.6 : 1.0) || (mote > 0.5 && layer == 2)) { gl_Position = GONE; return; }
  float bug = mote * step(0.965, h2.y); // now and then something that flies by itself
  float fall = mix(mix(mix(6.5, 9.5, h2.y), mix(0.9, 1.9, h2.y), snow), 0.02, mote), t = uTime.x;
  vec3 wind = vec3(uWind.x, 0.0, uWind.y) * uWind.z * mix(mix(5.0, 4.0, snow), 0.6, mote), v = wind + vec3(0.0, -fall, 0.0), world = h.xyz * B + v * t;
  // snow wanders as it falls
  float quick = mix(1.0, 0.35 + 5.0 * bug, mote); vec3 wander = vec3(sin(t * quick * (0.7 + h.x) + h.y * 40.0), mote * sin(t * quick * (0.5 + h.y) + h.z * 17.0), cos(t * quick * (0.6 + h.z) + h.x * 31.0)) * mix(0.16, 0.35 + 0.5 * bug, mote) * snow; world += wander;
  vec3 rel = mod(world - uCam.xyz, B) - 0.5 * B; float dist = length(rel), edge = max(abs(rel.x), max(abs(rel.y), abs(rel.z))) / (0.5 * B);
  float alpha = smoothstep(1.0, 0.8, edge) * saturate((dist - mix(2.5, 0.15, snow)) / mix(4.0, 0.5, snow)); // rain begins a little way off: between the camera and the car it would be needles against the dark
  vec3 camV = uTime.y > 1e-4 ? uCamDelta.xyz / uTime.y : vec3(0.0), smear = (v - camV) * uFall.z * mix(1.0, 0.45, snow);
  // the biggest flakes only close by, as clumps
  float size = mix(mix(mix(0.0009, 0.0016, h2.y), layer == 0 ? mix(0.002, 0.0045, sq(h2.y)) : mix(0.002, 0.004, h2.y), snow), 0.0008 + 0.0014 * h.x + 0.003 * bug, mote);
  float pix = dist * length(uRay2.xyz) * 2.0 * uRes.w, hw = max(size, pix * mix(0.5, 0.6, snow)), len = length(smear);
  if (snow < 0.5) { float most = dist * length(uRay2.xyz) * 0.33 / max(len, 1e-4); if (most < 1.0) { smear *= most; len *= most; } } // no streak of rain longer than a sixth of the picture is high
  alpha *= (size / hw) * mix(1.0, (2.0 * hw) / (2.0 * hw + len), snow * 0.7);
  // a flake right in front of the lens is out of focus: larger, softer and fainter
  float sharp = hw; hw += 0.016 * snow * (1.0 - mote) * saturate(1.0 - dist / 3.0); alpha *= min(1.0, sq(sharp / hw) * mix(1.0, 1.7, saturate(hw / sharp - 1.0)));
  if (snow < 0.5) { sharp = hw; hw += 0.0045 * saturate(1.0 - dist / 5.0); alpha *= sharp / hw; }
  alpha *= mix(0.25, 1.0, openness(rel + uCam.xyz).x) * mix(mix(0.06, 0.27, h.w * h.w), 0.8, snow); // less gets through the trees; most drops are hardly seen, a few flash
  if (alpha < 0.004) { gl_Position = GONE; return; }
  vec3 an = len > 1e-5 ? smear / len : camUpDir(); vec3 side = normalize(cross(an, rel) + vec3(1e-5, 0.0, 0.0)); vec2 k = CORNER[gl_VertexID];
  vec3 pos = rel - smear * (0.5 - 0.5 * k.y) + an * k.y * hw + side * k.x * hw;
  gl_Position = uVP * vec4(pos, 1.0); vUV = k; vRel = pos; vLong = len / (2.0 * hw);
  vec3 light = speckLight(rel, h.x, mix(mix(0.82, 0.55, snow), 0.86, mote)) * mix(mix(vec3(1.25), vec3(1.15), snow), vec3(1.0, 0.92, 0.8) * (1.0 - 0.7 * bug), mote);
  alpha *= mix(1.0, 0.75 * smoothstep(0.02, 0.2, luma(light)), mote); // motes show only where the sun finds them
  alpha *= mix(1.0, saturate(1.0 - len * 6.0), mote); // and only to a camera that is not rushing past: drawn out into a line a mote is nothing
  vCol = vec4(light, alpha);
}`.replace('camUpDir()', 'vec3(uViewM[0][1], uViewM[1][1], uViewM[2][1])');

const FRAGMENT = `${HEAD}${VEIL_GLSL}
in vec2 vUV; in vec3 vRel; flat in vec4 vCol; flat in float vLong; layout(location = 0) out vec4 o;
void main() {
  vec2 q = vec2(vUV.x, max(0.0, abs(vUV.y) * (vLong + 1.0) - vLong)); // a round head at each end of the streak
  float a = vCol.a * sq(saturate(1.0 - dot(q, q))) * 1.5 * inFront(gl_FragCoord.xy, 1.0 / gl_FragCoord.w, 0.1);
  a *= mix(1.0, 1.25 * pow(saturate(1.0 - vUV.y * vUV.y), 0.7), saturate(vLong * 0.05 - 0.2)); // a long streak of rain has no beginning and no end
  if (a < 0.003) discard; o = inAir(vCol.rgb, a, vRel);
}`;

export class Weather implements Veil {
  order = 40; rain = 0; snow = 0; /** dust and insects hanging in sunlit air, 0..1 */ motes = 0; shutter = 1 / 65; private p: Program;
  constructor(r: Renderer) { this.p = r.g.program('fx:fall', VERTEX, FRAGMENT); }
  draw(c: VeilContext) {
    const amount = Math.max(this.rain, this.snow); if (amount <= 0.01 && this.motes <= 0.01) return;
    const p = this.p.use(); c.bind(p); c.g.blend('premultiplied');
    if (amount > 0.01) { p.f('uFall', amount, this.snow > this.rain ? 1 : 0, this.shutter, 0); c.g.drawEmpty(6, PER_LAYER * 3); }
    if (this.motes > 0.01) { p.f('uFall', this.motes, 2, this.shutter, 0); c.g.drawEmpty(6, PER_LAYER * 2); }
  }
}
