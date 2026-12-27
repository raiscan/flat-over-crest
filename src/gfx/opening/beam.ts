import type { Renderer } from '../renderer.ts';
import type { Veil } from '../veil.ts';
import { COMMON, FULL_VERTEX, HEAD } from '../glsl.ts';
import { cue, HEAD as head, LAMP, SCALE } from './score.ts';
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

/** House dust drifting down through the light. The same grains stay put in the room as
 * the camera goes by. A shutter or a ring between us and the bulb cuts off the flare. */
export function dust(r: Renderer): Veil {
  const p = r.g.program('opening:dust',FULL_VERTEX,`${HEAD}${COMMON}
in vec2 vUV; layout(location=0) out vec4 o;
uniform sampler2D uDepth;
uniform vec4 uBulb;
void main() {
  vec3 ray = viewRay(vUV), d = normalize(ray), eye = (uCam.xyz-uBulb.xyz)/${SCALE.toFixed(1)};
  float wall = linearDepth(texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r) * length(ray)/${SCALE.toFixed(1)};
  float specks = 0.;
  for (int i=0; i<4; i++) {
    float layer = float(i)*.683+.48;
    float t = (eye.z-layer)/max(.001,-d.z);
    if (t<.14 || t>wall) continue;
    vec2 q = eye.xy+t*d.xy;
    float cone = (1.-smoothstep(.3,1.54,length(q)+layer*.13+q.y*.53));
    vec2 uv = q*5.8+vec2(.14*sin(uTime.x*.75+layer),uTime.x*(.16+.06*layer));
    vec2 f = hash22(floor(uv)+31.*layer);
    vec2 dist = fract(uv)-.17-.66*f;
    float size = .028+.019*f.y;
    specks += cone*f.x*smoothstep(.38,1.,t)*(1.-smoothstep(.0,size,length(dist)));
  }
  float reach = max(0.,-dot(eye,d));
  vec3 q = eye+reach*d;
  float glare = smoothstep(-.74,-.46,wall-reach)*smoothstep(.8,2.,reach) / (1.+dot(q,q)*6.);
  o = vec4(vec3(1.,.71,.32)*(specks*1.2+glare*.86)*uBulb.w,0.);
}`);
  return { order: 64, draw(c) {
    const t = c.time;
    const light = ease(t,1.5,1.69) - ease(t,6.33,6.91)
      + ease(t,47.6,48.4) - ease(t,49.14,49.83) + ease(t,50.96,51.82) - ease(t,52.41,53.7);
    if (light <= 0) return;
    p.use().t('uDepth',c.depth).f('uBulb',LAMP[0]*SCALE,LAMP[1]*SCALE,LAMP[2]*SCALE,light);
    c.g.full(p);
  } };
}
