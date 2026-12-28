/** A winter's work for the model railway club. Only the map asks for it, and only once. */
import type { AirLook } from '../places.ts';
import type { Mesh, Program, Tex } from '../gl.ts';
import type { WorldMaps } from '../maps.ts';
import type { Drawable, Guest, Renderer } from '../renderer.ts';
import { Sky } from '../sky.ts';
import { compileSurface, type SurfacePrograms } from '../surface.ts';
import { Material } from './kit.ts';
import { Lens, journey, weekend, type Visit } from './visit.ts';
import { model } from './relief.ts';

const AIR: AirLook = {
  sky: '', sunSide: null, skyGain: 1, sunGain: 4.1, sun: [1.14, 0.94, 0.65], sunSize: 2.6,
  fog: { density: 0, falloff: 0.01, haze: 0, tint: [1, 1, 1], extinction: [1, 1, 1], g: 0, sun: 0, banks: 0 },
  wet: 0, rain: 0, snow: 0, wind: 0, exposure: 0.89, adapt: 0,
  grade: { contrast: 1.15, saturation: 1.12, lift: [0, 0, 0], gain: [1, 1, 1], warmth: 0.005 }, lamps: 0, local: [0.9, 0.9],
};

export class Atlas implements Drawable {
  private first: number; private surface: SurfacePrograms; private sky: Sky; private lamp: Program;
  /** when it cannot be lit: every road waits for all programs there are, and would trip over these again */ readonly drop: () => void;
  private mesh!: Mesh; private pins?: Mesh; private wool?: Mesh;
  private camera = new Lens(); private last?: Visit['spots']; private spot?: Visit['focus']; private guest!: Guest;
  constructor(private r: Renderer, private scale = 1, room?: string) {
    this.first = r.g.asked; this.sky = new Sky(r.g);
    this.lamp = this.sky.painter(room ? 'opening:room' : 'atlas:window', room ?? `
      vec3 seen(vec3 d) {
        float window = max(0.0, dot(d, normalize(vec3(0.25, 0.55, -1.0))));
        return mix(vec3(0.11, 0.063, 0.031), vec3(0.14, 0.195, 0.27), smoothstep(-0.2, 0.35, d.y))
          + vec3(0.7, 0.85, 1.0) * pow(window, 12.0) + vec3(7.0, 5.7, 4.1) * pow(max(0.0, dot(d, vec3(-0.72, 0.58, -0.38))), 65.0);
      }`);
    this.surface = compileSurface(r.g, {
      name: scale === 1 ? 'atlas' : 'atlas:bare', passes: ['g', 'shadow'], varyings: ['vec3 vPaint', 'vec3 vPoint', 'flat int vKind'],
      vertexHead: 'layout(location=0) in vec3 aPosition; layout(location=1) in vec2 aSlope; layout(location=4) in vec4 aColor;',
      vertex: `vPoint = aPosition; vPaint = aColor.rgb * aColor.rgb; vKind = int(aColor.a + 0.5);
        if (vKind == ${Material.Smoke}) vPoint.x += 0.12 * sin(uTime.x * 1.5 - vPoint.y * 4.0) * max(0.0, vPoint.y - 1.1);
        if (vKind == ${Material.Train}) {
          float a = uTime.x * 0.42 + vPoint.z, t = 2.32 + vPoint.x;
          float west = max(0.0, -cos(a)), high = west * west * west * west;
          vPoint.xz = vec2(t * cos(a) - 1.06 * high * west, t * 0.8233 * sin(a));
          vPoint.y += 0.462 * high;
        }
        vec3 world = vPoint;
        if (vKind == ${Material.Plaster}) world.y = max(0.0, world.y);
        rel = world * ${scale.toFixed(4)} - uCam.xyz;
        prevRel = rel + uCamDelta.xyz; normal = vec3(aSlope.x, 1.0, aSlope.y);`,
      surface: `
        vec3 face = normalize(cross(dFdx(vRel), dFdy(vRel)));
        s.normal = vKind == ${Material.Plaster} || vKind == ${Material.Snow} ? normalize(vNormal) : face;
        vec2 p = vPoint.xz; float grain = hash31(floor(vPoint * 106.0));
        s.albedo = vPaint * (0.94 + grain * 0.12);
        if (vKind == ${Material.Sea} || (vKind == ${Material.Plaster} && vPoint.y < 0.0)) {
          float below = vKind == ${Material.Sea} ? 1.0 : -vPoint.y;
          vec2 q = p * 5.8;
          float fringe = 1.0 - smoothstep(0.012, 0.046, below + grain * 0.015);
          s.albedo = mix(vec3(0.12, 0.62, 0.49), vec3(0.009, 0.104, 0.175), smoothstep(0.0, 0.69, below));
          s.albedo = mix(s.albedo, vec3(0.88, 0.96, 0.81), fringe);
          float brush = fbm2(q);
          s.albedo *= 0.7 + 0.41 * brush + 0.32 * vnoise(p * 1.7);
          s.normal = normalize(vec3(0.2 * (brush - fbm2(q + vec2(0.6, 0.0))), 1.0, 0.3 * (brush - fbm2(q + vec2(0.0, 0.55)))));
          s.rough = 0.15 + brush * 0.14;
          vec2 ring = p - vec2(-5.6, 5.45);
          float tea = 1.0 - smoothstep(0.008, 0.047, abs(length(ring) - 0.75 + 0.014 * grain));
          s.albedo = mix(s.albedo, vec3(0.16, 0.055, 0.023), tea * vnoise(p * 6.0));
        } else if (vKind == ${Material.Wood}) {
          vec2 q = abs(p.x) > 9.28 && abs(p.x) < 9.68 && abs(p.y) < 7.3 ? p.yx : p;
          float knot = vnoise(q * vec2(0.67, 2.6)), cut = q.y * 48.0 + knot * 5.0;
          s.albedo *= 0.78 + 0.13 * cos(cut) + 0.15 * cos(cut * 3.2) + 0.32 * knot;
          if (vPoint.y < -0.34) s.albedo *= (0.08 + 0.37 * exp(-0.02 * dot(p,p))) * smoothstep(0.0, 0.014, abs(fract(p.y / 1.9) - 0.5));
          s.rough = 0.46;
        } else if (vKind == ${Material.Brass}) { s.param = 0.77; s.rough = 0.29; }
        else if (vKind == ${Material.Light}) { s.model = MODEL_GLOW; s.param = 0.13 + 0.055 * sin(uTime.x * 3.0 + p.x * 16.0); }
        else if (vKind == ${Material.Beacon}) {
          s.model = MODEL_GLOW; s.param = 0.05 + 0.6 * pow(max(cos(uTime.x * 0.7854), 0.0), 14.0);
        } else if (vKind == ${Material.Wool}) { s.albedo *= 1.3; s.rough = 0.91; }
        else if (vKind == ${Material.Felt} || vKind == ${Material.Plaster} || vKind == ${Material.Snow}) {
          float flock = fbm2(p * 6.0);
          s.albedo *= 0.68 + 0.44 * flock + 0.20 * grain; s.rough = 0.97;
          if (vKind != ${Material.Felt}) {
            float y = vPoint.y, bristle = vnoise(vec2(p.x - p.y * 0.4, p.y) * vec2(14.0, 77.0));
            s.normal = normalize(s.normal + vec3(bristle - 0.5, grain - 0.4, flock - 0.5) * 0.15);
            s.albedo = mix(s.albedo, vec3(0.77, 0.5, 0.26) * (0.81 + 0.27 * bristle), 1.0 - smoothstep(0.067, 0.14, y));
            if (abs(y - 0.081) < 0.012) s.albedo *= 0.62;
          }
        }
        s.albedo *= 1.0 - 0.35 * smoothstep(4.0, 12.0, length(p));`,
    });
    this.drop = r.g.ownPrograms(this.first);
  }
  private dots: Tex[] = [];
  dispose() {
    const { g } = this.r;
    g.freeMesh(this.mesh); g.freeMesh(this.pins); g.freeMesh(this.wool);
    g.freeTexture(this.sky.tex);
    for (const t of this.dots) g.freeTexture(t);
  }
  async build(small: boolean, stop?: AbortSignal) {
    // The stages may have asked for a hundred programs after the garage opened. Only wait for ours.
    const { r, sky } = this, { g } = r, made = model(small, this.scale !== 1), ready = g.finishPrograms(undefined, g.asked, this.first);
    let start = performance.now(), part = made.next();
    while (!part.done) {
      if (performance.now() - start > 4) { await (globalThis.scheduler?.yield?.() ?? new Promise(resolve => setTimeout(resolve, 0))); start = performance.now(); }
      if (stop?.aborted) { await ready; throw stop.reason; }
      part = made.next();
    }
    await ready; stop?.throwIfAborted();
    this.mesh = part.value.mesh(g); sky.paint(this.lamp, AIR, [-0.72, 0.58, -0.38]);
    const dot = (format: 'r32f' | 'rgba8', data: ArrayBufferView) => { const t = g.texture({ width: 1, height: 1, format, filter: 'nearest' }); this.dots.push(t); g.upload(t, data); return t; };
    const ground = dot('r32f', new Float32Array([0])), black = dot('rgba8', new Uint8Array(4)), white = dot('rgba8', new Uint8Array([255, 128, 255, 128]));
    const maps = { size: 1, bounds: [-15, -15, 1 / 30, 1 / 30], wide: [0, 0, 0, 0], far: white, bind: (p: Program) => { p.t('uGroundMap', ground).t('uCanopyMap', black).t('uOpen', white); } } as unknown as WorldMaps;
    const reflect = r.onReflect;
    this.guest = { indoors: true, air: AIR, sky, things: [this], veils: [], terrain: null, maps, soil: { back: [0.18, 0.155, 0.12], open: 0.86 }, snowLine: 1e9, glass: null, marks: null, behind: null, probeAt: [0, 2.1, 0], lens: small ? null : { focus: 35, fstop: 0.32 }, stops: 0, film: 'none', motionBlur: 0, rayTracing: false, onReflect: p => { reflect?.(p); p.f('uDustOn', 0); } };
    return this.guest;
  }
  draw(pass: 'g' | 'shadow' | 'probe', index: number) {
    if (pass === 'probe' || pass === 'shadow' && this.scale === 1 && (index > 1 || !index && this.camera.pos[1] > 13)) return;
    this.surface[pass].use(); this.r.g.cull('none'); this.r.g.draw(this.mesh); if (this.pins) this.r.g.draw(this.pins); if (this.wool) this.r.g.draw(this.wool);
  }
  private dt = 0;
  private render = () => this.r.render(this.dt);
  show(page: Visit, dt: number) {
    if (!this.guest) return false;
    const { r, camera } = this, { g } = r, newWeek = this.last !== page.spots, changed = page.focus !== this.spot;
    if (newWeek) { g.freeMesh(this.pins); this.pins = weekend(page).mesh(g); this.last = page.spots; }
    if (changed) {
      this.spot = page.focus; g.freeMesh(this.wool);
      this.wool = this.spot && (this.spot.land !== 'village' || page.car) ? journey(this.spot, page.car).mesh(g) : undefined;
    }
    if (camera.move(r.view, page, dt) || newWeek || changed) page.project(camera);
    if (this.guest.lens) this.guest.lens.focus = camera.focus;
    this.dt = dt; r.visit(this.guest, this.render);
    return true;
  }
}
