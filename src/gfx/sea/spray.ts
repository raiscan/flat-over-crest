import type { StageData } from '../../contracts.ts';
import { Rng } from '../../shared/rng.ts';
import type { Device, Program, Tex } from '../gl.ts';
import type { Renderer } from '../renderer.ts';
import { FROM_VERTEX, HEAD, VEIL_GLSL, type Veil, type VeilContext } from '../veil.ts';
import type { Sea } from './index.ts';
import { SEA_COMMON } from './shaders.ts';

/** clouds of spray per place where the sea strikes, and per place where the gale carries it over the edge */
const PUFFS = 8;
/** and in the breath of a whale, or what it throws up when it falls back into the sea */
const CLOUD = 120;

/**
 * Where the swell meets rock it goes up in the air. Every place on the shore knows from the same formula as the water when the next crest arrives,
 * so nothing is stored: a cloud's age is the time since that crest. Some waves strike hard, some hardly at all.
 */
const VERTEX = `${HEAD}${FROM_VERTEX}${VEIL_GLSL}${SEA_COMMON}
uniform sampler2D uSpots; /* x, y, z, strength; way out to sea x and z, chance, kind */ uniform vec4 uSpray; /* seconds from crest to crest, how high it goes, wind towards the land in m/s, most distant */
uniform int uBursting; uniform vec4 uBurst[16];
out vec2 vUV; out vec3 vRel; flat out vec4 vCol; flat out vec2 vSeed;
const vec2 CORNER[6] = vec2[6](vec2(-1, -1), vec2(1, -1), vec2(1, 1), vec2(-1, -1), vec2(1, 1), vec2(-1, 1));
#define GONE vec4(-3.0, -3.0, 0.5, 1.0)
void main() {
  bool own = uBursting > 0; int spot = gl_InstanceID / (own ? ${CLOUD} : ${PUFFS}); vec4 a, b; if (own) { a = uBurst[spot]; b = vec4(1.0, 0.0, 1.0, 1.0 + uBurst[spot + 8].x); } else { a = texelFetch(uSpots, ivec2(0, spot), 0); b = texelFetch(uSpots, ivec2(1, spot), 0); } gl_Position = GONE; vUV = vec2(0.0); vRel = vec3(0.0); vCol = vec4(0.0); vSeed = vec2(0.0);
  vec3 rel = a.xyz - uCam.xyz; float far = length(rel); if (far > uSpray.w) return; vec4 r = rnd4(uint(gl_InstanceID) * 7919u + 3u); float kind = b.w, t, size, alpha; vec3 v;
  if (kind > 1.5) {
    vec4 how = uBurst[spot + 8]; float hard = how.y; t = a.w; r = rnd4(uint(gl_InstanceID) * 7919u + uint(how.z * 61.0) * 131u); vec2 go = vec2(cos(r.x * 6.2831853), sin(r.x * 6.2831853)), blown = uWind.xy * uWind.z;
    if (kind < 2.5) { t -= r.y * 0.55; if (t < 0.0) return; float life = 1.5 + 1.1 * r.z; if (t > life) return; float k = (1.0 - exp(-2.3 * t)) / 2.3, g = t / life; v = vec3(go.x * (0.3 + 0.9 * r.w), 0.0, go.y * (0.3 + 0.9 * r.w)) * k + vec3(blown.x, 0.0, blown.y) * 1.5 * t; v.y = (8.0 + 6.5 * r.z) * k - 0.5 * t * t; size = 0.35 + 1.25 * t; alpha = smoothstep(0.0, 0.06, g) * sq(1.0 - g) * 0.42; } // its breath: a pillar of mist that stands for a moment and drifts away
    else { t -= r.w * 0.16; if (t < 0.0) return; float life = (1.2 + 1.5 * r.z) * (0.55 + 0.45 * hard), g = t / life; if (g > 1.0) return; float low = step(0.62, r.y), out_ = mix(2.5 + 3.5 * r.z, 6.5 + 4.5 * r.z, low) * (0.4 + 0.6 * hard), up = mix(7.0 + 6.5 * r.z, 2.5 + 3.0 * r.z, low) * (0.35 + 0.65 * hard), k = (1.0 - exp(-0.7 * t)) / 0.7; // a crown of water, and a wall of foam round it
      v = vec3(go.x, 0.0, go.y) * (out_ * k + 1.6 * hard) + vec3(blown.x, 0.0, blown.y) * 0.7 * t * t; v.y = max(up * k - 4.0 * t * t, -0.6); size = (0.42 + (0.55 + 0.75 * fract(r.y * 7.3)) * t) * (0.5 + 0.7 * hard); alpha = smoothstep(0.0, 0.05, g) * sq(1.0 - g) * 0.72; }
  } else if (kind < 0.5) {
    Shore s = shoreAt(a.xz); float beat = beats(s, a.xz, uBeat).x, wave = floor(-beat / 6.2831853), q = since(beat); vec2 luck = rnd2(uint(int(wave) + 4096) * 131u + uint(spot) * 17u); if (luck.x > b.z) return;
    float hard = a.w * (0.45 + 0.55 * luck.y) * uSpray.y; t = q * uSpray.x - r.x * 0.45; if (t < 0.0) return; float life = 0.9 + 0.16 * hard + 0.5 * r.y; if (t > life) return;
    float up = sqrt(19.6 * hard) * (0.55 + 0.45 * r.z), drag = 0.5; vec2 side = vec2(-b.y, b.x) * (r.w - 0.5) * (2.0 + up * 0.45); float k = (1.0 - exp(-drag * t)) / drag; // water thrown up spreads, slows down and falls back
    v = vec3(b.x * (0.6 + 1.2 * r.y) + side.x, 0.0, b.y * (0.6 + 1.2 * r.y) + side.y) * k; v += vec3(uWind.x, 0.0, uWind.y) * uWind.z * 1.6 * t * t; v.y = up * k - 4.9 * t * t * 0.72;
    size = 0.7 + 0.30 * hard * 0.5 + (1.3 + 0.22 * hard) * t; float g = t / life; alpha = smoothstep(0.0, 0.10, g) * sq(1.0 - g) * (0.62 + 0.3 * luck.y);
  } else {
    float each = 3.4 + 1.6 * r.y, turn = uTime.x / each + r.x, age = fract(turn), gust = smoothstep(0.35, 0.95, vnoise(vec2(uTime.x * 0.33 - dot(a.xz, vec2(0.012)), 7.7))); t = age * each; vec2 again = rnd2(uint(int(floor(turn)) + 9) * 97u + uint(gl_InstanceID)); // the gale tears it from the waves and drives it up the cliff and over the road
    v = vec3(-b.x, 0.0, -b.y) * (uSpray.z * t - 9.0) + vec3(-b.y, 0.0, b.x) * (again.x - 0.5) * 17.0; v.y = -3.5 + 6.5 * smoothstep(0.0, 1.2, t) + 1.2 * again.y - 0.5 * t; size = 2.6 + 1.9 * t; alpha = 0.095 * a.w * gust * smoothstep(0.0, 0.25, age) * smoothstep(1.0, 0.5, age);
  }
  if (alpha < 0.004) return; rel += v; float d = length(rel); alpha *= smoothstep(uSpray.w, uSpray.w * 0.8, far) * smoothstep(1.5, 7.0, d); if (alpha < 0.004) return;
  vec2 c = CORNER[gl_VertexID]; float w = r.w * 6.28 + (r.z - 0.5) * t, cw = cos(w), sw = sin(w); vec2 e = vec2(c.x * cw - c.y * sw, c.x * sw + c.y * cw) * size; vec3 right = vec3(uViewM[0][0], uViewM[1][0], uViewM[2][0]), up = vec3(uViewM[0][1], uViewM[1][1], uViewM[2][1]);
  vec3 pos = rel + right * e.x + up * e.y * (kind < 0.5 || own ? 1.15 : 0.7); gl_Position = uVP * vec4(pos, 1.0); vUV = c; vRel = pos; vSeed = r.xy * 7.0 + vec2(0.0, t * 0.05); vCol = vec4(speckLight(rel, r.x, 0.55) * vec3(0.93, 0.95, 0.96), alpha);
}`;
const FRAGMENT = `${HEAD}${VEIL_GLSL}
in vec2 vUV; in vec3 vRel; flat in vec4 vCol; flat in vec2 vSeed; layout(location = 0) out vec4 o;
void main() {
  float r = length(vUV); if (r > 1.0) discard; vec2 p = vUV * 1.9 + vSeed; float n = vnoise(p * 2.3) * 0.5 + vnoise(p * 5.1) * 0.3 + vnoise(p * 12.7) * 0.2; // torn, with drops at its rim
  float a = vCol.a * smoothstep(0.10, 0.62, (1.0 - r * r) * 0.9 + n - 0.62) * inFront(gl_FragCoord.xy, 1.0 / gl_FragCoord.w, 0.9); if (a < 0.004) discard; o = inAir(vCol.rgb, a, vRel);
}`;

const MADE: { p: Program | null } = { p: null };
export function sprayProgram(g: Device) { return MADE.p ??= g.program('sea:spray', VERTEX, FRAGMENT); }

export interface SprayLook { /** metres the highest burst goes up */ high: number; /** wind that carries it inland, m/s; 0 = none comes over the edge */ over: number }

export class Spray implements Veil {
  order = 22; private p: Program; private spots: Tex; private count: number;
  constructor(private r: Renderer, stage: StageData, private sea: Sea, private look: SprayLook) {
    const g = r.g, { coast, shore: m } = sea, road = stage.road, rng = new Rng(stage.spec.seed, 3301), list: number[][] = [], cell = m.size / (m.n - 1), near = (x: number, z: number, far: number) => { let best = far * far; for (let i = 0; i < road.count; i += 12) { const d = (road.x[i] - x) ** 2 + (road.z[i] - z) ** 2; if (d < best) best = d; } return Math.sqrt(best); };
    this.p = sprayProgram(g);
    for (let j = 1; j < m.n - 1; j++) for (let i = 1; i < m.n - 1; i++) {
      const o = (j * m.n + i) * 4, off = m.data[o + 2]; if (off < 0 || off > cell * 1.1 || m.data[o + 3] > 0.35 || m.data[o + 1] < 0.35) continue; if (rng.next() > 0.62) continue;
      let gx = m.data[o + 6] - m.data[o - 2], gz = m.data[o + m.n * 4 + 2] - m.data[o - m.n * 4 + 2]; const l = Math.hypot(gx, gz); if (l < 1e-3) continue; gx /= l; gz /= l; let x = m.x0 + i * cell, z = m.z0 + j * cell; if (near(x, z, 900) >= 900) continue;
      for (let k = 0; k < 6; k++) { const e = coast.edge(x, z); if (e > -3) break; const step = Math.min(5, -e * 0.5); x -= gx * step; z -= gz * step; } // up to the foot of the rock
      const facing = Math.max(0.15, -(gx * coast.swellX + gz * coast.swellZ)); list.push([x + gx * 3, coast.level + 0.4, z + gz * 3, m.data[o + 1] * (0.35 + 0.65 * facing), gx, gz, 0.35 + 0.4 * rng.next(), 0]);
    }
    // the harbour wall takes the sea on its open side and at its head; in a gale it goes right over
    const wall: number[][] = []; for (const q of stage.props) if (q.type === 'pier') { const ox = -Math.sin(q.yaw), oz = -Math.cos(q.yaw), side = Math.cos(q.yaw) * coast.swellX - Math.sin(q.yaw) * coast.swellZ < 0 ? 1 : -1, nx = Math.cos(q.yaw) * side, nz = -Math.sin(q.yaw) * side, hard = look.over > 0 ? 1.05 : 0.4;
      for (let a = 6; a < 47; a += 2.6) wall.push([q.x + ox * a + nx * 3.6, coast.level + 0.6, q.z + oz * a + nz * 3.6, hard * (0.55 + 0.45 * a / 47), nx, nz, 0.8, 0]); for (const b of [-2.4, 0, 2.4]) wall.push([q.x + ox * 48.5 + nx * b, coast.level + 0.6, q.z + oz * 48.5 + nz * b, hard, ox, oz, 0.9, 0]); }
    if (look.over > 0) for (let i = 60; i < road.count - 60; i += 9) { const x = road.x[i], z = road.z[i], e = coast.rough(x, z); if (e > 62) continue; const h = 8, gx = coast.rough(x + h, z) - coast.rough(x - h, z), gz = coast.rough(x, z + h) - coast.rough(x, z - h), l = Math.hypot(gx, gz) || 1, ox = -gx / l, oz = -gz / l, top = road.y[i]; if (top < 6) continue; list.push([x + ox * e, top - 1, z + oz * e, 1 - 0.6 * Math.min(1, e / 62), ox, oz, 1, 1]); }
    list.unshift(...wall); this.count = Math.min(1500, list.length); const data = new Float32Array(Math.max(1, this.count) * 8); for (let i = 0; i < this.count; i++) data.set(list[i], i * 8);
    this.spots = g.texture({ width: 2, height: Math.max(1, this.count), format: 'rgba32f', filter: 'nearest', name: 'where spray rises' }); g.upload(this.spots, data);
  }
  draw(c: VeilContext) {
    const w = this.sea.wakes, own = w?.bursts ?? 0; if (!this.count && !own) return; const p = this.p.use(); c.bind(p); this.sea.bind(p); p.t('uSpots', this.spots).f('uSpray', 2 * Math.PI / this.sea.pace[0], this.look.high, this.look.over, 900).i('uBursting', 0); if (this.count) c.g.drawEmpty(6, this.count * PUFFS);
    if (own) { p.i('uBursting', 1).v('uBurst', w!.burst); c.g.drawEmpty(6, own * CLOUD); }
  }
  dispose() { this.r.g.freeTexture(this.spots); }
}
