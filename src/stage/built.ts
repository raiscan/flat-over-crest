import { Hit } from '../contracts.ts';
import { clamp } from '../shared/mathx.ts';

/** walls and houses beside the road, for whoever has to keep its leaves out of them */
export class Built {
  private cells = new Map<number, number[]>();
  constructor(private segments: number[]) { for (let i = 0; i < segments.length; i += 7) if (segments[i + 6] === Hit.Wall || segments[i + 6] === Hit.Building) { const x0 = Math.min(segments[i], segments[i + 2]) - 6, x1 = Math.max(segments[i], segments[i + 2]) + 6, z0 = Math.min(segments[i + 1], segments[i + 3]) - 6, z1 = Math.max(segments[i + 1], segments[i + 3]) + 6; for (let a = Math.floor(x0 / 8); a <= Math.floor(x1 / 8); a++) for (let b = Math.floor(z0 / 8); b <= Math.floor(z1 / 8); b++) { const k = a * 65536 + b, l = this.cells.get(k); if (l) l.push(i); else this.cells.set(k, [i]); } } }
  /** does something that goes `r` metres to the side (at most 5) touch one of them? Stones stand out of a wall a little farther than what the car can hit */
  touches(x: number, z: number, r: number): boolean {
    const g = this.segments; for (const i of this.cells.get(Math.floor(x / 8) * 65536 + Math.floor(z / 8)) ?? []) { const dx = g[i + 2] - g[i], dz = g[i + 3] - g[i + 1], t = clamp(((x - g[i]) * dx + (z - g[i + 1]) * dz) / Math.max(1e-6, dx * dx + dz * dz), 0, 1); if ((x - g[i] - t * dx) ** 2 + (z - g[i + 1] - t * dz) ** 2 < (g[i + 4] + 0.13 + r) ** 2) return true; }
    return false;
  }
}
