import type { Vec3 } from '../../contracts.ts';
import { clubAt, landOf, type Isle, type Point, type Spot } from '../../shared/privateer/world.ts';
import type { View } from '../frame.ts';
import { Kit, Material } from './kit.ts';
import { car } from './village.ts';
import { itinerary } from './ways.ts';
import { height } from './relief.ts';

/** The page names a place. The camera returns the projection of the very picture it drew, including on the way there. */
export interface Visit {
  spots: Spot[]; focus?: Spot; near: boolean; car?: string; won: Point[];
  project(lens: Lens): void;
}
export const table: { page?: Visit } = {};
const ease = (old: number, end: number, k: number) => Math.abs(old - end) < 0.0001 ? end : old + k * (end - old);
export class Lens {
  pos: Vec3 = [0, 0, 0]; right: Vec3 = [1, 0, 0]; up: Vec3 = [0, 1, 0]; back: Vec3 = [0, 0, 1];
  private x = 0; private z = 0; private zoom = 0; private w = 0; private h = 0; private focal = 0; unit = 1; compact = false; focus = 0;
  /** The left third is for the programme. Keep the mountains under the tabs and the near shore above the keys. */
  move(view: View, page: Visit, dt: number, w = innerWidth, h = innerHeight): boolean {
    const spot = page.focus, near = page.near && spot, end = near ? 1 : 0;
    const k = 1 - Math.exp(-8.6 * dt), part = near && near.land === 'village' ? 0.5 : 1, x = near ? near.at[0] * part : 0, z = near ? near.at[1] * part : 0;
    const changed = x !== this.x || z !== this.z || end !== this.zoom || w !== this.w || h !== this.h;
    this.w = w; this.h = h; this.x = ease(this.x, x, k); this.z = ease(this.z, z, k); this.zoom = ease(this.zoom, end, k);
    const compact = Math.min(w / 1920, h / 1080) < 0.62, unit = compact ? Math.min(w / 1340, h / 620) : Math.min(w / 1920, h / 1080);
    this.compact = compact; this.unit = unit;
    const side = unit * (compact ? 352 : 504), span = Math.max(12, (compact ? 22.5 : 21.85) * h / (w - side));
    // On a wide bench come down towards the rim. A longer lens keeps both shores in the frame.
    const wide = span + (6.35 - span) * this.zoom, across = Math.max(0, (16.3 - span) / 4.3) * (1 - this.zoom);
    const slope = 0.9 - 0.272 * across, field = 0.44 - 0.09 * across, far = wide / field;
    this.back[1] = Math.sin(slope); this.up[2] = -this.back[1];
    this.up[1] = this.back[2] = Math.cos(slope);
    this.focus = far - 0.32;
    view.fov = 2 * Math.atan(field / 2); view.near = 0.18; this.focal = h / field;
    this.pos[0] = this.x - wide * side / (2 * h);
    this.pos[1] = this.back[1] * far; this.pos[2] = this.z + this.back[2] * far - (1.25 - 0.52 * this.zoom - 0.231 * across);
    view.basis(this.pos, this.right, this.up, this.back);
    return changed;
  }
  private depth(at: Point, y: number): number { return this.back[1] * (this.pos[1] - y) + this.back[2] * (this.pos[2] - at[1]); }
  X(at: Point, y: number): number { return 0.5 + this.focal / this.w * (at[0] - this.pos[0]) / this.depth(at, y); }
  Y(at: Point, y: number): number { return 0.5 + this.focal / this.h * (this.up[1] * (this.pos[1] - y) + this.up[2] * (this.pos[2] - at[1])) / this.depth(at, y); }
}

const GOLD = 0xffbc38;
const foot = (spot: Spot) => Math.max(0, height(spot.land, ...spot.at));
export const pole = (spot: Spot) => Math.max(1.32, foot(spot) + 0.77);
export const CLASS_COLOUR = { l: 0xda3624, c: 0x08725c, n: 0x2669ad, i: 0x8a4486, w: 0xf6b42c };
export function weekend(page: Visit) {
  const k = new Kit();
  for (const spot of page.spots) {
    if (spot.kind === 'track') {
      // A cone on the lane behind the garage, with one chequered flag.
      const [x, z] = spot.at, y = foot(spot);
      k.box(x, y, z, .29, .045, .29, 0xd54d1d);
      k.lathe(x, y + .044, z, .13, .29, .03, 0xf36320);
      k.lathe(x, y + .15, z, .098, .064, .076, 0xfff7d3);
      k.lathe(x, y + .3, z, .017, .54, .017, GOLD, Material.Brass);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) k.box(x + .06 + .11 * i, y + .51 + j * .11, z, .111, .111, .035, (i+j)%2 ? 0x211e19 : 0xfff7d3);
    }
    if (!spot.flag) continue;
    const [x, z] = spot.at, y = pole(spot), paint = CLASS_COLOUR[spot.flag.cls.id];
    k.lathe(x, 0, z, 0.018, y, 0.018, GOLD, Material.Brass);
    k.lathe(x, y, z, 0.036, 0.052, 0.029, GOLD, Material.Brass);
    for (let i = 0; i < 3; i++) k.box(x + 0.104 + i * 0.20, y - 0.41 + i * 0.012, z - 0.08 * (i % 2), 0.24, 0.39 - i * 0.035, 0.042, paint, i % 2 ? 0.34 : -0.34);
    k.box(x + 0.095, y - 0.39, z - 0.02, 0.068, 0.34, 0.057, 0xfff6df, -0.34);
  }
  for (const [x, z] of page.won) {
    k.lathe(x, 0, z, 0.17, 0.44, 0.16, 0x523224);
    k.lathe(x, 0.44, z, 0.15, 0.14, 0.044, GOLD, Material.Brass);
    k.lathe(x, 0.58, z, 0.069, 0.27, 0.18, GOLD, Material.Brass);
    for (const i of [-1, 1]) {
      k.rod([x, 0.6, z], [x + i * 0.26, 0.78, z], 0.025, GOLD, Material.Brass);
      k.rod([x + i * 0.26, 0.78, z], [x, 0.78, z], 0.025, GOLD, Material.Brass);
    }
  }
  return k;
}
/** The red wool runs through the pins in road order. Two roads in the same land get two pins. */
export function journey(spot: Spot, paint?: string) {
  const k = new Kit(), home: Vec3 = [-0.18, 1.17, -0.76];
  let start = home;
  function join(at: Point, y: number, stop = true) {
    const [x, z] = at, len = Math.hypot(x - start[0], z - start[2]);
    if (len < 0.06) return;
    if (stop || len > .81) k.lathe(x, 0, z, stop ? .015 : .009, y, .012, 0xe4b55a, Material.Brass);
    if (stop) k.lathe(x, y - 0.045, z, 0.065, 0.089, 0.056, 0xb31e12);
    const a = start;
    for (let i = 1; i <= 3; i++) {
      const t = i / 3, next: Vec3 = [a[0] + (x - a[0]) * t, a[1] * (1 - t) + y * t - len * t * (1 - t) * 0.081, a[2] + (z - a[2]) * t];
      k.rod(start, next, 0.024, 0xfb2916, Material.Wool); start = next;
    }
  }
  if (paint) {
    const [x, z] = spot.at, u = spot.land === 'village' ? x - 0.15 : x - 0.14;
    const v = spot.land === 'village' ? 0.018 - 0.185 * Math.sin(2 * Math.PI * (u + 2.25) / 4.5 + 1.25) : z + 0.247;
    car(k, u, Math.max(0.026, height(spot.land, u, v)) + 0.018, v, parseInt(paint.slice(1), 16));
  }
  if (spot.land === 'village') return k;
  let from: Isle = 'village';
  function travel(land: Isle, at: Point, y: number) {
    if (land !== from) for (const p of itinerary(from, land)) join(p, height(land, ...p) + .62, false);
    join(at, y); from = land;
  }
  travel(spot.land, spot.at, spot.flag ? pole(spot) : Math.max(foot(spot) + .64, .92));
  spot.flag?.roads.slice(1).forEach((road, i) => {
    const land = landOf(road.place), [x, z] = clubAt(land), at: Point = [x + (i % 2 ? .18 : -.18), z - .25];
    travel(land, at, height(land, ...at) + .78);
  });
  return k;
}
