import { expect, test } from 'bun:test';
import { CameraRig, newCamera } from '../../src/game/camera.ts';
import { fixture } from '../sim/fixture.ts';
import { qturn } from '../../src/gfx/car.ts';
import { LOWER } from '../../src/gfx/shed/crew.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { parseGLB } from '../../src/gfx/glb.ts';
import { actOf, type Moment } from '../../src/gfx/shed/index.ts';

for (const id of ['royal', 'runnerbean'] as const) test(id + ' seats its crew at every distance and leaves the seats empty when parked', async () => {
  const act = actOf(id)!, car = vehicleState(), m: Moment = { car, dt: 0, events: [], inside: false, parked: false, time: 0, push: [0, 0, 0] };
  for (const lod of ['', '_lod1', '_lod2']) {
    const nodes = parseGLB(await Bun.file('assets/car/' + id + '/car' + lod + '.glb').arrayBuffer()), crew = nodes.filter(n => n.name.startsWith('crew_'));
    expect(crew.length).toBeGreaterThanOrEqual(10);
    expect(nodes.length).toBeLessThanOrEqual(57);
    expect(new Set(nodes.flatMap(n => n.parts.map(p => p.material))).size).toBeLessThanOrEqual(40);
    for (const n of nodes) for (const p of n.parts) {
      expect(p.position.every(Number.isFinite) && p.normal.every(Number.isFinite), n.name).toBe(true);
    }
    for (const lean of [-1, 0, 1]) {
      m.parked = false; car.shed = id === 'royal' ? [.2, lean, .42 * lean, lean] : [.2, .086 * lean, .21, .235]; act.update(m);
      for (const n of crew) {
        const pose = act.pose(n.name, n.rotation, n.translation);
        expect(pose, n.name).toBeTruthy();
        expect(Math.hypot(...pose!.q), n.name).toBeCloseTo(1, 4);
        expect(pose!.at.every(Number.isFinite)).toBe(true);
      }
    }
    m.parked = true; act.update(m);
    for (const n of crew) expect(act.pose(n.name, n.rotation, n.translation)).toBeNull();
    if (id === 'royal') {
      m.parked = false; car.shed = undefined; act.update(m);
      for (const n of crew) expect(act.pose(n.name, n.rotation, n.translation)).toBeNull();
      expect(nodes.filter(n => n.name.startsWith('wheel_') && n.parts.some(p => p.material === 'tyre'))).toHaveLength(3);
    }
  }
});

test('each rein follows its glove, pulls tight on the inside of the bend and pays out on the outside', () => {
  const act = actOf('runnerbean')!, car = vehicleState(), m: Moment = { car, dt: 0, events: [], inside: true, parked: false, time: 0, push: [0, 0, 0] };
  const part = (name: string) => act.pose(name, [0, 0, 0, 1], [0, 0, 0])!;
  for (const way of [1, -1]) {
    car.handwheel = 2.9 * way; car.shed = [.18, .08 * way, .136, .14]; act.update(m);
    expect(part('crew_roof_head')).toBeNull(); expect(part('crew_reader_head')).toBeTruthy();
    for (const s of [-1, 1]) {
      const side = s < 0 ? 'L' : 'R', grip = part('crew_roof_sleeve_' + side), upper = part('rein' + side), lower = part('loop' + side);
      const palm = qturn(grip.q, [0, -LOWER, 0]), end = qturn(upper.q, [0, -.677, 0]);
      for (let i = 0; i < 3; i++) {
        expect(upper.at[i]).toBeCloseTo(grip.at[i] + palm[i], 4);
        expect(lower.at[i]).toBeCloseTo(upper.at[i] + end[i], 4);
      }
      const straight = upper.q.reduce((a, v, i) => a + v * lower.q[i], 0);
      if (s * way < 0) expect(straight).toBeCloseTo(1, 4);
      else expect(straight).toBeLessThan(.991);
    }
    expect(part('mop').at[1]).toBeLessThan(1.05);
    car.shed[0] = .57; car.brake = 1; act.update(m);
    expect(part('broom').at[1]).toBeLessThan(1.05);
    expect(part('mop').at[1]).toBeGreaterThan(1.2);
  }
});

test('both reins still run through their guides as the driver, bucket and bear leave their seats', async () => {
  const act = actOf('runnerbean')!, car = vehicleState(), m: Moment = { car, dt: 0, events: [], inside: false, parked: false, time: 0, push: [0, 0, 0] };
  const part = (name: string) => act.pose(name, [0, 0, 0, 1], [0, 0, 0])!;
  const nodes = parseGLB(await Bun.file('assets/car/runnerbean/car.glb').arrayBuffer());
  for (const s of [-1, 1]) {
    const n = nodes.find(n => n.name === (s < 0 ? 'loopL' : 'loopR'))!;
    const length = -Math.min(...n.parts[0]!.position.filter((_, i) => i % 3 === 1));
    for (const back of [-.134, .241]) for (const way of [-1, 1]) {
      car.handwheel = 3 * way; car.shed = [.2, .109 * way, back, 0]; act.update(m);
      const load = ['crew_roof_head', 'bear', 'bucket'], rest = load.map(id => part(id).at[1]);
      car.shed[3] = .32; act.update(m);
      for (let j = 0; j < load.length; j++) expect(part(load[j]!).at[1] - rest[j]!).toBeGreaterThan(.23);
      const cord = part(n.name), v = qturn(cord.q, [0, -1, 0]);
      const d = [.676 * s - cord.at[0], 1.265 - cord.at[1], -.055 - cord.at[2]], reach = Math.hypot(...d);
      expect(reach).toBeLessThan(length);
      for (let j = 0; j < 3; j++) expect(v[j]! * reach).toBeCloseTo(d[j]!, 4);
    }
  }
});

test('the camera rides with the armchair and looks over the helmet from behind', () => {
  const { stage, ground, vehicle } = fixture(), car = vehicle('runnerbean').state, view = newCamera(), rig = new CameraRig(stage, ground, view);
  rig.setCar('runnerbean'); rig.update(car, 'cockpit', false, 0, 0);
  const z = view.pos[2]; expect(view.pos[1] - car.pos[1]).toBeGreaterThan(2.4);
  car.shed![2] = .18; rig.update(car, 'cockpit', false, 0, .016);
  expect(view.pos[2] - z).toBeGreaterThan(.15);
  rig.update(car, 'chase', false, 0, 0);
  expect(view.pos[1] - car.pos[1]).toBeGreaterThan(3.8);
});

test('neither helmet nor shoulder crosses the view down the road when the Royal crew leans out', async () => {
  const { stage, ground, vehicle } = fixture(), car = vehicle('royal').state, view = newCamera(), rig = new CameraRig(stage, ground, view);
  rig.setCar('royal');
  const act = actOf('royal')!, m: Moment = { car, dt: 0, events: [], inside: true, parked: false, time: 0, push: [0, 0, 0] };
  const crew = parseGLB(await Bun.file('assets/car/royal/car.glb').arrayBuffer()).filter(n => n.name.startsWith('crew_'));
  for (const lean of [-1, -.67, -.34, 0, .34, .67, 1]) {
    car.shed = [.21, lean, 0, 0]; rig.update(car, 'cockpit', false, 0, 0); act.update(m);
    const blocked = new Set<string>();
    for (const n of crew) {
      const part = act.pose(n.name, n.rotation, n.translation); if (!part) continue;
      for (const p of n.parts) for (let i = 0; i < p.position.length; i += 3) {
        const v = qturn(part.q, p.position.subarray(i, i + 3));
        const x = part.at[0] + v[0] - view.pos[0], y = part.at[1] + v[1] - view.pos[1], d = view.pos[2] - v[2] - part.at[2];
        if (d > view.near && Math.abs(x) < .37 * d && y > -.26 * d && y < .18 * d) blocked.add(n.name);
      }
    }
    expect([...blocked], String(lean)).toEqual([]);
  }
});

test('the Royal driver can reach the rim while the other hand goes out of the window', () => {
  const act = actOf('royal')!, car = vehicleState(), m: Moment = { car, dt: 0, events: [], inside: false, parked: false, time: 0, push: [0, 0, 0] };
  for (const lean of [-1, 0, 1]) for (const turn of [-1.17, -.6, 0, .6, 1.17]) {
    car.shed = [.15, lean, 0, 0]; car.handwheel = turn; act.update(m);
    for (const s of [-1, 1]) {
      const arm = act.pose('crew_wheel_sleeve_' + (s > 0 ? 'R' : 'L'), [0, 0, 0, 1], [0, 0, 0])!;
      const hand = qturn(arm.q, [0, -LOWER, 0]);
      const x = hand[0] + arm.at[0] - .3, y = hand[1] + arm.at[1] - .798, z = hand[2] + arm.at[2] + .271;
      if (lean > 0 && s > 0) expect(x + .3).toBeGreaterThan(.82);
      else {
        expect(Math.hypot(x, y, z)).toBeCloseTo(.141, 2);
        expect(Math.abs(y * .375 + z * .927)).toBeLessThan(.018);
      }
    }
  }
});
