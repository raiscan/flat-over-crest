/** Steep enough to be a cliff, still sand all the way to the lip. Use the tyre map for the drifts. */
import { SAND_LAYERS } from './place/sand.ts';
import { COMMON_HEAD, ground } from './roads.ts';

export const DUNE = ground([.4, .28, .16], 1, SAND_LAYERS, COMMON_HEAD + `
float drift = 0.0;
void groundWeights(inout float w[LAYERS], inout float puddle, float d, float e, float wet, float canopy, float rocky, float growth, vec3 N, vec2 xz, float n1, float n2, float n3) {
  drift = smoothstep(.08, .92, canopy + .17 * (n1 - .5) + .13 * (n2 - .5));
  w[1] = 1.0 - drift;
  w[3] = drift;
  puddle = -4.0;
}
#define PAINT
// Two sizes of ripple, the little crests disappearing before they are a pixel apart.
float ripple(float x, float spacing) {
  float t = x / spacing;
  float edge = 1.0 - smoothstep(.15, .48, fwidth(t));
  return edge * (cos(t * 6.2832) + .42 * cos(t * 12.5664 - .94));
}
void groundPaint(inout vec3 c, inout float r, float d, float e, vec3 world, vec3 N, float n1, float n2, float n3, float dist) {
  vec2 p = vec2(world.x, (world.z - world.y) * .78);
  float bend = .7 * vnoise(.24 * p + 1.0) + .15 * vnoise(p * .69);
  float wind = .34 * p.y + .94 * p.x + 3.0 * n3;
  float ridges = .12 * ripple(wind + 1.5 * bend, 1.64) + .18 * ripple(wind + .4 * bend, .23);
  float swept = .76 + .24 * n1 + .10 * n2;
  c = mix(c * vec3(.95, .83, .69), vec3(.66, .456, .243) * swept, drift * .85);
  c *= (1.0 - ridges * (1.0 - .76 * drift)) * clamp(.96 + .45 * dot(N.xz, uSun.xz), .68, 1.28);
  r = .96;
}
`, { SINK: '0.048', GROOVE: '0.055' });
