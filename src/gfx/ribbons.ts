import type { SceneFrame, VehicleState } from '../contracts.ts';
import type { Program } from './gl.ts';
import { GBUFFER_READ, HEAD, SURFACE } from './glsl.ts';
import { VEIL_GLSL } from './veil.ts';

/**
 * The electric car's ribbons of light. Its paint carries two of them round the whole car; the third and fourth channel of the paint's fine picture
 * hold an arrow for every point: how long it is says how strongly the ribbon glows there (nothing outside), which way it points how far along the
 * ribbon one is, once round per pulse. The colour is the player's own paint. Light is only added, after everything else has been lit, so no other car
 * and no other shader knows about it.
 */
export const RIBBON_FRAGMENT = (car: string) => `${HEAD}${VEIL_GLSL}${car}
uniform sampler2D uFine, uLivery; uniform vec4 uRibbon, uRibbonB; /* where the pulses are (cosine, sine), light that is always there, light of the pulses; charging 0..1, which material is paint, light on the ground, the flash 0..1 */
in vec3 vRel, vNormal, vRest, vPane; in vec2 vUV; in vec4 vCol; flat in uvec2 vWhat; layout(location = 0) out vec4 o0;
void main() {
  vec2 a = (texture(uFine, vUV).ba * 255.0 - 128.0) / 127.0; vec3 paint = texture(uLivery, vUV).rgb; float on = min(length(a), 1.0), w = 1.0 / gl_FragCoord.w;
  if (int(vWhat.y) != int(uRibbonB.y) || on < 0.03 || !gl_FrontFacing /* only outside: a lining lies too close under the paint to hide it */ || sceneW(gl_FragCoord.xy) < w * 0.998 - 0.012) discard;
  float crest = 0.5 + 0.5 * dot(a, uRibbon.xy) / max(length(a), 0.03); crest *= crest; vec3 own = paint / max(max(paint.r, max(paint.g, paint.b)), 0.08);
  own = mix(own, vec3(0.38, 1.0, 0.56), uRibbonB.x * 0.85); own = mix(own, vec3(1.0), max(0.08 * crest, 0.55 * uRibbonB.w));
  float mud = saturate(uDirt.x * (0.25 + vCol.g) * (0.5 + vnoise3(vRest * 9.0))); o0 = inAirGlow(own * on * on * (uRibbon.z + uRibbon.w * crest) * (1.0 - 0.7 * mud), vRel);
}`;
/** what the ribbons throw on the road, the snow or the floor beside the car: a soft band along its outline */
export const RIBBON_LIGHT = `${HEAD}${VEIL_GLSL}${SURFACE}${GBUFFER_READ.replace('uniform sampler2D uG0, uG1, uDepth;', 'uniform sampler2D uG0, uG1;')}
uniform sampler2D uLivery; uniform vec4 uRibbon, uRibbonB, uBodyQuat, uAt, uHull, uPatch; layout(location = 0) out vec4 o0; /* half the width, half the length of the car; where its second and third colour lie plain in its picture */
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy); float z = texelFetch(uDepth, at, 0).r; if (z <= 0.0) discard; vec3 ray = viewRay(gl_FragCoord.xy * uRes.zw), rel = ray * linearDepth(z), q = qinv(uBodyQuat, rel - uAt.xyz);
  vec2 e = abs(q.xz) - uHull.xy; if (max(e.x, e.y) > 2.6 || q.y > 1.6 || q.y < -1.5 || max(e.x, e.y) < 0.24 && q.y > 0.16) discard; /* not on the car itself, nor on its outside mirrors */ Surf s = readSurf(at); if (s.model == MODEL_GLOW) discard;
  vec3 c = vec3(clamp(q.x, -uHull.x, uHull.x), 0.46, clamp(q.z, -uHull.y, uHull.y)); if (max(e.x, e.y) < 0.0) { if (e.x > e.y) c.x = q.x < 0.0 ? -uHull.x : uHull.x; else c.z = q.z < 0.0 ? -uHull.y : uHull.y; }
  vec3 l = c - q; float d2 = dot(l, l), nl = saturate(dot(qinv(uBodyQuat, s.normal), l) * inversesqrt(d2 + 1e-4) * 0.8 + 0.2), along = (c.z + 0.3 - 0.3 * smoothstep(-0.6, 0.6, q.x)) * 2.3;
  vec3 two = texture(uLivery, uPatch.xy).rgb, three = texture(uLivery, uPatch.zw).rgb; two /= max(max(two.r, max(two.g, two.b)), 0.08); three /= max(max(three.r, max(three.g, three.b)), 0.08);
  float crest = 0.5 + 0.5 * (cos(along * 1.7) * uRibbon.x + sin(along * 1.7) * uRibbon.y); vec3 own = mix(mix(three, two, smoothstep(-0.7, 0.7, sin(along - 0.6))), vec3(0.38, 1.0, 0.56), uRibbonB.x * 0.85);
  o0 = inAirGlow(own * s.albedo * nl * (uRibbon.z + uRibbon.w * crest * crest) * uRibbonB.z / (d2 * 2.2 + 0.35) * (1.0 - smoothstep(1.2, 2.6, max(e.x, e.y))), rel);
}`;

/** what the pulses do: one per car */
export class Ribbons {
  /** where they are, radians, and how fast they run */ private at = 0; private rate = 0.9; private power = 0; private time = 0; /** 1: a flash all over, dying away */ private flash = 0; private begun = 0;
  constructor(readonly paint: Program, readonly light: Program) {}
  /** `power`: 1 all the motors have, -1 all they can take back */
  update(car: VehicleState, f: SceneFrame) {
    const dt = f.dt, begun = f.begun ?? 0; this.time += dt; this.power += (Math.max(-1, Math.min(1, car.power ?? 0)) - this.power) * (1 - Math.exp(-dt * 7)); const p = this.power;
    if (begun > 0 && this.begun <= 0 && begun < 0.5) this.flash = 1; this.begun = begun; this.flash *= Math.exp(-dt * 2.6);
    // from nose to tail, at most two and a bit in a second; charging, back from tail to nose
    const want = p >= 0 ? 0.9 + 12.6 * p : -2.2 - 8.8 * -p; this.rate += (want - this.rate) * (1 - Math.exp(-dt * 5)); this.at = (this.at + this.rate * dt) % (Math.PI * 2);
  }
  /** hands a program the light of this moment. `grey`: what looks middle grey in this scene; `dark`: the lamps are on */
  bind(p: Program, paint: number, grey: number, dark: boolean, parked: boolean, inside: boolean) {
    const push = Math.abs(this.power), breath = 0.5 - 0.5 * Math.cos(this.time * 1.25), k = grey * (inside ? 0.4 : 1), rest = parked ? 0.7 + 4.3 * breath : dark ? 1.0 : 0.14, swing = parked ? 1.0 + 2.0 * breath : dark ? 1.3 + 2.7 * push : 0.35 + 0.9 * push;
    p.f('uRibbon', Math.cos(this.at), Math.sin(this.at), k * (rest + (dark ? 7 : 3.5) * this.flash), k * swing).f('uRibbonB', Math.max(0, -this.power), paint, parked ? 1.4 : 0.36, this.flash); return p;
  }
}
