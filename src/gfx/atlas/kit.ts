/** Little pieces of wood. Coordinates and sizes are given at the foot, colours as on the tin. */
import { ATTR, type Device, type Mesh } from '../gl.ts';
import type { Vec3 } from '../../contracts.ts';

export const enum Material { Paint, Sea, Wood, Felt, Brass, Light, Snow, Wool, Plaster, Smoke, Beacon, Train }
export const tau = 2 * Math.PI;
export class Kit {
  private vertices: number[] = []; private indices: number[] = [];
  vertex(x: number, y: number, z: number, colour: number, kind = Material.Paint, tint = 1, nx = 0, nz = 0) {
    return this.vertices.push(x, y, z, (colour >> 16) * tint / 255, (colour >> 8 & 255) * tint / 255, (colour & 255) * tint / 255, kind, nx, nz) / 9 - 1;
  }
  face(a: number, b: number, c: number, d?: number) { this.indices.push(a, b, c); if (d !== undefined) this.indices.push(a, c, d); }
  /** A box with a narrower top also makes a pitched roof. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, colour: number, turn = 0, top = 1, kind = Material.Paint) {
    const c = Math.cos(turn), s = Math.sin(turn), n = this.vertices.length / 9;
    for (let i = 0; i < 8; i++) {
      const a = (i & 1 ? 1 : -1) * w / 2, b = (i & 2 ? 1 : -1) * d / 2 * (i & 4 ? top : 1);
      this.vertex(x + a * c - b * s, y + (i & 4 ? h : 0), z + b * c + a * s, colour, kind);
    }
    this.face(n + 4, n + 6, n + 7, n + 5); this.face(n, n + 1, n + 3, n + 2);
    for (let i = 0; i < 4; i++) { const a = n + i, b = n + (i ^ (i === 1 || i === 2 ? 2 : 1)); this.face(a, a + 4, b + 4, b); }
  }
  /** Round posts, cones, and rings, from bottom to top. */
  lathe(x: number, y: number, z: number, r: number, h: number, end: number, colour: number, kind = Material.Paint, sides = 8) {
    const n = this.vertices.length / 9;
    for (let i = 0; i < sides; i++) {
      const a = tau * i / sides, c = Math.cos(a), s = Math.sin(a), j = n + i * 2, k = n + (i + 1) % sides * 2;
      this.vertex(x + c * r, y, z + s * r, colour, kind); this.vertex(x + c * end, y + h, z + s * end, colour, kind);
      this.face(j, j + 1, k + 1, k); if (i && i < sides - 1 && end) this.face(n + 1, k + 1, j + 1);
    }
  }
  /** A tuft of cotton or a bit of sponge. */
  puff(x: number, y: number, z: number, r: number, h: number, colour: number, kind = Material.Felt) {
    let last = 0;
    for (let i = -2; i <= 2; i++) {
      const v = i * tau / 8, n = this.vertices.length / 9;
      for (let j = 0; j < 8; j++) {
        const u = j * tau / 8, a = Math.cos(u) * Math.cos(v), b = Math.sin(u) * Math.cos(v), m = (j + 1) % 8;
        this.vertex(x + r * a, y + h * Math.sin(v), z + r * b, colour, kind, 1, a, b);
        if (i > -2) this.face(last + j, n + j, n + m, last + m);
      }
      last = n;
    }
  }
  /** Wire between two nails. */
  rod(a: Vec3, b: Vec3, r: number, colour: number, kind = Material.Paint, sides = 6) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = Math.atan2(dz, dx), c = Math.cos(t), s = Math.sin(t), k = 1 / Math.hypot(dx, dy, dz), n = this.vertices.length / 9;
    for (let i = 0; i < sides; i++) {
      const u = r * Math.cos(i * tau / sides), v = r * Math.sin(i * tau / sides) * k;
      for (const p of [a, b]) this.vertex(p[0] + u * s - v * dy * c, p[1] + v * Math.hypot(dx, dz), p[2] - u * c - v * dy * s, colour, kind);
      const j = n + 2 * i, l = n + 2 * ((i + 1) % sides); this.face(j, j + 1, l + 1, l);
    }
  }
  mesh(g: Device): Mesh {
    return g.mesh({ data: [{ bytes: new Float32Array(this.vertices), stride: 36, attributes: [
      { name: 'position', loc: ATTR.position, size: 3, type: 'f32', offset: 0 },
      { name: 'slope', loc: ATTR.normal, size: 2, type: 'f32', offset: 28 },
      { name: 'color', loc: ATTR.color, size: 4, type: 'f32', offset: 12 },
    ] }], index: new Uint32Array(this.indices) });
  }
}
