/** What flies behind and above the four of the top fuel evening: the flames out of their pipes, their parachutes, and the camera that looks back at both. */
import { expect, test } from 'bun:test';
import { CAR_SPEC, DRAGSTERS, type CarId, type Dragster, type SceneFrame, type StageData, type Vec3, type VehicleState } from '../../src/contracts.ts';
import { CameraRig, newCamera } from '../../src/game/camera.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { parseGLB } from '../../src/gfx/glb.ts';
import { rotate } from '../../src/gfx/mat.ts';
import { Flames } from '../../src/gfx/nitro.ts';
import { Parachutes } from '../../src/gfx/parachute.ts';
import type { Renderer } from '../../src/gfx/renderer.ts';
import type { VeilContext } from '../../src/gfx/veil.ts';
import { APART, MID, WALL } from '../../src/shared/strip.ts';
import { CORDS } from '../../src/shared/topfuel.ts';

/** a graphics card made of paper: it writes down what every draw was told */
function paper() {
  const drawn: Record<string, any>[] = []; let now: Record<string, any> = {};
  const program = {
    use() { now = {}; return this; }, v(name: string, x: Float32Array) { now[name] = [...x]; return this; }, f(name: string, ...x: number[]) { now[name] = x; return this; },
    i(name: string, x: number) { now[name] = x; return this; }, t() { return this; },
  };
  const g = {
    program: () => program, mesh: () => ({}), freeMesh() {}, texture: () => ({}), freeTexture() {}, upload() {}, mips() {}, blend() {}, cull() {},
    draw() { drawn.push({ ...now }); }, drawEmpty(_: number, count: number) { drawn.push({ ...now, count }); },
  };
  return { r: { g } as unknown as Renderer, c: { g, bind() {} } as unknown as VeilContext, drawn };
}
function machine(x: number, z: number, speed: number, fire: number, open: number): VehicleState {
  const car = vehicleState(); car.pos = [x, .4, z]; car.quat = [0, 0, 0, 1]; car.vel = [0, 0, -speed]; car.speed = speed; car.shed = [1, fire, open, 0]; return car;
}
const both = (id: CarId, car: VehicleState, other?: CarId, rival?: VehicleState) => ({ car, strip: { car: id }, camera: { cut: false }, rival: rival ? { id: other, car: rival } : undefined }) as unknown as SceneFrame;

test('every pipe has its own flame, it goes where the pipe points, and it lights the ground beside the machine', () => {
  const { r, c, drawn } = paper(), flames = new Flames(r);
  for (const id of DRAGSTERS) {
    const { pipes, up } = CAR_SPEC[id], car = machine(0, -100, 90, 1, 0);
    flames.update(both(id, car), 1.3); flames.draw(c); const d = drawn.at(-1)!; expect(d.count, id).toBe(pipes!.length);
    for (let i = 0; i < pipes!.length; i++) {
      const [x, y, z, far] = d.uMouth.slice(i * 4, i * 4 + 4), [wx, wy, wz, wide] = d.uWay.slice(i * 4, i * 4 + 4), [px, py, pz] = pipes![i]!;
      expect(x, id).toBeCloseTo(px, 4); expect(y).toBeCloseTo(py + .4, 4); expect(z).toBeCloseTo(pz - 100, 4);
      expect(Math.hypot(wx, wy, wz)).toBeCloseTo(1, 4); expect(wz, id).toBeGreaterThan(0); expect(up ? wy : wz, id).toBeGreaterThan(up ? .5 : .9);
      expect(far, id).toBeGreaterThan(.5); expect(far).toBeLessThan(5.5); expect(wide).toBeLessThan(.6);
    }
    expect(Math.hypot(flames.glow[0]!, flames.glow[2]! + 100), id).toBeLessThan(6); expect(flames.glow[3]).toBeGreaterThan(25); expect(flames.glow[7]).toBe(0);
    const dark = drawn.length; flames.update(both(id, machine(0, -100, 90, 0, 0)), 1.4); flames.draw(c); expect(drawn.length, id).toBe(dark); expect(flames.glow[3]).toBe(0);
  }
  // there is room for the pipes of any two, and no ordinary car catches fire
  for (const a of DRAGSTERS) for (const b of DRAGSTERS) {
    flames.update(both(a, machine(0, 0, 50, 1, 0), b, machine(APART, 0, 50, 1, 0)), 2); flames.draw(c);
    expect(drawn.at(-1)!.count, `${a} ${b}`).toBe(CAR_SPEC[a].pipes!.length + CAR_SPEC[b].pipes!.length); expect(flames.glow[4]).toBeGreaterThan(MID);
  }
  const before = drawn.length; flames.update(both('vesper', machine(0, 0, 50, 1, 1), 'fishtank', machine(APART, 0, 50, 1, 1)), 2); flames.draw(c); expect(drawn.length).toBe(before);
});

test('the book lies over its pipes: no fire comes through the pages, and all of it burns in front, below and behind', async () => {
  const { r, c, drawn } = paper(), flames = new Flames(r), car = machine(0, -100, 90, 1, 0), k = Math.hypot(.12, .9, .05, 1); car.quat = [.12 / k, .9 / k, .05 / k, 1 / k];
  flames.update(both('longstory', car, 'flipflop', machine(MID * 2, -100, 90, 1, 0)), 1.3); flames.draw(c); const d = drawn.at(-1)!, pipes = CAR_SPEC.longstory.pipes!;
  /** what the shader asks for every piece of fire: does the way to it from its pipe lead through the lid? */
  const hidden = (i: number, point: Vec3) => {
    const [mouth, lid, edge, how] = ['uMouth', 'uLid', 'uEdge', 'uHow'].map(name => d[name].slice(i * 4, i * 4 + 4)), p: Vec3 = [0, 0, 0]; rotate(car.quat, point, p);
    const v = p.map((x, n) => x + car.pos[n]! - mouth[n]), dot = (a: number[]) => v[0]! * a[0]! + v[1]! * a[1]! + v[2]! * a[2]!, high = dot(lid); if (high <= lid[3]) return false;
    const z = dot(edge) * lid[3] / high; return z > edge[3] && z < how[3];
  };
  const print = parseGLB(await Bun.file('assets/car/longstory/car.glb').arrayBuffer()).find(n => n.name === 'body')!.parts.filter(p => p.material === 'page'), rows = new Map<number, Vec3[]>(); expect(print.length).toBeGreaterThan(0);
  for (const { position: a } of print) for (let i = 0; i < a.length; i += 3) { const x = +a[i]!.toFixed(3); if (!rows.has(x)) rows.set(x, []); rows.get(x)!.push([a[i]!, a[i + 1]!, a[i + 2]!]); }
  pipes.forEach((pipe, i) => {
    let seen = 0;
    for (const [x, row] of rows) if (x * pipe[0] > 0 && Math.abs(x) > .3) {
      const front = row.reduce((a, b) => a[2] < b[2] ? a : b), back = row.reduce((a, b) => a[2] > b[2] ? a : b), on = (t: number): Vec3 => [x, front[1] + (back[1] - front[1]) * t, front[2] + (back[2] - front[2]) * t]; expect(back[2] - front[2]).toBeGreaterThan(1.1);
      for (const t of [.25, .5, .75, 1]) { expect(hidden(i, on(t)), `pipe ${i}, on the page at ${x}, ${t}`).toBe(true); seen++; }
      const under = on(.5); under[1] -= .3; expect(hidden(i, under), 'below the cover').toBe(false);
    }
    expect(seen).toBeGreaterThan(16);
    for (const [y, z] of [[.4, .1], [1.2, .15], [.3, 2.4]] as const) expect(hidden(i, [pipe[0], pipe[1] + y, pipe[2] + z]), `pipe ${i}: ${y} up, ${z} back`).toBe(false);
  });
  for (let i = pipes.length; i < d.count; i++) expect(d.uLid.slice(i * 4, i * 4 + 4), 'nothing lies over the others').toEqual([0, 0, 0, 1]);
});

test('each has a parachute of its own. It hangs the way the machine came and lies down once the wind is gone', () => {
  const { r, drawn } = paper(), chutes = new Parachutes(r), was = (globalThis as any).OffscreenCanvas;
  (globalThis as any).OffscreenCanvas = class { getContext() { return { fillRect() {}, fillText() {} }; } transferToImageBitmap() { return { close() {} }; } };
  try { chutes.load(); } finally { (globalThis as any).OffscreenCanvas = was; }
  const show = (scene: SceneFrame, time: number) => { const from = drawn.length; chutes.update(scene, time); chutes.draw(); return drawn.slice(from); };
  DRAGSTERS.forEach((id, kind) => {
    const car = machine(0, -500, 120, 0, .4), [d] = show(both(id, car), 1), [x, y, z] = CORDS[id]; expect(d!.uKind).toBe(kind);
    const [w, h, l] = CAR_SPEC[id].size; expect(Math.abs(x), id).toBeLessThan(w / 2); expect(y).toBeLessThan(h); expect(z, 'at the tail').toBeGreaterThan(l * .3);
    d!.uHook.slice(0, 4).forEach((v: number, i: number) => expect(v, id).toBeCloseTo([x, y + .4, z - 500, .4][i]!, 4));
    expect(d!.uHook.slice(4), 'nothing has moved in its first picture').toEqual(d!.uHook.slice(0, 4)); expect(d!.uTail[2], id).toBeGreaterThan(.9); expect(d!.uTail[1]).toBeGreaterThan(0); expect(d!.uTail[3]).toBe(1);
    car.pos[2] -= 2; car.shed![2] = 1; const [next] = show(both(id, car), 1.017); expect(next!.uHook.slice(4)).toEqual(d!.uHook.slice(0, 4)); expect(next!.uAir[1] ?? 0).toBe(d!.uAir[1] ?? 0); expect(next!.uAir[2]).toBeCloseTo(1, 5);
    car.vel = [0, 0, -.4]; const [still] = show(both(id, car), 9); expect(still!.uTail[3]).toBe(0); expect(still!.uTail[1], id).toBeLessThan(0); expect(still!.uTail[2]).toBeGreaterThan(.9);
    car.shed![2] = 0; expect(show(both(id, car), 10), id).toHaveLength(0);
  });
  const two = show(both('shedload', machine(0, 0, 80, 0, 1), 'earlyriser', machine(APART, 0, 80, 0, 1)), 20); expect(two.map(d => d.uKind)).toEqual([2, 3]); expect(two[1]!.uHook[0]).toBeGreaterThan(MID);
  expect(show(both('vesper', machine(0, 0, 80, 0, 1)), 21)).toHaveLength(0);
});

test('behind the line the camera stays between the machine and the wall and has both of them in the picture, nose and parachute', () => {
  const stage = { spec: { id: 'strip-1' }, road: { s0: 0, count: 2, psi: [0, 0] }, cameras: [], colliders: { circles: [], segments: [] } } as unknown as StageData, ground = { height: () => 0, sample: (_x: number, _z: number, out: any) => out };
  for (const id of DRAGSTERS as readonly Dragster[]) for (const d of [-3, 0, 1.5]) {
    const view = newCamera(), rig = new CameraRig(stage, ground, view), car = machine(d, -900, 100, 0, 1); rig.setCar(id); rig.update(car, 'chute', false, 0, 1 / 60);
    const [x, y, z] = view.pos, [fx, fy, fz] = view.back.map(v => -v) as [number, number, number], half = view.fov / 2, cloth = car.pos[2] + CORDS[id][2] + 9.5, nose = car.pos[2] - CAR_SPEC[id].size[2] / 2;
    expect(x, id).toBeGreaterThan(MID - WALL + .4); expect(x).toBeLessThan(d - .9); expect(y).toBeGreaterThan(1); expect(z, 'ahead of the nose').toBeLessThan(nose - 8); expect(fz, 'it looks back').toBeGreaterThan(.9);
    const up = (py: number, pz: number) => Math.abs(Math.atan2(py - y, pz - z) - Math.asin(fy)), aside = (px: number, pz: number) => Math.abs(Math.atan2(px - x, pz - z) - Math.atan2(fx, fz));
    for (const top of [3.5 + 2.45, 3.5 - 2.45]) expect(up(top, cloth), `${id} cloth`).toBeLessThan(half); expect(aside(d - 2.45, cloth), id).toBeLessThan(half * 1.7); expect(aside(d + 2.45, cloth), id).toBeLessThan(half * 1.7);
    expect(up(.3, nose), `${id} nose`).toBeLessThan(half); expect(aside(d + 1, nose), `${id} nose`).toBeLessThan(half * 1.75);
  }
});
