/** Wet morning after the hay was cut. Walked grass is lighter where the crowd has flattened it. */
import { GROUNDS } from './places.ts';
import { COMMON_HEAD, ground } from './roads.ts';

export const MEADOW = ground([.087, .165, .038], .78, GROUNDS.island.layers, COMMON_HEAD + `
float tread, hollow, spent;
void groundWeights(inout float w[LAYERS], inout float puddle, float d, float e, float wet, float canopy, float rocky, float growth, vec3 N, vec2 xz, float n1, float n2, float n3) {
  float grit = vnoise(xz * 4.7) - .5;
  tread = smoothstep(.02,.42,canopy + .19 * grit + .1 * (n2 - .55));
  hollow = smoothstep(.005,.205, rocky);
  spent = smoothstep(.3,.7,growth + .23 * (n1 - .5) + .26 * (n2 - .5));
  w[4] = .28 * tread + .52 * spent;
  w[3] = 1. - w[4];
  puddle = -4.;
}
#define PAINT
void groundPaint(inout vec3 c, inout float r, float d, float e, vec3 world, vec3 N, float n1, float n2, float n3, float dist) {
  vec2 field = world.xz + .51 * vec2(world.y, -world.y);
  float meadow = n1 * .4 + .6 * vnoise(field * .131 + 3.1);
  float wind = .58 + .61 * meadow + .19 * n2;
  float farGrass = smoothstep(37.,86.,max(abs(world.x),abs(world.z + 49.) - 51.));
  if (farGrass > 0.) {
    // The patchwork of hedges and hayfields seen from the brow.
    vec2 plot = vec2(world.x + .39 * world.z, world.z - .23 * world.x) * vec2(.016,.024);
    plot += .42 * vec2(vnoise(plot * .81),vnoise(plot * .76 + 7.1));
    float hay = vnoise(floor(plot) * 13.8);
    vec2 lip = abs(fract(plot + .008 * (meadow - .5)) - .5);
    float hedge = smoothstep(.458,.493,max(lip.x,lip.y));
    c *= mix(vec3(1.), mix(vec3(.46,.69,.52),vec3(1.67,1.,.88),hay) * (1. - hedge * .54), farGrass);
  }
  c *= mix(vec3(.78,1.28,.86), vec3(1.16,1.56,1.07), tread) * wind * (1. - .20 * hollow);
  c *= .77 + .39 * smoothstep(-.13,.51,dot(N.xz,uSun.xz));
  float chalk = (1. - smoothstep(.135, .235, abs(world.z) + .08 * n3)) * (1. - smoothstep(15.,16.,abs(world.x)));
  c = mix(c, vec3(.88,.81,.61), chalk * (.6 + .4 * n2));
  r = mix(.7,.46,clamp(hollow * .78 + tread * .35 + .13 * n1,0.,1.));
}
`, { SINK: '0.04', GROOVE: '0.06' });
