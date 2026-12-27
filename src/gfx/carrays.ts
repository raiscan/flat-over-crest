import type { CarModel } from './carmodel.ts';
import { CAR_SPEC } from '../contracts.ts';
import type { Device, Program, Tex } from './gl.ts';

/** The car as a few hundred triangles in a tree of boxes, so that single rays (reflections in puddles, wet tarmac, other paint) can hit it. */
export class CarRays {
  private tex: Tex | null = null; private nodes = 0; private first = 0; private model: CarModel | null = null; private changed = -1; private order: number[] = []; private data = new Float32Array(0); private colorAt = 0; private extra = 0;
  constructor(private g: Device) {}
  follow(m: CarModel | null) { if (!m) { this.model = null; return; } if (m !== this.model) { this.model = m; this.build(m); this.changed = -1; } if (m.changed !== this.changed) { this.changed = m.changed; this.colors(m); } }

  private build(m: CarModel) {
    const list = Array.from(m.proxy), body = list.length / 9, spec = CAR_SPEC[m.id]; let low = 9; for (let i = 1; i < list.length; i += 3) low = Math.min(low, list[i]);
    if (low > 0.1) for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // wheels, if the shape has none: a rim of ten sides and the outer face
      const [r, wide] = sz > 0 && spec.rear || [spec.radius, spec.tyre], x0 = sx * (spec.track / 2 - wide), x1 = sx * (spec.track / 2 + wide), z = sz * spec.wheelbase / 2, N = 10, P = (i: number) => [Math.cos(i / N * 2 * Math.PI) * r + r, Math.sin(i / N * 2 * Math.PI) * r + z];
      for (let i = 0; i < N; i++) { const [y0, z0] = P(i), [y1, z1] = P(i + 1), a = [x0, y0, z0], b = [x1, y0, z0], c = [x1, y1, z1], d = [x0, y1, z1], o = [x1, r, z]; list.push(...(sx > 0 ? [...a, ...b, ...c, ...a, ...c, ...d, ...o, ...c, ...b] : [...a, ...c, ...b, ...a, ...d, ...c, ...o, ...b, ...c])); } }
    const n = list.length / 9; this.extra = n - body;
    const mid = (t: number, k: number) => (list[t * 9 + k] + list[t * 9 + 3 + k] + list[t * 9 + 6 + k]) / 3;
    // Each cut tries the same triangles again. Grow one box from each end of
    // the sorted list and remember the cost, without copying the lists at every cut.
    const left = new Float64Array(n), right = new Float64Array(n);
    const bounds = (ids: number[], costs?: Float64Array, backwards = false) => {
      let x = 1e9, y = 1e9, z = 1e9, X = -1e9, Y = -1e9, Z = -1e9, area = 0;
      for (let i = 0; i < ids.length; i++) {
        const at = ids[backwards ? ids.length - i - 1 : i] * 9;
        for (let j = at; j < at + 9; j += 3) {
          x = Math.min(x, list[j]); y = Math.min(y, list[j+1]); z = Math.min(z, list[j+2]);
          X = Math.max(X, list[j]); Y = Math.max(Y, list[j+1]); Z = Math.max(Z, list[j+2]);
        }
        const a = X - x, b = Y - y, c = Z - z; area = a * b + b * c + c * a;
        if (costs) costs[i] = area * (i + 1);
      }
      return { x, y, z, X, Y, Z, area };
    };
    const nodes: number[][] = []; this.order = [];
    const grow = (ids: number[]) => {
      const at = nodes.length, b = bounds(ids); nodes.push([b.x, b.y, b.z, 0, b.X, b.Y, b.Z, 0]);
      let best = b.area * ids.length, order = ids, cut = 0;
      if (ids.length > 3) for (let k = 0; k < 3; k++) {
        const s = [...ids].sort((p, q) => mid(p, k) - mid(q, k));
        bounds(s, left); bounds(s, right, true);
        for (let i = 1; i < 12; i++) {
          const c = Math.round(s.length * i / 12); if (c < 1 || c >= s.length) continue;
          const cost = left[c - 1] + right[s.length - c - 1];
          if (cost < best || (!cut && ids.length > 6)) { best = cost; order = s; cut = c; }
        }
      }
      if (cut) { grow(order.slice(0, cut)); grow(order.slice(cut)); }
      else { nodes[at][7] = this.order.length * 8 + ids.length; this.order.push(...ids); }
      nodes[at][3] = nodes.length;
    };
    grow(Array.from({ length: n }, (_, i) => i)); this.nodes = nodes.length; this.first = nodes.length * 2; this.colorAt = this.first + n * 3; const texels = this.colorAt + n, rows = Math.ceil(texels / 512); this.data = new Float32Array(512 * rows * 4);
    nodes.forEach((q, i) => this.data.set(q, i * 8)); this.order.forEach((t, i) => { const o = (this.first + i * 3) * 4, d = this.data; for (let k = 0; k < 3; k++) { const v = list[t * 9 + k]; d[o + k] = v; d[o + 4 + k] = list[t * 9 + 3 + k] - v; d[o + 8 + k] = list[t * 9 + 6 + k] - v; } });
    this.g.freeTexture(this.tex); this.tex = this.g.texture({ width: 512, height: rows, format: 'rgba32f', filter: 'nearest', name: 'car rays' });
  }
  private colors(m: CarModel) { const n = this.order.length - this.extra; this.order.forEach((t, i) => { const o = (this.colorAt + i) * 4; if (t < n) for (let k = 0; k < 4; k++) this.data[o + k] = m.proxyColor[t * 4 + k]; else this.data.set([0.05, 0.05, 0.05, 0.1], o); }); if (this.tex) this.g.upload(this.tex, this.data); }
  /** glow: strength of the head, driving, tail and brake lamps */
  bind(p: Program, glow: ArrayLike<number>, dirt: ArrayLike<number>, color: ArrayLike<number>, on: boolean) {
    const ready = on && !!this.model && !!this.tex; p.i('uCarRays2', ready ? this.nodes : 0, this.first).i('uCarColorAt', this.colorAt).f('uCarGlow', glow[0], glow[1], glow[2], glow[3]).f('uCarSoil', color[0], color[1], color[2], Math.min(1, dirt[0] * 0.8 + dirt[1] * 0.4)); if (this.tex) p.t('uCarRays', this.tex);
  }
}

/** goes into the reflection shader in place of CAR_TRACE. Rays are in the car's own frame. */
export const CAR_TRACE_GLSL = `
uniform sampler2D uCarRays; uniform ivec2 uCarRays2; uniform int uCarColorAt; uniform vec4 uCarGlow, uCarSoil;
vec4 carTexel(int i) { return texelFetch(uCarRays, ivec2(i & 511, i >> 9), 0); }
/** distance to the car's surface along a ray, or -1; out: normal in the car's frame, colour and shine */
float carRay(vec3 o, vec3 d, float far, out vec3 nrm, out vec4 col) {
  vec3 inv = 1.0 / (d + (1.0 - step(1e-7, abs(d))) * 1e-7); float best = far; int i = 0, hit = -1; nrm = vec3(0.0, 1.0, 0.0); col = vec4(0.0);
  for (int k = 0; k < 160 && i < uCarRays2.x; k++) {
    vec4 lo = carTexel(i * 2), hi = carTexel(i * 2 + 1); vec3 a = (lo.xyz - o) * inv, b = (hi.xyz - o) * inv, mn = min(a, b), mx = max(a, b); float t0 = max(max(mn.x, mn.y), max(mn.z, 0.0)), t1 = min(min(mx.x, mx.y), min(mx.z, best));
    if (t0 > t1) { i = int(lo.w); continue; }
    int leaf = int(hi.w); if (leaf > 0) { int c = leaf & 7, f = leaf >> 3; for (int j = 0; j < c; j++) { int at = uCarRays2.y + (f + j) * 3; vec3 v = carTexel(at).xyz, e1 = carTexel(at + 1).xyz, e2 = carTexel(at + 2).xyz, p = cross(d, e2); float det = dot(e1, p); if (abs(det) < 1e-9) continue; float q = 1.0 / det; vec3 s = o - v; float u = dot(s, p) * q; if (u < 0.0 || u > 1.0) continue; vec3 r = cross(s, e1); float w = dot(d, r) * q; if (w < 0.0 || u + w > 1.0) continue; float t = dot(e2, r) * q; if (t > 0.004 && t < best) { best = t; hit = f + j; nrm = cross(e1, e2); } } }
    i++;
  }
  if (hit < 0) return -1.0; nrm = normalize(nrm); if (dot(nrm, d) > 0.0) nrm = -nrm; col = carTexel(uCarColorAt + hit); return best;
}
/** what a ray that starts at \`from\` (camera-relative) sees of the car; returns the distance or -1 */
float seeCar(vec3 from, vec3 R, vec3 N, float far, out vec3 seenColor) {
  seenColor = vec3(0.0); if (uCarRays2.x == 0) return -1.0; vec3 v = from - (uCarPos.xyz - uCam.xyz), mid = v - vec3(0.0, 0.6, 0.0); float b = dot(mid, R), c = dot(mid, mid) - 6.6; if (c > 0.0 && (b > 0.0 || b * b < c)) return -1.0;
  vec3 q = qinv(uCarQuat, v), d = qinv(uCarQuat, R); bool own = all(lessThan(abs(q - vec3(0.0, uMisc0.w * 0.5, 0.0)), vec3(uMisc0.x, uMisc0.w * 0.5, uMisc0.y) + 0.07)) && !(N.y > 0.7 && q.y < 0.2); if (own) return -1.0;
  vec3 n; vec4 k; float t = carRay(q, d, far, n, k); if (t < 0.0) return -1.0;
  vec3 at = q + d * t, nw = qrot(uCarQuat, n), hit = from + R * t; vec4 open = openness(hit + uCam.xyz); float low = saturate(at.y * 1.1); vec3 E = shIrradiance(nw) * open.r * (0.35 + 0.65 * low) + uBounce.rgb * saturate(0.5 - 0.5 * nw.y); if (uSun.w > 0.0) E += uSunCol.rgb * saturate(dot(nw, uSun.xyz)) * open.r * 0.8 / PI;
  if (k.w >= 1.5) { float g = part(uCarGlow, int(k.w + 0.5) - 2) * step(0.0, (k.w > 3.5 ? -d.z : d.z)); /* a lamp shines out of the car only: the car's own wing sees it from behind */ vec3 tint = k.w > 3.5 ? vec3(1.0, 0.045, 0.02) : vec3(1.0, 0.93, 0.8); seenColor = k.rgb * E + tint * g; return t; }
  vec3 base = mix(k.rgb, uCarSoil.rgb, uCarSoil.w * (1.0 - low * 0.75)); vec3 R2 = reflect(R, nw); float F = (0.04 + 0.96 * pow(saturate(1.0 - abs(dot(R, nw))), 5.0)) * smoothstep(0.3, 0.9, k.w);
  vec3 mir = uProbeOn > 0.5 ? probeAt(hit + R2 * 20.0, R2, 20.0, 1.5) : uBounce.rgb; seenColor = base * E * (1.0 - F) + mir * F; float od = fogDepth(hit); vec3 T = fogThrough(od); seenColor = seenColor * T + (fogAmbient(R) + fogSun(R)) * (1.0 - T); return t;
}
`;
