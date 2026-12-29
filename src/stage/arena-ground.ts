/** A roof in the sand is a moving piece of ground. A wheel samples the same height as a loose piece or the bottom of the chassis. */
import { CAR_SPEC, Hit, Surface, type Ground, type GroundHit, type RingHit, type Vec3 } from '../contracts.ts';
import { along, HIGH, shop, type Car, type Goods, type Island, type ObjectPlan, type Pitch } from '../shared/arena-set.ts';
import { saturate, smoothstep } from '../shared/mathx.ts';
import { hash01 } from '../shared/rng.ts';

export type Tile = Pitch & { start: number; direction: number; direct: boolean; tipped: boolean; tilt: number; hit: number; speed: number };
export type Line = { tiles: Tile[]; loo: boolean; cover?: boolean; last: number; till: number; fallen: number };
export type Parked = Car & { half: number; length: number; high: number; fold: number; hit: number; flat: number; pressure: number; touched: number };
export type Stock = Goods & { hit: number; broken: number };
type Target = { kind: RingHit; pos: Vec3; nth: number };

export class ArenaGround implements Ground {
  readonly rows: Line[] = [];
  readonly cars: Parked[] = [];
  readonly islands: Island[] = [];
  readonly stock: Stock[] = [];
  readonly targets: Target[] = [];
  private west = Infinity; private north = Infinity; private east = -Infinity; private south = -Infinity;
  constructor(private sand: Ground, set: readonly ObjectPlan[]) {
    const target = (kind: Target['kind'], at: Pitch, y: number, nth: number) => this.targets.push({ kind, pos: [at.x, y, at.z], nth }) - 1;
    for (const p of set) {
      if (p.kind === 'car') {
        const [width, high, length] = CAR_SPEC[p.model].size, n = this.cars.length;
        const pad = length * .5 + 1;
        this.west = Math.min(this.west, p.x - pad); this.north = Math.min(this.north, p.z - pad);
        this.east = Math.max(this.east, p.x + pad); this.south = Math.max(this.south, p.z + pad);
        this.cars.push({ ...p, half: width * .5, length: length * .5, high, fold: .36 + hash01(n, 11, 3) * .19, flat: 0, pressure: 0, touched: -1, hit: target(Hit.Tin, p, 0, n) });
      } else if (p.kind === 'row') {
        const tiles = along(p).map((q, i) => ({ ...q, hit: target(p.loo ? Hit.Loo : Hit.Domino, q, sand.height(q.x, q.z), i),
          start: Infinity, direction: 1, direct: false, tipped: false, tilt: 0, speed: 0 }));
        this.rows.push({ tiles, loo: !!p.loo, cover: p.cover, last: -1, till: -1, fallen: 0 });
      } else {
        this.islands.push(p);
        for (const g of shop(p)) this.stock.push({ ...g, hit: target(g.kind, g, HIGH, this.stock.length), broken: -1 });
      }
    }
  }

  reset() {
    for (const p of this.stock) p.broken = -1;
    for (const car of this.cars) { car.flat = car.pressure = 0; car.touched = -1; }
    for (const row of this.rows) this.stand(row);
  }
  stand(row: Line) {
    row.till = row.last = -1; row.fallen = 0;
    for (const t of row.tiles) { t.start = Infinity; t.direct = t.tipped = false; t.tilt = t.speed = 0; }
  }

  /** The tyre is nearly a metre high at its centre. Let the tread meet the edge before the axle is right over it. */
  private tin(x: number, z: number) {
    let y = 0;
    for (let i = 0; i < this.cars.length; i++) {
      const p = this.cars[i], dx = x - p.x, dz = z - p.z;
      if (Math.abs(dx) > p.length + 1 || Math.abs(dz) > p.length + 1) continue;
      const u = Math.abs(dx * p.cos - dz * p.sin), v = Math.abs(dx * p.sin + dz * p.cos);
      const skirt = saturate(Math.min((p.half + .94 - u) / 1.38, (p.length + .62 - v) / 1.13));
      const roof = p.high * (.63 + .37 * smoothstep(.84, .36, v / p.length));
      y = Math.max(y, skirt * (roof + (p.fold - roof) * p.flat));
    }
    return y;
  }
  private near(x: number, z: number) { return z > this.north && z < this.south && x > this.west && x < this.east; }
  height(x: number, z: number) {
    const h = this.sand.height(x, z);
    return this.near(x, z) ? Math.max(h, this.tin(x, z)) : h;
  }
  sample(x: number, z: number, out: GroundHit) {
    this.sand.sample(x, z, out);
    out.surface = out.wet > .35 ? Surface.Mud : Surface.FirmSand;
    if (this.near(x, z)) {
      const y = this.tin(x, z);
      if (y > out.y) {
        const u = this.height(x - .085, z) - this.height(x + .085, z), v = this.height(x, z - .085) - this.height(x, z + .085);
        const k = 1 / Math.sqrt(u * u + v * v + .17 * .17);
        out.y = y; out.nx = u * k; out.ny = .17 * k; out.nz = v * k; out.surface = Surface.Tarmac;
      }
    }
    return out;
  }
}
