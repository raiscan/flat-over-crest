import { clothed, type Cloth } from './clothed.ts';
import { checks, poses, position, proof } from './monster.ts';
import { tile } from '../../src/gfx/monsters/surface.ts';
/**
 * A quick look at a model, drawn by one core in a second or two. No browser, no graphics card, no queue: for finding out whether a shape is right before the
 * game shows whether it is beautiful.
 *
 *   bun art/range/look.ts fishtank
 *   bun art/range/look.ts fishtank --views side,front --shed '1,0,0,0;.2,3.14,0,0' --steer .4 --beside pip --out /somewhere/tank.jpg
 *
 * --body path or id  a monster shell, even one that is not in the catalogue. --bare takes it off. --proof draws the twelve acceptance views.
 * --pose rest, lock, crab, bump, droop, drive, hang or lost. --primary, --secondary, --accent hex colours; --number 7.
 * --views   three, side, front, rear, top, low, back (three quarters from behind), seat, or angle:up:distance:fov in degrees and metres; for a close-up add :height:aft:right, the place to look at
 * --shed    rows of `car.shed` (src/sim/shed/): one row of pictures for each. --time runs the picture's own movement for so many seconds first
 * --roll, --pitch, --lift   body angles (radians) and height above ground (metres). --speed m/s, --rpm, --air seconds off the ground
 * --tyres gravel, road or snow: what a motorbike looks like on those, with the coloured ring
 * --pillion   the co-driver rides along on the back of a motorbike
 * --aim    height to look at in metres
 * --mate   Piggyback or Sole Trader co-driver id, e.g. gran
 * --dressed   the people on a bike or a quad in the clothes the game gives them (src/gfx/people/), instead of the plain figures stored with the model
 * Of the people inside a car or a truck it draws only what is stored with the model, such as a helmet.
 * --standing   beside the Piggyback in the garage
 * --parked   on its stand without a driver. The seat view hides the driver's own helmet.
 * --steer, --spin, --travel   the wheels, radians and metres. --lod 1 or 2: the other shapes. --hide names to leave out, by their beginning. --beside another car
 */
import { existsSync } from 'node:fs';
import { CAR_SPEC, TYRES, type CarId, type CoDriverId, type Quat, type Vec3 as V } from '../../src/contracts.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { BIKE_PIECE_OF, bikeTyres } from '../../src/gfx/biketyres.ts';
import { parseGLB, type Node } from '../../src/gfx/glb.ts';
import { actOf, type Moment } from '../../src/gfx/shed/index.ts';
import { complexion } from '../../src/gfx/shed/soletrader.ts';
import { PIECE_OF } from '../../src/gfx/farmtyres.ts';
import { quadTyres } from '../../src/gfx/quadtyres.ts';
import { quad } from '../../src/shared/quads.ts';
import { frameOf } from '../../src/shared/bikes.ts';

import { dressed } from '../../src/gfx/shed/onesies/index.ts';

const args = Bun.argv.slice(2), id = args[0] as CarId, opt = (name: string, normal = '') => { const i = args.indexOf('--' + name); return i < 0 ? normal : args[i + 1] ?? ''; };
if (!CAR_SPEC[id]) throw new Error(`no car called ${id}`);
const [W, H] = opt('size', '640x420').split('x').map(Number) as [number, number], SS = 2, w = W * SS, h = H * SS;
const gallery = args.includes('--proof');
const views = gallery ? checks : opt('views', 'three,side,front,back,top,seat').split(','), rows = opt('shed', '1,0,0,0').split(';').map(r => r.split(',').map(Number)), hide = opt('hide').split(',').filter(Boolean);
const spin = Number(opt('spin', '0')), lod = ['', '_lod1', '_lod2'][Number(opt('lod', '0'))]!;
const standing = args.includes('--standing'), parked = standing || args.includes('--parked'), angle = (n: string) => Number(opt(n, '0'));
const mate = opt('mate', 'rory') as CoDriverId;
const out = opt('out', `shots/look-${id}.jpg`);

const turn = (q: ArrayLike<number>, v: ArrayLike<number>): V => { const [x, y, z, s] = [q[0]!, q[1]!, q[2]!, q[3]!], a = 2 * (y * v[2]! - z * v[1]!), b = 2 * (z * v[0]! - x * v[2]!), c = 2 * (x * v[1]! - y * v[0]!); return [v[0]! + s * a + y * c - z * b, v[1]! + s * b + z * a - x * c, v[2]! + s * c + x * b - y * a]; };
const axis = (x: number, y: number, z: number, a: number): Quat => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; };
const times = (a: Quat, b: Quat): Quat => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const norm = (v: V): V => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), hex = (s: string): V => [1, 3, 5].map(i => linear(parseInt(s.slice(i, i + 2), 16) / 255)) as V;

interface Sheet { w: number; h: number; px: Uint8Array }
async function sheet(file: string): Promise<Sheet | null> {
  if (!existsSync(file)) return null; const run = Bun.spawn(['magick', file, '-resize', '1024x1024>', '-depth', '8', '-set', 'option:size', '%wx%h', '-print', '%w %h\n', 'RGBA:-'], { stdout: 'pipe', stderr: 'ignore' });
  const all = new Uint8Array(await new Response(run.stdout).arrayBuffer()), n = all.indexOf(10); if (await run.exited || n < 0) return null;
  const [sw, sh] = new TextDecoder().decode(all.subarray(0, n)).split(' ').map(Number) as [number, number]; return { w: sw, h: sh, px: all.subarray(n + 1) };
}
interface Look { base: V; rough: number; metal: number; coat: number; alpha: number; light: V | null; color: Sheet | null; mask: Sheet | null; decals: Sheet | null }
interface Piece { node: string; at: V; q: Quat; parts: { look: Look; pos: Float32Array; nrm: Float32Array; uv: Float32Array | null; col: Uint8Array | null; index: Uint32Array }[] }
type Dress = ReturnType<typeof clothed>;
const truck = await proof(id, Number(opt('lod', '0')), opt('body'), Number(opt('number', '7')));
async function load(of: CarId, shape = ''): Promise<{ pieces: Piece[]; paint: V[]; id: CarId; rig: ReturnType<typeof actOf>; people?: Dress }> {
  const made = of === id ? truck : await proof(of, Number(opt('lod', '0')), '', 7);
  const home = `assets/car/${existsSync(`assets/car/${of}/car.glb`) ? of : CAR_SPEC[of].like ?? of}/`, base = made ? made.nodes.filter(n => args.includes('--body-only') ? made.panels.includes(n) : !args.includes('--bare') || !made.panels.includes(n)) : parseGLB(await Bun.file(`${home}car${shape}.glb`).arrayBuffer());
  const suit = of === 'piggyback' && mate !== 'rory' ? 'assets/onesies/' + mate : '';
  let nodes = suit ? dressed(base, parseGLB(await Bun.file(suit + shape + '.glb').arrayBuffer())) : base; const kind = TYRES.indexOf(opt('tyres') as never);
  if (kind >= 0 && (frameOf(of) || quad(of))) {
    const on = (n: Node) => /^wheel_[FRM][LR]/.test(n.name), hubs = nodes.filter(on).map(n => ({ ...n, name: n.name.slice(0, 8) })), level = Number(opt('lod', '0'));
    const sets = quad(of) ? quadTyres(hubs, CAR_SPEC[of], level).slice(...PIECE_OF[kind]![1]) : bikeTyres(hubs, CAR_SPEC[of], frameOf(of)!.road ? 1 : 0, level).slice(...BIKE_PIECE_OF[kind]![1]);
    nodes = [...nodes.map(n => on(n) ? { ...n, parts: n.parts.filter(p => p.material !== 'tyre') } : n), ...sets.flat()];
  }
  const table = await Bun.file(home + 'tex/materials.json').json().catch(() => ({})) as Record<string, { base?: V; roughness?: number; metallic?: number; clearcoat?: number; opacity?: number; emissive?: V; textures?: Record<string, string> }>, names = new Set(nodes.flatMap(n => n.parts.map(p => p.material)));
  for (const [name, ...base] of [['slick', 0.017, 0.017, 0.018], ['steel_worn', 0.74, 0.75, 0.77], ['ring_gravel', 0.80, 0.20, 0.012], ['ring_road', 0.74, 0.72, 0.66], ['ring_snow', 0.07, 0.40, 0.92]] as [string, ...V][]) table[name] ??= { base, roughness: 0.6 }; // as in carmodel.ts
  if (of === 'soletrader' && table.nut) table.nut.base = complexion[mate] ?? complexion.rory;
  if (made) Object.assign(table, made.table);
  if (suit) Object.assign(table, await Bun.file(suit + '.json').json());
  const looks = new Map(await Promise.all([...names].map(async name => { const m = table[name] ?? {}, tex = async (k: string) => (m.textures?.[k] ? sheet(home + 'tex/' + m.textures[k]) : null), [color, mask, decals] = await Promise.all(['color', 'mask', 'decals'].map(tex));
    return [name, { base: m.base ?? (m.textures ? [1, 1, 1] : [0.5, 0.2, 0.5]), rough: m.roughness ?? 0.6, metal: m.metallic ?? 0, coat: m.clearcoat ?? 0, alpha: m.opacity ?? 1, light: m.emissive && /head|drive/.test(name) ? m.emissive : null, color: made ? tile(name) ?? null : color!, mask: name === 'paint' && made ? made.mask : mask!, decals: name === 'paint' && made ? made.decals : decals! } satisfies Look] as const; })));
  const place = (i: number): { at: V; q: Quat } => { const n = nodes[i]!; if (n.parent < 0) return { at: n.translation, q: n.rotation }; const p = place(n.parent), t = turn(p.q, n.translation); return { at: [p.at[0] + t[0], p.at[1] + t[1], p.at[2] + t[2]], q: times(p.q, n.rotation) }; };
  const { primary, secondary, accent } = CAR_SPEC[of].works, paint = [hex(opt('primary', primary)), hex(opt('secondary', secondary)), hex(opt('accent', accent))];
  const people = args.includes('--dressed') ? clothed(of, nodes, mate, table, Number(opt('lod', '0')), paint) : undefined;
  return { id: of, people, rig: made ? actOf(of, made.hinges) : null, paint, pieces: nodes.map((n, i) => ({ node: n.name, ...place(i), parts: n.parts.map(p => ({ look: looks.get(p.material)!, pos: p.position, nrm: p.normal, uv: p.uv, col: p.color, index: p.index })) })) };
}

const pick = (s: Sheet, u: number, v: number): number => { const x = Math.min(s.w - 1, Math.floor((u - Math.floor(u)) * s.w)), y = Math.min(s.h - 1, Math.floor((v - Math.floor(v)) * s.h)); return (y * s.w + x) * 4; };
const KEY = norm([0.55, 0.8, -0.45]), sky = (n: V): V => { const t = n[1] * 0.5 + 0.5; return [0.16 + 0.34 * t, 0.15 + 0.4 * t, 0.14 + 0.5 * t]; };
function draw(model: Awaited<ReturnType<typeof load>>, moved: (name: string, q: Quat, at: V) => { q: Quat; at: V; stretch?: number } | null, cam: { pos: V; to: V; fov: number }, shift: V, rgb: Float32Array, depth: Float32Array) {
  const back = norm([cam.pos[0] - cam.to[0], cam.pos[1] - cam.to[1], cam.pos[2] - cam.to[2]]), right = norm(cross([0, 1, 0], back)), up = cross(back, right), f = h / 2 / Math.tan(cam.fov / 2);
  for (const glass of [false, true]) for (const piece of model.pieces) {
    if (hide.some(x => piece.node.startsWith(x))) continue; const now = moved(piece.node, piece.q, piece.at); if (!now) continue;
    for (const { look, pos, nrm, uv: plate, col: shades, index } of piece.parts) {
      if (look.alpha < 1 !== glass) continue; const n = pos.length / 3, room = (n + 2) * 3, S = new Float32Array(room), N = new Float32Array(room), P = new Float32Array(room);
      let uv = plate, col = shades;
      for (let i = 0; i < n; i++) {
        const t = (now.stretch ?? 1) > 0 ? now.stretch ?? 1 : 1, l = i * 3;
        const p = turn(now.q, [pos[l]!, pos[l + 1]! * t, pos[l + 2]!]), a = turn(now.q, [nrm[l]!, nrm[l + 1]! / t, nrm[l + 2]!]);
        if (now.stretch && now.stretch < 0) {
          const grow = (Math.floor(-now.stretch) - 1) * .0001, load = (-now.stretch % 1) * .125;
          const d = Math.hypot(pos[l + 1]!, pos[l + 2]!), f = .5 - now.q[1] ** 2 - now.q[2] ** 2;
          const ease = (x: number) => { x = Math.max(0, Math.min(1,x)); return x*x*(3-2*x); };
          const wall = ease((d - .34) / .19), h = CAR_SPEC[id].radius + grow + p[1] * (1 + grow * wall / Math.max(.01, d)) - load;
          const swell = load * wall * (1 - ease((h - .07) / .25)) * (.134 + .046 * Math.cos((p[2] * f * 2 + p[0] * 2 * (now.q[1] * now.q[3] - now.q[0] * now.q[2])) * 36 + d * 11));
          const v = turn(now.q, [Math.sign(pos[l]!) * swell, pos[l + 1]! * grow * wall / Math.max(.01,d), pos[l + 2]! * grow * wall / Math.max(.01,d)]);
          p[0] += v[0]; p[1] += v[1] - Math.min(0,h); p[2] += v[2];
          if (h < -.016) { a[0] = a[2] = 0; a[1] = -1; }
        }
        for (let k = 0; k < 3; k++) { P[i * 3 + k] = p[k]! += now.at[k]! + shift[k]!; N[i * 3 + k] = a[k]!; }
        const d: V = [p[0] - cam.pos[0], p[1] - cam.pos[1], p[2] - cam.pos[2]], z = -dot(d, back); S[i * 3] = w / 2 + f * dot(d, right) / z; S[i * 3 + 1] = h / 2 - f * dot(d, up) / z; S[i * 3 + 2] = z;
      }
      // A floor or a long sign can straddle the eye. Cutting it against the near plane keeps the view from the seat honest.
      for (let t = 0; t < index.length; t += 3) {
        const a = index[t]!, b = index[t + 1]!, c = index[t + 2]!;
        const za = S[a * 3 + 2]!, zb = S[b * 3 + 2]!, zc = S[c * 3 + 2]!;
        if (Math.min(za, zb, zc) >= .03) { triangle(a, b, c); continue; }
        if (!truck || Math.max(za, zb, zc) < .03) continue;
        if (plate && uv === plate) { uv = new Float32Array((n + 2) * 2); uv.set(plate); }
        if (shades && col === shades) { col = new Uint8Array((n + 2) * 4); col.set(shades); }
        const edge = [a, b, c], polygon: number[] = []; let extra = n;
        for (let j = 0; j < 3; j++) {
          const x = edge[j]!, y = edge[(j + 1) % 3]!, z = S[x * 3 + 2]!, w0 = S[y * 3 + 2]!;
          if (z >= .03) polygon.push(x);
          if ((z >= .03) === (w0 >= .03)) continue;
          const f0 = (.03 - z) / (w0 - z);
          const split = (A: Float32Array | Uint8Array, step: number) => {
            for (let k = 0; k < step; k++) A[extra * step + k] = A[x * step + k]! * (1 - f0) + A[y * step + k]! * f0;
          };
          split(P, 3); split(N, 3); if (uv) split(uv, 2); if (col) split(col, 4);
          const i = extra * 3, d: V = [P[i]! - cam.pos[0], P[i + 1]! - cam.pos[1], P[i + 2]! - cam.pos[2]];
          S[i] = w / 2 + f * dot(d, right) / .03; S[i + 1] = h / 2 - f * dot(d, up) / .03; S[i + 2] = .03;
          polygon.push(extra++);
        }
        for (let j = 1; j + 1 < polygon.length; j++) triangle(polygon[0]!, polygon[j]!, polygon[j + 1]!);
      }
      function triangle(a: number, b: number, c: number) {
        const za = S[a * 3 + 2]!, zb = S[b * 3 + 2]!, zc = S[c * 3 + 2]!;
        const ax = S[a * 3]!, ay = S[a * 3 + 1]!, bx = S[b * 3]!, by = S[b * 3 + 1]!, cx = S[c * 3]!, cy = S[c * 3 + 1]!, area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(area) < 1e-6) return;
        const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy)));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const px = x + 0.5, py = y + 0.5, v0 = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / area, v1 = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / area, v2 = 1 - v0 - v1; if (v0 < 0 || v1 < 0 || v2 < 0) continue;
          const iz = v0 / za + v1 / zb + v2 / zc, z = 1 / iz, o = y * w + x; if (z >= depth[o]!) continue; const i = v0 / za * z, j = v1 / zb * z, k = v2 / zc * z;
          const at = (A: ArrayLike<number>, s: number, q: number) => A[a * s + q]! * i + A[b * s + q]! * j + A[c * s + q]! * k; let base: V = [...look.base];
          if (uv) { const u = at(uv, 2, 0), v = at(uv, 2, 1); if (look.color) { const s = look.color, e = pick(s, u, v); if (s.px[e + 3]! < 100 && look.alpha === 1 && look.color) { /* cut out */ } for (let q = 0; q < 3; q++) base[q]! *= linear(s.px[e + q]! / 255); }
            if (look.mask) { const s = look.mask, e = pick(s, u, v); base = [0, 1, 2].map(q => [0, 1, 2].reduce((sum, m) => sum + s.px[e + m]! / 255 * model.paint[m]![q]!, 0)) as V; } else if (look.decals) base = [...model.paint[0]!];
            if (look.decals) { const s = look.decals, e = pick(s, u, v), al = s.px[e + 3]! / 255; for (let q = 0; q < 3; q++) base[q] = base[q]! * (1 - al) + linear(s.px[e + q]! / 255) * al; } }
          let nn = norm([at(N, 3, 0), at(N, 3, 1), at(N, 3, 2)]); const eye = norm([cam.pos[0] - at(P, 3, 0), cam.pos[1] - at(P, 3, 1), cam.pos[2] - at(P, 3, 2)]); if (dot(nn, eye) < 0) nn = [-nn[0], -nn[1], -nn[2]];
          const ao = col ? at(col, 4, 0) / 255 : 1, l = Math.max(0, dot(nn, KEY)), half = norm([KEY[0] + eye[0], KEY[1] + eye[1], KEY[2] + eye[2]]), amb = sky(nn), gl = Math.max(0, dot(nn, half)) ** (2 + 180 * (1 - look.rough) ** 2) * (0.05 + (1 - look.rough)), rv: V = [2 * dot(nn, eye) * nn[0] - eye[0], 2 * dot(nn, eye) * nn[1] - eye[1], 2 * dot(nn, eye) * nn[2] - eye[2]], refl = sky(rv), fr = 0.04 + 0.96 * (1 - Math.max(0, dot(nn, eye))) ** 5, shine = Math.max(look.coat, 1 - look.rough) * fr;
          for (let q = 0; q < 3; q++) { const lit = base[q]! * (1 - 0.75 * look.metal) * (amb[q]! + 1.9 * l) * ao + (look.metal * base[q]! * 1.3 + shine) * refl[q]! * ao + gl * 0.9 * (look.metal ? base[q]! : 1) + (look.light?.[q] ?? 0) * 0.5; rgb[o * 3 + q] = glass ? rgb[o * 3 + q]! * (1 - look.alpha) + (lit * look.alpha + refl[q]! * fr) : lit; }
          if (!glass) depth[o] = z;
        }
      }
    }
  }
}

const model = await load(id, lod), other = opt('beside') ? await load(opt('beside') as CarId, lod) : null, spec = CAR_SPEC[id], [sx, , sz] = spec.size, top = spec.top ?? spec.size[1], mid = Number(opt('aim', String(top * .46))), far = Math.hypot(sx, top, sz) * (other ? 1.5 : 1.12), wheels = ['FL', 'FR', 'RL', 'RR'], aside = other ? sx / 2 + CAR_SPEC[other.id].size[0] / 2 + 0.5 : 0, act = model.rig ?? actOf(id);
if (other?.rig) {
  const car = vehicleState();
  for (const w of car.wheels) { w.contact = true; w.load = 16400; }
  other.rig.update({ car, events: [], dt: 0, time: 0, push: [0, 0, 0], parked, inside: false });
}
const camera = (v: string): { pos: V; to: V; fov: number } => {
  if (v === 'seat') return { pos: [spec.eye[0], spec.eye[1], spec.eye[2]], to: [spec.eye[0], spec.eye[1] - (spec.gaze ?? 1.15) / 20 - 0.1, spec.eye[2] - 1], fov: 1.15 };
  const [yaw, high, dist, fov, up = mid, aft = 0, right = 0] = ({ three: [32, 14, 1, 34], side: [90, 3, 1, 32], front: [0, 5, 0.95, 32], rear: [180, 5, 0.95, 32], below: [90, -88, 1.05, 32], top: [90, 88, 1.05, 32], low: [28, -2, 1, 34], back: [212, 16, 1, 34] } as Record<string, number[]>)[v] ?? v.split(':').map(Number), a = yaw! * Math.PI / 180, e = high! * Math.PI / 180, r = v.includes(':') ? dist! : far * dist! / Math.tan(fov! * Math.PI / 360) * 0.4;
  const to: V = [aside / 2 + right, up, aft]; return { to, pos: [to[0] + Math.sin(a) * Math.cos(e) * r, Math.max(v === 'below' || v.includes(':') ? -100 : .05, to[1] + Math.sin(e) * r), to[2] - Math.cos(a) * Math.cos(e) * r], fov: fov! * Math.PI / 180 };
};
const cols = Math.min(3, views.length), lines = Math.ceil(views.length / cols) * rows.length, sheetOut = new Uint8Array(cols * w * lines * h * 3);
const chosen = truck?.body.paint && !['primary', 'secondary', 'accent'].some(k => opt(k)) ? truck.body.paint.map(hex) : model.paint;
rows.forEach((shed, r) => {
  let held: ReturnType<typeof vehicleState>['shed'], heldAt = 0;
  views.forEach((v, i) => {
    const test = position(id, gallery ? poses[i]! : opt('pose'));
    model.paint = test.paint ? test.paint.map(hex) : chosen;
    const steer = test.steer ?? angle('steer'), travel = test.travel ?? angle('travel'), time = test.time ?? angle('time'), lift = test.lift ?? angle('lift');
    const car = vehicleState(); car.shed = shed as never; for (const o of car.wheels) { o.contact = true; o.travel = car.wheels.indexOf(o) < 2 ? travel : Number(opt('back-travel', String(travel))); if (test.back !== undefined && car.wheels.indexOf(o) >= 2) o.travel = test.back; o.spin = test.spin ?? spin;
      if (truck) {
        o.load = Number(opt('load', String((test.air ?? 0) > 0 ? 0 : (test.push?.[1] ?? 0) > 20 ? 78000 : 16400)));
        o.contact = !!o.load; o.spinRate = (test.speed ?? angle('speed')) / CAR_SPEC[id].radius;
      } } car.wheels[0].steer = car.wheels[1].steer = steer; car.handwheel = steer * 11.5; car.wheels[2].steer = car.wheels[3].steer = test.rear ?? Number(opt('rear', '0'));
    car.quat = times(axis(1, 0, 0, test.pitch ?? angle('pitch')), axis(0, 0, 1, test.roll ?? angle('roll')));
    car.throttle = test.throttle ?? angle('throttle'); car.speed = test.speed ?? angle('speed'); car.rpm = angle('rpm'); car.airTime = test.air ?? angle('air'); car.pos[1] = lift;
    if (test.trick) car.shed = held ?? [test.trick * .25, test.trick, 0, 0];
    const moment: Moment = { mate, standing, car, events: [], dt: 1 / 60, time: 0, push: test.push ?? [0, 0, 0], parked, inside: v === 'seat', pillion: args.includes('--pillion') }; if (test.hit) moment.events = [{ type: 'impact', kind: -1, speed: test.hit, pos: car.pos, normal: [0, 1, 0] }];
    if (!i || gallery) {
      if (gallery) act?.reset?.();
      if (act) for (let t = 0; t <= time; t += 1 / 60) {
        if (test.trick) {
          const s = car.shed!;
          s[1] = t / time * test.trick;
          if (truck?.body.jet) { s[2] = Math.min(1, .6 + 3 * s[1]); s[3] = s[1] * .25; s[0] = 1 - s[3]; }
        }
        heldAt = t; act.update({ ...moment, time: t });
      }
      if (!gallery && test.trick) held = car.shed;
    } else if (act && (views[i - 1] === 'seat') !== moment.inside) act.update({ ...moment, dt: 0, time: heldAt });
    const moved = (name: string, q: Quat, at: V) => { const own = act?.pose(name, q, at); if (own !== undefined) return own; const k = wheels.indexOf(name.slice(-2)); if (k >= 0 && /^(wheel|caliper)_/.test(name)) return { at: [at[0], at[1] + car.wheels[k]!.travel, at[2]] as V, q: name[0] === 'w' ? times(axis(0, 1, 0, car.wheels[k]!.steer), axis(1, 0, 0, -spin)) : axis(0, 1, 0, car.wheels[k]!.steer) }; return name === 'steering_wheel' ? { q: times(q, axis(0, 0, 1, steer * 6)), at } : { q, at }; };
    const cam = camera(v), rgb = new Float32Array(w * h * 3), depth = new Float32Array(w * h).fill(Infinity), back = norm([cam.pos[0] - cam.to[0], cam.pos[1] - cam.to[1], cam.pos[2] - cam.to[2]]), right = norm(cross([0, 1, 0], back)), up = cross(back, right), f = h / 2 / Math.tan(cam.fov / 2);
    // the ground: squares of half a metre
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * w + x, a = (x + 0.5 - w / 2) / f, b = (h / 2 - y - 0.5) / f, d: V = [right[0] * a + up[0] * b - back[0], right[1] * a + up[1] * b - back[1], right[2] * a + up[2] * b - back[2]], t = d[1] < -1e-4 ? -cam.pos[1] / d[1] : Infinity, gx = cam.pos[0] + d[0] * t, gz = cam.pos[2] + d[2] * t, on = t > 0 && t < 60, sq = on && ((Math.floor(gx * 2) + Math.floor(gz * 2)) & 1), under = on && Math.abs(gx) < sx / 2 && Math.abs(gz) < sz / 2 ? 0.45 : 1; for (let q = 0; q < 3; q++) rgb[o * 3 + q] = on ? (sq ? 0.2 : 0.24) * under : 0.42 + 0.1 * b + 0.03 * q; depth[o] = on ? t : Infinity; }
    const placed = (name: string, q: Quat, at: V) => {
      const p = moved(name, q, at);
      return p && v !== 'seat' ? { ...p, q: times(car.quat, p.q), at: turn(car.quat, p.at) } : p;
    }, shift: V = [0, v === 'seat' ? 0 : lift, 0];
    draw(model, placed, cam, shift, rgb, depth);
    if (model.people && !parked) {
      const cloth = model.people(name => { const n = model.pieces.find(p => p.node === name)!; return placed(name, n.q, n.at); }, args.includes('--pillion') ? 2 : 1);
      const fabric = ({ dye, pos, nrm, col, index }: Cloth) => ({ look: { base: dye, rough: 0.85, metal: 0, coat: 0, alpha: 1, light: null, color: null, mask: null, decals: null }, pos, nrm, uv: null, col, index });
      draw({ ...model, pieces: [{ node: 'people', at: [0, 0, 0], q: [0, 0, 0, 1], parts: cloth.map(fabric) }] }, (_name, q, at) => ({ q, at }), cam, shift, rgb, depth);
    }
    if (other) draw(other, (name, q, at) => {
      const p = other.rig?.pose(name, q, at);
      return p === undefined ? { q, at } : p;
    }, cam, [aside, 0, 0], rgb, depth);
    const ox = i % cols * w, oy = (r * Math.ceil(views.length / cols) + Math.floor(i / cols)) * h; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let q = 0; q < 3; q++) { const c = rgb[(y * w + x) * 3 + q]!, m = c / (1 + 0.35 * c) * 1.12; sheetOut[((oy + y) * cols * w + ox + x) * 3 + q] = Math.min(255, 255 * Math.max(0, m) ** (1 / 2.2)); }
  });
});
const run = Bun.spawn(['magick', '-size', `${cols * w}x${lines * h}`, '-depth', '8', 'RGB:-', '-resize', '50%', '-quality', '88', out], { stdin: 'pipe', stderr: 'inherit' }); run.stdin.write(sheetOut); run.stdin.end(); if (await run.exited) throw new Error('magick could not write ' + out);
console.log(out, `${cols * W}x${lines * H}`, model.pieces.reduce((n, p) => n + p.parts.reduce((m, q) => m + q.index.length / 3, 0), 0), 'triangles');
process.exit(0);
