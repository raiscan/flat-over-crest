import { quad } from '../shared/quads.ts';
import { monsterFrame } from '../shared/monsters.ts';
import { matadorTyres } from './monsters/wheel.ts';
import { proxyTruck } from './monsters/build.ts';
import { assemble } from './monsters/coach.ts';
import { bodyFor } from './monsters/rack.ts';
import type { Body as Shell, Hinge } from './monsters/body.ts';
import { paper, Signs } from './monsters/sign.ts';
import { height as handHeight, width as handWidth } from './monsters/skin.ts';
import { tile, tileSize } from './monsters/surface.ts';
import { frameOf } from '../shared/bikes.ts';
import { CAR_SPEC, METAL_PAINT, WRAPS, isTruck, type CarId, type CarSpec, type CoDriverId, type Livery, type WrapId } from '../contracts.ts';
import { frameYield } from '../shared/card.ts';
import { expect, fetchAhead, fetchImage, fetchJSON, forget, isFine, listing, RANK, room } from '../shared/files.ts';
import { dustPlate, isScattered, tones, type Tone } from '../shared/stickers.ts';
import { dressed } from './shed/onesies/index.ts';
import { giveArms, type Arms } from './arms.ts';
import { Cabin } from './people/cabin.ts';
import { joint, undress } from './people/omit.ts';
import { roundHelmets } from './people/helmet.ts';
import { colours, dress, type Outfit } from './people/wardrobe.ts';
import { dataTex } from './folded.ts';
import { MOST_DOTS, spotsOnPaint } from './dots.ts';
import { ATTR, type Device, type Mesh, type Program, type Tex } from './gl.ts';
import { uploadSheet } from './sheets.ts';
import { BIKE_PIECE_OF, bikeTyres } from './biketyres.ts';
import { quadTyres } from './quadtyres.ts';
import { truckTyres } from './trucktyres.ts';
import { PIECE_OF, tyreSets } from './farmtyres.ts';
import { loadGLB, type Node } from './glb.ts';
import { FULL_VERTEX, HEAD } from './glsl.ts';
import { measure, onPlate, sheetTex, wrap, wrapProgram, type Body } from './wrap.ts';

/** what the shader does with a material */
const NO_DOTS = new Float32Array(MOST_DOTS * 4);
export const KIND = { plain: 0, paint: 1, head: 2, drive: 3, tail: 4, brake: 5, reverse: 6, indicator: 7, tyre: 8, inside: 9, rim: 10, mesh: 11, disc: 12, cloth: 13, dial: 14, mirror: 15, fire: 16 } as const;
const GLASS = new Set(['glass', 'lamp_glass']);
/** the same material on an instrument needle: it lights up with the instruments */ const NEEDLE = 'needle:';
const INSIDE = new Set(['interior', 'dash', 'fabric', 'suede', 'harness', 'cage', 'suit', 'helmet', 'visor', 'iridium']);
/** r g b, roughness, metalness, lacquer */
const FALLBACK: Record<string, [number, number, number, number, number, number]> = {
  paint: [0.1, 0.1, 0.1, 0.4, 0, 1], trim: [0.025, 0.025, 0.028, 0.5, 0, 0], metal_bright: [0.6, 0.6, 0.62, 0.25, 1, 0], metal_dark: [0.1, 0.1, 0.11, 0.4, 1, 0], rim: [0.7, 0.68, 0.6, 0.35, 0, 0.5], tyre: [0.03, 0.03, 0.03, 0.85, 0, 0], disc: [0.35, 0.33, 0.3, 0.35, 1, 0],
  caliper: [0.4, 0.05, 0.03, 0.45, 0, 0], mirror: [0.75, 0.77, 0.78, 0.04, 1, 0], lamp_reflector: [0.85, 0.85, 0.85, 0.08, 1, 0], lamp_head: [0.9, 0.88, 0.8, 0.2, 0, 0], lamp_drive: [0.9, 0.88, 0.8, 0.2, 0, 0], lamp_tail: [0.4, 0.015, 0.015, 0.25, 0, 0.6], lamp_brake: [0.5, 0.015, 0.015, 0.25, 0, 0.6], lamp_reverse: [0.75, 0.72, 0.68, 0.25, 0, 0.5], lamp_indicator: [0.8, 0.3, 0.02, 0.25, 0, 0.5],
  interior: [0.06, 0.06, 0.065, 0.7, 0, 0], dash: [0.03, 0.03, 0.03, 0.8, 0, 0], fabric: [0.06, 0.06, 0.06, 0.9, 0, 0], suede: [0.035, 0.032, 0.03, 0.95, 0, 0], harness: [0.4, 0.04, 0.03, 0.8, 0, 0], cage: [0.6, 0.6, 0.58, 0.4, 0, 0.2], suit: [0.2, 0.04, 0.06, 0.85, 0, 0], helmet: [0.7, 0.68, 0.6, 0.3, 0, 0.5], visor: [0.02, 0.025, 0.03, 0.08, 0, 0.8], iridium: [0.029, 0.18, 0.25, 0.14, 0.84, 1],
  /* a tractor's other tyres, farmtyres.ts */ slick: [0.017, 0.017, 0.018, 0.56, 0, 0], steel_worn: [0.74, 0.75, 0.77, 0.30, 0.65, 0], chain: [0.30, 0.31, 0.32, 0.38, 0, 0], ring_gravel: [0.80, 0.20, 0.012, 0.62, 0, 0], ring_road: [0.74, 0.72, 0.66, 0.62, 0, 0], ring_snow: [0.07, 0.40, 0.92, 0.62, 0, 0],
  mesh: [0.04, 0.04, 0.045, 0.45, 0.4, 0], plate: [0.75, 0.72, 0.6, 0.4, 0, 0], flap: [0.04, 0.035, 0.03, 0.8, 0, 0], underbody: [0.07, 0.07, 0.07, 0.75, 0, 0],
};
type RGB = [number, number, number];
interface MaterialEntry { raised?: boolean; road?: [number, number, number, number, number]; base_color?: number[]; base?: number[]; roughness?: number; metallic?: number; clearcoat?: number; textures?: Record<string, string>; metals?: { gold: RGB; silver: RGB; bronze: RGB } }
type Table = Record<string, MaterialEntry>;
export interface Part { name: string; at: RGB; turn: [number, number, number, number]; /** what a steering wheel or needle turns about: the way it is thin */ axis: RGB }
export interface Lod { solid: Mesh; glass: Mesh; /** how many helmet indices to skip at the front or back of the body */ helmets?: [number, number]; /** where the four wheels (a truck may have six) begin among the solid triangles, and where the last one ends */ wheels: number[]; /** where each piece of the shaped tyres begins */ sets: number[]; /** where the closed belly begins that only shadows are made of, and its length */ belly: [number, number] }
type NumberPlace = { u: number; v: number; width: number; height: number; angle: number; color: number[] };
/** the direction a flat round part is thinnest in, of its own y and z (exporters differ) */
function thin(n: Node): RGB { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const p of n.parts) for (let i = 0; i < p.position.length; i++) { const k = i % 3, v = p.position[i]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } return hi[2] - lo[2] < hi[1] - lo[1] ? [0, 0, 1] : [0, 1, 0]; }
type Door = { lo: RGB; hi: RGB; /** where it hangs */ pivot: RGB; /** its own origin in the car: some have it at the hinge, others where the car has it */ at: RGB };
/** how far a node reaches, as it stands in the car */
function boxOf(n: Node): { lo: RGB; hi: RGB } { const lo: RGB = [9, 9, 9], hi: RGB = [-9, -9, -9]; for (const p of n.parts) for (let i = 0; i < p.position.length; i++) { const k = i % 3, v = p.position[i] + n.translation[k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } return { lo, hi }; }
/** the doors as they stand in the car. Each hangs by its front edge, the two in the back of a van by their outer ones */
export function doorsOf(nodes: Node[]): Map<string, Door> {
  const all = new Map<string, Door>(); for (const n of nodes) { if (!/^door_[FR][LR]$/.test(n.name)) continue; const { lo, hi } = boxOf(n);
    if (hi[0] > lo[0]) all.set(n.name, { lo, hi, pivot: [lo[0] + hi[0] < 0 ? lo[0] : hi[0], 0, hi[0] - lo[0] > hi[2] - lo[2] ? hi[2] : lo[2]], at: n.translation }); } return all;
}
type Lid = { lo: RGB; hi: RGB; pivot: RGB; /** a tailgate hangs from the roof with the window in it, and swings out at its foot */ gate: boolean };
/** what springs open at the ends of the car: the bonnet turns at the foot of the windscreen, a boot lid at its lock (so the wing on it stays on it), a tailgate under the roof */
export function lidsOf(nodes: Node[]): Map<string, Lid> {
  const all = new Map<string, Lid>(); for (const n of nodes) { if (n.name !== 'bonnet' && n.name !== 'bootlid') continue; const { lo, hi } = boxOf(n); if (hi[0] <= lo[0]) continue; const gate = n.name === 'bootlid' && hi[1] - lo[1] > Math.min(0.5, hi[2] - lo[2]); /* also the long sloping one of a round coupé: whatever reaches the roof hangs there */
    let y = 0, c = 0; for (const p of n.parts) for (let i = 0; i < p.position.length; i += 3) if (p.position[i + 2] + n.translation[2] > hi[2] - 0.05) { y += p.position[i + 1] + n.translation[1]; c++; } all.set(n.name, { lo, hi, gate, pivot: gate ? [0, hi[1], lo[2]] : [0, y / Math.max(1, c), hi[2]] }); } return all;
}
/** the windows of a door go where it goes: panes that look sideways and stand within its frame, not those of the two doors in the back of a van; and the one in a tailgate, which looks back */
export type Pane = { name: string; lo: RGB; hi: RGB; at: RGB; back: boolean };
export const panesOf = (doors: Map<string, Door>, lids: Map<string, Lid>, nodes: Node[]): Pane[] => [...[...doors].filter(([, d]) => d.hi[0] - d.lo[0] <= d.hi[2] - d.lo[2]).map(([name, d]) => ({ name, lo: d.lo, hi: d.hi, at: d.at, back: false })), ...[...lids].filter(([, l]) => l.gate).map(([name, l]) => ({ name, lo: l.lo, hi: l.hi, at: nodes.find(n => n.name === name)!.translation, back: true }))];
/** the door that point `i` of the windows hangs in */
export const paneAt = (panes: Pane[], position: ArrayLike<number>, normal: ArrayLike<number>, i: number): Pane | undefined => { const x = position[i * 3], y = position[i * 3 + 1], z = position[i * 3 + 2]; return panes.find(d => d.back ? normal[i * 3 + 2] > (d.hi[2] - d.lo[2] > d.hi[1] - d.lo[1] ? 0.08 /* a long one lies almost flat under the roof */ : 0.35) && y > d.lo[1] && y < d.hi[1] && z > d.lo[2] - 0.08 && z < d.hi[2] : Math.abs(normal[i * 3]) > 0.6 && x * (d.lo[0] + d.hi[0]) > 0 && Math.abs(x) > 0.4 && z > d.lo[2] && z < d.hi[2]); };
/** a car's lamps of one kind on one side, as boxes [x, y, z, X, Y, Z]: a row on the roof is not the row in the bumper */
export function lampRows(p: { position: ArrayLike<number>; index: ArrayLike<number> }, at: ArrayLike<number>, side: number): number[][] {
  const flat: number[][] = []; for (let i = 0; i < p.index.length; i += 3) { const b = [9, 9, 9, -9, -9, -9]; let x = 0; for (let j = 0; j < 9; j++) { const k = j % 3, v = p.position[p.index[i + (j - k) / 3] * 3 + k] + at[k]; if (v < b[k]) b[k] = v; if (v > b[3 + k]) b[3 + k] = v; if (!k) x += v; } if (x * side > 0) flat.push(b); }
  flat.sort((a, b) => a[1] - b[1]); const rows: number[][] = []; for (const b of flat) { const r = rows[rows.length - 1]; if (r && b[1] < r[4] + 0.3) for (let k = 0; k < 3; k++) { r[k] = Math.min(r[k], b[k]); r[3 + k] = Math.max(r[3 + k], b[3 + k]); } else rows.push(b); } return rows;
}
function opacity(img: ImageBitmap): (u: number, v: number) => number { const n = 256, c = new OffscreenCanvas(n, n).getContext('2d', { willReadFrequently: true })!; c.imageSmoothingQuality = 'medium'; c.drawImage(img, 0, 0, n, n); /* the mean of all pixels, or thin letters slip through */ const d = c.getImageData(0, 0, n, n).data; return (u, v) => d[(Math.min(n - 1, Math.max(0, Math.floor(v * n))) * n + Math.min(n - 1, Math.max(0, Math.floor(u * n)))) * 4 + 3] / 255; }
/**
 * Every driver sets the mirrors before the start: gives the glass (its normals only, they turn by a few degrees) the one direction in
 * which the eye sees the road behind, in the outer ones past the flank of the car, and curves it a little for a wider look.
 */
function aimMirrors(nodes: Node[], eye: ArrayLike<number>) {
  const unit = (v: number[]) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  for (const n of nodes) for (const p of n.parts) {
    if (p.material !== 'mirror') continue; const face: number[] = [], P = p.position, N = p.normal, lo = [9, 9, 9], hi = [-9, -9, -9];
    for (let i = 0; i < P.length; i += 3) if (N[i + 2] > 0.5) { face.push(i); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[i + k]); hi[k] = Math.max(hi[k], P[i + k]); } }
    if (!face.length) continue; const mid = lo.map((v, k) => (v + hi[k]) / 2), c = mid.map((v, k) => v + n.translation[k]), side = Math.abs(c[0]) > 0.5 ? Math.sign(c[0]) : 0;
    const look = unit([side * 0.10, side ? -0.10 : -0.035, 1]), to = unit([eye[0] - c[0], eye[1] + 0.05 - c[1], eye[2] - c[2]]), want = unit([look[0] + to[0], look[1] + to[1], look[2] + to[2]]);
    for (const i of face) { const q = unit([want[0] + (P[i] - mid[0]) / 1.1, want[1] + (P[i + 1] - mid[1]) / 1.1, want[2]]); for (let k = 0; k < 3; k++) N[i + k] = q[k]; }
  }
}
/** Cloth has no hard edges, though the exporters left some between the flat sides of an arm: every corner of a suit gets the mean direction of all the sides that meet there. */
function soften(nodes: Node[]) {
  for (const n of nodes) for (const p of n.parts) {
    if (p.material !== 'suit') continue; const P = p.position, count = P.length / 3, id = new Uint32Array(count), met = new Map<string, number>(), sum = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { const key = `${Math.round(P[i * 3] * 4000)},${Math.round(P[i * 3 + 1] * 4000)},${Math.round(P[i * 3 + 2] * 4000)}`; let k = met.get(key); if (k === undefined) met.set(key, k = met.size); id[i] = k; }
    for (let t = 0; t < p.index.length; t += 3) {
      const [a, b, c] = [p.index[t] * 3, p.index[t + 1] * 3, p.index[t + 2] * 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      for (const v of [a, b, c]) { const k = id[v / 3] * 3; sum[k] += uy * vz - uz * vy; sum[k + 1] += uz * vx - ux * vz; sum[k + 2] += ux * vy - uy * vx; }
    }
    for (let i = 0; i < count; i++) { const k = id[i] * 3, l = Math.hypot(sum[k], sum[k + 1], sum[k + 2]), d = sum[k] * p.normal[i * 3] + sum[k + 1] * p.normal[i * 3 + 1] + sum[k + 2] * p.normal[i * 3 + 2]; if (l > 1e-9 && d > l * 0.2) for (let a = 0; a < 3; a++) p.normal[i * 3 + a] = sum[k + a] / l; }
  }
}
/** some exporters numbered the parts of the simpler shapes: body.001 */
const carNodes = async (file: string) => { const nodes = await loadGLB(file); for (const n of nodes) n.name = n.name.replace(/\.\d{3}$/, ''); return nodes; };
/** where its model lies */ const homeOf = (id: CarId) => `car/${CAR_SPEC[id].like ?? id}/`;
const carFiles = (id: CarId) => listing(homeOf(id)), lightFiles = (id: CarId) => carFiles(id).filter(f => !isFine(f)), fineFiles = (id: CarId) => carFiles(id).filter(isFine);
const breathe = () => globalThis.scheduler?.yield?.() ?? new Promise<void>(r => setTimeout(r, 0));
const sheets = { turn: breathe };
interface Choice { look: Livery; current?(): boolean }
/** A single colour needs no mask. Trim needs the zones, a competition car the lettering as well. */
const sheetsFor = (id: CarId, l: Livery) => !l.plain ? 2 : CAR_SPEC[id].paint === 'colours' && l.primary === l.secondary && l.secondary === l.accent ? 0 : 1;
const WHEELS = ['wheel_FL', 'wheel_FR', 'wheel_RL', 'wheel_RR', 'wheel_ML', 'wheel_MR' /* the first of two axles behind: it goes with the last one */];
// Rims, gravel, its ring, road ring, road, rims again, snow, its ring. One draw whichever set is on.
const TRUCK_PIECES = [[[0, 2], [0, 3]], [[4, 6], [3, 6]], [[5, 7], [5, 8]]] as const;
export const MAX_MATERIALS = 40;

/**
 * A road tyre is the gravel tyre with its grooves filled: how far each corner of a tyre lies below a string pulled tight round it (tenths of a
 * millimetre), and how the string leans there (1 = level, 255 = 45 degrees and more towards the edge; 0 = not on the tread). In the wheel's own frame, x across.
 */
export function outline(p: Float32Array): { under: Uint8Array; lean: Uint8Array; radius: number; half: number } {
  const n = p.length / 3, r = new Float32Array(n), under = new Uint8Array(n), lean = new Uint8Array(n), hull: [number, number][] = []; let radius = 0, half = 0;
  for (let i = 0; i < n; i++) { r[i] = Math.hypot(p[i * 3 + 1], p[i * 3 + 2]); radius = Math.max(radius, r[i]); half = Math.max(half, Math.abs(p[i * 3])); }
  const tread = Array.from(r.keys()).filter(i => r[i] > radius - 0.03).map(i => [Math.abs(p[i * 3]), r[i]] as [number, number]).sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  hull.push([0, Math.max(...tread.filter(q => q[0] < half * 0.5).map(q => q[1]))]);
  for (const q of tread) { while (hull.length > 1) { const a = hull[hull.length - 2], b = hull[hull.length - 1]; if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) < 0) break; hull.pop(); } if (q[0] > hull[hull.length - 1][0]) hull.push(q); }
  for (let i = 0; i < n; i++) { const x = Math.abs(p[i * 3]); if (r[i] < radius - 0.022) continue; let k = 1; while (k < hull.length - 1 && hull[k][0] < x) k++; const a = hull[k - 1], b = hull[k] ?? a, slope = b[0] > a[0] ? (a[1] - b[1]) / (b[0] - a[0]) : 0;
    under[i] = Math.max(0, Math.min(255, Math.round((a[1] - slope * (x - a[0]) - r[i]) * 1e4))); lean[i] = 1 + Math.round(Math.max(0, Math.min(1, slope)) * 254); }
  return { under, lean, radius, half };
}

/** The models are open underneath, and a low sun would shine through them in bright bars. Two flat boxes close them, out of sight: one from nose to tail between the wheels, one from sill to sill. */
const bellyOf = ({ size, track, tyre, wheelbase, radius }: CarSpec) => { const x = track / 2 - tyre - 0.07, X = size[0] / 2 - 0.14, z = wheelbase / 2 - radius - 0.12; return [[-x, x, 0.28, 0.48, 0.5 - size[2] / 2, size[2] / 2 - 0.34], [-X, X, 0.28, 0.42, -z, z]]; };
const SCRUBS: RGB = [.05, .33, .29];
const BOX = [0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5];

/** gives every node with something in it a number */
export function enlist(parts: Part[], index: Map<string, number>, nodes: Node[]) { for (const n of nodes) if ((n.parts.length || joint(n.name)) && !index.has(n.name)) { index.set(n.name, parts.length); parts.push({ name: n.name, at: n.translation, turn: n.rotation, axis: thin(n) }); } }
/** Everything hangs where these nodes say. A cabin that was built anew has its wheel and needles elsewhere than the simpler models: whichever of them one sees from close by has the word. */
export function hangUp(parts: Part[], index: Map<string, number>, nodes: Node[]) {
  for (const n of nodes) { const p = parts[index.get(n.name) ?? -1]; if (p && n.parts.length) { p.at = n.translation; p.turn = n.rotation; p.axis = thin(n); } }
}

/** Geometry and pictures of one car design: `assets/car/<id>/`. Everything opaque is one mesh, so a car is two draw calls (body, wheels). */
export class CarModel {
  crew: Outfit[] = [];
  cabin?: Cabin;
  /** The close drawing can move the steering wheel. Keep the paint when it changes the fit. */
  private seat(nodes: Node[], arms: Arms | null) {
    this.arms = arms;
    if (!arms && !monsterFrame(this.id)) return;
    const next = this.cabin = new Cabin(this.id, nodes, this.parts);
    for (let i = 0; i < this.crew.length; i++) next.crew[i].dyes = this.crew[i].dyes;
    this.crew = next.crew;
  }
  lods: Lod[] = []; parts: Part[] = []; index = new Map<string, number>(); /** two rows of four numbers per material: colour + roughness; metalness, lacquer, KIND, picture layer */ private works = new Float32Array(8 * MAX_MATERIALS); names: string[] = [];
  /** Twins share both finishes. The bare car may have steel wheels while the works car wears alloys. */
  private road?: Float32Array;
  private raised = false;
  /** A plain coat has no edges of lettering. Rivets and the light ribbons are independent of the print. */
  get paintRelief() { return !!this.paintBumps && !(this.raised && this.coat?.[0].plain); }
  get materials() { return this.road && this.coat?.[0].plain ? this.road : this.works; }
  colors: Tex; bumps: Tex; paintBumps: Tex | null = null; private mask: Tex | null = null; private decals: Tex | null = null; private digits: Tex | null = null; private places: NumberPlace[] = []; livery: Tex;
  /** instrument needles: angle at zero, angle at the end of the scale, value there (rpm; km/h) */ needles = { rpm: [0, -4.1, 9000], speed: [0, -4.1, 240] };
  /** which way each wiper turns: axis and full sweep */ wipers: { part: number; axis: RGB; sweep: number; at: RGB; /** where the blade points at rest */ rest: RGB; reach: number }[] = [];
  /** where the doors are and hang */ doors = new Map<string, Door>(); /** and bonnet, boot lid or tailgate */ lids = new Map<string, Lid>(); private panes: Pane[] = []; /** parts that swing up with a door: hinge, axis, how far (radians) */ hinges = new Map<string, { pivot: RGB; axis: RGB; angle: number }>();
  /** a blade that comes up with speed: which part, how far (metres), how much it leans (radians) */ popup: { node: string; rise: number; tilt: number } | null = null;
  /** closed simple shape for ray tracing: nine numbers per triangle, car space */ proxy = new Float32Array(0); /** where its spots go, when it has any (dots.ts) */ dots = NO_DOTS; private proxyUv = new Float32Array(0); /** r g b, kind: 0..1 = how shiny, 2 and up = KIND of a lamp */ proxyColor = new Float32Array(0);
  /** the driver's arms, and what moves them; null: nobody holds the wheel, or it is a monster truck, whose hands `people/steering.ts` moves */ arms: Arms | null = null;
  /** the tyres: how far out their tread lies, half their width; the same behind */ tread: [number, number, number, number] = [0.325, 0.1, 0.325, 0.1];
  get truckWheels() { return isTruck(this.id) || this.id === 'moonster'; }
  /** For tyres of their own shape: which pieces belong to which, and which of them they were drawn with (0 gravel, 1 road) */ get shaped() { return this.truckWheels || quad(this.id) || !!frameOf(this.id) || (CAR_SPEC[this.id].rear?.[0] ?? 0) > 0.5; /* not a car that is only wider behind */ } get pieces() { return this.truckWheels ? TRUCK_PIECES : frameOf(this.id) ? BIKE_PIECE_OF : PIECE_OF; } get fitted() { return frameOf(this.id)?.road ? 1 : 0; }
  /** counts repaints, so that the ray tracer knows when to fetch the colours again */ changed = 0;
  private metals: { gold: RGB; silver: RGB; bronze: RGB } = { gold: [0.88, 0.55, 0.17], silver: [0.80, 0.81, 0.83], bronze: [0.62, 0.30, 0.13] };
  /** the car this one borrows shape and pictures from: only the paint is its own */ of: CarModel | null = null;
  /** `guest`: the other player's car. Rays do not look for it, and where memory is short it comes in a lighter build */
  shell?: Shell; springs?: Hinge[];
  private signs?: Signs; private printedNumber?: number;
  private constructor(private g: Device, readonly id: CarId, private readonly guest = false, readonly mate?: CoDriverId, hand = false) {
    const side = monsterFrame(id) ? tileSize : guest && room.small ? 512 : 1024, array = (format: 'srgb8a' | 'rgba8', name: string) => g.texture({ kind: 'array', width: hand ? handWidth : side, height: hand ? handHeight : side, depth: hand ? 2 : 8, format, levels: 0, filter: 'mip', wrap: 'repeat', aniso: 4, name });
    this.colors = array('srgb8a', 'car colours'); this.bumps = array('rgba8', 'car bumps'); this.livery = this.canvas(guest);
  }
  private canvas(guest: boolean): Tex { const n = (monsterFrame(this.id) ? 1024 : room.small ? 2048 : 4096) / (guest ? 2 : 1); return this.g.texture({ width: n, height: n, format: 'srgb8a', levels: 0, filter: 'mip', aniso: 8, name: 'livery' }); }
  /** The close wheel can arrive after a rival has borrowed the car. The wheel and the
   * sleeves change together, but each entrant keeps their own colours. */
  borrowCrew() {
    const m = this.of!;
    this.cabin = m.cabin; this.arms = m.arms;
    this.crew = m.crew.map((c,i) => ({ ...c, dyes: this.crew === m.crew ? c.dyes.slice() : this.crew[i].dyes }));
  }
  /** The same kind of car in other colours. Let go of it before the one it borrows from. */
  twin(): CarModel {
    const t: CarModel = Object.assign(Object.create(CarModel.prototype), this, { of: this, guest: true, supplied: 0, mask: null, decals: null, digits: null, skin: null, sheets: new Map(), fetching: null, letGo: undefined, coat: null });
    t.borrowCrew();
    if (this.shell?.id === 'helpinghand') {
      t.works = this.works.slice();
      t.colors = this.g.texture({ kind: 'array', width: handWidth, height: handHeight, depth: 2, format: 'srgb8a', levels: 0, filter: 'mip', wrap: 'repeat', aniso: 4, name: 'car colours' });
      this.g.upload(t.colors, tile('crepe')!.px, { z: t.layerOf.get('crepe')! });
    }
    t.livery = t.canvas(true); return t;
  }
  /** resolves when the paint is on; what was only needed for painting goes at once */
  async dry(): Promise<void> { await this.painted(); this.strip(); }
  async painted(): Promise<void> { while (this.fetching) await this.fetching; }
  /** brings its files near, one after the other, for when it is chosen */
  static async fetch(id: CarId): Promise<void> { for (const f of [...lightFiles(id), ...fineFiles(id)]) await fetchAhead(f).catch(() => {}); }
  /** the player's own car: under way before there is anything to draw it with */
  static expect(id: CarId): void { expect(lightFiles(id)); }
  /**
   * In two steps: first the second level of detail in its paint, less than a third of the megabytes, which from where one stands in the garage looks the same;
   * then (`whole`) what is only seen from close by: every screw, the needles, the bumps in rubber and cloth.
   */
  static async load(g: Device, id: CarId, guest = false, choice?: Choice, mate?: CoDriverId, clothes?: Promise<void>): Promise<CarModel> {
    const files = lightFiles(id); expect(files);
    const m = new CarModel(g, id, guest, mate, id === 'pogo' && choice?.look.body === 'helpinghand');
    try {
      await m.bring(choice);
      // Even the first, lighter model would show a helmet with nobody under it.
      if (m.crew.length && clothes) await clothes;
      return m;
    }
    catch (problem) { m.dispose(); throw problem; }
    finally { forget(files); }
  }
  /** Only the reader changes. The board, pilot, number and paint still come out of the same box. */
  private get suit() { return this.id === 'piggyback' && this.mate && this.mate !== 'rory' ? 'onesies/' + this.mate : ''; }
  private nodes(dir: string, end: string) {
    const base = carNodes(dir + 'car' + end).then(nodes => undress(nodes, this.id));
    return this.suit ? Promise.all([base, carNodes(this.suit + end)]).then(([board, reader]) => dressed(board, undress(reader, this.id))) : base;
  }
  private async bring(choice?: Choice): Promise<CarModel> {
    const m = this, { id, guest } = this, dir = homeOf(id);
    if (monsterFrame(id)) {
      const signs = m.signs = new Signs(), shell = m.shell = bodyFor(id, choice?.look.body);
      const middle = assemble(id, 1, shell, signs), far = assemble(id, 2, shell, signs);
      const fine = guest && room.small ? null : assemble(id, 0, shell, signs);
      const table = { ...far.table, ...middle.table, ...fine?.table };
      m.springs = middle.hinges;
      enlist(m.parts, m.index, middle.nodes);
      // A little moving part, such as a bulb, may have nothing drawn on its pin at the middle distance.
      if (fine) enlist(m.parts, m.index, fine.nodes);
      enlist(m.parts, m.index, far.nodes);
      m.seat(middle.nodes, null);
      const { radius: r, tyre: w } = CAR_SPEC[id]; m.tread = [r, w, r, w];
      m.lods.push(await m.build(middle.nodes, 1, false));
      m.lods.push(await m.build(far.nodes, 2, false));
      m.lods.unshift(fine ? await m.build(fine.nodes, 0, false) : m.lods[0]);
      const layers = new Map<NonNullable<ReturnType<typeof tile>>, number>();
      for (const name of Object.keys(table)) {
        const skin = tile(name); if (!skin) continue;
        const z = layers.get(skin) ?? layers.size; m.layerOf.set(name, z);
        if (z < layers.size) continue;
        layers.set(skin, z);
        m.g.upload(m.colors, skin.px, { z }); m.g.upload(m.bumps, skin.bump, { z });
      }
      if (m.layerOf.size) { m.g.mips(m.colors); m.g.mips(m.bumps); }
      // The distant drawing leaves off both mirrors. Keep just their glass
      // from the next drawing to hold the red cover clear of the doors.
      if (id === 'stilts' && shell?.id === 'matador' && !guest) {
        m.cape = [...far.nodes];
        for (const n of middle.nodes) {
          const parts = n.parts.filter(p => p.material === 'mirror');
          if (parts.length) m.cape.push({ ...n, parts });
        }
      }
      m.simple = far.nodes; m.shape(proxyTruck(id), far.nodes); m.table(table); m.fine = true; return m;
    }
    const colours = fetchJSON<Table>(dir + 'tex/materials.json').catch(() => ({} as Table));
    const shapes = Promise.all([m.nodes(dir, '_lod1.glb'), m.nodes(dir, '_lod2.glb'), carNodes(dir + 'car_proxy.glb')]); shapes.catch(() => {}); // unpacked beside the table, not after it
    const table = this.suit ? { ...await fetchJSON<Table>(this.suit + '.json'), ...await colours } : await colours;
    const live = !!choice || guest, check = () => { if (choice?.current && !choice.current()) throw new Error('Another car was chosen'); };
    check();
    const [b, c, proxy] = await shapes;
    check();
    const arms = giveArms(b, id);
    if (live) { await breathe(); check(); }
    enlist(m.parts, m.index, b); hangUp(m.parts, m.index, b);
    if (arms) m.seat(b, arms); else m.crew = dress(id, m.index, m.mate, table);
    m.doors = doorsOf(b); m.lids = lidsOf(b); m.panes = panesOf(m.doors, m.lids, b);
    for (const nodes of [b, c]) {
      if (live) { await breathe(); check(); }
      aimMirrors(nodes, CAR_SPEC[id].eye); soften(nodes);
      m.lods.push(await m.build(nodes, nodes === b ? 1 : 2, live));
    }
    m.lods.unshift(m.lods[0]);
    m.raised = !!table.paint?.raised;
    if (table.paint?.metals) m.metals = table.paint.metals;
    if (CAR_SPEC[id].doors || CAR_SPEC[id].pops) { const j = await fetchJSON<{ scissor?: Record<string, { pivot: RGB; axis: RGB; angle: number; carries?: string[] }>; popup?: { node: string; rise: number; tilt: number } }>(dir + 'car.json').catch(() => null); m.popup = j?.popup ?? null; for (const [name, d] of Object.entries(j?.scissor ?? {})) for (const part of [name, ...d.carries ?? []]) m.hinges.set(part, d); }
    check(); m.dir = dir;
    const pictures = Promise.all([m.pictures(table, false), m.sources(choice ? sheetsFor(id, choice.look) : 2, live), m.fineBumps(table)]);
    // On a change of car match its reflection while the paint is being decoded.
    if (live) m.shape(proxy, c);
    await pictures; check(); m.table(table);
    if (!live) m.shape(proxy, c);
    m.simple = c; m.findWipers(b);
    const nd = (table as unknown as { needles?: Record<string, { zero_angle?: number; full_angle?: number; full_value?: number; zero?: number; full_scale?: number; maximum?: number }> }).needles;
    if (nd) for (const k of ['rpm', 'speed'] as const) { const q = nd['needle_' + k] ?? nd[k]; if (q) m.needles[k] = [q.zero_angle ?? q.zero ?? 0, q.full_angle ?? q.full_scale ?? -4.1, q.full_value ?? q.maximum ?? m.needles[k][2]]; }
    if (!(guest && room.small)) m.whole = m.finish(table).catch(e => { console.warn('This car keeps its simpler shape for now', e); setTimeout(() => { if (!m.gone) m.finish(table).catch(e => { console.warn('This car stays simple', e); }); }, 5000); }); return m;
  }
  /** settles when the car stands there with everything one sees from close by, or when that did not come: nobody has to wait for the second try */ whole: Promise<void> = Promise.resolve(); fine = false;
  private async finish(table: Table) {
    const files = fineFiles(this.id); expect(files, RANK.soon);
    try { await this.details(table); } finally { forget(files); }
  }
  private async details(table: Table) {
    let nodes: Node[] | null = null, fine: Lod | null = null, arms: Arms | null = null;
    if (!this.fine) { // the second try may only be for the bumps
      nodes = await this.nodes(this.dir, '.glb'); await frameYield(); if (this.gone) return; // a finished page has it as soon as the simple one: that one is to be seen first
      arms = giveArms(nodes, this.id); await breathe(); enlist(this.parts, this.index, nodes); aimMirrors(nodes, CAR_SPEC[this.id].eye); await breathe(); soften(nodes); await breathe(); if (this.gone) return; fine = await this.build(nodes, 0);
    }
    const all = !this.gone && await this.pictures(table, true); if (this.gone) { if (fine) { this.g.freeMesh(fine.solid); this.g.freeMesh(fine.glass); } return; }
    if (fine) { this.lods[0] = fine; hangUp(this.parts, this.index, nodes!); this.seat(nodes!, arms); this.table(table); this.wipers = []; this.findWipers(nodes!); this.fine = true; if (this.coat && this.coat[0].wrap !== 'none') this.paint(...this.coat); }
    if (!all) throw new Error('some of its bumps are missing');
  }
  dispose() { this.gone = true; const g = this.g; this.strip(); if (this.of) { if (this.colors !== this.of.colors) g.freeTexture(this.colors); g.freeTexture(this.livery); return; } for (const l of new Set(this.lods)) { g.freeMesh(l.solid); g.freeMesh(l.glass); } for (const t of [this.colors, this.bumps, this.paintBumps, this.livery]) g.freeTexture(t); }
  private material(name: string) { let i = this.names.indexOf(name); if (i < 0) { i = this.names.length; this.names.push(name); } return Math.min(i, MAX_MATERIALS - 1); }

  /** position f32x3, normal s16x4, uv f32x2, colour u8x4, (part, material, and for tyres `outline`: under, lean) u8x4 */
  private async build(nodes: Node[], level: number, live = true): Promise<Lod> {
    const hats = !level && !room.small && !this.cabin && this.crew.length && this.id !== 'soletrader' ? roundHelmets(nodes) : null;
    const wheel = (n: Node) => WHEELS.indexOf(n.name), all = nodes.filter(n => n.parts.length).sort((a, b) => wheel(a) - wheel(b)), ends: number[] = [], sets: number[] = []; let from = 0;
    const truck = this.truckWheels, wheels = this.shaped ? all.filter(n => wheel(n) >= 0) : [], spec = CAR_SPEC[this.id];
    const own = this.id === 'moonster' ? matadorTyres(wheels, level) : truck ? truckTyres(wheels, spec, spec.radius === .6 ? .33 : .35, level)
      : quad(this.id) ? quadTyres(wheels, spec, level)
      : frameOf(this.id) ? bikeTyres(wheels, spec, this.fitted, level) : this.shaped ? tyreSets(wheels, level) : [];
    if (hats?.fine) { const i = all.findIndex(n => wheel(n) >= 0); all.splice(i < 0 ? all.length : i, 0, ...hats.far); all.unshift(...hats.near); }
    const bare = own.length ? all.map(n => wheel(n) < 0 ? n : { ...n, parts: n.parts.filter(p => p.material !== 'tyre') }) : all, first = new Map(own.map((g, i) => [g[0], i])), sorted = [...bare, ...own.flat()];
    const panes = CAR_SPEC[this.id].doors ? [] /* doors that swing up bring their own windows */ : this.panes;
    let since = performance.now();
    const make = async (glass: boolean) => {
      let checkAt = 8192;
      const belly = glass || monsterFrame(this.id) ? [] : bellyOf(CAR_SPEC[this.id]); let n = belly.length * 8, t = belly.length * 36; for (const q of sorted) for (const p of q.parts) if (GLASS.has(p.material) === glass) { n += p.position.length / 3; t += p.index.length; }
      if (truck && !glass) for (const q of bare) if (wheel(q) >= 0) for (const p of q.parts) t += p.index.length;
      const bytes = new ArrayBuffer(Math.max(1, n) * 36), f = new Float32Array(bytes), s = new Int16Array(bytes), u = new Uint8Array(bytes), idx = new Uint32Array(t); let v = 0, k = 0;
      for (const q of sorted) {
        if (!glass && first.has(q)) {
          if (!sets.length) { ends.push(k); if (truck) sets.push(ends[0]); }
          if (truck && first.get(q) === 4) /* copy only the rim indices between road and snow */ { sets.push(k); idx.copyWithin(k, ends[0], ends.at(-1)!); k += ends.at(-1)! - ends[0]; }
          sets.push(k);
        } else if (!glass && wheel(q) >= 0 && !sets.length) ends.push(k);
        // The same rubber and steel are used inside and out. Keep the top bit for the dry side of the glass.
        const part = this.index.get(q.name) ?? 0, cab = !glass && monsterFrame(this.id) && /^(cab$|crew_|steering_wheel$|needle_|seat_codriver$)/.test(q.name) ? 128 : 0;
        for (const p of q.parts) { if (GLASS.has(p.material) !== glass) continue; const mat = this.material(/^needle_/.test(q.name) && !/^(dash|metal)/.test(p.material) ? NEEDLE + p.material : p.material), c = p.position.length / 3, tyre = (!own.length || !!frameOf(this.id) && own[1 + this.fitted]!.includes(q)) && p.material === 'tyre' && wheel(q) >= 0 && !monsterFrame(this.id) ? outline(p.position) : null; if (tyre && this.lods.length !== 1) /* the finest shape there is so far, not the coarsest */ { const { radius, half } = tyre, [r, h, back, wide] = this.tread, behind = wheel(q) > 1; this.tread = !CAR_SPEC[this.id].rear ? [radius, half, radius, half] : behind ? [r, h, radius, half] : [radius, half, back, wide]; }
          for (let i = 0; i < c; i++) { const o = (v + i) * 36, F = o >> 2, S = o >> 1; f[F] = p.position[i * 3]; f[F + 1] = p.position[i * 3 + 1]; f[F + 2] = p.position[i * 3 + 2]; for (let a = 0; a < 3; a++) s[S + 6 + a] = Math.round(Math.max(-1, Math.min(1, p.normal[i * 3 + a])) * 32767); f[F + 5] = p.uv ? p.uv[i * 2] : 0; f[F + 6] = p.uv ? p.uv[i * 2 + 1] : 0; for (let a = 0; a < 4; a++) u[o + 28 + a] = p.color ? p.color[i * 4 + a] : a === 1 || a === 2 ? 60 : 255; u[o + 32] = part; const d = glass && q.name === 'glass' && paneAt(panes, p.position, p.normal, i); if (d) { u[o + 32] = this.index.get(d.name) ?? part; for (let a = 0; a < 3; a++) f[F + a] -= d.at[a]; } u[o + 33] = mat | cab; if (tyre) { u[o + 34] = tyre.under[i]; u[o + 35] = tyre.lean[i]; } }
          for (let i = 0; i < p.index.length; i++) idx[k + i] = p.index[i] + v; k += p.index.length; v += c;
          if (live && v >= checkAt) {
            if (performance.now() - since > 4) { await breathe(); since = performance.now(); }
            checkAt = v + 8192;
          }
        }
      }
      if (!glass) { (own.length ? sets : ends).push(k); from = k; }
      for (const b of belly) { for (let i = 0; i < 8; i++) { const o = (v + i) * 36; for (let a = 0; a < 3; a++) f[(o >> 2) + a] = b[a * 2 + (i >> a & 1)]!; s[(o >> 1) + 7] = 32767; u[o + 32] = this.index.get('body') ?? 0; } for (const i of BOX) idx[k++] = v + i; v += 8; }
      return this.g.mesh({ data: [{ bytes: new Uint8Array(bytes), stride: 36, attributes: [{ name: 'position', loc: ATTR.position, size: 3, type: 'f32', offset: 0 }, { name: 'normal', loc: ATTR.normal, size: 3, type: 's16n', offset: 12 }, { name: 'uv', loc: ATTR.uv, size: 2, type: 'f32', offset: 20 }, { name: 'color', loc: ATTR.color, size: 4, type: 'u8n', offset: 28 }, { name: 'extra', loc: ATTR.extra, size: 4, type: 'u8', offset: 32 }] }], index: idx });
    };
    const solid = await make(false), glass = await make(true); return { solid, glass, helmets: hats?.fine ? [hats.fine, hats.ordinary] : undefined, wheels: ends.length === 5 || ends.length === 7 ? ends : [from, from, from, from, from], sets, belly: [from, solid.count - from] };
  }
  /** the blades lie on the windscreen: they turn about its normal, upwards */
  private findWipers(nodes: Node[]) {
    const screen = nodes.find(n => n.name === 'glass');
    for (const n of nodes) { if (!n.name.startsWith('wiper_') || !screen) continue; const at = n.translation, a: RGB = [0, 0, 0], mid: RGB = [0, 0, 0]; let c = 0;
      for (const p of screen.parts) for (let i = 0; i < p.position.length; i += 3) { const d = Math.hypot(p.position[i] - at[0], p.position[i + 1] - at[1], p.position[i + 2] - at[2]); if (d < 0.55 && p.normal[i + 2] < -0.2 && p.normal[i + 1] > 0.1) for (let k = 0; k < 3; k++) a[k] += p.normal[i + k]; }
      let reach = 0; for (const p of n.parts) for (let i = 0; i < p.position.length; i += 3) { for (let k = 0; k < 3; k++) mid[k] += p.position[i + k]; reach = Math.max(reach, Math.hypot(p.position[i], p.position[i + 1], p.position[i + 2])); c++; }
      const l = Math.hypot(...a) || 1; if (l < 0.5) { a[1] = 0.77; a[2] = -0.64; } else for (let k = 0; k < 3; k++) a[k] /= l;
      // turning by +angle about a moves the blade along a x mid; that has to be upwards
      const up = a[2] * mid[0] - a[0] * mid[2], off = (mid[0] * a[0] + mid[1] * a[1] + mid[2] * a[2]), rest: RGB = [mid[0] - a[0] * off, mid[1] - a[1] * off, mid[2] - a[2] * off], len = Math.hypot(...rest) || 1; for (let k = 0; k < 3; k++) rest[k] /= len;
      this.wipers.push({ part: this.index.get(n.name)!, axis: a, sweep: (up > 0 ? 1 : -1) * 1.65, at: [at[0], at[1], at[2]], rest, reach }); }
    if (this.wipers.length === 1) this.wipers[0].sweep *= 1.55; // a single blade has to clear both sides
  }

  private layerOf = new Map<string, number>(); private colored = new Set<string>(); /** where the picture of the dials lies in the pile */ get dials() { return this.layerOf.get('dash') ?? -1; }
  /** colours and roughness, then (`fine`) the bumps, which weigh most and show least from a few steps away. false = some of the bumps did not come */
  private async pictures(table: Table, fine: boolean): Promise<boolean> {
    let all = true;
    const g = this.g; BLIT.p ??= g.program('car:blit', FULL_VERTEX, `${HEAD}in vec2 vUV; layout(location = 0) out vec4 a; layout(location = 1) out vec4 b; uniform sampler2D uCol, uRgh; uniform vec2 uHas;
void main() { a = uHas.x > 0.5 ? texture(uCol, vUV) : vec4(1.0); b = vec4(0.5, 0.5, uHas.y > 0.5 ? texture(uRgh, vUV).g : 1.0, 1.0); }`);
    const up = async (file: string | undefined, color: boolean) => { if (!file) return null; const path = this.dir + 'tex/' + file.replace(/^.*\//, ''); if (!color) return dataTex(g, path, { levels: 0, filter: 'mip', wrap: 'repeat' }).catch(() => null); const img = await fetchImage(path).catch(() => null); if (!img) return null; const t = g.texture({ width: img.width, height: img.height, format: 'srgb8a', levels: 0, filter: 'mip', wrap: 'repeat' }); g.upload(t, img); g.mips(t); img.close(); return t; };
    const draw = (to: Tex[], L: number, c: Tex | null, r: Tex | null) => { if (this.gone) { g.freeTexture(c); g.freeTexture(r); return; } const target = g.target(to, null, { layer: L }), any = c ?? r; if (any) { g.setTarget(target); g.blend('none'); BLIT.p!.use().t('uCol', c ?? any).t('uRgh', r ?? any).f('uHas', c ? 1 : 0, r ? 1 : 0); g.full(BLIT.p!); } g.freeTarget(target, false); for (const x of [c, r]) g.freeTexture(x); }, jobs: Promise<void>[] = [];
    for (const [name, e] of Object.entries(table)) {
      const t = e.textures, fresh = !this.layerOf.has(name); if (name === 'paint' || !t || !Object.keys(t).length || fresh && this.layerOf.size >= 8 || !this.names.includes(name)) continue; if (fresh) this.layerOf.set(name, this.layerOf.size); const L = this.layerOf.get(name)!, of = (...k: string[]) => { for (const q of k) if (t[q]) return t[q]; return undefined; }, color = of('base_color', 'color', 'col', 'baseColor');
      if (color) this.colored.add(name);
      jobs.push((async () => {
        if (fresh) { const [c, r] = await Promise.all([up(color, true), up(of('roughness', 'rough'), false)]); draw([this.colors, this.bumps], L, c, r); if (!c && !r) { const w = g.texture({ width: 1, height: 1, format: 'rgba8' }); g.upload(w, new Uint8Array([255, 255, 255, 255])); draw([this.colors, this.bumps], L, w, null); } }
        if (fine) { const bumps = of('normal', 'nrm'), n = await up(bumps, false); if (bumps && !n) all = false; if (n) { g.colorWrite(true); g.gl.colorMask(true, true, false, false); draw([this.bumps], L, n, null); g.gl.colorMask(true, true, true, true); } } // roughness lies in the third channel and stays
      })());
    }
    await Promise.all(jobs); if (this.gone) return all; g.mips(this.colors); g.mips(this.bumps); return all;
  }
  private async fineBumps(table: Table) { const file = table.paint?.textures?.normal; if (file && !(this.guest && room.small)) { this.paintBumps = await dataTex(this.g, this.dir + 'tex/' + file, { levels: 0, filter: 'mip', aniso: 8 }).catch(() => null); if (this.gone) this.g.freeTexture(this.paintBumps); } }
  /** Mask, print, digits and stickers are only needed while painting: 230 MB of graphics memory and more, so they go again half a minute after the last coat. */
  private dir = ''; private printed: ((u: number, v: number) => number) | null = null; private gone = false; private fetching: Promise<void> | null = null; private letGo: ReturnType<typeof setTimeout> | undefined; private coat: [Livery, number] | null = null;
  private supplied = 0;
  private async sources(count: number, live = true) {
    if (!count) return;
    const plain = count === 1;
    const [mask, decals, digits] = await Promise.all([this.big('livery_mask.png', false, false, live),
      plain ? null : this.big('livery_decals.webp', true, true, live), plain ? null : this.big('digits.png', false)]);
    this.mask = mask; this.decals = decals; this.digits = digits; this.supplied = count;
    if (this.gone) { this.strip(); return; }
    if (!plain && !this.places.length) { this.places = await fetchJSON<NumberPlace[]>(this.dir + 'tex/number.json').catch(() => []); const seen = this.printed;
      if (seen) for (const q of this.places) if (seen(q.u, q.v) < 0.5 && seen(q.u, 1 - q.v) > 0.5) { q.v = 1 - q.v; q.angle = -q.angle; } } // some tools count v from the bottom: the number belongs on its white panel
  }
  private strip() { this.supplied = 0; clearTimeout(this.letGo); for (const t of [this.mask, this.decals, this.digits, this.skin, ...this.sheets.values()]) if (t) this.g.freeTexture(t); this.mask = this.decals = this.digits = this.skin = null; this.sheets.clear(); }
  /** Already here for stickers. The shed can hang a sheet on these without fetching another model. */
  get panels(): readonly Node[] { return this.simple; }
  cape?: Node[];
  /** the simplest shape, to find places for stickers on, and what came of it */ private simple: Node[] = []; private body: Body | null = null; private skin: Tex | null = null; private sheets = new Map<WrapId, Tex | null>();
  /** everything that is stuck on, in the car's own texture space (wrap.ts); null: nothing */
  private stick(id: WrapId, colours: [Tone, Tone, Tone]): Tex | null {
    const paint = this.names.indexOf('paint'), { g, livery } = this, spec = CAR_SPEC[this.id]; if (id === 'none' || paint < 0) return null;
    this.body ??= measure(this.simple, (u, v) => onPlate(this.places, u, v, 1.3) ? 2 : (this.printed?.(u, v) ?? 0) > 0.15 ? 1 : 0);
    if (!this.sheets.has(id)) this.sheets.set(id, sheetTex(g, id, id === 'dust' && isTruck(this.id) ? dustPlate('truck') : undefined)); this.skin ??= g.texture({ width: livery.width, height: livery.height, format: 'srgb8a', filter: 'nearest', name: 'skin' });
    wrap(g, this.skin, { id, set: WRAPS.indexOf(id), mesh: this.lods[0].solid, parts: this.parts, paint, body: this.body, axles: [-spec.wheelbase / 2, spec.wheelbase / 2], tones: tones(...colours), sheet: this.sheets.get(id)! }); return this.skin;
  }
  private async big(file: string, color: boolean, mip = false, live = true) {
    const g = this.g, img = await fetchImage(this.dir + 'tex/' + file).catch(() => null);
    if (!img) return null;
    try {
      if (this.gone) return null;
      if (file === 'livery_decals.webp') this.printed ??= opacity(img);
      const t = g.texture({ width: img.width, height: img.height, format: color ? 'srgb8a' : 'rgba8', ...(mip ? { levels: 0, filter: 'mip' as const, aniso: 8 } : {}) });
      if (img.width >= 2048 && img.height >= 2048) await uploadSheet(g, t, img, live ? sheets : undefined);
      else g.upload(t, img);
      if (mip) g.mips(t);
      return t;
    } finally { img.close(); }
  }
  private table(table: Table) {
    this.names.forEach((full, i) => {
      if (i >= MAX_MATERIALS) return; const name = full.replace(NEEDLE, ''), e = table[name], f = FALLBACK[name] ?? FALLBACK.trim, layer = this.layerOf.get(name) ?? -1, own: number[] = e?.base_color ?? e?.base ?? f, c = name === 'lamp_reverse' ? own.map(x => x * 0.6) : own, /* off, it is clear plastic over a dark hollow, not white paint */ textured = this.colored.has(name), taxi = this.names.includes('lamp_roof'), lamp = taxi && name === 'lamp_indicator' ? undefined : name === 'lamp_roof' ? 'indicator' as const : /^lamp_(head|drive|tail|brake|reverse|indicator)$/.exec(name)?.[1] as 'head' | undefined;
      const kind = lamp ? KIND[lamp] : name.startsWith('fire_') ? KIND.fire : name === 'paint' ? KIND.paint : name === 'tyre' || name === 'slick' ? KIND.tyre : name === 'rim' ? KIND.rim : name === 'disc' ? KIND.disc : name === 'mesh' ? KIND.mesh : name === 'suit' ? KIND.cloth : name === 'mirror' ? KIND.mirror : name === 'dash' || name === 'torch' || name === 'ping' /* what the blade on the tail says: lit at night like a dial */ || name.startsWith('bulb_') && (this.id === 'piggyback' || monsterFrame(this.id)) || full !== name ? KIND.dial : INSIDE.has(name) ? KIND.inside : KIND.plain;
      // Cast parts, brass and other workshop materials have their own metal content.
      // The standard kit still takes its finish from the paint, wheel or lamp code below.
      const shiny = /mirror|reflector/.test(name), custom = !FALLBACK[name] && !GLASS.has(name);
      const metal = shiny || /^metal_|disc/.test(name) || (name === 'rim' && CAR_SPEC[this.id].paint !== 'colours') ? 1
        : name === 'steel_worn' ? f[4] : name === 'iridium' ? e?.metallic ?? f[4] : custom || this.suit || this.springs ? e?.metallic ?? 0 : 0;
      const coat = name === 'paint' ? (CAR_SPEC[this.id].paint === 'colours' ? 1 : 0.45) : e?.clearcoat !== undefined && e.clearcoat > 0.25 && !shiny ? Math.min(1, e.clearcoat * 1.4) : name === 'visor' ? 1 : f[5] > 0.4 ? f[5] : 0;
      this.works.set([textured ? 1 : c[0], textured ? 1 : c[1], textured ? 1 : c[2], name === 'mirror' ? 0.03 : shiny ? 0.05 : Math.max(0.12, layer >= 0 && e?.textures?.roughness ? 1 : e?.roughness ?? f[3]), metal, coat, kind, layer], i * 8);
    });
    const rim = this.names.indexOf('rim'), e = table.rim;
    if (e?.road && rim >= 0 && rim < MAX_MATERIALS) {
      this.works[rim * 8 + 4] = e.metallic ?? 0;
      this.road ??= new Float32Array(this.works.length);
      this.road.set(this.works);
      this.road.set(e.road, rim * 8);
    }
  }

  /** On a change of car the textures for its whole body have just gone over.
   * Let the card catch up before reading back the colour for reflections. */
  async firstCoat(l: Livery, metal: number) {
    this.paint(l, metal, true);
    if (this.fetching) { await this.painted(); return; }
    const { gl } = this.g, mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (mark) {
      gl.flush();
      try { while (gl.clientWaitSync(mark, 0, 0) === gl.TIMEOUT_EXPIRED) await new Promise(r => setTimeout(r, 1)); }
      finally { gl.deleteSync(mark); }
    }
    this.tint();
  }

  /** paint the car in the player's colours, or in metal */
  paint(l: Livery, metal: number, later = false) {
    this.coat = [l, metal]; clearTimeout(this.letGo); if (this.fetching) return; const need = monsterFrame(this.id) ? 0 : sheetsFor(this.id, l);
    if (need > this.supplied) {
      this.strip();
      this.fetching = this.sources(need).finally(() => { this.fetching = null; if (!this.gone && this.supplied) this.paint(...this.coat!); });
      return;
    }
    this.letGo = setTimeout(() => this.strip(), 30000);
    const g = this.g;
    if (this.signs && (!this.mask || this.printedNumber !== (l.plain ? -1 : l.number))) {
      const ink = this.signs.print(l.number, !!l.plain);
      this.mask ??= g.texture({ width: paper, height: paper, format: 'rgba8' });
      this.decals ??= g.texture({ width: paper, height: paper, format: 'srgb8a' });
      g.upload(this.mask, ink.mask); g.upload(this.decals, ink.decals); this.printedNumber = l.plain ? -1 : l.number;
    }
    const lin = (h: string): RGB => { const n = parseInt(h.replace('#', ''), 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }) as RGB; };
    const kind = CAR_SPEC[this.id].paint, m = this.metals, order = [m.gold, m.silver, m.bronze], zones = [l.primary, l.secondary, l.accent].map(c => (METAL_PAINT as readonly string[]).indexOf(c)), own = kind === 'colours';
    const [A, B, C] = own ? [l.primary, l.secondary, l.accent].map((c, i) => order[zones[i]] ?? lin(c)) : kind === 'gold' ? [m.gold, m.gold.map((v, i) => v * [0.72, 0.62, 0.5][i]) as RGB, m.gold.map((v, i) => Math.min(0.97, v * [1.08, 1.25, 1.9][i])) as RGB] : [order[metal % 3], order[(metal + 1) % 3], order[(metal + 2) % 3]];
    const hand = this.springs ? this.names.indexOf('skin') : -1;
    // In a suit of the hand's own colour the driver would look undressed. A surgeon's green goes with every skin.
    colours(this.crew, hand >= 0 ? SCRUBS : A, B, C);
    // The hand keeps its own roughness and pores in every colour. A borrowed truck has its own skin tone.
    if (hand >= 0) {
      this.works.set(A, hand * 8);
      g.upload(this.colors, tile('skin')!.stain!(C), { z: this.layerOf.get('skin')! });
      g.mips(this.colors);
    }
    const tone = (rgb: RGB, i: number): Tone => ({ rgb, shine: own && zones[i] < 0 ? 0 : 1 }), skin = l.plain || monsterFrame(this.id) ? null : this.stick(l.wrap, [tone(A, 0), kind === 'gold' ? { rgb: lin(l.secondary), shine: 0 } : tone(B, 1), tone(C, 2)]);
    const t = g.target([this.livery], null), p = paintProgram(g).use(), P = new Float32Array(32), K = new Float32Array(32); g.setTarget(t); g.blend('none');
    this.places.slice(0, 8).forEach((q, i) => { P.set([q.u, q.v, q.width, q.height], i * 4); K.set([q.color[0], q.color[1], q.color[2], q.angle], i * 4); }); const off = skin && this.body && (isScattered(l.wrap) || l.wrap === 'shark') ? this.body.places(l.wrap).off.slice(0, SIGN_PATCHES) : [], any = this.mask ?? this.decals ?? this.digits ?? this.paintBumps ?? skin;
    if (any) p.t('uMask', this.mask ?? any).t('uDecals', this.decals ?? any).t('uDigits', this.digits ?? any).t('uSkin', skin ?? any); p.f('uWrapped', !skin ? 0 : isScattered(l.wrap) ? 2 : 1).i('uOffs', off.length).f('uA', ...A).f('uB', ...B).f('uC', ...C).f('uHas', this.mask ? 1 : 0, this.decals && (!l.plain || this.signs) ? 1 : 0, this.digits && this.places.length && !l.plain ? 1 : 0).v('uPlace', P).v('uInk', K).i('uPlaces', Math.min(8, this.places.length)).f('uShine', ...zones.map(z => (own && z < 0 ? 0 : 1)) as RGB).f('uNumber', Math.max(0, Math.min(99, l.number))); if (off.length) p.v('uOff', new Float32Array(off.flat())); g.full(p); g.freeTarget(t, false); g.mips(this.livery);
    if (!this.guest && !later) this.tint();
  }

  /** the simple shape, and for each of its triangles the nearest real surface to take a colour from; plus the lamps as they are, because their light matters in a mirror */
  private shape(proxy: Node[], lod: Node[]) {
    const tris: number[] = [], lamps: { t: number[]; kind: number; mat: number }[] = [];
    for (const n of proxy) for (const p of n.parts) for (let i = 0; i < p.index.length; i++) { const v = p.index[i] * 3; tris.push(p.position[v] + n.translation[0], p.position[v + 1] + n.translation[1], p.position[v + 2] + n.translation[2]); }
    // Keep triangle centres in order, in quarter-metre slices from nose to tail.
    // A slice farther away than the nearest centre so far cannot improve the match.
    const outside = lod.filter(q => !/interior|crew|codriver|steering|hands|needle/.test(q.name));
    let size = 0; for (const q of outside) for (const p of q.parts) size += p.index.length * 2;
    const pts = new Float64Array(size), rows = Array.from({ length: 32 }, () => [] as number[]);
    const row = (z: number) => Math.max(0, Math.min(31, 16 + Math.floor(z * 4)));
    let at = 0;
    for (const q of outside) {
      for (const p of q.parts) { const mat = this.material(p.material), kind = /^lamp_(head|drive|tail|brake)$/.exec(p.material)?.[1] as 'head' | undefined;
        for (let i = 0; i < p.index.length; i += 3) {
          const a = p.index[i], b = p.index[i + 1], c = p.index[i + 2];
          for (let k = 0; k < 3; k++) pts[at + k] = (p.position[a * 3 + k] + p.position[b * 3 + k] + p.position[c * 3 + k]) / 3 + q.translation[k];
          if (p.uv) for (let k = 0; k < 2; k++) pts[at + 3 + k] = (p.uv[a * 2 + k] + p.uv[b * 2 + k] + p.uv[c * 2 + k]) / 3;
          pts[at + 5] = mat; rows[row(pts[at + 2])].push(at); at += 6;
        }
        if (kind) for (const side of [-1, 1]) for (const [x0, y0, z0, x1, y1, z1] of lampRows(p, q.translation, side)) { // one flat face per row of lamps and side of the car
          const z = kind === 'head' || kind === 'drive' ? z0 - 0.05 : z1 + 0.05; lamps.push({ t: [x0, y0, z, x1, y0, z, x1, y1, z, x0, y0, z, x1, y1, z, x0, y1, z], kind: KIND[kind], mat }); } } }
    if (CAR_SPEC[this.id].dots) this.dots = spotsOnPaint(lod);
    const n0 = tris.length / 9; for (const l of lamps) tris.push(...l.t); this.proxy = new Float32Array(tris); const n = tris.length / 9; this.proxyUv = new Float32Array(n * 3); this.proxyColor = new Float32Array(n * 4);
    for (let i = 0; i < n0; i++) {
      const k = i * 9, x = (tris[k] + tris[k+3] + tris[k+6]) / 3, y = (tris[k+1] + tris[k+4] + tris[k+7]) / 3, z = (tris[k+2] + tris[k+5] + tris[k+8]) / 3;
      let best = 1e9, near = 0;
      const scan = (r: number) => {
        for (const j of rows[r]) {
          const d = (pts[j] - x) ** 2 + (pts[j+1] - y) ** 2 + (pts[j+2] - z) ** 2;
          if (d < best || d === best && j < near) { best = d; near = j; }
        }
      };
      const r = row(z); scan(r);
      for (let lo = r - 1; lo >= 0 && (z - (lo - 15) / 4) ** 2 <= best; lo--) scan(lo);
      for (let hi = r + 1; hi < rows.length && ((hi - 16) / 4 - z) ** 2 <= best; hi++) scan(hi);
      this.proxyUv.set([pts[near + 3], pts[near + 4], pts[near + 5]], i * 3);
    }
    lamps.forEach((l, i) => { for (const o of [n0 + i * 2, n0 + i * 2 + 1]) { this.proxyUv.set([0, 0, l.mat], o * 3); this.proxyColor[o * 4 + 3] = l.kind; } });
  }
  private tint() {
    // read the finished paint back once, small (only when colours change)
    const g = this.g, S = 256, small = g.texture({ width: S, height: S, format: 'rgba8' }), t = g.target([small], null); TINT.p ??= g.program('car:tint', FULL_VERTEX, `${HEAD}in vec2 vUV; layout(location = 0) out vec4 o; uniform sampler2D uT; void main() { o = sqrt(textureLod(uT, vUV, 4.0)); }`); g.setTarget(t); g.blend('none'); TINT.p.use().t('uT', this.livery); g.full(TINT.p); const px = new Uint8Array(S * S * 4); g.gl.readPixels(0, 0, S, S, g.gl.RGBA, g.gl.UNSIGNED_BYTE, px); g.freeTarget(t);
    for (let i = 0; i * 3 < this.proxyUv.length; i++) { const m = this.proxyUv[i * 3 + 2], name = this.names[m], o = i * 4; if (this.proxyColor[o + 3] >= 2) { for (let k = 0; k < 3; k++) this.proxyColor[o + k] = this.materials[m * 8 + k]; continue; }
      if (name === 'paint') { const x = Math.min(S - 1, Math.max(0, Math.floor(this.proxyUv[i * 3] * S))), y = Math.min(S - 1, Math.max(0, Math.floor(this.proxyUv[i * 3 + 1] * S))); for (let k = 0; k < 3; k++) this.proxyColor[o + k] = (px[(y * S + x) * 4 + k] / 255) ** 2; this.proxyColor[o + 3] = 1; } else { const glass = GLASS.has(name); for (let k = 0; k < 3; k++) this.proxyColor[o + k] = glass ? 0.015 : name === 'tyre' ? 0.03 : Math.min(0.6, this.materials[m * 8 + k]); this.proxyColor[o + 3] = glass ? 1 : 0.2; } }
    this.changed++;
  }
}
// A sponsor can cross several panels in the paint atlas. The Dust Run
// shield on Twostep can clear 25 separate patches.
const SIGN_PATCHES = 32;
const BLIT: { p: Program | null } = { p: null }, PAINT: { p: Program | null } = { p: null }, TINT: { p: Program | null } = { p: null };
export const paintProgram = (g: Device): Program => PAINT.p ??= g.program('car:paint', FULL_VERTEX, `${HEAD}in vec2 vUV; layout(location = 0) out vec4 o; uniform sampler2D uMask, uDecals, uDigits, uSkin; uniform float uWrapped; uniform vec3 uA, uB, uC, uHas, uShine; uniform vec4 uPlace[8]; uniform vec4 uInk[8], uOff[${SIGN_PATCHES}]; uniform int uPlaces, uOffs; uniform float uNumber;
void main() { vec3 c = uA; float metal = uShine.x, cover = 0.0; if (uHas.x > 0.5) { vec3 m = texture(uMask, vUV).rgb; float s = m.r + m.g + m.b; if (s > 0.02) { c = (uA * m.r + uB * m.g + uC * m.b) / s; metal = dot(uShine, m) / s; } }
  if (uWrapped > 0.5) { // stickers; past the edge of a panel the nearest one goes on for a few pixels, or its seams would show from a distance
    ivec2 at = ivec2(gl_FragCoord.xy), end = textureSize(uSkin, 0) - 1; vec4 k = texelFetch(uSkin, at, 0);
    for (int i = 0; i < 32; i++) { if (k.a > 0.0) break; int far = 1 + i / 8 + i / 24; ivec2 way = ivec2(i % 8 < 3 ? 1 : i % 8 < 5 ? 0 : -1, i % 8 == 0 || i % 8 == 3 || i % 8 == 5 ? 1 : i % 8 == 1 || i % 8 == 6 ? 0 : -1); k = texelFetch(uSkin, clamp(at + way * far, ivec2(0), end), 0); }
    if (k.a > 0.0) { float a = k.a * 255.0; cover = a > 127.5 ? (a - 128.0) / 127.0 : (a - 1.0) / 126.0; c = mix(c, k.rgb, cover); metal = mix(metal, a > 127.5 ? 1.0 : 0.0, cover); } }
  if (uHas.y > 0.5) { vec4 d = texture(uDecals, vUV); if (uWrapped > 1.5) d.a *= 1.0 - cover; /* a stripe passes under a giant */ for (int i = 0; i < uOffs; i++) if (all(greaterThan(vUV, uOff[i].xy)) && all(lessThan(vUV, uOff[i].zw))) d.a = 0.0; // where a giant goes the sponsor's sign comes off, all of it
    if (d.a > 0.02) { // lettering in one colour turns light or dark when it would vanish against the paint the player chose; stickers with their own background stay as they are
      vec3 W = vec3(0.2126, 0.7152, 0.0722); float base = sqrt(dot(c, W)), ink = sqrt(dot(d.rgb, W)), solid = 0.0, other = 0.0;
      if (abs(ink - base) < 0.24) for (int i = 0; i < 24; i++) { float a = float(i) * 2.399963; vec2 way = vec2(cos(a), sin(a)); if (i < 12) solid = max(solid, textureLod(uDecals, vUV + way * 0.0034, 4.0).a); vec4 q = textureLod(uDecals, vUV + way * (0.0006 + 0.0001 * float(i)), 0.0); if (q.a > 0.6 && abs(sqrt(dot(q.rgb, W)) - ink) > 0.14) other += 1.0; }
      if (abs(ink - base) < 0.24 && solid < 0.95 && other < 2.0) d.rgb = base > 0.52 ? vec3(0.015, 0.016, 0.018) : vec3(0.82, 0.81, 0.78); }
    c = mix(c, d.rgb, d.a); metal *= 1.0 - d.a; }
  if (uHas.z > 0.5) for (int i = 0; i < uPlaces; i++) { vec2 q = vUV - uPlace[i].xy; float a = uInk[i].w, k = cos(a), s = sin(a); q = vec2(k * q.x + s * q.y, -s * q.x + k * q.y) / uPlace[i].zw + 0.5; if (any(lessThan(q, vec2(0.0))) || any(greaterThan(q, vec2(1.0)))) continue;
    bool two = uNumber >= 10.0; float x = two ? q.x * 2.0 : q.x * 2.0 - 0.5; if (x < 0.0 || x >= (two ? 2.0 : 1.0)) continue; float digit = two ? (x < 1.0 ? floor(uNumber / 10.0) : mod(uNumber, 10.0)) : uNumber; float ink = textureLod(uDigits, vec2((digit + fract(x)) / 10.0, q.y), 0.0).a; c = mix(c, uInk[i].rgb, ink); metal *= 1.0 - ink; }
  o = vec4(c, metal); }`);
/** what is only asked for when somebody paints or sticks, for tools/shaders.ts */
export const paintPrograms = (g: Device): Program[] => [paintProgram(g), wrapProgram(g)];
