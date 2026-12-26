import { IDS_GLSL } from '../ids.ts';
import { STRAW_TONE } from '../place/plain.ts';
import { SPINIFEX } from '../place/red.ts';
import type { SurfaceDef } from '../surface.ts';
import { TERRAIN_GLSL } from '../terrain.ts';

const placement = `${IDS_GLSL}${TERRAIN_GLSL}
layout(location = 0) in vec4 aPosition;
uniform sampler2DArray uBlocked;
uniform vec4 uEye, uBatch; // main eye + inverse reach; metres, range, seed, view
uniform vec3 uGround[8];
uniform int uPlace; uniform float uFresh; /* how far spring has come */ uniform float uLane; // 1 = grass grows in the middle of the road too
uniform vec4 uVerge; // grass of a place's own (LaterLook.verge), x = 0: none
uniform float uClumps; // 1 = it grows in round cushions (LaterLook.clumps)
const int GLEN=0, JARVI=1, FJELL=2, COL=3, TERRA=4;
struct Site {
  vec2 xz; float y; vec4 mask; vec4 shape; float dist; vec4 r; vec4 q;
};
vec2 spin(float t) { return vec2(cos(t),sin(t)); }
vec2 across(vec2 v) { return vec2(-v.y,v.x); }
bool site(out Site s) {
  uint id = fetchId(gl_InstanceID);
  int layer = int(id >> 12u);
  vec3 tile = texelFetch(uTileInfo,ivec2(layer,0),0).xyz;
  vec2 corner = vec2(id & 63u,(id >> 6u) & 63u);
  uint seed = pcg(id * 0x829531b5u + uint(uBatch.z)*7193u);
  uint i = uint(aPosition.z);
  if(uBatch.z==7.0) i/=9u;
  s.r = rnd4(seed + i);
  s.q = rnd4(seed + i + 31793u);
  // Several blades emerge together, close around a common crown.
  vec2 jitter = rnd2(seed + (i >> 2u) + 8192u);
  vec2 off = uBatch.z < 4.0 ? fract(jitter + (s.q.zw - 0.5) * (0.115/uBatch.x)) : s.q.zw;
  vec2 local = corner + off * uBatch.x;
  s.xz = tile.xy + local;
  vec2 grid = local / tile.z;
  ivec2 cell = ivec2(grid);
  vec3 uv = tileUV(grid,layer);
  s.mask = textureLod(uTileM,uv,0.0);
  s.shape = textureLod(uTileS,uv,0.0);
  if (s.mask.r >= 0.748 || dot(s.shape.xy,s.shape.xy)>1.1 || s.mask.b>0.72 ||
      texelFetch(uBlocked,ivec3(cell.x+(layer&1)*64,cell.y+((layer>>1)&1)*64,layer>>2),0).r>0.0) return false;
  // Follow the two actual terrain triangles, including the blend to the parent.
  vec2 f = fract(grid);
  ivec3 a = tileCell(cell+1,layer);
  vec2 h = texelFetch(uTileH,a,0).rg * (1.0-max(f.x,f.y))
         + texelFetch(uTileH,a+ivec3(1,1,0),0).rg * min(f.x,f.y)
         + texelFetch(uTileH,a+(f.x>f.y ? ivec3(1,0,0) : ivec3(0,1,0)),0).rg * abs(f.x-f.y);
  float d = length(s.xz-uEye.xz);
  s.y = mix(h.x,h.y,tile.z<0.5 ? smoothstep(21.08,32.98,d) : smoothstep(99.0,145.5,d));
  s.dist = length(vec2(d,s.y-uEye.y))*uEye.w;
  return s.dist < uBatch.y;
}

float damp(Site s) { return saturate(uWeather.x*0.79 + s.mask.r*0.9); }
vec3 soil(Site s,float swath) {
  float wood=smoothstep(0.2,0.6,s.mask.g+(swath-0.5)*0.38);
  vec3 turf=mix(uGround[3],uGround[7],smoothstep(5.0,22.0,s.shape.w+swath*10.0));
  vec3 floorC=mix(uGround[4],uGround[5],smoothstep(0.4,0.7,swath));
  return mix(turf,floorC,wood)*(1.0-0.49*damp(s));
}
`;

const plant = placement + STRAW_TONE + SPINIFEX + `
struct Plant { float high; float dry; float swath; float rush; vec3 root; vec3 leaf; };
bool grow(Site s,out Plant p) {
  float edge=s.shape.w, canopy=s.mask.g, mass=s.mask.a;
  bool middle=uLane>0.5 && edge<-0.6; if (middle) edge=0.9;
  if (edge<0.0 || mass<0.055) return false;
  if (uClumps>0.5) {
    vec3 c=cushion(s.xz); if (c.x<0.03 || s.r.w>saturate(mass*3.0)*(0.7+0.3*c.x) || edge<0.4 || s.mask.b>0.5) return false;
    p.rush=0.0; p.swath=0.52; p.dry=saturate(0.42+0.5*c.z+0.2*s.q.y); p.high=(0.10+0.62*c.y)*sqrt(c.x)*(0.78+0.3*s.r.x);
    p.root=soil(s,0.5)*0.5; p.leaf=mix(vec3(0.200,0.190,0.070),vec3(0.680,0.520,0.210),p.dry)*(0.62+0.55*s.q.x); return true;
  }
  float swath=vnoise(s.xz*0.51), tuft=vnoise(s.xz*3.15 + 5.0);
  float cluster=smoothstep(0.31,0.75,tuft*0.59+swath*0.41);
  float verge=smoothstep(0.03,0.9,edge + (tuft-0.5)*0.64);
  float density=saturate(mass*1.7)*(0.72+0.44*cluster)*verge*(1.0-s.mask.b);
  if (uVerge.x>0.0) density*=uVerge.z*(0.62+0.38*cluster); else if (uPlace==TERRA) density*=0.087+0.49*cluster;
  if (uPlace==FJELL) density*=0.006+0.085*cluster*cluster;
  density*=1.0+0.7*uFresh;
  if (s.r.w>density) return false;
  p.rush=uPlace==GLEN ? smoothstep(0.43,0.69,s.mask.r+0.14*(swath-0.5)) : uPlace==JARVI ? smoothstep(0.42,0.60,s.mask.r+0.16*(swath-0.5)) : 0.0;
  float tall=smoothstep(0.33,0.8,swath*0.52+0.48*tuft)*(1.0-canopy*0.64);
  float straw=smoothstep(0.35,0.78,swath*0.32+tuft*0.21+s.q.y*0.47);
  float height=0.095+0.32*tall+0.18*p.rush;
  vec3 live=mix(vec3(0.029,0.053,0.008),vec3(0.116,0.133,0.034),s.r.z);
  vec3 dry=vec3(0.266,0.173,0.061);
  if (uPlace==JARVI) { height=0.193+0.366*tall+0.85*p.rush; live*=vec3(1.5,1.3,1.1); dry=vec3(0.56,0.41,0.15); straw=max(straw,p.rush); }
  if (uPlace==COL) { height=0.105+0.26*tall; live*=vec3(0.98,1.20,0.96); straw*=0.62; }
  if (uPlace==TERRA) { height=0.11+0.29*tall; dry=vec3(0.5,0.358,0.159); straw=0.64+0.36*straw; }
  if (uPlace==FJELL) { height=0.13+0.21*tall; dry=vec3(0.34,0.27,0.16); straw=1.0; }
  straw*=1.0-0.80*uFresh; live*=mix(vec3(1.0),vec3(1.05,1.34,1.05),uFresh); height*=1.0+0.25*uFresh;
  if (uVerge.x>0.0) { height=uVerge.x+uVerge.y*tall; dry=vec3(0.62,0.445,0.160)*strawTone(s.xz,0.5); straw=0.90+0.10*straw; }
  p.high=height*(0.39+0.96*s.r.x)*(0.35+0.65*verge)*(0.68+0.32*mass);
  p.dry=straw*(1.0-0.72*p.rush);
  // Low foliage beneath the taller clumps stays green.
  if (uPlace==GLEN || uPlace==COL) {
    float stubble=smoothstep(0.24,0.65,s.r.x);
    p.high*=mix(0.57,1.0,stubble);
    p.dry*=mix(0.32,1.0,stubble);
  }
  if (middle) p.high*=0.42;
  p.swath=swath;
  p.root=soil(s,swath);
  p.leaf=mix(live,dry,p.dry)*(0.55+0.65*s.q.x)*(1.0-0.21*damp(s));
  return true;
}
// The same gust passes through both the near blades and the distant seed heads.
vec2 gust(vec2 xz,float time) {
  float ph=dot(xz,uWind.xy);
  return uWind.xy*uWind.z*(0.22+0.19*sin(ph*1.7-time*3.1)+0.09*sin(ph*4.0+xz.y*1.2-time*6.7));
}
vec2 press(vec3 root) {
  vec3 local=qinv(uCarQuat,root-uCarPos.xyz);
  float shove=(1.0-smoothstep(0.8,1.58,abs(local.x)))*(1.0-smoothstep(1.6,2.85,abs(local.z)))
      *(1.0-smoothstep(0.5,1.3,abs(local.y)))*step(0.0001,dot(uCarQuat,uCarQuat)+dot(uCarPos.xyz,uCarPos.xyz));
  return qrot(uCarQuat,vec3(sign(local.x),0.0,0.34)).xz*shove;
}
`;

export const grass: SurfaceDef = {
  name: 'cover blades', passes: ['g','shadow'], vertexHead: plant,
  varyings: ['vec4 vPigment','vec4 vFold'],
  vertex: `
    Site s; Plant p;
    if (!site(s) || !grow(s,p)) { rel=vec3(0.0); return; }
    float exitAt=uBatch.y*(0.52+0.48*fract(s.r.y*7.12));
    float fade=1.0-smoothstep(exitAt*0.73,exitAt,s.dist);
    if (fade<=0.0) { rel=vec3(0.0); return; }
    float t=aPosition.y, side=aPosition.x;
    vec2 axis=spin(6.283*s.r.y), along=across(axis);
    vec3 root=vec3(s.xz.x,s.y,s.xz.y);
    float arch=mix(0.16,1.24,s.q.x*s.q.x)*(1.0-p.rush*0.85);
    if (uPlace==FJELL) arch+=0.33;
    // The long-lived two-joint blades are the stiff culms among the finer leaves.
    arch*=uBatch.z==3.0 ? 0.36 : (uBatch.z==2.0 ? 0.74 : 1.0);
    vec2 shove=press(root);
    vec2 bend=axis*arch+vec2(p.swath-0.52,0.33-p.swath)*0.98+shove+gust(s.xz,uTime.x);
    float droop=min(0.86,0.46*arch*arch+0.85*length(shove));
    float high=p.high*(0.62+0.38*fade);
    float width=(0.0012+0.0021*s.r.z)*(1.0+smoothstep(2.0,10.0,s.dist)*2.15)*(1.0+uVerge.x*1.3); // tall grass is coarser
    #ifdef PASS_SHADOW
      width*=1.9;
    #endif
    float span=width*side*(0.70+0.30*smoothstep(0.0,0.26,t)-0.48*t*t)*fade;
    vec2 offset=axis*0.085*t+bend*t*t;
    vec2 delta=high*offset+along*span;
    float y=high*t*(1.0-droop*t*t)-0.004;
    y+=smoothstep(0.3,0.82,droop)*max(0.0,-dot(s.shape.xy,delta));
    rel=(root-uCam.xyz)+vec3(delta.x,y,delta.y);
    prevRel=rel+uCamDelta.xyz;
    prevRel.xz+=(gust(s.xz,uTime.w)-gust(s.xz,uTime.x))*high*t*t;
    vec2 face=axis*(1.0-2.7*droop*t*t);
    normal=normalize(vec3(-face.x,0.34+1.55*t*arch,-face.y));
    float tip=smoothstep(0.61,1.0,t);
    vec3 pigment=mix(p.leaf,vec3(0.29,0.205,0.082),tip*(0.12+0.56*p.dry)*(1.0-0.75*uFresh));
    if (uPlace==FJELL) pigment=mix(pigment,uGround[3],smoothstep(0.50,0.9,s.q.x)*smoothstep(0.1,0.65,t));
    vPigment=vec4(mix(p.root,pigment,smoothstep(0.0,0.54,t)),s.q.x);
    vFold=vec4(side,t,along);
  `,
  surface: `
    float u=vFold.x, t=vFold.y;
    vec3 side=vec3(vFold.z,0.0,vFold.w);
    vec3 n=s.normal;
    if (dot(n,s.rel)>0.0) n.xz=-n.xz;
    float fold=0.32*smoothstep(-0.12,0.12,u)-0.16+0.14*u;
    vec2 bead=vec2(u*1.8,fract(t*7.0+vPigment.a*5.0)*6.0-3.0);
    float drop=uWeather.x*step(0.76,vPigment.a)*(1.0-smoothstep(0.08,0.28,dot(bead,bead)));
    s.normal=normalize(n+side*(fold+bead.x*drop)+vec3(0.0,0.17+drop*bead.y,0.0));
    s.albedo=vPigment.rgb*(0.88+0.10*u+0.14*smoothstep(0.75,1.0,abs(u))+0.16*(1.0-smoothstep(0.0,0.13,abs(u))));
    s.rough=mix(0.67,0.37,uWeather.x)-0.25*drop;
    s.ao=0.47+0.53*smoothstep(0.0,0.91,t);
    s.model=MODEL_LEAF; s.param=0.48+0.22*t;
  `,
};

export const tufts: SurfaceDef = {
  name: 'cover tufts', passes: ['g','shadow'], vertexHead: plant,
  varyings: ['vec3 vUV','vec4 vColor'],
  vertex: `
    Site s; Plant p;
    if (!site(s) || !grow(s,p)) { rel=vec3(0.0); return; }
    float t=aPosition.y, side=aPosition.x;
    float fade=1.0-smoothstep(31.0+24.0*s.r.z,50.0+24.0*s.r.z,s.dist);
    float kind=floor(s.q.x*4.0);
    float high=p.high*1.11;
    if (s.q.y<(uVerge.x>0.0 ? uVerge.w : uPlace==JARVI ? 0.21 : 0.065) && uPlace!=FJELL) {
      kind=(uPlace==COL || (uPlace==JARVI && s.r.z<0.15)) ? 5.0 : 4.0;
      high*=1.55;
    } else if (s.q.y>0.75 && s.mask.g>0.24 && uPlace!=FJELL) {
      kind=uPlace==TERRA ? 8.0 : (s.r.z<0.5 ? 6.0 : 7.0);
      high=0.14+0.22*s.r.x;
    } else {
      fade*=smoothstep(1.5+s.q.x*3.0,7.5+s.q.x*3.0,s.dist);
    }
    if (fade<0.01) { rel=vec3(0.0); return; }
    vec2 tangent=spin(s.r.y*6.283);
    vec3 root=vec3(s.xz.x,s.y,s.xz.y);
    float width=(0.115+high*0.50)*(1.0+smoothstep(12.0,50.0,s.dist)*0.46);
    high*=fade;
    float span=width*side*(0.52+0.48*fade);
    if (kind==4.0 || kind==5.0) span*=0.54;
    vec2 move=press(root);
    vec2 delta=tangent*span+(gust(s.xz,uTime.x)+move+across(tangent)*(s.q.x-0.5)*0.75)*high*t;
    float y=high*t*(1.0-0.74*length(move))-0.019-dot(s.shape.xy,tangent)*span*(1.0-0.55*t);
    rel=(root-uCam.xyz)+vec3(delta.x,y,delta.y);
    prevRel=rel+uCamDelta.xyz;
    prevRel.xz+=(gust(s.xz,uTime.w)-gust(s.xz,uTime.x))*high*t;
    normal=normalize(vec3(s.shape.x+side*tangent.x,1.35,s.shape.y+side*tangent.y));
    vUV=vec3(side*0.5+0.5,1.0-t,kind);
    vec3 leaf=kind==6.0 || kind==7.0 ? vec3(0.063,0.10,0.019) : p.leaf;
    // Blend the far stand into the diffuse ground lobe, retaining dark foot contact.
    float painted=smoothstep(8.0,38.0,s.dist);
    vColor=vec4(mix(p.root*mix(0.75,1.0,painted),mix(leaf*0.89,p.root,painted),t),s.dist);
  `,
  surfaceHead: 'uniform sampler2DArray uTufts;',
  surface: `
    vec4 c=texture(uTufts,vUV);
    float lod=smoothstep(5.0,26.0,vColor.w);
    // Thin and break up the bottom of the clump where coverage builds in the mips.
    float alpha=c.a*(1.0-0.58*lod*smoothstep(0.62,1.0,vUV.y));
    if(alpha < mix(0.50,0.37,lod) + (ign(gl_FragCoord.xy)-0.5)*mix(0.35,0.71,lod)) discard;
    vec3 ink=c.rgb/max(c.a,0.01);
    s.albedo=mix(vColor.rgb*ink.r*1.43,vec3(0.26,0.173,0.071),ink.g*(1.0-smoothstep(5.0,30.0,vColor.w)));
    s.albedo=mix(s.albedo,vec3(0.78,0.69,0.46),ink.b);
    s.ao=0.96-mix(0.41,0.18,lod)*vUV.y;
    s.rough=0.76-uWeather.x*0.15; s.model=MODEL_LEAF; s.param=0.53;
  `,
  shadow: `
    float coverage = texture(uTufts,vUV).a * (1.0-0.58*smoothstep(0.56,1.0,vUV.y));
    if(coverage < 0.31 + ignStill(gl_FragCoord.xy)*0.36) discard;
  `,
};

export const fronds: SurfaceDef = {
  name: 'cover fern', passes: ['g'], vertexHead: plant,
  varyings: ['vec2 vUV', 'vec3 vTint'],
  vertex: `
    Site s;
    // Groups of nine curved fronds from one crown, with different lengths
    // and a golden angle between successive leaves.
    if (!site(s) || s.shape.w<0.62 || s.mask.a<0.14 || s.mask.b>0.35) { rel=vec3(0.0); return; }
    float fertile=smoothstep(0.11,0.44,s.mask.g+0.31*s.mask.r);
    float patchiness=smoothstep(0.30,0.64,vnoise(1.03*s.xz));
    if (s.r.w>fertile*patchiness*(uPlace==JARVI ? 0.28 : 0.61)) { rel=vec3(0.0); return; }
    float extent=1.0-smoothstep(8.0,15.0,s.dist);
    float t=aPosition.y, side=aPosition.x;
    float k=mod(aPosition.z,9.0), f=k/8.0;
    vec2 axis=spin(s.q.y*6.283+k*2.39996), lateral=across(axis);
    float size=(0.14+0.23*s.r.x)*extent*(0.81+0.32*fract(5.1*k+s.q.x));
    vec3 root=vec3(s.xz.x,s.y,s.xz.y);
    vec2 deflect=press(root);
    float along=t*(0.20+f*0.5)+t*t*0.32;
    float rise=t*(1.23-0.29*f)-t*t*(0.37+0.5*f);
    vec2 offset=axis*along+lateral*(side*0.176+0.043*t*t);
    float hill=max(0.0,-dot(offset,s.shape.xy));
    vec2 delta=size*(offset+t*t*(gust(s.xz,uTime.x)*0.56+deflect));
    float y=size*(rise*(1.0-length(deflect)*0.64)+hill)-0.012;
    rel=root-uCam.xyz+vec3(delta.x,y,delta.y);
    prevRel=rel+uCamDelta.xyz;
    prevRel.xz+=(gust(s.xz,uTime.w)-gust(s.xz,uTime.x))*size*t*t*0.56;
    vec2 slope=axis*(t*(0.74+f)-1.23+0.29*f)+lateral*side*0.48;
    normal=normalize(vec3(slope.x,0.56+0.31*f,slope.y));
    vUV=vec2(side*0.5+0.5,1.0-t);
    vTint=mix(vec3(0.044,0.061,0.012),vec3(0.15,0.054,0.012),smoothstep(0.34,0.72,s.r.z+f*0.13)*float(uPlace==GLEN));
    vTint*=0.79+0.52*fract(k*0.71+s.q.x);
  `,
  surfaceHead: 'uniform sampler2DArray uTufts;',
  surface: `
    vec4 ink=texture(uTufts,vec3(vUV,9.0));
    if (ink.a<0.32+0.20*ign(gl_FragCoord.xy)) discard;
    s.albedo=vTint*(ink.r/ink.a)*1.6;
    s.ao=0.94-0.66*vUV.y;
    s.rough=0.61-0.19*uWeather.x; s.model=MODEL_LEAF; s.param=0.56;
  `,
};

export const debris: SurfaceDef = {
  name: 'cover litter', passes: ['g'], vertexHead: placement,
  varyings: ['vec4 vTint','vec3 vLocal'],
  vertex: `
    Site s;
    if (!site(s)) { rel=vec3(0.0); return; }
    float d=abs(s.shape.z), edge=s.shape.w, wood=s.mask.g;
    bool litter=uBatch.z==5.0;
    float shoulder=1.0-smoothstep(0.1,1.66,abs(edge));
    float chance=0.042+0.86*shoulder+0.77*(1.0-smoothstep(0.04,0.42,d))+0.34*s.mask.b;
    if (uPlace==COL && edge<0.0) chance*=smoothstep(-0.59,0.0,edge);
    if (litter) chance=(0.062+0.93*wood+0.088*shoulder)*smoothstep(-0.42,0.33,edge);
    if (uPlace==FJELL) chance*=(litter ? 0.018 : 0.040)*smoothstep(0.3,3.0,edge); // most of it lies under the snow: more than a few dark twigs look as if somebody had tried out a pen
    if (abs(d-0.82)<0.38 || s.r.w>chance) { rel=vec3(0.0); return; }
    float fade=1.0-smoothstep(1.8+5.0*s.r.x,4.0+(uBatch.y-4.0)*s.r.x,s.dist);
    if (fade<=0.0) { rel=vec3(0.0); return; }
    vec2 axis=spin(6.283*s.r.z);
    vec2 loc=aPosition.xw;
    float h=aPosition.y, kind=0.0, width, rise;
    vec3 tint=mix(uGround[1],uGround[0],s.q.x*0.81)*(1.0-0.51*damp(s));
    if (litter) {
      float t=h*2.0-1.0;
      kind=s.q.y<0.32 ? 1.0 : (s.q.y<0.58 ? 2.0 : 3.0);
      width=(0.019+0.035*s.r.x)*fade;
      float broad=kind==1.0 ? sqrt(max(0.0,1.0-t*t))*(0.61-0.23*t) : (kind==2.0 ? 0.081-0.041*t : 0.019-0.009*t);
      loc=vec2(t*(kind==2.0 ? 2.7 : 1.0),aPosition.x*broad+0.21*(s.q.x-0.5)*abs(t));
      rise=fade*(0.0012+(0.002+s.r.y*0.006)*sq(t)+aPosition.x*0.002*sin(t*2.7+s.r.y*3.0));
      tint=kind==1.0 ? mix(vec3(0.053,0.012,0.001),vec3(0.38,0.178,0.022),sq(s.r.y)) : vec3(0.116,0.053,0.018);
      vLocal=vec3(aPosition.x,t,s.q.x);
    } else {
      bool forest=edge>0.48 && wood>0.27;
      if (forest && s.q.y<0.50 && uPlace==GLEN) kind=4.0;
      else if (forest && s.q.y<0.8 && uPlace!=TERRA) kind=5.0;
      else if (edge>0.0 && s.q.x<0.23) tint=uGround[2]*0.65;
      width=(0.006+(0.028+0.026*smoothstep(-0.7,0.35,edge))*s.r.x*sq(s.r.x))*fade;
      if (kind==4.0) {
        width=(0.077+0.135*s.r.x)*fade;
        tint=mix(uGround[4],vec3(0.056,0.074,0.013),0.62+0.36*s.r.y)*0.74;
      }
      if (kind==5.0) { width=0.043*fade; tint=vec3(0.084,0.034,0.009); }
      loc*=vec2(1.0,kind==5.0 ? 0.42 : 0.52+0.48*s.r.y);
      float variance=hash21(aPosition.xw+s.q.zw);
      loc*=0.67+0.63*variance;
      rise=width*(h-0.10+0.22*(variance-0.5))*(kind==4.0 ? 0.27 : 0.30+0.34*s.q.y);
      vLocal=vec3(loc,h);
    }
    vec2 delta=(axis*loc.x+across(axis)*loc.y)*width;
    rel=vec3(s.xz.x,s.y,s.xz.y)-uCam.xyz+vec3(delta.x,rise-dot(delta,s.shape.xy),delta.y);
    prevRel=rel+uCamDelta.xyz;
    normal=normalize(vec3(s.shape.x+delta.x/max(width,0.0001),1.0,s.shape.y+delta.y/max(width,0.0001)));
    vTint=vec4(tint*(0.61+0.92*s.q.x),kind);
  `,
  surface: `
    float kind=vTint.a;
    vec3 face=normalize(cross(dFdx(s.rel),dFdy(s.rel)));
    vec3 w=s.rel+uCam.xyz;
    float grain=vnoise(w.xz*237.0+w.y*71.0);
    s.normal=normalize(mix(s.normal,face,0.67)+0.22*(grain-0.5));
    s.albedo=vTint.rgb*(0.65+0.65*grain);
    s.ao=0.27+0.68*smoothstep(0.0,0.65,vLocal.z);
    if (kind>0.5 && kind<3.5) {
      s.ao=0.73;
      if (kind<1.5) {
        float rib=abs(fract(vLocal.y*4.7-abs(vLocal.x)*0.77+0.16*grain)-0.5);
        if(abs(vLocal.x)>0.87+rib*0.26) discard;
        s.albedo*=0.55+0.64*vnoise(w.xz*96.0);
        s.normal=normalize(s.normal+vec3(0.11,-0.02,0.25)*sign(vLocal.x));
        s.albedo*=0.88+0.32*step(rib,0.07)+0.36*step(abs(vLocal.x),0.045);
      }
    }
    if (kind>3.5 && kind<4.5) {
      float moss=fbm2(w.xz*43.0+w.y*12.0);
      s.albedo*=mix(vec3(0.48,0.30,0.19),vec3(1.36,1.41,0.88),smoothstep(0.31,0.69,moss));
      s.normal=normalize(mix(s.normal,face,0.13)+0.58*(grain-0.5));
      s.ao*=0.84;
    }
    if (kind>4.5) s.albedo*=0.52+0.82*fract(vLocal.x*8.0+floor(vLocal.y*9.0)*0.5);
    s.rough=mix(0.83,0.39,uWeather.x)+0.12*(grain-0.5);
  `,
};

