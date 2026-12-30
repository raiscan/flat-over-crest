/**
 * A bare page for looking at the renderer: no menus, camera placed by hand. Driven by tools/shot.ts through `window.bench`.
 * ?bench=1&stage=glen-1|<any text>|test [&live=1]  &with=cover,props,fx  (parts that are not yet built in are fetched from the dev server)
 */
import type { CarId, Ground, LookId, SceneFrame, StageData, VehicleState, WheelState, WrapId } from '../contracts.ts';
import { AIRS } from '../gfx/places.ts';
import { Renderer, roadAhead } from '../gfx/renderer.ts';
import { addCar } from '../gfx/world.ts';
import type { V3 } from '../gfx/mat.ts';
import { unpackTree } from '../shared/pack.ts';
import { createGround, generateStage, randomStage, stageById } from '../stage/index.ts';
import { testStage } from './teststage.ts';

const wheel = (): WheelState => ({ steer: 0, spin: 0, spinRate: 0, travel: 0, contact: true, surface: 0, wet: 0, load: 3200, slipLong: 0, slipLat: 0, px: 0, py: 0, pz: 0 });
/** a car state for pictures: standing on the road at s, d metres to the right */
export function poseOnRoad(stage: StageData, ground: Ground, s: number, d = 0, yaw = 0): VehicleState {
  const road = stage.road, i = Math.max(0, Math.min(road.count - 1, Math.round(s - road.s0))), psi = road.psi[i] + yaw, x = road.x[i] + Math.cos(road.psi[i]) * d, z = road.z[i] - Math.sin(road.psi[i]) * d;
  const fx = -Math.sin(psi), fz = -Math.cos(psi), rx = Math.cos(psi), rz = -Math.sin(psi), H = (a: number, b: number) => ground.height(x + fx * a + rx * b, z + fz * a + rz * b), y = (H(1.275, 0) + H(-1.275, 0) + H(0, 0.76) + H(0, -0.76)) / 4;
  const pitch = Math.atan2(H(1.275, 0) - H(-1.275, 0), 2.55), roll = -Math.atan2(H(0, 0.76) - H(0, -0.76), 1.52);
  // yaw about y, then pitch about x, then roll about z
  const [cy, sy, cp, sp, cr, sr] = [Math.cos(psi / 2), Math.sin(psi / 2), Math.cos(pitch / 2), Math.sin(pitch / 2), Math.cos(-roll / 2), Math.sin(-roll / 2)];
  const q: [number, number, number, number] = [cy * sp * cr + sy * cp * sr, sy * cp * cr - cy * sp * sr, cy * cp * sr - sy * sp * cr, cy * cp * cr + sy * sp * sr];
  const wheels = [wheel(), wheel(), wheel(), wheel()] as VehicleState['wheels'];
  wheels.forEach((w, k) => { const a = k < 2 ? 1.275 : -1.275, b = k % 2 ? 0.765 : -0.765; w.px = x + fx * a + rx * b; w.pz = z + fz * a + rz * b; w.py = ground.height(w.px, w.pz); });
  return { pos: [x, y, z], quat: q, vel: [0, 0, 0], angVel: [0, 0, 0], wheels, speed: 0, rpm: 1000, throttle: 0, brake: 0, handbrake: 0, boost: 0, limiter: false, gear: 1, shifting: false, airTime: 0, upsideDown: false, handwheel: 0, s, d };
}

/** a stage kept by tools/stage-cache.ts; ?live=1 generates it afresh instead */
async function stored(name: string): Promise<StageData | null> {
  if (new URLSearchParams(location.search).has('live')) return null;
  const reply = await fetch(`/cache/stages/${encodeURIComponent(name)}.bin`).catch(() => null); return reply?.ok ? unpackTree<StageData>(await reply.arrayBuffer()) : null;
}

export async function startWorkbench() {
  const q = new URLSearchParams(location.search), canvas = document.getElementById('view') as HTMLCanvasElement;
  const status: { ready: boolean; error: string } = { ready: false, error: '' }, page = window as unknown as { bench: Record<string, unknown> };
  page.bench = { status };
  try {
    const r = new Renderer(canvas), name = q.get('stage') ?? 'glen-1', t0 = performance.now(), stage: StageData = name === 'test' ? testStage() : await stored(name) ?? await generateStage(stageById(name) ?? randomStage(name)), ground = createGround(stage);
    if (q.get('look')) stage.spec.look = q.get('look') as LookId;
    const W = Number(q.get('w') ?? innerWidth * devicePixelRatio), H = Number(q.get('h') ?? innerHeight * devicePixelRatio), scale = Number(q.get('scale') ?? 1);
    console.info(`stage ${name}: ${Math.round(performance.now() - t0)} ms`); canvas.width = W; canvas.height = H; r.resize(W, H, scale);
    await r.load(stage, Number(q.get('layers') ?? 2048), () => {});
    // parts under construction, bundled on their own by the dev server
    const parts: Record<string, any> = {}, before: ((dt: number) => void)[] = [], part = (n: string) => import(/* @vite-ignore */ `${location.origin}/part/src/gfx/${n}/index.ts`), list = (q.get('with') ?? '').split(',').filter(Boolean);
    const scene: SceneFrame = { dt: 0, camera: { pos: [0, 0, 0], right: [1, 0, 0], up: [0, 1, 0], back: [0, 0, 1], fov: 1, near: 0.1, mode: 'chase', cut: false }, car: null, ghost: null, lights: { head: false, brake: false, reverse: false }, horn: false, events: [], lens: null, exposure: 0, filter: 'none', doors: false, tyres: 'gravel', ringed: false };
    const joined = addCar(r), car = joined.car;
    if (list.includes('cover')) { const c = parts.cover = (await part('cover')).createCover(r); await c.load(stage); r.things.push(c); }
    if (list.includes('props')) { const p = parts.props = (await part('props')).createProps(r, car.people); await Promise.all([car.clothes, p.load(stage, ground, () => {})]); r.things.push(p); before.push(dt => p.update(dt, r.time, scene.car)); }
    if (list.includes('fx')) { const f = parts.fx = (await part('fx')).createEffects(r); await f.load(stage, ground); before.push(dt => { scene.dt = dt; f.update(scene); scene.events = []; }); }
    // ?car=tarn&number=7&paint=e8e2d0,12343c,e04a2c&metal=0&wrap=bananas
    r.g.finishPrograms; joined.attach(); car.stage(stage.spec.place); { const c = (q.get('paint') ?? 'eae6d7,153c45,e64e32').split(',').map(x => '#' + x); car.look(() => ({ primary: c[0], secondary: c[1], accent: c[2], number: Number(q.get('number') ?? 21), wrap: (q.get('wrap') ?? 'none') as WrapId }), Number(q.get('metal') ?? 0)); }
    if (q.get('car')) await car.choose(q.get('car') as CarId);
    before.push(dt => { scene.dt = dt; car.rain = r.air.rain; car.update(scene); r.probeAt = scene.car ? [scene.car.pos[0], scene.car.pos[1] + 0.9, scene.car.pos[2]] : null; });
    await r.g.finishPrograms();
    const road = stage.road;
    /** stand on the road at s, d metres to the right, h above it, looking along it turned by yaw and pitch */
    const stand = (s: number, d = 0, h = 1.4, yaw = 0, pitch = -0.05, fov = 60) => {
      const i = Math.max(0, Math.min(road.count - 1, Math.round(s - road.s0))), psi = road.psi[i] + yaw, x = road.x[i] + Math.cos(road.psi[i]) * d, z = road.z[i] - Math.sin(road.psi[i]) * d, pos: V3 = [x, Math.max(road.y[i], ground.height(x, z)) + h, z];
      r.view.fov = fov * Math.PI / 180; r.view.look(pos, [pos[0] - Math.sin(psi) * Math.cos(pitch), pos[1] + Math.sin(pitch), pos[2] - Math.cos(psi) * Math.cos(pitch)]); r.view.near = 0.1;
      const c = scene.camera; c.pos = [...r.view.pos]; c.right = [...r.view.right]; c.up = [...r.view.up]; c.back = [...r.view.back]; c.fov = r.view.fov;
    };
    /** look at the car: angle round it (0 = from behind, 90 = its right side), up angle, metres away, field of view, height of what is looked at */
    const orbit = (deg = 0, up = 12, dist = 6, fov = 40, high = 0.65) => {
      const c0 = scene.car; if (!c0) return; const [x, y, z, w] = c0.quat, psi = Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y)) + deg * Math.PI / 180, e = up * Math.PI / 180, at: V3 = [c0.pos[0], c0.pos[1] + high, c0.pos[2]], pos: V3 = [at[0] + Math.sin(psi) * Math.cos(e) * dist, at[1] + Math.sin(e) * dist, at[2] + Math.cos(psi) * Math.cos(e) * dist];
      pos[1] = Math.max(pos[1], ground.height(pos[0], pos[2]) + 0.12); r.view.fov = fov * Math.PI / 180; r.view.look(pos, at); r.view.near = 0.1; const c = scene.camera; c.pos = [...pos]; c.right = [...r.view.right]; c.up = [...r.view.up]; c.back = [...r.view.back]; c.fov = r.view.fov;
    };
    const px = new Uint8Array(4), draw = (dt: number) => { for (const f of before) f(dt); r.render(dt); };
    page.bench = {
      status, r, stage, AIRS, roadAhead, ground, scene, parts, before, stand, orbit, car, pose: (s: number, d = 0, yaw = 0) => poseOnRoad(stage, ground, s, d, yaw),
      frames: async (n: number, dt = 1 / 60, move?: (i: number) => void) => { for (let i = 0; i < n; i++) { move?.(i); draw(dt); if (i % 8 === 7) await new Promise(f => requestAnimationFrame(f)); } r.g.gl.readPixels(0, 0, 1, 1, r.g.gl.RGBA, r.g.gl.UNSIGNED_BYTE, px); },
      grab: () => { draw(1 / 60); return new Promise<Blob | null>(f => canvas.toBlob(f, 'image/png')); },
    };
    status.ready = true;
  } catch (e) { status.error = String((e as Error)?.stack ?? e); console.error(e); }
}
