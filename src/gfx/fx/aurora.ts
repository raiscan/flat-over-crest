import type { Program } from '../gl.ts';
import { FULL_VERTEX } from '../glsl.ts';
import type { Renderer } from '../renderer.ts';
import { HEAD, VEIL_GLSL, type Veil, type VeilContext } from '../veil.ts';

/**
 * Northern lights, for the sky shader: `vec3 aurora(vec3 dir, float time)` gives the light to add for a direction of view (y up).
 * The curtains are upright sheets standing on wavy lines high above the ground; the ray of view is cut at five heights, so the
 * fine streaks, which only depend on the place along the line, come out upright as they should. Green below, red at the upper edge.
 * It needs nothing but itself. Multiply the result by the strength wanted (about 1 at night, 0.25 at dusk).
 */
export const AURORA_GLSL = `
float auroraH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float sq2(float x) { return x * x; }
float auroraN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(auroraH(i), auroraH(i + vec2(1, 0)), f.x), mix(auroraH(i + vec2(0, 1)), auroraH(i + vec2(1, 1)), f.x), f.y); }
vec3 aurora(vec3 dir, float time) {
  if (dir.y < 0.02) return vec3(0.0);
  float dith = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + time * 7.3); // hides the steps between the heights
  vec3 sum = vec3(0.0); vec2 plan = dir.xz / (dir.y + 0.12);
  for (int i = 0; i < 6; i++) {
    float up = (float(i) + dith) / 6.0, h = 1.0 + up * 0.5; vec2 p = plan * h + vec2(0.3, 1.7);
    float bend = auroraN(p * 0.33 + vec2(time * 0.011, 0.0)) * 3.2 + sin(p.x * 0.55 + time * 0.021) * 0.7, f = p.y * 0.42 + bend;
    float line = abs(fract(f) - 0.5), sheet = exp(-line * line * 900.0) + 0.10 * exp(-line * line * 40.0);
    float along = p.x * 14.0 + bend * 7.0, ray = 0.15 + 0.85 * sq2(auroraN(vec2(along, time * 0.07))) * (0.4 + 1.2 * auroraN(vec2(along * 3.7, time * 0.19)));
    float where = smoothstep(0.32, 0.7, auroraN(p * 0.21 + vec2(-time * 0.006, 9.0))); // not everywhere at once
    vec3 col = mix(vec3(0.10, 1.0, 0.42), vec3(0.85, 0.12, 0.30), smoothstep(0.45, 1.0, up)) * mix(1.0, 0.10, sqrt(up));
    sum += col * sheet * ray * where;
  }
  return sum * 0.30 * smoothstep(0.02, 0.22, dir.y);
}
`;

const SHOW = `${HEAD}${VEIL_GLSL}${AURORA_GLSL}
in vec2 vUV; uniform vec4 uAurora; layout(location = 0) out vec4 o;
void main() { if (texelFetch(uDepth, ivec2(gl_FragCoord.xy), 0).r > 0.0) discard; vec3 d = normalize(viewRay(vUV)); o = vec4(aurora(d, uTime.x) * uAurora.x, 0.0); }`;

/** until the sky shader calls aurora() itself: adds it wherever the sky shows (reflections and the surroundings picture do not get it) */
export class AuroraLayer implements Veil {
  order = 1; strength = 0; private p: Program;
  constructor(r: Renderer) { this.p = r.g.program('fx:aurora', FULL_VERTEX, SHOW); }
  draw(c: VeilContext) {
    if (this.strength <= 0) return;
    const p = this.p.use(); c.bind(p); p.f('uAurora', this.strength, 0, 0, 0); c.g.blend('premultiplied'); c.g.full(p);
  }
}
