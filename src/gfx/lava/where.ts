import type { PropPlacement } from '../../contracts.ts';

/** a spot in the middle of a lava river: `e` metres from its edge to the place asked for (negative = in it), the way it flows */
export interface Near { e: number; x: number; y: number; z: number; half: number; heat: number; dx: number; dz: number }

/** Finds the lava next to a place. The generator hands the rivers over as things of type 'lava': points two metres apart, with half width and heat in pairs. */
export class Where {
  readonly runs: { path: number[]; wide: number[]; box: [number, number, number, number] }[]; private out: Near = { e: 0, x: 0, y: 0, z: 0, half: 0, heat: 0, dx: 0, dz: 0 };
  constructor(props: readonly PropPlacement[] = []) {
    this.runs = props.filter(p => p.type === 'lava' && p.path && p.wide).map(p => { const path = p.path!, box: [number, number, number, number] = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < path.length; i += 3) { box[0] = Math.min(box[0], path[i]); box[1] = Math.min(box[1], path[i + 2]); box[2] = Math.max(box[2], path[i]); box[3] = Math.max(box[3], path[i + 2]); } return { path, wide: p.wide!, box }; });
  }
  /** null when there is none within `far` metres of its middle (the result is reused) */
  near(x: number, z: number, far: number): Near | null {
    let best = far * far, run: { path: number[]; wide: number[] } | null = null, at = 0;
    for (const r of this.runs) { const b = r.box; if (x < b[0] - far || z < b[1] - far || x > b[2] + far || z > b[3] + far) continue; const p = r.path; for (let i = 0; i < p.length; i += 3) { const d = (p[i] - x) ** 2 + (p[i + 2] - z) ** 2; if (d < best) { best = d; run = r; at = i; } } }
    if (!run) return null; const p = run.path, k = (at / 3) * 2, a = Math.max(0, at - 3), b = Math.min(p.length - 3, at + 3), l = Math.hypot(p[b] - p[a], p[b + 2] - p[a + 2]) || 1, o = this.out;
    o.half = run.wide[k]; o.heat = run.wide[k + 1]; o.e = Math.sqrt(best) - o.half; o.x = p[at]; o.y = p[at + 1]; o.z = p[at + 2]; o.dx = (p[b] - p[a]) / l; o.dz = (p[b + 2] - p[a + 2]) / l; return o;
  }
}
