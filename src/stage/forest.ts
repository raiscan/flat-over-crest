import type { StageSpec } from '../contracts.ts';
import { Noise2 } from '../shared/noise.ts';
import { hash01 } from '../shared/rng.ts';
import { clamp, saturate, smoothstep } from '../shared/mathx.ts';
import type { Land } from './land.ts';
import { LATER, PLACE, type Later } from './places.ts';

/** what one block of a plantation is */
export const Stand = { Open: 0, Spruce: 1, Pine: 2, Young: 3, Felled: 4, Mixed: 5, Birch: 6 } as const;

/**
 * Where trees grow. Scottish and Nordic forestry is planted in blocks with straight edges, rides between them, and one age
 * per block; natural woodland follows water and thins towards the tops. The answer is a density 0..1 plus what kind of stand.
 */
export class Forest {
  density = 0; stand: number = 0; block = 0; rowX = 1; rowZ = 0; low = 0;
  private n: Noise2; private seed: number; private size: number; private c: number; private s: number; private treeline: number; private openShare: number; private bend: number; private climb: number;
  constructor(private spec: StageSpec, private land: Land) {
    this.n = new Noise2(spec.seed ^ 0x6b1d); this.seed = spec.seed & 0xffffff;
    const P = PLACE[spec.place]; this.size = P.block;
    // blocks lie roughly along the valley
    const t = 0.24, a = Math.sqrt(1 - t * t); this.c = land.dirX * a - land.dirZ * t; this.s = land.dirZ * a + land.dirX * t;
    const h = land.near.h; let sum = 0; for (let i = 0; i < h.length; i += 97) sum += h[i]; const mean = sum / Math.ceil(h.length / 97);
    const low = land.floor;
    this.low = low; this.treeline = P.treeline(low, mean);
    this.openShare = 1 - P.forest;
    // planted edges were set out by people walking the ground: they swing with the valley and run along the slopes
    [this.bend, this.climb] = P.edge; this.wood = (LATER[spec.place as keyof typeof LATER] as Later | undefined)?.wood;
  }
  /** what is planted in compartment (i, j) of the forestry grid; neighbours tend to be alike */
  private look(i: number, j: number): void {
    // blocks far out lie beyond the table; they must not borrow another block's place in it
    const k = i >= -128 && i < 128 && j >= -128 && j < 128 ? (i + 128) * 256 + j + 128 : -1;
    if (k >= 0 && this.kinds[k] !== 255) this.kind = this.kinds[k];
    else {
      const like = 0.5 + 0.62 * this.n.fbm(i * 0.62 + 7, j * 0.44 + 3, 2), r = like * 0.72 + 0.28 * hash01(i, j, this.seed + 2), q = hash01(Math.floor(i / 2 + 0.25), j, this.seed + 3);
      this.kind = r < this.openShare * 0.62 + 0.17 ? Stand.Open : this.pickStand(q); if (k >= 0) this.kinds[k] = this.kind;
    }
    this.openBlock = this.kind === Stand.Open;
  }
  private pickStand(q: number): number {
    switch (PLACE[this.spec.place].like) {
      case 'glen': return q < 0.6 ? Stand.Spruce : q < 0.74 ? Stand.Pine : q < 0.84 ? Stand.Young : q < 0.92 ? Stand.Felled : Stand.Mixed;
      case 'jarvi': return q < 0.42 ? Stand.Pine : q < 0.7 ? Stand.Birch : Stand.Mixed;
      case 'fjell': return q < 0.78 ? Stand.Spruce : q < 0.9 ? Stand.Young : Stand.Birch;
      case 'col': return q < 0.6 ? Stand.Spruce : q < 0.85 ? Stand.Pine : Stand.Mixed;
      default: return q < 0.3 ? Stand.Birch : Stand.Mixed;
    }
  }
  private kinds = new Uint8Array(256 * 256).fill(255); private kind = 0; private openBlock = false;

  /** a place that says itself where its trees stand */ private wood: Later['wood'];
  at(x: number, z: number, h: number): number {
    if (this.wood) { this.stand = Stand.Mixed; return this.density = clamp(this.wood(this.n, x, z), 0, 1); }
    const place = PLACE[this.spec.place].like, n = this.n, H = this.size * 0.78, W = this.size * 1.35, seed = this.seed;
    const B = this.bend, wx = x + 7 * n.at(x / 190, z / 190) + B * n.at(x / 820 + 31, z / 820), wz = z + 7 * n.at(z / 190 + 9, x / 190) + B * n.at(x / 820, z / 820 + 57);
    const U = wx * this.c + wz * this.s, V = -wx * this.s + wz * this.c + this.climb * clamp(h - this.low, -40, 160);
    // strips of unequal width, each divided at its own places, like bricks
    const row = (j: number) => (j + 0.7 * (hash01(j, 7, seed) - 0.5)) * H, col = (i: number, j: number) => (i + 0.5 * (hash01(i, j, seed + 1) - 0.5) + 0.5 * (j & 1)) * W + (V - (j + 0.5) * H) * 0.8 * (hash01(i, j, seed + 9) - 0.5);
    let bv = Math.floor(V / H); if (V < row(bv)) bv--; else if (V >= row(bv + 1)) bv++;
    const column = (j: number) => { let i = Math.floor(U / W - 0.5 * (j & 1)); if (U < col(i, j)) i--; else if (U >= col(i + 1, j)) i++; return i; };
    const bu = column(bv), dl = U - col(bu, bv), dr = col(bu + 1, bv) - U, dd = V - row(bv), dt = row(bv + 1) - V;
    this.look(bu, bv); const mine = this.kind, open = this.openBlock; let edge = 40;
    // a gap only where the neighbour is open land or a ride was left between them
    const side = (d: number, i: number, j: number, id: number) => { if (d >= edge) return; this.look(i, j); if (this.openBlock) edge = Math.min(edge, d + 2); else if (hash01(id, 91, seed + 6) < 0.34) edge = Math.min(edge, d); else if (this.kind !== mine) edge = Math.min(edge, d + 4.5); };
    side(dl, bu - 1, bv, bu * 311 + bv * 2 + 1e6); side(dr, bu + 1, bv, (bu + 1) * 311 + bv * 2 + 1e6); if (dd < 40) side(dd, column(bv - 1), bv - 1, bv * 17 + 5e6); if (dt < 40) side(dt, column(bv + 1), bv + 1, (bv + 1) * 17 + 5e6);
    this.block = (hash01(bu, bv, seed + 4) * 65536) | 0;
    const t = hash01(bu, bv, this.seed + 5) * 0.5 - 0.25; this.rowX = this.c * (1 - t * t * 0.5) - this.s * t; this.rowZ = this.s * (1 - t * t * 0.5) + this.c * t;
    let stand: number = Stand.Open, dens = 0;
    const clump = saturate(0.5 + n.fbm(x / 90, z / 90, 3) * 1.1);
    if (place === 'glen') {
      const above = h - this.treeline + (hash01(bu, bv, this.seed + 6) - 0.5) * 90;
      if (!open && above < 0) {
        stand = mine; dens = smoothstep(3.5, 7, edge) * (stand === Stand.Mixed ? 0.25 + 0.75 * clump : 0.88 + 0.12 * clump);
        if (stand === Stand.Felled) dens *= 0.06;
      } else { stand = Stand.Birch; dens = smoothstep(0.62, 0.95, clump) * (above < 30 ? 0.42 : 0.1); }
    } else if (place === 'jarvi') {
      if (!open) { stand = mine; dens = (0.55 + 0.45 * clump) * smoothstep(0, 5, edge + 2); }
      else { stand = Stand.Birch; dens = 0.5 * smoothstep(0.62, 0.9, clump); }
    } else if (place === 'fjell') {
      const thin = smoothstep(90, -90, h - this.treeline), glade = saturate(0.5 + 0.95 * n.fbm(x / 260, z / 260, 2)); stand = open ? Stand.Spruce : mine;
      dens = thin * smoothstep(0.24, 0.46, glade) * (0.35 + 0.65 * clump); // open bogs and glades with natural edges
    } else if (place === 'col') {
      const thin = smoothstep(120, -160, h - this.treeline); stand = open ? Stand.Spruce : mine; dens = thin * smoothstep(0.36, 0.66, clump) * (open ? 0.35 : 1);
    } else {
      if (mine === Stand.Birch) { stand = Stand.Birch; dens = 0.8 * smoothstep(3, 6, edge); } // olive groves in rows
      else { stand = Stand.Mixed; dens = 0.1 + 0.55 * smoothstep(0.55, 0.9, clump); }
    }
    for (const l of this.land.lakes) if (h < l.y + 1.1 && (x - l.x) ** 2 + (z - l.z) ** 2 < l.radius * l.radius * 1.1) dens = 0;
    if (this.land.coast && this.land.coast.rough(x, z) < 16) dens = 0; // no tree stands on the very edge
    this.stand = stand; return this.density = clamp(dens, 0, 1);
  }
}
