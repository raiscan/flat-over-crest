import type { Mesh, Tex } from '../gl.ts';
import type { Drawable, Renderer } from '../renderer.ts';
import { compileSurface, type SurfacePrograms } from '../surface.ts';
import { sphereVisible } from '../frame.ts';
import { Bench, Finish } from './works/bench.ts';
import { Movement, type Work } from './work.ts';
import { cue, SCALE, score } from './score.ts';

/** A single mesh and one strip of matrices for each place, in light and shadow. */
export function worksSurface(r: Renderer) {
  return compileSurface(r.g, {
    name: 'opening:works', passes: ['g', 'shadow'],
    varyings: ['vec3 vWood', 'vec3 vTint', 'flat int vKind', 'flat float vLight'],
    vertexHead: `
      layout(location=0) in vec3 aPosition; layout(location=1) in vec2 aPart; layout(location=4) in vec4 aColor;
      uniform sampler2D uWorks;
      vec3 placed(int row) {
        vec4 p = vec4(aPosition, 1.0);
        return ${SCALE.toFixed(1)} * vec3(dot(texelFetch(uWorks, ivec2(0,row), 0), p),
          dot(texelFetch(uWorks, ivec2(1,row), 0), p), dot(texelFetch(uWorks, ivec2(2,row), 0), p));
      }`,
    vertex: `
      int id = int(aPart.x + .5); rel = placed(id) - uCam.xyz;
      prevRel = placed(id + textureSize(uWorks, 0).y / 2) - uCam.xyz + uCamDelta.xyz;
      vLight = texelFetch(uWorks, ivec2(3,id), 0).x;
      vWood = aPosition; vTint = aColor.rgb * aColor.rgb; vKind = int(aPart.y + .5); normal = vec3(0.,1.,0.);`,
    surface: `
      vec3 n = normalize(cross(dFdx(vRel), dFdy(vRel)));
      s.geo = n; s.normal = n;
      vec3 p = vWood;
      float dust = hash31(floor(p*620.0)) - .5;
      float blot = vnoise3(p * 17.0);
      s.albedo = vTint * (.935 + .1 * blot + .07 * dust); s.rough = .55 + .065 * dust;
      if (vKind == ${Finish.Brass} || vKind == ${Finish.Steel}) {
        float scratch = vnoise(vec2(24.0*p.x, 480.0*(p.y+.34*p.z)));
        s.rough = .21 + scratch*.095 + dust*.048 + blot*.1;
        s.param = vKind == ${Finish.Brass} ? .84 : .77;
        s.albedo *= .91 + .14*scratch;
      } else if (vKind == ${Finish.Wood}) {
        vec2 q = vec2(p.x, p.y * .85 + p.z);
        float knot = fbm2(q * vec2(5., 12.)), line = q.y * 253. + 13. * knot;
        s.albedo *= .84 + .33*knot + .11*cos(line) + .054*cos(3.3*line);
        s.rough = .42 + dust*.09;
      } else if (vKind == ${Finish.Enamel} || vKind == ${Finish.Glass}) {
        s.model = MODEL_COAT; s.param = .4; s.rough = vKind == ${Finish.Glass} ? .08 : .32 + dust*.06;
      } else if (vKind == ${Finish.Felt}) {
        s.rough = .98; s.model = MODEL_CLOTH; s.param = .42; s.albedo *= .9 + .36*dust + .2*blot;
      } else if (vKind == ${Finish.Glow}) {
        s.model = MODEL_GLOW; s.param = saturate(vLight); s.rough = .13;
      }`,
  });
}

export function buildWorks(works: Work[], small: boolean) {
  const k = new Bench(small);
  for (const work of works) work.build(k, small);
  return { k, motion: new Movement(works, k.names.length) };
}
export class Works implements Drawable {
  private mesh: Mesh; private strip: Tex;
  readonly motion: Movement;
  private names: string[];
  /** Mount a passenger on a named piece. Keep both rows for independent samples after a seek. */
  seat(name: string) {
    const i = this.names.indexOf(name);
    return i < 0 ? undefined : this.motion.pair(i);
  }
  private visible = new Uint8Array(5);
  private on = false;
  private start: number;
  private place: typeof score[keyof typeof score];
  constructor(private r: Renderer, private surface: SurfacePrograms, works: Work[], small: boolean) {
    const { k, motion } = buildWorks(works, small); this.motion = motion; this.names = k.names;
    const land = works[0].land; this.start = cue(land); this.place = score[land];
    this.mesh = k.mesh(r.g);
    this.strip = r.g.texture({ width: 4, height: 2 * motion.count, format: 'rgba32f', filter: 'nearest', name: land });
  }
  move(t: number, previous: number) {
    this.on = t >= this.start;
    if (!this.on) return;
    this.motion.at(t - this.start, previous - this.start);
    this.r.g.upload(this.strip, this.motion.data);
  }
  collect(kind: 'main' | 'shadow' | 'probe', index: number, view: Parameters<NonNullable<Drawable['collect']>>[2]) {
    if (kind === 'probe') return;
    const p = this.place.centre, v = view.pos;
    this.visible[kind === 'main' ? 0 : index+1] = +(this.on && sphereVisible(view.planes, view.planeCount,
      p[0]*SCALE-v[0], p[1]*SCALE-v[1], p[2]*SCALE-v[2], (this.place.span + .85)*SCALE));
  }
  draw(pass: 'g' | 'shadow' | 'probe', index: number) {
    if (pass === 'probe' || !this.visible[pass === 'g' ? 0 : index + 1]) return;
    this.surface[pass].use().t('uWorks', this.strip); this.r.g.cull('none'); this.r.g.draw(this.mesh);
  }
  dispose() { this.r.g.freeMesh(this.mesh); this.r.g.freeTexture(this.strip); }
}
