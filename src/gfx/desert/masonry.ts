import type { StageData } from '../../contracts.ts';
import { PIECE, SHAPES, STUFFS, archOf } from '../../stage/place/masonry.ts';
import { sphereVisible } from '../frame.ts';
import type { Mesh } from '../gl.ts';
import { uploadPart, type Part } from '../glb.ts';
import type { Drawable, Renderer } from '../renderer.ts';
import { CRAZED } from '../roads.ts';
import { bindShadow, compileSurface, type SurfaceDef, type SurfacePrograms } from '../surface.ts';
import { plough } from './plough.ts';

/** Houses, towers, ships and walls made of plain pieces (src/stage/place/masonry.ts): what they are made of is painted by the shader, metre by metre, so nothing has to be downloaded */
const surface: SurfaceDef = {
  name: 'masonry', varyings: ['vec2 vUV', 'vec4 vWhat', 'vec3 vAt'],
  vertexHead: `layout(location = 0) in vec3 aPosition; layout(location = 1) in vec3 aNormal; layout(location = 3) in vec2 aUv; layout(location = 5) in uvec4 aExtra; uniform vec4 uAt; /* where its zero lies */`,
  vertex: `rel = uAt.xyz - uCam.xyz + aPosition; prevRel = rel + uCamDelta.xyz; normal = aNormal; vUV = aUv; vWhat = vec4(aExtra); vAt = aPosition + mod(uAt.xyz, 64.0);`,
  surfaceHead: `uniform float uHome; ${CRAZED}
/* rows of stones or bricks: how far one is from the nearest joint, and a number for each stone */
vec2 course(vec2 p, vec2 size) { p.y /= size.y; float row = floor(p.y); p.x = p.x / size.x + 0.5 * mod(row, 2.0) + 0.17 * hash21(vec2(row, 3.0)); vec2 f = fract(p); return vec2(min(min(f.x, 1.0 - f.x) * size.x, min(f.y, 1.0 - f.y) * size.y), hash21(vec2(floor(p.x), row))); }
/* which way lumps of snow lean */
vec3 dents(vec3 p) { return vec3(vnoise(p.yz) + 0.5 * vnoise(p.zy * 2.7 + 3.0), vnoise(p.zx + 7.0) + 0.5 * vnoise(p.xz * 2.7 + 5.0), vnoise(p.xy + 13.0) + 0.5 * vnoise(p.yx * 2.7 + 9.0)) - 0.75; }`,
  surface: `
    bool heap = vUV.x > 3.0; if (!heap && dot(s.geo, s.rel) > 0.0) s.geo = s.normal = -s.geo; int what = int(vWhat.x + 0.5), win = int(vWhat.y + 0.5); float tone = vWhat.z / 255.0, seed = vWhat.w / 255.0; vec3 N = s.geo, c = vec3(0.5); float r = 0.85, flat_ = smoothstep(0.7, 0.8, abs(N.y));
    vec2 side = normalize(vec2(-N.z, N.x) + 1e-5), p = flat_ > 0.5 ? vAt.xz : vec2(dot(vAt.xz, side), vAt.y); if (abs(N.y) > 0.25 && abs(N.y) < 0.98) p = vec2(dot(vAt.xz, side), vAt.y / sqrt(max(0.05, 1.0 - N.y * N.y))); /* on a roof: along the eaves, and up the slope */
    float dist = length(s.rel), px = max(length(dFdx(p)), length(dFdy(p))), fine = 1.0 - smoothstep(0.02, 0.09, px), n1 = vnoise(p * 1.7 + seed * 40.0), n2 = vnoise(p * 9.0), n3 = vnoise(p * 0.35 + seed * 17.0);
    if (what == 0) { c = mix(mix(vec3(0.60, 0.52, 0.40), vec3(0.52, 0.32, 0.22), smoothstep(0.2, 0.45, tone)), mix(vec3(0.62, 0.60, 0.55), vec3(0.34, 0.42, 0.44), smoothstep(0.7, 0.9, tone)), smoothstep(0.45, 0.65, tone)) * (0.78 + 0.34 * n3 + 0.10 * (n1 - 0.5)); }
    else if (what == 1) { vec2 q = course(p, vec2(0.92, 0.42)); c = vec3(0.60, 0.55, 0.45) * (0.55 + 0.75 * tone) * (0.86 + 0.24 * q.y) * (0.86 + 0.22 * n3); c *= 1.0 - 0.45 * fine * (1.0 - smoothstep(0.006, 0.022 + px, q.x)); }
    else if (what == 2) { /* mud and straw, smoothed by hand, washed out by the rain of many years */ c = mix(vec3(0.40, 0.235, 0.120), vec3(0.62, 0.405, 0.225), tone) * (0.74 + 0.30 * n3 + 0.30 * (n1 - 0.5) + 0.26 * fine * (n2 - 0.5)); float hand = vnoise(vec2(p.x * 1.1 + p.y * 0.35, p.y * 5.2) + seed * 23.0), straw = vnoise(p * vec2(34.0, 21.0)); c *= (1.0 + 0.16 * (hand - 0.5)) * mix(1.0, 0.93 + 0.16 * smoothstep(0.55, 0.85, straw), 1.0 - smoothstep(0.006, 0.030, px)); float crack = crazed((p + 0.35 * vec2(n1, n2)) * 1.3 + seed * 11.0) / 1.3; c *= 1.0 - 0.20 * fine * smoothstep(0.52, 0.66, vnoise(p * 0.33 + seed * 5.0)) * (1.0 - smoothstep(0.002, 0.010 + px, crack)); float run = vnoise(vec2(p.x * 2.3, p.y * 0.22 + seed * 9.0)); c *= 1.0 - 0.18 * (1.0 - flat_) * smoothstep(0.55, 0.85, run); r = 0.95; }
    else if (what == 3) { vec2 q = course(p, vec2(0.26, 0.19)); c = vec3(0.105, 0.120, 0.140) * (0.7 + 0.8 * tone) * (0.80 + 0.40 * mix(0.5, q.y, fine)); c *= 1.0 - 0.5 * fine * (1.0 - smoothstep(0.004, 0.016 + px, q.x)); r = 0.55; }
    else if (what == 4) { vec2 q = course(p, vec2(0.24, 0.30)); c = mix(vec3(0.36, 0.135, 0.070), vec3(0.42, 0.21, 0.12), tone) * (0.78 + 0.44 * mix(0.5, q.y, fine)) * (0.85 + 0.3 * n3); c *= 0.80 + 0.28 * mix(0.7, smoothstep(0.0, 0.10, q.x), fine); r = 0.8; }
    else if (what == 5) { float b = fract(p.x / 0.19); c = vec3(0.23, 0.140, 0.075) * (0.7 + 0.9 * tone) * (0.8 + 0.4 * vnoise(vec2(floor(p.x / 0.19) * 7.0, p.y * 1.4))) * (1.0 - 0.5 * fine * (1.0 - smoothstep(0.02, 0.08, min(b, 1.0 - b)))); }
    else if (what == 6 || what == 7) { /* plates of steel, and white paint: joints, rivets, and rust that runs down from them */ c = what == 6 ? mix(vec3(0.030, 0.038, 0.052), vec3(0.30, 0.31, 0.32), tone) : tone > 0.9 ? vec3(0.74, 0.75, 0.74) : tone > 0.5 ? vec3(0.42, 0.50, 0.46) : tone > 0.3 ? vec3(0.62, 0.22, 0.05) : tone > 0.1 ? vec3(0.50, 0.055, 0.035) : vec3(0.40, 0.03, 0.03);
      vec2 f = fract(p / vec2(3.1, 2.05)), j = min(f, 1.0 - f) * vec2(3.1, 2.05); float seam = 1.0 - smoothstep(0.012, 0.03 + px, min(j.x, j.y)), rust = smoothstep(0.62, 0.90, vnoise(vec2(p.x * 1.9 + seed * 31.0, p.y * 0.16)) * 0.7 + n1 * 0.3) * smoothstep(0.0, 0.6, f.y); c = mix(c * (0.92 + 0.12 * n3), vec3(0.20, 0.085, 0.035), rust * (what == 6 ? 0.55 : 0.28)); c *= 1.0 - 0.35 * seam * fine; r = mix(0.48, 0.85, rust); }
    else if (what == 8) { /* sheet metal in ribs: sheds and boxes for ships */ float hue = tone * 5.999; vec3 k = hue < 1.0 ? vec3(0.34, 0.075, 0.045) : hue < 2.0 ? vec3(0.055, 0.13, 0.24) : hue < 3.0 ? vec3(0.44, 0.22, 0.05) : hue < 4.0 ? vec3(0.30, 0.31, 0.31) : hue < 5.0 ? vec3(0.06, 0.20, 0.15) : vec3(0.46, 0.45, 0.42); float rib = 0.5 + 0.5 * sin(p.x * 22.0); c = k * (0.85 + 0.2 * n3) * mix(1.0, 0.72 + 0.42 * rib, (1.0 - flat_) * (1.0 - smoothstep(0.03, 0.12, px))); c = mix(c, vec3(0.17, 0.075, 0.035), 0.5 * smoothstep(0.66, 0.90, n1 * 0.5 + n3 * 0.5)); r = 0.6; }
    else if (what == 9) { /* cloth in stripes */ float b = step(0.5, fract((p.x + p.y * 0.0) / 0.9)); vec3 k = tone < 0.25 ? vec3(0.50, 0.045, 0.03) : tone < 0.5 ? vec3(0.05, 0.16, 0.34) : tone < 0.75 ? vec3(0.52, 0.30, 0.03) : vec3(0.06, 0.27, 0.15); c = mix(k, vec3(0.62, 0.59, 0.52), b) * (0.85 + 0.25 * n3); r = 0.9; s.model = MODEL_CLOTH; s.param = 0.2; }
    else if (what == 10) { s.model = MODEL_GLOW; s.albedo = tone < 0.3 ? vec3(1.0, 0.10, 0.04) : tone < 0.6 ? vec3(1.0, 0.62, 0.26) : vec3(1.0, 0.88, 0.66); s.param = min(0.95, max(0.02, uHome * 2.2) / 64.0); return; }
    else if (what == 11) { c = vec3(0.36, 0.35, 0.33) * (0.6 + 0.6 * tone) * (0.85 + 0.3 * n3) * (0.94 + 0.12 * n2); }
    else if (heap) { /* snow that a plough has pushed aside (plough.ts): lumps, the more it was cut the more layers, one for every storm of the winter, and at its foot the grit of the road */
      float cut = tone * (1.0 - smoothstep(0.30, 0.75, N.y)), up = vUV.y, bed = vnoise3(vec3(vAt.x * 0.12, up * 6.0, vAt.z * 0.12)) * 0.6 + vnoise3(vec3(vAt.x * 0.6, up * 17.0, vAt.z * 0.6)) * 0.4, grain = vnoise3(vAt * 7.0);
      c = mix(vec3(0.80, 0.84, 0.90), mix(vec3(0.56, 0.63, 0.74), vec3(0.80, 0.84, 0.90), bed), cut) * (0.93 + 0.12 * grain); float grit = smoothstep(0.50, 0.74, vnoise3(vAt * 2.3) * 0.55 + vnoise3(vAt * 13.0) * 0.45) * (1.0 - smoothstep(0.05, 0.75, up)) * (1.0 - smoothstep(5.3, 6.1, vUV.x)); c = mix(c, vec3(0.25, 0.21, 0.17), 0.5 * grit);
      s.normal = normalize(N + (dents(vAt * 3.1) * 0.55 + dents(vAt * 11.0) * 0.30) * fine * mix(1.0, 0.45, cut)); r = 0.75; s.model = MODEL_CLOTH; s.param = 0.5; }
    else if (what == 15) { // dry stone and the blocks of slate used to line the galleries
      vec2 bed = p + 0.028 * vec2(n1, n2) + 0.047 * vec2(n3, n1);
      vec2 q = course(bed, vec2(0.79, 0.35));
      float vein = vnoise(bed * vec2(1.7, 21.0) + 0.8 * n2), joint = 1.0 - smoothstep(0.002, 0.035 + px, q.x);
      c = mix(vec3(0.060, 0.067, 0.080), vec3(0.285, 0.237, 0.194), q.y * 0.71 + vein * 0.29);
      c *= (0.26 + 1.25 * tone) * (0.53 + 0.72 * n3 + 0.18 * n2) * (1.0 - 0.78 * fine * joint);
      s.normal = normalize(N + (dents(vAt * 1.9) * 0.16 + dents(vAt * 13.0) * 0.24) * fine); r = 0.46 + 0.25 * n1;
    }
    else if (what == 14) { // the overflow of the mill race, falling in threads
      vec2 flow = p * vec2(8.0, 0.38); flow.y += uTime.x * 4.15;
      float streak = vnoise(flow + 0.39 * n2) * 0.65 + vnoise(flow * 2.3 - vec2(0.0, uTime.x * 1.9)) * 0.35;
      c = mix(vec3(0.065, 0.15, 0.18), vec3(0.90, 0.98, 1.0), smoothstep(0.13, 0.84, streak));
      s.normal = normalize(N + 0.17 * dents(vec3(flow, seed))); r = 0.17;
    }
    else if (what == 13) { /* snow that a plough has cut: one layer for every storm of the winter */ float bed = vnoise(vec2(p.x * 0.10 + seed * 7.0, p.y * 6.0)) * 0.6 + vnoise(vec2(p.x * 0.5, p.y * 17.0)) * 0.4; c = mix(vec3(0.56, 0.63, 0.74), vec3(0.80, 0.84, 0.90), mix(bed, 1.0, flat_ * 0.8)) * (0.94 + 0.10 * n2); r = 0.75; }
    else { c = mix(vec3(0.075, 0.115, 0.035), vec3(0.12, 0.17, 0.05), n1) * (0.8 + 0.4 * n2); s.model = MODEL_LEAF; s.param = 0.3;
      if (vUV.x < 0.0) { /* the leaf of a palm: a rib (x = -1) and a comb of narrow leaves to both sides (x = -2 at their tips), y metres along it */ float a = -1.0 - vUV.x, comb = abs(fract((vUV.y - 0.62 * a) / 0.115) - 0.5) * 2.0, full = mix(0.98, 0.22, a * a), w = fwidth(vUV.y) / 0.06; if (mix(comb, hash21(gl_FragCoord.xy), smoothstep(0.6, 1.6, w)) > full) discard; c = mix(vec3(0.085, 0.100, 0.034), vec3(0.17, 0.165, 0.060), 0.6 * a + 0.4 * seed) * (0.75 + 0.5 * n1); if (a < 0.07) c = vec3(0.19, 0.15, 0.065); } }
    if (what < 3 || what == 11) c *= mix(0.72, 1.0, smoothstep(0.0, 1.1, vUV.y < 0.0 ? 1.1 : (win > 0 ? 2.8 * vUV.y : vUV.y) + 0.5 * (n1 - 0.5))); /* splashed and damp at the foot */
    if (win > 0 && flat_ < 0.5) { /* vUV counts windows across, and floors */
      vec2 cell = floor(vUV), f = fract(vUV) - 0.5, half_ = win == 1 ? vec2(0.20, 0.32) : win == 2 ? vec2(0.11, 0.16) : win == 3 ? vec2(0.16, 0.20) : vec2(0.34, 0.45); bool door = win == 1 && cell.y < 0.5 && hash21(vec2(cell.x * 3.7 + side.x * 7.0, seed * 41.0)) < 0.24; if (door) { f.y = fract(vUV.y) - 0.35; half_ = vec2(0.17, 0.36); } if (win == 4) f.y = fract(vUV.y) - 0.45; vec2 d = abs(f) - half_; float w = fwidth(vUV.x) + 0.002; if (win == 3) d = vec2(length(f / half_) * 0.2 - 0.2); if (win == 4 && cell.y > 0.5) d = vec2(1.0);
      if (win == 1 && what == 0) c *= 1.0 + 0.16 * (1.0 - smoothstep(0.018, 0.022 + fwidth(vUV.y), abs(fract(vUV.y + 0.5) - 0.5))) * step(0.5, vUV.y); float in_ = 1.0 - smoothstep(-w, w, max(d.x, d.y)), rim = (1.0 - smoothstep(0.03, 0.035 + w, max(d.x, d.y))) * (1.0 - in_); c = mix(c, win == 2 ? c * 0.7 : win == 1 ? vec3(0.55, 0.52, 0.46) * (what == 1 ? 1.15 : 0.8) : c * 0.6, rim * 0.8);
      if (in_ > 0.5) { float who = hash21(cell + seed * 97.0 + side * 3.0), bar = win == 1 ? max(1.0 - smoothstep(0.010, 0.012 + w, abs(f.x)), 1.0 - smoothstep(0.008, 0.012 + w, abs(abs(f.y) - 0.11))) : 0.0;
        if (door) { vec2 q = f / half_; float board = 1.0 - 0.35 * fine * (1.0 - smoothstep(0.02, 0.08, min(abs(abs(q.x) - 0.12), min(abs(abs(q.x) - 0.82), min(abs(q.y - 0.05), abs(q.y - 0.55)))))); c = (who < 0.25 ? vec3(0.05, 0.13, 0.09) : who < 0.5 ? vec3(0.05, 0.10, 0.18) : who < 0.75 ? vec3(0.24, 0.045, 0.03) : vec3(0.17, 0.10, 0.055)) * board * (0.85 + 0.3 * n2); r = 0.45; if (q.y > 0.62) c = vec3(0.03, 0.035, 0.04); }
        else if (win == 4) { float rib = 0.5 + 0.5 * sin(p.y * 16.0); c = vec3(0.24, 0.25, 0.25) * (0.7 + 0.4 * rib); r = 0.5; }
        else if (uHome * step(0.62, who) > 0.001 && bar < 0.5) { s.model = MODEL_GLOW; float side_ = abs(f.x) / half_.x, curtain = win == 1 ? smoothstep(0.45, 0.62, side_ + 0.10 * sin(f.y * 9.0) * fract(who * 5.0)) : 0.0; s.albedo = mix(mix(vec3(1.0, 0.50, 0.17), vec3(1.0, 0.74, 0.42), fract(who * 13.0)), mix(vec3(0.75, 0.16, 0.07), vec3(0.80, 0.50, 0.22), fract(who * 29.0)), curtain * 0.8) * (0.55 + 0.45 * smoothstep(-0.5, 0.5, f.y)); s.param = min(0.95, uHome * (0.3 + 1.0 * fract(who * 7.0)) * (1.0 - 0.5 * curtain) / 64.0); return; }
        else if (win == 2 && who < 0.30) { float slat = 0.5 + 0.5 * cos(p.x * 48.0); c = mix(vec3(0.105, 0.060, 0.030), vec3(0.045, 0.135, 0.180), step(0.17, who)) * (0.75 + 0.4 * n1) * mix(1.0, 0.7 + 0.4 * slat, fine); r = 0.8; } /* shutters of wood, some of them blue */
        else { c = mix(win == 2 ? vec3(0.030, 0.020, 0.014) : vec3(0.030, 0.038, 0.046), vec3(0.42, 0.40, 0.36), bar); r = win == 2 ? 0.9 : mix(0.08, 0.6, bar); } }
    }
    s.albedo = c; s.rough = clamp(r, 0.05, 1.0);`,
};
/** metres from window to window, and from floor to floor */
const EVERY: readonly [across: number, floor: number][] = [[1, 1], [2.9, 3.4], [2.6, 2.7], [2.2, 3], [12, 60]];

/** builds the pieces of one square into one shape */
export class Shell {
  private p: number[] = []; private n: number[] = []; private uv: number[] = []; private x: number[] = []; private i: number[] = [];
  what: [number, number, number, number] = [0, 0, 0, 0];
  face(q: readonly (readonly number[])[], uv?: readonly (readonly [number, number])[]) {
    const a = q[0]!, b = q[1]!, d = q[3] ?? q[2]!, u = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!], w = [d[0]! - a[0]!, d[1]! - a[1]!, d[2]! - a[2]!]; let n = [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!], l = Math.hypot(...n); if (l < 1e-6) { const c = q[2]!, v = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!]; n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!]; l = Math.hypot(...n) || 1; }
    const o = this.p.length / 3; q.forEach((v, k) => { this.p.push(v[0]!, v[1]!, v[2]!); this.n.push(n[0]! / l, n[1]! / l, n[2]! / l); this.uv.push(...(uv?.[k] ?? [0.5, -1] as const)); this.x.push(...this.what); }); this.i.push(o, o + 1, o + 2); if (q.length > 3) this.i.push(o, o + 2, o + 3);
  }
  piece(v: readonly number[], o: number) {
    const shape = SHAPES[v[o]!]!, windows = v[o + 2]!, [x, y, z, yaw, W, H, L] = [v[o + 4]!, v[o + 5]!, v[o + 6]!, v[o + 7]!, v[o + 8]!, v[o + 9]!, v[o + 10]!], c = Math.cos(yaw), s = Math.sin(yaw), w = W / 2, l = L / 2;
    this.what = [v[o + 1]!, windows, Math.round(Math.min(1, Math.max(0, v[o + 3]!)) * 255), Math.round(Math.abs(Math.sin(x * 12.9 + z * 78.2 + y)) * 255)];
    const at = (a: number, h: number, b: number): number[] => [x + c * a - s * b, y + h, z - s * a - c * b]; // to the right, up, forwards
    const [ex, ey] = EVERY[windows]!, wall = (a: number[], b: number[], c2: number[], d: number[], wide: number) => { const nx = windows ? Math.max(1, Math.round(wide / ex)) : 1, ny = windows ? Math.max(1, Math.round(H / ey)) : H; this.face([a, b, c2, d], [[0, 0], [nx, 0], [nx, ny], [0, ny]]); };
    if (shape === 'box' || shape === 'wedge') { const f = shape === 'wedge' ? 0.02 : H; wall(at(-w, 0, -l), at(w, 0, -l), at(w, f, -l), at(-w, f, -l), W); wall(at(w, 0, l), at(-w, 0, l), at(-w, H, l), at(w, H, l), W); wall(at(w, 0, -l), at(w, 0, l), at(w, H, l), at(w, f, -l), L); wall(at(-w, 0, l), at(-w, 0, -l), at(-w, f, -l), at(-w, H, l), L); this.face([at(-w, f, -l), at(w, f, -l), at(w, H, l), at(-w, H, l)]); this.face([at(-w, 0, l), at(w, 0, l), at(w, 0, -l), at(-w, 0, -l)]); }
    else if (shape === 'gable' || shape === 'hip') { const r = shape === 'gable' ? l : Math.max(0, l - w), k = shape === 'hip' && l < w ? w - l : 0; const A = at(-k, H, -r), B = at(k, H, -r), C = at(k, H, r), D = at(-k, H, r); this.face([at(w, 0, -l), at(w, 0, l), C, B]); this.face([at(-w, 0, l), at(-w, 0, -l), A, D]); this.face([at(-w, 0, -l), at(w, 0, -l), B, A]); this.face([at(w, 0, l), at(-w, 0, l), D, C]); this.face([at(-w, 0, l), at(w, 0, l), at(w, 0, -l), at(-w, 0, -l)]); }
    else if (shape === 'dome') { const N = 16, R = 5, p = (i: number, j: number) => { const a = i / N * 2 * Math.PI, b = j / R * Math.PI / 2, k = Math.cos(b); return at(Math.sin(a) * w * k, Math.sin(b) * H, Math.cos(a) * l * k); }; for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) this.face(j < R - 1 ? [p(i + 1, j), p(i, j), p(i, j + 1), p(i + 1, j + 1)] : [p(i + 1, j), p(i, j), at(0, H, 0)]); }
    else if (shape === 'frond') { // a rib with leaves to both sides that hang a little, up from the trunk and over
      const n = 6, rib = (t: number) => H * (1.15 * t - 1.75 * t * t), side = (t: number) => w * Math.sin(Math.PI * (0.12 + 0.88 * t)) ** 0.7; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; for (const e of [-1, 1]) this.face([at(0, rib(a), a * L), at(e * side(a), rib(a) - 0.42 * side(a), a * L), at(e * side(b), rib(b) - 0.42 * side(b), b * L), at(0, rib(b), b * L)], [[-1, a * L], [-2, a * L], [-2, b * L], [-1, b * L]]); }
    }
    else if (shape === 'sag') { const n = 7, y = (t: number) => H * (1 - 4 * t * (1 - t)); for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; this.face([at(-w + a * W, y(a), -l), at(-w + b * W, y(b), -l), at(-w + b * W, y(b), l), at(-w + a * W, y(a), l)]); } }
    else if (shape === 'arch') {
      const [o, up] = archOf(W, H), N = 10, arc = (i: number): [number, number] => { const a = i / N * Math.PI; return [-Math.cos(a) * o, up + Math.sin(a) * o]; };
      for (const e of [-1, 1]) { const f = (a: number, h: number) => at(e * a, h, e * -l); this.face([f(-w, 0), f(-o, 0), f(-o, up), f(-w, up)], [[0, 0], [1, 0], [1, 3], [0, 3]]); this.face([f(o, 0), f(w, 0), f(w, up), f(o, up)], [[0, 0], [1, 0], [1, 3], [0, 3]]); this.face([f(-w, up), f(-o, up), f(-o, H), f(-w, H)]); this.face([f(o, up), f(w, up), f(w, H), f(o, H)]); for (let i = 0; i < N; i++) { const [a, b] = arc(i), [c2, d] = arc(i + 1); this.face([f(a, b), f(c2, d), f(c2, H), f(a, H)]); } this.face([at(e * w, 0, e * -l), at(e * w, 0, e * l), at(e * w, H, e * l), at(e * w, H, e * -l)]); this.face([at(e * o, 0, e * l), at(e * o, 0, e * -l), at(e * o, up, e * -l), at(e * o, up, e * l)]); }
      for (let i = 0; i < N; i++) { const [a, b] = arc(i), [c2, d] = arc(i + 1); this.face([at(a, b, l), at(c2, d, l), at(c2, d, -l), at(a, b, -l)]); } this.face([at(-w, H, -l), at(w, H, -l), at(w, H, l), at(-w, H, l)]);
    }
    else { const N = 14, nx = windows ? Math.max(3, Math.round(Math.PI * W / ex)) : N, ny = windows ? Math.max(1, Math.round(H / ey)) : H, ring = (i: number, h: number, k: number) => { const a = i / N * 2 * Math.PI; return at(Math.sin(a) * w * k, h, Math.cos(a) * w * k); }; for (let i = 0; i < N; i++) { if (shape === 'cone') this.face([ring(i + 1, 0, 1), ring(i, 0, 1), at(0, H, 0)]); else { this.face([ring(i + 1, 0, 1), ring(i, 0, 1), ring(i, H, 1), ring(i + 1, H, 1)], [[(i + 1) / N * nx, 0], [i / N * nx, 0], [i / N * nx, ny], [(i + 1) / N * nx, ny]]); this.face([ring(i + 1, H, 1), ring(i, H, 1), at(0, H, 0)]); } } }
  }
  get empty() { return !this.p.length; }
  done(): [Part, Uint8Array] { return [{ material: '', position: new Float32Array(this.p), normal: new Float32Array(this.n), uv: new Float32Array(this.uv), color: null, index: new Uint32Array(this.i) }, new Uint8Array(this.x)]; }
}

const VIEWS = 13, slotOf = (kind: 'main' | 'shadow' | 'probe', i: number) => kind === 'main' ? 0 : kind === 'shadow' ? 1 + i : 6 + i;
interface Block { mesh: Mesh; x: number; y: number; z: number; cx: number; cy: number; cz: number; r: number }

export class Masonry implements Drawable {
  private p: SurfacePrograms; private blocks: Block[] = []; private seen = new Uint8Array(0); private home = 0;
  constructor(private r: Renderer) { this.p = compileSurface(r.g, surface); }
  load(stage: StageData): void {
    this.unload(); this.home = this.r.air.windows ?? 0; for (const p of stage.props) if ((p.type === 'blocks' || p.type === 'snowbank') && p.path) {
      const shell = new Shell(); if (p.type === 'blocks') for (let i = 0; i < p.path.length; i += PIECE) shell.piece(p.path, i); if (shell.empty && p.type === 'blocks') continue; const [part, extra] = p.type === 'snowbank' ? plough(p.path, p.x, p.y, p.z) : shell.done(), v = part.position, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < v.length; i++) { lo[i % 3] = Math.min(lo[i % 3]!, v[i]!); hi[i % 3] = Math.max(hi[i % 3]!, v[i]!); }
      this.blocks.push({ mesh: uploadPart(this.r.g, part, extra), x: p.x, y: p.y, z: p.z, cx: p.x + (lo[0]! + hi[0]!) / 2, cy: p.y + (lo[1]! + hi[1]!) / 2, cz: p.z + (lo[2]! + hi[2]!) / 2, r: Math.hypot(hi[0]! - lo[0]!, hi[1]! - lo[1]!, hi[2]! - lo[2]!) / 2 });
    } this.seen = new Uint8Array(VIEWS * this.blocks.length);
  }
  unload(): void { for (const b of this.blocks) this.r.g.freeMesh(b.mesh); this.blocks.length = 0; }
  collect(kind: 'main' | 'shadow' | 'probe', index: number, v: { planes: Float64Array; planeCount: number; pos: ArrayLike<number> }): void {
    const { blocks } = this, slot = slotOf(kind, index) * blocks.length, e = this.r.view.pos; for (let i = 0; i < blocks.length; i++) { const b = blocks[i]!, far = Math.hypot(b.cx - e[0], b.cy - e[1], b.cz - e[2]) - b.r; this.seen[slot + i] = far < (kind === 'main' ? 9000 : kind === 'shadow' ? 420 : 320) && sphereVisible(v.planes, v.planeCount, b.cx - v.pos[0]!, b.cy - v.pos[1]!, b.cz - v.pos[2]!, b.r) ? 1 : 0; }
  }
  draw(pass: 'g' | 'shadow' | 'probe', index: number): void {
    const { blocks } = this, slot = slotOf(pass === 'g' ? 'main' : pass, index) * blocks.length, g = this.r.g; let p: ReturnType<SurfacePrograms['g']['use']> | null = null;
    for (let i = 0; i < blocks.length; i++) { if (!this.seen[slot + i]) continue; const b = blocks[i]!; if (!p) { p = this.p[pass].use(); g.cull('none'); if (pass !== 'shadow') p.f('uHome', this.home); if (pass === 'probe') bindShadow(g, p, this.r.shadows.target.depth); } p.f('uAt', b.x, b.y, b.z, 1); g.draw(b.mesh); }
  }
}
