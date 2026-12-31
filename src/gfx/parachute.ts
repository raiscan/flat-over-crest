/**
 * What stops a top fuel machine: a parachute on a long rope. It is one round of cloth that the shader throws out, opens, shakes and in the end lets sink to the ground.
 * Four of them, painted by the shader too: the last page of a film, a beach ball, the biggest pair of pants on the washing line, and a fried egg.
 */
import { DRAGSTERS, isDragster, type CarId, type SceneFrame, type Vec3, type VehicleState } from '../contracts.ts';
import { lerp, smoothstep } from '../shared/mathx.ts';
import { CORDS } from '../shared/topfuel.ts';
import { ATTR, type Mesh, type Tex } from './gl.ts';
import { rotate } from './mat.ts';
import type { Renderer } from './renderer.ts';
import { compileSurface, type SurfacePrograms } from './surface.ts';

/** metres: half its width, the rope, the lines from the rope to the hem, how deep it hangs open. The two lanes are 6.4 m apart, and each needs room for one */
const WIDE = 2.45, ROPE = 5.2, LINES = 4.4, DEEP = 1.5;
/** as far behind the machine as the middle of the cloth */
const BEHIND = ROPE + 4.3;
/** points round it and from the crown to the hem */
const ROUND = 96, RINGS = 18;
const CARD = 512;

const surface = {
  name: 'parachute', varyings: ['vec4 vCloth'], passes: ['g'] as 'g'[], twoSided: true,
  vertexHead: `layout(location=0) in vec4 aPosition; /* the way round, crown to hem or along the line, what it is: 0 cloth, 1 line, 2 rope; which edge of the line */
uniform vec4 uHook[2], uTail[2]; uniform vec2 uAir[2]; uniform int uKind; /* now and in the picture before: where the rope is tied on and how far it is open, which way it hangs and how much wind there is, seconds */
float past_(vec2 d, vec2 p, vec2 q) { vec2 e = q - p; return (p.x * e.y - p.y * e.x) / (d.x * e.y - d.y * e.x); }
/** how far it is from the middle to the hem, in this direction */
float hem(float a) {
  if (uKind == 3) return 0.92 + 0.05 * sin(a * 3.0 + 0.6) + 0.035 * sin(a * 5.0 + 2.0); if (uKind != 2) return 1.0;
  vec2 d = vec2(abs(cos(a)), sin(a)); const vec2 A = vec2(0.0, 0.76), B = vec2(0.74, 0.76), C = vec2(1.0, -0.66), D = vec2(0.27, -0.84), E = vec2(0.0, -0.24); // waist, hip, one leg
  if (d.x * B.y - d.y * B.x <= 0.0) return past_(d, A, B); if (d.x * C.y - d.y * C.x <= 0.0) return past_(d, B, C); if (d.x * D.y - d.y * D.x <= 0.0) return past_(d, C, D); return past_(d, D, E);
}
/** a point of the cloth: metres to the right, up and back, from where the rope is tied on */
vec3 cloth(float a, float v, int k) {
  float open = uHook[k].w, wind = uTail[k].w, t = uAir[k].x, big = smoothstep(0.10, 1.0, open), gone = smoothstep(0.0, 0.22, open), phi = v * 1.65;
  float shake = (sin(a * 3.0 + t * 9.0) * 0.5 + sin(a * 5.0 - t * 13.0) * 0.3 + sin(a * 16.0 + t * 23.0) * 0.2) * wind, seam = abs(sin(a * 8.0)), round_ = hem(a) * sin(phi) / 0.9969;
  float r = mix(0.05 + (0.10 + 0.06 * sin(a * 4.0 + t * 17.0)) * v, ${WIDE.toFixed(3)} * round_ * (1.0 + 0.03 * (1.0 - seam) * v) * (1.0 + 0.03 * sin(t * 8.3) * wind), big);
  float z = gone * (${ROPE.toFixed(3)} + mix(${LINES.toFixed(3)}, ${Math.sqrt(LINES * LINES - WIDE * WIDE).toFixed(3)}, big)) + mix(2.2 * (1.0 - v), ${DEEP.toFixed(3)} * (cos(phi) + 0.079) * mix(0.25, 1.0, wind), big) + v * v * v * (0.08 * shake - 0.15 * seam * big);
  if (uKind == 3) z -= 0.62 * sqrt(max(0.0, 1.0 - sq(round_ / 0.37))) * big; // the yolk
  return vec3(r * cos(a), r * sin(a) * mix(0.14, 1.0, wind), z);
}
vec3 put(vec3 p, int k) {
  vec3 T = uTail[k].xyz, X = normalize(vec3(T.z, 0.0, -T.x)), w = uHook[k].xyz + X * p.x + cross(T, X) * p.y + T * p.z; w.y = max(w.y, 0.05 + 0.05 * sin(p.x * 5.0 + p.z * 3.0)); return w;
}
vec3 spot(vec4 at, int k, vec3 eye) {
  if (at.z < 0.5) return put(cloth(at.x, at.y, k), k);
  vec3 knot = vec3(0.0, 0.0, ${ROPE.toFixed(3)} * smoothstep(0.0, 0.22, uHook[k].w)), a = put(at.z < 1.5 ? knot : vec3(0.0), k), b = put(at.z < 1.5 ? cloth(at.x, 1.0, k) : knot, k), p = mix(a, b, at.y), see = p - eye;
  p.y = max(p.y + (at.z < 1.5 ? 0.0 : 0.05 * sin(at.y * 9.0 - uAir[k].x * 21.0) * uTail[k].w * at.y), 0.04);
  return p + normalize(cross(see, b - a) + 1e-5) * at.w * max(at.z < 1.5 ? 0.009 : 0.022, length(see) * 0.0007); // never thinner than the picture can show
}`,
  vertex: `
  rel = spot(aPosition, 0, uCam.xyz) - uCam.xyz; prevRel = spot(aPosition, 1, uCam.xyz) - uCam.xyz + uCamDelta.xyz; normal = -normalize(rel); float a = aPosition.x, v = aPosition.y;
  if (aPosition.z < 0.5) { vec3 p = put(cloth(a, v, 0), 0); normal = normalize(cross(put(cloth(a, v + 0.03, 0), 0) - p, put(cloth(a + 0.03, v, 0), 0) - p) + 1e-6); }
  vCloth = vec4(vec2(cos(a), sin(a)) * hem(a) * sin(v * 1.65) / 0.9969, v, aPosition.z);`,
  surfaceHead: `uniform sampler2D uCard; uniform int uKind; float ramp(float x, float wide) { return clamp(x / wide + 0.5, 0.0, 1.0); }`,
  surface: `
  vec2 q = vCloth.xy; if (!s.front) q.x = -q.x; if (dot(s.geo, s.rel) > 0.0) s.geo = -s.geo; s.normal = s.geo; // it reads the right way round from both sides
  float r = length(q), a = r > 1e-3 ? atan(q.y, q.x) / (2.0 * PI) + 0.5 : 0.0, wide = fwidth(q.x) + fwidth(q.y) + 1e-4, across = wide / max(r * 2.0 * PI, 0.05); s.rough = 0.72;
  if (vCloth.w > 0.5) { s.albedo = vec3(0.58, 0.54, 0.45); s.rough = 0.8; return; }
  s.model = MODEL_LEAF; s.param = 0.55; float seam = 1.0 - ramp(abs(fract(a * 16.0) - 0.5) / 16.0 * r * 2.0 * PI - 0.010, wide), weave = 0.93 + 0.10 * vnoise(q * 21.0); vec3 white = vec3(0.80, 0.77, 0.70);
  if (uKind == 0) { // the last page
    float ink = texture(uCard, vec2(q.x, -q.y) / 1.24 + 0.5).r, stripe = ramp((abs(fract(a * 8.0) - 0.5) - 0.25) / 8.0, across), card = 1.0 - ramp(r - 0.70, wide), line = max(1.0 - ramp(abs(r - 0.655) - 0.012, wide), 1.0 - ramp(abs(r - 0.615) - 0.004, wide));
    s.albedo = mix(vec3(0.62, 0.030, 0.022), white, stripe) * (1.0 - 0.3 * seam); s.albedo = mix(s.albedo, white, card); s.albedo = mix(s.albedo, vec3(0.016, 0.015, 0.018), max(line * card, r < 0.60 ? ink : 0.0));
  } else if (uKind == 1) { // what the sea took away last summer
    int k = int(floor(a * 6.0)) % 6; vec3 tone = k == 0 ? vec3(0.72, 0.032, 0.022) : k == 2 ? vec3(0.85, 0.50, 0.012) : k == 4 ? vec3(0.012, 0.16, 0.56) : white; s.albedo = mix(tone, white, 1.0 - ramp(r - 0.17, wide)) * (1.0 - 0.25 * seam); s.rough = 0.45;
  } else if (uKind == 2) { // one size fits the shed
    vec2 g = q * vec2(4.6, 4.0); g.x += 0.5 * mod(floor(g.y), 2.0); float spot = 1.0 - ramp(length((fract(g) - 0.5) / vec2(1.15, 1.0)) - 0.27, wide * 4.3), band = ramp(q.y - 0.61, wide), leg = ramp(-0.665 - q.y - 0.10 * abs(q.x) + 0.10, wide), sewn = 1.0 - ramp(abs(q.x) - 0.007, wide);
    s.albedo = mix(white, vec3(0.70, 0.035, 0.05), spot); s.albedo *= 1.0 - 0.35 * sewn; s.albedo = mix(s.albedo, vec3(0.03, 0.12, 0.42) * (0.75 + 0.35 * sin(q.x * 190.0) * (1.0 - smoothstep(0.008, 0.02, wide))), max(band, leg));
  } else { // sunny side towards the machine
    float yolk = 1.0 - ramp(r - 0.37, wide), rim = smoothstep(0.80, 0.97, vCloth.z + 0.05 * vnoise(q * 9.0)); s.albedo = mix(mix(vec3(0.82, 0.81, 0.77), vec3(0.36, 0.17, 0.05), rim * 0.8), vec3(0.90, 0.40, 0.012) * (0.86 + 0.5 * q.y - 0.55 * smoothstep(0.24, 0.40, r) * (0.5 - q.y)), yolk);
    vec2 shine = (q - vec2(-0.13, 0.15)) * mat2(0.8, 0.6, -0.6, 0.8); s.albedo = mix(s.albedo, vec3(0.88), 0.85 * (1.0 - smoothstep(0.045, 0.075, length(shine * vec2(0.55, 1.0))))); s.rough = mix(0.5, 0.2, yolk);
  }
  s.albedo *= weave;`,
};

/** One of them: what the shader wants to know, now and in the picture before. */
class Chute {
  readonly hook = new Float32Array(8); readonly tail = new Float32Array([0, 0, 1, 1, 0, 0, 1, 1]); readonly air = new Float32Array(4); kind = 0; out = false;
}

export class Parachutes {
  private readonly programs: SurfacePrograms; private readonly lanes = [new Chute(), new Chute()]; private mesh?: Mesh; private card?: Tex; private readonly at: Vec3 = [0, 0, 0];
  constructor(private readonly r: Renderer) { this.programs = compileSurface(r.g, surface); }

  load() {
    this.unload(); const { g } = this.r, v: number[] = [], ix: number[] = [], strip = (n: number, a: number, what: number) => { const o = v.length / 4; for (let i = 0; i <= n; i++) v.push(a, i / n, what, -1, a, i / n, what, 1); for (let i = 0; i < n; i++) { const k = o + i * 2; ix.push(k, k + 1, k + 3, k, k + 3, k + 2); } };
    for (let j = 0; j < RINGS; j++) for (let i = 0; i <= ROUND; i++) v.push(i / ROUND * Math.PI * 2, .015 + .985 * j / (RINGS - 1), 0, 0);
    for (let j = 0; j < RINGS - 1; j++) for (let i = 0; i < ROUND; i++) { const o = j * (ROUND + 1) + i, u = o + ROUND + 1; ix.push(o, u, u + 1, o, u + 1, o + 1); }
    for (let i = 0; i < 16; i++) strip(2, (i + .5) / 16 * Math.PI * 2, 1); strip(12, 0, 2);
    this.mesh = g.mesh({ data: [{ bytes: new Float32Array(v), stride: 16, attributes: [{ name: 'position', loc: ATTR.position, size: 4, type: 'f32', offset: 0 }] }], index: new Uint16Array(ix) });
    const page = new OffscreenCanvas(CARD, CARD), c = page.getContext('2d')!; c.fillStyle = '#000'; c.fillRect(0, 0, CARD, CARD); c.fillStyle = '#fff'; c.textAlign = 'center';
    for (const [text, size, y] of [['The', 150, 205], ['End', 215, 385]] as const) { c.font = `italic 700 ${size}px Georgia, "Times New Roman", serif`; c.fillText(text, CARD / 2, y, CARD * .8); }
    const image = page.transferToImageBitmap(); this.card = g.texture({ width: CARD, height: CARD, format: 'srgb8a', filter: 'mip', levels: 0, aniso: 8, name: 'the end' }); g.upload(this.card, image); image.close(); g.mips(this.card);
  }
  update(scene: SceneFrame, time: number) {
    const { car, rival, strip } = scene, fresh = scene.camera.cut;
    this.fly(0, car && strip ? car : null, strip?.car, time, fresh); this.fly(1, rival?.car ?? null, rival?.id, time, fresh || !!rival?.jumped);
  }
  private fly(lane: number, car: VehicleState | null, id: CarId | undefined, time: number, fresh: boolean) {
    const c = this.lanes[lane]!, open = car?.shed?.[2] ?? 0; if (!car || !id || !isDragster(id) || open <= 0) { c.out = false; return; }
    const { hook, tail, air } = c, at = this.at, v = car.vel, fast = Math.hypot(v[0], v[2]); hook.copyWithin(4, 0, 4); tail.copyWithin(4, 0, 4); air[2] = air[0]!; // what was now is before
    c.kind = DRAGSTERS.indexOf(id); rotate(car.quat, CORDS[id], at); for (let k = 0; k < 3; k++) hook[k] = car.pos[k]! + at[k]!; hook[3] = open;
    // It hangs the way the machine has come, and swings a little; without wind it sinks to the ground.
    let x = tail[0]!, z = tail[2]!; if (fast > 2) { x = -v[0] / fast; z = -v[2] / fast; } else if (!c.out) { const q = car.quat; x = 2 * (q[0] * q[2] + q[3] * q[1]); z = 1 - 2 * (q[0] * q[0] + q[1] * q[1]); }
    const wind = smoothstep(3, 21, fast), l = Math.hypot(x, z) || 1, side = (Math.sin(time * 3.1 + lane * 2) * .2 + Math.sin(time * 5.3 + lane) * .1) * wind, up = lerp(.1, WIDE + 1.05, wind) - hook[1]! + Math.sin(time * 4.3 + lane * 3) * .12 * wind;
    const tx = x / l * BEHIND + z / l * side, tz = z / l * BEHIND - x / l * side, n = Math.hypot(tx, up, tz); tail[0] = tx / n; tail[1] = up / n; tail[2] = tz / n; tail[3] = wind; air[0] = time;
    if (!c.out || fresh) { hook.copyWithin(4, 0, 4); tail.copyWithin(4, 0, 4); air[2] = air[0]!; c.out = true; }
  }

  draw() {
    if (!this.mesh || !this.lanes.some(c => c.out)) return; const { g } = this.r, p = this.programs.g.use(); p.t('uCard', this.card!); g.cull('none');
    for (const c of this.lanes) if (c.out) { p.v('uHook', c.hook).v('uTail', c.tail).v('uAir', c.air).i('uKind', c.kind); g.draw(this.mesh); }
    g.cull('back');
  }
  unload() { const { g } = this.r; g.freeTexture(this.card); g.freeMesh(this.mesh); this.mesh = this.card = undefined; for (const c of this.lanes) c.out = false; }
}
