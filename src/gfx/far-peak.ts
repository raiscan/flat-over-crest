import type { Ground, StageData } from '../contracts.ts';
import { Noise2 } from '../shared/noise.ts';
import type { Drawable, Renderer } from './renderer.ts';
import type { Mesh } from './gl.ts';
import { bindShadow, compileSurface, type SurfaceDef, type SurfacePrograms } from './surface.ts';

/** metres away, metres from its foot to its top, metres from the middle to the foot */
const AWAY = 9000, FOOT = 4200, ROUND = 200, DOWN = 76;

const surface: SurfaceDef = {
  name: 'peak', passes: ['g', 'probe'], varyings: ['vec2 vUV', 'float vHigh'],
  vertexHead: `layout(location = 0) in vec3 aPosition; layout(location = 1) in vec3 aNormal; layout(location = 3) in vec2 aUv; uniform vec4 uPeak; // where it stands seen from every camera (x z), its foot, how high it is`,
  vertex: `rel = vec3(uPeak.x + aPosition.x, uPeak.z + aPosition.y - uCam.y, uPeak.y + aPosition.z); prevRel = rel + vec3(0.0, uCamDelta.y, 0.0); normal = aNormal; vUV = aUv; vHigh = aPosition.y / uPeak.w;`,
  surface: `
    // the snow line is torn: it runs down the gullies and leaves the ribs bare
    vec2 q = vUV + vec2(vnoise(vUV * vec2(23.0, 9.0)) - 0.5, 0.0) * 0.045; float rib = vnoise(vec2(q.x * 7.0, q.y * 3.0)) * 0.46 + vnoise(vec2(q.x * 17.0, q.y * 8.0 + 7.0)) * 0.32 + vnoise(vec2(q.x * 44.0, q.y * 26.0 + 3.0)) * 0.22, fine = vnoise(s.rel.xz * 0.009 + s.rel.y * 0.006) * 0.6 + vnoise(s.rel.xz * 0.031 + s.rel.y * 0.022) * 0.4;
    float lies = smoothstep(-0.05, 0.05, vHigh - 0.46 + (rib - 0.5) * 0.34 + (fine - 0.5) * 0.12), bare = smoothstep(0.60, 0.72, rib * 0.55 + fine * 0.45) * smoothstep(0.90, 0.55, vHigh); lies *= 1.0 - 0.55 * bare;
    s.albedo = mix(mix(vec3(0.070, 0.080, 0.075), vec3(0.120, 0.105, 0.100), smoothstep(0.25, 0.5, vHigh)) * (0.75 + 0.5 * fine), vec3(0.86, 0.88, 0.92), lies); s.rough = 0.85;`,
};

/**
 * The white mountain behind all the others. It is so far off that it never comes nearer: it moves along with the camera and is only hidden by what stands
 * in front. It stands where most of the road can see it, best of all from the start.
 */
export class FarPeak implements Drawable {
  private p: SurfacePrograms; private mesh: Mesh | null = null; private at: [number, number, number, number] | null = null;
  constructor(private r: Renderer, private high = 2450, private seed = 7) { this.p = compileSurface(r.g, surface); }

  load(stage: StageData, ground: Ground) {
    this.at = null; const R = stage.road, b = stage.terrain.bounds, low = R.y.reduce((a, y) => Math.min(a, y), 1e9), mean = R.y.reduce((a, y) => a + y, 0) / R.count, foot = low - 60, top = foot + this.high + (mean - low) * 0.6;
    let best = 0, way = -R.psi[90]; const from = [90, 100, 112, ...Array.from({ length: 14 }, (_, i) => Math.round(R.count * (i + 1.5) / 16))];
    for (let q = 0; q < 96; q++) {
      const a = q / 96 * 2 * Math.PI, dx = Math.sin(a), dz = -Math.cos(a); let sum = 0;
      from.forEach((i, n) => {
        const look = dx * -Math.sin(R.psi[i]) + dz * -Math.cos(R.psi[i]); if (look < 0.55) return; const y = R.y[i] + 2, crown = (top - y) / AWAY; let hill = 0; // only what one sees through the windscreen counts
        for (let d = 40; d < 6500; d *= 1.17) { const x = R.x[i] + dx * d, z = R.z[i] + dz * d; if (x < b.x0 + 80 || x > b.x1 - 80 || z < b.z0 + 80 || z > b.z1 - 80) break; hill = Math.max(hill, (ground.height(x, z) + (d > 90 ? 9 : 2) - y) / d); }
        sum += Math.min(1, Math.max(0, (crown - hill) / (crown * 0.6))) * (look - 0.4) * (n < 3 ? 3 : 1);
      });
      if (sum > best) { best = sum; way = a; }
    }
    this.at = [Math.sin(way) * AWAY, -Math.cos(way) * AWAY, foot, top - foot]; this.build(way);
  }
  /** only the half that looks at us */
  private build(way: number) {
    const g = this.r.g, n = new Noise2(this.seed), H = this.at![3], shape = (a: number, r: number) => { // steep above, and running out into the plain for ever
      const x = r / FOOT, s = 0.3, slope = Math.log((1 + s) / (x + s)) / Math.log((1 + s) / s), rim = 0.905 + 0.012 * n.at(a * 2.2, 3) + 0.006 * n.at(a * 7, 8), body = slope < rim - 0.03 ? slope : rim - 0.03 * Math.exp(-(slope - rim + 0.03) / 0.03), /* an old crater: the top is cut off */ l = Math.log(1 + r / 260), u = a * 3.4 + 0.45 * n.at(a * 5 + 20, l * 1.6) + 0.22 * n.at(a * 13, l * 3.1 + 40), rib = (Math.abs(n.at(u, l * 0.7)) + 0.5 * Math.abs(n.at(u * 2.3 + 9, l * 1.1)) + 0.25 * Math.abs(n.at(u * 5.1, l * 1.9 + 4))) * 1.2, bite = Math.min(1, r / 330) * (1 - x) * (1 - x);
      return H * body - H * 0.060 * rib * bite;
    };
    const cols = ROUND + 1, rows = DOWN + 1, v = new Float32Array(cols * rows * 8), idx = new Uint32Array(ROUND * DOWN * 6); let k = 0;
    const point = (i: number, j: number) => { const a = way + Math.PI + (i / ROUND - 0.5) * 3.7, r = FOOT * (j / DOWN) ** 1.7; return [Math.sin(a) * r, shape(a, Math.max(r, 1)), -Math.cos(a) * r, a, r]; };
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const p = point(i, j), a = point(Math.min(ROUND, i + 1), Math.max(1, j)), b = point(Math.max(0, i - 1), Math.max(1, j)), c = point(i, Math.min(DOWN, j + 1)), d = point(i, Math.max(0, j - 1));
      const ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], wx = c[0] - d[0], wy = c[1] - d[1], wz = c[2] - d[2]; let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.sign(ny || 1) / Math.max(1e-6, Math.hypot(nx, ny, nz)); nx *= l; ny *= l; nz *= l;
      v.set([p[0], p[1], p[2], nx, ny, nz, p[3] / 6.2832 * 8, p[4] / FOOT], (j * cols + i) * 8);
    }
    for (let j = 0; j < DOWN; j++) for (let i = 0; i < ROUND; i++) { const o = j * cols + i; idx.set([o, o + cols, o + 1, o + 1, o + cols, o + cols + 1], k); k += 6; }
    this.free(); this.mesh = g.mesh({ data: [{ bytes: v, stride: 32, attributes: [{ name: 'position', loc: 0, size: 3, offset: 0, type: 'f32' }, { name: 'normal', loc: 1, size: 3, offset: 12, type: 'f32' }, { name: 'uv', loc: 3, size: 2, offset: 24, type: 'f32' }] }], index: idx });
  }
  private free() { if (this.mesh) this.r.g.freeMesh(this.mesh); this.mesh = null; }
  unload() { this.at = null; this.free(); }
  draw(pass: 'g' | 'shadow' | 'probe') { if (pass === 'shadow' || !this.mesh || !this.at) return; const g = this.r.g, p = this.p[pass].use(); p.f('uPeak', ...this.at); if (pass === 'probe') bindShadow(g, p, this.r.shadows.target.depth); g.cull('none'); g.draw(this.mesh); }
}
