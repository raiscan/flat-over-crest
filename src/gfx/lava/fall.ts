import type { PropPlacement } from '../../contracts.ts';
import { ATTR, type Mesh, type Program } from '../gl.ts';
import type { Renderer } from '../renderer.ts';
import { FROM_VERTEX, HEAD, VEIL_GLSL, type Veil, type VeilContext } from '../veil.ts';

/**
 * Water that falls over the cliff. It leaves the edge with a little speed, is a smooth sheet for a moment, tears into strands and arrives as white rain.
 * What the picture shows at a height is what left the edge as long ago as it takes to fall there: so it hurries more and more on its way down, like water does.
 */
const ROWS = 22, COLS = 10, SHEETS = 3;
const VERTEX = `${HEAD}${FROM_VERTEX}${VEIL_GLSL}
uniform vec4 uFoot, uWay; // foot of the fall seen from the camera, height; the way it faces (x, z), half width, 0
out vec3 vAt; out vec3 vRel; out vec3 vLight; flat out float vSheet;
const vec2 CORNER[6] = vec2[6](vec2(0, 0), vec2(1, 0), vec2(1, 1), vec2(0, 0), vec2(1, 1), vec2(0, 1));
void main() {
  int cell = gl_VertexID / 6, sheet = cell / ${ROWS * COLS}, in_ = cell - sheet * ${ROWS * COLS}; vec2 k = (vec2(float(in_ % ${COLS}), float(in_ / ${COLS})) + CORNER[gl_VertexID % 6]) / vec2(${COLS}.0, ${ROWS}.0);
  float s = float(sheet), u = k.x * 2.0 - 1.0, down = k.y * uFoot.w, tau = sqrt(down * 0.204), wide = uWay.z * (0.86 + 0.16 * tau + 0.10 * s), out_ = 0.25 + (1.15 + 0.35 * s + 0.35 * vnoise(vec2(u * 1.7 + s * 5.0, 3.0))) * tau;
  // the edge of the rock is not a ruler
  float lip = 0.35 * (vnoise(vec2(u * 2.3, s + 1.0)) - 0.5) - 0.22 * u * u; vec3 way = vec3(uWay.x, 0.0, uWay.y), side = vec3(uWay.y, 0.0, -uWay.x);
  vRel = uFoot.xyz + vec3(0.0, uFoot.w - down + lip * (1.0 - k.y), 0.0) + way * out_ + side * u * wide; vAt = vec3(u * wide, down, tau); vSheet = s; vLight = speckLight(vRel + way * 0.6, 0.5, 0.35); gl_Position = uVP * vec4(vRel, 1.0);
}`;
const FRAGMENT = `${HEAD}${VEIL_GLSL}
uniform vec4 uFoot, uWay; in vec3 vAt; in vec3 vRel; in vec3 vLight; flat in float vSheet; layout(location = 0) out vec4 o;
void main() {
  float left = uTime.x - vAt.z, x = vAt.x + vSheet * 3.7, w = 1.0 / gl_FragCoord.w; // when this water left the edge
  float strand = 0.62 * vnoise(vec2(x * 3.1, left * 1.7)) + 0.38 * vnoise(vec2(x * 8.7 + 4.0, left * 3.9)), rain = 0.6 * vnoise(vec2(x * 15.0, left * 9.0)) + 0.4 * vnoise(vec2(x * 31.0, left * 17.0 + 7.0));
  rain = mix(rain, 0.5, smoothstep(0.02, 0.08, fwidth(x))); float torn = smoothstep(0.1, 1.0, vAt.z), thick = strand + (rain - 0.5) * mix(0.25, 0.85, torn), edge = 1.0 - smoothstep(0.62, 1.0, abs(vAt.x) / (uWay.z * (0.86 + 0.16 * vAt.z + 0.10 * vSheet)) + (strand - 0.5) * 0.5);
  float a = smoothstep(mix(0.12, 0.36, torn), mix(0.42, 0.74, torn), thick) * edge * mix(0.62, 0.80, torn) * (vSheet > 1.5 ? 0.6 : 1.0) * inFront(gl_FragCoord.xy, w, 0.35) * smoothstep(0.0, 0.25, vAt.y + 0.1); if (a < 0.01) discard;
  o = inAir(vLight * mix(vec3(0.42, 0.52, 0.56), vec3(0.82, 0.86, 0.88), saturate(thick * 1.1 + torn * 0.2)), a, vRel);
}`;
export class Fall implements Veil {
  order = -30; private p: Program; private falls: PropPlacement[] = [];
  constructor(private r: Renderer) { this.p = r.g.program('lava:fall', VERTEX, FRAGMENT); }
  load(props: readonly PropPlacement[]) { this.falls = props.filter(p => p.type === 'fall').map(p => ({ ...p, x: p.x - Math.sin(p.yaw) * 0.8, z: p.z - Math.cos(p.yaw) * 0.8 })); } // marked where it lands; it comes down closer to the rock
  clear() { this.falls = []; }
  draw(c: VeilContext) {
    const e = this.r.view.pos; for (const f of this.falls) { if (Math.hypot(f.x - e[0], f.z - e[2]) > 900) continue;
      const p = this.p.use(); c.bind(p); p.f('uFoot', f.x - e[0], f.y - e[1], f.z - e[2], f.n ?? 9).f('uWay', Math.sin(f.yaw), Math.cos(f.yaw), f.wide?.[0] ?? 1.7, 0); c.g.drawEmpty(6 * ROWS * COLS * SHEETS); }
  }
}

/** Panes with somebody at home behind them: where they are in the farm (art/lava/models.py), in metres from its foot, facing along +z. */
const PANES: [x: number, y: number, z: number][] = [[-5.55, 1.05, 0.09], [1.05, 1, 0.44], [-1.65, 1, 0.44], [-0.3, 2.95, 0.44], [4.85, 1.05, 0.09], [10.55, 1, 0.24], [9.8, 2.95, 0.24]];
const PANE_VERTEX = `${HEAD}${FROM_VERTEX}${VEIL_GLSL}
in vec3 aPosition; in vec2 aUv; out vec2 vUV; out vec3 vRel;
void main() { vRel = aPosition - uCam.xyz; vRel -= normalize(vRel) * 0.03; vUV = aUv; gl_Position = uVP * vec4(vRel, 1.0); }`;
const PANE_FRAGMENT = `${HEAD}${VEIL_GLSL}
uniform vec4 uHome; in vec2 vUV; in vec3 vRel; layout(location = 0) out vec4 o;
void main() {
  float w = 1.0 / gl_FragCoord.w; vec2 q = vUV, px = fwidth(q) * 0.75; float bar = min(abs(q.x - 0.5), min(abs(q.y - 0.36), abs(q.y - 0.68))), rim = min(min(q.x, 1.0 - q.x), min(q.y, 1.0 - q.y)), open = smoothstep(0.035 - px.x, 0.035 + px.x, bar) * smoothstep(0.02, 0.05 + px.x, rim);
  float seen = saturate((sceneW(gl_FragCoord.xy) - w) / (0.12 + w * 0.004) + 1.0); o = inAirGlow(vec3(1.0, 0.52, 0.17) * uHome.x * open * seen * (0.55 + 0.45 * q.y) * (0.85 + 0.3 * vnoise(q * 3.0)), vRel);
}`;
export class Panes implements Veil {
  order = -18; private p: Program; private mesh: Mesh | null = null;
  constructor(private r: Renderer) { this.p = r.g.program('lava:panes', PANE_VERTEX, PANE_FRAGMENT); }
  load(props: readonly PropPlacement[]) {
    this.clear(); const v: number[] = [], index: number[] = [];
    for (const f of props) if (f.type === 'turf') { const m = f.n ?? 1, c = Math.cos(f.yaw) * m, s = Math.sin(f.yaw) * m; for (const [x, y, z] of PANES) { const o = v.length / 5; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const X = x + a * 0.35; v.push(f.x + c * X + s * z, f.y + (y + b * 0.35) * m, f.z - s * X + c * z, a * 0.5 + 0.5, b * 0.5 + 0.5); } index.push(o, o + 1, o + 2, o, o + 2, o + 3); } }
    if (v.length) this.mesh = this.r.g.mesh({ data: [{ bytes: new Float32Array(v), stride: 20, attributes: [{ name: 'aPosition', loc: ATTR.position, size: 3, type: 'f32', offset: 0 }, { name: 'aUv', loc: ATTR.uv, size: 2, type: 'f32', offset: 12 }] }], index: new Uint32Array(index) });
  }
  clear() { this.r.g.freeMesh(this.mesh); this.mesh = null; }
  draw(c: VeilContext) { if (!this.mesh) return; const p = this.p.use(); c.bind(p); p.f('uHome', 0.18 / this.r.air.exposure * (this.r.air.windows ?? 0), 0, 0, 0); c.g.blend('add'); c.g.draw(this.mesh); c.g.blend('premultiplied'); }
}
