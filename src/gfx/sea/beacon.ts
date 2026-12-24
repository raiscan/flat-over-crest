import type { Device, Program } from '../gl.ts';
import { FROM_VERTEX, HEAD, VEIL_GLSL, type Veil, type VeilContext } from '../veil.ts';

/** beams of a lighthouse: how many arms, seconds for one turn, how strong */
export interface BeaconLook { arms: number; turn: number; power: number }

/**
 * The lamp of a lighthouse and its beams in the thick air. An arm of light is a long ribbon that turns its flat side to the eye; how bright a spot of
 * it looks depends on how far the beam has spread there and on how nearly it shines at us. When an arm sweeps over the camera the lamp itself flashes.
 */
const VERTEX = `${HEAD}${FROM_VERTEX}${VEIL_GLSL}
uniform vec4 uLight; /* place, angle of the first arm */ uniform vec4 uArms; /* how many, power, length */ out vec2 vUV; out vec3 vRel; flat out float vKind; flat out float vGain;
const vec2 CORNER[6] = vec2[6](vec2(0, -1), vec2(1, -1), vec2(1, 1), vec2(0, -1), vec2(1, 1), vec2(0, 1));
void main() {
  vec3 at = uLight.xyz - uCam.xyz; vec2 c = CORNER[gl_VertexID % 6]; int arm = gl_InstanceID; vKind = float(arm) < uArms.x ? 0.0 : 1.0; vUV = c; vGain = 0.0; vec3 pos;
  if (vKind < 0.5) { // pieces that grow longer outwards, so that the ribbon bends the right way near the eye
    float n = float(gl_VertexID / 6), f = pow((n + c.x) / 24.0, 2.0), a = uLight.w + float(arm) * 6.2831853 / uArms.x; vec3 d = vec3(sin(a), -0.004, cos(a)), p = at + d * f * uArms.z, side = normalize(cross(d, p) + vec3(0.0, 1e-4, 0.0)); float wide = 0.9 + f * uArms.z * 0.032;
    pos = p + side * c.y * wide; vUV.x = f; vGain = wide;
  } else { float s = 7.0 + 0.055 * length(at); vec3 right = vec3(uViewM[0][0], uViewM[1][0], uViewM[2][0]), up = vec3(uViewM[0][1], uViewM[1][1], uViewM[2][1]); vec2 q = vec2(c.x * 2.0 - 1.0, c.y); pos = at + (right * q.x + up * q.y) * s; vUV = q; if (gl_VertexID >= 6) { gl_Position = vec4(-3.0, -3.0, 0.5, 1.0); vRel = pos; return; }
    vec3 to = -normalize(at); for (int i = 0; i < 4; i++) { if (float(i) >= uArms.x) break; float a = uLight.w + float(i) * 6.2831853 / uArms.x; vGain += exp(-(1.0 - dot(vec3(sin(a), 0.0, cos(a)), normalize(vec3(to.x, 0.0, to.z)))) * 900.0); } }
  gl_Position = uVP * vec4(pos, 1.0); vRel = pos;
}`;
const FRAGMENT = `${HEAD}${VEIL_GLSL}
uniform vec4 uLight, uArms; in vec2 vUV; in vec3 vRel; flat in float vKind; flat in float vGain; layout(location = 0) out vec4 o; const vec3 WARM = vec3(1.0, 0.91, 0.72);
void main() {
  if (vKind > 0.5) { float r = length(vUV), core = exp(-r * r * 260.0) * 9.0 + 0.12 / (0.02 + r * r * 6.0) * smoothstep(1.0, 0.3, r); vec3 c = WARM * core * uArms.y * (0.10 + 5.0 * vGain); o = inAirGlow(c * inFront(gl_FragCoord.xy, 1.0 / gl_FragCoord.w - 2.0, 1.0), vRel); return; }
  float d = length(vRel), edge = exp(-vUV.y * vUV.y * 5.0) * smoothstep(1.0, 0.75, abs(vUV.y)), along = vUV.x * uArms.z, spread = 0.9 + along * 0.032; vec3 way = normalize(vRel + uCam.xyz - uLight.xyz);
  float g = phaseHG(dot(way, -vRel / d), 0.62) * 4.0, thick = 0.75 + 0.5 * vnoise((vRel.xz + uCam.xz) * 0.03 + uTime.x * vec2(0.5, 0.3)); // drifting spray in the beam
  float a = edge * g * thick * uArms.y * 0.55 / (1.0 + spread * 0.55) * smoothstep(1.0, 0.6, vUV.x) * exp(-along * 0.0016) * inFront(gl_FragCoord.xy, 1.0 / gl_FragCoord.w, 3.0) * smoothstep(2.0, 14.0, d); if (a < 1e-4) discard; o = inAirGlow(WARM * a, vRel);
}`;

const MADE: { p: Program | null } = { p: null };
export function beaconProgram(g: Device) { return MADE.p ??= g.program('sea:beacon', VERTEX, FRAGMENT); }

export class Beacon implements Veil {
  order = 12; private p: Program;
  /** at = the middle of the lamp */
  constructor(g: Device, private at: [number, number, number], private look: BeaconLook) { this.p = beaconProgram(g); }
  draw(c: VeilContext) {
    const { arms, turn, power } = this.look; if (power <= 0) return; const p = this.p.use(); c.bind(p);
    p.f('uLight', this.at[0], this.at[1], this.at[2], (c.time / turn * 2 * Math.PI) % (2 * Math.PI)).f('uArms', arms, power, 1100, 0); c.g.drawEmpty(144, arms + 1);
  }
}
