import type { Device, Program, Tex } from '../gl.ts';

/**
 * Things in the air are born on the CPU and live on the card: a ring of birth records in a picture of numbers. A record is never
 * touched again; the vertex shader works out from its birth time where the thing is now.
 *
 * One record = four texels (sixteen numbers):
 *   0: where it was born (world x y z), when (seconds, renderer time)
 *   1: velocity at birth, life in seconds (0 = empty slot)
 *   2: four numbers the kind of thing gives a meaning to (sizes, drag, lift)
 *   3: ground height under the birth place, strength, colour packed into one number, kind + random fraction
 */
export const RECORD = 16;
const PER_ROW = 256;

export class Pool {
  readonly data: Float32Array; readonly tex: Tex; readonly capacity: number;
  head = 0; /** renderer time until which something in here is still alive */ aliveUntil = -1;
  private lo = 1e9; private hi = -1;
  constructor(private g: Device, capacity: number, name: string) {
    if (capacity & (capacity - 1) || capacity % PER_ROW) throw new Error('pool size must be a power of two');
    this.capacity = capacity; this.data = new Float32Array(capacity * RECORD);
    this.tex = g.texture({ width: PER_ROW * 4, height: capacity / PER_ROW, format: 'rgba32f', filter: 'nearest', name });
    g.upload(this.tex, this.data);
  }
  /** start of the next record in `data`; the caller fills all sixteen numbers */
  next(until: number): number {
    const i = this.head; this.head = (i + 1) & (this.capacity - 1);
    const row = i >> 8; if (row < this.lo) this.lo = row; if (row > this.hi) this.hi = row;
    if (until > this.aliveUntil) this.aliveUntil = until;
    return i * RECORD;
  }
  /** once per frame: only the rows that changed */
  send() {
    if (this.hi < this.lo) return;
    const w = PER_ROW * 4, rows = this.hi - this.lo + 1;
    this.g.upload(this.tex, this.data.subarray(this.lo * w * 4, (this.hi + 1) * w * 4), { y: this.lo, width: w, height: rows });
    this.lo = 1e9; this.hi = -1;
  }
  clear() { this.data.fill(0); this.head = 0; this.aliveUntil = -1; this.lo = 0; this.hi = this.capacity / PER_ROW - 1; this.send(); }
  /** reverse = newest first */
  bind(p: Program, reverse: boolean) { p.t('uPool', this.tex).i('uOrder', this.head, reverse ? 1 : 0); }
}

/** colour as one number that survives a 32-bit float exactly */
export function pack(r: number, g: number, b: number): number {
  const q = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
  return q(r) + q(g) * 256 + q(b) * 65536;
}

export const POOL_GLSL = (capacity: number) => `
uniform sampler2D uPool; uniform ivec2 uOrder;
vec4 rec(int id, int k) { return texelFetch(uPool, ivec2((id & 255) * 4 + k, id >> 8), 0); }
int particle() { int i = gl_InstanceID; return (uOrder.y > 0 ? uOrder.x - 1 - i : uOrder.x + i) & ${capacity - 1}; }
vec3 unpack(float c) { return vec3(mod(c, 256.0), mod(floor(c / 256.0), 256.0), floor(c / 65536.0)) / 255.0; }
const vec2 CORNER[6] = vec2[6](vec2(-1, -1), vec2(1, -1), vec2(1, 1), vec2(-1, -1), vec2(1, 1), vec2(-1, 1));
#define GONE vec4(-3.0, -3.0, 0.5, 1.0)
vec3 camRight() { return vec3(uViewM[0][0], uViewM[1][0], uViewM[2][0]); }
vec3 camUp() { return vec3(uViewM[0][1], uViewM[1][1], uViewM[2][1]); }
vec3 camBack() { return vec3(uViewM[0][2], uViewM[1][2], uViewM[2][2]); }
`;
