/**
 * What stands beside the road and is light enough to give way: bales of straw, wooden fences, boards on legs, snow poles, tape, plastic barriers, the arches full of air.
 * The drive itself knows nothing of this file (src/sim takes a little speed and forgets the thing); here the pieces fly, bounce and roll until they lie still.
 *
 * Everything follows from the poses of the cars, on a clock of its own with fixed steps: the same drive leaves the same heap behind. In a replay the poses
 * come from the tape (`Reel`), so after a jump the pieces are worked out again from the start, quickly and without a sound. What it looks like: loosedraw.ts.
 *
 * All forces are per kilogram: a piece only ever meets things that are far heavier than itself (the car, the ground, a tree), so its own weight does not matter.
 */
import { CAR_SPEC, Hit, Surface, type CarId, type ColliderData, type Ground, type GroundHit, type Reel, type Thud, type Vec3, type VehicleState } from '../contracts.ts';
import { caught, muzzle } from '../shared/fishtank.ts';
import { vehicleState } from '../shared/pose.ts';
import { hash01 } from '../shared/rng.ts';
import { clamp } from '../shared/mathx.ts';
import { bodyOf } from '../sim/tuning.ts';
import { lightStock, STOCK, type Stock } from '../shared/market.ts';
import type { PropInstance } from './props/layout.ts';

type V3 = readonly [number, number, number];
export const STEP = 1 / 120;
/** more than this many in the air at once nobody can follow; then the ones that lie almost still lie down for good */
export const BUSY = 40;
/** and so many lie about at most: the oldest ones far away make room */
export const MOST = 512;
/** torn tapes: no more than the picture has room for */
export const TAPES = 48;
/** What sliding costs beyond plain rubbing, 1/s: a rail skates over tarmac, digs into gravel and gets caught in grass. In the order of `Surface`; what is missing is like gravel */
const DIG: Partial<Record<number, number>> = { [Surface.Tarmac]: 0.7, [Surface.WetTarmac]: 0.5, [Surface.Ice]: 0.15, [Surface.Grass]: 3.4, [Surface.Forest]: 3.4, [Surface.Snow]: 1.6, [Surface.DeepSnow]: 6, [Surface.DeepWater]: 6 };
/** how high above the ground anything flies, and how fast the ground throws it up again, m and m/s. More is a joke, not a crash */
const LOFT = 4.6, KICK = 3.6;
const HARD_LIMIT = 90, GRAVITY = 9.81, BELLY = 0.17, CELL = 8, FAR_CELL = 16, SKIP = 8, NODES = 13;

// ------------------------------------------------------------------------------------------------ what there is to break

export interface Shape {
  /** the box it fills, seen from its centre of gravity: half its size, and where the middle of the box is */ half: V3; mid: V3;
  /** where the centre of gravity was while the thing still stood */ at: V3;
  /** lies on its side and rolls about its x axis */ drum?: boolean;
  grip: number; bounce: number; /** how the air slows it along its own axes, 1/m */ drag: V3; /** a flat thing turns broadside to the wind */ flutter: number;
  /** how far it bends when it is struck */ flex: number;
  /** how high it may fly, metres */ loft: number;
  drops: Thud['what'] | null; straw: boolean;
  /** stays where it broke off */ still?: boolean;
}
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, more: Partial<Shape>, at: V3 = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]): Shape => ({
  half: [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], mid: [(x0 + x1) / 2 - at[0], (y0 + y1) / 2 - at[1], (z0 + z1) / 2 - at[2]], at, grip: 0.6, bounce: 0.25, drag: [0, 0, 0], flutter: 0, flex: 0, loft: LOFT, drops: null, straw: false, ...more,
});
const STRAW = { grip: 0.85, bounce: 0.1, drops: 'dropstraw', straw: true } as const, WOOD = { grip: 0.75, bounce: 0.28, drops: 'dropwood', loft: 2.9 } as const, METAL = { grip: 0.5, bounce: 0.3, drops: 'dropboard' } as const, STAYS = { still: true } as const;
/** where a board, a pole and a post break off, metres above the ground; loosemesh.ts cuts there too */
export const BREAK = { board: 0.15, pole: 0.12, post: 0.14 };
export const SHAPES = {
  cart: box(-2, 2, 0, 1.45, -.94, .94, WOOD, [.95, .76, 0]),
  vat: box(-1, 1, -.2, .95, -1, 1, WOOD), plant: box(-.37, .46, 0, 1.04, -.37, .46, WOOD),
  skeins: box(-2.2, 2.2, 0, 2.36, -.58, .58, { ...WOOD, drag: [.01, .015, .09] }),
  awning: box(-1.57, 1.57, 1.65, 2.68, -1.05, 1, { drag: [.04, .28, .06], flutter: .2, loft: 4, drops: 'dropstraw' }),
  counter: box(-1.3, 1.3, -.05, 1.36, -.69, .41, WOOD),
  upright: box(-.04, .04, 0, 2.25, -.04, .04, { ...WOOD, flex: .85 }),
  sack: box(-.3, .3, 0, .84, -.3, .3, STRAW), basket: box(-.33, .33, 0, .3, -.33, .33, WOOD),
  crate: box(-.36, .36, .02, .34, -.24, .24, WOOD),
  melon: box(-.135, .135, -.125, .125, -.135, .135, { drum: true, bounce: .48, grip: .48 }),
  orange: box(-.055, .055, -.055, .055, -.055, .055, { drum: true, bounce: .61, grip: .45 }),
  clay: box(-.15, .15, -.14, .14, -.05, .05, { ...METAL, drops: null, drag: [.01, .02, .09] }),
  drum: box(-0.59, 0.59, -0.05, 1.09, -0.575, 0.575, { ...STRAW, drum: true, drag: [0.014, 0.014, 0.014] }),
  // the other bale is a stack of four small ones: two below, two across on top
  small0: box(-0.51, 0.51, -0.05, 0.31, -0.48, -0.01, { ...STRAW, drag: [0.008, 0.02, 0.012] }), small1: box(-0.51, 0.51, -0.05, 0.31, 0.015, 0.485, { ...STRAW, drag: [0.008, 0.02, 0.012] }),
  small2: box(-0.5, -0.03, 0.305, 0.665, -0.51, 0.51, { ...STRAW, drag: [0.012, 0.02, 0.008] }), small3: box(0.015, 0.485, 0.305, 0.665, -0.51, 0.51, { ...STRAW, drag: [0.012, 0.02, 0.008] }),
  lump0: box(-0.31, 0.31, -0.17, 0.17, -0.26, 0.26, { ...STRAW, bounce: 0.05, drag: [0.03, 0.05, 0.03] }), lump1: box(-0.25, 0.25, -0.2, 0.2, -0.29, 0.29, { ...STRAW, bounce: 0.05, drag: [0.035, 0.045, 0.03] }), lump2: box(-0.34, 0.34, -0.13, 0.13, -0.21, 0.21, { ...STRAW, bounce: 0.05, drag: [0.035, 0.07, 0.04] }),
  rail: box(-0.5, 0.5, -0.045, 0.045, -0.022, 0.022, { ...WOOD, drag: [0, 0.006, 0.012], flex: 1 }), half: box(-0.5, 0.5, -0.045, 0.045, -0.022, 0.022, { ...WOOD, drag: [0, 0.006, 0.012], flex: 0.4 }), shard: box(-0.21, 0.21, -0.014, 0.014, -0.009, 0.009, { ...WOOD, drops: null, drag: [0, 0.05, 0.05] }),
  post: box(-0.058, 0.058, -0.11, 1.1, -0.056, 0.056, WOOD, [0, 0, 0]), postTop: box(-0.058, 0.058, BREAK.post, 1.09, -0.056, 0.056, { ...WOOD, drag: [0.005, 0, 0.005] }), postStump: box(-0.06, 0.06, -0.1, 0.2, -0.06, 0.06, STAYS, [0, 0, 0]),
  arrow: box(-0.54, 0.54, BREAK.board, 1.29, -0.08, 0.04, { ...METAL, drag: [0.001, 0.003, 0.05], flutter: 0.11 }, [0, 0.9, -0.03]), arrowStump: box(-0.4, 0.4, -0.7, 0.22, -0.05, 0.05, STAYS, [0, 0, 0]),
  sign: box(-0.4, 0.4, BREAK.board, 1.56, -0.08, 0.04, { ...METAL, drag: [0.001, 0.003, 0.05], flutter: 0.11 }, [0, 1.08, -0.03]), signStump: box(-0.3, 0.3, -0.7, 0.22, -0.05, 0.05, STAYS, [0, 0, 0]),
  pole: box(-0.024, 0.024, BREAK.pole, 1.87, -0.024, 0.024, { ...WOOD, bounce: 0.35, drops: 'pole', loft: LOFT, drag: [0.012, 0, 0.012], flex: 1.7 }), poleStump: box(-0.03, 0.03, -0.1, 0.2, -0.03, 0.03, STAYS, [0, 0, 0]),
  stake: box(-0.024, 0.024, -0.02, 1.01, -0.02, 0.02, { ...WOOD, drops: null, drag: [0.01, 0, 0.01], flex: 0.5 }), flag: box(-0.024, 0.3, 0.05, 3.05, -0.024, 0.024, { ...METAL, drag: [0.02, 0.004, 0.09], flex: 1.2 }, [0.02, 1.55, 0]),
  block: box(-0.59, 0.59, -0.02, 0.86, -0.22, 0.22, { grip: 0.55, bounce: 0.22, drops: 'dropboard', loft: 2.2, drag: [0.004, 0.006, 0.012] }, [0, 0.36, 0]),
  skirt0: box(-0.8, 0.8, -0.05, 0.1, -0.65, 0.65, STAYS, [0, 0, 0]), skirt1: box(-0.8, 0.8, -0.05, 0.1, -0.8, 0.8, STAYS, [0, 0, 0]),
} satisfies Record<string, Shape>;
/** A piece that brings its own model and size. */
const FRAGMENT = box(-.5, .5, -.5, .5, -.5, .5, { bounce: .36, loft: 7.6, drag: [.025, .021, .025] });
export type PieceName = keyof typeof SHAPES | 'fragment';

export type Kind = Stock | 'bale' | 'stack' | 'board' | 'sign' | 'pole' | 'stake' | 'flag' | 'post' | 'bay' | 'tape' | 'foot' | 'block';
/** something that still stands; a bay of a fence or of tape is a line along its own x axis */
export interface Thing {
  /** which placement it is in the list of props */ id: number; kind: Kind; model: string; x: number; y: number; z: number; yaw: number; cos: number; sin: number; scale: number; seed: number;
  /** half its length along the ground, how much it rises along it */ half: number; rise: number; /** how near the car's side has to come; no car above this height touches it */ reach: number; top: number;
  gone: boolean; /** for a bay: the posts at its two ends */ ends: (Thing | null)[]; /** a post that was only pushed aside */ lean: Body | null; /** which foot of an arch, and when it may be struck again */ side: number; after: number;
}
/** what a model is, how near a car must come (the same as in src/stage/props.ts where the drive feels it too), how high it is */
/** a plastic barrier is so long, metres */ export const BLOCK = 1.2;
const KINDS: Record<string, [Kind, number, number]> = {
  bale0: ['bale', 0.62, 0.9], bale1: ['stack', 0.62, 0.9], arrow_L: ['board', 0.16, 1.2], arrow_R: ['board', 0.16, 1.2], sign: ['sign', 0.3, 1.5], split: ['sign', 0.3, 1.5], snowpole: ['pole', 0.03, 1.7],
  stake: ['stake', 0.02, 0.98], flags: ['flag', 0.03, 3], fence_post: ['post', 0.06, 1], fence: ['bay', 0.06, 0.84], tape: ['tape', 0.02, 0.96], block0: ['block', 0.22, 0.86], block1: ['block', 0.22, 0.86],
};
export function thingsOf(props: readonly PropInstance[]): Thing[] {
  const all: Thing[] = [], by: (Thing | undefined)[] = [];
  const put = (id: number, p: PropInstance, kind: Kind, reach: number, high: number, x = p.x, z = p.z, half = 0, side = 0) => {
    const t: Thing = { id, kind, model: p.model, x, y: p.y, z, yaw: p.yaw, cos: Math.cos(p.yaw), sin: Math.sin(p.yaw), scale: half ? 1 : p.sx, seed: p.seed, half, rise: p.rise, reach, top: p.y + high + Math.abs(p.rise) / 2, gone: false, ends: [null, null], lean: null, side, after: 0 };
    all.push(t); return t;
  };
  props.forEach((p, id) => {
    if (p.model.startsWith('market:')) {
      const name = p.model.slice(7) as Stock, [half, r, high] = STOCK[name];
      const t = put(id, p, name, r * p.sx, high * p.sy, p.x, p.z, half * p.sx); t.scale = p.sx; return;
    }
    const k = KINDS[p.model];
    if (k) by[id] = put(id, p, k[0], k[1], k[2], p.x, p.z, k[0] === 'bay' || k[0] === 'tape' ? p.sx / 2 : k[0] === 'block' ? BLOCK / 2 : 0);
    else if (p.model === 'start' || p.model === 'finish') for (const side of [-1, 1]) put(id, p, 'foot', 0.22, 4, p.x + Math.cos(p.yaw) * side * p.sx / 2, p.z - Math.sin(p.yaw) * side * p.sx / 2, 0, side);
  });
  for (const t of all) if (t.kind === 'bay' || t.kind === 'tape') t.ends = [by[t.id - 1], by[t.id + 1]].map(e => e && (e.kind === 'post' || e.kind === 'stake') ? e : null); // layout.ts puts them down in that order: post, bay, post
  return all;
}

// ------------------------------------------------------------------------------------------------ a piece

interface Pin { /** where on the piece the nail is */ at: V3; x: number; y: number; z: number; /** m/s it can take away in one step before it gives */ hold: number; post: Thing | null }
/** still stuck in the ground: which way it leans, how far it will, how far it does */
interface Root { x: number; z: number; to: number; angle: number; rate: number }

export class Body {
  name: PieceName = 'drum'; shape: Shape = SHAPES.drum; asleep = true; x = 0; y = 0; z = 0; readonly q = [0, 0, 0, 1]; vx = 0; vy = 0; vz = 0; wx = 0; wy = 0; wz = 0;
  /** its own axes in the world, one after the other */ readonly m = new Float64Array(9);
  readonly scale = [1, 1, 1]; readonly half = [0, 0, 0]; readonly mid = [0, 0, 0]; /** how easily it turns about its axes */ readonly ease = [1, 1, 1]; reach = 1; core = 0.1;
  /** of the model it came from, for the picture: which of the boards, and its colour */ model = ''; tone = 0; /** decides whatever could go either way */ seed = 0; age = 0; rest = 0; air = 0; /** seconds since a car first touched it, as long as it is still at that car */ ride = 0; bend = 0; bendRate = 0; owe = 0; lift = 0; pin: Pin | null = null; root: Root | null = null; from: Thing | null = null; /** has been struck too hard to stay in one piece */ spent = false; /** how much of the snow it stood under is still on it */ snow = 0; /** where it was when it began to lie still */ readonly ref = [0, 0, 0, 0, 0, 0, 0];
  /** the picture has to look at it again */ moved = true; /** just come into being: there was no picture of it before */ fresh = true;

  axes() {
    const q = this.q, x = q[0], y = q[1], z = q[2], w = q[3], m = this.m;
    m[0] = 1 - 2 * (y * y + z * z); m[1] = 2 * (x * y + w * z); m[2] = 2 * (x * z - w * y);
    m[3] = 2 * (x * y - w * z); m[4] = 1 - 2 * (x * x + z * z); m[5] = 2 * (y * z + w * x);
    m[6] = 2 * (x * z + w * y); m[7] = 2 * (y * z - w * x); m[8] = 1 - 2 * (x * x + y * y);
  }
  turn(dt: number) {
    const q = this.q, x = q[0], y = q[1], z = q[2], w = q[3], a = this.wx * dt / 2, b = this.wy * dt / 2, c = this.wz * dt / 2;
    q[0] = x + a * w + b * z - c * y; q[1] = y + b * w + c * x - a * z; q[2] = z + c * w + a * y - b * x; q[3] = w - a * x - b * y - c * z;
    const l = 1 / Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]); q[0] *= l; q[1] *= l; q[2] *= l; q[3] *= l;
  }
  /** the change of spin that a turning push (tx, ty, tz) makes; into T */
  spun(tx: number, ty: number, tz: number) {
    const m = this.m, e = this.ease, a = (m[0] * tx + m[1] * ty + m[2] * tz) * e[0], b = (m[3] * tx + m[4] * ty + m[5] * tz) * e[1], c = (m[6] * tx + m[7] * ty + m[8] * tz) * e[2];
    T[0] = m[0] * a + m[3] * b + m[6] * c; T[1] = m[1] * a + m[4] * b + m[7] * c; T[2] = m[2] * a + m[5] * b + m[8] * c;
  }
  /** a push of (jx, jy, jz) m/s at a point as seen from the centre of gravity */
  push(rx: number, ry: number, rz: number, jx: number, jy: number, jz: number) {
    this.vx += jx; this.vy += jy; this.vz += jz; this.spun(ry * jz - rz * jy, rz * jx - rx * jz, rx * jy - ry * jx); this.wx += T[0]; this.wy += T[1]; this.wz += T[2];
  }
  /** how much a push along n at that point moves the point itself along n */
  gives(rx: number, ry: number, rz: number, nx: number, ny: number, nz: number): number {
    const a = ry * nz - rz * ny, b = rz * nx - rx * nz, c = rx * ny - ry * nx; this.spun(a, b, c); return 1 + a * T[0] + b * T[1] + c * T[2];
  }
  /** something hard with normal n moves at u and touches the point r: bounce and rub. Returns how hard it struck, m/s */
  strike(rx: number, ry: number, rz: number, nx: number, ny: number, nz: number, ux: number, uy: number, uz: number, bounce: number, grip: number): number {
    const vx = this.vx + this.wy * rz - this.wz * ry - ux, vy = this.vy + this.wz * rx - this.wx * rz - uy, vz = this.vz + this.wx * ry - this.wy * rx - uz, vn = vx * nx + vy * ny + vz * nz;
    if (vn >= 0) return 0; const j = -(1 + (vn < -1 ? bounce : 0)) * vn / this.gives(rx, ry, rz, nx, ny, nz);
    const tx = vx - vn * nx, ty = vy - vn * ny, tz = vz - vn * nz, slide = Math.sqrt(tx * tx + ty * ty + tz * tz); let k = 0;
    if (slide > 1e-6) k = -Math.min(grip * j, slide / this.gives(rx, ry, rz, tx / slide, ty / slide, tz / slide)) / slide;
    this.push(rx, ry, rz, nx * j + tx * k, ny * j + ty * k, nz * j + tz * k); return -vn;
  }
}
const T = [0, 0, 0];

/** a length of tape that has come off its stakes: a chain of points */
export class Strip {
  readonly p = new Float64Array(NODES * 3); readonly old = new Float64Array(NODES * 3); readonly low = new Uint8Array(NODES); ends = [true, true]; readonly tied = new Float64Array(6); link = 0.3; asleep = false; age = 0; rest = 0; seed = 0; moved = true; fresh = true;
  /** the tape of the next bay, by which of our ends we hang on it, and on which of its points */ lead: Strip | null = null; hang = 0; from = 0;
  /** which car has caught it, by which point, where on the car, until when */ on: Ram | null = null; by = 0; readonly at = [0, 0, 0]; until = 0;
}

// ------------------------------------------------------------------------------------------------ the car that comes along

/** A car as something hard that moves: a body and a cabin, each a few planes (normal, distance, 1 = one can be pushed out through it) in the car's own axes: x right, y up, z back. */
export class Ram {
  on = false; id: CarId | null = null; x = 0; y = 0; z = 0; readonly m = new Float64Array(9); vx = 0; vy = 0; vz = 0; yaw = 0; sin = 0; cos = 1; end = 1; radius = 0.9; w = 0.9; h = 1.4; l = 2; reach = 2.6; hulls: Float64Array[] = [];
  belly = BELLY; shots = 0; fire = false; readonly gust: Vec3 = [0, 0, 0];
  private readonly from = [0, 0, 0, 0, 0, 0, 1]; private known = false;

  private size(id: CarId) {
    if (id === this.id) return; this.id = id; const [w, h, l] = CAR_SPEC[id].size, L = l / 2, W = w / 2, planes = (list: [number, number, number, number, number, number, number][]) => new Float64Array(list.flatMap(([nx, ny, nz, x, y, z, out]) => { const k = 1 / Math.hypot(nx, ny, nz); return [nx * k, ny * k, nz * k, (nx * x + ny * y + nz * z) * k, out]; }));
    this.belly = bodyOf(id).belly; this.end = (l - w) / 2; this.radius = W; this.w = W; this.h = h; this.l = L; this.reach = Math.hypot(L, h);
    this.hulls = [
      planes([[0, 0.2, -1, 0, 0.45, -L, 1], [0, 0.3 * l, -0.24, 0, 0.74, -L, 1], [0, 1, 0, 0, 1, 0, 1], [0, 0.1, 1, 0, 0.55, L, 1], [1, 0.12, 0, W, 0.5, 0, 1], [-1, 0.12, 0, -W, 0.5, 0, 1], [0, -1, 0, 0, 0.2, 0, 1]]),
      planes([[0, 0.16 * l, 1 - h, 0, 0.96, -0.22 * l, 1], [0, 1, 0, 0, h, 0, 1], [0, 0.2 * l, h - 1, 0, 0.98, 0.42 * l, 1], [0.95, 0.3, 0, W - 0.06, 0.98, 0, 1], [-0.95, 0.3, 0, 0.06 - W, 0.98, 0, 1], [0, -1, 0, 0, 0.9, 0, 0]]),
    ];
  }
  /** where it is a share t of the way from the last picture to this one */
  set(car: VehicleState, id: CarId, t: number) {
    const load = id === 'fishtank' && car.shed, n = load ? Math.floor(load[2] + .001) : 0;
    this.fire = !!load && n > this.shots && load[0] < .08; this.shots = n;
    if (this.fire) muzzle(car, this.gust);
    this.size(id); this.on = true; const f = this.from, p = car.pos, q = car.quat, far = !this.known || Math.abs(p[0] - f[0]) + Math.abs(p[2] - f[2]) > 9; if (far) t = 1; // put somewhere else
    const s = f[3] * q[0] + f[4] * q[1] + f[5] * q[2] + f[6] * q[3] < 0 ? -1 : 1, mix = (a: number, b: number) => a + (b - a) * t; let x = mix(f[3] * s, q[0]), y = mix(f[4] * s, q[1]), z = mix(f[5] * s, q[2]), w = mix(f[6] * s, q[3]); const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w); x *= l; y *= l; z *= l; w *= l;
    this.x = mix(f[0], p[0]); this.y = mix(f[1], p[1]); this.z = mix(f[2], p[2]); this.vx = car.vel[0]; this.vy = car.vel[1]; this.vz = car.vel[2]; this.yaw = car.angVel[1]; const m = this.m;
    m[0] = 1 - 2 * (y * y + z * z); m[1] = 2 * (x * y + w * z); m[2] = 2 * (x * z - w * y); m[3] = 2 * (x * y - w * z); m[4] = 1 - 2 * (x * x + z * z); m[5] = 2 * (y * z + w * x); m[6] = 2 * (x * z + w * y); m[7] = 2 * (y * z - w * x); m[8] = 1 - 2 * (x * x + y * y);
    const flat = 1 / (Math.hypot(m[6], m[8]) || 1); this.sin = m[6] * flat; this.cos = m[8] * flat;
  }
  /** the picture has been drawn: next time we come from here */
  keep(car: VehicleState | null) { this.known = !!car; if (!car) { this.on = false; return; } const f = this.from; for (let i = 0; i < 3; i++) f[i] = car.pos[i]; for (let i = 0; i < 4; i++) f[3 + i] = car.quat[i]; }
  /** a place on the car in the world; into T */
  place(x: number, y: number, z: number) { const m = this.m; T[0] = this.x + m[0] * x + m[3] * y + m[6] * z; T[1] = this.y + m[1] * x + m[4] * y + m[7] * z; T[2] = this.z + m[2] * x + m[5] * y + m[8] * z; }
}

/** what the rest of the picture and the sound have to do about it */
export interface Hands {
  /** small stuff in the air: straw, straw that stays lying about, splinters, snow, dust where something lands */
  shed(what: 'straw' | 'litter' | 'wood' | 'snow' | 'dust', x: number, y: number, z: number, vx: number, vy: number, vz: number, n: number): void;
  thud(what: Thud['what'], speed: number, x: number, y: number, z: number): void;
  /** the thing as it stood is there no longer; or is there again */ hide(id: number, away: boolean): void;
  /** the feet of an arch are pushed aside */ sway(id: number, feet: ArrayLike<number>): void;
}
export interface Stood { x: number; y: number; z: number; r: number }
interface Solid { x: number; z: number; dx: number; dz: number; inv: number; r: number; top: number; bounce: number }
const at = (x: number, z: number, cell: number) => Math.floor(x / cell) * 1048576 + Math.floor(z / cell);
function spread<X>(map: Map<number, X[]>, item: X, x0: number, z0: number, x1: number, z1: number, pad: number, cell: number) {
  for (let i = Math.floor((Math.min(x0, x1) - pad) / cell); i <= Math.floor((Math.max(x0, x1) + pad) / cell); i++) for (let j = Math.floor((Math.min(z0, z1) - pad) / cell); j <= Math.floor((Math.max(z0, z1) + pad) / cell); j++) { const k = i * 1048576 + j, list = map.get(k); if (list) list.push(item); else map.set(k, [item]); }
}

// ------------------------------------------------------------------------------------------------ all of it

export class Loose {
  readonly bodies: Body[] = []; readonly strips: Strip[] = []; readonly mine = new Ram(); readonly theirs = new Ram();
  /** bodies and strips that move, arches that sway */ awake = 0; /** seconds of the picture that are not a whole step yet */ left = 0;
  private spare: Body[] = []; private readonly near = new Map<number, Thing[]>(); private readonly around = new Set<number>(); private readonly solid = new Map<number, Solid[]>(); private readonly arches = new Map<number, { feet: Float64Array; rate: Float64Array; on: boolean }>();
  private time = 0; private quiet = false; private reel: Reel | null = null; private reelCar: CarId = 'vesper'; private tick = -1; private readonly pose = vehicleState(); private readonly rival = vehicleState(); private readonly hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, wet: 0, s: 0, d: 0 }; private touched = false;

  constructor(readonly things: Thing[], private readonly ground: Ground, solid: ColliderData, people: readonly Stood[], private readonly snowy: boolean, private readonly hands: Hands) {
    for (const t of things) {
      const dx = t.cos * t.half, dz = -t.sin * t.half; spread(this.near, t, t.x - dx, t.z - dz, t.x + dx, t.z + dz, 3.4 + t.reach, CELL);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) this.around.add(at(t.x + i * 11, t.z + j * 11, FAR_CELL));
      if (t.kind === 'foot' && !this.arches.has(t.id)) this.arches.set(t.id, { feet: new Float64Array(4), rate: new Float64Array(4), on: false });
    }
    if (!things.length) return; const add = (x: number, z: number, x1: number, z1: number, r: number, top: number, bounce: number) => { const dx = x1 - x, dz = z1 - z; spread(this.solid, { x, z, dx, dz, inv: 1 / (dx * dx + dz * dz || 1), r, top, bounce }, x, z, x1, z1, r + 0.5, CELL); };
    const { circles: c, segments: s } = solid, firm = (kind: number) => kind === Hit.Kerb || kind === Hit.Tree || kind === Hit.Rock || kind === Hit.Wall || kind === Hit.Barrier || kind === Hit.Building;
    for (let i = 0; i < c.length; i += 5) if (firm(c[i + 4])) add(c[i], c[i + 1], c[i], c[i + 1], c[i + 2], c[i + 3], 0.3);
    for (let i = 0; i < s.length; i += 7) if (firm(s[i + 6])) add(s[i], s[i + 1], s[i + 2], s[i + 3], s[i + 4], s[i + 5], 0.3);
    for (const p of people) add(p.x, p.z, p.x, p.z, p.r, p.y + 2.2, 0); // whatever comes near somebody slips past
  }

  /** what stands from this place in the list on is not there at all: nobody has shut the longer way (`away` in Site) */ away = Infinity;
  /** everything stands again */
  reset() {
    this.mine.shots = this.theirs.shots = 0;
    for (const t of this.things) { const away = t.id >= this.away; if (t.gone !== away || t.lean) this.hands.hide(t.id, away); t.gone = away; t.lean = null; t.after = 0; }
    for (const [id, a] of this.arches) { if (a.on) { a.feet.fill(0); this.hands.sway(id, a.feet); } a.rate.fill(0); a.on = false; }
    this.spare.push(...this.bodies); this.bodies.length = this.strips.length = 0; this.awake = this.left = this.time = 0; this.touched = false; this.tick = -1; this.reel = null;
  }

  /** a picture while somebody drives. dt = seconds since the last one; the other car may be missing */
  live(dt: number, car: VehicleState | null, id: CarId, other: VehicleState | null = null, otherId: CarId = id) {
    if (this.reel) { const r = this.reel; this.run(r, r.duration, this.reelCar); this.reel = null; this.tick = -1; } // back from the replay: as the run left it
    this.quiet = false; if (dt > 0) {
      this.left += Math.min(dt, 0.1); const n = Math.floor(this.left / STEP + 1e-7);
      for (let i = 1; i <= n; i++) { const t = clamp(1 - (this.left - i * STEP) / dt, 0, 1); if (car) this.mine.set(car, id, t); if (other) this.theirs.set(other, otherId, t); this.step(); }
      this.left -= n * STEP;
    }
    this.mine.keep(car); this.theirs.keep(other);
  }

  /** a picture of the replay: whatever has been knocked over by then */
  replay(reel: Reel, id: CarId) { this.theirs.on = false; this.run(reel, reel.time, id); this.reel = reel; this.reelCar = id; this.left = Math.max(0, reel.time - this.tick * STEP); }

  private run(reel: Reel, time: number, id: CarId) {
    const want = Math.floor(time / STEP + 1e-6); if (this.tick < 0 || want < this.tick) { this.reset(); this.tick = 0; }
    const jumped = want - this.tick > 90, rival = reel.rival;
    while (this.tick < want) {
      if (!rival && !this.awake && this.tick + SKIP <= want) { reel.sample((this.tick + SKIP) * STEP, this.pose); if (this.alone(this.pose.pos)) { this.tick += SKIP; this.time = this.tick * STEP; continue; } }
      this.quiet = jumped && want - this.tick > 4; this.tick++; reel.sample(this.tick * STEP, this.pose); this.mine.keep(null); this.mine.set(this.pose, id, 1);
      this.theirs.keep(null);
      const other = rival?.sampleCar(this.tick * STEP, this.rival);
      if (other) this.theirs.set(this.rival, other, 1);
      this.step(); this.time = this.tick * STEP;
    }
    this.quiet = false;
  }
  /** nothing within reach for the next few steps */
  private alone(p: ArrayLike<number>) {
    if (this.around.has(at(p[0], p[2], FAR_CELL))) return false; for (const b of this.bodies) if (!b.shape.still && Math.abs(b.x - p[0]) < 11 && Math.abs(b.z - p[2]) < 11) return false; return true;
  }

  // ---------------------------------------------------------------------------------------------- one step
  private step() {
    this.time += STEP; const { mine, theirs } = this; if (mine.on) this.touch(mine); if (theirs.on) this.touch(theirs);
    if (!this.touched) return; let awake = 0, broken = false;
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i]; if (b.shape.still) continue;
      if (b.asleep) { if (b.root || !(mine.on && this.meet(b, mine)) && !(theirs.on && this.meet(b, theirs))) continue; b.asleep = false; b.rest = 0; b.age = 0; }
      if (b.root) this.lean(b, b.root); else this.fly(b); if (!b.asleep) awake++; if (b.spent) broken = true;
    }
    if (broken) for (const b of this.bodies.filter(b => b.spent)) { this.burst(b, b.from!, 0, 0); awake += 3; }
    for (const s of this.strips) if (!s.asleep) { this.trail(s); if (!s.asleep) awake++; }
    for (const [id, a] of this.arches) if (a.on) {
      let most = 0; for (let i = 0; i < 4; i++) { a.rate[i] += (-62 * a.feet[i] - 4.4 * a.rate[i]) * STEP; a.feet[i] += a.rate[i] * STEP; most = Math.max(most, Math.abs(a.feet[i]) + Math.abs(a.rate[i]) * 0.1); }
      if (most < 0.004) { a.feet.fill(0); a.rate.fill(0); a.on = false; } else awake++; this.hands.sway(id, a.feet);
    }
    this.awake = awake;
  }

  private gust: Ram | undefined;
  private blow(c: Ram) {
    const a = c.gust, cell = this.near.get(at(a[0], a[2], CELL)); if (!cell) return;
    const wind = this.gust ??= new Ram(), back = (a[0] - c.x) * c.sin + (a[2] - c.z) * c.cos > 0;
    wind.vx = c.sin * (back ? 10 : -10); wind.vz = c.cos * (back ? 10 : -10);
    for (const t of cell) {
      if (t.gone || t.kind !== 'bay' && t.kind !== 'post' && !lightStock(t.kind)) continue;
      const x = t.half * t.cos, z = -t.half * t.sin, k = caught(a, t.x - x, t.z - z, 2 * x, 2 * z, t.top);
      if (k < 0) continue;
      const first = this.bodies.length;
      this.knock(t, wind, k);
      for (let i = first; i < this.bodies.length; i++) {
        const b = this.bodies[i]; if (b.shape.still) continue;
        b.vx += wind.vx * .36; b.vz += wind.vz * .36; b.vy += 1.5;
      }
    }
  }

  private touch(c: Ram) {
    if (c.fire) this.blow(c);
    const cell = this.near.get(at(c.x, c.z, CELL)); if (!cell) return;
    for (const t of cell) {
      if (t.gone || c.y + (t.kind in STOCK ? c.belly : BELLY) > t.top || t.after > this.time) continue; const dx = 2 * t.half * t.cos, dz = -2 * t.half * t.sin, x0 = t.x - dx / 2, z0 = t.z - dz / 2, inv = 1 / (dx * dx + dz * dz || 1);
      // the car as a long shape with round ends, exactly as src/sim/collisions.ts sees it
      let best = Infinity, along = 0.5; for (let j = t.half ? 0 : 2; j < (t.half ? 4 : 3); j++) {
        let f: number, k: number; if (j < 2) { f = j ? c.end : -c.end; k = clamp(((c.x - c.sin * f - x0) * dx + (c.z - c.cos * f - z0) * dz) * inv, 0, 1); } else { k = j - 2; f = clamp((c.x - x0 - k * dx) * c.sin + (c.z - z0 - k * dz) * c.cos, -c.end, c.end); }
        const x = c.x - c.sin * f - x0 - k * dx, z = c.z - c.cos * f - z0 - k * dz, d = x * x + z * z; if (d < best) { best = d; along = k; }
      }
      const r = c.radius + t.reach; if (best < r * r) this.knock(t, c, t.half ? along : 0.5);
    }
  }

  /** the same number every time for the same thing */
  private roll(t: Thing, n: number) { return hash01(t.id * 2 + (t.side > 0 ? 1 : 0), n, 7741); }
  private shed(what: Parameters<Hands['shed']>[0], x: number, y: number, z: number, vx: number, vy: number, vz: number, n: number) { if (!this.quiet) this.hands.shed(what, x, y, z, vx, vy, vz, n); }
  private thud(what: Thud['what'], speed: number, x: number, y: number, z: number) { if (!this.quiet) this.hands.thud(what, speed, x, y, z); }

  // ---------------------------------------------------------------------------------------------- breaking
  private spill(name: PieceName, t: Thing, c: Ram, i: number, x: number, y: number, z: number, size: number) {
    const b = this.piece(name, t), k = t.scale, wild = Math.min(1, Math.hypot(c.vx, c.vz) / 14), a = this.roll(t, i + 50) * 6.283, speed = wild * (1 + 4 * this.roll(t, i + 70));
    this.size(b, k * size, k * size, k * size);
    b.x += k * (x * t.cos + z * t.sin); b.z += k * (z * t.cos - x * t.sin); b.y += k * (y + b.shape.at[1] * (size - 1));
    b.vx = c.vx * .22 + Math.cos(a) * speed; b.vz = c.vz * .22 + Math.sin(a) * speed;
    b.vy = wild * (1 + 4 * this.roll(t, i + 90)); b.wx = b.vz; b.wz = -b.vx; b.wy = speed;
  }

  private knock(t: Thing, c: Ram, along: number) {
    const speed = Math.hypot(c.vx, c.vz); this.touched = true;
    if (t.kind === 'foot') { this.kick(t, c, speed); return; } t.gone = true; this.hands.hide(t.id, true); const { x, y, z } = t, R = (n: number) => this.roll(t, n);
    if (this.snowy) this.shed('snow', x, y + 0.6, z, c.vx * 0.3, 0.5, c.vz * 0.3, t.kind === 'bale' || t.kind === 'stack' ? 12 : 5);
    switch (t.kind) {
      case 'cart': case 'vat': case 'plant': case 'skeins': {
        const b = this.piece(t.kind, t); b.wz = (R(2) > .5 ? 1 : -1) * Math.min(7, speed * .42); b.wx = Math.min(5, speed * .32);
        this.thud('dropwood', speed, x, y + .6, z); break;
      }
      case 'stall_spice':
        this.piece('counter', t); this.piece('awning', t).wx = 3;
        for (let i = 0; i < 4; i++) this.spill('upright', t, c, i, i & 1 ? 1.35 : -1.35, 0, i & 2 ? .85 : -.85, i & 2 ? 1.17 : 1);
        this.shed('wood', x, y + 1, z, c.vx * .3, 2, c.vz * .3, 16); this.thud('board', speed, x, y + 1, z); break;
      case 'sacks':
        for (let i = 0; i < 4; i++) this.spill('sack', t, c, i, i === 3 ? .35 : -.48 + i * .55, 0, i === 3 ? -.5 : 0, i === 3 ? .73 : .96);
        this.shed('dust', x, y + .5, z, c.vx * .25, 1, c.vz * .25, 15); this.thud('dropstraw', speed, x, y, z); break;
      case 'baskets': case 'crate': {
        const box = t.kind === 'crate';
        for (let i = 0; i < (box ? 2 : 3); i++) this.spill(box ? 'crate' : 'basket', t, c, i, box ? i * .1 : i === 2 ? -.1 : i * .7 - .46, box ? i * .36 : 0, box ? 0 : i === 2 ? -.3 : .25, 1);
        for (let i = 0; i < (box ? 5 : 12); i++) this.spill(box ? 'melon' : 'orange', t, c, i + 3, .17 + .48 * (R(i) - .5), box ? .72 : .32, (box ? 0 : .25) + .39 * (R(i + 16) - .5), 1);
        this.thud('dropwood', speed, x, y + .3, z); break;
      }
      case 'jar':
        for (let i = 0; i < 12; i++) this.spill('clay', t, c, i, .4 * (R(i) - .5), .18 + .82 * R(i + 12), .4 * (R(i + 24) - .5), .45 + R(i + 36) * .78);
        this.shed('dust', x, y + .45, z, c.vx * .25, 1, c.vz * .25, 10); this.thud('dropboard', speed, x, y + .4, z); break;
      case 'bale': {
        this.piece('skirt0', t); this.shed('litter', x, y + 0.5, z, c.vx * 0.35, 1.5, c.vz * 0.35, 40 + 3 * speed);
        const b = this.piece('drum', t); b.lift = (R(2) - 0.3) * 0.25; if (speed > 18 + 4 * R(1)) this.burst(b, t, c.vx * 0.3, c.vz * 0.3); break;
      }
      case 'stack': {
        this.piece('skirt1', t); this.shed('litter', x, y + 0.5, z, c.vx * 0.35, 1.5, c.vz * 0.35, 40 + 3 * speed); const wild = Math.min(1.6, speed / 14);
        for (let i = 0; i < 4; i++) { const b = this.piece((['small0', 'small1', 'small2', 'small3'] as const)[i], t); b.seed = R(20 + i); b.lift = (R(30 + i) - 0.35) * 0.3; b.vx = (R(40 + i) - 0.5) * wild; b.vz = (R(50 + i) - 0.5) * wild; b.vy = R(60 + i) * wild; if (speed > 21 + 14 * R(70 + i)) this.burst(b, t, c.vx * 0.3, c.vz * 0.3); } break;
      }
      case 'board': case 'sign': {
        const b = this.piece(t.kind === 'board' ? 'arrow' : 'sign', t); this.piece(t.kind === 'board' ? 'arrowStump' : 'signStump', t); b.wy = (R(1) - 0.5) * Math.min(9, speed * 0.5); b.wx = (R(2) - 0.5) * 2; b.lift = 0.12 * R(3); this.thud('board', speed, x, y + 1, z); break;
      }
      case 'pole': { this.piece('poleStump', t); const b = this.piece('pole', t); b.bendRate = Math.min(9, speed * 0.4); b.wz = (R(1) - 0.5) * 3; this.thud('pole', speed, x, y + 1, z); break; }
      case 'stake': { this.free(t, c); const b = this.piece('stake', t); b.wy = (R(1) - 0.5) * 6; this.thud('dropwood', speed, x, y + 0.5, z); this.shed('wood', x, y + 0.3, z, c.vx * 0.4, 1, c.vz * 0.4, 3); break; }
      case 'flag': { this.piece('flag', t); this.thud('pole', speed, x, y + 1, z); break; }
      case 'post': {
        this.free(t); if (t.lean) { this.drop(t.lean); t.lean = null; } this.piece('postStump', t); const b = this.piece('postTop', t); b.wx = (R(1) - 0.5) * 3; b.wz = (R(2) - 0.5) * 3; this.shed('wood', x, y + 0.2, z, c.vx * 0.4, 1.5, c.vz * 0.4, 10); break;
      }
      case 'block': { const b = this.piece('block', t); b.lift = (R(1) - 0.45) * 0.2; b.wy = (along - 0.5) * Math.min(7, speed * 0.4) + (R(2) - 0.5) * 2; this.thud('dropboard', speed * 0.5, x, y + 0.4, z); break; }
      case 'bay': this.bay(t, c, along, speed); break;
      case 'tape': this.tear(t, c, along, speed); break;
    }
  }

  /** a bay of a fence: two rails, each snaps where the car went through or comes off whole; what is not torn off hangs on its post */
  private bay(t: Thing, c: Ram, along: number, speed: number) {
    const R = (n: number) => this.roll(t, n), long = Math.hypot(t.half * 2, t.rise), up = t.rise / long, over = t.half * 2 / long, wx = t.cos * over, wz = -t.sin * over, crowded = this.awake > BUSY - 8;
    const rail = (name: PieceName, from: number, to: number, high: number, n: number, back: boolean) => { // from, to = share of the bay, from its first post
      const b = this.piece(name, t), len = (to - from) * long, mid = ((from + to) / 2 - 0.5) * long; this.size(b, len, 1, 1); b.x = t.x + wx * mid; b.y = t.y + high + up * mid; b.z = t.z + wz * mid;
      const q = b.q, a = t.yaw / 2 + (back ? Math.PI / 2 : 0), p = Math.asin(clamp(back ? -up : up, -1, 1)) / 2, ca = Math.cos(a), sa = Math.sin(a), cp = Math.cos(p), sp = Math.sin(p); q[0] = sa * sp; q[1] = sa * cp; q[2] = ca * sp; q[3] = ca * cp; b.axes();
      b.seed = R(n); b.wy = (R(n + 1) - 0.5) * 2; b.lift = (R(n + 2) - 0.5) * 0.35; b.bendRate = (R(n + 3) - 0.5) * 6; const hold = R(n + 4), e = t.ends[back ? 1 : 0], x = -len / 2 + 0.05;
      if (e && !e.gone && hold > 0.3) b.pin = { at: [x, 0, 0], x: b.x + b.m[0] * x, y: b.y + b.m[1] * x, z: b.z + b.m[2] * x, hold: 0.6 + 4 * (hold - 0.3), post: e }; return b;
    };
    for (let i = 0; i < 2; i++) {
      const n = 10 + i * 20, high = i ? 0.76 : 0.39, straight = along > 0.1 && along < 0.9, cut = straight ? clamp(along + (R(n) - 0.5) * 0.34, 0.2, 0.8) : 0.25 + 0.5 * R(n);
      if (straight || R(n + 1) < 0.45 && !crowded) {
        rail('half', 0, cut, high, n + 2, false); rail('half', cut, 1, high, n + 8, true); const x = t.x + wx * (cut - 0.5) * long, y = t.y + high, z = t.z + wz * (cut - 0.5) * long; this.shed('wood', x, y, z, c.vx * 0.45, 1.5, c.vz * 0.45, 9 + speed * 0.4);
        if (!crowded) { const b = this.piece('shard', t); b.x = x; b.y = y; b.z = z; b.vx = c.vx * 0.6 + (R(n + 15) - 0.5) * 6; b.vy = 1 + 4 * R(n + 16); b.vz = c.vz * 0.6 + (R(n + 17) - 0.5) * 6; b.wx = (R(n + 18) - 0.5) * 30; b.wz = (R(n + 19) - 0.5) * 30; }
      } else rail('rail', 0, 1, high, n + 2, along < 0.5); // the nail near the car went first
    }
    // a post the car did not touch was pulled along by the rails before they went
    t.ends.forEach((e, k) => {
      if (!e || e.gone || speed < 3) return; const away = Math.abs(along - k) * long; if (away < 0.5) return; const to = Math.min(0.19, (0.05 + 0.2 * this.roll(e, 3)) / (0.6 + 0.4 * away)); if (e.lean) { e.lean.root!.to = Math.min(0.24, e.lean.root!.to + to * 0.6); e.lean.asleep = false; return; }
      const b = this.piece('post', e), v = 1 / speed; this.hands.hide(e.id, true); e.lean = b; b.root = { x: c.vx * v, z: c.vz * v, to, angle: 0, rate: 2 };
    });
  }

  private kick(t: Thing, c: Ram, speed: number) {
    const a = this.arches.get(t.id)!, k = Math.min(13, speed * 0.75) / Math.max(1, speed), i = t.side < 0 ? 0 : 2; a.on = true; t.after = this.time + 0.8; a.rate[i] += (c.vx * t.cos - c.vz * t.sin) * k; a.rate[i + 1] += (c.vx * t.sin + c.vz * t.cos) * k; this.thud('straw', speed * 0.6, t.x, t.y + 1, t.z);
  }

  /** a bale that has had enough: lumps of straw in its place */
  private burst(b: Body, t: Thing, vx: number, vz: number) {
    const drum = b.shape.drum, n = this.awake > BUSY + 20 ? 1 : this.awake > BUSY || !drum ? 2 : 4, turn = b.seed * 6.283, k = b.scale[0], m = b.m, hits = Math.floor(b.x * 7) + Math.floor(b.z * 7); this.bodies.splice(this.bodies.indexOf(b), 1); if (!b.asleep) this.awake--; // it is used again only when the lumps have taken their places from it
    this.shed('litter', b.x, b.y, b.z, b.vx * 0.6 + vx, 2, b.vz * 0.6 + vz, drum ? 70 : 35); this.shed('straw', b.x, b.y, b.z, b.vx * 0.7 + vx, 2, b.vz * 0.7 + vz, drum ? 60 : 30);
    for (let i = 0; i < n; i++) {
      const R = (j: number) => hash01(hits, i * 10 + j, 911), a = turn + (i + 0.6 * (R(1) - 0.5)) * 6.283 / n, r = n < 2 ? 0 : drum ? 0.33 : 0.27, u = drum ? Math.cos(a) * r : (i ? 1 : -1) * r, v = drum ? Math.sin(a) * r : 0, w = drum ? (R(2) - 0.5) * 0.5 : 0, lump = this.piece((['lump0', 'lump1', 'lump2'] as const)[Math.floor(R(3) * 3)], t);
      this.size(lump, k * (0.9 + 0.35 * R(4)), k * (0.9 + 0.35 * R(5)), k * (0.9 + 0.35 * R(6))); const dx = m[0] * w + m[3] * v + m[6] * u, dy = m[1] * w + m[4] * v + m[7] * u, dz = m[2] * w + m[5] * v + m[8] * u;
      lump.x = b.x + dx; lump.y = b.y + dy; lump.z = b.z + dz; const out = 4.5 + 4 * R(7); lump.vx = b.vx * 0.85 + dx * out; lump.vy = Math.min(5.5, b.vy * 0.6 + dy * out + 0.6 + 1.6 * R(8)); lump.vz = b.vz * 0.85 + dz * out; lump.wx = (R(9) - 0.5) * 14; lump.wy = (R(10) - 0.5) * 8; lump.wz = (R(11) - 0.5) * 14; lump.seed = b.seed; lump.lift = (R(12) - 0.3) * 0.4;
    }
    this.spare.push(b);
  }

  /** what hangs on this post hangs no longer; the car that hit it carries the tape along */
  private free(post: Thing, c: Ram | null = null) {
    for (const b of this.bodies) if (b.pin?.post === post) { b.pin = null; b.asleep = false; b.rest = 0; }
    let lead: Strip | null = null, end = 0; for (const t of this.near.get(at(post.x, post.z, CELL)) ?? []) if (t.kind === 'tape' && !t.gone && (t.ends[0] === post || t.ends[1] === post)) {
      t.gone = true; this.hands.hide(t.id, true); const e = t.ends[0] === post ? 0 : 1, hold = !c || this.roll(t, 3) < 0.15, s = this.strip(t, !!e && hold, !e && hold); if (lead) this.join(s, e, lead, end); else { lead = s; end = e; if (c) this.grab(s, e ? NODES - 3 : 2, c, t); } this.follow(t, 1 - e, s, 0.8);
    }
  }

  fragment(model: string, x: number, y: number, z: number, yaw: number, w: number, h: number, d: number, seed: number) {
    this.touched = true;
    const b = this.piece('fragment', { x, y, z, yaw, cos: 1, sin: 0, scale: 1, model, seed });
    this.size(b, w, h, d); return b;
  }

  /** a piece in the place where it was while the thing stood */
  private piece(name: PieceName, t: Thing | Pick<Thing, 'x' | 'y' | 'z' | 'yaw' | 'cos' | 'sin' | 'scale' | 'model' | 'seed'>): Body {
    const s = name === 'fragment' ? FRAGMENT : SHAPES[name];
    if (!s.still && this.awake >= BUSY) this.calm(); let b: Body | undefined;
    if (!s.still && this.awake >= HARD_LIMIT) { // the one that flies furthest from the car is this one now
      let far = -1; for (const o of this.bodies) { const d = o.asleep || o.root ? -1 : (o.x - this.mine.x) ** 2 + (o.z - this.mine.z) ** 2; if (d > far) { far = d; b = o; } } if (b) this.awake--;
    } else if (this.bodies.length >= MOST) { // the one lying furthest from the car goes
      let far = -1; for (let i = 0; i < this.bodies.length; i++) { const o = this.bodies[i], d = o.asleep || o.shape.still ? (o.x - this.mine.x) ** 2 + (o.z - this.mine.z) ** 2 : -1; if (d > far) { far = d; b = o; } } if (b) for (const o of this.things) if (o.lean === b) o.lean = null;
    }
    if (!b) { b = this.spare.pop() ?? new Body(); this.bodies.push(b); }
    const k = t.scale, a = t.yaw / 2, w = s.at; b.name = name; b.shape = s; b.model = t.model; b.seed = b.tone = t.seed; b.asleep = !!s.still; b.age = b.rest = b.air = b.ride = b.bend = b.bendRate = b.owe = b.lift = 0; b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; b.pin = b.root = null; b.from = 'kind' in t ? t : null; b.spent = false; b.snow = this.snowy && !/^(lump|shard)/.test(name) ? 1 : 0; b.moved = b.fresh = true; // a torn bale is yellow inside
    b.x = t.x + k * (w[0] * t.cos + w[2] * t.sin); b.y = t.y + k * w[1]; b.z = t.z + k * (w[2] * t.cos - w[0] * t.sin); b.q[0] = b.q[2] = 0; b.q[1] = Math.sin(a); b.q[3] = Math.cos(a); b.axes(); this.size(b, k, k, k); if (!s.still) this.awake++; return b;
  }
  private size(b: Body, sx: number, sy: number, sz: number) {
    const s = b.shape, k = [sx, sy, sz], h = b.half, e = b.ease; for (let i = 0; i < 3; i++) { b.scale[i] = k[i]; h[i] = s.half[i] * k[i]; b.mid[i] = s.mid[i] * k[i]; }
    for (let i = 0; i < 3; i++) { const u = h[(i + 1) % 3], v = h[(i + 2) % 3]; e[i] = 1 / Math.max(0.006, (u * u + v * v) * (s.drum ? i ? 0.29 : 0.25 : 1 / 3)); }
    b.reach = Math.hypot(h[0] + Math.abs(b.mid[0]), h[1] + Math.abs(b.mid[1]), h[2] + Math.abs(b.mid[2])); b.core = Math.min(0.35, h[0], h[1], h[2]) + 0.05;
  }
  private drop(b: Body) { const i = this.bodies.indexOf(b); if (i >= 0) { this.bodies.splice(i, 1); this.spare.push(b); if (!b.asleep) this.awake--; } }
  /** too much going on: whichever has almost come to rest lies still now */
  private calm() {
    let slow = 5, best: Body | null = null; for (const b of this.bodies) { if (b.asleep || b.root || b.air > 0.05 || b.age < 0.4) continue; const v = b.vx * b.vx + b.vy * b.vy + b.vz * b.vz; if (v < slow) { slow = v; best = b; } }
    if (best) { this.sleep(best); this.awake--; }
  }

  // ---------------------------------------------------------------------------------------------- flying, landing, lying still
  private sleep(b: Body) { b.asleep = b.moved = true; b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = b.bend = b.bendRate = 0; }

  private fly(b: Body) {
    const dt = STEP, s = b.shape, m = b.m; b.age += dt; b.air += dt; b.moved = true; b.vy -= GRAVITY * dt; let along = 0;
    for (let i = 0; i < 3; i++) { const v = b.vx * m[i * 3] + b.vy * m[i * 3 + 1] + b.vz * m[i * 3 + 2], d = v / (1 + s.drag[i] * Math.abs(v) * dt) - v; if (i === 2) along = v; b.vx += m[i * 3] * d; b.vy += m[i * 3 + 1] * d; b.vz += m[i * 3 + 2] * d; }
    if (s.flutter && b.air > 0.03) { const k = along * s.flutter * dt * Math.min(1, b.ease[0] / 8); b.wx += (m[7] * b.vz - m[8] * b.vy) * k; b.wy += (m[8] * b.vx - m[6] * b.vz) * k; b.wz += (m[6] * b.vy - m[7] * b.vx) * k; }
    const slow = 1 - 0.25 * dt; b.wx *= slow; b.wy *= slow; b.wz *= slow; if (b.bend || b.bendRate) { b.bendRate += (-2300 * b.bend - 9 * b.bendRate) * dt; b.bend += b.bendRate * dt; }
    const ride = b.ride; if (this.mine.on) this.meet(b, this.mine); if (this.theirs.on) this.meet(b, this.theirs); if (b.ride === ride) b.ride = 0; if (b.pin) this.hang(b, b.pin); this.land(b); this.solids(b);
    const w = b.wx * b.wx + b.wy * b.wy + b.wz * b.wz, v = b.vx * b.vx + b.vy * b.vy + b.vz * b.vz; if (w > 784) { const k = 28 / Math.sqrt(w); b.wx *= k; b.wy *= k; b.wz *= k; } if (v > 4900) { const k = 70 / Math.sqrt(v); b.vx *= k; b.vy *= k; b.vz *= k; } if (b.snow) this.crumble(b, Math.sqrt(w) * dt / 5.5);
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.turn(dt); b.axes();
    if (s.straw && v > 6 && b.age < 6) { b.owe += Math.sqrt(v) * dt * (b.air > 0.1 ? 1.6 : 3.2); while (b.owe > 1) { b.owe--; this.shed('straw', b.x, b.y, b.z, b.vx * 0.6, b.vy * 0.4 + 0.4, b.vz * 0.6, 1); } }
  }

  /** the snow on it holds for about one turn, less when it is knocked about */
  private crumble(b: Body, by: number) {
    const parts = b.shape.straw ? 8 : 3, was = Math.ceil(b.snow * parts); b.snow = Math.max(0, b.snow - by); if (Math.ceil(b.snow * parts) < was) this.shed('snow', b.x, b.y, b.z, b.vx * 0.7, b.vy * 0.5 + 0.4, b.vz * 0.7, b.shape.straw ? 5 : 1);
  }

  /** the ground under it as a level or sloping plane, touched by its corners or, when it is round, by its two rims */
  private land(b: Body) {
    const h = this.hit, m = b.m, o = b.mid, half = b.half, cx = m[0] * o[0] + m[3] * o[1] + m[6] * o[2], cy = m[1] * o[0] + m[4] * o[1] + m[7] * o[2], cz = m[2] * o[0] + m[5] * o[1] + m[8] * o[2]; this.ground.sample(b.x + cx, b.z + cz, h);
    const { nx, ny, nz } = h, high = (b.y + cy - h.y) * ny, s = b.shape, dig = DIG[h.surface] ?? 1.3; if (b.vy > 1) b.vy = Math.min(b.vy, Math.sqrt(2 * GRAVITY * Math.max(0.05, s.loft - 0.4 * b.reach - high))); if (high < b.reach + 0.15) { const k = 1 - (s.drum ? 0.42 + 0.06 * dig : dig) * STEP; b.vx *= k; b.vz *= k; b.wx *= k; b.wy *= k; b.wz *= k; } // skipping along costs as much as sliding
    if (high > b.reach + 0.02) { b.rest = 0; return; } const flown = b.air; this.deep = this.hard = this.feet = 0; this.cx = cx; this.cz = cz; const soft = this.soft = h.surface === Surface.Snow || h.surface === Surface.DeepSnow || h.surface === Surface.DeepWater;
    if (s.drum) {
      const a = m[0] * nx + m[1] * ny + m[2] * nz; let dx = nx - a * m[0], dy = ny - a * m[1], dz = nz - a * m[2]; const l = Math.sqrt(dx * dx + dy * dy + dz * dz), tip = l < 0.45; if (l < 1e-3) { dx = m[3]; dy = m[4]; dz = m[5]; } else { dx /= l; dy /= l; dz /= l; }
      const R = half[1], ex = m[1] * dz - m[2] * dy, ey = m[2] * dx - m[0] * dz, ez = m[0] * dy - m[1] * dx;
      for (let e = -1; e <= 1; e += 2) { const f = e * half[0], x = cx + m[0] * f, y = cy + m[1] * f, z = cz + m[2] * f; this.foot(b, x - dx * R, y - dy * R, z - dz * R); if (tip) { this.foot(b, x + dx * R, y + dy * R, z + dz * R); this.foot(b, x + ex * R, y + ey * R, z + ez * R); this.foot(b, x - ex * R, y - ey * R, z - ez * R); } }
    } else for (let i = 0; i < 8; i++) { const a = i & 1 ? half[0] : -half[0], c = i & 2 ? half[1] : -half[1], e = i & 4 ? half[2] : -half[2]; this.foot(b, cx + m[0] * a + m[3] * c + m[6] * e, cy + m[1] * a + m[4] * c + m[7] * e, cz + m[2] * a + m[5] * c + m[8] * e); }
    const { deep, hard, feet } = this; if (!feet) return; if (deep > 0.004) { const k = (deep - 0.003) * (deep > 0.06 ? 1 : 0.35); b.x += nx * k; b.y += ny * k; b.z += nz * k; }
    if (b.vy > KICK) b.vy = KICK; b.air = 0; const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz);
    if (hard > 1.7 && flown > 0.1) {
      if (b.snow) this.crumble(b, hard * 0.05);
      if (b.name === 'drum' && hard > 9) b.spent = true;
      if (s.drops) this.thud(s.drops, hard, b.x, b.y, b.z); if (s.straw) this.shed('straw', b.x, h.y + 0.1, b.z, b.vx * 0.5, 0.8, b.vz * 0.5, 4 + hard * 2); else if (hard > 4) this.shed(this.snowy ? 'snow' : 'dust', b.x, h.y, b.z, b.vx * 0.3, 0.5, b.vz * 0.3, 2 + hard * 0.4);
      if (b.shape.flex) b.bendRate += (b.seed - 0.5) * Math.min(6, hard) * b.shape.flex;
    }
    // straw presses in, a rail digs itself in a little: rolling costs something; where it is steep a round one goes on all the same, but not for ever
    const lazy = s.drum ? Math.max(0, 1 - 6 * Math.sqrt(nx * nx + nz * nz)) : 1, rub = 1 - Math.min(60, (s.drum ? 0.9 * lazy / (v + 0.25) : 1.5) + (v < 0.4 ? 12 : v < 1 ? 2 : 0) * lazy + (soft ? 2.5 : 0) + Math.max(0, b.age - 9)) * STEP; b.wx *= rub; b.wy *= rub; b.wz *= rub; if (s.drum || v < 0.4) { b.vx *= rub; b.vz *= rub; }
    const q = b.q, r = b.ref, stands = feet >= (s.drum ? 2 : 3) || !!b.pin, still = Math.abs(b.x - r[0]) + Math.abs(b.y - r[1]) + Math.abs(b.z - r[2]) < 0.035 && Math.abs(q[0] - r[3]) + Math.abs(q[1] - r[4]) + Math.abs(q[2] - r[5]) + Math.abs(q[3] - r[6]) < 0.035;
    if (still) b.rest += STEP; else { b.rest = 0; r[0] = b.x; r[1] = b.y; r[2] = b.z; for (let i = 0; i < 4; i++) r[3 + i] = q[i]; } // it trembles a little, but it goes nowhere
    if (b.rest > 0.1 && !stands) { b.rest = 0; b.wx += (b.seed - 0.5) * 0.4; b.wz += (0.5 - b.seed * 0.7) * 0.4; } // nothing stays standing on an edge
    if (b.rest > 0.35 && stands || b.age > 14 && v < 0.8 && stands) this.sleep(b);
  }

  private deep = 0; private hard = 0; private feet = 0; private cx = 0; private cz = 0; private soft = false;
  /** one corner of it against that plane */
  private foot(b: Body, x: number, y: number, z: number) {
    const h = this.hit, d = (h.y - b.y - y) * h.ny - (x - this.cx) * h.nx - (z - this.cz) * h.nz; if (d < -0.02) return; this.feet++;
    const hard = -((b.vx + b.wy * z - b.wz * y) * h.nx + (b.vy + b.wz * x - b.wx * z) * h.ny + (b.vz + b.wx * y - b.wy * x) * h.nz), down = Math.min(0, d) / STEP; if (d <= 0 && hard > 1) return; // not yet down
    if (d > this.deep) this.deep = d; b.strike(x, y, z, h.nx, h.ny, h.nz, h.nx * down, h.ny * down, h.nz * down, this.soft ? 0.04 : b.shape.bounce, b.shape.grip); if (hard > this.hard) this.hard = hard; // lying: it may sink just as far as the ground
  }

  /** trees, rocks, walls, houses: the piece as a ball. And people, who are left alone */
  private solids(b: Body) {
    const cell = this.solid.get(at(b.x, b.z, CELL)); if (!cell) return;
    for (const o of cell) {
      if (b.y - b.core > o.top) continue; const k = clamp(((b.x - o.x) * o.dx + (b.z - o.z) * o.dz) * o.inv, 0, 1); let x = b.x - o.x - k * o.dx, z = b.z - o.z - k * o.dz; const r = o.r + b.core, d = x * x + z * z; if (d >= r * r || d < 1e-9) continue; const l = Math.sqrt(d); x /= l; z /= l;
      b.x += x * (r - l); b.z += z * (r - l); const v = b.vx * x + b.vz * z; if (v >= 0) continue; b.vx -= (1 + o.bounce) * v * x; b.vz -= (1 + o.bounce) * v * z; b.wy += (b.vx * z - b.vz * x) * 0.6; b.wx -= z * v * 0.4; b.wz += x * v * 0.4; if (v < -3 && b.shape.drops) this.thud(b.shape.drops, -v, b.x, b.y, b.z);
    }
  }

  private hang(b: Body, p: Pin) {
    const m = b.m, [ax, ay, az] = p.at, rx = m[0] * ax + m[3] * ay + m[6] * az, ry = m[1] * ax + m[4] * ay + m[7] * az, rz = m[2] * ax + m[5] * ay + m[8] * az;
    for (let i = 0; i < 2; i++) {
      const x = (p.x - b.x - rx) * 24 - b.vx - b.wy * rz + b.wz * ry, y = (p.y - b.y - ry) * 24 - b.vy - b.wz * rx + b.wx * rz, z = (p.z - b.z - rz) * 24 - b.vz - b.wx * ry + b.wy * rx, l = Math.sqrt(x * x + y * y + z * z); if (l < 1e-6) return;
      const j = l / b.gives(rx, ry, rz, x / l, y / l, z / l); if (j > p.hold) { b.pin = null; return; } b.push(rx, ry, rz, x / l * j, y / l * j, z / l * j);
    }
  }

  /** a post pushed aside: it swings a moment and stays crooked */
  private lean(b: Body, r: Root) {
    b.moved = true; b.age += STEP; r.rate += ((r.to - r.angle) * 640 - r.rate * 11) * STEP; r.angle += r.rate * STEP; if (b.age > 0.3 && Math.abs(r.rate) < 0.004 && Math.abs(r.to - r.angle) < 0.002) this.sleep(b);
    const a = r.angle / 2, s = Math.sin(a), c = Math.cos(a), x = r.z * s, z = -r.x * s, sy = Math.sin(b.from!.yaw / 2), cy = Math.cos(b.from!.yaw / 2); b.q[0] = x * cy - z * sy; b.q[1] = c * sy; b.q[2] = z * cy + x * sy; b.q[3] = c * cy; b.axes();
  }

  // ---------------------------------------------------------------------------------------------- the car against a piece
  private meet(b: Body, c: Ram): boolean {
    const dx = b.x - c.x, dy = b.y - c.y, dz = b.z - c.z, r = b.reach + c.reach; if (b.root || dx * dx + dz * dz > r * r || Math.abs(dy) > r) return false; let met = false; const goes = c.vx * c.vx + c.vz * c.vz; if (b.ride) b.ride += STEP; const C = c.m, B = b.m, h = b.half, o = b.mid;
    for (const planes of c.hulls) {
      // the piece's box and its speed in the car's own axes
      const ex = b.x - c.x + B[0] * o[0] + B[3] * o[1] + B[6] * o[2], ey = b.y - c.y + B[1] * o[0] + B[4] * o[1] + B[7] * o[2], ez = b.z - c.z + B[2] * o[0] + B[5] * o[1] + B[8] * o[2];
      const gx = C[0] * ex + C[1] * ey + C[2] * ez, gy = C[3] * ex + C[4] * ey + C[5] * ez, gz = C[6] * ex + C[7] * ey + C[8] * ez, vx = b.vx - c.vx, vy = b.vy - c.vy, vz = b.vz - c.vz, ux = C[0] * vx + C[1] * vy + C[2] * vz, uy = C[3] * vx + C[4] * vy + C[5] * vz, uz = C[6] * vx + C[7] * vy + C[8] * vz;
      for (let i = 0; i < 3; i++) { A[i * 3] = C[0] * B[i * 3] + C[1] * B[i * 3 + 1] + C[2] * B[i * 3 + 2]; A[i * 3 + 1] = C[3] * B[i * 3] + C[4] * B[i * 3 + 1] + C[5] * B[i * 3 + 2]; A[i * 3 + 2] = C[6] * B[i * 3] + C[7] * B[i * 3 + 1] + C[8] * B[i * 3 + 2]; }
      let side = -1, before = -Infinity, deep = 0;
      for (let i = 0; i < planes.length; i += 5) {
        const nx = planes[i], ny = planes[i + 1], nz = planes[i + 2], gap = nx * gx + ny * gy + nz * gz - planes[i + 3] - Math.abs(A[0] * nx + A[1] * ny + A[2] * nz) * h[0] - Math.abs(A[3] * nx + A[4] * ny + A[5] * nz) * h[1] - Math.abs(A[6] * nx + A[7] * ny + A[8] * nz) * h[2];
        if (gap >= 0) { side = -1; break; } const was = gap - (nx * ux + ny * uy + nz * uz) * STEP; if (was > before) { before = was; side = i; deep = -gap; } // through whichever face it was still outside of a moment ago
      }
      if (side < 0 || !planes[side + 4]) continue; let nx = planes[side], ny = planes[side + 1], nz = planes[side + 2]; const nose = side === 0 && planes === c.hulls[0];
      if (nose) { nx = clamp(gx / c.w, -1, 1) * Math.min(1.1, 0.16 + b.age * 0.9) + (b.seed - 0.5) * 0.2; ny += b.lift; const k = 1 / Math.hypot(nx, ny, nz); nx *= k; ny *= k; nz *= k; } // the nose is round: nothing stays in front of it for long
      let px = gx, py = gy, pz = gz; // where they touch: the end or edge of the piece that is nearest, as far as there is a car beside it
      for (let i = 0; i < 3; i++) { const k = -h[i] * clamp(3 * (A[i * 3] * nx + A[i * 3 + 1] * ny + A[i * 3 + 2] * nz), -1, 1); px += A[i * 3] * k; py += A[i * 3 + 1] * k; pz += A[i * 3 + 2] * k; }
      px = clamp(px, -c.w, c.w); py = clamp(py, 0.28, nose ? 0.7 : c.h); pz = clamp(pz, -c.l, c.l);
      const X = C[0] * px + C[3] * py + C[6] * pz, Y = C[1] * px + C[4] * py + C[7] * pz, Z = C[2] * px + C[5] * py + C[8] * pz, NX = C[0] * nx + C[3] * ny + C[6] * nz, NY = C[1] * nx + C[4] * ny + C[7] * nz, NZ = C[2] * nx + C[5] * ny + C[8] * nz;
      const hard = b.strike(X + c.x - b.x, Y + c.y - b.y, Z + c.z - b.z, NX, NY, NZ, c.vx + c.yaw * Z, c.vy, c.vz - c.yaw * X, b.shape.bounce, 0.3), out = Math.min(deep, 0.5); b.x += NX * out; b.y += NY * out; b.z += NZ * out; if (goes > 0.1) { met = true; b.rest = 0; } if (!b.ride) b.ride = STEP; // it may lie against a car that stands
      if (b.ride > (goes > 30 ? 0.45 : 1.5) && goes > 3) { const s = (gx + b.seed - 0.5 < 0 ? -1 : 1) * Math.min(4.5, 2 + goes * 0.08); b.vx += C[0] * s; b.vz += C[2] * s; b.vy += 2; b.ride = 0.2; } // long enough: off it goes to one side
      if (ny > 0.35 && goes > 30) { const off = (b.vx - c.vx) * NX + (b.vy - c.vy) * NY + (b.vz - c.vz) * NZ, want = 1.6 + 0.05 * Math.abs(c.vx * C[6] + c.vz * C[8]); if (off < want) { b.vx += NX * (want - off); b.vy += NY * (want - off); b.vz += NZ * (want - off); } } // the wind lifts it off bonnet and roof
      if (hard > 23 && b.name === 'drum') b.spent = true;
      if (hard > 5) { if (b.shape.flex) b.bendRate += (b.seed < 0.5 ? -1 : 1) * Math.min(9, hard * 0.35) * b.shape.flex; if (b.shape.straw) this.shed('straw', b.x, b.y, b.z, c.vx * 0.5, 1, c.vz * 0.5, hard * 0.6); }
    }
    return met;
  }

  // ---------------------------------------------------------------------------------------------- tape
  private strip(t: Thing, first: boolean, last: boolean): Strip {
    if (this.strips.length >= TAPES) { if (!this.strips[0].asleep) this.awake--; this.strips.shift(); } const s = new Strip(), n = NODES - 1, long = Math.hypot(t.half * 2, t.rise); s.ends = [first, last]; s.link = long * 1.01 / n; s.seed = t.seed; this.strips.push(s); this.awake++;
    for (let i = 0; i <= n; i++) { const u = i / n - 0.5, sag = 1 - 4 * u * u, a = u * t.half * 2, d = -0.18 * sag, j = i * 3; s.p[j] = s.old[j] = t.x + t.cos * a + t.sin * d; s.p[j + 1] = s.old[j + 1] = t.y + 0.9215 + u * t.rise - 0.17 * sag; s.p[j + 2] = s.old[j + 2] = t.z - t.sin * a + t.cos * d; }
    for (let i = 0; i < 3; i++) { s.tied[i] = s.p[i]; s.tied[3 + i] = s.p[n * 3 + i]; } return s;
  }
  /** the car runs into the tape: it comes off at one end at least, the car carries it along for a moment and pulls some more off the next stakes */
  private tear(t: Thing, c: Ram, along: number, speed: number) {
    const R = (n: number) => this.roll(t, n), s = this.strip(t, along > 0.12 && R(1) < 0.2, along < 0.88 && R(1) > 0.88); this.grab(s, clamp(Math.round(along * (NODES - 1)), 1, NODES - 2), c, t);
    for (const e of [0, 1]) if (!s.ends[e]) this.follow(t, e, s, 0.85); this.thud('tape', speed, t.x, t.y + 0.9, t.z);
  }
  private grab(s: Strip, k: number, c: Ram, t: Thing) {
    const C = c.m, x = s.p[k * 3] - c.x, y = s.p[k * 3 + 1] - c.y, z = s.p[k * 3 + 2] - c.z, lx = C[0] * x + C[1] * y + C[2] * z, lz = C[6] * x + C[7] * y + C[8] * z; s.by = k;
    s.on = c; s.at[0] = clamp(lx, -c.w, c.w); s.at[1] = Math.abs(lx) < c.w * 0.8 ? 0.72 : 0.85; s.at[2] = clamp(lz, -c.l, c.l); s.until = this.time + 0.6 + 1.3 * this.roll(t, 2);
  }
  private join(s: Strip, end: number, lead: Strip, leadEnd: number) { s.lead = lead; s.hang = end; s.from = leadEnd * (NODES - 1); s.ends[end] = true; }
  /** the tape runs on past the stake: up to three bays more come along */
  private follow(t: Thing, end: number, s: Strip, chance: number) {
    for (let n = 0; n < 3; n++) {
      const post = t.ends[end]; if (!post || s.ends[end] || this.roll(t, 60 + n) > chance) return; let next: Thing | null = null; for (const o of this.near.get(at(post.x, post.z, CELL)) ?? []) if (o.kind === 'tape' && !o.gone && o !== t && (o.ends[0] === post || o.ends[1] === post)) next = o;
      if (!next) return; next.gone = true; this.hands.hide(next.id, true); const e = next.ends[0] === post ? 0 : 1, more = this.strip(next, false, false); more.ends[1 - e] = this.roll(next, 61) < 0.3; this.join(more, e, s, end); t = next; end = 1 - e; s = more; chance = 0.7;
    }
  }
  /** it lies on a car or streams past it, but never through it */
  private drape(p: Float64Array, j: number, c: Ram) {
    const C = c.m, x = p[j] - c.x, y = p[j + 1] - c.y, z = p[j + 2] - c.z; if (x * x + z * z > c.reach * c.reach) return; const lx = C[0] * x + C[1] * y + C[2] * z, ly = C[3] * x + C[4] * y + C[5] * z, lz = C[6] * x + C[7] * y + C[8] * z, W = c.w + 0.03, L = 2 * c.l;
    if (Math.abs(lx) > W || Math.abs(lz) > c.l + 0.04 || ly < 0.25) return; const roof = 0.03 + (lz < -0.22 * L ? Math.min(1, 0.76 + (lz + c.l) * 0.9) : lz < -0.06 * L ? 1 + (c.h - 1) * (lz / L + 0.22) / 0.16 : lz < 0.22 * L ? c.h : lz < 0.42 * L ? c.h - (c.h - 1) * (lz / L - 0.22) / 0.2 : 1);
    const up = roof - ly; if (up <= 0) return; const out = W - Math.abs(lx), k = out < up ? 0 : 3, d = out < up ? lx < 0 ? -out : out : up; p[j] += C[k] * d; p[j + 1] += C[k + 1] * d; p[j + 2] += C[k + 2] * d;
  }
  private trail(s: Strip) {
    const dt = STEP, p = s.p, o = s.old, n = NODES - 1; s.moved = true; s.age += dt; let most = 0; if (s.on && (this.time > s.until || !s.on.on)) s.on = null;
    if (s.on) s.on.place(s.at[0], s.at[1], s.at[2]); const hx = T[0], hy = T[1], hz = T[2];
    for (let i = 0; i <= n; i++) {
      const j = i * 3, vx = (p[j] - o[j]) / dt, vy = (p[j + 1] - o[j + 1]) / dt, vz = (p[j + 2] - o[j + 2]) / dt, v = Math.sqrt(vx * vx + vy * vy + vz * vz), k = 1 / (1 + (2.2 + 0.32 * v) * dt), wave = v * 5.5 * Math.sin(this.time * 34 - i * 1.25 + s.seed * 40) * dt; o[j] = p[j]; o[j + 1] = p[j + 1]; o[j + 2] = p[j + 2];
      const side = v > 0.5 ? wave / v : 0; p[j] += (vx * k - vz * side) * dt; p[j + 1] += (vy * k - GRAVITY * dt + wave * Math.sin(i * 0.9 + this.time * 21) * 0.6) * dt; p[j + 2] += (vz * k + vx * side) * dt; if (v > most) most = v;
    }
    for (let turn = 0; turn < 6; turn++) {
      if (s.on) { const j = s.by * 3; p[j] = hx; p[j + 1] = hy; p[j + 2] = hz; }
      if (s.lead) for (let i = 0; i < 3; i++) s.tied[s.hang * 3 + i] = s.lead.p[s.from * 3 + i];
      for (let e = 0; e < 2; e++) if (s.ends[e]) { const j = e ? n * 3 : 0; p[j] = s.tied[e * 3]; p[j + 1] = s.tied[e * 3 + 1]; p[j + 2] = s.tied[e * 3 + 2]; }
      for (let i = 0; i < n; i++) {
        const a = (turn & 1 ? n - 1 - i : i) * 3, b = a + 3, x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], l = Math.sqrt(x * x + y * y + z * z); if (l <= s.link) continue; // it can fold but not stretch
        if (l > s.link * 1.9 && !turn) { const e = s.lead ? 1 - s.hang : a < s.by * 3 ? 0 : 1; s.ends[e] = false; } const k = (l - s.link) / l / 2; p[a] += x * k; p[a + 1] += y * k; p[a + 2] += z * k; p[b] -= x * k; p[b + 1] -= y * k; p[b + 2] -= z * k;
      }
    }
    for (const c of [this.mine, this.theirs]) if (c.on && Math.abs(p[18] - c.x) + Math.abs(p[20] - c.z) < 9) for (let i = 0; i <= n; i++) this.drape(p, i * 3, c);
    for (let i = 0; i <= n; i++) { const j = i * 3; if (s.low[i] === 0 && p[j + 1] > p[(n >> 1) * 3 + 1] + 3) continue; const y = this.ground.height(p[j], p[j + 2]) + 0.012; if (p[j + 1] > y) { s.low[i] = 0; continue; } s.low[i] = 1; p[j + 1] = y; o[j] += (p[j] - o[j]) * 0.35; o[j + 1] = y; o[j + 2] += (p[j + 2] - o[j + 2]) * 0.35; }
    s.rest = !s.on && most < 0.35 && !(s.lead && !s.lead.asleep) ? s.rest + dt : 0; if (s.rest > 0.4 || !s.on && s.age > 9 && !s.lead?.on) { s.asleep = true; o.set(p); }
  }
}
const A = new Float64Array(9);
