/**
 * Fire out of open pipes, for the four machines of the top fuel evening. Each flame is a little cloud that the shader walks through along the line of sight, so it
 * is right from the side, from above, and looking straight into the pipe. The flames of both lanes are one draw. What they throw on the ground, the
 * walls and the people is worked out together with the light of the masts (strip.ts).
 */
import { CAR_SPEC, isDragster, type CarId, type SceneFrame, type Vec3, type VehicleState } from '../contracts.ts';
import type { Program } from './gl.ts';
import { COMMON } from './glsl.ts';
import { rotate } from './mat.ts';
import type { Renderer } from './renderer.ts';
import { FROM_VERTEX, HEAD, VEIL_GLSL, type Veil, type VeilContext } from './veil.ts';

/** eight pipes in each lane */
const MOST = 16;
/** Something solid over the pipes: how high its front edge is, where that is, where the back one is, and how much it rises in between, metre by metre. No fire comes through it */
const LIDS: Partial<Record<CarId, readonly [number, number, number, number]>> = { longstory: [1.84, 2.84, 4.02, .19] };
/** jumps about, but is the same whenever it is asked about the same moment: 0 to 1 */
const flicker = (time: number, seed: number) => { const x = Math.sin(Math.floor(time * 31) * 12.9898 + seed * 78.233) * 43758.5453; return x - Math.floor(x); };

export class Flames implements Veil {
  order = 3; power = 1; /** the fire of each lane as one lamp: where it is in the world, and how bright (see Renderer.fire) */ readonly glow = new Float32Array(8);
  private readonly p: Program; private count = 0; private readonly at: Vec3 = [0, 0, 0]; private readonly to: Vec3 = [0, 0, 0];
  private readonly mouth = new Float32Array(MOST * 4); private readonly way = new Float32Array(MOST * 4); private readonly how = new Float32Array(MOST * 4);
  private readonly lid = new Float32Array(MOST * 4); private readonly edge = new Float32Array(MOST * 4); private readonly up: Vec3 = [0, 0, 0]; private readonly aft: Vec3 = [0, 0, 0];

  constructor(r: Renderer) {
    this.p = r.g.program('strip:nitro', `${HEAD}${FROM_VERTEX}${COMMON}
uniform vec4 uMouth[${MOST}], uWay[${MOST}], uHow[${MOST}], uLid[${MOST}], uEdge[${MOST}]; /* the end of the pipe and how long the flame is; where it goes and how wide; how fierce, a jet or not, a number of its own, and with the last two what lies over the pipe: its underside, how far away that is, the way back along the car, and between which two places */
flat out vec4 vMouth, vWay, vHow, vLid, vEdge;
const int BOX[36] = int[36](0,2,1, 1,2,3, 4,5,6, 5,7,6, 0,1,4, 1,5,4, 2,6,3, 3,6,7, 0,4,2, 2,4,6, 1,3,5, 3,7,5);
void main() {
  vec4 m = uMouth[gl_InstanceID], w = uWay[gl_InstanceID]; m.xyz -= uCam.xyz; vMouth = m; vWay = w; vHow = uHow[gl_InstanceID]; vLid = uLid[gl_InstanceID]; vEdge = uEdge[gl_InstanceID];
  int k = BOX[gl_VertexID]; vec3 c = vec3(k & 1, (k >> 1) & 1, k >> 2);
  gl_Position = uVP * vec4(m.xyz + basisOf(w.xyz) * vec3((c.xy * 2.0 - 1.0) * w.w, c.z * m.w), 1.0);
}`, `${HEAD}${VEIL_GLSL}
uniform float uPower; flat in vec4 vMouth, vWay, vHow, vLid, vEdge; layout(location = 0) out vec4 o;
/** Fuel burning in the open: hardly to be seen at the pipe, then white, yellow, orange, and red where it tears off. p in metres, along the flame = z */
vec3 nitro(vec3 p, float far, float wide) {
  float h = p.z / far, t = uTime.x; vec3 q = vec3(p.xy * 9.0, p.z * 3.6 - t * 23.0) + vHow.z * 17.0; float n = vnoise3(q), m = vnoise3(q * 2.6 + 3.1);
  vec2 bend = vec2(vnoise(vec2(p.z * 2.3 - t * 10.0, vHow.z * 5.0)), vnoise(vec2(p.z * 2.1 - t * 9.0, vHow.z * 5.0 + 40.0))) - 0.5;
  float body = wide * (0.26 + 0.50 * smoothstep(0.0, 0.40, h)) * (1.0 - 0.72 * smoothstep(0.42, 1.0, h)), r = length(p.xy + bend * h * wide * 1.3) / body + (n - 0.5) * (0.35 + 1.5 * h) + (m - 0.5) * 0.55;
  float heat = (1.0 - smoothstep(0.30, 1.05, r)) * (1.0 - smoothstep(0.50, 0.98, h + (n - 0.5) * 0.6)); if (heat <= 0.0) return vec3(0.0);
  vec3 c = mix(vec3(1.0, 0.09, 0.008) * 0.5, vec3(1.0, 0.33, 0.035) * 2.6, smoothstep(0.08, 0.60, heat)); c = mix(c, vec3(1.0, 0.70, 0.32) * 13.0, smoothstep(0.58, 1.0, heat) * sq(1.0 - 0.85 * h));
  return mix(vec3(0.20, 0.34, 1.0) * 2.4, c, smoothstep(0.0, 0.16, h + 0.06 * n)) * heat * 7.0;
}
/** A jet with its burner lit: a blue tongue with a row of bright knots in it, and round and behind that the fuel that burns late */
vec3 jet(vec3 p, float far, float wide) {
  float h = p.z / far, t = uTime.x, off = length(p.xy); vec3 q = vec3(p.xy * 4.0, p.z * 1.5 - t * 34.0) + vHow.z * 17.0; float n = vnoise3(q), m = vnoise3(q * 2.7 + 5.0);
  float body = wide * mix(0.60, 0.98, smoothstep(0.0, 0.55, h)) * (1.0 - 0.55 * smoothstep(0.55, 1.0, h)), r = off / body + ((n - 0.5) * 1.5 + (m - 0.5) * 0.6) * (0.10 + h);
  float cloud = 1.0 - smoothstep(0.30, 1.0, r), tip = 1.0 - smoothstep(0.45, 0.98, h + (n - 0.5) * 0.6), knot = pow(0.5 + 0.5 * cos(p.z * 7.4 / wide), 3.0), core = exp(-sq(off / (wide * mix(0.36, 0.14, knot) * (1.0 - 0.3 * h))));
  vec3 c = vec3(0.13, 0.22, 1.0) * 4.0 * cloud * exp(-h * 6.0) + vec3(0.55, 0.74, 1.0) * core * (1.5 + 24.0 * knot) * exp(-h * 3.0) * (1.0 - smoothstep(0.35, 0.62, h));
  return (c + mix(vec3(1.0, 0.10, 0.010) * 0.9, vec3(1.0, 0.37, 0.055) * 4.4, cloud * cloud) * cloud * tip * smoothstep(0.10, 0.46, h + (m - 0.5) * 0.15)) * 2.6;
}
void main() {
  vec3 ray = viewRay(gl_FragCoord.xy * uRes.zw), dir = normalize(ray); mat3 B = basisOf(vWay.xyz); float far = vMouth.w, wide = vWay.w; vec3 a = -vMouth.xyz * B, d = dir * B;
  // Where this line of sight goes into the round box, and where it comes out or meets something solid.
  float A = max(dot(d.xy, d.xy), 1e-6), b = dot(a.xy, d.xy), q = b * b - A * (dot(a.xy, a.xy) - wide * wide); if (q <= 0.0) discard; q = sqrt(q);
  float dz = abs(d.z) < 1e-5 ? 1e-5 : d.z, z0 = -a.z / dz, z1 = (far - a.z) / dz, from = max(max((-b - q) / A, min(z0, z1)), 0.0), to = min(min((-b + q) / A, max(z0, z1)), sceneW(gl_FragCoord.xy) * length(ray)); if (to <= from) discard;
  float by = (to - from) / 14.0; vec3 p = a + d * (from + by * ign(gl_FragCoord.xy)), up = vLid.xyz * B, aft = vEdge.xyz * B, sum = vec3(0.0);
  for (int i = 0; i < 14; i++, p += d * by) {
    float high = dot(p, up); if (high > vLid.w) { float z = dot(p, aft) * vLid.w / high; if (z > vEdge.w && z < vHow.w) continue; } // the way from the pipe to here leads through the lid
    sum += vHow.y > 0.5 ? jet(p, far, wide) : nitro(p, far, wide);
  }
  sum *= by * vHow.x; o = vec4(sum * uPower * fogThrough(fogDepth(vMouth.xyz)), (vHow.y > 0.5 ? 0.35 : 0.72) * (1.0 - exp(-luma(sum)))); // one flame hides the next, or eight of them make a glowing plank; and the last pictures count for less where it burns
}`);
  }

  update(scene: SceneFrame, time: number) {
    const { car, rival, strip } = scene; this.count = 0; this.glow.fill(0);
    if (car && strip) this.light(0, car, strip.car, time); if (rival) this.light(1, rival.car, rival.id, time);
  }
  private light(lane: number, car: VehicleState, id: CarId, time: number) {
    const much = car.shed?.[1] ?? 0; if (!isDragster(id) || much < .03) return;
    const { pipes = [], up } = CAR_SPEC[id], jet = pipes.length === 1, { mouth, way, how, at, to, glow, lid, edge, up: over, aft } = this, roof = LIDS[id], lean = .3 + Math.abs(car.speed) * .012, g = lane * 4;
    for (let i = 0; i < pipes.length && this.count < MOST; i++) {
      const seed = lane * 8 + i + 1, wild = flicker(time, seed), o = this.count++ * 4, far = jet ? (1 + 3.4 * much) * (.88 + .24 * wild) : (up ? .3 + 1.6 * much : .4 + 1.7 * much) * (.5 + .85 * wild);
      rotate(car.quat, pipes[i]!, at); const stray = jet ? 0 : (flicker(time, seed + 40) - .5) * .3; to[0] = (up ? Math.sign(pipes[i]![0]) * .34 : 0) + stray; to[1] = up ? 1 : .07; to[2] = up ? lean + stray : 1; const l = Math.hypot(to[0], to[1], to[2]); to[0] /= l; to[1] /= l; to[2] /= l; rotate(car.quat, to, to);
      for (let k = 0; k < 3; k++) { const p = car.pos[k]! + at[k]!; mouth[o + k] = p; way[o + k] = to[k]!; glow[g + k]! += (p + to[k]! * far * .4) / pipes.length; }
      if (roof) { const [y, z, end, rise] = roof, k = 1 / Math.hypot(1, rise), n = pipes[i]!; over[0] = 0; over[1] = k; over[2] = -rise * k; aft[0] = aft[1] = 0; aft[2] = 1; rotate(car.quat, over, over); rotate(car.quat, aft, aft); lid[o + 3] = k * (y - n[1] - (z - n[2]) * rise); edge[o + 3] = z - n[2]; how[o + 3] = end - n[2]; } else lid[o + 3] = 1; // straight above the pipe the lid is that far away
      for (let k = 0; k < 3; k++) { lid[o + k] = roof ? over[k]! : 0; edge[o + k] = roof ? aft[k]! : 0; }
      mouth[o + 3] = far; way[o + 3] = jet ? .5 : up ? .16 + .08 * much : .2 + .08 * much; how[o] = Math.min(1, .35 + much); how[o + 1] = jet ? 1 : 0; how[o + 2] = seed; glow[g + 3]! += much * (.7 + .6 * wild) * 46 * this.power / pipes.length;
    }
  }
  draw(c: VeilContext) {
    if (!this.count) return; const p = this.p.use(); c.bind(p); p.v('uMouth', this.mouth).v('uWay', this.way).v('uHow', this.how).v('uLid', this.lid).v('uEdge', this.edge).f('uPower', this.power);
    c.g.blend('premultiplied'); c.g.cull('front'); c.g.drawEmpty(36, this.count); c.g.cull('none'); // the far side of each box, so the camera may stand inside it
  }
}
