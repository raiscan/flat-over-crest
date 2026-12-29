import { expect, spyOn, test } from 'bun:test';
import { CAR_SPEC, Hit, type CarPose, type SceneFrame } from '../../src/contracts.ts';
import { newCamera } from '../../src/game/camera.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { Car } from '../../src/gfx/car.ts';
import { KIND } from '../../src/gfx/carmodel.ts';
import { Burner } from '../../src/gfx/fx/burner.ts';
import { createEffects } from '../../src/gfx/fx/index.ts';
import { SPECK, type Specks } from '../../src/gfx/fx/specks.ts';
import { Guest } from '../../src/gfx/guest.ts';
import { outlet } from '../../src/gfx/monsters/jet.ts';
import { Renderer } from '../../src/gfx/renderer.ts';
import type { Place } from '../../src/gfx/shed/index.ts';
import { plugIn, unplug } from './fakecard.ts';

const mount: Place = { at: [0, outlet.height, outlet.pivot], q: [0, 0, 0, 1] };

test('the jet stays on axis, overshoots, then leaves a short blue core inside a longer flame', () => {
  const car = vehicleState(), nozzle = new Burner(), jets: number[][] = [];
  const specks = { add: (...a: number[]) => jets.push(a) } as unknown as Specks;
  car.shed = [1, 0, 0, 0]; car.vel[2] = -44;
  function frame(i: number, burn: number) {
    jets.length = 0; car.shed![2] = burn;
    nozzle.draw(specks, car, mount, [7, 2, 3], i / 60, 1 / 60, false, () => .5);
    return jets.length;
  }
  expect(frame(0, 0)).toBe(0);
  expect(frame(1, 1)).toBe(10);
  const reach = (p: number[]) => (p[7] - car.vel[2]) * p[10];
  expect(Math.max(...jets.map(reach))).toBeGreaterThan(4.2);
  expect(frame(2, 1)).toBe(2);
  const cold = jets.find(p => p[17] > p[15])!, warm = jets.find(p => p[17] <= p[15])!;
  expect(reach(cold)).toBeGreaterThan(1.4); expect(reach(cold)).toBeLessThan(2);
  expect(reach(warm)).toBeGreaterThan(3.4); expect(reach(warm)).toBeLessThan(4.1);
  expect(warm[9]).toBeGreaterThan(outlet.radius * .85); expect(cold[9]).toBeLessThan(warm[9] * .6);
  for (const [at, kind, x, y, z, , , vz] of jets) {
    expect(kind).toBe(SPECK.Flame);
    expect(Math.hypot(x, y - outlet.height)).toBeLessThan(.07);
    expect(z + car.vel[2] * (2 / 60 - at)).toBeCloseTo(outlet.z, 5);
    expect(vz).toBeGreaterThan(0);
  }
  car.shed![2] = 0; jets.length = 0;
  const smoke = nozzle.draw(specks, car, mount, [7, 2, 3], 3 / 60, 1 / 60, false, () => .5);
  expect(smoke).toBeTruthy(); expect(jets).toHaveLength(3);
  expect(frame(4, 0)).toBe(0);
});

test('no second of button taps costs more than three sets of exhaust flames on the Bull', () => {
  for (const hz of [20, 30, 60, 120, 240]) {
    const car = vehicleState(), nozzle = new Burner(), history = [0];
    let count = 0, peak = 0;
    const specks = { add: () => count++ } as unknown as Specks;
    for (let i = 1; i <= 5 * hz; i++) {
      car.shed = [1, 0, i % 2, 0];
      if (nozzle.draw(specks, car, mount, [7, 2, 3], i / hz, 1 / hz, false, () => .5)) count++;
      peak = Math.max(peak, count - (history[i - hz] ?? 0)); history.push(count);
    }
    expect(peak).toBeGreaterThan(90);
    expect(peak).toBeLessThanOrEqual(3 * 4 * 30 * .45);
  }
});

for (const id of ['stilts', 'moonster'] as const) test(id + ' shows a separate flame on the moving engine, the replay, a second seat and a pale ghost', async () => {
  const canvas = plugIn();
  try {
    const r = new Renderer(canvas), player = new Car(r), guest = new Guest(r, player), fx = createEffects(r);
    const spray = spyOn((fx as unknown as { specks: Specks }).specks, 'add');
    const coat = { ...CAR_SPEC[id].works, number: 32, wrap: 'none' as const, body: id === 'stilts' ? 'matador' : undefined };
    player.look(() => coat, 0); await player.choose(id); await player.ready(true);
    const model = player.model!, fire = model.names.filter(name => name.startsWith('fire_'));
    expect(fire).toHaveLength(2);
    for (const name of fire) expect(model.materials[8 * model.names.indexOf(name) + 6]).toBe(KIND.fire);
    const car = vehicleState(), other = vehicleState(), ghost: CarPose = { car: id, pos: [-7, 0, 0], quat: [...car.quat], wheels: car.wheels };
    car.shed = [1, .3, 1, .075]; ghost.shed = [...car.shed]; other.shed = [...car.shed]; other.pos[0] = 7;
    const scene: SceneFrame = { dt: 1 / 60, camera: newCamera(), car, ghost, lights: { head: false, brake: false, reverse: false },
      horn: false, events: [], lens: null, exposure: 0, filter: 'none', doors: false, tyres: 'gravel', ringed: false };
    const rival = scene.rival = { car: other, id, livery: coat, metal: 0, tyres: 'gravel', ringed: false,
      lights: scene.lights, horn: false, hornKind: 'own', events: [], jumped: false } as const;
    await guest.load(rival);
    fx.car = CAR_SPEC[id];
    fx.turbine = seat => seat > 0 ? guest.car.turbine() : player.turbine(seat < 0);
    const tick = () => {
      spray.mockClear(); player.update(scene); guest.update(scene); fx.update(scene); r.time += scene.dt;
      return spray.mock.calls.filter(c => c[1] === SPECK.Flame);
    };
    const first = tick();
    expect(first.some(c => Math.abs(c[2]) < 1 && c[14] > .5)).toBeTrue();
    expect(first.some(c => c[2] > 6 && c[14] > .5)).toBeTrue();
    expect(first.some(c => c[2] < -6 && c[14] < .4)).toBeTrue();
    expect(first.every(c => c[2] >= -6 || c[14] < .4)).toBeTrue();
    expect(player.tailGlow).toBeGreaterThan(1);
    ghost.pos[2] -= .5;
    expect(tick().some(c => c[2] < -6 && c[7] > 15 && c[7] < 28)).toBeTrue();
    scene.ghost = null; scene.rival = { ...rival, ghost: true };
    scene.events = [{ type: 'impact', speed: 17, kind: Hit.Wall, pos: car.pos, normal: [0, 0, 1] }]; tick();
    scene.events = [];
    for (let i = 0; i < 44; i++) tick();
    const tipped = tick();
    expect(tipped.some(c => c[2] > 6 && c[14] < .4)).toBeTrue();
    expect(tipped.some(c => c[2] < 1 && c[5] > .07 * c[7])).toBeTrue();
    car.shed[2] = 0; scene.rival = null; tick();
    expect(tick()).toHaveLength(0); expect(player.tailGlow).toBeLessThan(.1);
    scene.reel = { time: .3, duration: 5, events: [], sample() {} }; car.shed[2] = 1;
    expect(tick().length).toBeGreaterThan(7);
    scene.reel.time = .12; expect(tick().length).toBeGreaterThan(7);
    spray.mockRestore(); await guest.load(null); player.adopt(null);
  } finally { unplug(); }
});
