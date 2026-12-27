/** Two quadrants stow below the lap line and meet over the track. The
 * brass rims and the clear glass share a radius and a single opening angle.
 * A tangential drawbar takes the sleigh round the .227 radius circuit. */
import { offset, trackAt } from '../../../shared/privateer/world.ts';
import { sphereVisible } from '../../frame.ts';
import { COMMON, FULL_VERTEX, HEAD } from '../../glsl.ts';
import type { Renderer } from '../../renderer.ts';
import type { Veil } from '../../veil.ts';
import { catchAt, ease } from '../motion.ts';
import { CLUB_ROOM } from '../room.ts';
import { SCALE, cue } from '../score.ts';
import type { Work } from '../work.ts';
import { BLUE, GOLD, NICKEL, OAK, enamel, felt, glow, tau, wood, type Bench } from './bench.ts';
import { turned } from './carving.ts';

const [hx,hz] = offset('noel',-.532,-.252);
const [x,z] = trackAt('noel'), y = .648, radius = .365, lane = .227;
const { cos,sin,PI,max } = Math;
const snow = 0xf5fbff, red = enamel(0xc62d20), dark = enamel(0x10263a);
const lift = (t: number) => .952*(catchAt(t,3.008,3.571,.016)-1);
const gap = (t: number) => PI*.5*(1-ease(t,3.498,4.5));

function course(k: Bench) {
  // Leave a passage under the rim for the lane to the lakes.
  k.at(0,0,0,'y',.434,()=>{
    for (const s of [-1,1]) {
      const u = s<0?-.306:.143, width = s<0?.063:.264, depth = s<0?.226:.427;
      k.board(u,.088,0,width,.465,depth,wood(0x91391a),.016);
      k.board(u,.437,0,width+.01,.078,depth+.008,red);
      k.board(u,.512,0,width+.021,.054,depth+.022,GOLD);
    }
  });
  turned(k,0,0,0,red,[[.562,.349],[.58,.38],[.607,.372]],k.small?16:40);
  k.cylinder(0,.593,0,.386,.022,GOLD);
  k.cylinder(0,.612,0,.38,.022,dark);
  k.cylinder(0,.633,0,.349,.013,snow);
  k.at(0,y,0,'x',PI/2,()=>k.ring(0,0,0,.148,.307,.007,BLUE,k.small?24:52));
  for (const side of [-1,1]) {
    k.disc(0,y,radius*side,.048,.056,red,12);
    k.bolt(0,y,.397*side,.023);
  }
  // Red and white kerbs, a chequered line and the little club hut on the infield.
  for (let j=0;j<16;j++) k.at(0,0,0,'y',j*tau/16,()=>{
    k.box(0,.646,.323,.061,.012,.024,red);
    if (!k.small) {
      k.box(-.053,.652,lane,.043,.003,.01,snow);
      k.at(0,.586,.379,'z',PI/4,()=>k.box(0,-.01,0,.02,.02,.008,GOLD));
    }
  });
  for (let j=0;j<6;j++) for (let i=0;i<2;i++)
    k.box(.165+.024*j,.651,i*.024,.024,.005,.024,(i+j)%2?dark:snow);
  hut(k);
}

// A wooden copy of the hut and its little stand of firs inside the snow globe.
function hut(k: Bench) {
  k.board(-.028,.646,.023,.15,.078,.105,red);
  k.box(-.028,.723,.023,.175,.071,.134,snow,0,.046);
  k.box(-.045,.648,.077,.041,.061,.006,OAK);
  k.box(-.045,.709,.084,.049,.006,.02,snow);
  k.box(-.045,.647,.084,.053,.007,.022,BLUE);
  k.box(-.081,.745,.007,.019,.054,.019,red);
  k.box(-.081,.792,.007,.024,.009,.025,snow);
  if (!k.small) {
    k.bolt(-.032,.679,.082,.004,GOLD);
    for (const u of [-.096,.04]) k.box(u,.65,.077,.005,.073,.006,snow);
    for (const u of [-.081,-.001,.029]) {
      k.box(u,.696,.082,.022,.002,.003,OAK);
      k.box(u,.681,.082,.002,.024,.003,OAK);
    }
  }
  for (const u of [-.081,-.001,.029]) k.box(u,.681,.077,.021,.024,.006,glow(0xff9822));
  for (const u of [-.087,.003,.085]) {
    const w = u>0?0:-.092;
    const h = .742+u*.552;
    k.cylinder(u,.637,w,.016,h-.637,OAK,5);
    for (let j=0;j<3;j++) {
      k.lathe(u,h+j*.043,w,.065-.009*j,.105,0,felt(0x09613e));
      k.lathe(u,h+.02+j*.043,w,.055-.009*j,.089,0,snow);
    }
  }
}

function sledge(k: Bench) {
  k.board(0,.684,lane,.159,.02,.108,red);
  k.board(-.074,.696,lane,.015,.085,.105,red);
  k.box(-.074,.779,lane,.021,.009,.114,GOLD);
  for (const s of [-1,1]) {
    const w = lane+s*.052;
    k.board(0,.697,w,.156,.031,.01,red);
    k.box(0,.728,w,.157,.006,.012,GOLD);
    k.box(-.003,.654,w,.172,.012,.011,GOLD);
    for (const u of [-.054,.049]) k.box(u,.66,w,.016,.034,.009,red);
    k.rod([.08,.66,w],[.104,.69,w],.007,GOLD);
    k.rod([.104,.69,w],[.097,.708,w],.007,GOLD);
    const a = lane+s*.029;
    k.rod([.071,.718,w],[a*sin(1.255),.751,a*cos(1.255)],.004,red);
  }
  k.at(0,0,0,'y',1.15,()=>{
    k.box(0,.651,lane,.119,.002,.058,NICKEL);
    k.box(.023,.748,lane,.019,.009,.063,GOLD);
  });
}

function arch(k: Bench) {
  const n = k.small?14:34;
  for (let j=0;j<=n;j++) {
    const a = PI*j/n;
    let v = 0;
    for (const b of [-1,1]) for (const c of [-1,1]) {
      const r = radius+.005*c;
      v = k.vertex(x+.005*b,y+r*sin(a),z+r*cos(a),b>0?GOLD:NICKEL);
    }
    if (j) {
      k.face(v,v-1,v-5,v-4); k.face(v-1,v-3,v-7,v-5);
      k.face(v-3,v-2,v-6,v-7); k.face(v-2,v,v-4,v-6);
    }
  }
}

export function globe(): Work {
  let grove: number, stand: number, team: number, left: number, right: number;
  return {
    land:'noel',length:4.5,
    sounds:[
      {at:3,kind:'lift',weight:.39,long:.54,pos:[x,y,z]},
      {at:3.75,kind:'roll',weight:.38,long:.7,pos:[x,y,z]},
      {at:4.5,kind:'click',weight:.52,pos:[x,y+radius,z]},
    ],
    build(k) {
      grove = k.piece('hut',()=>{
        k.cylinder(0,.469,0,.139,.145,OAK,16);
        k.cylinder(0,.611,0,.144,.016,red,16);
        k.cylinder(0,.626,0,.143,.02,snow,16,.14);
        hut(k);
      });
      stand = k.piece('circuit',()=>k.at(x,0,z,'y',0,()=>course(k)));
      team = k.piece('sleigh',()=>k.at(x,0,z,'y',0,()=>sledge(k)));
      left = k.piece('west',()=>arch(k));
      right = k.piece('east',()=>arch(k));
    },
    move(t,put) {
      put(grove).shift(0,-.646,0).scale(2.72).turn('y',.246)
        .shift(hx,.593+1.428*(catchAt(t,1.94,2.933,.014)-1),hz).light(.017+.063*ease(t,3,3.63));
      put(stand).shift(0,lift(t),0).light(.103);
      put(team).turn('y',-1.261+1.542*max(0,t-3.331),x,y,z).follow(put(stand));
      const angle = gap(t)+.015;
      put(left).turn('z',angle,x,y,z).follow(put(stand));
      put(right).turn('z',-angle,x,y,z).follow(put(stand));
    },
  };
}

/** Trace the two faces against the depth of the track, animals and map.
 * Reflect the same high windows that light the clock. */
export function dome(r: Renderer): Veil {
  const p = r.g.program('opening:globe', FULL_VERTEX, `${HEAD}${COMMON}${CLUB_ROOM}
in vec2 vUV; layout(location=0) out vec4 o;
uniform sampler2D uDepth;
uniform vec4 uGlobe;
uniform vec2 uGate;
vec4 glass(vec3 n, vec3 d) {
  if(n.y<.0 || abs(n.x)*uGate.x<n.y*uGate.y) return vec4(0.);
  float f = .061+.81*pow(1.-min(1.,abs(dot(n,d))),4.);
  vec3 bounce = reflect(d,n);
  float glint = pow(max(.0,dot(bounce,uSun.xyz)),390.);
  vec3 room = seen(bounce)+vec3(.18,.34,.46);
  return vec4(f*room+glint*vec3(2.7,2.3,1.7),f);
}
void main() {
  vec3 ray = viewRay(vUV), d = normalize(ray), eye = (uCam.xyz-uGlobe.xyz)/uGlobe.w;
  float t = -dot(eye,d);
  vec3 foot = eye+t*d;
  float chord = 1.-dot(foot,foot);
  if(chord<=.0 || t<.0) discard;
  float h = sqrt(chord);
  float wall = linearDepth(texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r)*length(ray)/uGlobe.w;
  if(t-h>=wall) discard;
  vec4 front = glass(foot-h*d,d);
  vec4 back = t+h<wall ? glass(foot+h*d,d) : vec4(0.);
  /* Wind the snow up with the sleigh. Sample only between the glass and the first solid. */
  float flakes = .0;
  for(int j=0;j<5;j++) {
    float layer = (float(j)-2.)*.357;
    vec3 q = foot+d*layer;
    if(layer+t>=wall || q.y<.0 || dot(q,q)>.945) continue;
    vec2 uv = vec2(q.x+q.z*.63+.071*sin(uTime.x*3.+layer*16.),q.y+uTime.x*.36)*6.;
    vec2 seed = hash22(floor(uv)+layer*11.);
    float size = .025+.057*seed.y;
    flakes += (1.-smoothstep(.0,size,length(fract(uv)-.11-.78*seed)))*seed.x;
  }
  o = front+back*(1.-front.a);
  o.rgb += vec3(.95,1.4,1.7)*flakes;
}`);
  const start = cue('noel'), u = x*SCALE, w = z*SCALE, size = radius*SCALE;
  return {order:58,draw(c) {
    const t = c.time-start;
    if (t<3.498) return;
    const v = r.view, pos = v.pos, h = (y+lift(t))*SCALE;
    if (!sphereVisible(v.planes,v.planeCount,u-pos[0],h-pos[1],w-pos[2],size)) return;
    const a = gap(t);
    p.use().t('uDepth',c.depth).f('uGlobe',u,h,w,size).f('uGate',cos(a),sin(a));
    c.g.full(p);
  }};
}
