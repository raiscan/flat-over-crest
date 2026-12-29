import { expect, spyOn, test } from 'bun:test';
import { CAR_SPEC, Hit, Surface, type SceneFrame, type SimEvent, type Vec3 } from '../../src/contracts.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { MONSTERS, TRAVEL } from '../../src/shared/monsters.ts';
import { Guest } from '../../src/gfx/guest.ts';
import { Car, qturn } from '../../src/gfx/car.ts';
import type { Moment, Place } from '../../src/gfx/shed/index.ts';
import { act, axleZ, corners, joints } from '../../src/gfx/monsters/rig.ts';
import { frame } from '../../src/gfx/monsters/frame.ts';
import { proxyTruck } from '../../src/gfx/monsters/build.ts';
import { BodyKit } from '../../src/gfx/monsters/body.ts';
import { springs } from '../../src/gfx/monsters/springs.ts';
import { fixture, gas, run } from '../sim/fixture.ts';
import { newCamera } from '../../src/game/camera.ts';
import { Renderer } from '../../src/gfx/renderer.ts';
import { createEffects } from '../../src/gfx/fx/index.ts';
import { SPECK, type Specks } from '../../src/gfx/fx/specks.ts';
import { plugIn, unplug } from './fakecard.ts';
import { Kit } from '../../src/gfx/monsters/kit.ts';

const car = vehicleState(), moment: Moment = { car, events: [], push: [0, 0, 0], parked: false, inside: false, time: 1, dt: .016 };
const gap = (p: Vec3, q: Vec3) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
function world(p: Place, local: Vec3): Vec3 {
  const v = qturn(p.q, local);
  return [v[0] + p.at[0], v[1] + p.at[1], v[2] + p.at[2]];
}
for (const id of MONSTERS) {
  test(id + ' keeps every shaft, leaf, bar and damper on its pins as one end of the axle goes up and the other comes down', () => {
    const actor = act(id)!, { radius: r } = CAR_SPEC[id], { beam, bump, droop, lock, rear } = TRAVEL[id];
    const links = joints(id), get = (name: string) => actor.pose(name, [0, 0, 0, 1], [0, 0, 0])!;
    const axle = (v: Vec3, i: number) => i < 0 ? v : world(get('axle_' + corners[2 * i][0]), [v[0], v[1] - r, v[2] - axleZ(id, i)]);
    let error = 0;
    for (const a of [-droop, 0, bump]) for (const b of [-droop, 0, bump]) for (const side of [-1, 1]) {
      car.shed = [1, 0, beam ? side * .19 : 0, beam ? -side * .19 : 0];
      for (let i = 0; i < 4; i++) {
        const w = car.wheels[i]; w.steer = side * (i < 2 ? lock : -rear); w.travel = i % 2 ? b : a;
        w.contact = w.travel > -droop; w.load = w.travel === bump ? 100000 : 15000; w.spin = i * .3; w.spinRate = i * 16;
      }
      actor.update(moment);
      links.forEach(({ pin, foot, length, kind, from, axle: i }, j) => {
        const p = get('link' + j), end = world(p, [0, length * p.stretch!, 0]);
        error = Math.max(error, gap(p.at, axle(pin, from)));
        if (kind === 'ram') {
          const s = Math.sign(foot[0]), wheel = get('wheel_' + corners[2 * i + (s > 0 ? 1 : 0)]);
          const z = Math.sign(foot[2]) * .166, a = car.wheels[i ? 2 : 0].steer * (i === 2 ? .44 : 1);
          error = Math.max(error, gap(end, [wheel.at[0] - s * .485 * Math.cos(a) + z * Math.sin(a), wheel.at[1] + .03, wheel.at[2] + z * Math.cos(a) + s * .485 * Math.sin(a)]));
        } else error = Math.max(error, gap(end, axle(foot, i)));
        if (kind === 'shock') {
          const barrel = get('case' + j);
          expect(barrel.stretch).toBeUndefined(); expect(gap(p.at, barrel.at)).toBeLessThan(1e-6);
        }
      });
      for (const name of corners.slice(0, beam ? 6 : 4)) {
        const p = get('wheel_' + name);
        const grow = (Math.floor(-p.stretch!) - 1) / 10000, load = -p.stretch! % 1 / 8;
        expect(grow).toBeLessThanOrEqual(.0105); expect(load).toBeLessThan(.1110001);
      }
    }
    expect(error).toBeLessThan(.00001);
  });
  test(id + ' leaves room for the body and uses fewer triangles than the Daft at all three distances', () => {
    const names = new Set<string>();
    for (const lod of [0, 1, 2]) {
      const kit = new Kit(id, lod); frame(kit);
      const nodes = kit.finish(); let tris = 0, wheels = 0;
      expect(nodes.length + 73).toBeLessThanOrEqual(128);
      for (const n of nodes) {
        if (lod === 0) names.add(n.name);
        else expect(names.has(n.name)).toBeTrue();
        for (const part of n.parts) {
          expect(part.position.every(Number.isFinite) && part.normal.every(Number.isFinite)).toBeTrue();
          tris += part.index.length / 3;
          if (n.name.startsWith('wheel_')) wheels += part.index.length / 3;
        }
      }
      expect(tris + [29000, 12200, 3900][lod]).toBeLessThan([78119, 28243, 8366][lod]);
      expect(wheels).toBeLessThan([23616, 10400, 1872][lod]);
    }
  });
}

test('each rear tyre on a walking beam throws mud from the bars, only a bang lights the two pipes', () => {
  const canvas = plugIn();
  try {
    const fx = createEffects(new Renderer(canvas)), spray = spyOn((fx as unknown as { specks: Specks }).specks, 'add');
    const car = fixture(Surface.Mud).vehicle('sixpence').state;
    const scene: SceneFrame = { dt: 1 / 60, camera: newCamera(), car, ghost: null, lights: { head: false, brake: false, reverse: false },
      horn: false, events: [], lens: null, exposure: 0, filter: 'none', doors: false, tyres: 'gravel', ringed: false };
    fx.car = CAR_SPEC.sixpence;
    car.rpm = 6300; car.throttle = 1; car.vel[2] = -18;
    for (let i = 0; i < 4; i++) {
      const w = car.wheels[i]; w.contact = i === 2; w.surface = Surface.Mud; w.spinRate = 27;
    }
    fx.update(scene);
    const clods = spray.mock.calls.filter(c => c[1] === SPECK.Clod && c[9] > .025);
    expect(clods).toHaveLength(2); expect(Math.abs(clods[0][4] - clods[1][4])).toBeGreaterThan(1.25);
    expect(spray.mock.calls.some(c => c[1] === SPECK.Flame)).toBeFalse();
    spray.mockClear(); car.wheels[2].contact = false; scene.events = [{ type: 'backfire' }]; fx.update(scene);
    const fire = spray.mock.calls.filter(c => c[1] === SPECK.Flame);
    expect(fire).toHaveLength(28); expect(fire[0][2]).toBeCloseTo(-.73); expect(fire[14][2]).toBeCloseTo(.73);
    expect(spray.mock.calls.some(c => c[1] === SPECK.Clod)).toBeFalse();
    spray.mockClear(); fx.noPipes = true; fx.update(scene); expect(spray.mock.calls.some(c => c[1] === SPECK.Flame)).toBeFalse();
    spray.mockRestore();
  } finally { unplug(); }
});

test('a change of mind while a truck is coming. Two can share a frame and still wear different bodies', async () => {
  const canvas = plugIn();
  try {
    const r = new Renderer(canvas), car = new Car(r), guest = new Guest(r, car);
    const coat = (body: string) => ({ ...CAR_SPEC.pogo.works, number: 41, wrap: 'none' as const, body });
    let key = 'pickup';
    car.look(() => coat(key), 0); const first = car.choose('pogo');
    key = 'overbite'; const last = car.choose('pogo'); await Promise.all([first, last]); await car.ready(true);
    expect(car.model!.shell?.id).toBe('overbite');
    await guest.load({ id: 'pogo', livery: coat('pickup'), metal: 0 });
    expect(guest.here).toBeTrue(); expect(guest.car.model!.shell?.id).toBe('pickup'); expect(guest.car.model!.of).toBeFalsy();
    await guest.load({ id: 'pogo', livery: coat('overbite'), metal: 0 });
    expect(guest.car.model!.of).toBe(car.model!); expect(guest.car.model!.shell).toBe(car.model!.shell);
    await guest.load(null);
    key = 'hedge'; await car.choose('pogo'); expect(car.model!.shell?.id).toBe('pickup');
    key = 'fromtomorrow'; await car.choose('pogo'); expect(car.model!.shell?.id).toBe('pickup');
    car.adopt(null);
  } finally { unplug(); }
});

test('the bed stays on through a bush, a fence, a post, a bale and a plastic block. At the tree it comes off', () => {
  for (const id of MONSTERS) {
    const f = fixture(Surface.Tarmac), events: SimEvent[] = [];
    f.stage.colliders.segments = Float32Array.of(-3, -8, 3, -8, .06, 1.15, Hit.Fence);
    f.stage.colliders.circles = Float32Array.of(0, -6, .2, 1.15, Hit.Bush, 0, -10, .1, 1.3, Hit.Post, 0, -12, .6, 1.3, Hit.Bale, 0, -14, .5, 1.25, Hit.Block, 0, -31, .7, 4, Hit.Tree);
    const v = f.vehicle(id); v.place(0, 0, true, 20);
    const k = new BodyKit(id, 2), p: Vec3 = [0, k.floor + .45, 0];
    k.spring('bed', p, { lose: 9 }, () => k.box('trim', p, [1, .1, 2]));
    const s = springs(k.hinges, id), before = { ...moment, car: v.state, events };
    run(v, 62, gas(0), events); s.update(before);
    expect(events.filter(e => e.type === 'impact').map(e => e.kind)).toEqual([Hit.Bush, Hit.Fence, Hit.Post, Hit.Bale, Hit.Block]);
    expect(v.state.speed).toBeGreaterThan(17); expect(s.pose('spring_bed')).toBeTruthy();
    events.length = 0; run(v, 76, gas(0), events); s.update({ ...before, time: 2 });
    expect(v.state.speed).toBeLessThan(1); expect(s.pose('spring_bed')).toBeNull();
  }
});

test('the reflection has a tyre on the road under every hub, including the middle pair', () => {
  for (const id of MONSTERS) {
    const { track, tyre } = CAR_SPEC[id], pieces = proxyTruck(id)[0].parts;
    const p = pieces.find(p => p.material === 'tyre')!.position;
    const contact: Vec3[] = [];
    for (let i = 0; i < p.length; i += 3) if (p[i + 1] < .001) contact.push([p[i], 0, p[i + 2]]);
    for (let a = 0; a < (id === 'sixpence' ? 3 : 2); a++) for (const s of [-1, 1]) {
      const outer: Vec3 = [s * (track / 2 + tyre), 0, axleZ(id, a)];
      expect(contact.some(point => gap(point, outer) < .001), id).toBeTrue();
    }
  }
});

function truckScene(): SceneFrame {
  return { dt: 1 / 60, camera: newCamera(), car: vehicleState(), ghost: null,
    lights: { head: false, brake: false, reverse: false }, horn: false, events: [], lens: null,
    exposure: 0, filter: 'none', doors: false, tyres: 'gravel', ringed: false };
}

test('Full Fat has no pipes whichever player drives it, even when both change up', () => {
  const canvas = plugIn();
  try {
    const fx = createEffects(new Renderer(canvas)), spray = spyOn((fx as unknown as { specks: Specks }).specks, 'add');
    const scene = truckScene(), other = vehicleState(); other.pos[0] = 10;
    fx.car = CAR_SPEC.stilts; scene.events = [{ type: 'backfire' }];
    scene.rival = { id: 'stilts', car: other, livery: { ...fx.car.works, number: 1, wrap: 'none', body: 'fullfat' },
      metal: 0, tyres: 'gravel', ringed: false, lights: scene.lights, horn: false, hornKind: 'own', jumped: false, events: scene.events };
    const flames = () => {
      spray.mockClear(); fx.update(scene);
      const fire = spray.mock.calls.filter(c => c[1] === SPECK.Flame);
      return [fire.some(c => c[2] < 5), fire.some(c => c[2] > 5)];
    };
    expect(flames()).toEqual([true, false]);
    fx.noPipes = true; scene.rival.livery.body = 'pickup';
    expect(flames()).toEqual([false, true]);
    spray.mockRestore();
  } finally { unplug(); }
});

test('the middle wheels of Sixpence cancel their own spin at full rear lock', async () => {
  const canvas = plugIn();
  try {
    const r = new Renderer(canvas), car = new Car(r), scene = truckScene();
    car.look(() => ({ ...CAR_SPEC.sixpence.works, number: 1, wrap: 'none' }), 0);
    await car.choose('sixpence'); await car.ready(true);
    const upload = spyOn(r.g, 'upload');
    for (const w of scene.car!.wheels.slice(2)) { w.spin = 1; w.spinRate = 40; w.steer = 11 * Math.PI / 180; }
    car.update(scene);
    for (const w of scene.car!.wheels.slice(2)) w.spin += w.spinRate * scene.dt;
    car.update(scene);
    const data = upload.mock.calls.at(-1)![1] as Float32Array;
    for (const side of ['L', 'R']) {
      const i = car.model!.index.get('wheel_M' + side)! * 20;
      expect(data[i+7]).toBe(1);
      expect(data.slice(i+8, i+12)).toEqual(data.slice(i, i+4));
    }
    upload.mockRestore(); car.adopt(null);
  } finally { unplug(); }
});

test('a close truck casts the next smaller silhouette and draws its closed surfaces only once', async () => {
  const canvas = plugIn();
  try {
    const r = new Renderer(canvas), car = new Car(r);
    car.look(() => ({ ...CAR_SPEC.pogo.works, number: 1, wrap: 'none', body: 'paws' }), 0);
    await car.choose('pogo'); await car.ready(true);
    const scene = truckScene();
    car.update(scene);
    const view = { pos: [0, 2, 2], planes: new Float64Array(), planeCount: 0 };
    const draw = spyOn(r.g, 'draw'), cull = spyOn(r.g, 'cull');
    for (const [pass, index, detail] of [['g', 0, 0], ['shadow', 0, 1], ['shadow', 1, 2], ['shadow', 2, 2]] as const) {
      draw.mockClear(); cull.mockClear();
      car.collect(pass === 'g' ? 'main' : pass, index, view);
      car.draw(pass, index);
      expect(draw.mock.calls[0]?.[0] === car.model!.lods[detail].solid).toBeTrue();
      expect(cull).toHaveBeenCalledWith('back');
      expect(cull.mock.calls.at(-1)?.[0]).toBe('none');
    }
    car.adopt(null);
  } finally { unplug(); }
});

test('the flower sticks to one tyre through spin, steer and travel, only on the local truck', () => {
  for (const id of MONSTERS) {
    const rig = act(id)!, car = vehicleState(), w = car.wheels[2], race = { car } as SceneFrame;
    const m: Moment = { ...moment, car, race, camera: newCamera() };
    const see = (name: string) => rig.pose(name, [0, 0, 0, 1], [0, 0, 0]);
    const flower = () => { rig.update(m); return see('rose'); };
    expect(flower()).toBeNull();
    race.rose = .65; expect(flower()).toBeNull();
    race.rose = .85;
    expect(flower()!.at[0]).toBeLessThan(-2.5);
    race.rose = 1.5;
    const stem: Vec3 = [-.4, .67, 0];
    expect(gap(world(flower()!, stem), world(see('wheel_RL')!, stem))).toBeLessThan(.001);
    race.rose = 49; w.spin = 14; w.steer = .12; w.travel = -.16;
    expect(gap(world(flower()!, stem), world(see('wheel_RL')!, stem))).toBeLessThan(.001);
    m.camera = undefined; expect(flower()).toBeNull();
    m.camera = newCamera(); m.parked = true; expect(flower()).toBeNull();
    m.parked = false; race.rose = undefined; expect(flower()).toBeNull();
  }
});

test('only the driver looks past the cheeks, the eyelids and the high bonnet', () => {
  const k = new BodyKit('pogo', 0), pin: Vec3 = [.5, 2.81, -1.2];
  k.both(s => k.outside(() => {
    k.box('trim', [s * .5, 2.81, -1.2], [.5, .7, .1]);
    k.spring('lid' + s, pin, {}, () => k.box('trim', pin, [.4, .1, .3]));
  }));
  k.spring('nose', pin, { seatOffset: [0, -.22, 0] }, () => k.box('trim', pin, [.5, .2, .4]));
  const nodes = k.finish(), rig = act('pogo', k.hinges)!;
  expect(nodes.filter(n => n.name === 'outside').length).toBe(1);
  const m = { ...moment, car: vehicleState() };
  const pose = (name: string) => rig.pose(name, [0, 0, 0, 1], pin);
  for (const seat of [false, true, false]) {
    m.inside = seat; rig.update(m);
    for (const name of ['outside', 'spring_lid1', 'spring_lid-1']) expect(pose(name) === null).toBe(seat);
    expect(pose('spring_nose')!.at[1]).toBeCloseTo(2.81 - (seat ? .22 : 0));
  }
});

test('the view from the seat cannot change where a loose fitting lands', () => {
  const k = new BodyKit('pogo', 0), pin: Vec3 = [.3, 3, -1];
  k.spring('rack', pin, { seatOffset: [.4, -.3, 0] }, () => {});
  k.spring('lid', pin, { parent: 'rack', lose: 5, toss: [2, 1, 1] }, () => {});
  const s = springs(k.hinges), m: Moment = { ...moment, car: vehicleState() };
  s.update(m);
  expect(s.pose('spring_lid', true)!.at[0]).toBeCloseTo(.7);
  expect(s.pose('spring_lid')!.at).toEqual(pin);
  m.events = [{ type: 'impact', speed: 12, kind: -1, pos: m.car.pos, normal: m.car.vel }];
  s.update(m);
  expect(s.pose('spring_lid', true)!.at).toEqual(pin);
});
