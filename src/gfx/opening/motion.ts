import type { Vec3 } from '../../contracts.ts';

export type Axis = 'x' | 'y' | 'z' | Vec3;
export type Put = (id: number) => Pose;
const rest = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0]);

/** Three rows of an affine map, followed by the lamp dimmer. Read operations from left to right. */
export class Pose {
  constructor(readonly row: Float32Array = new Float32Array(16)) { this.clear(); }
  clear() { this.row.set(rest); return this; }
  shift(x: number, y: number, z: number) {
    const r = this.row; r[3] += x; r[7] += y; r[11] += z; return this;
  }
  scale(s: number, x = 0, y = 0, z = 0) {
    this.shift(-x, -y, -z); for (let i = 0; i < 12; i++) this.row[i] *= s;
    return this.shift(x, y, z);
  }
  turn(axis: Axis, angle: number, x = 0, y = 0, z = 0) {
    const line = typeof axis !== 'string', u = line ? axis[0] : +(axis === 'x'), v = line ? axis[1] : +(axis === 'y'), w = line ? axis[2] : +(axis === 'z');
    const c = Math.cos(angle), s = Math.sin(angle), r = this.row;
    this.shift(-x, -y, -z);
    for (let i = 0; i < 4; i++) {
      const a = r[i], b = r[i + 4], d = r[i + 8], h = (1 - c) * (a * u + b * v + d * w);
      r[i] = a * c + h * u + s * (v * d - w * b);
      r[i + 4] = b * c + h * v + s * (w * a - u * d);
      r[i + 8] = d * c + h * w + s * (u * b - v * a);
    }
    return this.shift(x, y, z);
  }
  /** Carry this piece on an already positioned one. */
  follow(parent: Pose) {
    const p = parent.row, r = this.row;
    for (let i = 0; i < 4; i++) {
      const a = r[i], b = r[i + 4], c = r[i + 8];
      r[i] = p[0] * a + p[1] * b + p[2] * c;
      r[i + 4] = p[4] * a + p[5] * b + p[6] * c;
      r[i + 8] = p[8] * a + p[9] * b + p[10] * c;
    }
    return this.shift(p[3], p[7], p[11]);
  }
  light(level: number) { this.row[12] = level; return this; }
  point(x: number, y: number, z: number, out: Vec3): Vec3 {
    const r = this.row;
    for (let i = 0; i < 3; i++) out[i] = r[4 * i] * x + r[4 * i + 1] * y + r[4 * i + 2] * z + r[4 * i + 3];
    return out;
  }
}

export const ramp = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
export function ease(t: number, a: number, b: number) {
  const u = ramp(t, a, b); return u * u * (3 - 2 * u);
}
/** One tooth past the stop, then back against the pawl. */
export function catchAt(t: number, a: number, b: number, extra = .025) {
  const hit = b - (b - a) * .17;
  return (1 + extra) * ease(t, a, hit) - extra * ease(t, hit, b);
}
