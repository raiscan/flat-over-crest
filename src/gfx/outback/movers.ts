import { sphereVisible } from '../frame.ts';
import type { Mesh } from '../gl.ts';
import { uploadPart, type Part } from '../glb.ts';
import type { Drawable, Renderer } from '../renderer.ts';
import { bindShadow, compileSurface, type SurfaceDef, type SurfacePrograms } from '../surface.ts';

export type Turn = [number, number, number, number];
/** something that moves by itself: now, and one picture ago */
export interface Piece { mesh: Mesh; r: number; x: number; y: number; z: number; q: Turn; s: number; far: number; was: { x: number; y: number; z: number; q: Turn }; fresh: boolean }

const surface: SurfaceDef = {
  name: 'outback', varyings: ['vec3 vTint', 'vec3 vLocal'],
  vertexHead: `layout(location = 0) in vec3 aPosition; layout(location = 1) in vec3 aNormal; layout(location = 4) in vec4 aColor; uniform vec4 uAt, uTurn, uWas, uTurnWas; /* place and size, turn; the same one picture ago */`,
  vertex: `
    vec3 p = aPosition * uAt.w; rel = uAt.xyz - uCam.xyz + qrot(uTurn, p); prevRel = uWas.xyz - uCam.xyz + uCamDelta.xyz + qrot(uTurnWas, p); normal = qrot(uTurn, aNormal); vTint = aColor.rgb; vLocal = aPosition;`,
  surface: `
    if (dot(s.geo, s.rel) > 0.0) s.geo = s.normal = -s.geo; /* blades of tin have two sides */
    float wood = step(vTint.b * 2.2, vTint.r), grain = vnoise(vLocal.xz * vec2(90.0, 14.0)); float paint = smoothstep(0.42, 0.52, max(vTint.r, vTint.b)); /* fresh paint has no spots */ s.albedo = vTint * mix(mix(0.82 + 0.30 * vnoise(vLocal.xy * 6.0), 0.97, paint), 0.72 + 0.5 * grain, wood); s.rough = mix(0.42, 0.50, wood);`,
};
const VIEWS = 13, MOST = 40, slotOf = (kind: 'main' | 'shadow' | 'probe', i: number) => kind === 'main' ? 0 : kind === 'shadow' ? 1 + i : 6 + i;

/** A few things made of numbers alone that stand in the land or move by themselves, each drawn by itself with its own shadow. For the odd one, not for dozens */
export class Movers implements Drawable {
  readonly pieces: Piece[] = []; private p: SurfacePrograms; private seen = new Uint8Array(VIEWS * MOST);
  constructor(private r: Renderer) { this.p = compileSurface(r.g, surface); }
  mesh(part: Part): Mesh { return uploadPart(this.r.g, part); }
  /** `r`: as far as it reaches from its middle, `far`: metres from which one still sees it, `s`: how large it is, 0 = not there */
  add(mesh: Mesh, r: number, x: number, y: number, z: number, s: number, far: number): Piece { const p: Piece = { mesh, r, x, y, z, q: [0, 0, 0, 1], s, far, was: { x, y, z, q: [0, 0, 0, 1] }, fresh: true }; this.pieces.push(p); return p; }
  clear() { for (const m of new Set(this.pieces.map(p => p.mesh))) this.r.g.freeMesh(m); this.pieces.length = 0; this.seen.fill(0); }
  /** once per picture before anything is moved; and `settle` when all have their new places: what has just appeared has not come from anywhere */
  remember() { for (const p of this.pieces) if (!p.fresh) this.keep(p); }
  settle() { for (const p of this.pieces) if (p.fresh) { p.fresh = false; this.keep(p); } }
  private keep(p: Piece) { const w = p.was; w.x = p.x; w.y = p.y; w.z = p.z; for (let k = 0; k < 4; k++) w.q[k] = p.q[k]; }

  collect(kind: 'main' | 'shadow' | 'probe', index: number, v: { planes: Float64Array; planeCount: number; pos: ArrayLike<number> }) {
    const slot = slotOf(kind, index) * MOST, e = this.r.view.pos, { pieces } = this;
    for (let i = 0; i < pieces.length; i++) { const p = pieces[i], r = p.r * p.s; this.seen[slot + i] = p.s > 0 && (p.x - e[0]) ** 2 + (p.y - e[1]) ** 2 + (p.z - e[2]) ** 2 < (kind === 'main' ? p.far : Math.min(p.far, 260)) ** 2 && sphereVisible(v.planes, v.planeCount, p.x - v.pos[0], p.y - v.pos[1], p.z - v.pos[2], r) ? 1 : 0; }
  }
  draw(pass: 'g' | 'shadow' | 'probe', index: number) {
    const slot = slotOf(pass === 'g' ? 'main' : pass, index) * MOST, g = this.r.g; let p: ReturnType<SurfacePrograms['g']['use']> | null = null;
    for (let i = 0; i < this.pieces.length; i++) {
      if (!this.seen[slot + i]) continue; const o = this.pieces[i], w = o.was; if (!p) { p = this.p[pass].use(); g.cull('none'); if (pass === 'probe') bindShadow(g, p, this.r.shadows.target.depth); }
      p.f('uAt', o.x, o.y, o.z, o.s).f('uTurn', o.q[0], o.q[1], o.q[2], o.q[3]).f('uWas', w.x, w.y, w.z, o.s).f('uTurnWas', w.q[0], w.q[1], w.q[2], w.q[3]); g.draw(o.mesh);
    }
  }
}
/** one turn after the other */
export const times = (a: Turn, b: Turn, o: Turn) => { const [x, y, z, w] = a, [i, j, k, r] = b; o[0] = w * i + x * r + y * k - z * j; o[1] = w * j - x * k + y * r + z * i; o[2] = w * k + x * j - y * i + z * r; o[3] = w * r - x * i - y * j - z * k; return o; };
