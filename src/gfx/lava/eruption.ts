import type { Ground, PropPlacement } from '../../contracts.ts';
import type { Mesh, Program, Tex } from '../gl.ts';
import { ATTR } from '../gl.ts';
import type { Renderer } from '../renderer.ts';
import { FROM_VERTEX, HEAD, VEIL_GLSL, type Veil, type VeilContext } from '../veil.ts';

/**
 * The mountain on the horizon at work: a fountain of lava that rises and sinks, clots that fly and fall back and lie glowing on the flank, streams that run down
 * from the broken rim, and a column of smoke that leans with the wind and is lit from below. Three kilometres away nothing of it is stored; everything follows from the clock.
 */
const CLOTS = 1500, CLOUDS = 46, SLOT = 15, LINGER = 105;

const COMMON_GLSL = `
uniform vec4 uCrater; // relative to the camera; w = height of the cone
uniform float uSmoulder; uniform vec4 uFire;   // how bright open melt is, seconds, how high the fountain stands
/** the colour of something this hot: 0.3 dark red, 0.7 orange, 1 and more yellow */
vec3 ember(float h) { h = max(h, 0.0); return vec3(pow(h, 1.8), 0.34 * pow(h, 3.0), 0.020 * pow(h, 5.0)); }
/** how hard it throws at a moment: it never stops, but it breathes, slowly */
float force(float t) { return 0.80 + 0.30 * (vnoise(vec2(t * 0.17, 3.0)) * 0.7 + vnoise(vec2(t * 0.61, 8.0)) * 0.3) - 0.08; }
const vec2 CORNER[6] = vec2[6](vec2(-1, -1), vec2(1, -1), vec2(1, 1), vec2(-1, -1), vec2(1, 1), vec2(-1, 1));
#define GONE vec4(-3.0, -3.0, 0.5, 1.0)
`;
const CLOT_VERTEX = `${HEAD}${FROM_VERTEX}${VEIL_GLSL}${COMMON_GLSL}
out vec2 vUV; flat out vec3 vCol; out vec3 vRel;
void main() {
  float at = uFire.y + float(gl_InstanceID) * ${(SLOT / CLOTS).toFixed(6)}, turn = floor(at / ${SLOT}.0), age = at - turn * ${SLOT}.0; uint id = uint(gl_InstanceID) + uint(int(turn) & 65535) * ${CLOTS}u;
  vec4 h = rnd4(id * 2654435761u + 11u); vec2 h2 = rnd2(id * 40503u + 5u); float big = h2.y * h2.y;
  float a = h.y * 6.2832, lean = 0.02 + 0.17 * h.z * h.z, v0 = uFire.z * (0.42 + 0.58 * sqrt(h.x)) * force(uFire.y - age) * (1.0 - 0.8 * lean);
  vec3 dir = normalize(vec3(cos(a) * lean, 1.0, sin(a) * lean)), wind = vec3(uWind.x, 0.0, uWind.y) * uWind.z * 5.0;
  vec3 p = dir * v0 * age - vec3(0.0, 4.905 * age * age, 0.0) + wind * age * age * 0.045, v = dir * v0 - vec3(0.0, 9.81 * age, 0.0) + wind * age * 0.09; p.xz += (h.wx - 0.5) * 34.0;
  // what comes down lies on the slope and goes dark there
  float far = length(p.xz), floorY = -30.0 - 0.47 * max(far - 85.0, 0.0), lies = 0.0; if (p.y < floorY && age > 1.0) { lies = saturate((floorY - p.y) / 60.0); p.y = floorY; v *= 0.0; }
  float hot = (1.22 - 0.052 * age * (1.4 - big)) * (0.86 + 0.28 * h.w) - lies * 1.1; vec3 rel = uCrater.xyz + p; float dist = length(rel);
  if (hot < 0.25) { gl_Position = GONE; return; }
  float pix = dist * length(uRay2.xyz) * 2.0 * uRes.w, size = mix(0.7, 3.4, big), hw = max(size, pix * 0.55); vec3 smear = v * 0.11; float len = length(smear);
  vec3 an = len > 1e-3 ? smear / len : vec3(0.0, 1.0, 0.0), side = normalize(cross(an, rel)); vec2 k = CORNER[gl_VertexID];
  vec3 pos = rel - smear * (0.5 - 0.5 * k.y) + an * k.y * hw + side * k.x * hw; gl_Position = uVP * vec4(pos, 1.0); vUV = k; vRel = pos;
  vCol = ember(hot) * uFire.x * (size / hw) * (0.75 + 0.5 * h2.x);
}`;
const CLOT_FRAGMENT = `${HEAD}${VEIL_GLSL}
in vec2 vUV; flat in vec3 vCol; in vec3 vRel; layout(location = 0) out vec4 o;
void main() { float a = saturate(1.0 - dot(vUV, vUV)); a *= inFront(gl_FragCoord.xy, 1.0 / gl_FragCoord.w, 8.0) * 1.6; if (a < 0.01) discard; o = inAirGlow(vCol * a, vRel); }`;

/** kind 0: the light of it all in the air around; 1: the body of the fountain */
const BODY_VERTEX = `${HEAD}${FROM_VERTEX}${VEIL_GLSL}${COMMON_GLSL}
uniform vec4 uBody; out vec2 vUV; out vec3 vRel;
void main() { vec2 k = CORNER[gl_VertexID]; vec3 d = normalize(vec3(uCrater.x, 0.0, uCrater.z)), side = vec3(-d.z, 0.0, d.x); vRel = uCrater.xyz - d * 20.0 + side * k.x * uBody.x + vec3(0.0, uBody.z + k.y * uBody.y, 0.0); vUV = k; gl_Position = uVP * vec4(vRel, 1.0); }`;
const BODY_FRAGMENT = `${HEAD}${VEIL_GLSL}${COMMON_GLSL}
uniform vec4 uBody; in vec2 vUV; in vec3 vRel; layout(location = 0) out vec4 o;
void main() {
  float front = inFront(gl_FragCoord.xy, 1.0 / gl_FragCoord.w, 30.0), t = uFire.y;
  if (uBody.w < 0.5) { // its light in the smoke and in the air: brightest over the crater, never a disc with an edge
    vec2 q = vUV * vec2(1.0, vUV.y > 0.0 ? 0.8 : 1.9); float r = length(q), g = exp(-r * 4.2) * smoothstep(1.0, 0.55, max(abs(vUV.x), abs(vUV.y))); front = (0.35 + 0.65 * front) * smoothstep(12.0, 500.0, sceneW(gl_FragCoord.xy)); // the air between here and there glows, a car's roof does not
    if (g < 0.002) discard; o = inAirGlow(vec3(1.0, 0.27, 0.055) * g * uFire.x * uSmoulder * 0.062 * (0.75 + 0.45 * force(t)) * front, vRel * 0.6); return;
  }
  float y = vUV.y * 0.5 + 0.5, f = force(t - y * 3.0), high = y / (0.55 + 0.45 * f), x = vUV.x + (vnoise(vec2(y * 3.0 - t * 0.30, 1.0)) - 0.5) * 0.16 * y;
  float wide = 0.085 + 0.24 * sqrt(max(y, 0.0)) * (1.0 - 0.45 * high), core = exp(-sq(x / wide)), up = saturate(1.0 - high);
  // jets climb quickly in the middle, a curtain falls at the sides
  float jet = fbm2(vec2(x * 15.0, y * 6.5 - t * 0.85)), veil = fbm2(vec2(x * 21.0 + 7.0, y * 9.0 + t * 0.55)), body = mix(veil, jet, saturate(core * 1.3 - 0.15));
  float hot = core * pow(up, 0.55) * smoothstep(0.24, 0.80, body + 0.32 * up * core) * smoothstep(0.0, 0.03, y); if (hot < 0.01) discard;
  o = inAirGlow(ember(0.42 + 0.92 * hot * (0.6 + 0.4 * up)) * uFire.x * 0.75 * smoothstep(0.0, 0.35, hot) * front, vRel);
}`;

const SMOKE_VERTEX = `${HEAD}${FROM_VERTEX}${VEIL_GLSL}${COMMON_GLSL}
out vec2 vUV; out vec3 vRel; flat out vec4 vCol; flat out vec3 vTop; flat out vec3 vFire; flat out vec2 vTurn;
void main() {
  // oldest first, so that the young smoke lies in front of what has drifted off
  float beat = ${(LINGER / CLOUDS).toFixed(4)}, n = floor(uFire.y / beat), born = n - float(${CLOUDS - 1} - gl_InstanceID), age = uFire.y - born * beat, t = age / ${LINGER}.0; vec4 h = rnd4(uint(int(born) & 0xffffff) * 2654435761u + 3u);
  float climb = 26.0 * (1.0 - exp(-age * 0.07)) / 0.07 * (0.8 + 0.4 * h.x) + 2.4 * age, s = 44.0 + 330.0 * pow(t, 0.72) * (0.75 + 0.5 * h.y);
  vec3 p = vec3(uWind.x, 0.0, uWind.y) * (1.6 + uWind.z * 6.0) * age * (0.35 + 0.65 * smoothstep(0.0, 0.5, t)) + vec3((h.z - 0.5) * s * 0.5, 40.0 + climb, (h.w - 0.5) * s * 0.5), rel = uCrater.xyz + p;
  float a = 6.2832 * h.x + age * 0.02 * (h.y - 0.5), ca = cos(a), sa = sin(a); vec3 back = -normalize(rel), R = normalize(cross(vec3(0.0, 1.0, 0.0), back)), U = cross(back, R), r2 = R * ca + U * sa, u2 = U * ca - R * sa;
  vec2 k = CORNER[gl_VertexID]; vec3 pos = rel + (r2 * k.x + u2 * k.y) * s; gl_Position = uVP * vec4(pos, 1.0); float tile = floor(h.w * 12.0); vUV = (vec2(mod(tile, 4.0), 3.0 - floor(tile * 0.25)) + vec2(k.x * 0.5 + 0.5, 0.5 - k.y * 0.5)) * 0.25; vRel = pos;
  vTurn = vec2(dot(r2, vec3(0.0, 1.0, 0.0)), dot(u2, vec3(0.0, 1.0, 0.0)));
  float close = exp(-length(p) / 330.0); vFire = vec3(1.0, 0.30, 0.06) * uFire.x * uSmoulder * (0.115 * close + 0.010 * exp(-length(p) / 900.0)) * force(uFire.y);
  vTop = shIrradiance(vec3(0.0, 1.0, 0.0)) / PI; vCol = vec4(vec3(0.075, 0.070, 0.070) * (0.85 + 0.4 * h.z), 0.80 * smoothstep(0.0, 0.06, t) * pow(1.0 - t, 1.1));
}`;
const SMOKE_FRAGMENT = `${HEAD}${VEIL_GLSL}
in vec2 vUV; in vec3 vRel; flat in vec4 vCol; flat in vec3 vTop; flat in vec3 vFire; flat in vec2 vTurn; uniform sampler2D uPuffA, uPuffB; layout(location = 0) out vec4 o;
void main() {
  vec4 A = textureLod(uPuffA, vUV, 0.0); vec3 B = textureLod(uPuffB, vUV, 0.0).rgb; A.rgb *= A.rgb; B *= B; float alpha = A.a * vCol.a * inFront(gl_FragCoord.xy, 1.0 / gl_FragCoord.w, 60.0); if (alpha < 0.003) discard;
  // the picture knows how it looks lit from its own six sides: take those that are up and down now
  vec2 w = vTurn * vTurn; float up = (vTurn.x > 0.0 ? A.r : B.r) * w.x + (vTurn.y > 0.0 ? A.g : B.g) * w.y, down = (vTurn.x > 0.0 ? B.r : A.r) * w.x + (vTurn.y > 0.0 ? B.g : A.g) * w.y;
  o = inAir(vCol.rgb * vTop * (0.35 + 1.5 * up) * 3.0 + vFire * (0.12 + 1.25 * down + 0.25 * B.b), alpha, vRel);
}`;

const STREAM_VERTEX = `${HEAD}${FROM_VERTEX}${VEIL_GLSL}${COMMON_GLSL}
in vec3 aPosition; in vec3 aUv; out vec3 vAt; out vec3 vRel;
void main() { vRel = aPosition - uCam.xyz; vRel -= normalize(vRel) * 12.0; vAt = aUv; gl_Position = uVP * vec4(vRel, 1.0); }`;
const STREAM_FRAGMENT = `${HEAD}${VEIL_GLSL}${COMMON_GLSL}
in vec3 vAt; in vec3 vRel; layout(location = 0) out vec4 o; // metres down, -1..1 across, how far 0..1
void main() {
  float t = uFire.y, edge = 1.0 - smoothstep(0.35, 1.0, abs(vAt.y) + 0.35 * (vnoise(vec2(vAt.x * 0.05, 5.0)) - 0.5)), run = 0.55 * vnoise(vec2(vAt.x * 0.035 - t * 0.16, vAt.y * 1.5)) + 0.45 * vnoise(vec2(vAt.x * 0.12 - t * 0.33, vAt.y * 3.0 + 4.0));
  float hot = edge * (0.62 + 0.75 * run) * (1.02 - 0.62 * vAt.z * vAt.z), soft = saturate((sceneW(gl_FragCoord.xy) - 1.0 / gl_FragCoord.w) / 14.0 + 1.0) * smoothstep(1.0, 0.86, vAt.z); if (hot * soft < 0.05) discard;
  o = inAirGlow(ember(hot) * uFire.x * 0.55 * soft, vRel);
}`;

export class Eruption implements Veil {
  order = -10; private clots: Program; private body: Program; private smoke: Program; private stream: Program; private a: Tex | null = null; private b: Tex | null = null; private streams: Mesh | null = null; private at: [number, number, number] | null = null; private tall = 300;
  /** open melt against a white sheet in this light; metres a second out of the crater. For trying out */ bright = 11; speed = 84; /** how much of its light hangs in the smoke and the air around */ smoulder = 1;
  constructor(private r: Renderer) {
    const g = r.g; this.clots = g.program('lava:clots', CLOT_VERTEX, CLOT_FRAGMENT); this.body = g.program('lava:fountain', BODY_VERTEX, BODY_FRAGMENT); this.smoke = g.program('lava:smoke', SMOKE_VERTEX, SMOKE_FRAGMENT); this.stream = g.program('lava:streams', STREAM_VERTEX, STREAM_FRAGMENT);
  }
  async load(props: readonly PropPlacement[], ground: Ground): Promise<void> {
    this.clear(); const g = this.r.g, p = props.find(p => p.type === 'volcano'); if (!p) return;
    [this.a, this.b] = await Promise.all([this.r.pictures.get('fx/puff_a.webp', 'data', 'clamp', 1), this.r.pictures.get('fx/puff_b.webp', 'data', 'clamp', 1)]);
    // the rim is lowest towards the road (coneHeight in src/stage/lava.ts): from there it runs down, looking for the steepest way
    const v: number[] = [], index: number[] = [], l = Math.hypot(p.x, p.z), ux = -p.x / l, uz = -p.z / l;
    for (const [turn, wide, from, len] of [[0.05, 17, 96, 1240], [-0.42, 11, 104, 860], [0.40, 10, 104, 980], [-0.14, 9, 430, 820]] as const) {
      const c = Math.cos(turn), s = Math.sin(turn); let dx = ux * c - uz * s, dz = uz * c + ux * s, x = p.x + dx * from, z = p.z + dz * from; const base = v.length / 6, n = Math.floor(len / 14); let phase = turn * 40;
      for (let i = 0; i <= n; i++) {
        const y = ground.height(x, z), w = wide * (0.8 + 0.4 * Math.sin(i * 0.7 + phase)) * (1 - 0.45 * (i / n)); for (const e of [-1, 0, 1]) v.push(x - dz * w * e, Math.max(y, ground.height(x - dz * w * e, z + dx * w * e)) + 2.5, z + dx * w * e, i * 14, e, i / n);
        if (i < n) for (const k of [0, 1]) { const o = base + i * 3 + k; index.push(o, o + 1, o + 3, o + 3, o + 1, o + 4); }
        const gx = ground.height(x + 20, z) - ground.height(x - 20, z), gz = ground.height(x, z + 20) - ground.height(x, z - 20), g2 = Math.hypot(gx, gz) + 2, wig = 0.055 * Math.sin(i * 0.31 + phase) + 0.05 * Math.sin(i * 0.83 + phase * 2.3);
        dx += -gx / g2 * 0.25 - dz * wig; dz += -gz / g2 * 0.25 + dx * wig; const m = Math.hypot(dx, dz); dx /= m; dz /= m; x += dx * 14; z += dz * 14;
      }
    }
    this.streams = g.mesh({ data: [{ bytes: new Float32Array(v), stride: 24, attributes: [{ name: 'aPosition', loc: ATTR.position, size: 3, type: 'f32', offset: 0 }, { name: 'aUv', loc: ATTR.uv, size: 3, type: 'f32', offset: 12 }] }], index: new Uint32Array(index) });
    this.tall = p.n ?? 300; this.at = [p.x, p.y, p.z];
  }
  clear() { for (const t of [this.a, this.b]) if (t) this.r.pictures.drop(t); this.a = this.b = null; this.r.g.freeMesh(this.streams); this.streams = null; this.at = null; }
  draw(c: VeilContext) {
    if (!this.at || !this.a || !this.b) return; const g = c.g, e = this.r.view.pos, [x, y, z] = this.at, white = 0.18 / this.r.air.exposure * this.bright;
    const set = (p: Program) => { p.use(); c.bind(p); return p.f('uCrater', x - e[0], y - e[1], z - e[2], this.tall).f('uFire', white, c.time, this.speed, 0); };
    let p = set(this.body); g.blend('add'); p.f('uBody', 1500, 1300, 160, 0).f('uSmoulder', this.smoulder); g.drawEmpty(6);
    p = set(this.stream); if (this.streams) g.draw(this.streams);
    p = set(this.smoke).t('uPuffA', this.a).t('uPuffB', this.b).f('uSmoulder', this.smoulder); g.blend('premultiplied'); g.drawEmpty(6, CLOUDS); g.blend('add');
    p = set(this.body).f('uBody', 190, 195, 160, 1); g.drawEmpty(6);
    set(this.clots); g.drawEmpty(6, CLOTS); g.blend('premultiplied');
  }
}
