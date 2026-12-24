import type { Renderer, Drawable } from '../renderer.ts';
import { compileSurface, type SurfacePrograms } from '../surface.ts';
import { POOL_GLSL, Pool, pack } from './pool.ts';

/**
 * Real stones: small solid lumps that are lit and shaded like everything else, fly, hit the ground, bounce a few times and lie
 * still before they are taken away. The whole flight is worked out from the moment of the throw, so a stone costs nothing on the CPU.
 * The ground is taken as the sloping plane under the place the stone was thrown from.
 *
 * Record: 2 = radius, slope of the ground (dy/dx, dy/dz), tumbling (rad/s)   3 = ground height at birth, wetness 0..1, colour, random
 */
const CAPACITY = 4096;

const FLIGHT = `
const float FALL = 9.81;
/** where a stone is 'age' seconds after it was thrown; air = seconds it has spent flying */
vec3 stoneAt(vec4 a, vec4 b, vec4 c, vec4 d, float age, out float air) {
  vec3 p = a.xyz, v = b.xyz; float t = age; air = 0.0; bool rest = false;
  for (int i = 0; i < 4; i++) {
    float h = p.y - (d.x + dot(c.yz, p.xz - a.xz)), vy = v.y - dot(c.yz, v.xz), land = (vy + sqrt(max(vy * vy + 2.0 * FALL * max(h, 0.0), 0.0))) / FALL;
    if (t < land) break;
    p += v * land; p.y -= 0.5 * FALL * land * land; t -= land; air += land; float hit = vy - FALL * land;
    v = vec3(v.x * 0.5, -hit * 0.32 + dot(c.yz, v.xz) * 0.5, v.z * 0.5); if (i == 3 || -hit < 0.6) { rest = true; break; }
  }
  if (!rest) { p += v * t; p.y -= 0.5 * FALL * t * t; air += t; }
  p.y = max(p.y, d.x + dot(c.yz, p.xz - a.xz)) + c.x * 0.35; return p;
}
vec3 spinBy(vec3 v, vec3 ax, float w) { float co = cos(w), si = sin(w); return v * co + cross(ax, v) * si + ax * dot(ax, v) * (1.0 - co); }
`;

export class Stones implements Drawable {
  readonly pool: Pool; private p: SurfacePrograms;
  constructor(private r: Renderer) {
    this.pool = new Pool(r.g, CAPACITY, 'fx stones');
    this.p = compileSurface(r.g, {
      name: 'fx:stone', passes: ['g'], varyings: ['flat vec4 vTint'], vertexHead: POOL_GLSL(CAPACITY) + FLIGHT, twoSided: true,
      vertex: `
        int id = particle(); vec4 a = rec(id, 0), b = rec(id, 1), c = rec(id, 2), d = rec(id, 3); float age = uTime.x - a.w;
        rel = vec3(0.0); prevRel = vec3(0.0); normal = vec3(0.0, 1.0, 0.0); vTint = vec4(0.0);
        if (b.w <= 0.0 || age < 0.0 || age >= b.w) return;
        float seed = fract(d.w); int f = gl_VertexID / 3, k = gl_VertexID - f * 3; uint u = uint(id) * 8u;
        vec3 sgn = vec3((f & 1) == 0 ? 1.0 : -1.0, (f & 2) == 0 ? 1.0 : -1.0, (f & 4) == 0 ? 1.0 : -1.0), shape = vec3(1.0, 0.55 + 0.35 * fract(seed * 5.0), 0.75 + 0.4 * fract(seed * 9.0));
        // six corners, each pushed in or out a little, the same way for every side that shares it
        vec3 cx = vec3(sgn.x * (0.7 + 0.6 * rnd1(u + (sgn.x > 0.0 ? 0u : 1u))), 0.0, 0.0) * shape, cy = vec3(0.0, sgn.y * (0.7 + 0.6 * rnd1(u + (sgn.y > 0.0 ? 2u : 3u))), 0.0) * shape, cz = vec3(0.0, 0.0, sgn.z * (0.7 + 0.6 * rnd1(u + (sgn.z > 0.0 ? 4u : 5u)))) * shape;
        vec3 local = k == 0 ? cx : k == 1 ? cy : cz, n = normalize(cross(cy - cx, cz - cx)) * (sgn.x * sgn.y * sgn.z);
        float size = c.x * smoothstep(b.w, b.w - 0.8, age), air, air0, before = max(age - (uTime.x - uTime.w), 0.0);
        vec3 p = stoneAt(a, b, c, d, age, air), p0 = stoneAt(a, b, c, d, before, air0); size *= clamp((length(p - uCam.xyz) - 0.8) / 1.6, 0.0, 1.0); /* nothing solid right at the lens */ vec3 ax = normalize(vec3(sin(seed * 40.0), cos(seed * 23.0), sin(seed * 71.0) + 0.3));
        rel = p - uCam.xyz + spinBy(local, ax, air * c.w) * size; prevRel = p0 - uCam.xyz + spinBy(local, ax, air0 * c.w) * size + uCamDelta.xyz; normal = spinBy(n, ax, air * c.w);
        vTint = vec4(unpack(d.z) * (0.75 + 0.5 * fract(seed * 3.3)), d.y);`,
      surface: `if (vTint.a < -0.5) discard; s.albedo = vTint.rgb * mix(1.0, 0.55, vTint.a); s.rough = mix(0.9, 0.45, vTint.a); s.ao = 1.0;`,
    });
  }
  add(now: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, ground: number, slopeX: number, slopeZ: number, size: number, life: number, spin: number, wet: number, r: number, g: number, b: number, rnd: number) {
    const d = this.pool.data, o = this.pool.next(now + life);
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = now; d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = life;
    d[o + 8] = size; d[o + 9] = slopeX; d[o + 10] = slopeZ; d[o + 11] = spin; d[o + 12] = ground; d[o + 13] = wet; d[o + 14] = pack(r, g, b); d[o + 15] = Math.min(0.999, rnd);
  }
  draw(pass: 'g' | 'shadow' | 'probe') {
    if (pass !== 'g' || this.r.time > this.pool.aliveUntil) return;
    const g = this.r.g, p = this.p.g.use(); this.pool.bind(p, false); g.cull('none'); g.drawEmpty(24, CAPACITY); g.cull('back');
  }
}
