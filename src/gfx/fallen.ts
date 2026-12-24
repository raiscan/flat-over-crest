import type { Device, Program, Tex } from './gl.ts';
import type { StageData } from '../contracts.ts';

/** dots along one side of the map */
const N = 1024;

/**
 * Where blossom comes down: a map of the stage from above, 1 under the middle of a flowering crown. The petals in the air, those on the
 * ground and those a car whirls up all ask here, so they agree. Trees that bloom say so themselves (`bloom` in plants.json).
 */
export class Fallen {
  readonly tex: Tex; private cells = new Uint8Array(N * N); private x0: number; private z0: number; private k: number;
  /** `drift` = metres the wind carries a petal on its way down */
  constructor(private g: Device, stage: StageData, trees: { radius: number; data: Float32Array; count: number }[], drift: [number, number] = [0, 0]) {
    const b = stage.terrain.bounds, span = Math.max(b.x1 - b.x0, b.z1 - b.z0), k = this.k = N / span, c = this.cells; this.x0 = (b.x0 + b.x1 - span) / 2; this.z0 = (b.z0 + b.z1 - span) / 2;
    for (const t of trees) for (let i = 0; i < t.count; i++) {
      const R = (t.radius * t.data[i * 8 + 4] * 1.25 + 1.5) * k, x = (t.data[i * 8] + drift[0] - this.x0) * k - 0.5, z = (t.data[i * 8 + 2] + drift[1] - this.z0) * k - 0.5;
      const i0 = Math.max(0, Math.ceil(x - R)), i1 = Math.min(N - 1, Math.floor(x + R)), j0 = Math.max(0, Math.ceil(z - R)), j1 = Math.min(N - 1, Math.floor(z + R));
      // crowns that touch add up: under an avenue it lies thicker than under a single tree
      for (let j = j0; j <= j1; j++) for (let a = i0; a <= i1; a++) { const q = 1 - ((a - x) ** 2 + (j - z) ** 2) / (R * R); if (q > 0) { const o = j * N + a; c[o] = c[o] + (255 - c[o]) * Math.min(1, q * 1.1) * 0.85; } }
    }
    this.tex = g.texture({ width: N, height: N, format: 'r8', levels: 0, filter: 'mip', name: 'map blossom' }); g.upload(this.tex, c); g.mips(this.tex);
  }
  /** 0..1 at a place */
  at(x: number, z: number): number { const i = ((x - this.x0) * this.k) | 0, j = ((z - this.z0) * this.k) | 0; return i < 0 || j < 0 || i >= N || j >= N ? 0 : this.cells[j * N + i] / 255; }
  bind(p: Program) { p.t('uFallen', this.tex).f('uFallenB', this.x0, this.z0, this.k / N, 0); }
  dispose() { this.g.freeTexture(this.tex); }
}

/** without a map bound uFallenB is 0 and nothing falls */
export const FALLEN_GLSL = `uniform sampler2D uFallen; uniform vec4 uFallenB;
float fallenAt(vec2 xz, float lod) { vec2 uv = (xz - uFallenB.xy) * uFallenB.z; return uFallenB.z > 0.0 ? textureLod(uFallen, uv, lod).r : 0.0; }
`;

/** needs hash22() and sq() */
export const PETALS_GLSL = `/** petals lying about: single ones close by, further off the pink they add up to. dens = share of the ground they cover */
void petalsOn(inout vec3 c, inout float r, vec2 xz, float dens, float dist, float px) {
  if (dens < 0.004) return; float one = 1.0 - smoothstep(0.004, 0.012, px), cover = min(1.0, dens * 1.05); vec3 tone = vec3(0.78, 0.50, 0.565);
  if (one > 0.0) {
    float got = 0.0; vec3 shade = vec3(0.0);
    for (int i = 0; i < 3; i++) {
      float cell = 0.031 - 0.004 * float(i); vec2 q = xz / cell + float(i) * vec2(7.31, 3.77), id = floor(q); q -= id + 0.5; vec2 h = hash22(id + float(i) * 91.0), g = hash22(id.yx + 33.0 + float(i) * 17.0);
      float on = step(h.x, dens * 1.25), a = g.x * 6.2832; q -= (h.yx - 0.5) * 0.16; q = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a)); q.x *= 1.0 + 0.9 * g.y * g.y; // some stand on their edge
      float rim = length(vec2(q.x * 1.18, q.y + 0.03)) - 0.40 + 0.17 * saturate(1.0 - abs(q.x) * 9.0) * step(0.0, q.y), s = clamp(px / cell, 0.03, 0.5), k = on * (1.0 - smoothstep(-s, s, rim)) * (1.0 - got);
      shade += k * mix(vec3(0.86, 0.63, 0.68), vec3(0.70, 0.38, 0.43), max(sq(g.x) * 0.6, smoothstep(0.1, -0.42, q.y) * 0.7)) * (0.82 + 0.3 * h.y); got += k;
    }
    float full = smoothstep(0.62, 1.0, dens) * (1.0 - got); shade += full * tone * 0.72; got += full; // where they lie on top of each other nothing else shows
    if (got > 0.01) tone = mix(tone, shade / got, one); cover = mix(cover, got, one);
  }
  c = mix(c, tone, cover); r = mix(r, 0.72, cover);
}
`;
