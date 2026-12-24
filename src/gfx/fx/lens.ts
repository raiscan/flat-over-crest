import type { Program, Target } from '../gl.ts';
import { FULL_VERTEX } from '../glsl.ts';
import type { Renderer } from '../renderer.ts';
import { HEAD, type Veil, type VeilContext } from '../veil.ts';

/**
 * What sits on the glass in front of the camera: drops of water that bend the picture, drops that run and leave a trail, specks of
 * mud, melting snow. It belongs in the very last pass, on the finished picture, so it is given to the renderer as a piece of GLSL:
 *
 *   ${LENS_GLSL}                         in the fragment shader (it needs nothing else)
 *   vec3 c = lensApply(uPicture, uv);    in place of the plain read of the picture, when lens.active
 *   effects.lens.bind(program)           before drawing
 *
 * `lensDrops(uv)` alone gives xy = how far to shift the read, z = how much water is there (0..1), w = how much dirt (0..1).
 */
export const LENS_GLSL = `
uniform vec4 uLensFx;  // water 0..1, mud 0..1, snow 0..1, seconds
uniform vec4 uLensFx2; // width / height of the picture, how fast drops run (negative = upwards, blown by the air stream), unused, unused
float lensH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float lensN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(lensH(i), lensH(i + vec2(1, 0)), f.x), mix(lensH(i + vec2(0, 1)), lensH(i + vec2(1, 1)), f.x), f.y); }
/** drops that sit where they landed, grow old and are replaced: xy = push on the picture, z = cover, soft at the edge because nothing on the glass is in focus */
vec3 lensSit(vec2 a, float scale, float t, float amount) {
  vec2 g = a * scale, id = floor(g), f = fract(g) - 0.5; float h = lensH(id), h2 = lensH(id + 17.3), h3 = lensH(id + 41.7);
  float life = fract(t * (0.03 + 0.07 * h2) + h), r = (0.07 + 0.29 * h2 * h2 * h2) * smoothstep(0.0, 0.02, life) * (1.0 - 0.55 * life) * step(h3, amount * 0.6);
  vec2 d = f - (vec2(h, h2) - 0.5) * 0.45; d.x *= 1.0 + 0.5 * (h3 - 0.5); d += (vec2(lensN(g * 3.0), lensN(g * 3.0 + 7.0)) - 0.5) * 0.09; float m = r > 0.001 ? smoothstep(r * 1.15, r * 0.10, length(d)) : 0.0;
  return vec3(-d * m * m / scale * 4.0, m);
}
/** drops heavy enough to run: they go in fits and starts, wander a little, and leave beads behind */
vec3 lensRun(vec2 a, float t, float amount, float speed) {
  float cols = 9.0, col = floor(a.x * cols), h = lensH(vec2(col, 3.0)), h2 = lensH(vec2(col, 9.0)); if (h2 > amount * 0.75) return vec3(0.0);
  float tt = t * abs(speed) * (0.5 + h) * 1.4 + h * 7.0, go = floor(tt) + smoothstep(0.15, 0.85, fract(tt)), span = cols + 3.0;
  float Y = a.y * cols * sign(speed), yc = span * (0.5 - fract(go * 0.11 + h2)), x = fract(a.x * cols) - 0.5 - (h - 0.5) * 0.5 - 0.06 * sin(Y * 2.3 + h * 20.0);
  float y = mod(Y - yc + span * 0.5, span) - span * 0.5; // 0 at the drop, positive where it came from
  float r = 0.16 + 0.10 * h2; vec2 d = vec2(x, y * 0.8); float m = smoothstep(r, r * 0.55, length(d));
  float trail = smoothstep(0.0, 0.25, y) * smoothstep(3.5 + 2.0 * h, 0.3, y) * smoothstep(r * 0.55, r * 0.2, abs(x));
  vec2 bg = vec2(x * 5.0, Y * 5.0), bf = fract(bg) - 0.5; float bead = smoothstep(0.34, 0.14, length(bf)) * step(0.45, lensH(floor(bg) + col)) * trail;
  return vec3((-vec2(d.x, d.y * sign(speed)) * m * 5.0 - vec2(bf.x, bf.y * sign(speed)) * bead * 1.2) / cols, max(m, bead));
}
vec4 lensDrops(vec2 uv) {
  vec2 a = vec2(uv.x * uLensFx2.x, uv.y); float t = uLensFx.w; vec3 s = vec3(0.0);
  if (uLensFx.x > 0.002) { float w = uLensFx.x; s = lensSit(a, 7.0, t, w * 0.8) + lensSit(a + 3.1, 17.0, t * 1.6, w) + lensSit(a + 7.7, 41.0, t * 2.4, w * 0.9) + lensRun(a, t, w, uLensFx2.y); }
  if (uLensFx.z > 0.002) { vec3 f = lensSit(a + 11.3, 5.0, t * 0.6, uLensFx.z) + lensSit(a + 5.9, 12.0, t, uLensFx.z); s += f; }
  float dirt = 0.0;
  if (uLensFx.y > 0.002) { float n = lensN(a * 6.0) * 0.5 + lensN(a * 15.0 + 4.0) * 0.3 + lensN(a * 47.0 + 9.0) * 0.2, edge = 1.0 - uLensFx.y * 0.5; dirt = smoothstep(edge, edge + 0.15, n + 0.25 * length(uv - 0.5)); }
  return vec4(s.x / uLensFx2.x, s.y, min(s.z, 1.0), dirt);
}
/** the picture seen through the wet, dirty glass */
vec3 lensApply(sampler2D picture, vec2 uv) {
  vec4 l = lensDrops(uv); vec3 c = textureLod(picture, uv, 0.0).rgb;
  if (l.z > 0.004) { // the glass is far too close to be sharp: what a drop shows is blurred, and so is its rim
    vec3 b = vec3(0.0); float R = 0.004 + 0.007 * l.z; for (int i = 0; i < 9; i++) { float a = float(i) * 2.39996, k = sqrt((float(i) + 0.5) / 9.0) * R; b += textureLod(picture, clamp(uv + l.xy + vec2(cos(a) / uLensFx2.x, sin(a)) * k, 0.001, 0.999), 0.0).rgb; }
    c = mix(c, b / 9.0, smoothstep(0.0, 0.7, l.z) * 0.9);
  }
  // a drop is a small lens: a dark rim below, the sky gathered above; snow is milky
  c *= 1.0 - 0.28 * l.z * (1.0 - l.z); c = mix(c, c * 0.6 + vec3(0.25) * dot(c, vec3(0.33)) + 0.02, uLensFx.z * l.z * 0.7);
  return mix(c, c * vec3(0.46, 0.41, 0.35), l.w * 0.85);
}
`;

const COPY = `${HEAD}in vec2 vUV; uniform sampler2D uT; layout(location = 0) out vec4 o; void main() { o = textureLod(uT, vUV, 0.0); }`;
const SHOW = `${HEAD}in vec2 vUV; uniform sampler2D uT; ${LENS_GLSL} layout(location = 0) out vec4 o; void main() { o = vec4(lensApply(uT, vUV), 1.0); }`;

export class Lens implements Veil {
  order = 1000; water = 0; mud = 0; snow = 0; /** drops run this fast; negative = upwards */ run = 0.5; private time = 0;
  /** only for looking at it before the last pass uses LENS_GLSL: lays the lens over the HDR picture (drops then smear when the camera moves) */
  preview = false; private copy: Program; private show: Program; private tmp: Target | null = null;
  constructor(private r: Renderer) { this.copy = r.g.program('fx:lensCopy', FULL_VERTEX, COPY); this.show = r.g.program('fx:lensShow', FULL_VERTEX, SHOW); }
  /** photographs are taken through clean glass */ hide = false;
  get active() { return !this.hide && (this.water > 0.002 || this.mud > 0.002 || this.snow > 0.002); }
  /** another camera: its glass has not been hit yet */
  cut() { this.mud = 0; this.water *= 0.4; }
  bind(p: Program) { p.f('uLensFx', this.water, this.mud, this.snow, this.time).f('uLensFx2', this.r.outW / Math.max(1, this.r.outH), this.run, 0, 0); }

  /**
   * exposure: how open the lens is to the weather (bonnet 1, chase about 0.15); rain, snow 0..1; speed m/s;
   * hitWater, hitMud: what was thrown at the camera since the last frame
   */
  update(dt: number, exposure: number, rain: number, snow: number, speed: number, hitWater: number, hitMud: number) {
    this.time += dt; const k = (rate: number) => 1 - Math.exp(-rate * dt);
    const wetGoal = Math.min(1, rain * exposure * 1.2); this.water += (wetGoal - this.water) * k(wetGoal > this.water ? 0.5 : 0.12 + speed * 0.004); this.water = Math.min(1, this.water + hitWater * exposure);
    this.mud = Math.min(1, this.mud + hitMud * exposure) * Math.exp(-dt * (0.13 + speed * 0.003 + rain * 0.2)); this.snow += (Math.min(1, snow * exposure) - this.snow) * k(0.25);
    this.run = exposure > 0.7 && speed > 12 ? -0.25 - speed * 0.012 : 0.45;
    if (this.water < 0.002) this.water = 0; if (this.mud < 0.002) this.mud = 0; if (this.snow < 0.002) this.snow = 0;
  }
  reset() { this.water = this.mud = this.snow = 0; }

  draw(c: VeilContext) {
    if (!this.preview || !this.active) return;
    const g = c.g, hdr = this.r.hdr;
    if (!this.tmp || this.tmp.width !== c.w || this.tmp.height !== c.h) { g.freeTarget(this.tmp); this.tmp = g.target([g.texture({ width: c.w, height: c.h, format: 'rgba16f', filter: 'linear', name: 'fx lens' })], null); }
    g.blend('none'); g.setTarget(this.tmp); this.copy.use().t('uT', hdr.color[0]); g.full(this.copy);
    g.setTarget(hdr); const p = this.show.use().t('uT', this.tmp.color[0]); this.bind(p); g.full(p); g.blend('premultiplied');
  }
}
