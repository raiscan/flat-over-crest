import type { SceneFrame, Vec3 } from '../../contracts.ts';
import { Sheets } from './sheet.ts';
import { Kit, tau } from '../atlas/kit.ts';
import type { Mesh, Program } from '../gl.ts';
import type { AirLook } from '../places.ts';
import type { Drawable, Guest, Renderer } from '../renderer.ts';
import { Sky } from '../sky.ts';
import { bindShadow, compileSurface, type SurfacePrograms } from '../surface.ts';
import { COMMON, FROM_VERTEX, HEAD } from '../glsl.ts';
import type { Veil } from '../veil.ts';
import { norm } from '../mat.ts';

const X = 6.48, Z = 7.2, H = 4.68;
/** The kit for the wooden railway doubles as a carpenter's shop. */
const PLANK: number = 1, BEAM: number = 2, FLOOR: number = 3, DAY: number = 4, IRON: number = 5, WIRE: number = 6, LIGHT: number = 7, FLAG: number = 8, POT: number = 9, GNOME: number = 10, BULB: number = 11, BOARD: number = 12, JAR: number = 13;
const oak = 0x80553a, deal = 0xb88a5f, steel = 0x545358, rope = 0xc0a780, dark = 0x251f19;
const colours = [0xe84535, 0x3d98ae, 0xffcc49, 0xf8efc3, 0x568768];

/** A board with its ends cut out for the casement, and a real crack between this one and the next. */
function walls(k: Kit) {
  const wood = [0x86583e,0x966647,0x966a4c,0xa07351,0x94674b,0x83593e,0x976348];
  k.box(0,-.1,0,X*2,.1,Z*2,deal,0,1,FLOOR);
  k.box(0,H,0,X*2,.1,Z*2,0x4e382c,0,1,BEAM);
  for (const sign of [-1,1]) {
    const x = sign*X, z = sign*Z;
    for (let i=0; i<60; i++) {
      const u = (i-29.5)*.24, w = .238 - .001*(i*43%5) - (i%7 === 2 ? .022 : i%5 === 3 ? .009 : 0), tin = wood[(i*51 + (i>>2))%7];
      const pane = sign>0 ? i>=24 && i<50 : i>=9 && i<25;
      k.box(x,0,u,.011,pane ? 1.05 : H,w,tin,0,1,PLANK);
      if (pane) k.box(x,4.24,u,.011,H-4.24,w,tin,0,1,PLANK);
      if (i<54) {
        const a = (i-26.5)*.24, door = sign<0 && Math.abs(a)<2.4;
        k.box(a,0,z,w,door ? 3.54 : H,.011,door ? 0x873c2c : wood[(i*3)%7],0,1,PLANK);
        if (door) k.box(a,3.58,z,w,1.1,.011,tin,0,1,PLANK);
      }
    }
    const left = sign>0 ? -1.44 : -5.04, span = sign>0 ? 6.24 : 3.84, centre = left+span/2, bars = sign>0 ? 8 : 5;
    for (let i=0; i<=bars; i++) {
      const edge = !i || i===bars, width = edge ? .16 : i%2 ? .041 : .084;
      k.box(x-sign*.057,.97,left+i*span/bars,.155,3.34,width,edge ? oak : 0x5b7367,0,1,PLANK);
    }
    for (let i=0; i<=3; i++) k.box(x-sign*.08,1+i*1.065,centre,i ? .2 : .34,i%3 ? .055 : .13,span+.22,i%3 ? 0x657a67 : deal,0,1,BEAM);
    for (let i=-3; i<=3; i++) k.box(2.08*i,0,z-sign*.12,.20,H,.2,oak,0,1,PLANK);
    for (const y of [.16,.83,3.48,4.35]) {
      if (y<1 || y>4) k.box(x-sign*.085,y,0,.16,.15,Z*2,oak,0,1,BEAM);
      k.box(0,y,z-sign*.095,X*2,.16,.17,oak,0,1,BEAM);
    }
    // The double doors, with wooden stays and long iron hinges.
    for (const y of [.48,2.97]) {
      k.box(sign*1.18,y,-Z+.14,2.26,.21,.16,0x733323,0,1,BEAM);
      k.box(sign*1.73,y+.07,-Z+.24,1.18,.083,.026,steel,0,1,IRON);
    }
    k.rod([sign*2.23,.6,-Z+.145],[sign*.15,3.09,-Z+.145],.123,0x773825,BEAM,4);
    k.box(sign*.078,0,-Z+.14,.13,3.56,.17,0x542a20,0,1,PLANK);
    k.box(sign*.21,1.26,-Z+.23,.065,.27,.08,steel,0,1,IRON);
  }
  for (let i=-3; i<=3; i++) {
    const z = i*2.22;
    k.box(0,4.11,z,X*2,.29,.21,oak,0,1,BEAM);
    for (const s of [-1,1]) {
      if (s>0 ? i<0 || i===3 : i< -2 || i>=0) {
        k.box(s*(X-.17),0,z,.25,H,.22,oak,0,1,PLANK);
        k.rod([s*6.26,2.92,z],[s*4.92,4.22,z],.147,oak,BEAM,4);
      }
      if (!i) k.box(s*3.76,4.45,0,.14,.23,Z*2,deal,0,1,BEAM);
    }
  }
  // The warm garden is behind the boards and never casts a shadow.
  for (const s of [-1,1]) {
    k.box(s*(X+.18),-.2,0,.05,H+.4,Z*2+.5,0xffffff,0,1,DAY);
    k.box(0,-.2,s*(Z+.18),X*2+.5,H+.4,.05,0xffffff,0,1,DAY);
  }
}

/** Last summer's flags. Each hangs a little differently. */
function line(k: Kit, a: Vec3, b: Vec3, n: number, lights = false) {
  const at = (i: number): Vec3 => {
    const t = i/n;
    return [a[0]+t*(b[0]-a[0]), a[1]+t*(b[1]-a[1]) - t*(1-t)*(lights ? 2.1 : 2.85), a[2]+t*(b[2]-a[2])];
  };
  for (let i=0; i<n; i++) {
    k.rod(at(i),at(i+1),.009,lights ? dark : rope);
    const c = colours[(i*3+2)%5], [x,y,z] = at(i+.5);
    if (lights) {
      k.lathe(x,y-.07,z,.026,.07,.026,dark);
      k.puff(x,y-.105,z,.039,.054,c,i%2 ? BULB : 0);
    } else if (i%11 !== 6) {
      const l = k.vertex(...at(i+.08),c,FLAG), r = k.vertex(...at(i+.92),c,FLAG), t = k.vertex(x+.053*Math.cos(i*19),y-.42+.045*Math.cos(i*4),z-.056*Math.sin(i*9),c,FLAG,1,1);
      const m = k.vertex(x-.045,y-.075,z+.045,c,FLAG,.92,.22); k.face(l,m,t); k.face(l,r,m); k.face(m,r,t);
    }
  }
}

function bench(k: Kit, low: boolean) {
  const z = 6.52;
  for (const x of [.03,3.44]) for (const dz of [-.39,.39]) k.box(x,0,z+dz,.14,1,.14,oak,0,1,PLANK);
  k.box(1.72,.17,z,3.64,.09,.84,oak,0,1,BEAM); k.box(1.72,.77,z,3.64,.22,.92,0x3d5550);
  k.box(1.72,.98,z,3.91,.12,1.06,deal,0,1,BEAM);
  for (let i=0; i<5; i++) {
    const x = .33+.685*i; k.box(x,.783,z-.461,.677,.18,.04,0x567571); k.box(x,.87,z-.52,.19,.03,.08,steel,0,1,IRON);
    const h = .28+.045*(i*3%5); k.lathe(x,.26,z-.1,.20,h,.20,i%2 ? 0xad3d20 : 0x4e706e,0,16);
    k.lathe(x,.26+h,z-.1,.21,.035,.21,steel,IRON,16);
    k.box(x,.36,z-.3,.19,.122,.007,0xe6cfa0);
  }
  k.box(1.72,1.45,6.88,3.39,1.55,.08,0x355655,0,1,BOARD);
  for (const y of [1.41,2.98]) k.box(1.72,y,6.84,3.53,.07,.13,deal,0,1,BEAM);
  for (const x of [0,3.45]) k.box(x,1.45,6.84,.07,1.55,.12,deal,0,1,PLANK);
  // A vice, with the sliding handle all the way down.
  k.box(.1,1.1,6.14,.45,.23,.29,0x435e77); k.box(.1,1.26,6.1,.22,.15,.49,0x456c94);
  for (const f of [5.85,6.08]) k.box(.1,1.37,f,.34,.09,.07,steel,0,1,IRON);
  k.rod([.1,1.28,5.82],[.1,1.28,5.63],.054,steel,IRON); k.rod([.06,.95,5.65],[.112,1.38,5.65],.016,0xccc3a8,IRON);
  // Glass jars. The screw heads catch the window.
  for (let i=0; i<7; i++) {
    const x = 1.44+.26*i, h = .21+.038*(i*7%4), f = 6.22+.15*Math.cos(i*4);
    k.lathe(x,1.1,f,.091,h,.09,0x72988a,JAR,14);
    k.lathe(x,1.1+h,f,.086,.027,.086,i%2 ? 0xd09945 : 0x9e352c,IRON,14);
    if (!low) for (let j=0; j<8; j++) {
      const u = x+.066*Math.sin(j*7), y = 1.112+.017*j, v = f-.092*Math.cos(Math.sin(j*7));
      k.rod([u-.03,y,v],[u+.03,y+.015,v],.005,0xa0aaab,IRON,4); k.puff(u+.03,y+.015,v,.012,.013,0xb5b9b6,IRON);
    }
  }
  // The ladder and old apple boxes along the other wall.
  for (const x of [-4.72,-4.06]) k.rod([x,0,5.94],[x,3.96,7.04],.06,deal,PLANK,4);
  for (let i=1; i<=12; i++) k.rod([-4.72,i*.306,5.94+i*.085],[-4.06,i*.306,5.94+i*.085],.034,deal,BEAM);
  for (let i=0; i<11; i++) {
    const x = i<5 ? -5.73 : i<8 ? -5.91 : -5.84, y = .46*(i<5 ? i : i<8 ? i-5 : i-8), z = i<5 ? 4.52 : i<8 ? 3.47 : -2.76;
    for (const s of [-1,1]) {
      for (const j of [-1,1]) k.box(x+s*.31,y,z+j*.413,.052,.46,.051,oak,0,1,PLANK);
      for (let row=0; row<3; row++) {
        k.box(x+s*.353,y+.145*row+.02,z,.029,.126,.92,deal,0,1,BEAM);
        k.box(x,y+.145*row+.02,z+s*.45,.69,.126,.029,oak,0,1,BEAM);
      }
    }
  }
  for (const x of [-.98,4.18,4.73]) {
    const count = x<0 ? 6 : x<4.5 ? 4 : 2;
    for (let i=0; i<count; i++) {
      const y = .105*i, f = x<0 ? 6.5 : 6.02;
      k.lathe(x,y,f,.149,.32,.237,0xc96238,POT,18); k.lathe(x,y+.265,f,.245,.076,.248,0xd17d54,POT,18); k.lathe(x,y+.341,f,.22,.002,.22,0x44251d,0,18);
    }
  }
}

/** Garden tools on the pegs by the doors. There is still a little water in the hose. */
function garden(k: Kit, low: boolean) {
  const f = -6.78;
  k.box(4.33,1.92,-6.91,3.34,.15,.22,deal,0,1,BEAM);
  for (let i=0; i<4; i++) {
    const x = 2.97+.51*i, y = .39-.067*(i%3);
    for (const d of [-1,1]) k.rod([x+d*.054,1.997,f-.11],[x+d*.054,1.997,f+.028],.022,steel,IRON);
    k.lathe(x,y+.18,f-.05,.023,1.84-y,.024,deal,PLANK);
    if (i<2) {
      for (const d of [-1,1]) k.rod([x,1.96,f-.05],[x+d*.117,2.20,f-.05],.024,steel,IRON);
      k.rod([x-.137,2.20,f-.05],[x+.137,2.20,f-.05],.037,0xc0552b);
      if (!i) {
        k.box(x,y-.1,f-.05,.247,.341,.051,0x858687,0,1,IRON);
        k.box(x,y+.16,f-.05,.079,.17,.083,steel,0,1,IRON);
      } else {
        k.box(x,y+.16,f-.05,.292,.061,.043,steel,0,1,IRON);
        for (let j=0; j<4; j++) k.lathe(x+.084*(j-1.5),y-.131,f-.05,.003,.306,.018,steel,IRON);
      }
    } else if (i===2) {
      k.box(x,2.00,f-.05,.548,.06,.057,0x7e9694);
      for (let j=0; j<11; j++) k.rod([x+.052*(j-5),2.024,f-.05],[x+.052*(j-5),2.06,f+.063],.011,steel,IRON);
      k.lathe(x,y-.14,f-.05,.033,.35,.033,0x386870);
    } else {
      k.box(x,2.0,f-.05,.18,.047,.05,deal);
      k.lathe(x,.065,f-.05,.193,y+.194,.043,0xad8045);
      for (let j=0; j<3; j++) k.lathe(x,y+.121+.03*j,f-.05,.098-j*.012,.022,.089-j*.012,0xad4126);
    }
  }
  k.rod([5.43,1.996,-6.93],[5.43,1.996,-6.54],.065,steel,IRON);
  const n = low ? 14 : 26, hose = 0x42906d, coil = (i: number): Vec3 => {
    const a = tau*i/n, r = .41+.026*Math.sin(2.3*a);
    return [5.43+r*Math.sin(a),1.54+1.32*r*Math.cos(a),-6.77+.046*i/n];
  };
  for (let i=0; i<4*n; i++) k.rod(coil(i),coil(i+1),.026,hose,0,5);
  k.rod(coil(0),[5.11,.23,-6.64],.026,hose);
  k.lathe(5.11,.12,-6.64,.044,.13,.029,0xb99452,IRON);
  k.lathe(5.43,0,-6.35,.217,.31,.274,0x828d90,IRON,16);
  k.lathe(5.43,.31,-6.35,.282,.028,.28,0xaeb8b3,IRON,16);
  k.lathe(5.43,.34,-6.35,.263,.001,.263,0x343e40,IRON,16);
}

/** The tyre swing, the pendant and a fisherman without his pond. */
function hanging(k: Kit, festive: boolean) {
  line(k,[6.26,4.23,-2.22],[-.82,4.12,6.85],21);
  line(k,[-.82,4.12,6.85],[-6.28,4.23,-2.22],20);
  line(k,[-6.28,4.23,-2.22],[2.08,4.18,-6.97],19);
  if (festive) line(k,[-5.95,3.48,6.8],[6.14,3.91,6.8],43,true);
  k.box(5.9,4.18,3.33,.17,.18,2.22,deal,0,1,BEAM);
  const wheel = (i: number,j: number): Vec3 => {
    const a = i*tau/40, b = j*tau/12, r = .365+.103*Math.cos(b);
    return [5.9+r*Math.cos(a)-.044*Math.sin(b),1.26+r*Math.sin(a),3.22+.142*Math.sin(b)-.28*r*Math.cos(a)];
  };
  for (let i=0; i<=40; i++) for (let j=0; j<=12; j++) {
    const v = k.vertex(...wheel(i,j),0x302e2b);
    if (i && j) k.face(v-14,v-13,v,v-1);
  }
  for (const side of [-1,1]) k.rod([5.9+side*.05,1.56,3.22],[5.9,4.27,3.22],.02,rope);
  k.rod([2.8,4.33,2.22],[2.8,3.175,2.22],.013,0x262320,WIRE);
  k.lathe(2.8,3.04,2.22,.069,.155,.044,0x4e3924,WIRE,16);
  k.lathe(2.8,3,2.22,.051,.048,.051,0xb58d54,WIRE,16);
  k.lathe(2.8,2.91,2.22,.084,.094,.043,0xffebbb,LIGHT,16);
  k.puff(2.8,2.887,2.22,.095,.098,0xffefc1,LIGHT);
  k.lathe(0,.04,0,.19,.32,.118,0x336a70,GNOME,16);
  for (const d of [-1,1]) {
    k.puff(d*.092,.064,-.048,.106,.067,0x482c24,GNOME);
    k.puff(d*.166,.264,-.05,.059,.136,0x376989,GNOME);
    k.puff(d*.17,.196,-.12,.045,.052,0xf5bf8a,GNOME);
  }
  k.puff(0,.444,0,.152,.155,0xe8b089,GNOME);
  k.lathe(0,.175,-.096,.02,.244,.147,0xf8f3db,GNOME,16);
  k.puff(0,.426,-.157,.058,.046,0xf68e63,GNOME);
  for (const d of [-1,1]) k.puff(d*.054,.478,-.14,.018,.021,dark,GNOME);
  k.lathe(0,.51,0,.181,.364,.012,0xd82921,GNOME,16);
  k.rod([-.18,.18,-.12],[-.397,.87,-.145],.011,deal,GNOME);
  k.rod([-.397,.87,-.145],[-.419,.095,-.145],.004,rope,GNOME);
}

// Past two hedges to the high ground. The paint sees these hills through the same panes.
const FIELD = `
vec3 garden(vec2 p, float west) {
  float hill = .26*sin(p.x*.83)+.34*sin(p.x*1.32+1.0)+1.95;
  float leaves = fbm2(p*vec2(1.4,2.4)), twigs = vnoise(p*17.0), height = p.y - hill + .49*leaves;
  float glow = exp(-.24*sq(p.x-2.3) - .5*sq(p.y-3.14));
  vec3 c = mix(vec3(3.2,2.35,1.56), vec3(1.03,1.66,2.0), smoothstep(2.1,4.8,p.y)) + vec3(5.,2.6,.93)*glow;
  c = mix(vec3(.48,.42,.23)+glow*.64, c, smoothstep(-.025,.055,height+twigs*.07));
  float tree = p.y - 1.4 + .77*cos(p.x*1.93+1.5) - leaves*1.13 - twigs*.32;
  c = mix(vec3(.047,.092,.053)+vec3(.35,.33,.086)*leaves*twigs+glow*vec3(.36,.21,.06), c, smoothstep(-.05,.09,tree));
  return c * mix(vec3(.36,.53,.66),vec3(1.0,.9,.88),west);
}
`;
const OUTSIDE = `
vec3 seen(vec3 d) {
  vec3 a = abs(d);
  vec3 t = vec3(6.48, d.y > 0.0 ? 3.78 : .9, 7.2)/max(a,.0001);
  vec3 p = vec3(0,.90,0) + d*min(t.x,min(t.y,t.z));
  if (t.y < min(t.x,t.z)) return d.y<0.0 ? vec3(.141,.114,.081) : vec3(.102,.078,.048)+vec3(1,.9,.74)*3.1*smoothstep(.86,.95,d.y);
  bool side = t.x < t.z; float u = side ? p.z : p.x, west = step(0.,p.x);
  vec2 a0 = mix(vec2(-3.12,1.92),vec2(1.68,3.12),west);
  vec3 c = vec3(.12,.086,.057);
  if (side && abs(u-a0.x)<a0.y && abs(p.y-2.645)<1.595) {
    float bar = min(abs(fract((u-a0.x+a0.y)/.78+.5)-.5),abs(fract((p.y-1.05)/1.065+.5)-.5));
    c = mix(c, garden(p.zy,west), smoothstep(.02,.053,bar));
  }
  if (!side && d.z<0.) c += vec3(.64,.8,1.)*smoothstep(1.,2.2,p.y);
  return c;
}
`;

const JOINERY = `
float oval(vec2 p, vec2 scale) { return (length(p/scale)-1.0)*min(scale.x,scale.y); }
float squareEnd(vec2 p, vec2 h) { vec2 a = abs(p)-h; return max(a.x,a.y); }
float tools(vec2 p) {
  float d = min(squareEnd(p-vec2(.32,2.13),vec2(.04,.47)),squareEnd(p-vec2(.32,2.59),vec2(.237,.085)));
  for (int i=0;i<3;i++) {
    float w = 1.-float(i)*.16; vec2 a = (p-vec2(.79+float(i)*.36,2.19))/w;
    vec2 b = vec2(a.x,abs(a.y)-.4);
    d = min(d,min(squareEnd(a,vec2(.037,.398)),max(length(b)-.143,-squareEnd(b-vec2(0,.085),vec2(.078,.119)))));
  }
  vec2 q = p-vec2(2.49,2.12);
  /* The space reserved for the fish. */
  d = min(d,min(oval(q,vec2(.49,.298)),max(abs(q.y)-.68*(q.x-.28),q.x-.72)));
  return min(abs(d)-.009,min(abs(length(q+vec2(.30,-.062))-.041)-.012,max(abs(length(q+vec2(.335,0))-.205)-.009,max(-.22-q.x,abs(q.y)-.14))));
}
`;

const JOIN = `
vec3 wood(vec2 q, float seed, float grain) {
  float id = hash21(vec2(floor(q.y/2.19),seed));
  vec2 knot = vec2(q.x-.16*(id-.5),mod(q.y,2.19)-.32-id*1.4);
  float ring = length(knot*vec2(1.,.57));
  float curl = exp(-ring*19.0)*sin(6.*q.y+id*9.);
  float a = q.x + .023*curl + .008*vnoise(q*vec2(4,1.8)+seed);
  float bands = vnoise(vec2(a*87.+seed,q.y*1.59));
  float fibre = vnoise(vec2(a*304.+seed,q.y*4.9));
  float saw = sin(520.*a+5.*bands+curl);
  float mark = (1.-smoothstep(.018,.058,ring))*(.49+.16*cos(342.*ring));
  return mix(vec3(.56,.48,.40),vec3(1.23,1.18,1.11),bands) * (.7+.5*fibre+.17*grain+.08*saw-mark);
}
`;

const SHED = {
  name: 'shed', varyings: ['vec3 vP','vec3 vTin','flat int vKind'],
  common: 'uniform vec4 uShed; uniform vec3 uGnome;',
  vertexHead: `layout(location=0) in vec3 aPosition; layout(location=1) in vec2 aLoose; layout(location=4) in vec4 aColor;
    vec3 at(vec3 p, int k, float sway, float t) {
      if (k == ${WIRE} || k == ${LIGHT}) {
        float d = 4.33-p.y; p.x += d*sin(sway); p.y += d*(1.-cos(sway)); p.z -= .4*d*sin(sway);
      } else if (k == ${GNOME}) {
        vec2 f = normalize(uGnome.xz); p.xz = mat2(f.y,-f.x,f.x,f.y)*p.xz + uGnome.xz; p.y += uGnome.y;
      } else if (k == ${FLAG}) {
        float wind = aLoose.x*(.033*sin(t*1.73+p.z*2.+p.x)+.18*sway);
        p.xz += wind*vec2(1.,.53); p.y += wind*wind;
      }
      return p;
    }`,
  vertex: `
    vKind = int(aColor.a+.5); vTin = aColor.rgb*aColor.rgb;
    vP = at(aPosition,vKind,uShed.x,uTime.x); rel = vP*(1.+uShed.w)-uCam.xyz; /* a truck needs a larger shed: everything in it is worked out at its old size and drawn larger */
    prevRel = at(aPosition,vKind,uShed.y,uTime.w)*(1.+uShed.w)-uCam.xyz+uCamDelta.xyz;
    normal = vec3(0,1,0);
  `,
  shadow: `if (vKind == ${DAY}) discard;`,
  surfaceHead: FIELD+JOINERY+JOIN,
  surface: `
    vec3 p = vP, n = normalize(cross(dFdx(vRel),dFdy(vRel)));
    s.normal = n;
    bool low = uShed.z>.5;
    float grain = hash31(floor(p*141.)), edge = max(abs(p.x)/6.48,abs(p.z)/7.2);
    vec3 light = vec3(2.8+1.43*sin(uShed.x),2.89,2.22-.57*sin(uShed.x))-p;
    float pool = 4.2*max(0.,dot(n,normalize(light)))/(1.+dot(light,light));
    vec3 c = vTin;
    if (vKind == ${DAY}) {
      bool side = abs(p.x)>6.49; float west = step(0.,p.x);
      vec2 uv = vec2(side ? p.z : p.x,p.y);
      vec2 view = (side ? vRel.zy : vRel.xy)/max(.1,length(vRel));
      vec2 limits = mix(vec2(-3.12,1.92),vec2(1.68,3.12),west);
      bool pane = side && abs(uv.x-limits.x)<limits.y+.06 && abs(p.y-2.65)<1.66;
      c = garden(uv+view*1.8,west);
      if (pane) {
        float dirt = .23*fbm2(uv*vec2(5.,1.8))+.092*grain;
        c = c*(1.0-dirt) + vec3(1.,.71,.36)*dirt;
      } else c = (c+.18)*(side && west>.5 ? 1.25 : .46);
      s.model = MODEL_GLOW; s.param = .25; s.albedo = c/16.; return;
    }
    if (vKind == ${LIGHT} || vKind == ${BULB}) {
      s.model = MODEL_GLOW; s.albedo = c; s.param = vKind == ${LIGHT} ? .89 : .11+.025*sin(uTime.x*2.3+p.x*5.); return;
    }
    if (vKind == ${FLOOR} || vKind == ${PLANK} || vKind == ${BEAM}) {
      bool floorboard = vKind == ${FLOOR}, upright = vKind == ${PLANK};
      vec2 q = floorboard ? p.xz : upright ? vec2(abs(p.x)>6.39 ? p.z : p.x,p.y) : abs(n.z)>.55 ? p.yx : (abs(n.y)>.55 ? p.zx : p.yz);
      float stepSize = floorboard ? .325 : .24, seed = floor(q.x/stepSize) + (upright ? 123. : 71.);
      q.x = (fract(q.x/stepSize)-.5)*stepSize;
      float crack = stepSize*.5-abs(q.x);
      if (!low) c *= wood(q,seed,grain);
      if (upright) {
        c *= (.54+.46*smoothstep(.0,.016,crack))*(.59+.41*smoothstep(.1,1.2,p.y));
        c *= 1.-.39*exp(-abs(p.y-.92)*6.)-.48*exp(-abs(p.y-3.49)*8.);
      }
      if (floorboard) {
        float stain = fbm2(p.xz*1.3), oil = smoothstep(.58,.95,stain+.1*grain), wear = vnoise(p.xz*vec2(27,1.5));
        float seam = abs(fract(p.z/3.51+hash21(vec2(seed,3.))+.5)-.5)*3.51;
        float cut = min(seam,crack);
        float nail = length(vec2(abs(q.x)-.095,seam-.047));
        float tracks = exp(-sq((abs(p.x)-.75)/.101))*smoothstep(.7,2.6,-p.z)*wear;
        c = mix(c,vec3(.22,.20,.17),.5+stain*.2)*(.69+.39*hash21(vec2(seed,2.))+.31*grain);
        c *= (.18+.82*smoothstep(.001,.006,cut))*(.27+.73*smoothstep(.006,.011,nail))*((1.-.53*oil)*(1.-.58*tracks));
        s.rough = .32+.31*stain-.17*oil+.25*tracks;
        s.normal = normalize(n+vec3((wear-.5)*.06+.26*sign(q.x)*exp(-189.*crack),0.,(grain-.5)*.024));
      }
    } else if (vKind == ${BOARD}) {
      vec2 p0 = p.xy;
      float hole = length(fract(p0*16.)-.5), tool = tools(p0);
      c = mix(c*(.28+.72*smoothstep(.087,.145,hole)),vec3(.93,.81,.61),1.-smoothstep(-.005,.006,tool));
    } else if (vKind == ${IRON} || vKind == ${JAR}) {
      s.rough = vKind == ${IRON} ? .31 : .095; s.param = .58;
    } else if (vKind == ${POT}) {
      c *= .7+.3*grain+.31*fbm2(p.xy*18.);
    } else if (vKind == ${FLAG}) {
      s.model = MODEL_LEAF; s.param = .84; c *= 1.18;
    }
    c *= mix(1.,.49,smoothstep(.5,1.,edge)) * (1.-.49*smoothstep(3.62,4.68,p.y));
    s.albedo = min(c*(vec3(1.) + vec3(1.24,.83,.41)*pool),1.);
  `,
};

// A thin scatter in the sun, and a second lot which the sheet shakes off. One shadow tap per speck.
const MOTES = `${HEAD}${COMMON}${FROM_VERTEX}
uniform sampler2DShadow uShadow; uniform float uTug;
out vec2 vCorner; out float vLight;
void main() {
  uint i = uint(gl_InstanceID); vec4 seed = rnd4(i+37u);
  bool stirred = i>=1152u;
  vec3 p = vec3(10.,4.,10.)*(seed.xyz-.5)+vec3(0,2,0);
  float phase = seed.w*43.+uTime.x*.6, fade = 1.;
  if (stirred) {
    float t = max(0.,uTug-.42*(1.-seed.x));
    fade = smoothstep(0.,.11,t)*(1.-smoothstep(.58,1.64,t));
    p = (seed.xyz-.5)*vec3(2.2,1.1,3.5)+vec3(0,1.1,0);
    p += vec3(2.2+seed.w*1.7,1.4+seed.y,seed.x-.25)*(1.-exp(-2.1*t)); p.y -= t;
  }
  p += vec3(.14*sin(phase),.164*cos(.67*phase),.061*sin(.59*phase));
  vec3 rel = p-uCam.xyz; vec4 clip = uVP*vec4(rel,1);
  vec3 shade = (uShadowM[0]*vec4(rel,1.)).xyz;
  float sun = min(shade.x,shade.y)>.002 && max(shade.x,shade.y)<.498 ? SHADOW_AT(uShadow,shade) : .0;
  vLight = (.023+sun*.85)*fade*(.27+.73*seed.w)*smoothstep(.65,2.,clip.w);
  int j = gl_VertexID; vCorner = vec2(j==1 || j==4 || j==5 ? 1. : -1., j==2 || j==3 || j==5 ? 1. : -1.);
  clip.xy += vCorner * uRes.zw * max(.7*clip.w,uRes.y*(.004+.008*seed.w)); gl_Position = clip;
}`;
const SPECK = `${HEAD}${COMMON}
uniform sampler2D uDepth; in vec2 vCorner; in float vLight; layout(location=0) out vec4 o;
void main() {
  float here = 1./gl_FragCoord.w, behind = linearDepth(texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r);
  float a = vLight*sq(saturate(1.-dot(vCorner,vCorner)))*smoothstep(0.,.1,behind-here);
  o = vec4(vec3(1.,.77,.42)*a,.06*a);
}`;

const AIR: AirLook = {
  sky: '', sunSide: null, skyGain: 1, sunGain: 3.85, sun: [1.25,.87,.51], sunSize: 1.12,
  fog: { density: .0085, falloff: .12, haze: 0, tint: [.073,.064,.052], extinction: [1,1,1], g: .43, sun: .54, banks: 0 },
  wet: 0, rain: 0, snow: 0, wind: 0, exposure: 1.08, adapt: 0, grade: { contrast: 1.27, saturation: 1.04, lift: [0,0,0], gain: [1,1,1], warmth: .012 }, lamps: 0, local: [.88,.86],
};
const PLACES: Vec3[] = [[5.6,0,.56],[3.81,0,5.66],[-.74,0,5.75],[-4.3,0,-5.82],[.78,1.1,6.35],[5.78,0,4.24]];

export class Room implements Drawable {
  private first: number; private prog: SurfacePrograms; private sky: Sky; private painter: Program; private mesh!: Mesh;
  private k = new Float32Array(4); private where = -1; private since = 0; private tug = 0; private last?: SceneFrame['shed'];
  private dust: Veil; readonly sheets: Sheets;
  guest?: Partial<Guest>;
  /** when it cannot be lit: every road waits for all programs there are, and would trip over these again */ readonly drop: () => void;
  constructor(private r: Renderer) {
    this.first = r.g.asked; this.sheets = new Sheets(r.g); this.sky = new Sky(r.g); this.prog = compileSurface(r.g, SHED);
    this.painter = this.sky.painter('shed:garden', COMMON+FIELD+OUTSIDE);
    const drift = r.g.program('shed:dust',MOTES,SPECK);
    this.dust = { order: 60, draw: c => {
      if (this.k[2]) return;
      c.bind(drift.use().f('uTug',this.tug));
      c.g.drawEmpty(6, this.tug>0 && this.tug<2.1 ? 1920 : 1152);
    } };
    this.drop = r.g.ownPrograms(this.first);
  }
  /** Only the first visitor brings the shed into being. Its light and walls stay out of the ordinary garage. */
  async build(hall: Partial<Guest>, low: boolean, festive: boolean) {
    const { r, sky } = this, { g } = r, k = new Kit(), ready = g.finishPrograms(undefined,g.asked,this.first);
    walls(k); await new Promise(resolve => setTimeout(resolve,0));
    bench(k,low); garden(k,low); hanging(k,festive);
    await ready;
    this.mesh = k.mesh(g); sky.paint(this.painter,AIR,norm([1,.365,.26]));
    this.guest = { ...hall, air: AIR, sky, things: [this, this.sheets, ...hall.things!.slice(1)], veils: [...hall.veils!, this.dust], soil: { back: [.23,.19,.15], open: .74 } };
  }
  prepare(scene: SceneFrame, low: boolean) {
    const shed = scene.shed!, t = shed.pull ?? -1, { k, r } = this;
    if (shed !== this.last) { this.last = shed; this.where = (this.where+1)%PLACES.length; this.since = 0; }
    this.since += scene.dt;
    if (t>=.14 && this.tug<.14) this.since = 0;
    this.tug = t; k[1] = k[0]; k[0] = .014*Math.sin(r.time*2.17) + .23*Math.sin(this.since*2.84)*Math.exp(-.78*this.since); k[2] = +low; k[3] = (shed.big ?? 1)-1;
    this.guest!.motionBlur = r.motionBlur; this.guest!.rayTracing = r.rayTracing;
  }
  draw(pass: 'g' | 'shadow' | 'probe', index: number) {
    if (pass === 'shadow' && index>1) return;
    const g = this.r.g, p = this.prog[pass].use().v('uShed',this.k).f('uGnome',...PLACES[this.where]);
    if (pass === 'probe') bindShadow(g,p,this.r.shadows.target.depth);
    g.cull('none'); g.draw(this.mesh);
  }
}
