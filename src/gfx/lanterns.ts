import type { Program } from './gl.ts';
import type { Renderer } from './renderer.ts';
import { FROM_VERTEX, HEAD, VEIL_GLSL, type Veil, type VeilContext } from './veil.ts';

/** numbers per lamp: x y z, reach in metres, red green blue (already as bright as it shall be), size of the flame's shade */
export const LAMP = 8;
const MOST = 72, RANGE = 130;

const VERTEX = `${HEAD}${FROM_VERTEX}${VEIL_GLSL}
uniform vec4 uAt[${MOST}], uGlow[${MOST}];
flat out vec4 vAt; flat out vec4 vGlow;
const vec2 CORNER[6] = vec2[6](vec2(-1, -1), vec2(1, -1), vec2(1, 1), vec2(-1, -1), vec2(1, 1), vec2(-1, 1));
void main() {
  vAt = uAt[gl_InstanceID]; vGlow = uGlow[gl_InstanceID]; float dist = length(vAt.xyz), R = vAt.w; vec2 k = CORNER[gl_VertexID];
  if (dist < R * 1.15) { gl_Position = vec4(k, 0.5, 1.0); return; } // standing in its light: the whole picture
  vec3 z = vAt.xyz / dist, x = normalize(cross(z, vec3(0.0, 1.0, 0.0))), y = cross(x, z); float wide = R / sqrt(1.0 - R * R / (dist * dist));
  gl_Position = uVP * vec4(vAt.xyz + (x * k.x + y * k.y) * wide, 1.0);
}`;

const FRAGMENT = `${HEAD}${VEIL_GLSL}
uniform sampler2D uG0, uG1; uniform float uPierce; flat in vec4 vAt; flat in vec4 vGlow; layout(location = 0) out vec4 o;
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy); vec3 ray = viewRay(gl_FragCoord.xy * uRes.zw), dir = normalize(ray); float z = texelFetch(uDepth, px, 0).r, w = z > 0.0 ? linearDepth(z) : 1e5; vec3 rel = ray * w, sum = vec3(0.0); float len = length(rel);
  if (z > 0.0) {
    vec3 v = vAt.xyz - rel; float d2 = dot(v, v), R = vAt.w;
    if (d2 < R * R) {
      vec4 a = texelFetch(uG0, px, 0), b = texelFetch(uG1, px, 0); float model = floor(b.w);
      if (model != 3.0) { // paper glows by itself
        vec3 N = octDecode(b.xy), L = v * inversesqrt(d2); float nl = dot(N, L), wrap = model == 1.0 ? 0.55 + 0.45 * abs(nl) : saturate(nl * 0.85 + 0.15), edge = sq(saturate(1.0 - sq(d2 / (R * R))));
        sum = a.rgb * vGlow.rgb * wrap * edge * a.a / (d2 + vGlow.w * vGlow.w);
      }
    }
  }
  // the air round it: what a lamp throws into the haze along this line of sight, up to whatever stands behind
  float along = dot(vAt.xyz, dir), h = sqrt(max(dot(vAt.xyz, vAt.xyz) - along * along, 0.0) + vGlow.w * vGlow.w), haze = (atan((min(len, 400.0) - along) / h) + atan(along / h)) / h; haze = max(0.0, haze - 3.1416 / vAt.w) * 0.0045;
  sum += vGlow.rgb * haze; if (max3(sum) < 1e-5) discard; o = vec4(sum * fogThrough(uPierce * fogDepth(vAt.xyz)), 0.0);
}`;

/**
 * Paper lanterns, stone lanterns, lit windows: each throws its light on what stands round it and into the haze. The nearest few dozen are
 * drawn as additions to the lit picture, one square each; there are no shadows, the lamps are weak and hang free.
 */
export class Lanterns implements Veil {
  order = 2; lamps = new Float32Array(0); /** how much of the air's thickness their light has to get through: below 1 they carry farther than anything else out there */ pierce = 1; private p: Program; private at = new Float32Array(MOST * 4); private glow = new Float32Array(MOST * 4); private near: { i: number; d: number }[] = [];
  constructor(private r: Renderer) { this.p = r.g.program('fx:lanterns', VERTEX, FRAGMENT); }
  draw(c: VeilContext) {
    const L = this.lamps, n = L.length / LAMP; if (!n) return; const [ex, ey, ez] = this.r.view.pos, back = this.r.view.back, near = this.near; let k = 0;
    for (let i = 0; i < n; i++) {
      const o = i * LAMP, x = L[o] - ex, y = L[o + 1] - ey, z = L[o + 2] - ez, d = Math.hypot(x, y, z); if (d > RANGE || x * back[0] + y * back[1] + z * back[2] > L[o + 3]) continue; // behind us
      const e = near[k] ??= { i: 0, d: 0 }; e.i = i; e.d = d; k++;
    }
    if (!k) return; for (let i = k; i < near.length; i++) near[i].d = 1e9; near.sort((a, b) => a.d - b.d); k = Math.min(k, MOST);
    for (let q = 0; q < k; q++) {
      const { i, d } = near[q], o = i * LAMP, far = Math.min(1, Math.max(0, (RANGE - d) / 30)), breath = far * (1 + 0.05 * Math.sin(c.time * 2.1 + i * 2.4) + 0.03 * Math.sin(c.time * 5.3 + i * 5.1));
      this.at.set([L[o] - ex, L[o + 1] - ey, L[o + 2] - ez, L[o + 3]], q * 4); this.glow.set([L[o + 4] * breath, L[o + 5] * breath, L[o + 6] * breath, L[o + 7]], q * 4);
    }
    const p = this.p.use(), [g0, g1] = c.solid; c.bind(p); p.t('uG0', g0).t('uG1', g1).f('uPierce', this.pierce).v('uAt', this.at).v('uGlow', this.glow); c.g.blend('premultiplied'); c.g.drawEmpty(6, k);
  }
}
