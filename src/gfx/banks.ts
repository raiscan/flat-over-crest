/** The same masks guide the tyres and the eye on each face. */
import { MEADOW } from './meadow.ts';
import { GROUNDS } from './places.ts';
import { SAND_LAYERS } from './place/sand.ts';
import { COMMON_HEAD, ground } from './roads.ts';

const DUNE = ground([.4, .28, .16], 1, SAND_LAYERS, COMMON_HEAD + `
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
  float face = smoothstep(29., 48., -world.z);
  c *= mix(vec3(.95, .83, .69), vec3(.47, .451, .305), face);
  c = mix(c, vec3(.72, .529, .312) * swept, drift * .9);
  c *= (1.0 - ridges * (1.0 - .76 * drift)) * clamp(.96 + .45 * dot(N.xz, uSun.xz), .68, 1.28);
  r = .96;
}
`, { SINK: '0.048', GROOVE: '0.055' });

const PASTURE = ground([.085, .115, .047], .8, GROUNDS.glen.layers, COMMON_HEAD + `
float groove, peat, turf;
void groundWeights(inout float w[LAYERS], inout float puddle, float d, float e, float wet, float canopy, float rocky, float growth, vec3 N, vec2 xz, float n1, float n2, float n3) {
  float flecks = .18 * (n1 - .5) + .19 * (n2 - .5) + .06 * (vnoise(xz * 6.5) - .5);
  groove = smoothstep(.035, .38, canopy + flecks * .46);
  float crag = smoothstep(.2, .8, rocky + flecks * 1.6) * (1. - .55 * groove);
  peat = smoothstep(.48, .785, wet + flecks + .39 * groove) * (1. - crag);
  turf = saturate(1. - peat - crag);
  float moor = smoothstep(.4, .75, n3 + .18 * n1) * growth * .42;
  w[2] = peat; w[3] = turf * (1. - moor); w[7] = turf * moor;
  w[6] = crag; w[0] = .33 * groove + .25 * smoothstep(.48, .72, n1) * peat;
  // A shine on the churned ground and standing water only where the bank levels out.
  puddle = -1.21 + .62 * peat + .27 * groove + .53 * (n1 - .5) - .1 * (1. - N.y);
  if (N.y > .985) puddle += .26 * groove * smoothstep(.47, .76, n3);
  // From the gate the narrow channels break the reflection of the sky into small glints.
  puddle -= .84 * smoothstep(9., 27., length(xz - uCam.xz)) * (.33 + .67 * smoothstep(.17, .57, n1));
}
#define PAINT
void groundPaint(inout vec3 c, inout float r, float d, float e, vec3 world, vec3 N, float n1, float n2, float n3, float dist) {
  float lime = vnoise(world.xz * .082 + 9.) * .62 + n2 * .38;
  c *= mix(vec3(1.), vec3(1.16, 2.22, 1.03) * (.78 + .52 * lime), turf);
  // Gloss in the wet channel, broken earth each side. A broad mirror on a slope picks up the whole pale sky.
  float channel = smoothstep(.48, .95, groove);
  c = mix(c, vec3(1.48, .52, .15) * (.029 + c.r * .61) * (.69 + .54 * n2), peat);
  c *= 1. - .38 * channel;
  r = mix(r, .67, peat);
  r = mix(r, 1.67, max(peat, groove) * smoothstep(12., 36., dist));
}
`, { SINK: '0.05', GROOVE: '0.08', MOOR: 1 });

const SLABS = ground([.21, .20, .19], .9, GROUNDS.col.layers, COMMON_HEAD + `
float loose;
void groundWeights(inout float w[LAYERS], inout float puddle, float d, float e, float wet, float canopy, float rocky, float growth, vec3 N, vec2 xz, float n1, float n2, float n3) {
  loose = smoothstep(.15, .88, canopy + .39 * (n1 - .5) + .32 * (n2 - .5));
  w[5] = loose * smoothstep(.1, .61, N.y); w[6] = 1.0 - w[5];
  puddle = -4.;
}
#define PAINT
void groundPaint(inout vec3 c, inout float r, float d, float e, vec3 world, vec3 N, float n1, float n2, float n3, float dist) {
  vec2 p = vec2(world.x + world.z * .15, world.z - .47 * world.y + world.x * .28);
  float flake = .64 * n2 + .36 * n1;
  float crack = crazed(p * vec2(.54, .34) + .16 * flake);
  float seam = 1.0 - smoothstep(.002, .014 + .015 * flake, crack);
  float lip = smoothstep(.0, .027, crack) * (1. - smoothstep(.027, .054, crack));
  float worn = 1. - loose;
  c *= mix(vec3(.70, .71, .75), vec3(1.25, 1.10, .95), worn) * (.72 + .36 * n1 + .22 * n3);
  float fissure = vnoise(p * .12), bed = .5 + .5 * sin(world.y * .58 + 4.2 * n1 + world.x * .37 + 5.3 * fissure + n2);
  c *= mix(vec3(1.0), mix(vec3(.57,.59,.63), vec3(1.24,1.17,1.06), smoothstep(.17, .81, bed)), loose * (.27 + .38 * fissure));
  c *= 1.0 + worn * (.17 * lip - .75 * seam) * (1.0 - smoothstep(13., 46., dist));
  r = mix(.69, .97, loose);
}
`, { SINK: '0.0', GROOVE: '0.0' });

export const BANKS = { sand: DUNE, grass: PASTURE, rock: SLABS, cheese: MEADOW };
