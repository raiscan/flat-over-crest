import type { Renderer } from '../renderer.ts';
import type { Veil } from '../veil.ts';
import { COMMON, FULL_VERTEX, HEAD } from '../glsl.ts';
import { cue, HEAD as head, SCALE } from './score.ts';
import { bearing, flame } from './works/lighthouse.ts';
import { ease } from './motion.ts';

/** Dust in the revolving beam. Find the nearest point of each eye ray to the shaft,
 * stopping at the first solid surface. The flash only shows when the eye looks up the shaft. */
export function beam(r: Renderer): Veil {
  const p = r.g.program('opening:beam', FULL_VERTEX, `${HEAD}${COMMON}
in vec2 vUV; layout(location=0) out vec4 o;
uniform sampler2D uDepth;
uniform vec4 uSource;
uniform vec3 uAlong;
void main() {
  vec3 ray = viewRay(vUV), d = normalize(ray), lamp = (uSource.xyz-uCam.xyz)/${SCALE.toFixed(1)};
  float wall = linearDepth(texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r) * length(ray) / ${SCALE.toFixed(1)};
  float k = dot(uAlong,d), centre = dot(lamp,d), along = dot(lamp,uAlong);
  float s = clamp((k*centre-along)/max(.0001,1.-k*k),.08,4.5);
  float t = clamp(centre+k*s,.0,wall);
  float radius = .064+.079*s;
  float dist = length(t*d-lamp-uAlong*s) / radius;
  float haze = (1.-smoothstep(.25,1.08,dist)) * exp(-s*.86) * smoothstep(.02,.32,t);
  float aim = pow(max(0.,-along/length(lamp)),220.);
  vec3 q = lamp - d*centre;
  float flash = aim * smoothstep(.0,.16,centre) * smoothstep(-.2,.0,wall-centre) / (.032+dot(q,q)*6.);
  o = vec4(vec3(1.,.77,.39) * (haze*.66 + flash*.42)*uSource.w,0.);
}`);
  const start = cue('coast');
  return { order: 60, draw(c) {
    const t = c.time - start;
    if (t <= 1.96 || t > 3.9 && c.time < 83) return;
    const a = bearing(t);
    p.use().t('uDepth',c.depth).f('uSource', head[0]*SCALE, flame(t)*SCALE, head[1]*SCALE, ease(t,1.96,2.18))
      .f('uAlong', Math.sin(a), 0, Math.cos(a));
    c.g.full(p);
  } };
}
