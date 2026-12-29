/** One spoked mould and one draw for every wheel, even on the skyline. */
import type { SceneFrame, StageData } from '../contracts.ts';
import { CHEESES, RACK } from '../shared/cheese.ts';
import { ATTR, type Device, type Mesh } from './gl.ts';
import type { Extra } from './place/index.ts';
import type { Site } from './props/index.ts';
import { Sunday } from './sunday.ts';
import type { Renderer } from './renderer.ts';
import { bindShadow, compileSurface, type SurfacePrograms } from './surface.ts';

function mould(g: Device) {
  const v: number[] = [], ix: number[] = [], n = 32;
  // Rounded shoulders. The outer cloth leaves two proud seams where it folds over.
  for (const [x, r, a, b] of [[-1, 0, -1, 0], [-1, .88, -1, 0], [-.935, .97, -.74, .67], [-.8, 1, 0, 1],
    [-.57, .98, 0, 1], [0, 1, 0, 1], [.57, .98, 0, 1], [.8, 1, 0, 1], [.935, .97, .74, .67], [1, .88, 1, 0], [1, 0, 1, 0]]) {
    const start = v.length / 6;
    for (let i = 0; i < n; i++) {
      const t = i * Math.PI * 2 / n, y = Math.cos(t), z = Math.sin(t);
      v.push(x, y * r, z * r, a, b * y, b * z);
      const j = start + i, k = start + (i + 1) % n;
      if (start) ix.push(j - n, k - n, j, k - n, k, j);
    }
  }
  return g.mesh({ data: [{ bytes: new Float32Array(v), stride: 24, attributes: [
    { name: 'position', loc: ATTR.position, size: 3, type: 'f32', offset: 0 },
    { name: 'normal', loc: ATTR.normal, size: 3, type: 'f32', offset: 12 },
  ] }], index: new Uint16Array(ix) });
}

export class Cheeses implements Extra {
  private readonly programs: SurfacePrograms;
  private mesh?: Mesh;
  private count = 0;
  private wheels = new Float32Array(RACK * 16);
  private last = new Float32Array(RACK * 8);
  private ids = new Int32Array(RACK).fill(-1);

  private dress: Sunday;
  constructor(private r: Renderer, site?: Site | null) {
    this.dress = new Sunday(r, site);
    this.programs = compileSurface(r.g, {
      name: 'cheeses', varyings: ['vec3 vLocal'],
      vertexHead: `layout(location=0) in vec3 aPosition; layout(location=1) in vec3 aNormal;
        uniform vec4 uCheese[${RACK * 4}];
        mat2 turn(float t) { float a = cos(t), b = sin(t); return mat2(a,b,-b,a); }
        vec3 orient(vec3 p, vec4 k) { p.yz = turn(k.x) * p.yz; p.xy = turn(k.y) * p.xy; p.xz = turn(-k.z) * p.xz; return p; }
        vec3 place(vec4 centre, vec4 k) { return centre.xyz - uCam.xyz + orient(aPosition * vec3(k.w, centre.ww), k); }`,
      vertex: `int i = gl_InstanceID * 4; vec4 k = uCheese[i + 1];
        rel = place(uCheese[i], k); prevRel = place(uCheese[i + 2], uCheese[i + 3]) + uCamDelta.xyz;
        vLocal = aPosition; normal = orient(aNormal, k);`,
      surface: `float waist = abs(vLocal.x), rim = length(vLocal.yz), wax = smoothstep(.74,.84,rim);
        vec3 curd = vec3(1.,.74,.12), rind = vec3(1.,.42,.008);
        s.albedo = mix(curd, rind, wax);
        float ring = (1. - smoothstep(.012,.028,abs(rim-.59))) * step(.99,waist);
        s.albedo *= 1. - .77 * ring;
        s.albedo = mix(s.albedo,vec3(.73,.042,.008),(1.-smoothstep(.08,.1,waist))*wax);
        s.rough = mix(.66,.34,wax);`,
    });
  }
  async load(stage: StageData) { this.dress.load(stage); this.mesh = mould(this.r.g); }
  update(scene: SceneFrame) {
    const race = scene.cheese, d = this.wheels;
    this.count = 0;
    if (!race) return;
    for (let i = 0; i < RACK; i++) {
      const w = race.wheels[i]; if (w.number < 0) continue;
      const start = this.count++ * 16, k = CHEESES[w.kind];
      d[start] = w.x; d[start + 1] = w.y; d[start + 2] = w.z; d[start + 3] = k.radius;
      d[start + 4] = w.spin; d[start + 5] = w.lean; d[start + 6] = Math.atan2(w.vx, Math.max(.3, w.vz)); d[start + 7] = k.width;
      const skip = this.ids[i] !== w.number || scene.camera.cut || !scene.dt || !race.tick;
      for (let j = 0; j < 8; j++) {
        d[start + j + 8] = skip ? d[start + j] : this.last[i * 8 + j];
        this.last[i * 8 + j] = d[start + j];
      }
      this.ids[i] = w.number;
    }
  }
  draw(pass: 'g' | 'shadow' | 'probe', index: number) {
    this.dress.draw(pass, index);
    if (!this.count || pass === 'shadow' && index > 1) return;
    const g = this.r.g, p = this.programs[pass].use().v('uCheese', this.wheels);
    if (pass === 'probe') bindShadow(g, p, this.r.shadows.target.depth);
    g.cull('back'); g.draw(this.mesh!, this.count);
  }
  unload() { this.dress.unload(); this.r.g.freeMesh(this.mesh); this.mesh = undefined; }
}
