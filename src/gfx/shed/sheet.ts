import type { CarId, SceneFrame } from '../../contracts.ts';
import type { Car } from '../car.ts';
import { ATTR, type Device, type Mesh } from '../gl.ts';
import type { Node } from '../glb.ts';
import type { Drawable } from '../renderer.ts';
import { compileSurface, type SurfacePrograms } from '../surface.ts';

type Panel = Pick<Node, 'translation' | 'rotation' | 'parts'>;
const pause = () => globalThis.scheduler?.yield?.() ?? new Promise<void>(r => setTimeout(r, 0));

/** Look straight down on the parked machine. Project the triangles, including the glass, not just their corners. */
function print(h: Float32Array, w: number, v: Float32Array, index: Uint32Array) {
  for (let i=0; i<v.length; i+=3) {
    const k = Math.round(v[i])+Math.round(v[i+2])*w;
    h[k] = Math.max(h[k],v[i+1]); // even a vertical rod leaves a mark
  }
  for (let j=0; j<index.length; j+=3) {
    const a = index[j]*3, b = index[j+1]*3, c = index[j+2]*3;
    const x = v[a], z = v[a+2], u = v[b]-x, r = v[b+2]-z, p = v[c]-x, s = v[c+2]-z, d = u*s-r*p;
    if (Math.abs(d)<1e-6) continue;
    const x1 = Math.ceil(Math.min(x,v[b],v[c])), x2 = Math.max(x,v[b],v[c]), z1 = Math.ceil(Math.min(z,v[b+2],v[c+2])), z2 = Math.max(z,v[b+2],v[c+2]);
    for (let l=z1; l<=z2; l++) for (let k=x1; k<=x2; k++) {
      const f = ((k-x)*s-(l-z)*p)/d, g = ((l-z)*u-(k-x)*r)/d;
      if (f>=0 && g>=0 && f+g<=1) h[l*w+k] = Math.max(h[l*w+k],v[a+1]+(v[b+1]-v[a+1])*f+(v[c+1]-v[a+1])*g);
    }
  }
}

/** Distance to the nearest part, in grid squares. Two walks with a diagonal step. */
function walk(d: Float32Array, w: number, step: number, start: number, end: number) {
  const row = w*step;
  for (let j=start; j<end; j++) {
    const i = step>0 ? j : d.length-j-1;
    d[i] = Math.min(d[i],1+Math.min(d[i-step],d[i-row]),Math.SQRT2+Math.min(d[i-row-step],d[i-row+step]));
  }
}

function relax(y: Float32Array, support: Float32Array, give: Float32Array, step: number, row: number, sag: number, start: number, end: number, by: number) {
  for (let i=start; i!==end; i+=by) {
    const hang = .25*(y[i+step]+y[i-step]+y[i+row]+y[i-row])-sag;
    y[i] = Math.max(support[i],hang*give[i]);
  }
}

/** A membrane held up by the high points. Relax the big spans first, then the hanging sides and little hollows. */
export async function drape(panels: readonly Panel[], low: boolean) {
  let left = Infinity, right = -Infinity, front = Infinity, back = -Infinity, top = 0, since = performance.now();
  const pieces: { v: Float32Array; index: Uint32Array }[] = [];
  for (const { parts, translation: at, rotation: [x,y,z,w] } of panels) for (const { position, index } of parts) {
    const v = new Float32Array(position.length);
    for (let i=0; i<v.length; i+=3) {
      const a = position[i], b = position[i+1], c = position[i+2], u = 2*(y*c-z*b), r = 2*(z*a-x*c), s = 2*(x*b-y*a);
      v[i] = a+w*u+y*s-z*r+at[0]; v[i+1] = b+w*r+z*u-x*s+at[1]; v[i+2] = c+w*s+x*r-y*u+at[2];
      left = Math.min(left,v[i]); right = Math.max(right,v[i]); front = Math.min(front,v[i+2]); back = Math.max(back,v[i+2]); top = Math.max(top,v[i+1]);
    }
    pieces.push({v,index});
    if (performance.now()-since>2) { await pause(); since = performance.now(); }
  }
  if (!(top>0)) throw new Error('Nothing to cover');
  // Small enough to hang from a hook. Let the cloth feel the ears on the crash helmet.
  const fine = top < .9 && back-front < 1.2;
  const step = Math.max((low ? .052 : .033)*(fine ? .54 : 1), (right-left+1.7)/132, (back-front+1.7)/192);
  const x0 = left-.85, z0 = front-.85, w = 1+Math.ceil((right+.85-x0)/step), h = 1+Math.ceil((back+.85-z0)/step), n = w*h;
  const support = new Float32Array(n), edge = new Float32Array(n), y = new Float32Array(n);
  for (const { v,index } of pieces) {
    for (let i=0; i<v.length; i+=3) { v[i] = (v[i]-x0)/step; v[i+2] = (v[i+2]-z0)/step; }
    print(support,w,v,index);
    if (performance.now()-since>2) { await pause(); since = performance.now(); }
  }
  for (let i=0; i<n; i++) edge[i] = support[i]>.01 ? 0 : n;
  for (const direction of [1,-1]) for (let j=w+1; j<n-w-1; j+=4096) {
    walk(edge,w,direction,j,Math.min(j+4096,n-w-1));
    if (performance.now()-since>2) { await pause(); since = performance.now(); }
  }
  const give = new Float32Array(n);
  for (let i=w+1; i<n-w-1; i++) {
    const a = Math.max(support[i],support[i+1],support[i-1],support[i+w],support[i-w]);
    y[i] = a>0 ? a+.025 : 0;
    edge[i] *= step; give[i] = 1-Math.min(1,Math.max(0,edge[i]-(fine ? .054 : .14))*(fine ? 5.6 : 2.7));
  }
  support.set(y);
  for (const stride of [4,2,1]) {
    const row = stride*w, sag = .83*step*step*stride*stride, count = stride===1 ? 21 : 9;
    for (let k=0; k<count; k++) {
      for (let j=row+stride; j<n-row-stride; j+=4096) {
        const end = Math.min(n-row-stride,j+4096);
        if (k%2) relax(y,support,give,stride,row,sag,n-j-1,n-end-1,-1);
        else relax(y,support,give,stride,row,sag,j,end,1);
        if (performance.now()-since>2) { await pause(); since = performance.now(); }
      }
    }
  }

  // Loose cloth pools at the foot. On a steep face the spare width gathers into long folds which widen as they come down.
  const v = new Float32Array(n*8), faces = new Uint16Array(6*n);
  let end = 0;
  for (let j=1; j<h-1; j++) {
    for (let k=1; k<w-1; k++) {
      const i = j*w+k, a = i*8, x = x0+k*step, z = z0+j*step, d = edge[i];
      const dx = y[i-1]-y[i+1], dz = y[i-w]-y[i+w], slope = Math.sqrt(dx*dx+dz*dz), steep = slope/(slope+step);
      const row = x*16+z*18 + Math.sin(x*5-z*7), corner = Math.sin(z*19-x*15+1.9*Math.cos(z*4+x*6));
      const ripple = .61*Math.sin(row+.76*y[i])+.39*corner, loose = .054*steep*(.42+.58*(1-y[i]/top));
      const hem = .436+.038*Math.sin(row*.53)+.063*Math.cos(z*4.78-x*2.7)-d;
      const skirt = Math.max(0,1-y[i]*4.7), fold = (.8+ripple)*loose/(slope+.0001);
      v[a] = x+dx*fold; v[a+2] = z+dz*fold;
      v[a+1] = Math.max(.005, y[i]+.006+.006*ripple+.003*Math.sin(z*32+x*25)+skirt*Math.min(1,Math.max(0,hem*9))*(.014+.031*Math.cos(hem*34+corner)*Math.sin(row)));
      v[a+6] = hem+y[i]; v[a+7] = steep;
    }
    if (performance.now()-since>2) { await pause(); since = performance.now(); }
  }
  for (let j=2; j<h-2; j++) {
    for (let k=2; k<w-2; k++) {
      const i = j*w+k, a = i*8;
      if (v[a+6]<-step*2) continue;
      const b = w*8, dx = v[a+8]-v[a-8], dy = v[a+9]-v[a-7], dz = v[a+10]-v[a-6];
      const sx = v[a+b]-v[a-b], sy = v[a+b+1]-v[a-b+1], sz = v[a+b+2]-v[a-b+2];
      const nx = sy*dz-sz*dy, ny = sz*dx-sx*dz, nz = sx*dy-sy*dx, l = Math.sqrt(nx*nx+ny*ny+nz*nz)||1;
      v[a+3] = nx/l; v[a+4] = ny/l; v[a+5] = nz/l;
      faces[end++] = i; faces[end++] = i+w; faces[end++] = i+1;
      faces[end++] = i+1; faces[end++] = i+w; faces[end++] = i+w+1;
    }
    if (performance.now()-since>2) { await pause(); since = performance.now(); }
  }
  return { vertices: v, index: faces.subarray(0,end), size: new Float32Array([left,right,top,(front+back)*.5]) };
}

const LINEN = {
  name: 'dust sheet', passes: ['g','shadow'] as ('g' | 'shadow')[], twoSided: true,
  common: 'uniform vec4 uPull, uSize;', varyings: ['vec3 vRest','vec2 vFold'],
  vertexHead: `layout(location=0) in vec3 aPosition; layout(location=1) in vec3 aNormal; layout(location=3) in vec2 aUv;
    /* The weight of the cape runs into the ring under the jet. */
    vec3 cape(vec3 p, float t, float now) {
      vec3 hook = vec3(.204,2.51,3.336);
      vec2 d = p.xz-hook.xz;
      float run = length(d), ray = d.x/(run+.78);
      float down = saturate((3.52-p.z)/7.1), skirt = smoothstep(0.,.22,p.y);
      float pleat = .5+.5*sin(ray*36.+.72*run-.46*p.y);
      float snort = sin(3.14159*smoothstep(.08,.6,t))*smoothstep(1.8,3.1,-p.z);
      vec3 rest = p+aNormal*skirt*(.012+.074*pleat+.003*sin(now*1.4+run)+snort*.19);
      // Leave room for the mirrors when the cloth starts sliding up the doors.
      rest.x += p.x*.096*smoothstep(.36,1.76,p.y)*(1.-smoothstep(3.,3.78,p.y));
      rest.y += (.069+.12*snort)*skirt;
      if (t<=.64) return rest;

      /* The back catches the blast first. The hem billows in broad waves
         of its own. Lift the front over both horns before bringing it aft. */
      float swell = sin(1.89*p.x+.92*p.z);
      float lag = .17*down+.021*(1.-swell);
      float lift = smoothstep(.64+lag,1.095+lag,t);
      float sweep = smoothstep(.94+lag,1.75+lag,t);
      float furl = smoothstep(1.37+.21*down,2.29+.15*down,t);
      float loose = smoothstep(.23,1.04,length(p-hook));
      float u = clamp(d.x/2.24,-1.,1.), v = saturate((run-.19+.17*abs(p.y-hook.y))/7.12);
      float wind = sin(2.33*run-8.*t+1.76*u);
      vec3 high = rest;
      high.y = mix(rest.y,4.12+.53*p.y/uSize.z+.115*pleat+.25*wind+.38*sweep,lift);
      high.x += lift*(.36*u+.16*wind);
      high.z = mix(rest.z,3.53+3.58*v+.22*wind,sweep);
      high = mix(mix(rest,hook,lift),high,loose);

      /* Swing down on the near side of the flame. The last folds meet
         the smaller cape at its pin, with the same width and scallops. */
      float wave = sin(12.8*u+1.68*v);
      vec3 tail = hook+vec3(-.136*v+(.042+1.109*pow(v,.623))*u,
        -.058*v-.086*v*(u+.307)*(u+.307)+(.022+.096*v)*wave,
        v*(1.442-.203*u-.162*u*u-.037*wave)-.016*u);
      vec3 cloth = mix(high,tail,furl);
      cloth.x -= .86*loose*sin(furl*3.14159);
      return cloth;
    }
    vec3 pull(vec3 p, float t, float now) {
      if (uPull.z>.5) return cape(p,t,now);
      float x = p.x, z = p.z-uSize.w, h = uSize.z;
      float along = saturate((x-uSize.x+.3)/(uSize.y-uSize.x+.6));
      vec3 draft = aNormal*.011*aUv.y*sin(now*1.73+z*3.+x*4.)*smoothstep(0.,.19,p.y);
      if (t<=0.) return p+draft;
      float wave = sin(z*6.+x*9.-p.y*2.);
      /* The tug starts at the far corner. The trailing edge must get above the roof before it crosses it. */
      float delay = .31*(1.-along)+.052*(.5+.5*sin(z*2.3)), lift = smoothstep(delay,.32+delay*.81,t);
      float slide = smoothstep(.18+delay,.91+delay,t);
      float fly = smoothstep(.04,.29,t-delay)*(1.-smoothstep(.32,.85,t-delay));
      float fall = smoothstep(.47+1.55*delay,1.05+1.25*delay,t);
      vec3 high = p + draft;
      float room = clamp(3.32-h,.3,.72);
      high.y = mix(high.y,h+.14+.28*p.y/h+.15*wave+room*(1.+.26*cos(3.*z-2.*x))*fly,lift);
      high.x += .36*lift*along + .22*fly*sin(4.*p.y+z)*lift;
      high.z += .29*fly*sin(x*3.+z*2.)*lift-.47*slide;
      float lump = sin(11.*x+4.*p.y)*cos(6.*z+7.*p.y);
      float rise = max(0.,.127+.151*lump+.103*p.y/h-.11*(1.-smoothstep(.0,.22,aUv.x)));
      vec3 heap = vec3(uSize.y+1.7 + .46*x+.14*wave+.18*sin(8.*p.y), .006+rise*exp(-.36*z*z), uSize.w-1.04+.45*z+.18*cos(5.*x+3.*p.y));
      high.x = mix(high.x,heap.x,slide);
      high.z = mix(high.z,heap.z,slide);
      high.y = mix(high.y,heap.y,fall);
      return high;
    }`,
  vertex: `
    vFold = aUv; vRest = aPosition; normal = aNormal;
    rel = pull(aPosition,uPull.x,uTime.x)-uCam.xyz;
    prevRel = pull(aPosition,uPull.y,uTime.w)-uCam.xyz+uCamDelta.xyz;
  `,
  shadow: 'if (vFold.x<0.) discard;',
  surface: `
    vec3 face = normalize(cross(dFdx(vRel),dFdy(vRel)));
    if (vFold.x<0.) discard;
    float hanging = smoothstep(.045,.47,uPull.x);
    s.normal = normalize(mix(s.normal,face,hanging));
    float fibre = hash31(floor(vRest*289.)), day = vnoise(vRest.xz*4.+vRest.y);
    float seam = abs(vFold.x-.022), thread = .36*(1.-smoothstep(.002,.006,seam));
    float shade = smoothstep(.012,.29,vRest.y+.035*day);
    vec3 cotton = mix(vec3(.52,.425,.33),vec3(.825,.805,.747),shade);
    s.albedo = cotton*(.89+.12*day+.106*fibre-thread);
    s.model = MODEL_CLOTH; s.param = .64; s.rough = .91;
    s.ao = mix(.63,1.,smoothstep(.01,.22,vRel.y+uCam.y));
    if (uPull.z>.5) {
      float hem = vFold.x, braid = min(abs(hem-.049)-.019,abs(hem-.112)-.008);
      float border = 1.-smoothstep(-.004,.008,braid);
      float rib = .5+.5*sin(82.*vRest.x+64.*vRest.z);
      float fold = .76+.14*day+.1*fibre;
      vec3 scarlet = s.front ? vec3(.69,.009,.025) : vec3(.156,.003,.021);
      vec3 gold = mix(vec3(.62,.242,.026),vec3(1.,.621,.116),rib);
      s.albedo = mix(scarlet*mix(.44,1.,shade),gold,border)*fold;
      s.normal = normalize(mix(s.normal,face,.34+.66*smoothstep(.62,1.,uPull.x)));
      s.param = .83; s.rough = .74-.21*border;
    }
  `,
};

type Cover = { mesh: Mesh; size: Float32Array };
type Ticket = CarId | 'matador';

/** One fitting per machine. A late delivery goes on its own shelf, never onto the next machine. */
export class Sheets implements Drawable {
  private prog: SurfacePrograms;
  private shelf = new Map<Ticket, Cover | null | undefined>();
  private now?: Cover;
  private pull = new Float32Array(4);
  constructor(private g: Device) { this.prog = compileSurface(g,LINEN); }
  has(id: Ticket) { return this.shelf.has(id); }
  fit(id: Ticket, car: Car, low: boolean) {
    this.shelf.set(id,null);
    void drape(car.underSheet(id === 'matador'),low).then(({ vertices, index, size }) => {
      const mesh = this.g.mesh({ data: [{ bytes: vertices, stride: 32, attributes: [
        { name: 'position', loc: ATTR.position, size: 3, type: 'f32', offset: 0 },
        { name: 'normal', loc: ATTR.normal, size: 3, type: 'f32', offset: 12 },
        { name: 'uv', loc: ATTR.uv, size: 2, type: 'f32', offset: 24 },
      ] }], index });
      this.shelf.set(id,{mesh,size});
    }).catch(e => { console.warn('Cannot fit the sheet',e); this.shelf.set(id,undefined); });
  }
  stand(shed: NonNullable<SceneFrame['shed']>, cut: boolean) {
    const id = shed.red ? 'matador' : shed.id;
    const next = shed.pull === undefined ? undefined : this.shelf.get(id) ?? undefined;
    const t = Math.max(0,shed.pull ?? 0);
    this.pull[1] = cut || next !== this.now ? t : this.pull[0]; this.pull[0] = t;
    this.pull[2] = shed.red ? 1 : 0;
    this.now = shed.caught ? undefined : next; return shed.pull === undefined || this.has(id) && this.shelf.get(id) !== null;
  }
  draw(pass: 'g' | 'shadow' | 'probe', index: number) {
    if (!this.now || pass === 'probe' || index>1) return;
    this.prog[pass].use().v('uSize',this.now.size).v('uPull',this.pull);
    this.g.cull('none'); this.g.draw(this.now.mesh);
  }
}
