import type { Renderer } from '../renderer.ts';
import { COMMON, FULL_VERTEX, HEAD } from '../glsl.ts';
import type { Veil } from '../veil.ts';
import { ease } from './motion.ts';
import { LAMP, SCALE } from './score.ts';

export const heat = (t: number) => t < 94.5 ? .13*ease(t,1.5,1.62)+.87*ease(t,1.57,2.06) : 0;

/** The glass envelope stays centred on the three axes. Use the actual first
 * intersection, including when the thing behind the glass is a glowing wire. */
export function envelope(r: Renderer): Veil {
  const p = r.g.program('opening:bulb',FULL_VERTEX,`${HEAD}${COMMON}
in vec2 vUV; layout(location=0) out vec4 o;
uniform sampler2D uDepth;
uniform vec4 uBulb;
void main() {
  vec3 ray = viewRay(vUV), d = normalize(ray);
  vec3 origin = (uCam.xyz-uBulb.xyz)/${SCALE.toFixed(1)};
  float reach = -dot(origin,d);
  vec3 off = origin+d*reach;
  float sq = dot(off,off);
  if (reach < .365 || sq>.137) discard;
  float chord = sqrt(max(.0,.133225-sq));
  float t = reach-chord;
  float wall = linearDepth(texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r) * length(ray)/${SCALE.toFixed(1)};
  if (t>wall) discard;
  vec3 n = normalize(off-d*chord), w = reflect(d,n);
  float f = pow(1.-clamp(chord/.365,0.,1.),2.6);
  /* Club window and the lower lip of the shade. */
  vec2 frame = w.xy/max(.1,w.z);
  vec2 q = (frame-vec2(-.97,.63))*vec2(1.5,1.18);
  vec2 pane = abs(fract(1.5*q+.5)-.5);
  float light = (1.-smoothstep(.88,1.,max(abs(q.x),abs(q.y))))*(1.-smoothstep(.38,.47,max(pane.x,pane.y)));
  float rim = 1.-smoothstep(.0,.043,abs(w.y-.65));
  vec3 sun = uSunCol.rgb*pow(max(0.,dot(uSun.xyz,w)),185.);
  vec3 warm = mix(vec3(1.,.25,.032),vec3(1.,.63,.21),uBulb.w)*uBulb.w;
  float mask = 1.-smoothstep(.131,.134,sq);
  vec3 glass = vec3(.43,.67,.79)*(.047+light*.84+f*.55) + .9*sun;
  vec3 glow = warm*(.068/(.065+sq*12.)+.76*f+.19*rim);
  o = vec4(glass+glow,.085+.49*f)*mask;
}`);
  return { order:57, draw(c) {
    const t = c.time;
    if ((t>10 && t<46) || (t>55 && t<83)) return;
    p.use().t('uDepth',c.depth).f('uBulb',LAMP[0]*SCALE,LAMP[1]*SCALE,LAMP[2]*SCALE,heat(t));
    c.g.full(p);
  } };
}
