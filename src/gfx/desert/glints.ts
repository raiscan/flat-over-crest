import type { StageData } from '../../contracts.ts';
import type { Program } from '../gl.ts';
import type { Renderer } from '../renderer.ts';
import { FROM_VERTEX, HEAD, VEIL_GLSL, type Veil, type VeilContext } from '../veil.ts';

/** so many are drawn with one call */
const MOST = 250;
const VERTEX = `${HEAD}${FROM_VERTEX}${VEIL_GLSL}
uniform vec4 uLight[${MOST}]; flat out vec4 vTone; out vec2 vAt; flat out vec3 vRel;
const vec2 CORNER[6] = vec2[6](vec2(-1, -1), vec2(1, -1), vec2(1, 1), vec2(-1, -1), vec2(1, 1), vec2(-1, 1));
void main() { vec4 l = uLight[gl_InstanceID]; vec2 k = CORNER[gl_VertexID]; float far = length(l.xyz), size = max(0.35, far * 0.0032); vRel = l.xyz; vAt = k; vec3 z = l.xyz / far, x = normalize(cross(z, vec3(0, 1, 0))), y = cross(x, z); gl_Position = uVP * vec4(l.xyz + (x * k.x + y * k.y) * size, 1.0);
  float h = fract(l.w * 7.13), blink = 0.82 + 0.18 * sin(uTime.x * (1.5 + 3.0 * h) + l.w * 40.0); vTone = vec4(h < 0.12 ? vec3(0.55, 0.8, 1.0) : h < 0.2 ? vec3(1.0, 0.25, 0.10) : mix(vec3(1.0, 0.55, 0.20), vec3(1.0, 0.82, 0.55), h), blink); }`;
const FRAGMENT = `${HEAD}${VEIL_GLSL}
uniform float uPower; flat in vec4 vTone; in vec2 vAt; flat in vec3 vRel; layout(location = 0) out vec4 o;
void main() { float d = length(vAt), a = exp(-d * d * 7.0) + 0.10 * exp(-d * d * 1.6); if (d > 1.0) discard; float w = 1.0 / gl_FragCoord.w; o = vec4(vTone.rgb * vTone.a * a * uPower * inFront(gl_FragCoord.xy, w, 3.0) * fogThrough(fogDepth(vRel)), 0.0); }`;

/** Lights so far away that each is only a point: a harbour below a pass, a town on the other side of a bay. From 'lights' props: x y z, one after the other */
export class Glints implements Veil {
  order = 1; private at = new Float32Array(0); private far = new Float32Array(MOST * 4); private p: Program;
  constructor(private r: Renderer) { this.p = r.g.program('fx:glints', VERTEX, FRAGMENT); }
  load(stage: StageData): void { this.at = new Float32Array(stage.props.filter(p => p.type === 'lights').flatMap(p => p.path!)); }
  draw(c: VeilContext): void {
    const n = this.at.length / 3; if (!n) return; const [ex, ey, ez] = this.r.view.pos, p = this.p.use(); c.bind(p); p.f('uPower', 2.6 * (this.r.air.windows ?? 1)); c.g.blend('premultiplied');
    for (let from = 0; from < n; from += MOST) { const many = Math.min(MOST, n - from); for (let i = 0; i < many; i++) { const o = (from + i) * 3; this.far[i * 4] = this.at[o]! - ex; this.far[i * 4 + 1] = this.at[o + 1]! - ey; this.far[i * 4 + 2] = this.at[o + 2]! - ez; this.far[i * 4 + 3] = ((from + i) * 0.6180339) % 1; } p.v('uLight', this.far); c.g.drawEmpty(6, many); }
  }
}
