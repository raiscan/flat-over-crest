import { frustum, FrameBlock, type View } from './frame.ts';
import type { Device, Target } from './gl.ts';
import { cross, m4, mul, norm, type M4, type V3 } from './mat.ts';

export const SHADOW_SIZE = 2048;
/** metres of the light's own depth covered by the shadow pictures */
export const SHADOW_RANGE = 900;
const ENDS = [11, 38, 130, 480], EVERY = [1, 1, 2, 4], TURN = [0.03, 0.03, 0.09, 0.18], SPARE = [1.5, 2, 4, 9];

export interface Cascade { block: FrameBlock; matrix: M4; planes: Float64Array; planeCount: number; texel: number; pos: V3; due: boolean; x: number; y: number }

/** The sun's view of the world in four squares, each covering a longer stretch in front of the camera. */
export class Shadows {
  readonly target: Target; readonly cascades: Cascade[] = []; private right: V3 = [1, 0, 0]; private up: V3 = [0, 1, 0]; private frame = 0; fresh = true;
  constructor(private g: Device, clip: boolean) {
    this.clip = clip; const S = SHADOW_SIZE * 2;
    this.target = g.target([], g.texture({ width: S, height: S, format: 'd32f', filter: 'nearest', name: 'sun shadows' }));
    for (let i = 0; i < 4; i++) this.cascades.push({ block: new FrameBlock(g), matrix: m4(), planes: new Float64Array(36), planeCount: 5, texel: 0.01, pos: [0, 0, 0], due: true, x: (i & 1) * SHADOW_SIZE, y: (i >> 1) * SHADOW_SIZE });
  }
  private clip: boolean;
  /** place the four squares; `main` is the frame block of the real camera, whose shadow fields are filled in */
  update(view: View, sun: V3, main: FrameBlock) {
    const back = norm(sun), up0: V3 = Math.abs(back[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]; this.right = norm(cross(up0, back)); this.up = cross(back, this.right);
    const t = Math.tan(view.fov / 2), k = Math.sqrt(1 + t * t * (1 + view.aspect * view.aspect)); this.frame++;
    for (let i = 0; i < 4; i++) {
      const c = this.cascades[i], near = i ? ENDS[i - 1] * 0.92 : 0.05, far = ENDS[i]; c.due = this.fresh || this.frame % EVERY[i] === (i === 3 ? 1 % EVERY[i] : 0) ;
      if (c.due) {
        // a ball round this slice of the view: its size never changes as the camera turns, so shadows do not shimmer
        const mid = Math.min(far, (near + far) / 2 * k * k), r = Math.max(Math.hypot(far * k, 0) ** 2 - 2 * far * mid + mid * mid, (near * k) ** 2 - 2 * near * mid + mid * mid) ** 0.5 + 0.5, R = Math.ceil(r * 8) / 8;
        const cx = view.pos[0] - view.back[0] * mid, cy = view.pos[1] - view.back[1] * mid, cz = view.pos[2] - view.back[2] * mid, texel = 2 * R / SHADOW_SIZE; c.texel = texel;
        const sx = Math.round((cx * this.right[0] + cy * this.right[1] + cz * this.right[2]) / texel) * texel, sy = Math.round((cx * this.up[0] + cy * this.up[1] + cz * this.up[2]) / texel) * texel, sz = cx * back[0] + cy * back[1] + cz * back[2];
        const P: V3 = [this.right[0] * sx + this.up[0] * sy + back[0] * sz, this.right[1] * sx + this.up[1] * sy + back[1] * sz, this.right[2] * sx + this.up[2] * sy + back[2] * sz]; c.pos = P;
        // clip matrix about P: x,y in +-1; depth 1 nearest the sun, 0 furthest
        const m = c.matrix, rx = this.right, u = this.up, z = 1 / SHADOW_RANGE; m.fill(0);
        for (let a = 0; a < 3; a++) { m[a * 4] = rx[a] / R; m[a * 4 + 1] = u[a] / R; m[a * 4 + 2] = this.clip ? back[a] * z : back[a] * z * 2; } m[14] = this.clip ? 0.5 : 0; m[15] = 1;
        frustum(c.planes, m, 0, back); // the four sides; open towards the sun, closed behind what is seen, where nothing can throw a shadow on it
        c.planes.set([back[0], back[1], back[2], R], 16); c.planeCount = 5;
        // and closed where the camera looks away: whatever stands outside one side of the picture, and has its shadow falling further outside, is never seen to throw one
        for (let k = 0; k < 4; k++) {
          const v = view.planes, n: V3 = [v[k * 4], v[k * 4 + 1], v[k * 4 + 2]], ahead = -(n[0] * view.back[0] + n[1] * view.back[1] + n[2] * view.back[2]), a = TURN[i]; // the camera may turn a little before this square is drawn again
          for (let j = 0; j < 3; j++) n[j] += (-view.back[j] - ahead * v[k * 4 + j]) * a; const q = norm(n); if (q[0] * back[0] + q[1] * back[1] + q[2] * back[2] < 0.02) continue;
          c.planes.set([...q, q[0] * (P[0] - view.pos[0]) + q[1] * (P[1] - view.pos[1]) + q[2] * (P[2] - view.pos[2]) + SPARE[i]], c.planeCount++ * 4);
        }
        c.block.copy(main); c.block.set('VP', m).set('VPn', m).set4('Cam', P[0], P[1], P[2], 0.1);
      }
      // from camera-relative positions to the atlas
      const d = [view.pos[0] - c.pos[0], view.pos[1] - c.pos[1], view.pos[2] - c.pos[2]], m = c.matrix, sm = SM; sm.set(m);
      for (let r = 0; r < 3; r++) sm[12 + r] = m[r] * d[0] + m[4 + r] * d[1] + m[8 + r] * d[2] + m[12 + r];
      const ox = (i & 1) * 0.5 + 0.25, oy = (i >> 1) * 0.5 + 0.25, dz = this.clip ? 1 : 0.5, dw = this.clip ? 0 : 0.5;
      for (let a = 0; a < 4; a++) { sm[a * 4] = sm[a * 4] * 0.25 + (a === 3 ? ox : 0); sm[a * 4 + 1] = sm[a * 4 + 1] * 0.25 + (a === 3 ? oy : 0); sm[a * 4 + 2] = sm[a * 4 + 2] * dz + (a === 3 ? dw : 0); }
      main.set('ShadowM', sm, i * 16); TEXEL[i] = c.texel;
    }
    main.set('CascadeTexel', TEXEL).set('Cascade', ENDS); this.fresh = false;
  }
  render(draw: (c: Cascade, index: number) => void) {
    const g = this.g; g.setTarget(this.target); g.blend('none'); g.bias(true, -1.6, -2);
    this.cascades.forEach((c, i) => {
      if (!c.due) return; g.viewport(c.x, c.y, SHADOW_SIZE, SHADOW_SIZE); g.scissor(true, c.x, c.y, SHADOW_SIZE, SHADOW_SIZE); g.clearDepth(); g.scissor(false); g.depth(true, true); c.block.use(); draw(c, i);
    });
    g.bias(false);
  }
}
const SM = m4(), TEXEL = [0, 0, 0, 0]; void mul;
