/** A body maker can run this on one file before it is in the catalogue. No renderer, network or card. */
import { readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { brotliCompressSync } from 'node:zlib';
import { BodyKit, type Body, type Monster, type V, type Steps, type Hinge } from '../src/gfx/monsters/body.ts';
import { tile } from '../src/gfx/monsters/surface.ts';
import { Signs } from '../src/gfx/monsters/sign.ts';
import { assemble } from '../src/gfx/monsters/coach.ts';
import { add, cross, sub } from '../src/gfx/monsters/kit.ts';
import { vehicleState } from '../src/game/pose.ts';
import { rotate } from '../src/gfx/mat.ts';
import { act, axleZ } from '../src/gfx/monsters/rig.ts';
import type { Node } from '../src/gfx/glb.ts';
import { bodyKey, prizeScale, prizeTravel, MATADOR, monster, MONSTER_SPEC, onPrize, TRAVEL } from '../src/shared/monsters.ts';

export const home = 'src/gfx/monsters/bodies/';
const pathOf = (file: string) => resolve(file.includes('/') ? file : home + file.replace(/\.ts$/, '') + '.ts');
export async function readBody(file: string) {
  const path = pathOf(file), body = (await import(path)).default as Body;
  if (!body || typeof body.draw !== 'function' || !bodyKey(body.id) || body.id !== basename(path, '.ts')
    || !body.name?.trim() || !Array.isArray(body.frames) || !body.frames.length || !body.frames.every(monster)) {
    throw Error('Export one body with id matching the filename, name, frames and draw(k).');
  }
  return body;
}
export function packed(file: string) {
  const source = readFileSync(pathOf(file), 'utf8');
  // Charge each jet truck the whole engine, even when two share one drawing.
  const engine = /from ['"]\.\.\/jet\.ts['"]/.test(source) ? brotliCompressSync(readFileSync(home + '../jet.ts')).byteLength : 0;
  return brotliCompressSync(source).byteLength + engine;
}
// Curved wings, brush tufts and the turbine trade a tighter size limit for more triangles.
const sculpture = new Map([['paws', 14000], ['numbernine', 20000], ['crocula', 20000], ['matador', 16000]]);
type Tri = [V, V, V];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function pierce([a, b, c]: Tri, eye: V, ray: V) {
  const e = sub(b, a), f = sub(c, a), x = cross(ray, f), d = dot(x, e);
  if (Math.abs(d) < 1e-10) return Infinity;
  const r = sub(eye, a), u = dot(r, x) / d, q = cross(r, e), v = dot(ray, q) / d;
  if (u < -1e-7 || v < -1e-7 || u + v > 1.0000001) return Infinity;
  const t = dot(f, q) / d;
  return t > 0 ? t : Infinity;
}
/** Clip a triangle against a slab. Testing whole faces matters for wide floors and windscreens. */
function cut(points: V[], dim: number, limit: number, keep: number) {
  const out: V[] = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length], yes = (a[dim] - limit) * keep >= 0;
    if (yes) out.push(a);
    if (yes !== ((b[dim] - limit) * keep >= 0)) out.push(add(a, sub(b, a), (limit - a[dim]) / (b[dim] - a[dim])));
  }
  return out;
}
function inside(points: V[], lo: V, hi: V) {
  for (let j = 0; j < 3 && points.length; j++) points = cut(cut(points, j, lo[j], 1), j, hi[j], -1);
  return points.length > 0;
}
function wheels(id: Monster | 'moonster') {
  const { radius: r, track, tyre } = id === 'moonster' ? MATADOR : MONSTER_SPEC[id];
  const { beam, bump, droop, lock, rear } = id === 'moonster' ? prizeTravel : TRAVEL[id], all = [];
  for (let i = 0; i < (beam ? 3 : 2); i++) for (const s of [-1, 1]) {
    const limit = i === 0 ? lock : rear, n = Math.ceil(limit / .015);
    // Inflate by the full arc between a checked angle and its halfway point. The cylinder encloses both shoulder and lugs.
    const width = tyre + .02 + (id === 'moonster' ? .04 : 0); // spread at the foot, plus a chain on the garage car
    const arc = Math.hypot(r + .021, width) * limit / n;
    const w = width + arc, radius = r + .021 + arc, end = beam && i ? .19 : 0;
    const lo = r - droop - end, hi = r + bump + end;
    const angles = Array.from({ length: n + 1 }, (_, j) => {
      const a = limit * (2 * j / n - 1); return { a, c: Math.cos(a), s: Math.sin(a) };
    });
    all.push({ hub: i === 0 ? s : 0, x: track / 2 * s, z: id === 'moonster' ? MATADOR.wheelbase * (i ? .5 : -.5) : axleZ(id, i), w, lo, hi, radius, angles });
  }
  return all;
}
/** Closest approach of every edge to the vertical interval swept by the centre of the tyre, in the plane of the wheel. */
function touches(poly: V[], lo: number, hi: number, radius: number) {
  let left = false, right = false;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], y = p[1], z = p[2], dy = q[1] - y, dz = q[2] - z;
    if (z * q[2] <= 0) {
      const v = y + dy * (-z / (dz || 1));
      if (v >= lo && v <= hi) return true;
      if (v < lo) left = true; else right = true;
    }
    if (Math.abs(z) < radius && y >= lo && y <= hi) return true;
    for (const h of [hi, lo]) {
      const t = Math.max(0, Math.min(1, ((h - y) * dy - z * dz) / (dy * dy + dz * dz || 1)));
      if ((y + t * dy - h) ** 2 + (z + t * dz) ** 2 < radius * radius) return true;
    }
  }
  return left && right;
}

function sound(steps?: Steps) {
  if (!steps) return;
  if (!steps.length || steps.length > 48) throw Error('Give a sound between one and 48 steps.');
  for (const [at, length, a, b, amount, voice] of steps) {
    if (![at, length, a, b, amount].every(Number.isFinite) || at < 0 || length <= 0 || at + length > 4 || Math.min(a, b) < 12
      || Math.max(a, b) > 9000 || amount < 0 || amount > 1 || !['horn', 'sine', 'whine', 'noise', 'clack', 'ring', 'thump'].includes(voice)) {
      throw Error('Check step ' + [at, length, a, b, amount, voice] + '. Use 0–4 seconds, 12–9000 Hz and 0–1 gain.');
    }
  }
}
function turn(t: Tri, { spec, axis, pin }: Hinge, f: number) {
  const max = spec.limit ?? 1, theta = spec.motor || spec.spin ? Math.PI * f : f < 0 ? (spec.low ?? -max) * -f : max * f;
  const c = Math.cos(theta), s = Math.sin(theta);
  return t.map(a => {
    const r = sub(a, pin);
    return add(add(add(pin, r, c), cross(axis, r), s), axis, dot(axis, r) * (1 - c));
  }) as Tri;
}
// Sight lines in the driver's own view. A hinge is drawn around its pin and a suspension
// link along local Y, so measuring the raw vertex buffers would miss whole panels.
function windscreen(id: Monster | 'moonster', nodes: Node[], hinges: Hinge[]) {
  const rig = act(id, hinges)!, eye = (id === 'moonster' ? MATADOR : MONSTER_SPEC[id]).eye;
  rig.update({ car: vehicleState(), time: 0, dt: 0, events: [], push: [0, 0, 0], inside: true, parked: false });
  const rays: { yaw: number; pitch: number; d: V; blocked?: string }[] = [];
  const aim = (yaw: number, pitch: number) => rays.push({ yaw, pitch, d: [Math.tan(yaw * Math.PI / 180), Math.tan(pitch * Math.PI / 180), -1] });
  for (let yaw = -40; yaw <= 40; yaw += 2.5) for (let pitch = -10; pitch <= 6; pitch += 2) aim(yaw, pitch);
  const count = rays.length;
  for (const pitch of [0, -3]) for (let yaw = -25; yaw <= 25; yaw++) aim(yaw, pitch);
  for (const node of nodes) {
    if (node.name.startsWith('crew_')) continue;
    const pose = rig.pose(node.name, node.rotation, node.translation);
    if (pose === null) continue;
    const { q, at, stretch } = pose ?? { q: node.rotation, at: node.translation };
    for (const { material, position, index } of node.parts) {
      if (material === 'glass') continue;
      const v: V[] = [];
      for (let i = 0; i < position.length; i += 3) {
        const p: V = [position[i], position[i + 1], position[i + 2]];
        if (stretch && stretch > 0) p[1] *= stretch;
        v.push(add(at, rotate(q, p)));
      }
      for (let i = 0; i < index.length; i += 3) {
        const a = v[index[i]], b = v[index[i + 1]], c = v[index[i + 2]];
        // Reject faces outside the grid, then skip rays that miss the face's width at either depth.
        const depth = eye[2] - Math.min(a[2], b[2], c[2]);
        if (depth < .03 || Math.max(a[1], b[1], c[1]) < eye[1] - .18 * depth || Math.min(a[1], b[1], c[1]) > eye[1] + .11 * depth) continue;
        const lo = Math.min(a[0], b[0], c[0]), hi = Math.max(a[0], b[0], c[0]);
        const near = Math.max(0, eye[2] - Math.max(a[2], b[2], c[2]));
        if (lo > eye[0] + .84 * depth || hi < eye[0] - .84 * depth) continue;
        for (const ray of rays) {
          if (ray.blocked) continue;
          const x = ray.d[0];
          if (lo > eye[0] + x * (x > 0 ? depth : near) || hi < eye[0] + x * (x > 0 ? near : depth)) continue;
          if (pierce([a, b, c], eye, ray.d) < Infinity) ray.blocked = node.name + '/' + material;
        }
      }
    }
  }
  const clear = rays.slice(0, count).filter(r => !r.blocked).length / count;
  const stop = rays.slice(count).filter(r => r.blocked).sort((a, b) => Math.abs(a.yaw) - Math.abs(b.yaw))[0];
  return { clear, stop };
}

export function checkShell(id: Monster | 'moonster', lod: number, body: Body, sheet?: Signs) {
  const start = performance.now(), built = assemble(id, lod, body, sheet), ms = performance.now() - start;
  const { nodes, panels, hinges, table, signs } = built;
  const prize = id === 'moonster', k = new BodyKit(prize ? 'stilts' : id, lod), scale = prize ? prizeScale : 1;
  const pins = prize ? k.pins.map(onPrize) : k.pins, tyres = wheels(id), spec = prize ? MATADOR : k.spec, eye = spec.eye;
  const travel = prize ? prizeTravel : TRAVEL[id];
  const away: V = [eye[0] - .224 * scale, (k.floor + .239) * scale, eye[2] - .477 * scale];
  const near: V = [eye[0] + .224 * scale, eye[1] + .181 * scale, eye[2] + .186 * scale];
  // Also keep the middle clear as each moving part travels between its stops.
  const sweepRays: V[] = [];
  for (const x of [-.165, 0, .165]) for (const y of [-.093, 0, .065]) sweepRays.push([x, y, -1]);
  const names = new Set<string>(), lamps = new Set<string>(), marks = new Set<number>();
  let triangles = 0, corners = 0;
  const fail = (why: string): never => { throw Error(body.id + '/' + id + ' LOD ' + lod + ' — ' + why); };
  if (body.jet && !prize && id !== 'stilts') fail('The jet needs Stilts.');
  if (nodes.length > 128) fail(nodes.length + ' parts. Limit is 128 including the frame.');
  if (Object.keys(table).length > 40) fail('Use fewer than 41 finishes across the whole truck.');
  for (const node of nodes) {
    if (names.has(node.name)) fail('Duplicate part ' + node.name);
    names.add(node.name);
  }
  if (hinges.length > 72) fail('Leave room for the suspension and engine. Use at most 72 moving and hidden parts.');
  sound(body.horn);
  for (const v of [3, 6, 10, 16, 26, 40]) { sound(body.bend?.(v)); sound(body.landing?.(v)); }
  if (body.paint && (body.paint.length !== 3 || body.paint.some(c => !/^#[0-9a-f]{6}$/i.test(c)))) fail('The three works colours need six hex digits each.');
  for (const h of hinges) {
    if (h.spec.exhaust && !body.jet) fail('A flame needs a jet.');
    sound(h.spec.stop); sound(h.spec.off);
    if (h.spec.frontHub !== undefined && (h.spec.parent || Math.abs(h.spec.frontHub) !== 1)) fail('Put frontHub on the outermost hinge. Use -1 or 1.');
    for (const key of [h.spec.parent, h.spec.show]) {
      if (key && !hinges.slice(0, hinges.indexOf(h)).some(p => p.name === 'spring_' + key)) fail(h.name + ' needs ' + key + ' to be drawn first.');
    }
    if (!Number.isInteger(h.spec.hit ?? 1) || (h.spec.hit ?? 1) < 1 || (h.spec.low ?? 0) > 0 || (h.spec.duration ?? 1) <= 0) fail('Invalid stop, timing or knock number on ' + h.name);
    if (!h.pin.every(Number.isFinite) || Math.hypot(...h.axis) < .99 || Object.values(h.spec).flat().some(x => typeof x === 'number' && !Number.isFinite(x))) fail('Invalid hinge ' + h.name);
    if ((h.spec.limit ?? 1) <= 0 || (h.spec.limit ?? 1) > Math.PI || (h.spec.hang ?? 1) <= 0 || (h.spec.lose ?? 1) <= 0) fail('Use a positive angle up to pi and positive impact speeds on ' + h.name);
    if ((h.spec.hz ?? 2) > 9 || (h.spec.hz ?? 2) <= 0 || (h.spec.damping ?? .3) <= 0 || (h.spec.damping ?? .3) > 1) fail('Keep ' + h.name + ' within 0–9 Hz and 0–1 damping.');
  }
  if (!signs.numbered || !panels.some(n => n.parts.some(p => p.material === 'paint'))) fail('Add a start number with k.number.');
  const { clear, stop } = windscreen(id, nodes, hinges);
  // The existing terraced house has a deep window with a gatepost either side. Keep its present opening.
  const house = body.id === 'movinghouse';
  if (stop && (!house || Math.abs(stop.yaw) <= 12)) fail('Blocks the road at ' + stop.yaw + '° across, ' + (stop.pitch ? '3° down' : 'on the horizon') + '. ' + stop.blocked);
  if (clear < (house ? .24 : .55)) fail('Blocks the road. Only ' + (100 * clear).toFixed(1) + '% of the windscreen is clear.');
  type Panel = { name: string; fixed: boolean; flame: boolean; hub?: number; sight?: V };
  function verify(t: Tri, material: string, home: boolean, { name, fixed, flame, hub, sight }: Panel) {
    const [a, b, c] = t;
    const minY = Math.min(a[1], b[1], c[1]), minZ = Math.min(a[2], b[2], c[2]), maxZ = Math.max(a[2], b[2], c[2]);
    const at = () => name + '/' + material + ' near ' + a.map(x => x.toFixed(3)).join(', ');
    if (home) {
      if (Math.hypot(...cross(sub(b, a), sub(c, a))) < 1e-10) fail('Collapsed triangle in ' + at());
      if (Math.max(...t.map(p => Math.abs(p[0]))) > spec.size[0] / 2 + .001 || Math.max(a[1], b[1], c[1]) > spec.top! + .001
        || minZ < (k.front - .75) * scale || maxZ > (k.tail + .75) * scale + (flame ? 4.5 : 0)) fail('Outside the body limits in ' + at());
      if (fixed && minY < k.floor * scale + .035) for (let i = 0; i < pins.length; i++) {
        const d = pierce(t, add(pins[i], [0, -.035, 0]), [0, 1, 0]);
        if (Math.abs(d - .035) < .012) marks.add(i);
      }
      if (material.startsWith('lamp_')) lamps.add(material + (a[0] < 0 ? '-' : '+'));
    }
    if (hub && t.some(p => hub * p[0] < .45)) fail('Keep the part riding on the hub clear of the seat. ' + at());
    if (minZ < near[2] && maxZ > away[2] && minY < near[1] && inside(t, away, near)) fail('In the driving seat. ' + at());
    if (prize && minZ < near[2] && maxZ > away[2] && minY < near[1]
      && inside(t, [-near[0], away[1], away[2]], [-away[0], near[1], near[2]])) fail('In the second seat. ' + at());
    if (!home && sight && minZ < sight[2] && material !== 'glass' && minY < sight[1] + .34 && Math.max(a[1], b[1], c[1]) > sight[1] - .4) {
      for (const ray of sweepRays) if (pierce(t, sight, ray) < Infinity) fail('Blocks the road on sight line ' + ray + '. ' + at());
    }
    for (const w of tyres) {
      // A brush on a hub sees the same tyre at every height. The other tyres can move independently.
      const hi = w.hi + (hub && hub !== w.hub ? travel.bump + travel.droop : 0);
      if (minY > hi + w.radius || minZ > w.z + 1.1 || maxZ < w.z - 1.1) continue;
      if (t.every(p => Math.abs(p[0] - w.x) > 1.05) && (a[0] - w.x) * (b[0] - w.x) >= 0 && (a[0] - w.x) * (c[0] - w.x) >= 0) continue;
      for (const { a: yaw, c: co, s } of w.angles) {
        const p = t.map(([x, y, z]): V => [(x - w.x) * co - (z - w.z) * s, y, (z - w.z) * co + (x - w.x) * s]);
        const clipped = cut(cut(p, 0, w.w, -1), 0, -w.w, 1);
        if (clipped.length && touches(clipped, w.lo, hi, w.radius)) fail('Touches a tyre at z=' + w.z.toFixed(2) + ', lock ' + Math.round(yaw * 57.3) + '°. ' + at());
      }
    }
  }
  for (const node of panels) {
    const chain: Hinge[] = [];
    for (let h = hinges.find(h => h.name === node.name); h; ) {
      chain.push(h); const key: string | undefined = h.spec.parent;
      h = key ? hinges.find(p => p.name === 'spring_' + key) : undefined;
    }
    const hub = chain.at(-1)?.spec.frontHub, spec = chain[0]?.spec;
    const fixed = !spec || Object.keys(spec).every(key => key === 'seatOffset' || key === 'outside');
    const sight = chain.reduce((p, h) => h.spec.seatOffset ? sub(p, h.spec.seatOffset) : p, eye);
    const panel = { name: node.name, fixed, hub, flame: !!spec?.exhaust, sight: spec?.outside ? undefined : sight };
    for (const p of node.parts) {
      const N = p.position.length / 3;
      if (!N || !p.index.length || p.index.length % 3 || p.index.some(i => i >= N) || !p.position.every(Number.isFinite)
        || !p.normal.every(Number.isFinite) || !p.uv?.every(Number.isFinite)) fail('Bad buffers in ' + node.name + ' ' + p.material);
      corners += N; triangles += p.index.length / 3;
      const v: V[] = [], keys: string[] = [], edges = new Map<string, { first: number; count: number }>();
      // A closed solid can still face inwards. Keep the signed volume of each connected piece,
      // so a big bonnet can't hide a little inside-out badge in the same colour.
      const parent: number[] = [], volume: number[] = [];
      const root = (i: number): number => {
        while (parent[i] !== i) i = parent[i] = parent[parent[i]];
        return i;
      };
      for (let i = 0; i < p.position.length; i += 3) {
        if (Math.abs(1 - Math.hypot(p.normal[i], p.normal[i + 1], p.normal[i + 2])) > .005) fail('Bad normal on ' + p.material);
        const a: V = [p.position[i], p.position[i + 1], p.position[i + 2]];
        v.push(add(a, node.translation)); keys.push(a.map(x => Math.round(x * 1e6)).join(','));
      }
      for (let i = 0; i < p.index.length; i += 3) {
        let piece = i / 3;
        parent.push(piece); volume.push(0);
        for (let j = 0; j < 3; j++) {
          const a = keys[p.index[i + j]], b = keys[p.index[i + (j + 1) % 3]], key = a < b ? a + '/' + b : b + '/' + a;
          const edge = edges.get(key), order = a < b ? 1 : -1;
          if (!edge) { edges.set(key, { first: piece, count: order }); continue; }
          edge.count += order;
          const other = root(edge.first);
          if (piece !== other) {
            const older = Math.min(piece, other), newer = Math.max(piece, other);
            parent[newer] = older; volume[older] += volume[newer]; piece = older;
          }
        }
        const t: Tri = [v[p.index[i]], v[p.index[i + 1]], v[p.index[i + 2]]];
        volume[piece] += dot(t[0], cross(t[1], t[2]));
        verify(t, p.material, true, panel);
        const sweep = (points: Tri, depth: number) => {
          if (depth === chain.length) { if (depth) verify(points, p.material, false, panel); return; }
          const h = chain[depth], spec = h.spec, { hop } = spec;
          const rotates = !spec.show && (spec.force || spec.wind || spec.throttle || spec.move || spec.flutter || spec.hang || spec.rear || spec.horn || spec.spin || spec.motor);
          // A horn can move the pin itself. The spring lags behind, so test the stops again halfway and all the way up.
          for (const f of !rotates ? [0] : chain.length === 1 ? [-1, -.5, 0, .5, 1] : [-1, 0, 1]) {
            const pose = f ? turn(points, h, f) : points;
            sweep(pose, depth + 1);
            if (hop) for (const u of [.5, 1]) sweep(pose.map(a => add(a, hop, u)) as Tri, depth + 1);
          }
        };
        if (chain.length) sweep(t, 0);
      }
      for (const [edge, { count }] of edges) if (count) fail('Open edge or reversed face in ' + node.name + '/' + p.material + ' at ' + edge);
      for (let i = 0; i < volume.length; i++) if (parent[i] === i && volume[i] < 0) {
        fail('Inside out in ' + node.name + '/' + p.material + ' at ' + keys[p.index[i * 3]] + '. Reverse the points in every ring.');
      }
    }
  }
  for (let i = 0; i < pins.length; i++) if (!marks.has(i)) fail('Missed pin at ' + pins[i].join(', ') + '. Try k.deck().');
  for (const m of ['lamp_head', 'lamp_tail', 'lamp_brake']) for (const side of ['-', '+']) if (!lamps.has(m + side)) fail('Missing ' + m + ' on ' + (side === '-' ? 'left' : 'right') + '.');
  const budget = sculpture.has(body.id) ? [45000, 16000, 4500] : [29000, 12200, 3900];
  if (triangles > budget[lod] || corners > [39000, 18300, 6500][lod]) fail(corners + ' corners, ' + triangles + ' triangles in the body. Simplify with k.pick().');
  const count = (nodes: Node[]) => nodes.reduce((n, q) => n + q.parts.reduce((m, p) => m + p.index.length / 3, 0), 0);
  return { id, lod, ms, clear, triangles, corners, whole: count(nodes), parts: nodes.length, materials: Object.keys(table).length, finishes: Object.keys(table), hinges: hinges.map(h => h.name), keys: JSON.stringify(hinges) };
}
export function checkBody(body: Body, bytes: number) {
  const budget = sculpture.get(body.id) ?? 30000;
  if (bytes > budget) throw Error(body.id + ' weighs ' + bytes + ' bytes packed. Limit is ' + budget + '.');
  return body.frames.flatMap(id => {
    // The three distances share their print and the same forty material slots. Check the actual packing order.
    const sheet = new Signs(), row = [1, 2, 0].map(lod => checkShell(id, lod, body, sheet)).sort((a, b) => a.lod - b.lod);
    const finishes = new Set(row.flatMap(r => r.finishes));
    if (new Set([...finishes].map(tile).filter(Boolean)).size > 8) throw Error(body.id + ' uses more than 8 textures between the three distances.');
    if (finishes.size > 40) throw Error(body.id + ' uses more than 40 materials between the three distances.');
    sheet.print();
    for (const i of [1, 2]) {
      if (row[i].triangles >= row[i - 1].triangles) throw Error(body.id + ' needs a simpler shape at distance ' + i);
      if (row[i].keys !== row[0].keys) throw Error(body.id + ' needs the same hinges, positions and settings in the same order at all distances.');
    }
    return row;
  });
}
if (import.meta.main) for (const arg of Bun.argv.slice(2)) {
  const body = await readBody(arg), bytes = packed(arg), rows = checkBody(body, bytes);
  if (body.id === 'matador') {
    const sheet = new Signs();
    for (const lod of [1, 2, 0]) rows.push(checkShell('moonster', lod, body, sheet));
    sheet.print();
  }
  console.log(body.name, bytes, 'bytes packed');
  for (const r of rows) console.log(r.id, 'LOD', r.lod, r.corners, 'corners,', r.triangles, 'triangles in the body,', r.whole, 'in all,', (r.clear * 100).toFixed(1) + '% clear,', r.ms.toFixed(1), 'ms');
}
