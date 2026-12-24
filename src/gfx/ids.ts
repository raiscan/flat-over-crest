import type { Device, Program, Tex } from './gl.ts';

/**
 * Lists of "which ones to draw" for everything that is drawn many times (terrain blocks, trees, grass cells). All lists of a frame go
 * into one picture of numbers that is sent to the card once; a draw is then a starting place in it and a count.
 */
export class IdList {
  private static W = 4096;
  readonly data: Uint32Array; private used = 0; private tex: Tex;
  constructor(private g: Device, rows = 96) { this.data = new Uint32Array(IdList.W * rows); this.tex = g.texture({ width: IdList.W, height: rows, format: 'r32ui', name: 'ids' }); }
  begin() { this.used = 0; }
  get mark() { return this.used; }
  push(id: number) { if (this.used < this.data.length) this.data[this.used++] = id; }
  /** room for n more? */
  room(n: number) { return this.used + n <= this.data.length; }
  range(first: number, count: number) { const d = this.data; let u = this.used; const e = Math.min(d.length, u + count); while (u < e) d[u++] = first++; this.used = u; }
  send() {
    if (!this.used) return; const rows = Math.ceil(this.used / IdList.W);
    this.g.upload(this.tex, this.data.subarray(0, rows * IdList.W), { width: IdList.W, height: rows });
  }
  bind(p: Program, base: number) { p.t('uIds', this.tex).i('uBase', base); }
}
export const IDS_GLSL = `uniform usampler2D uIds; uniform int uBase;
uint fetchId(int i) { i += uBase; return texelFetch(uIds, ivec2(i & 4095, i >> 12), 0).r; }
`;
