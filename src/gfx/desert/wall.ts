import type { Program } from '../gl.ts';
import type { Renderer } from '../renderer.ts';
import { FROM_VERTEX, HEAD, VEIL_GLSL, type Veil, type VeilContext } from '../veil.ts';

/** pieces along the wall */
const LONG = 64;
const VERTEX = `${HEAD}${FROM_VERTEX}${VEIL_GLSL}
uniform vec4 uFoot, uSize; /* its middle, and which way it comes (yaw); half its length, height, how far its ends lie back, time */
out vec3 vRel; out vec3 vLight; out vec2 vAt;
const vec2 CORNER[6] = vec2[6](vec2(0, 0), vec2(1, 0), vec2(1, 1), vec2(0, 0), vec2(1, 1), vec2(0, 1));
void main() { // a smooth sheet, bent round whoever looks; all of its shape is in its colours. It reaches down into the ground, so that nobody sees anything beneath it
  vec2 k = CORNER[gl_VertexID % 6]; float u = (float(gl_VertexID / 6) + k.x) / ${LONG}.0 * 2.0 - 1.0, x = u * uSize.x, up = mix(-0.22, 1.1, k.y);
  vec2 way = vec2(-sin(uFoot.w), -cos(uFoot.w)), side = vec2(-way.y, way.x), p = uFoot.xz + side * x - way * (uSize.z * u * u);
  vRel = vec3(p.x, uFoot.y + uSize.y * up, p.y) - uCam.xyz; vAt = vec2(x, up);
  vLight = shIrradiance(vec3(0.0, 1.0, 0.0)) * 0.42 + shIrradiance(-normalize(vRel)) * 0.38 + uSunCol.rgb * 0.10 * saturate(0.35 + 0.65 * dot(normalize(vec3(way.x, 0.35, way.y)), uSun.xyz)); gl_Position = uVP * vec4(vRel, 1.0);
}`;
const FRAGMENT = `${HEAD}${VEIL_GLSL}
uniform vec3 uSand; uniform vec4 uFoot, uSize; in vec3 vRel; in vec3 vLight; in vec2 vAt; layout(location = 0) out vec4 o;
/* round heads, side by side, with soft hollows between them: 0 .. 1 */
float heads(vec2 q) { vec2 c = floor(q), f = fract(q); float s = 0.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), p = g + 0.15 + 0.7 * hash22(c + g) - f; s += exp(-5.0 * dot(p, p)); } return saturate(1.0 + log(s + 1e-4) * 0.27); }
/* q counts in bulges, each two thirds as wide as the wall is high */
float bulge(vec2 q, vec2 push, float t) { return heads(q * vec2(0.72, 1.0) + push + vec2(t * 0.002, -t * 0.005)) * 0.66 + heads(q * 1.9 + push * 1.5 + vec2(4.0 - t * 0.003, -t * 0.012)) * 0.34; }
void main() {
  float w = 1.0 / gl_FragCoord.w, t = uSize.w, far = length(vRel), high = uSize.y, near = smoothstep(26.0 * high, 4.0 * high, far); vec2 q = vec2(vAt.x / high, vAt.y) * 1.5;
  vec2 push = (vec2(vnoise(q * 0.7 + 4.0), vnoise(q * 0.7 + 11.0)) - 0.5) * 1.1; float h = bulge(q, push, t), toward = bulge(q + vec2(uSun.x * cos(uFoot.w) - uSun.z * sin(uFoot.w), 1.3) * 0.10, push, t);
  // one front from end to end: its crest rises and falls over kilometres, and is torn a little; towards the ends it sinks into the haze
  float crest = 0.78 + 0.26 * (vnoise(vec2(q.x * 0.15, 1.0)) - 0.5) + 0.17 * (vnoise(vec2(q.x * 0.46, 5.0)) - 0.5) + 0.17 * (h - 0.6) * near; crest *= 1.0 - 0.9 * smoothstep(0.55, 1.0, abs(vAt.x) / uSize.x);
  float torn = (fbm2(q * 3.1 + vec2(t * 0.004, -t * 0.008)) - 0.5) * 0.10, top = 1.0 - smoothstep(crest - 0.13, crest + 0.05, vAt.y + torn), rise = saturate(vAt.y / crest);
  // the sun gets through where it is thin: pale at the crest, dark and dull at the foot
  float shade = mix(0.66, 1.10, smoothstep(0.0, 0.95, rise)) * mix(1.0, clamp(1.0 + 0.55 * (h - 0.62) + 2.1 * (h - toward), 0.70, 1.26), near); vec3 c = mix(uSand * vec3(1.05, 0.92, 0.74), uSand * vec3(1.28, 1.26, 1.16), smoothstep(0.35, 1.0, rise));
  float a = top * inFront(gl_FragCoord.xy, w, 60.0) * smoothstep(25.0, 190.0, far); if (a < 0.003) discard; o = inAir(c * vLight * shade, a, vRel);
}`;

/** A wall of sand that stands across the way, seen from far away, and from so near that one no longer sees its ends. Whoever drives into it finds that it was only air (src/gfx/desert/index.ts makes it thick) */
export class Wall implements Veil {
  order = -2; /** where its foot is, the way it comes, half its length and its height, metres; no height: there is none */ at = [0, 0, 0, 0]; long = 0; tall = 0; back = 0; private p: Program;
  constructor(r: Renderer, private sand: readonly [number, number, number]) { this.p = r.g.program('fx:wall of sand', VERTEX, FRAGMENT); }
  draw(c: VeilContext) { if (!this.tall) return; const p = this.p.use(); c.bind(p); p.f('uFoot', this.at[0]!, this.at[1]!, this.at[2]!, this.at[3]!).f('uSize', this.long, this.tall, this.back, c.time).f('uSand', ...this.sand); c.g.blend('premultiplied'); c.g.drawEmpty(LONG * 6, 1); }
}
