import type { Device } from './gl.ts';
import { cross, invert, m4, mul, norm, type M4, type V3 } from './mat.ts';

/** Everything the shaders know about the picture being drawn. The order here is the order in FRAME_GLSL. */
const FIELDS = {
  VP: 16, VPn: 16, PrevVPn: 16, ViewM: 16, ShadowM: 64, LampM: 16,
  Ray0: 4, Ray1: 4, Ray2: 4, Cam: 4, CamDelta: 4, Res: 4, Time: 4, Jitter: 4,
  Sun: 4, SunCol: 4, SH: 36, Bounce: 4, Fog0: 4, Fog1: 4, Fog2: 4, Fog3: 4, Wind: 4, Weather: 4, Cascade: 4, CascadeTexel: 4,
  CarPos: 4, CarQuat: 4, Lamp0: 4, Lamp1: 4, LampCol: 4, Map: 4, Track: 4, Misc0: 4, Misc1: 4, Misc2: 4, Misc3: 4,
  RivPos: 4, RivQuat: 4, RivSize: 4, RivLamp: 4, Lava0: 4, Lava1: 4,
} as const;
export type FrameField = keyof typeof FIELDS;
const OFFSET = {} as Record<FrameField, number>;
let total = 0;
for (const k of Object.keys(FIELDS) as FrameField[]) { OFFSET[k] = total; total += FIELDS[k]; }

export const FRAME_GLSL = `layout(std140) uniform Frame {
${(Object.keys(FIELDS) as FrameField[]).map(k => { const n = FIELDS[k]; return n === 16 ? `  mat4 u${k};` : n === 64 ? `  mat4 u${k}[4];` : n === 4 ? `  vec4 u${k};` : `  vec4 u${k}[${n / 4}];`; }).join('\n')}
};`;

/** One copy of the uniform block: one per view, so nothing is overwritten while the card may still read it. */
export class FrameBlock {
  readonly data = new Float32Array(total);
  private buffer: WebGLBuffer;
  constructor(private g: Device) {
    const gl = g.gl; this.buffer = gl.createBuffer()!; gl.bindBuffer(gl.UNIFORM_BUFFER, this.buffer); gl.bufferData(gl.UNIFORM_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
  }
  set(name: FrameField, values: ArrayLike<number>, at = 0): this { this.data.set(values, OFFSET[name] + at); return this; }
  set4(name: FrameField, x: number, y = 0, z = 0, w = 0): this { const o = OFFSET[name], d = this.data; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = w; return this; }
  /** moves a place: positions are relative to the camera */
  shift(name: FrameField, x: number, y: number, z: number): this { const o = OFFSET[name], d = this.data; d[o] += x; d[o + 1] += y; d[o + 2] += z; return this; }
  copy(other: FrameBlock): this { this.data.set(other.data); return this; }
  /** send to the card and make it the current view */
  use() { const gl = this.g.gl; gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, this.buffer); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, this.data); }
  /** make current without sending again */
  bind() { this.g.gl.bindBufferBase(this.g.gl.UNIFORM_BUFFER, 0, this.buffer); }
}

const SM = new Float32Array(16);
/** the sun's shadow pictures as a camera sees them that stands `d` away from the main one */
export function moveShadows(b: FrameBlock, shadow: ArrayLike<number>, d: V3) {
  for (let i = 0; i < 4; i++) { const m = SM; for (let k = 0; k < 16; k++) m[k] = shadow[i * 16 + k]; for (let r = 0; r < 3; r++) m[12 + r] += m[r] * d[0] + m[4 + r] * d[1] + m[8 + r] * d[2]; b.set('ShadowM', m, i * 16); }
}

/** A camera. Positions sent to shaders are relative to it, so there is no trembling far from the middle of the world. */
export class View {
  pos: V3 = [0, 0, 0];
  right: V3 = [1, 0, 0]; up: V3 = [0, 1, 0]; back: V3 = [0, 0, 1];
  /** vertical field of view in radians */
  fov = 0.9; aspect = 16 / 9; near = 0.08;
  /** a long lens brings things closer: distances at which detail drops are multiplied by this */
  zoom = 1;
  readonly rot = m4(); readonly proj = m4(); readonly projJ = m4(); readonly vp = m4(); readonly vpJ = m4(); readonly inv = m4();
  readonly prevVP = m4(); prevPos: V3 = [0, 0, 0];
  /** left, right, bottom, top, near: inside when n.p + w >= 0, camera-relative */
  readonly planes = new Float64Array(24); planeCount = 5;
  jitter = [0, 0]; prevJitter = [0, 0];
  constructor(private clip: boolean) {}

  look(pos: V3, target: V3, up: V3 = [0, 1, 0]) { this.pos = pos; this.back = norm([pos[0] - target[0], pos[1] - target[1], pos[2] - target[2]]); this.right = norm(cross(up, this.back)); this.up = cross(this.back, this.right); return this; }
  basis(pos: V3, right: V3, up: V3, back: V3) { this.pos = pos; this.right = right; this.up = up; this.back = back; return this; }

  /** jitter in fractions of the picture, -0.5..0.5 pixel already divided by its size, as clip-space offsets */
  update(jx = 0, jy = 0) {
    const f = 1 / Math.tan(this.fov / 2), r = this.rot, p = this.proj; this.zoom = Math.min(3, Math.max(1, 0.44 * f));
    r[0] = this.right[0]; r[4] = this.right[1]; r[8] = this.right[2]; r[1] = this.up[0]; r[5] = this.up[1]; r[9] = this.up[2]; r[2] = this.back[0]; r[6] = this.back[1]; r[10] = this.back[2];
    p.fill(0); p[0] = f / this.aspect; p[5] = f; p[11] = -1; if (this.clip) p[14] = this.near; else { p[10] = 1; p[14] = 2 * this.near; }
    this.projJ.set(p); this.projJ[8] = -jx; this.projJ[9] = -jy; this.jitter[0] = jx; this.jitter[1] = jy;
    mul(this.vp, p, r); mul(this.vpJ, this.projJ, r); invert(this.inv, this.vpJ);
    frustum(this.planes, this.vp, this.near, this.back); this.planeCount = 5;
  }
  /** remember this frame's camera for the next frame's motion */
  keep() { this.prevVP.set(this.vp); this.prevPos = [...this.pos]; this.prevJitter[0] = this.jitter[0]; this.prevJitter[1] = this.jitter[1]; }
  write(b: FrameBlock, width: number, height: number) {
    const t = Math.tan(this.fov / 2), tx = t * this.aspect, { right: r, up: u, back: k, jitter: j } = this;
    b.set('VP', this.vpJ).set('VPn', this.vp).set('PrevVPn', this.prevVP).set('ViewM', this.rot);
    b.set4('Ray1', r[0] * tx, r[1] * tx, r[2] * tx).set4('Ray2', u[0] * t, u[1] * t, u[2] * t);
    b.set4('Ray0', -k[0] - r[0] * tx * j[0] - u[0] * t * j[1], -k[1] - r[1] * tx * j[0] - u[1] * t * j[1], -k[2] - r[2] * tx * j[0] - u[2] * t * j[1]);
    b.set4('Cam', this.pos[0], this.pos[1], this.pos[2], this.near).set4('CamDelta', this.pos[0] - this.prevPos[0], this.pos[1] - this.prevPos[1], this.pos[2] - this.prevPos[2]);
    b.set4('Res', width, height, 1 / width, 1 / height).set4('Jitter', j[0], j[1], this.prevJitter[0], this.prevJitter[1]);
  }
}

/** planes from a view-projection matrix whose origin is the camera */
export function frustum(o: Float64Array, m: M4, near: number, back: V3) {
  const put = (i: number, a: number, b: number, c: number, d: number) => { const l = Math.hypot(a, b, c) || 1; o[i * 4] = a / l; o[i * 4 + 1] = b / l; o[i * 4 + 2] = c / l; o[i * 4 + 3] = d / l; };
  put(0, m[3] + m[0], m[7] + m[4], m[11] + m[8], m[15] + m[12]); put(1, m[3] - m[0], m[7] - m[4], m[11] - m[8], m[15] - m[12]);
  put(2, m[3] + m[1], m[7] + m[5], m[11] + m[9], m[15] + m[13]); put(3, m[3] - m[1], m[7] - m[5], m[11] - m[9], m[15] - m[13]);
  o[16] = -back[0]; o[17] = -back[1]; o[18] = -back[2]; o[19] = -near;
}
/** box given by camera-relative corners */
export function boxVisible(p: Float64Array, count: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean {
  for (let i = 0; i < count; i++) {
    const a = p[i * 4], b = p[i * 4 + 1], c = p[i * 4 + 2];
    if (a * (a > 0 ? x1 : x0) + b * (b > 0 ? y1 : y0) + c * (c > 0 ? z1 : z0) + p[i * 4 + 3] < 0) return false;
  }
  return true;
}
export function sphereVisible(p: Float64Array, count: number, x: number, y: number, z: number, r: number): boolean {
  for (let i = 0; i < count; i++) if (p[i * 4] * x + p[i * 4 + 1] * y + p[i * 4 + 2] * z + p[i * 4 + 3] < -r) return false;
  return true;
}
