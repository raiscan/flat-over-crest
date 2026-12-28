import type { Program } from '../gl.ts';
import type { Renderer } from '../renderer.ts';
import { FROM_VERTEX, HEAD, VEIL_GLSL, type Veil, type VeilContext } from '../veil.ts';

/** pieces along the wall and from its foot to its top */
const LONG = 120, TALL = 16;
const VERTEX = `${HEAD}${FROM_VERTEX}${VEIL_GLSL}
uniform vec4 uFoot, uSize; /* its middle, and which way it comes (yaw); half its length, height, how far its ends lie back, time */
out vec3 vRel; out vec3 vLight; out vec2 vAt;
const vec2 CORNER[6] = vec2[6](vec2(0, 0), vec2(1, 0), vec2(1, 1), vec2(0, 0), vec2(1, 1), vec2(0, 1));
void main() {
  int cell = gl_VertexID / 6; vec2 k = (vec2(cell % ${LONG}, cell / ${LONG}) + CORNER[gl_VertexID % 6]) / vec2(${LONG}.0, ${TALL}.0); float u = k.x * 2.0 - 1.0, x = u * uSize.x, t = uSize.w;
  vec2 way = vec2(-sin(uFoot.w), -cos(uFoot.w)), side = vec2(-way.y, way.x); // it leans over its foot, and swells
  float swell = vnoise(vec2(x / 260.0, k.y * 1.7 + t * 0.012)) * 0.6 + vnoise(vec2(x / 95.0 + 7.0, k.y * 3.6 - t * 0.02)) * 0.4, tall = uSize.y * (0.72 + 0.5 * vnoise(vec2(x / 420.0 + 3.0, 1.0))) * (1.0 - 0.72 * u * u * u * u); /* lower and lower towards its ends */
  vec2 p = uFoot.xz + side * x - way * (uSize.z * u * u) + way * (90.0 * swell - 45.0 + 70.0 * k.y * k.y); vec3 world = vec3(p.x, uFoot.y - 14.0 + tall * k.y, p.y);
  vRel = world - uCam.xyz; vAt = vec2(x, k.y); vec3 d = normalize(vRel); vec2 sun = uSun.xz; float lit = saturate(0.35 + 0.65 * dot(normalize(vec3(way.x, 0.35, way.y)), uSun.xyz)) * mix(0.55, 1.15, swell) * mix(0.45, 1.0, k.y);
  vLight = shIrradiance(vec3(0.0, 1.0, 0.0)) * 0.45 + shIrradiance(-d) * 0.35 + uSunCol.rgb * lit * 0.13; gl_Position = uVP * vec4(vRel, 1.0);
}`;
const FRAGMENT = `${HEAD}${VEIL_GLSL}
uniform vec3 uSand; uniform vec4 uFoot, uSize; in vec3 vRel; in vec3 vLight; in vec2 vAt; layout(location = 0) out vec4 o;
float heads(vec2 q) { vec2 c = floor(q), f = fract(q); float m = 1.2; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y), p = o + 0.15 + 0.7 * hash22(c + o) - f; m = min(m, dot(p, p)); } return saturate(1.0 - m); } /* round heads, side by side */
float boil(vec2 q, vec2 push, float t) { return heads(q + push + vec2(t * 0.003, -t * 0.008)) * 0.50 + heads(q * 2.4 + push * 1.3 + vec2(5.0 - t * 0.005, -t * 0.02)) * 0.31 + heads(q * 5.7 + push + vec2(1.0, -t * 0.05)) * 0.14 + heads(q * 13.0 + push + vec2(3.0, -t * 0.09)) * 0.05; }
void main() {
  float w = 1.0 / gl_FragCoord.w, t = uSize.w; vec2 q = vec2(vAt.x, vAt.y * uSize.y) / 340.0; vec2 push = (vec2(vnoise(q * 1.3 + 4.0), vnoise(q * 1.3 + 11.0)) - 0.5) * 0.7;
  float heap = boil(q, push, t), lit = boil(q + vec2(uSun.x * cos(uFoot.w) - uSun.z * sin(uFoot.w), 1.2) * 0.06, push, t);
  // it boils: round heads of sand, one over the other, with dark folds between them; opaque, and only its rim is soft
  float shade = mix(0.70, 1.06, smoothstep(0.40, 0.90, heap)) * mix(0.76, 1.10, vAt.y) * clamp(1.0 + 1.5 * (heap - lit), 0.68, 1.35), top = 1.0 - smoothstep(0.76, 0.93, vAt.y + (0.8 - heap) * 0.55 + (vnoise(vec2(q.x * 0.7, 2.0)) - 0.5) * 0.25), ends = 1.0 - smoothstep(0.72, 1.0, abs(vAt.x) / uSize.x);
  float a = top * ends * inFront(gl_FragCoord.xy, w, 60.0) * smoothstep(25.0, 190.0, length(vRel)); if (a < 0.003) discard; o = inAir(uSand * vLight * shade, a * 0.985, vRel);
}`;

/** A wall of sand that stands across the way, seen from far away, and from so near that one no longer sees its ends. Whoever drives into it finds that it was only air (src/gfx/desert/index.ts makes it thick) */
export class Wall implements Veil {
  order = -2; /** where its foot is, the way it comes, half its length and its height, metres; no height: there is none */ at = [0, 0, 0, 0]; long = 0; tall = 0; back = 0; private p: Program;
  constructor(r: Renderer, private sand: readonly [number, number, number]) { this.p = r.g.program('fx:wall of sand', VERTEX, FRAGMENT); }
  draw(c: VeilContext) { if (!this.tall) return; const p = this.p.use(); c.bind(p); p.f('uFoot', this.at[0]!, this.at[1]!, this.at[2]!, this.at[3]!).f('uSize', this.long, this.tall, this.back, c.time).f('uSand', ...this.sand); c.g.blend('premultiplied'); c.g.drawEmpty(LONG * TALL * 6, 1); }
}
