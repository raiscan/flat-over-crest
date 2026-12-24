import type { PropPlacement } from '../../contracts.ts';
import { ATTR, type Mesh, type Program } from '../gl.ts';
import type { Renderer } from '../renderer.ts';
import { FROM_VERTEX, HEAD, VEIL_GLSL, type Veil, type VeilContext } from '../veil.ts';

/** The reflectors on the yellow posts throw the light of the lamps straight back: far ahead, where the road itself is black on black, they draw it as a string of small lights. */
const VERTEX = `${HEAD}${FROM_VERTEX}${VEIL_GLSL}
in vec4 aInstance; uniform vec4 uGlint; out vec2 vUV; out vec3 vRel; flat out vec3 vCol;
const vec2 CORNER[6] = vec2[6](vec2(-1, -1), vec2(1, -1), vec2(1, 1), vec2(-1, -1), vec2(1, 1), vec2(-1, 1));
void main() {
  vec3 rel = aInstance.xyz - uCam.xyz; float dist = length(rel); gl_Position = vec4(-3.0, -3.0, 0.5, 1.0); if (dist > 320.0 || dist < 1.0) return;
  vec3 L; float back = luma(lampAt(rel, L)) * (0.4 + dist * dist * 0.004), face = abs(dot(rel / dist, vec3(sin(aInstance.w), 0.0, cos(aInstance.w)))); if (back < 1e-4) return;
  vec2 k = CORNER[gl_VertexID]; float pix = dist * length(uRay2.xyz) * 2.0 * uRes.w; vec2 size = vec2(0.032 * face, 0.09), wide = max(size, vec2(pix * 0.8));
  vec3 side = normalize(vec3(-rel.z, 0.0, rel.x)), pos = rel * (1.0 - 0.10 / dist) + side * k.x * wide.x + vec3(0.0, k.y * wide.y, 0.0); vUV = k; vRel = pos;
  vCol = vec3(1.0, 0.94, 0.80) * uGlint.x * min(back * uGlint.y, 1.0) * min(1.0, 0.25 + size.x * size.y / (wide.x * wide.y)) * smoothstep(320.0, 150.0, dist) * smoothstep(0.2, 0.6, face); gl_Position = uVP * vec4(pos, 1.0);
}`;
const FRAGMENT = `${HEAD}${VEIL_GLSL}
in vec2 vUV; in vec3 vRel; flat in vec3 vCol; layout(location = 0) out vec4 o;
void main() { float w = 1.0 / gl_FragCoord.w, a = smoothstep(1.0, 0.7, max(abs(vUV.x), abs(vUV.y))) * saturate((sceneW(gl_FragCoord.xy) - w) / 0.1 + 1.0); if (a < 0.01) discard; o = inAirGlow(vCol * a, vRel); }`;
export class Glints implements Veil {
  order = -17; private p: Program; private mesh: Mesh | null = null; private count = 0;
  /** brightest reflector against middle grey, and how little light is enough for it. For trying out */ bright = 6; keen = 0.6;
  constructor(private r: Renderer) { this.p = r.g.program('lava:glints', VERTEX, FRAGMENT); }
  load(props: readonly PropPlacement[]) {
    this.clear(); const v: number[] = []; for (const p of props) if (p.type === 'stika') v.push(p.x, p.y + 0.83, p.z, p.yaw); this.count = v.length / 4;
    if (v.length) this.mesh = this.r.g.mesh({ data: [{ bytes: new Float32Array(v), stride: 16, attributes: [{ name: 'aInstance', loc: ATTR.instance, size: 4, type: 'f32', offset: 0, divisor: 1 }] }], count: 6 });
  }
  clear() { this.r.g.freeMesh(this.mesh); this.mesh = null; }
  draw(c: VeilContext) { if (!this.mesh) return; const p = this.p.use(); c.bind(p); p.f('uGlint', 0.18 / this.r.air.exposure * this.bright, this.keen, 0, 0); c.g.blend('add'); c.g.draw(this.mesh, this.count, 0, 6); c.g.blend('premultiplied'); }
}
