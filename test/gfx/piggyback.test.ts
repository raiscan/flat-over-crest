import { expect, test } from 'bun:test';
import type { Vec3 } from '../../src/contracts.ts';
import { CameraRig, newCamera } from '../../src/game/camera.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { parseGLB } from '../../src/gfx/glb.ts';
import { actOf, type Moment } from '../../src/gfx/shed/index.ts';
import { angles, offset } from '../../src/gfx/shed/crew.ts';
import { fixture } from '../sim/fixture.ts';

const picture = (): Moment => ({ car: vehicleState(), dt: 1 / 60, events: [], push: [0, 0, 0], time: 0, parked: false, inside: false });

test('only the helmet is left on the board on the shelf, the lamp follows the reader on the road', async () => {
  const m = picture(), act = actOf('piggyback')!, parts = parseGLB(await Bun.file('assets/car/piggyback/car.glb').arrayBuffer());
  m.parked = true; act.update(m);
  expect(parts.filter(p => act.pose(p.name, p.rotation, p.translation)).map(p => p.name).sort()).toEqual(['body', 'crew_pig_head', 'ear_L', 'ear_R', 'hub']);
  expect(parts.length).toBeLessThanOrEqual(57); expect(new Set(parts.flatMap(p => p.parts.map(q => q.material))).size).toBeLessThanOrEqual(40);
  m.parked = false; m.car.wheels[0].steer = .33; act.update(m);
  expect(act.headlamp!.turn).toBeGreaterThan(.19); const height = act.headlamp!.at[1];
  expect(height).toBeGreaterThan(2); m.car.shed = [.21, 0, 1, 0]; act.update(m);
  expect(act.headlamp!.at[1] - height).toBeGreaterThan(.66);
});

test('in the garage the reader waits with the book under the right arm and the driver is away', () => {
  const m = picture(), act = actOf('piggyback')!, at = (name: string) => act.pose(name, [0, 0, 0, 1], [0, 0, 0])?.at;
  m.parked = m.standing = true; m.mate = 'gran'; act.update(m);
  expect(at('crew_driver_head')).toBeUndefined(); expect(at('crew_driver_boot_R')).toBeUndefined();
  const hip = at('crew_pig_chest')!, head = at('crew_pig_head')!, book = at('notes')!;
  expect(head[1]).toBeGreaterThan(1.5); expect(head[0]).toBeCloseTo(hip[0]);
  expect(book[0]).toBeGreaterThan(hip[0]); expect(book[1]).toBeGreaterThan(hip[1]);
  expect(at('suit_0')![0]).toBeLessThan(hip[0]); expect(at('cord')).toBeUndefined();
  expect(at('body')![0]).toBeLessThan(hip[0] - .5);
  m.standing = false; act.update(m); expect(at('suit_0')).toBeUndefined(); expect(at('suit_2')).toBeDefined();
  expect(at('notes')).toBeUndefined(); expect(at('crew_pig_head')![1]).toBeLessThan(.5);
});

test('the reader sails past the somersault and leaps back on, even when the film runs backwards', () => {
  const m = picture(), act = actOf('piggyback')!;
  const point = (name: string) => [...act.pose('crew_' + name, [0, 0, 0, 1], [0, 0, 0])!.at];
  const see = (k: number) => {
    m.car.shed = [1, k, 0, 0]; act.update(m);
    return [point('driver_head'), point('driver_chest'), point('pig_chest'), point('pig_head')];
  };
  const start = see(0), flight = see(.24), [head, hips, pig] = flight;
  expect(head[1]).toBeLessThan(hips[1]); expect(pig[1]).toBeGreaterThan(hips[1] + .5);
  expect(pig[2]).toBeLessThan(hips[2] - 1); expect(see(.817)[2][2]).toBeGreaterThan(.8);
  expect(see(.905)[2][1]).toBeGreaterThan(start[2][1] + .49); expect(see(1)).toEqual(start);
  expect(see(.24)).toEqual(flight);
});

test('no sleeve or helmet cuts across the road in a carve or on rough ground, and the mitts leave the visor on time', async () => {
  const { stage, ground } = fixture(), m = picture(), act = actOf('piggyback')!, { car } = m;
  const view = newCamera(), rig = new CameraRig(stage, ground, view);
  const nodes = parseGLB(await Bun.file('assets/car/piggyback/car.glb').arrayBuffer());
  m.inside = true; m.camera = view; rig.setCar('piggyback');
  const v: Vec3 = [0, 0, 0], dot = (axis: Vec3) => axis[0] * v[0] + axis[1] * v[1] + axis[2] * v[2];
  for (const aspect of [1.33, 16 / 9, 844 / 390]) for (const roll of [-.58, 0, .58]) {
    m.aspect = aspect; car.speed = 22; angles(car.quat, .23, roll > 0 ? .16 : -.17, roll);
    car.shed = [1, 0, 0, .76]; for (const w of car.wheels) w.travel = roll * .12;
    rig.cut(); rig.update(car, 'cockpit', false, 0, m.dt); act.update(m);
    expect(act.pose('crew_driver_shin_L', [0, 0, 0, 1], [0, 0, 0])).toBeTruthy();
    let clear = 1, boots = 0;
    for (const n of nodes) {
      const p = act.pose(n.name, n.rotation, n.translation); if (p === null) continue;
      if (!p) throw Error('unexpected part: ' + n.name);
      for (const { position: a } of n.parts) for (let i = 0; i < a.length; i += 3) {
        offset(v, p.at, p.q, a[i], a[i + 1], a[i + 2]); offset(v, car.pos, car.quat, v[0], v[1], v[2]);
        for (let j = 0; j < 3; j++) v[j] -= view.pos[j];
        const z = -dot(view.back); if (z < view.near) continue;
        const y = dot(view.up) / (z * Math.tan(view.fov / 2)), x = Math.abs(dot(view.right)) / (z * aspect * Math.tan(view.fov / 2));
        if (Math.abs(y) < .58) clear = Math.min(clear, x);
        if (y > -1 && x < 1 && n.name === 'crew_driver_boot_L') boots++;
      }
    }
    expect(clear).toBeGreaterThan(.49); if (roll) expect(boots).toBeGreaterThan(0);
  }
  let visible = 0;
  for (let i = 0; i < 60; i++) {
    car.shed![3] = -1 + i / 60; act.update(m);
    if (act.pose('crew_pig_sleeve_L', [0, 0, 0, 1], [0, 0, 0])) visible++;
  }
  expect(visible).toBeGreaterThan(25); expect(visible).toBeLessThanOrEqual(40);
  car.shed![1] = .5; rig.update(car, 'cockpit', false, 0, m.dt); expect(view.mode).toBe('chase');
});
