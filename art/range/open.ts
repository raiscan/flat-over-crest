/** A light frame on four wheels. The windscreen and the seat are independent of the body sides. */
import { mkdirSync } from 'node:fs';
import { CAR_SPEC, type CarId } from '../../src/contracts.ts';
import { parseGLB } from '../../src/gfx/glb.ts';
import { Press, type V, type UV, X, Y, Z, mix, plus, mul, sub, steps } from './press.ts';
import { type Cabin, hide } from './cabin.ts';
import { cockpit, running } from './fittings.ts';
import { sides, tag, body, lamps, black, chrome, dark, paint } from './touring.ts';

const { sin, cos, PI } = Math;
export const side = (s: number): UV => ([, y, z]) => [.5 - s * z * .204, (s > 0 ? .257 : .513) - y * .216];
export const plan: UV = ([x, , z]) => [.5 + z * .204, .756 - x * .209];
export const end = (f: number): UV => ([x, y]) => [.5 + f * (.301 + x * .165), .1 - y * .116];
export const front = mul(Z, -1);
export function rail(p: Press, name: string, m: string, r: number, points: V[]) {
  for (let i = 1; i < points.length; i++) p.tube(name, m, points[i - 1], points[i], r);
}

export function plate(p: Press, name: string, at: V, w: number, f = 1, badge = false) {
  const h = badge ? w : .222 * w;
  p.box(name, badge ? chrome : black, at, [w + .012, h + .012, .016], p.lod ? 0 : .004);
  p.skin(name, 'plate', 1, 1, (u, v) => plus(at, [w * f * (u - .5), h * (.5 - v), f * .009]), mul(Z, f),
    (_, u, v) => badge ? [(544 + 192 * u) / 1024, (544 + 192 * v) / 1024] : [(11 + 454 * u) / 1024, ((f < 0 ? 395 : 520) + 98 * v) / 1024]);
}

export function lamp(p: Press, name: string, at: V, radius: number, m: string, f = -1) {
  const n = p.count(24, 12, 8), axis = mul(Z, f), r = radius;
  p.lathe(name, black, at, axis, [[-r * 1.35, .003], [-r, r * .8], [-r * .55, r], [0, r]], n);
  p.lathe(name, chrome, at, axis, [[-.009, r], [.004, r], [.006, r * .89], [.003, r * .81]], n);
  p.lathe(name, m, at, axis, [[.003, r * .86], [.009, r * .56], [.01, .001]], n);
  if (!p.lod) {
    p.lathe(name, 'lamp_glass', at, axis, [[.006, r * .86], [.012, r * .58], [.014, .001]], n);
    for (const x of [-.45, 0, .45]) p.tube(name, 'lamp_reflector', plus(at, [x * r, -.64 * r, .01 * f]), plus(at, [x * r, .64 * r, .01 * f]), .0018, 4);
  }
}

export function screen(p: Press, foot: V, top: V, curve = .012) {
  const edge = (s: number, t: number) => {
    const [w, y, z] = mix(foot, top, t);
    return [s * w, y, z + curve * s * s] as V;
  };
  p.skin('glass', 'glass', steps(p.count(12, 6, 4), -1, 1), 2, edge, front);
  for (const s of sides) {
    const at = edge(s, .35), mirror = 'mirror_' + tag(s);
    p.tube(body, chrome, edge(s, 0), edge(s, 1), .016, 8, true);
    p.tube(body, dark, at, plus(at, [s * .09, .034, .016]), .011);
    const centre = plus(at, [s * .142, .05, .016]);
    p.node(mirror, at);
    p.box(mirror, black, centre, [.151, .089, .053], p.lod ? 0 : .021);
    p.box(mirror, 'mirror', plus(centre, Z, .027), [.131, .067, .003]);
    const pivot = edge(.47 * s, .014), name = 'wiper_' + tag(s);
    p.node(name, pivot);
    p.tube(name, black, plus(pivot, Z, -.021), plus(edge(.47 * s - .28, .106), Z, -.019), .006);
    p.tube(name, black, plus(edge(.47 * s - .48, .079), Z, -.01), plus(edge(.47 * s + .03, .136), Z, -.01), .007);
  }
  for (const t of [0, 1]) rail(p, body, chrome, .014, steps(p.count(8, 4, 2), -1, 1).map(x => edge(x, t)));
  if (!p.lod) {
    // The rubber sits inside the metal channel. Leave the glass and wipers in the weather.
    const seal = (a: V, b: V) => {
      const axis = sub(b, a);
      p.lathe('interior', 'interior', plus(a, Z, .009), axis, [[0, .011], [Math.hypot(...axis), .011]], 8, hide('pad'));
    };
    for (const s of sides) seal(edge(s, 0), edge(s, 1));
    for (const t of [0, 1]) for (let i = -4; i < 4; i++) seal(edge(i / 4, t), edge((i + 1) / 4, t));
  }
}

// Assemble at the kit's eye, then scale everything that moves with the driver's reach.
// The navigator can sit alongside or in a second bucket behind the driver.
async function openSeats(p: Press, suffix: string, eye: V, scale: number, back: V, cabin: Cabin) {
  const kit = new Press(p.lod), origin = plus(eye, [.335, 1.075, .13], -scale);
  await cockpit(kit, suffix, 0, { ...cabin, open: true });
  for (const [name, node] of kit.nodes) {
    for (const { position } of node.parts) for (let i = 0; i < position.length; i++)
      position[i] = position[i] * scale + (name === 'interior' ? origin[i % 3] : 0);
    if (name === 'interior') p.node(name).parts.push(...node.parts);
    else {
      node.translation = name === 'crew_codriver' ? plus(back, [0, -.65, .111], scale) : plus(origin, node.translation, scale);
      p.nodes.set(name, node);
    }
  }

  const inside = 'interior', tilt = .19, axes: V[] = [X, [0, cos(tilt), sin(tilt)], [0, -sin(tilt), cos(tilt)]];
  for (const seat of [back, eye]) {
    const at = (y: number, z: number, dx = 0) => plus(seat, [dx, y, z], scale);
    const pad = (a: V, size: V, ink: UV, lean = true, edge = .032) =>
      p.box(inside, inside, a, mul(size, scale), p.lod ? 0 : edge, ink, lean ? axes : undefined, .91);
    pad(at(-.713, -.046), [.43, .128, .499], hide('side'), false);
    pad(at(-.306, .274), [.429, .697, .095], hide('seat'));
    pad(at(.026, .343), [.284, .213, .104], hide('side'));
    if (p.lod) continue;
    pad(at(.04, .396), [.221, .025, .006], hide('edge'), true, 0);
    for (const s of sides) {
      pad(at(-.382, .207, s * .196), [.063, .531, .133], hide('side'));
      pad(at(-.382, .144, s * .196), [.009, .483, .009], hide('stitch'), true, 0);
      pad(at(-.361, .316, s * .162), [.007, .557, .009], hide('stitch'), true, 0);
      const shoulder = at(-.098, .257, s * .095), anchor = at(-.239, .347, s * .095);
      // Thread a pair of wide shoulder straps over the shell.
      for (const end of [at(-.216, .142, s * .104), anchor])
        p.skin(inside, 'harness', [-1, 1], 1, (u, v) => plus(mix(shoulder, end, v), X, u * .025 * scale), Y);
    }
  }
  if (!p.lod && eye[0]) {
    const knob: V = [0, eye[1] - .54 * scale, eye[2] - .197 * scale];
    p.lathe(inside, inside, knob, Y, [[-.208, .011], [-.024, .011]], 9, hide(4));
    p.lathe(inside, inside, knob, Y, [[-.024, .017], [-.011, .026], [.02, .024], [.023, .001]], 12, hide('rim'));
  }
}

// One reach from shoulder to wheel. Move both arms, the column and the instrument faces with the driver's eye.
async function seats(p: Press, suffix: string, eye: V, scale: number, width: number, back: V) {
  const point = (v: V) => plus(eye, sub(v, [.36, 1.13, .12]), scale);
  for (const id of ['flatpack', 'pip']) {
    for (const n of parseGLB(await Bun.file('assets/car/' + id + '/car' + suffix + '.glb').arrayBuffer())) {
      const name = n.name.split('.')[0];
      if (id === 'pip' ? name !== 'crew_codriver' : !/^(crew_driver|steering_wheel|hands|needle_rpm|needle_speed)$/.test(name)) continue;
      const translation = id === 'pip' ? plus(back, [0, -.65, .111], scale) : point(n.translation);
      if (name.startsWith('needle_')) translation[1] -= .035 * scale;
      for (const part of n.parts) for (let j = 0; j < part.position.length; j++) part.position[j] *= scale;
      p.nodes.set(name, { ...n, name, translation });
    }
  }
  const inside = 'interior', hide: UV = ([x, y, z]) => [.45 + x * .35 + z * .11, .045 + y * .195];
  const pad = (at: V, size: V, angle = 0) => p.box(inside, inside, at, mul(size, scale), p.lod ? 0 : .032, hide,
    [X, [0, cos(angle), sin(angle)], [0, -sin(angle), cos(angle)]], .78);
  for (const seat of [back, eye]) {
    const at = (y: number, z: number, dx = 0) => plus(seat, [dx, y, z], scale);
    pad(at(-.713, -.046), [.43, .128, .499]);
    pad(at(-.306, .274), [.429, .697, .095], .19);
    pad(at(.026, .343), [.284, .213, .104], .19);
    for (const s of sides) {
      pad(at(-.382, .207, s * .196), [.063, .531, .133], .19);
      if (!p.lod) p.tube(inside, 'harness', at(-.097, .325, s * .09), at(-.249, .121, s * .16), .022);
    }
  }
  const centre = point([.36, .845, -.54]);
  pad([0, centre[1] - .029, centre[2] + .018], [width / scale, .22, .148]);
  const slope = 22 * PI / 180, up: V = [0, cos(slope), -sin(slope)], out: V = [0, sin(slope), cos(slope)];
  const hub = p.nodes.get('steering_wheel')!.translation;
  p.tube(inside, black, hub, plus(hub, out, -.336 * scale), .021, 10);
  for (const speed of [false, true]) {
    const a = p.nodes.get(speed ? 'needle_speed' : 'needle_rpm')!.translation, r = scale * (speed ? .0435 : .052), n = p.count(32, 16, 10);
    p.lathe(inside, black, a, out, [[-.08, 1.13 * r], [.003, 1.13 * r], [.004, r]], n);
    p.lathe(inside, chrome, a, out, [[.003, r * 1.05], [.006, r], [.005, r * .962]], n);
    p.lathe(inside, 'dash', a, out, [[.001, r], [.001, .0001]], n, ([x, y, z]) => [
      ((speed ? 384 : 0) + 192 * (1 + (x - a[0]) / r)) / 1024, 192 * (1 - ((y - a[1]) * up[1] + (z - a[2]) * up[2]) / r) / 1024]);
  }
  if (!p.lod) {
    const x = eye[0] ? -.058 : .18, y = centre[1] + .016, z = centre[2] + .09 * scale;
    p.skin(inside, 'dash', 1, 1, (u, v) => [x + (u - .5) * .215, y - .028 * v, z], Z, (_, u, v) => [u * .478, (650 + v * 64) / 1024]);
    for (let i = -2; i <= 2; i++) {
      const a: V = [x + .044 * i, y - .046, z];
      p.tube(inside, chrome, plus(a, Z, -.008), plus(a, Z, .01), .012, 8, true);
      p.tube(inside, black, a, plus(a, [0, .018, .033]), .006, 6, true);
    }
    if (eye[0]) {
      const at: V = [0, eye[1] - .54, eye[2] - .197];
      p.tube(inside, chrome, plus(at, Y, -.201), at, .01);
      pad(at, [.046, .048, .046]);
    }
  }
}

/** A spare may lie across the luggage rack or stand on the floor behind a seat. */
export function spare(p: Press, name: string, at: V, axis: V, r: number, half: number) {
  const n = p.count(44, 24, 12);
  const tyre = [[-1, .59], [-1, .83], [-.87, .947], [-.56, .994], [.56, .994], [.87, .947], [1, .83], [1, .59]];
  p.lathe(name, 'tyre', at, axis, tyre.map(([x, y]) => [half * x, r * y]), n, (_, u, v) => [u, 1 - v / (tyre.length - 1)]);
  p.lathe(name, 'rim', at, axis, [[-half, .6 * r], [half, .6 * r], [half, .54 * r], [.25 * half, .48 * r], [.43 * half, .01]], n);
  p.tube(name, dark, at, plus(at, axis, half), r * .14, 8, true);
  if (p.lod < 2) for (const a of steps(10, 0, 2 * PI).slice(1)) {
    const x = sin(a) * .387 * r, y = cos(a) * .387 * r;
    const point = plus(at, [x, axis[2] * y, axis[1] * y]);
    p.tube(name, dark, point, plus(point, axis, half * .41), r * .066, 8, true);
  }
}


interface Frame {
  id: CarId; tracks: [number, number]; spokes: number; ring?: string; scale: number; dash?: number; cabin?: Cabin; passenger?: V;
  head: V; brake: V; pods: V[]; plate: string; legend: string;
  /** A row of closed sections for shadows: station, half width, floor, shoulder, top half width, top. */
  hull: number[][]; build: (p: Press) => void;
}
function shadow(d: Frame, file: string) {
  const p = new Press(2), around = [0, 1, 2, 3, 4, 5, 6, 7, 0];
  const section = (i: number, j: number): V => {
    const [z, w, floor, waist, rim, top] = d.hull[j], x = i < 4 ? 1 : -1, k = i < 4 ? i : 7 - i;
    return [x * [w * .93, w, w, rim][k], [floor, (floor + waist) * .5, waist, top][k], z];
  };
  const rows = d.hull.map((_, i) => i);
  for (let i = 0; i < 8; i++) p.skin(body, paint, around.slice(i, i + 2), rows, section,
    i === 3 ? Y : i === 7 ? mul(Y, -1) : mul(X, i < 4 ? 1 : -1));
  for (const j of [0, rows.length - 1]) p.skin(body, paint, [0, 1, 2, 3], 1, (i, t) => section(t ? 7 - i : i, j), j ? Z : front);
  p.write(file);
}

export async function openCar(d: Frame) {
  const spec = CAR_SPEC[d.id], dir = 'assets/car/' + d.id + '/';
  mkdirSync(dir + 'tex', { recursive: true });
  const paired = ([x, y, z]: V): V[] => sides.map(s => [s * x, y, z]);
  for (const lod of [0, 1, 2]) {
    const suffix = lod ? '_lod' + lod : '', p = new Press(lod), parts = new Press(lod);
    running(parts, spec.wheelbase / 2, spec.track / 2, spec.radius, spec.tyre, d.spokes, spec.radius - .3, { ring: d.ring });
    // Only the moving parts. A cycle wing turns on the stub axle. A saloon's solid floor would show through.
    for (const [name, node] of parts.nodes) if (/^(wheel|caliper|flap)_/.test(name)) {
      const f = name.at(-2) === 'F' ? 0 : 1;
      node.translation[0] += Math.sign(node.translation[0]) * (d.tracks[f] - spec.track) / 2;
      p.nodes.set(name, node);
    }
    d.build(p);
    const back: V = d.passenger ?? [-spec.eye[0], spec.eye[1], spec.eye[2]];
    if (d.cabin) await openSeats(p, suffix, spec.eye, d.scale, back, d.cabin);
    else await seats(p, suffix, spec.eye, d.scale, d.dash!, back);
    for (const a of d.pods.flatMap(paired)) lamp(p, 'lamp_pod', a, .063, 'lamp_drive');
    p.write(dir + 'car' + suffix + '.glb');
  }
  shadow(d, dir + 'car_proxy.glb');
  await Bun.write(dir + 'car.json', JSON.stringify({ eye: spec.eye, lamps: { head: paired(d.head), drive: d.pods.flatMap(paired) },
    exhaust: spec.pipes, brake: paired(d.brake) }, null, 1));
  const panel = { open: true, cabin: d.cabin, electric: spec.electric, id: d.id, plate: d.plate, legend: d.legend, maker: spec.maker.toUpperCase(), name: spec.name.toUpperCase(), limit: spec.limit };
  if (Bun.spawnSync(['python3', 'art/range/paint.py', JSON.stringify(panel), ...process.argv.slice(2)], { stderr: 'inherit' }).exitCode) throw new Error('paint');
}
