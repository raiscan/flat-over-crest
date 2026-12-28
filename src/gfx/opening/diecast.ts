/** The real second mould and works paint. No crash parts, cockpit maps or driver.
 * A model can ride twice in the same shot. Only the strip of poses belongs to the ride. */
import { CAR_SPEC, type CarId, type Vec3 } from '../../contracts.ts';
import { fetchImage, fetchJSON, shut, together } from '../../shared/files.ts';
import { paintProgram } from '../carmodel.ts';
import { sphereVisible } from '../frame.ts';
import type { Device, Mesh, Program, Tex } from '../gl.ts';
import { loadGLB, mergeParts, uploadPart, type Node, type Part } from '../glb.ts';
import { COMMON, HEAD } from '../glsl.ts';
import type { Drawable } from '../renderer.ts';
import { compileSurface } from '../surface.ts';
import type { Veil } from '../veil.ts';
import { Pose } from './motion.ts';
import { SCALE } from './score.ts';

const vertex = `
  layout(location=0) in vec3 aPosition; layout(location=1) in vec3 aNormal;
  layout(location=3) in vec2 aUv; layout(location=4) in vec4 aColor; layout(location=5) in uvec4 aExtra;
  uniform sampler2D uRig;
  mat4 transform(int id) {
    return mat4(texelFetch(uRig,ivec2(0,id),0),texelFetch(uRig,ivec2(1,id),0),
                texelFetch(uRig,ivec2(2,id),0),vec4(0.,0.,0.,1.));
  }
  mat4 partAt(int offset) {
    mat4 a = transform(offset+int(aExtra.x));
    if (aExtra.y == 3u && aExtra.w > 0u) {
      float w = float(aExtra.w) / 255.;
      a = a*(1.-w) + transform(offset+int(aExtra.z))*w;
    }
    return a;
  }
  vec3 place(mat4 m) { return (vec4(aPosition,1.) * m).xyz * ${SCALE.toFixed(1)}; }
`;
export function tooling(g: Device) {
  const solid = compileSurface(g, {
    name: 'opening:cast', passes: ['g','shadow'], twoSided: true,
    varyings: ['vec2 vUV','vec4 vTint','flat vec3 vFinish'],
    vertexHead: vertex,
    vertex: `
      mat4 m = partAt(0);
      rel = place(m) - uCam.xyz; normal = aNormal * mat3(m);
      prevRel = place(partAt(textureSize(uRig,0).y / 2)) - uCam.xyz + uCamDelta.xyz;
      vUV = aUv; vTint = aColor; vFinish = vec3(aExtra.yzw);
    `,
    surfaceHead: 'uniform sampler2D uPaint, uInside;',
    surface: `
      vec4 ink = texture(uPaint,vUV); vec3 cabin = texture(uInside,vUV).rgb;
      s.albedo = vTint.rgb*vTint.rgb; s.ao = vTint.a;
      s.rough = vFinish.y / 255.; s.param = vFinish.z / 255.;
      if (vFinish.x == 1.) {
        s.albedo = ink.rgb; s.rough = .235 + .055 * ink.a;
        s.model = MODEL_COAT; s.param = .38 + .55*ink.a;
      } else if (vFinish.x == 2.) s.albedo = cabin;
      else if (vFinish.x == 3.) {
        vec3 n = s.normal, dx = dFdx(s.rel), dy = dFdy(s.rel);
        vec2 u = dFdx(vUV), v = dFdy(vUV);
        vec3 a = cross(dy,n), b = cross(n,dx), T = a*u.x + b*v.x, B = a*u.y + b*v.y;
        float k = inversesqrt(max(max(dot(T,T),dot(B,B)),1e-14));
        vec2 bump = (cabin.xy*2.-1.)*.77;
        s.normal = normalize(n+T*k*bump.x-B*k*bump.y);
        s.albedo = ink.rgb*1.34; s.model = MODEL_CLOTH; s.param = .32; s.rough = .81;
        if (vTint.a < .02) {
          s.model = MODEL_COAT; s.param = .92; s.rough = .08; s.ao = 1.; s.albedo = vec3(.012,.008,.005);
        }
      }
    `,
  });
  const glass = g.program('opening:pane', `${HEAD}${COMMON}${vertex}
    out vec3 vRel, vN;
    void main() {
      mat4 m = transform(int(aExtra.x)); vRel = place(m)-uCam.xyz;
      vN = aNormal * mat3(m); gl_Position = uVP*vec4(vRel,1.);
    }`, `${HEAD}${COMMON}
    in vec3 vRel, vN; uniform sampler2D uDepth; layout(location=0) out vec4 o;
    void main() {
      if (texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r > gl_FragCoord.z) discard;
      vec3 d = normalize(vRel), n = normalize(vN), r = reflect(d,n);
      float f = pow(1.-min(1.,abs(dot(d,n))),4.);
      float window = smoothstep(.08,.36,r.y);
      vec3 c = mix(vec3(.04,.075,.08),vec3(.39,.54,.62),window);
      float a = .125 + .38*f;
      o = vec4(c*a + uSunCol.rgb*pow(max(0.,dot(uSun.xyz,r)),260.)*.67,a);
    }`);
  return { solid, glass };
}

type Tools = ReturnType<typeof tooling>;
export interface Casting {
  solid: Mesh; glass?: Mesh; paint: Tex; inside?: Tex;
  pivots: Vec3[];
}
/** The camera flies on during a delivery, so live there is one small step of it per picture. */
export interface Pace {
  /** Comes back with the next picture, the recorder's at once. Throws as soon as somebody has skipped. */
  turn(): Promise<void>;
  /** how much of a large sheet goes over in one step, 0 for all of it */
  rows: number;
}
export function discard(g: Device, m: Partial<Casting>) {
  g.freeMesh(m.solid); g.freeMesh(m.glass); g.freeTexture(m.paint); g.freeTexture(m.inside);
}

export type Sample = (t: number, prev: 0 | 1, pose: Pose[], at: Vec3[]) => boolean;
export class Figure implements Drawable {
  private data: Float32Array;
  private poses: Pose[][];
  private strip: Tex;
  private active = false;
  private seen = new Uint8Array(5);
  readonly glass: Veil;
  constructor(private g: Device, private tools: Tools, private m: Casting, private sample: Sample) {
    const n = m.pivots.length;
    this.data = new Float32Array(n*32);
    this.poses = [0,n].map(first => m.pivots.map((_,i) => new Pose(this.data.subarray(16*(first+i),16*(first+i+1)))));
    this.strip = g.texture({ width: 4, height: 2*n, format: 'rgba32f', filter: 'nearest', name: 'toys' });
    this.glass = { order: 49, draw: c => {
      if (!m.glass || !this.seen[0]) return;
      tools.glass.use().t('uRig',this.strip).t('uDepth',c.depth); g.draw(m.glass);
    } };
  }
  move(t: number, previous: number) {
    if (!(this.active = this.sample(t,0,this.poses[0],this.m.pivots))) return;
    if (!this.sample(previous,1,this.poses[1],this.m.pivots)) this.data.copyWithin(this.data.length/2,0,this.data.length/2);
    this.g.upload(this.strip,this.data);
  }
  collect(kind: 'main'|'shadow'|'probe', index: number, view: Parameters<NonNullable<Drawable['collect']>>[2]) {
    if (kind === 'probe') return;
    const a = this.data, p = view.pos;
    this.seen[kind === 'main' ? 0 : index+1] = +(this.active && sphereVisible(view.planes,view.planeCount,
      a[3]*SCALE-p[0],a[7]*SCALE+.74-p[1],a[11]*SCALE-p[2],4.4));
  }
  draw(pass: 'g'|'shadow'|'probe', index: number) {
    if (pass === 'probe' || !this.seen[pass === 'g' ? 0 : index+1]) return;
    const m = this.m;
    this.tools.solid[pass].use().t('uRig',this.strip).t('uPaint',m.paint).t('uInside',m.inside ?? m.paint);
    this.g.cull('none'); this.g.draw(m.solid);
  }
  dispose() { this.g.freeTexture(this.strip); }
}

export function image(g: Device, b: ImageBitmap, colour = true) {
  const t = g.texture({ width:b.width,height:b.height,levels:0,filter:'mip',format:colour?'srgb8a':'rgba8',aniso:4 });
  g.upload(t,b); g.mips(t); b.close(); return t;
}
/** Firefox sends a 4096 sheet over in the background, Chrome stops the picture for it. The first one of the film
 * goes in the dark before the lamp comes on, and its time decides about the others. The caller frees the texture. */
async function sheet(g: Device, b: ImageBitmap, colour: boolean, pace: Pace, held: Tex[]) {
  const t = g.texture({ width:b.width,height:b.height,levels:0,filter:'mip',format:colour?'srgb8a':'rgba8',aniso:4 });
  held.push(t);
  if (pace.rows) for (let y=0; y<b.height; y+=pace.rows) { g.strip(t,b,y,Math.min(pace.rows,b.height-y)); await pace.turn(); }
  else {
    const before = performance.now();
    g.upload(t,b);
    if (performance.now()-before > 6) pace.rows = 256;
    await pace.turn();
  }
  g.mips(t); return t;
}
interface Plate { u:number; v:number; width:number; height:number; angle:number; color:Vec3 }
const linear = (hex: string) => [1,3,5].map(i => (parseInt(hex.slice(i,i+2),16)/255)**2.2) as Vec3;

/** Print once with the garage's own masks, numbers and paint shader. Only keep the small print. */
function print(g: Device, id: CarId, number: number, side: number, a: Tex, b: Tex, d: Tex, decals: ImageBitmap, plates: Plate[]) {
  const colours = CAR_SPEC[id].works, metal = +(CAR_SPEC[id].paint !== 'colours');
  const c = new OffscreenCanvas(128,128).getContext('2d',{willReadFrequently:true})!;
  c.drawImage(decals,0,0,128,128);
  const px = c.getImageData(0,0,128,128).data, opaque = (u:number,v:number) => px[4*((u*128|0)+(v*128|0)*128)+3] > 127;
  const place = new Float32Array(32), ink = new Float32Array(32);
  plates.forEach((q,i) => {
    const flip = !opaque(q.u,q.v) && opaque(q.u,1-q.v);
    place.set([q.u,flip?1-q.v:q.v,q.width,q.height],i*4); ink.set([...q.color,flip?-q.angle:q.angle],i*4);
  });
  const paint = g.texture({ width:side,height:side,format:'srgb8a',levels:0,filter:'mip',aniso:4 });
  const t = g.target([paint],null), p = paintProgram(g).use();
  g.setTarget(t); g.blend('none');
  p.t('uMask',a).t('uDecals',b).t('uDigits',d).t('uSkin',a).f('uWrapped',0).i('uOffs',0)
    .f('uA',...linear(colours.primary)).f('uB',...linear(colours.secondary)).f('uC',...linear(colours.accent))
    .f('uHas',1,1,1).v('uPlace',place).v('uInk',ink).i('uPlaces',plates.length).f('uNumber',number).f('uShine',metal,metal,metal);
  g.full(p); g.freeTarget(t,false); g.mips(paint);
  return paint;
}

interface Material { base?: Vec3; base_color?: Vec3; roughness?: number; metallic?: number }
const rubber = [.023,.021,.022], black = [.035,.034,.032];
const moving = ['body','wheel_FL','wheel_FR','wheel_RL','wheel_RR','caliper_FL','caliper_FR','caliper_RL','caliper_RR',
  'wobble_cone','parcel_1','parcel_2','parcel_3','parcel_4'];
function mould(g: Device, nodes: Node[], table: Record<string,Material>, pivots: Vec3[], glass: boolean) {
  const parts: Part[] = [], ids: number[] = [];
  for (const node of nodes) {
    const name = node.name.replace(/\.\d+$/,'');
    if (/^(crew|seat|hands|lplate|needle|rope|horse)/.test(name)) continue;
    const id = Math.max(0,moving.indexOf(name)), [x,y,z] = node.translation;
    if (id) pivots[id] = node.translation;
    for (const p of node.parts) {
      const mat = p.material;
      if (glass !== (mat === 'glass' || mat === 'lamp_glass')) continue;
      const e = table[mat], rgb = mat === 'tyre' ? rubber : mat === 'dash' || mat === 'fabric' ? black : e?.base ?? e?.base_color ?? black;
      const tint = rgb.map(v => Math.min(255,Math.round(255*Math.sqrt(v))));
      const kind = mat === 'paint' ? 1 : mat === 'interior' ? 2 : 0;
      const rough = Math.round(255*(e?.roughness ?? .53)), metal = Math.round(255*(e?.metallic ?? 0));
      const n = p.position.length/3, color = new Uint8Array(n*4);
      for (let i = 0; i < n; i++) {
        if (!id) { p.position[i*3] += x; p.position[i*3+1] += y; p.position[i*3+2] += z; }
        color[i*4] = tint[0]; color[i*4+1] = tint[1]; color[i*4+2] = tint[2]; color[i*4+3] = p.color?.[i*4] ?? 255;
        ids.push(id,kind,rough,metal);
      }
      parts.push({...p,color});
    }
  }
  return parts.length ? uploadPart(g,mergeParts(parts),new Uint8Array(ids)) : undefined;
}
async function cabinPrint(path: string) {
  const src = await fetchImage(path);
  try { return await createImageBitmap(src,{resizeWidth:512,resizeHeight:512,resizeQuality:'medium'}); }
  finally { src.close(); }
}

export async function diecast(g: Device, id: CarId, number: number, small: boolean, pace: Pace): Promise<Casting> {
  const dir = 'car/'+id+'/', tex = dir+'tex/';
  const [nodes,table,mask,decals,digits,plates,cabin] = await together([
    loadGLB(dir+(small?'car_lod2.glb':'car_lod1.glb')),fetchJSON<Record<string,Material>>(tex+'materials.json'),
    fetchImage(tex+'livery_mask.png'),fetchImage(tex+'livery_decals.webp'),fetchImage(tex+'digits.png'),
    fetchJSON<Plate[]>(tex+'number.json'),cabinPrint(tex+'interior_col.webp'),
  ],shut);
  const m: Partial<Casting> = {}, held: Tex[] = [], pivots = moving.map((): Vec3 => [0,0,0]);
  try {
    await pace.turn();
    const a = await sheet(g,mask,false,pace,held), b = await sheet(g,decals,true,pace,held);
    const d = image(g,digits,false); held.push(d);
    m.paint = print(g,id,number,small?512:1024,a,b,d,decals,plates);
    await pace.turn();
    m.inside = image(g,cabin);
    await pace.turn();
    m.solid = mould(g,nodes,table,pivots,false);
    await pace.turn();
    m.glass = mould(g,nodes,table,pivots,true);
    return {...m,pivots} as Casting;
  } catch (e) { discard(g,m); throw e; }
  finally { [mask,decals,digits,cabin].forEach(shut); for (const t of held) g.freeTexture(t); }
}
