import type { AirLook } from './places.ts';
import type { Car } from './car.ts';
import { christmas } from '../shared/prizes.ts';
import { ATTR, type Mesh, type Program, type Tex } from './gl.ts';
import type { WorldMaps } from './maps.ts';
import type { Drawable, Guest, Renderer } from './renderer.ts';
import { Sky } from './sky.ts';
import { bindShadow, compileSurface, type SurfacePrograms } from './surface.ts';

/**
 * The garage: a dark hall with a grid of lights over the car. Everything in it is made of a few lines of GLSL, so it is there as soon as the
 * car is, whatever the scenery outside is doing.
 */
const X = 11.5, Z = 12.5, H = 6.6;
/** somebody has put up the fairy lights */
const FESTIVE = christmas(new Date()) > 0;

/** What the walls and the ceiling send out. The room that is drawn and the room that the car mirrors are the same lines. */
const ROOM_GLSL = `
const vec3 ROOM = vec3(${X.toFixed(1)}, ${H.toFixed(1)}, ${Z.toFixed(1)}); const vec3 AMBER = vec3(1.0, 0.50, 0.02);
float roomHash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float slab(vec2 p, vec2 size, float soft) { vec2 q = abs(p) - size; return smoothstep(soft, -soft, max(q.x, q.y)); }
/** u along the wall, v up, w = which wall */
vec3 wallAt(float u, float v, float w) {
  float cell = floor(u / 2.5 + 0.5), in01 = u / 2.5 + 0.5 - cell, seam = smoothstep(0.012, 0.004, min(in01, 1.0 - in01)), high = smoothstep(1.02, 1.08, v);
  vec3 c = mix(vec3(0.0105, 0.0115, 0.0130), vec3(0.030, 0.0315, 0.034), high) * (0.9 + 0.2 * roomHash(cell + w * 17.0)) * (1.0 - 0.7 * seam);
  float ribs = 0.93 + 0.07 * cos(v * 41.0); c *= mix(1.0, ribs, high); c *= 1.0 - 0.6 * smoothstep(0.03, 0.0, abs(v - 1.05)); // sheet metal above, a painted plinth below
  float down = ROOM.y - v, off = (in01 - 0.5) * 2.5, cone = exp(-sq2(off / (0.22 + 0.24 * down))) * exp(-down * 0.42) / (0.35 + 0.25 * down); c *= 0.55 + 7.0 * cone + 1.5 * exp(-v * 0.75);
  float h = u - (w == 2.0 ? 5.6 : -5.6), hill = w < 2.0 ? 0.0 : exp(-h * h / 5.2), d = abs(v - 1.75 - 1.5 * hill) / sqrt(1.0 + sq2(0.577 * h * hill)); // a line all the way round, with a crest in front and one behind
  return c + AMBER * (2.6 * smoothstep(0.040, 0.022, d) + 0.055 * exp(-d * 5.0));
}
/** the same wall with strings of coloured bulbs, hung from panel to panel; each of them breathes in its own time */
vec3 dressedWall(float u, float v, float w, float now) {
  const float APART = 0.27; vec3 c = wallAt(u, v, w); if (!${FESTIVE} || abs(v - 4.4) > 1.4) return c;
  float n = floor(u / APART + 0.5), a = fract(u / 2.5 + 0.5) * 2.0 - 1.0; c *= 1.0 - 0.75 * smoothstep(0.015, 0.007, abs(v - 4.10 - 0.62 * a * a) / sqrt(1.0 + a * a)); // the wire
  for (int i = -2; i <= 2; i++) {
    float k = n + float(i), at = k * APART, t = fract(at / 2.5 + 0.5) * 2.0 - 1.0, id = k + w * 101.0, own = roomHash(id), kind = mod(k + w, 5.0); vec2 q = vec2(u - at, v - 4.05 - 0.62 * t * t);
    vec3 tint = kind < 0.5 ? vec3(1.0, 0.045, 0.02) : kind < 1.5 ? vec3(1.0, 0.50, 0.05) : kind < 2.5 ? vec3(0.03, 0.72, 0.09) : kind < 3.5 ? vec3(0.05, 0.20, 1.0) : vec3(1.0, 0.09, 0.42);
    float d = length(q * vec2(1.0, 0.8)), lit = 0.74 + 0.26 * sin(now * (1.0 + 1.3 * own) + 43.0 * own); c += tint * lit * (7.0 * smoothstep(0.052, 0.034, d) + 0.24 * exp(-d * 8.0));
  }
  return c;
}
vec3 ceilingAt(vec2 p) {
  float beam = smoothstep(0.17, 0.13, abs(fract(p.y / 2.5 + 0.5) - 0.5) * 2.5); vec3 c = mix(vec3(0.0055, 0.006, 0.0068), vec3(0.013, 0.0135, 0.014), beam);
  float k = clamp(floor(p.x / 0.95 + 0.5), -3.0, 3.0); vec2 q = vec2(p.x - k * 0.95, p.y); return c + vec3(1.0, 0.975, 0.93) * 24.0 * slab(q, vec2(0.10, 2.7), 0.02);
}
`.replace(/sq2\(/g, 'roomSq(').replace('float roomHash', 'float roomSq(float x) { return x * x; }\nfloat roomHash');

/** the same room from its middle, for the light on the car and what its paint mirrors; four long lamps are added there that nobody sees directly */
const SEEN_GLSL = `${ROOM_GLSL}
vec3 seen(vec3 d) {
  vec3 eye = vec3(0.0, 0.9, 0.0), far = (step(0.0, d) * 2.0 - 1.0) * vec3(ROOM.x, 0.0, ROOM.z); vec3 t = vec3(abs(d.x) > 1e-5 ? (far.x - eye.x) / d.x : 1e9, abs(d.y) > 1e-5 ? ((d.y > 0.0 ? ROOM.y : 0.0) - eye.y) / d.y : 1e9, abs(d.z) > 1e-5 ? (far.z - eye.z) / d.z : 1e9);
  float s = min(t.x, min(t.y, t.z)); vec3 p = eye + d * s; if (s == t.y) return d.y > 0.0 ? ceilingAt(p.xz) : vec3(0.21, 0.205, 0.195) * exp(-dot(p.xz, p.xz) / 46.0);
  vec3 at = s == t.x ? vec3(p.z, p.y, d.x > 0.0 ? 0.0 : 1.0) : vec3(p.x, p.y, d.z > 0.0 ? 2.0 : 3.0), c = dressedWall(at.x, at.y, at.z, 0.0);
  if (s == t.x) c += vec3(0.93, 0.97, 1.0) * 8.0 * slab(vec2(p.z, p.y - 3.5), vec2(7.0, 0.62), 0.22); else c += vec3(1.0, 0.96, 0.9) * 5.0 * slab(vec2(p.x, p.y - 3.3), vec2(4.2, 0.5), 0.22);
  return c + vec3(0.30, 0.295, 0.285) * smoothstep(3.4, 1.2, p.y); // upright metal mirrors what is behind the camera: not only darkness
}
`;

const FLOOR = `
    vec2 q = vWorld.xz, a = abs(q); float big = fbm2(q * 0.42 + 3.0), fine = fbm2(q * 2.7 + 11.0), grit = vnoise(q * 46.0);
    vec3 c = mix(vec3(0.044, 0.045, 0.047), vec3(0.080, 0.079, 0.077), big) * (0.86 + 0.28 * fine) * (0.95 + 0.10 * grit); float rough = 0.05 + 0.11 * big * big + 0.09 * fine * fine;
    vec2 j = abs(fract(q / 3.4) - 0.5) * 3.4; float joint = smoothstep(0.016, 0.006, 1.7 - max(j.x, j.y)); c *= 1.0 - 0.62 * joint; rough = mix(rough, 0.8, joint);
    float tread = exp(-sq((a.x - 0.77) / 0.10)) * smoothstep(1.2, 2.2, a.y) * smoothstep(0.35, 0.7, vnoise(vec2(q.x * 9.0, q.y * 0.9))) * 0.5; c *= 1.0 - 0.45 * tread; rough = mix(rough, 0.5, tread * 0.6);
    const vec2 bay = vec2(1.62, 3.05); float edge = max(smoothstep(0.055, 0.045, abs(a.x - bay.x)) * step(a.y, bay.y + 0.05) * step(bay.y - 0.9, a.y), smoothstep(0.055, 0.045, abs(a.y - bay.y)) * step(a.x, bay.x + 0.05) * step(bay.x - 0.9, a.x));
    float worn = edge * smoothstep(0.20, 0.42, fine * 0.7 + grit * 0.3 + 0.10); c = mix(c, vec3(0.80, 0.42, 0.012), worn); rough = mix(rough, 0.34, worn);
    float pool = mix(0.10, 1.0, exp(-pow(length(q * vec2(1.0, 0.9)) / 8.6, 2.4))); s.albedo = c * pool; s.rough = rough;
    vec2 wave = vec2(vnoise(q * 1.7) - vnoise(q * 1.7 + vec2(0.35, 0.0)), vnoise(q * 1.7) - vnoise(q * 1.7 + vec2(0.0, 0.35))); s.normal = normalize(vec3(wave.x * 0.010, 1.0, wave.y * 0.010));`;

const surface = {
  name: 'hall', varyings: ['vec3 vWorld', 'flat int vSide'], passes: ['g', 'probe'] as ('g' | 'probe')[],
  vertexHead: 'layout(location = 0) in vec4 aPosition;',
  vertex: `vWorld = aPosition.xyz; vSide = int(aPosition.w + 0.5); rel = aPosition.xyz - uCam.xyz; prevRel = rel + uCamDelta.xyz; normal = vSide == 0 ? vec3(0.0, 1.0, 0.0) : vSide == 1 ? vec3(0.0, -1.0, 0.0) : vSide < 4 ? vec3(vSide == 2 ? -1.0 : 1.0, 0.0, 0.0) : vec3(0.0, 0.0, vSide == 4 ? -1.0 : 1.0);`,
  surfaceHead: ROOM_GLSL,
  surface: `
  if (vSide == 0) {${FLOOR}
  } else {
    float along = vSide < 4 ? vWorld.z : vWorld.x, wall = float(vSide - 2); vec3 c = vSide == 1 ? ceilingAt(vWorld.xz) : dressedWall(along, vWorld.y, wall, uTime.x); float top = max3(c); s.model = MODEL_GLOW;
#ifdef PASS_PROBE
    s.param = 1.0; s.albedo = c / 64.0;
#else
    s.param = top > 4.0 ? 0.5 : top > 1.0 ? 0.0625 : 0.015625; s.albedo = c / (s.param * 64.0); // few steps of brightness, each of them exact, so that dark walls show no bands
#endif
  }`,
};

const AIR: AirLook = {
  sky: '', sunSide: null, skyGain: 1, sunGain: 0.9, sun: [1.06, 1, 0.92], sunSize: 3.2, fog: { density: 0, falloff: 0.01, haze: 0, tint: [1, 1, 1], extinction: [1, 1, 1], g: 0, sun: 0, banks: 0 },
  wet: 0, rain: 0, snow: 0, wind: 0, exposure: 0.92, adapt: 0, grade: { contrast: 1.34, saturation: 1.06, lift: [0, 0, 0], gain: [1, 1, 1], warmth: 0.01 }, lamps: 0, local: [0.9, 0.9],
};

export class Hall implements Drawable {
  private mesh: Mesh; private prog: SurfacePrograms; private ground: Tex; private black: Tex; private white: Tex; private sky: Sky; private painter: Program; /** everything the garage needs is among this many programs */ readonly programs: number; private guest: Partial<Guest> | null = null;
  constructor(private r: Renderer, private car: Car) {
    const g = r.g, v: number[] = [], idx: number[] = [], wall = (side: number, ...c: number[][]) => { const n = v.length / 4; for (const p of c) v.push(...p, side); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    wall(0, [-X, 0, -Z], [-X, 0, Z], [X, 0, Z], [X, 0, -Z]); wall(1, [-X, H, -Z], [X, H, -Z], [X, H, Z], [-X, H, Z]); wall(2, [X, 0, -Z], [X, 0, Z], [X, H, Z], [X, H, -Z]); wall(3, [-X, 0, -Z], [-X, H, -Z], [-X, H, Z], [-X, 0, Z]); wall(4, [-X, 0, Z], [-X, H, Z], [X, H, Z], [X, 0, Z]); wall(5, [-X, 0, -Z], [X, 0, -Z], [X, H, -Z], [-X, H, -Z]);
    this.mesh = g.mesh({ data: [{ bytes: new Float32Array(v), stride: 16, attributes: [{ name: 'position', loc: ATTR.position, size: 4, type: 'f32', offset: 0 }] }], index: new Uint16Array(idx) });
    this.prog = compileSurface(g, surface); this.sky = new Sky(g); this.painter = this.sky.painter('hall:room', SEEN_GLSL); this.programs = g.asked; const dot = (format: 'r32f' | 'rgba8', data: ArrayBufferView) => { const t = g.texture({ width: 1, height: 1, format, filter: 'nearest' }); g.upload(t, data); return t; };
    this.ground = dot('r32f', new Float32Array([0])); this.black = dot('rgba8', new Uint8Array(4)); this.white = dot('rgba8', new Uint8Array([255, 128, 255, 128]));
  }
  draw(pass: 'g' | 'shadow' | 'probe', _index: number) {
    if (pass === 'shadow') return; const p = this.prog[pass].use(), g = this.r.g; if (pass === 'probe') bindShadow(g, p, this.r.shadows.target.depth); g.cull('none'); g.draw(this.mesh);
  }
  /** once the programs are ready: light the lamps */
  open() {
    if (this.guest) return; const { r, car, sky, white } = this, reflect = r.onReflect; sky.paint(this.painter, AIR, [-0.42, 0.82, -0.39]);
    const maps = { size: 1, bounds: [-X, -Z, 0.5 / X, 0.5 / Z], wide: [0, 0, 0, 0], far: white, bind: (p: Program) => { p.t('uGroundMap', this.ground).t('uCanopyMap', this.black).t('uOpen', white); } } as unknown as WorldMaps;
    this.guest = { indoors: true, air: AIR, sky, things: [this, car], veils: [car.glass], terrain: null, maps, soil: { back: [0.17, 0.168, 0.162], open: 0.8 }, snowLine: 1e9, glass: null, marks: null, behind: null, probeAt: [0, 0.9, 0], lens: null, stops: 0, film: 'none', motionBlur: 0, rayTracing: true, onReflect: p => { reflect?.(p); p.f('uDustOn', 0); } };
  }
  get ready() { return !!this.guest; }
  show(work: () => void) { if (this.guest) this.r.visit(this.guest, work); }
}
