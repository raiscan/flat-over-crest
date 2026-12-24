import { CAR_SPEC, type CarId, type Livery } from '../contracts.ts';
import { fetchBytes, fetchImage, fetchJSON, room } from '../shared/files.ts';
import { ATTR, type Device, type Mesh, type Program, type Tex } from './gl.ts';
import { fetchGLB, loadGLB, type Node } from './glb.ts';
import { FULL_VERTEX, HEAD } from './glsl.ts';

/** what the shader does with a material */
export const KIND = { plain: 0, paint: 1, head: 2, drive: 3, tail: 4, brake: 5, reverse: 6, indicator: 7, tyre: 8, inside: 9, rim: 10, mesh: 11, disc: 12, cloth: 13, dial: 14, mirror: 15 } as const;
const GLASS = new Set(['glass', 'lamp_glass']);
/** the same material on an instrument needle: it lights up with the instruments */ const NEEDLE = 'needle:';
const INSIDE = new Set(['interior', 'dash', 'fabric', 'suede', 'harness', 'cage', 'suit', 'helmet', 'visor']);
/** r g b, roughness, metalness, lacquer */
const FALLBACK: Record<string, [number, number, number, number, number, number]> = {
  paint: [0.1, 0.1, 0.1, 0.4, 0, 1], trim: [0.025, 0.025, 0.028, 0.5, 0, 0], metal_bright: [0.6, 0.6, 0.62, 0.25, 1, 0], metal_dark: [0.1, 0.1, 0.11, 0.4, 1, 0], rim: [0.7, 0.68, 0.6, 0.35, 0, 0.5], tyre: [0.03, 0.03, 0.03, 0.85, 0, 0], disc: [0.35, 0.33, 0.3, 0.35, 1, 0],
  caliper: [0.4, 0.05, 0.03, 0.45, 0, 0], mirror: [0.75, 0.77, 0.78, 0.04, 1, 0], lamp_reflector: [0.85, 0.85, 0.85, 0.08, 1, 0], lamp_head: [0.9, 0.88, 0.8, 0.2, 0, 0], lamp_drive: [0.9, 0.88, 0.8, 0.2, 0, 0], lamp_tail: [0.4, 0.015, 0.015, 0.25, 0, 0.6], lamp_brake: [0.5, 0.015, 0.015, 0.25, 0, 0.6], lamp_reverse: [0.75, 0.72, 0.68, 0.25, 0, 0.5], lamp_indicator: [0.8, 0.3, 0.02, 0.25, 0, 0.5],
  interior: [0.06, 0.06, 0.065, 0.7, 0, 0], dash: [0.03, 0.03, 0.03, 0.8, 0, 0], fabric: [0.06, 0.06, 0.06, 0.9, 0, 0], suede: [0.035, 0.032, 0.03, 0.95, 0, 0], harness: [0.4, 0.04, 0.03, 0.8, 0, 0], cage: [0.6, 0.6, 0.58, 0.4, 0, 0.2], suit: [0.2, 0.04, 0.06, 0.85, 0, 0], helmet: [0.7, 0.68, 0.6, 0.3, 0, 0.5], visor: [0.02, 0.025, 0.03, 0.08, 0, 0.8],
  mesh: [0.04, 0.04, 0.045, 0.45, 0.4, 0], plate: [0.75, 0.72, 0.6, 0.4, 0, 0], flap: [0.04, 0.035, 0.03, 0.8, 0, 0], underbody: [0.07, 0.07, 0.07, 0.75, 0, 0],
};
type RGB = [number, number, number];
interface MaterialEntry { base_color?: number[]; base?: number[]; roughness?: number; metallic?: number; clearcoat?: number; textures?: Record<string, string>; metals?: { gold: RGB; silver: RGB; bronze: RGB } }
type Table = Record<string, MaterialEntry>;
export interface Part { name: string; at: RGB; turn: [number, number, number, number]; /** what a steering wheel or needle turns about: the way it is thin */ axis: RGB }
export interface Lod { solid: Mesh; glass: Mesh; /** where the four wheels begin among the solid triangles, and where each ends */ wheels: number[] }
type NumberPlace = { u: number; v: number; width: number; height: number; angle: number; color: number[] };
/** the direction a flat round part is thinnest in, of its own y and z (exporters differ) */
function thin(n: Node): RGB { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const p of n.parts) for (let i = 0; i < p.position.length; i++) { const k = i % 3, v = p.position[i]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } return hi[2] - lo[2] < hi[1] - lo[1] ? [0, 0, 1] : [0, 1, 0]; }
function opacity(img: ImageBitmap): (u: number, v: number) => number { const n = 256, c = new OffscreenCanvas(n, n).getContext('2d', { willReadFrequently: true })!; c.drawImage(img, 0, 0, n, n); const d = c.getImageData(0, 0, n, n).data; return (u, v) => d[(Math.min(n - 1, Math.max(0, Math.floor(v * n))) * n + Math.min(n - 1, Math.max(0, Math.floor(u * n)))) * 4 + 3] / 255; }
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
const WHEELS = ['wheel_FL', 'wheel_FR', 'wheel_RL', 'wheel_RR'];
export const MAX_MATERIALS = 40;

/** Geometry and pictures of one car design: `assets/car/<id>/`. Everything opaque is one mesh, so a car is two draw calls (body, wheels). */
export class CarModel {
  lods: Lod[] = []; parts: Part[] = []; index = new Map<string, number>(); /** two rows of four numbers per material: colour + roughness; metalness, lacquer, KIND, picture layer */ materials = new Float32Array(8 * MAX_MATERIALS); names: string[] = [];
  colors: Tex; bumps: Tex; paintBumps: Tex | null = null; private mask: Tex | null = null; private decals: Tex | null = null; private digits: Tex | null = null; private places: NumberPlace[] = []; livery: Tex;
  /** instrument needles: angle at zero, angle at the end of the scale, value there (rpm; km/h) */ needles = { rpm: [0, -4.1, 9000], speed: [0, -4.1, 240] };
  /** which way each wiper turns: axis and full sweep */ wipers: { part: number; axis: RGB; sweep: number; at: RGB; /** where the blade points at rest */ rest: RGB; reach: number }[] = [];
  /** parts that swing up with a door: hinge, axis, how far (radians) */ hinges = new Map<string, { pivot: RGB; axis: RGB; angle: number }>();
  /** closed simple shape for ray tracing: nine numbers per triangle, car space */ proxy = new Float32Array(0); private proxyUv = new Float32Array(0); /** r g b, kind: 0..1 = how shiny, 2 and up = KIND of a lamp */ proxyColor = new Float32Array(0);
  /** counts repaints, so that the ray tracer knows when to fetch the colours again */ changed = 0;
  private metals: { gold: RGB; silver: RGB; bronze: RGB } = { gold: [0.88, 0.55, 0.17], silver: [0.80, 0.81, 0.83], bronze: [0.62, 0.30, 0.13] };
  private constructor(private g: Device, readonly id: CarId) {
    const array = (format: 'srgb8a' | 'rgba8', name: string) => g.texture({ kind: 'array', width: 1024, height: 1024, depth: 8, format, levels: 0, filter: 'mip', wrap: 'repeat', aniso: 4, name });
    this.colors = array('srgb8a', 'car colours'); this.bumps = array('rgba8', 'car bumps'); const print = room.small ? 2048 : 4096; this.livery = g.texture({ width: print, height: print, format: 'srgb8a', levels: 0, filter: 'mip', aniso: 8, name: 'livery' });
  }
  /** only brings its files over the line, one after the other, so that loading finds them near */
  static async fetch(id: CarId): Promise<void> {
    const dir = `car/${id}/`; await fetchGLB(dir + 'car.glb'); const table = await fetchJSON<Table>(dir + 'tex/materials.json').catch(() => ({} as Table));
    for (const file of new Set(Object.values(table).flatMap(e => Object.values(e.textures ?? {})))) if (file) await fetchBytes(dir + 'tex/' + file.replace(/^.*\//, '')).catch(() => null);
  }
  static async load(g: Device, id: CarId): Promise<CarModel> {
    const m = new CarModel(g, id), dir = `car/${id}/`, table = await fetchJSON<Table>(dir + 'tex/materials.json').catch(() => ({} as Table));
    const [a, b, c, proxy] = await Promise.all([loadGLB(dir + 'car.glb'), loadGLB(dir + 'car_lod1.glb'), loadGLB(dir + 'car_lod2.glb'), loadGLB(dir + 'car_proxy.glb')]);
    for (const n of a) if (n.parts.length) { m.index.set(n.name, m.parts.length); m.parts.push({ name: n.name, at: n.translation, turn: n.rotation, axis: thin(n) }); }
    const wheelAxis = m.parts.find(p => p.name === 'steering_wheel')?.axis; if (wheelAxis) for (const p of m.parts) if (p.name === 'hands') p.axis = wheelAxis;
    for (const nodes of [a, b, c]) { aimMirrors(nodes, CAR_SPEC[id].eye); soften(nodes); m.lods.push(m.build(nodes)); }
    if (table.paint?.metals) m.metals = table.paint.metals;
    if (CAR_SPEC[id].doors) { const j = await fetchJSON<{ scissor?: Record<string, { pivot: RGB; axis: RGB; angle: number; carries?: string[] }> }>(dir + 'car.json').catch(() => null); for (const [name, d] of Object.entries(j?.scissor ?? {})) for (const part of [name, ...d.carries ?? []]) m.hinges.set(part, d); }
    await m.pictures(dir, table); m.table(table); m.shape(proxy, c); m.findWipers(a);
    const nd = (table as unknown as { needles?: Record<string, { zero_angle?: number; full_angle?: number; full_value?: number; zero?: number; full_scale?: number; maximum?: number }> }).needles;
    if (nd) for (const k of ['rpm', 'speed'] as const) { const q = nd['needle_' + k] ?? nd[k]; if (q) m.needles[k] = [q.zero_angle ?? q.zero ?? 0, q.full_angle ?? q.full_scale ?? -4.1, q.full_value ?? q.maximum ?? m.needles[k][2]]; }
    return m;
  }
  dispose() { this.gone = true; clearTimeout(this.letGo); const g = this.g; for (const l of this.lods) { g.freeMesh(l.solid); g.freeMesh(l.glass); } for (const t of [this.colors, this.bumps, this.paintBumps, this.mask, this.decals, this.digits, this.livery]) g.freeTexture(t); }
  private material(name: string) { let i = this.names.indexOf(name); if (i < 0) { i = this.names.length; this.names.push(name); } return Math.min(i, MAX_MATERIALS - 1); }

  /** position f32x3, normal s16x4, uv f32x2, colour u8x4, (part, material, 0, 0) u8x4 */
  private build(nodes: Node[]): Lod {
    const wheel = (n: Node) => WHEELS.indexOf(n.name), sorted = nodes.filter(n => n.parts.length).sort((a, b) => wheel(a) - wheel(b)), ends: number[] = [];
    const make = (glass: boolean) => {
      let n = 0, t = 0; for (const q of sorted) for (const p of q.parts) if (GLASS.has(p.material) === glass) { n += p.position.length / 3; t += p.index.length; }
      const bytes = new ArrayBuffer(Math.max(1, n) * 36), f = new Float32Array(bytes), s = new Int16Array(bytes), u = new Uint8Array(bytes), idx = new Uint32Array(t); let v = 0, k = 0;
      for (const q of sorted) {
        if (!glass && wheel(q) >= 0) ends.push(k); const part = this.index.get(q.name) ?? 0;
        for (const p of q.parts) { if (GLASS.has(p.material) !== glass) continue; const mat = this.material(/^needle_/.test(q.name) && !/^(dash|metal)/.test(p.material) ? NEEDLE + p.material : p.material), c = p.position.length / 3;
          for (let i = 0; i < c; i++) { const o = (v + i) * 36, F = o >> 2, S = o >> 1; f[F] = p.position[i * 3]; f[F + 1] = p.position[i * 3 + 1]; f[F + 2] = p.position[i * 3 + 2]; for (let a = 0; a < 3; a++) s[S + 6 + a] = Math.round(Math.max(-1, Math.min(1, p.normal[i * 3 + a])) * 32767); f[F + 5] = p.uv ? p.uv[i * 2] : 0; f[F + 6] = p.uv ? p.uv[i * 2 + 1] : 0; for (let a = 0; a < 4; a++) u[o + 28 + a] = p.color ? p.color[i * 4 + a] : a === 1 || a === 2 ? 60 : 255; u[o + 32] = part; u[o + 33] = mat; }
          for (let i = 0; i < p.index.length; i++) idx[k + i] = p.index[i] + v; k += p.index.length; v += c; }
      }
      if (!glass) ends.push(k);
      return this.g.mesh({ data: [{ bytes: new Uint8Array(bytes), stride: 36, attributes: [{ name: 'position', loc: ATTR.position, size: 3, type: 'f32', offset: 0 }, { name: 'normal', loc: ATTR.normal, size: 3, type: 's16n', offset: 12 }, { name: 'uv', loc: ATTR.uv, size: 2, type: 'f32', offset: 20 }, { name: 'color', loc: ATTR.color, size: 4, type: 'u8n', offset: 28 }, { name: 'extra', loc: ATTR.extra, size: 4, type: 'u8', offset: 32 }] }], index: idx });
    };
    const solid = make(false), glass = make(true); return { solid, glass, wheels: ends.length === 5 ? ends : [solid.count, solid.count, solid.count, solid.count, solid.count] };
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

  private layerOf = new Map<string, number>(); private colored = new Set<string>();
  private async pictures(dir: string, table: Table) {
    const g = this.g; BLIT.p ??= g.program('car:blit', FULL_VERTEX, `${HEAD}in vec2 vUV; layout(location = 0) out vec4 a; layout(location = 1) out vec4 b; uniform sampler2D uCol, uNrm, uRgh; uniform vec3 uHas;
void main() { a = uHas.x > 0.5 ? texture(uCol, vUV) : vec4(1.0); vec2 n = uHas.y > 0.5 ? texture(uNrm, vUV).rg : vec2(0.5); b = vec4(n, uHas.z > 0.5 ? texture(uRgh, vUV).g : 1.0, 1.0); }`);
    const up = async (file: string | undefined, color: boolean) => { if (!file) return null; const img = await fetchImage(dir + 'tex/' + file.replace(/^.*\//, '')).catch(() => null); if (!img) return null; const t = g.texture({ width: img.width, height: img.height, format: color ? 'srgb8a' : 'rgba8', levels: 0, filter: 'mip', wrap: 'repeat' }); g.upload(t, img); g.mips(t); img.close(); return t; };
    let layer = 0; const jobs: Promise<void>[] = [];
    for (const [name, e] of Object.entries(table)) {
      const t = e.textures; if (name === 'paint' || !t || !Object.keys(t).length || layer >= 8 || !this.names.includes(name)) continue; const L = layer++; this.layerOf.set(name, L); const of = (...k: string[]) => { for (const q of k) if (t[q]) return t[q]; return undefined; };
      if (of('base_color', 'color', 'col', 'baseColor')) this.colored.add(name);
      jobs.push((async () => {
        const [c, n, r] = await Promise.all([up(of('base_color', 'color', 'col', 'baseColor'), true), up(of('normal', 'nrm'), false), up(of('roughness', 'rough'), false)]), target = g.target([this.colors, this.bumps], null, { layer: L }); g.setTarget(target); g.blend('none');
        BLIT.p!.use().t('uCol', c ?? n ?? r).t('uNrm', n ?? c ?? r).t('uRgh', r ?? c ?? n).f('uHas', c ? 1 : 0, n ? 1 : 0, r ? 1 : 0); if (c || n || r) g.full(BLIT.p!); g.freeTarget(target, false); for (const x of [c, n, r]) g.freeTexture(x);
      })());
    }
    this.dir = dir; const fine = table.paint?.textures?.normal; jobs.push(this.sources()); if (fine) jobs.push(this.big(fine, false, true).then(t => { this.paintBumps = t; }));
    await Promise.all(jobs); g.mips(this.colors); g.mips(this.bumps);
  }
  /** Mask, print and digits are only needed while painting: 230 MB of graphics memory, so they go again half a minute after the last coat. */
  private dir = ''; private printed: ((u: number, v: number) => number) | null = null; private gone = false; private fetching: Promise<void> | null = null; private letGo: ReturnType<typeof setTimeout> | undefined; private coat: [Livery, number] | null = null;
  private async sources() {
    const [mask, decals, digits] = await Promise.all([this.big('livery_mask.png', false), this.big('livery_decals.webp', true, true), this.big('digits.png', false)]); this.mask = mask; this.decals = decals; this.digits = digits; if (this.gone) { this.strip(); return; }
    if (!this.places.length) { this.places = await fetchJSON<NumberPlace[]>(this.dir + 'tex/number.json').catch(() => []); const seen = this.printed;
      if (seen) for (const q of this.places) if (seen(q.u, q.v) < 0.5 && seen(q.u, 1 - q.v) > 0.5) { q.v = 1 - q.v; q.angle = -q.angle; } } // some tools count v from the bottom: the number belongs on its white panel
  }
  private strip() { clearTimeout(this.letGo); for (const t of [this.mask, this.decals, this.digits]) if (t) this.g.freeTexture(t); this.mask = this.decals = this.digits = null; }
  private async big(file: string, color: boolean, mip = false) {
    const g = this.g, img = await fetchImage(this.dir + 'tex/' + file).catch(() => null); if (!img) return null; if (file === 'livery_decals.webp') this.printed ??= opacity(img); const t = g.texture({ width: img.width, height: img.height, format: color ? 'srgb8a' : 'rgba8', ...(mip ? { levels: 0, filter: 'mip' as const, aniso: 8 } : {}) }); g.upload(t, img); if (mip) g.mips(t); img.close(); return t;
  }
  private table(table: Table) {
    this.names.forEach((full, i) => {
      if (i >= MAX_MATERIALS) return; const name = full.replace(NEEDLE, ''), e = table[name], f = FALLBACK[name] ?? FALLBACK.trim, layer = this.layerOf.get(name) ?? -1, c = e?.base_color ?? e?.base ?? f, textured = this.colored.has(name), lamp = /^lamp_(head|drive|tail|brake|reverse|indicator)$/.exec(name)?.[1] as 'head' | undefined;
      const kind = lamp ? KIND[lamp] : name === 'paint' ? KIND.paint : name === 'tyre' ? KIND.tyre : name === 'rim' ? KIND.rim : name === 'disc' ? KIND.disc : name === 'mesh' ? KIND.mesh : name === 'suit' ? KIND.cloth : name === 'mirror' ? KIND.mirror : name === 'dash' || full !== name ? KIND.dial : INSIDE.has(name) ? KIND.inside : KIND.plain;
      const shiny = /mirror|reflector/.test(name), metal = shiny || /^metal_|disc/.test(name) || (name === 'rim' && CAR_SPEC[this.id].paint !== 'colours') ? 1 : 0, coat = name === 'paint' ? (CAR_SPEC[this.id].paint === 'colours' ? 1 : 0.45) : e?.clearcoat !== undefined && e.clearcoat > 0.25 && !shiny ? Math.min(1, e.clearcoat * 1.4) : name === 'visor' ? 1 : f[5] > 0.4 ? f[5] : 0;
      this.materials.set([textured ? 1 : c[0], textured ? 1 : c[1], textured ? 1 : c[2], name === 'mirror' ? 0.03 : shiny ? 0.05 : Math.max(0.12, layer >= 0 && e?.textures?.roughness ? 1 : e?.roughness ?? f[3]), metal, coat, kind, layer], i * 8);
    });
  }

  /** paint the car in the player's colours, or in metal */
  paint(l: Livery, metal: number) {
    this.coat = [l, metal]; clearTimeout(this.letGo); if (this.fetching) return; if (!this.mask && !this.decals && this.printed) { this.fetching = this.sources().finally(() => { this.fetching = null; if (!this.gone && (this.mask || this.decals)) this.paint(...this.coat!); }); return; }
    this.letGo = setTimeout(() => this.strip(), 30000);
    const g = this.g; PAINT.p ??= g.program('car:paint', FULL_VERTEX, `${HEAD}in vec2 vUV; layout(location = 0) out vec4 o; uniform sampler2D uMask, uDecals, uDigits; uniform vec3 uA, uB, uC, uHas; uniform vec4 uPlace[8]; uniform vec4 uInk[8]; uniform int uPlaces; uniform vec2 uNumber;
void main() { vec3 c = uA; if (uHas.x > 0.5) { vec3 m = texture(uMask, vUV).rgb; float s = m.r + m.g + m.b; c = s > 0.02 ? (uA * m.r + uB * m.g + uC * m.b) / s : uA; } float metal = uNumber.y;
  if (uHas.y > 0.5) { vec4 d = texture(uDecals, vUV);
    if (d.a > 0.02) { // lettering in one colour turns light or dark when it would vanish against the paint the player chose; stickers with their own background stay as they are
      vec3 W = vec3(0.2126, 0.7152, 0.0722); float base = sqrt(dot(c, W)), ink = sqrt(dot(d.rgb, W)), solid = 0.0, other = 0.0;
      if (abs(ink - base) < 0.24) for (int i = 0; i < 24; i++) { float a = float(i) * 2.399963; vec2 way = vec2(cos(a), sin(a)); if (i < 12) solid = max(solid, textureLod(uDecals, vUV + way * 0.0034, 4.0).a); vec4 q = textureLod(uDecals, vUV + way * (0.0006 + 0.0001 * float(i)), 0.0); if (q.a > 0.6 && abs(sqrt(dot(q.rgb, W)) - ink) > 0.14) other += 1.0; }
      if (abs(ink - base) < 0.24 && solid < 0.95 && other < 2.0) d.rgb = base > 0.52 ? vec3(0.015, 0.016, 0.018) : vec3(0.82, 0.81, 0.78); }
    c = mix(c, d.rgb, d.a); metal *= 1.0 - d.a; }
  if (uHas.z > 0.5) for (int i = 0; i < uPlaces; i++) { vec2 q = vUV - uPlace[i].xy; float a = uInk[i].w, k = cos(a), s = sin(a); q = vec2(k * q.x + s * q.y, -s * q.x + k * q.y) / uPlace[i].zw + 0.5; if (any(lessThan(q, vec2(0.0))) || any(greaterThan(q, vec2(1.0)))) continue;
    bool two = uNumber.x >= 10.0; float x = two ? q.x * 2.0 : q.x * 2.0 - 0.5; if (x < 0.0 || x >= (two ? 2.0 : 1.0)) continue; float digit = two ? (x < 1.0 ? floor(uNumber.x / 10.0) : mod(uNumber.x, 10.0)) : uNumber.x; float ink = textureLod(uDigits, vec2((digit + fract(x)) / 10.0, q.y), 0.0).a; c = mix(c, uInk[i].rgb, ink); metal *= 1.0 - ink; }
  o = vec4(c, metal); }`);
    const lin = (h: string): RGB => { const n = parseInt(h.replace('#', ''), 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }) as RGB; };
    const kind = CAR_SPEC[this.id].paint, m = this.metals, order = [m.gold, m.silver, m.bronze], [A, B, C] = kind === 'colours' ? [lin(l.primary), lin(l.secondary), lin(l.accent)] : kind === 'gold' ? [m.gold, m.gold.map((v, i) => v * [0.72, 0.62, 0.5][i]) as RGB, m.gold.map((v, i) => Math.min(0.97, v * [1.08, 1.25, 1.9][i])) as RGB] : [order[metal % 3], order[(metal + 1) % 3], order[(metal + 2) % 3]];
    const t = g.target([this.livery], null), p = PAINT.p.use(), P = new Float32Array(32), K = new Float32Array(32); g.setTarget(t); g.blend('none');
    this.places.slice(0, 8).forEach((q, i) => { P.set([q.u, q.v, q.width, q.height], i * 4); K.set([q.color[0], q.color[1], q.color[2], q.angle], i * 4); }); const any = this.mask ?? this.decals ?? this.digits ?? this.paintBumps;
    if (any) p.t('uMask', this.mask ?? any).t('uDecals', this.decals ?? any).t('uDigits', this.digits ?? any); p.f('uA', ...A).f('uB', ...B).f('uC', ...C).f('uHas', this.mask ? 1 : 0, this.decals ? 1 : 0, this.digits && this.places.length ? 1 : 0).v('uPlace', P).v('uInk', K).i('uPlaces', Math.min(8, this.places.length)).f('uNumber', Math.max(0, Math.min(99, l.number)), kind === 'colours' ? 0 : 1); g.full(p); g.freeTarget(t, false); g.mips(this.livery);
    this.tint();
  }

  /** the simple shape, and for each of its triangles the nearest real surface to take a colour from; plus the lamps as they are, because their light matters in a mirror */
  private shape(proxy: Node[], lod: Node[]) {
    const tris: number[] = [], pts: number[] = [], lamps: { t: number[]; kind: number; mat: number }[] = [];
    for (const n of proxy) for (const p of n.parts) for (let i = 0; i < p.index.length; i++) { const v = p.index[i] * 3; tris.push(p.position[v] + n.translation[0], p.position[v + 1] + n.translation[1], p.position[v + 2] + n.translation[2]); }
    for (const q of lod) { if (/interior|crew|steering|hands|needle/.test(q.name)) continue;
      for (const p of q.parts) { const mat = this.material(p.material), kind = /^lamp_(head|drive|tail|brake)$/.exec(p.material)?.[1] as 'head' | undefined;
        for (let i = 0; i < p.index.length; i += 3) { const [a, b, c] = [p.index[i], p.index[i + 1], p.index[i + 2]], at = (k: number) => (p.position[a * 3 + k] + p.position[b * 3 + k] + p.position[c * 3 + k]) / 3 + q.translation[k], uv = (k: number) => p.uv ? (p.uv[a * 2 + k] + p.uv[b * 2 + k] + p.uv[c * 2 + k]) / 3 : 0; pts.push(at(0), at(1), at(2), uv(0), uv(1), mat); }
        if (kind) for (const side of [-1, 1]) { // one flat box face per lamp and side of the car
          const lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < p.position.length; i += 3) { const x = p.position[i] + q.translation[0]; if (x * side < 0) continue; for (let k = 0; k < 3; k++) { const v = p.position[i + k] + q.translation[k]; lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); } }
          if (hi[0] < lo[0]) continue; const front = kind === 'head' || kind === 'drive', z = front ? lo[2] - 0.05 : hi[2] + 0.05, [x0, x1, y0, y1] = [lo[0], hi[0], lo[1], hi[1]]; lamps.push({ t: [x0, y0, z, x1, y0, z, x1, y1, z, x0, y0, z, x1, y1, z, x0, y1, z], kind: KIND[kind], mat }); } } }
    const n0 = tris.length / 9; for (const l of lamps) tris.push(...l.t); this.proxy = new Float32Array(tris); const n = tris.length / 9; this.proxyUv = new Float32Array(n * 3); this.proxyColor = new Float32Array(n * 4);
    for (let i = 0; i < n0; i++) { const c = [0, 1, 2].map(k => (tris[i * 9 + k] + tris[i * 9 + 3 + k] + tris[i * 9 + 6 + k]) / 3); let best = 1e9, at = 0; for (let j = 0; j < pts.length; j += 6) { const d = (pts[j] - c[0]) ** 2 + (pts[j + 1] - c[1]) ** 2 + (pts[j + 2] - c[2]) ** 2; if (d < best) { best = d; at = j; } } this.proxyUv.set([pts[at + 3], pts[at + 4], pts[at + 5]], i * 3); }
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
const BLIT: { p: Program | null } = { p: null }, PAINT: { p: Program | null } = { p: null }, TINT: { p: Program | null } = { p: null };
