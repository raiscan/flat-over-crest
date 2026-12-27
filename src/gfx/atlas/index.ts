/** A winter's work for the model railway club. Only the map asks for it, and only once. */
import type { AirLook } from '../places.ts';
import type { Mesh, Program } from '../gl.ts';
import type { WorldMaps } from '../maps.ts';
import type { Drawable, Guest, Renderer } from '../renderer.ts';
import { Sky } from '../sky.ts';
import { compileSurface, type SurfacePrograms } from '../surface.ts';
import { Material } from './kit.ts';
import { model } from './relief.ts';

const AIR: AirLook = {
  sky: '', sunSide: null, skyGain: 1, sunGain: 4.1, sun: [1.14, 0.94, 0.65], sunSize: 2.6,
  fog: { density: 0, falloff: 0.01, haze: 0, tint: [1, 1, 1], extinction: [1, 1, 1], g: 0, sun: 0, banks: 0 },
  wet: 0, rain: 0, snow: 0, wind: 0, exposure: 0.89, adapt: 0,
  grade: { contrast: 1.15, saturation: 1.12, lift: [0, 0, 0], gain: [1, 1, 1], warmth: 0.005 }, lamps: 0, local: [0.9, 0.9],
};

export class Atlas implements Drawable {
  private surface: SurfacePrograms; private sky: Sky; private lamp: Program;
  private mesh!: Mesh; private guest!: Guest;
  constructor(private r: Renderer) {
    this.sky = new Sky(r.g);
    this.lamp = this.sky.painter('atlas:window', `
      vec3 seen(vec3 d) {
        float window = max(0.0, dot(d, normalize(vec3(0.25, 0.55, -1.0))));
        return mix(vec3(0.11, 0.063, 0.031), vec3(0.14, 0.195, 0.27), smoothstep(-0.2, 0.35, d.y))
          + vec3(0.7, 0.85, 1.0) * pow(window, 12.0) + vec3(7.0, 5.7, 4.1) * pow(max(0.0, dot(d, vec3(-0.72, 0.58, -0.38))), 65.0);
      }`);
    this.surface = compileSurface(r.g, {
      name: 'atlas', passes: ['g', 'shadow'], varyings: ['vec3 vPaint', 'vec3 vPoint', 'flat int vKind'],
      vertexHead: 'layout(location=0) in vec3 aPosition; layout(location=4) in vec4 aColor;',
      vertex: `vPoint = aPosition; vPaint = aColor.rgb * aColor.rgb; vKind = int(aColor.a + 0.5);
        rel = vPoint - uCam.xyz; prevRel = rel + uCamDelta.xyz; normal = vec3(0.0, 1.0, 0.0);`,
      surface: `
        s.normal = normalize(cross(dFdx(vRel), dFdy(vRel)));
        vec2 p = vPoint.xz; float grain = hash31(floor(vPoint * 106.0));
        s.albedo = vPaint * (0.94 + grain * 0.12);
        if (vKind == ${Material.Sea}) {
          vec2 q = p * vec2(2.6, 10.0);
          float brush = fbm2(q);
          s.albedo *= 0.7 + 0.41 * brush + 0.32 * vnoise(p * 1.7);
          s.normal = normalize(vec3(0.2 * (brush - fbm2(q + vec2(0.6, 0.0))), 1.0, 0.3 * (brush - fbm2(q + vec2(0.0, 0.55)))));
          s.rough = 0.15 + brush * 0.14;
          vec2 ring = p - vec2(6.97, 4.63);
          float tea = 1.0 - smoothstep(0.008, 0.047, abs(length(ring) - 0.75 + 0.014 * grain));
          s.albedo = mix(s.albedo, vec3(0.16, 0.055, 0.023), tea * vnoise(p * 6.0));
        } else if (vKind == ${Material.Wood}) {
          vec2 q = abs(p.x) > 9.28 && abs(p.x) < 9.68 && abs(p.y) < 7.3 ? p.yx : p;
          float knot = vnoise(q * vec2(0.67, 2.6)), cut = q.y * 48.0 + knot * 5.0;
          s.albedo *= 0.78 + 0.13 * cos(cut) + 0.15 * cos(cut * 3.2) + 0.32 * knot;
          if (vPoint.y < -0.34) s.albedo *= (0.08 + 0.37 * exp(-0.02 * dot(p,p))) * smoothstep(0.0, 0.014, abs(fract(p.y / 1.9) - 0.5));
          s.rough = 0.46;
        } else if (vKind == ${Material.Brass}) { s.param = 0.77; s.rough = 0.29; }
        else if (vKind == ${Material.Light}) { s.model = MODEL_GLOW; s.param = 0.1; }
        else if (vKind == ${Material.Felt} || vKind == ${Material.Snow}) {
          s.albedo *= 0.66 + 0.43 * fbm2(p * 6.0) + 0.21 * grain; s.rough = 0.97;
        }
        s.albedo *= 1.0 - 0.35 * smoothstep(4.0, 12.0, length(p));`,
    });
  }
  async build(small: boolean) {
    const { r, sky } = this, { g } = r, made = model(small), ready = g.finishPrograms();
    let start = performance.now(), part = made.next();
    while (!part.done) {
      if (performance.now() - start > 4) { await new Promise(resolve => setTimeout(resolve, 0)); start = performance.now(); }
      part = made.next();
    }
    this.mesh = part.value.mesh(g); await ready; sky.paint(this.lamp, AIR, [-0.72, 0.58, -0.38]);
    const dot = (format: 'r32f' | 'rgba8', data: ArrayBufferView) => { const t = g.texture({ width: 1, height: 1, format, filter: 'nearest' }); g.upload(t, data); return t; };
    const ground = dot('r32f', new Float32Array([0])), black = dot('rgba8', new Uint8Array(4)), white = dot('rgba8', new Uint8Array([255, 128, 255, 128]));
    const maps = { size: 1, bounds: [-15, -15, 1 / 30, 1 / 30], wide: [0, 0, 0, 0], far: white, bind: (p: Program) => { p.t('uGroundMap', ground).t('uCanopyMap', black).t('uOpen', white); } } as unknown as WorldMaps;
    const reflect = r.onReflect;
    this.guest = { indoors: true, air: AIR, sky, things: [this], veils: [], terrain: null, maps, soil: { back: [0.18, 0.155, 0.12], open: 0.86 }, snowLine: 1e9, glass: null, marks: null, behind: null, probeAt: [0, 2.1, 0], lens: null, stops: 0, film: 'none', motionBlur: 0, rayTracing: false, onReflect: p => { reflect?.(p); p.f('uDustOn', 0); } };
  }
  draw(pass: 'g' | 'shadow' | 'probe', index: number) {
    if (pass === 'probe' || pass === 'shadow' && index !== 1) return;
    this.surface[pass].use(); this.r.g.cull('none'); this.r.g.draw(this.mesh);
  }
  private dt = 0;
  private render = () => this.r.render(this.dt);
  show(dt: number) {
    if (!this.guest) return false;
    const { r } = this, { view, g } = r, tilt = 0.89, s = Math.sin(tilt), c = Math.cos(tilt), far = 26.5, aspect = g.canvas.width / g.canvas.height;
    view.fov = 0.48; view.near = 0.25;
    view.basis([-3.15, s * far, c * far - 1.04], [1, 0, 0], [0, c, -s], [0, s, c]);
    this.dt = dt; r.visit(this.guest, this.render);
    return true;
  }
}
export const table: { open: boolean } = { open: false };
