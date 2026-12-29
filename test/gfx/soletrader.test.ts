import { expect, test } from 'bun:test';
import { parseGLB } from '../../src/gfx/glb';
import { CO_DRIVERS, Surface, type SurfaceId, type Vec3 } from '../../src/contracts';
import { offset } from '../../src/gfx/shed/crew';
import { act } from '../../src/gfx/shed/soletrader';
import type { Moment } from '../../src/gfx/shed';
import { partner } from '../../src/shared/soletrader';
import { dt, fixture, gas, run } from '../sim/fixture';

const who = ['pilot', 'scribe'], feet = ['L', 'R'];
function take(grade = 0) {
  const { vehicle, ground } = fixture(Surface.Tarmac, (s, d) => grade ? grade * s + .03 * d : 0);
  const v = vehicle('soletrader'), car = v.state, a = act();
  const m: Moment = { car, ground, dt, time: 0, events: [], push: [0, 0, 0], parked: false, inside: false };
  const pose = (name: string) => a.pose(name, [0, 0, 0, 1], [0, 0, 0]);
  return { m, v, car, a, pose, see() { a.update(m); m.time += dt; } };
}

test('a sole stays on one spot, even round a bend on a bank and grade', () => {
  for (const speed of [0, .12, .3, 1.5, 3, 6, 9]) {
    const { v, car, see, pose, m } = take(speed ? .064 : .23), seen = new Map<string, Vec3>(), p: Vec3 = [0, 0, 0], at: Vec3 = [0, 0, 0];
    let count = 0, error = 0;
    v.place(10, 0, true, speed);
    for (let i = 0; i < 240; i++) {
      // From rest, push hard round a bend on the steepest hill, where the reader has to reach farthest.
      run(v, 1, speed ? gas(Math.max(.01, .13 + (speed - car.speed) * .47), .15) : gas(.58, -.8)); see();
      if (!speed && car.speed >= 3) break;
      for (const name of who) for (const foot of feet) {
        const phase = car.shed![1] + (name === 'scribe' ? partner(car.speed) : 0) + (foot === 'R' ? .5 : 0);
        if (phase % 1 >= (speed < 3 ? .48 : .23)) continue;
        const boot = pose('crew_' + name + '_boot_' + foot)!;
        for (const z of [-.178, .025]) {
          offset(p, boot.at, boot.q, 0, -.095, z); offset(at, car.pos, car.quat, ...p);
          error = Math.max(error, Math.abs(at[1] - m.ground!.height(at[0], at[2])));
          const k = name + foot + Math.floor(phase) + ':' + z, last = seen.get(k);
          if (!last) seen.set(k, [...at]);
          else { count++; error = Math.max(error, Math.hypot(at[0] - last[0], at[1] - last[1], at[2] - last[2])); }
        }
      }
    }
    expect(count).toBeGreaterThan(speed ? 300 : 90); expect(error).toBeLessThan(.0001);
  }
});

test('four feet, then six, then wheels of feet. Over a crest the wheels resolve back into legs', () => {
  const { m, v, car, a, see, pose } = take();
  const visible = () => ['crew_pilot_boot_R', 'rush_echo_R', 'rush_fan_R'].map(key => !!pose(key));
  see(); expect(visible()).toEqual([true, false, false]);
  run(v, 28, gas()); see(); expect(a.marks!.wheels.every(w => w.contact && w.slipLong > 0)).toBe(true);
  v.place(0, 0, true, 18); see(); expect(visible()).toEqual([true, true, false]);
  v.place(0, 0, true, 27); see(); expect(visible()).toEqual([false, false, true]);
  car.airTime = .6; see(); expect(visible()).toEqual([true, false, false]); expect(a.marks!.wheels.some(w => w.contact)).toBe(false);
  car.airTime = 0; run(v, 12, gas(0, 0, 1)); see();
  expect(a.marks!.wheels.every(w => w.contact && w.slipLong < 0)).toBe(true);
  m.parked = true; see(); expect(visible()).toEqual([false, false, false]); expect(pose('notes')).toBeNull();
});

test('one reader at a time, right down to the smallest car', async () => {
  const { m, pose, see } = take();
  for (const level of ['', '_lod1', '_lod2']) {
    const parts = parseGLB(await Bun.file('assets/car/soletrader/car' + level + '.glb').arrayBuffer());
    const faces = parts.filter(n => n.name.startsWith('face_')).map(n => n.name);
    expect(faces.length).toBe(CO_DRIVERS.length);
    expect(parts.length).toBeLessThanOrEqual(57);
    for (const node of parts) for (const { normal } of node.parts) {
      let least = 1;
      for (let i = 0; i < normal.length; i += 3) least = Math.min(least, Math.hypot(normal[i], normal[i + 1], normal[i + 2]));
      expect(least, node.name).toBeGreaterThan(.99);
    }
    for (const mate of CO_DRIVERS) {
      m.mate = mate; see();
      expect(faces.filter(pose)).toEqual(['face_' + mate]);
      expect(pose('face_' + mate)).toBe(pose('crew_scribe_head'));
    }
  }
  m.parked = true; see(); expect(pose('face_nigel')).toBeNull();
  m.standing = true; see(); expect(pose('face_nigel')).toBeTruthy();
  expect(pose('face_nigel')).toBe(pose('crew_scribe_head'));
  expect(pose('crew_pilot_chest')).toBeTruthy(); expect(pose('crew_scribe_boot_R')).toBeTruthy();
});

test('the point hits the slate, the stone wobbles and the wind gets in their cheeks', () => {
  const { m, pose, see, car, v } = take();
  see();
  const point = pose('chisel')!, notes = pose('notes')!, tip: Vec3 = [0, 0, 0], mark: Vec3 = [0, 0, 0];
  offset(tip, point.at, point.q, 0, -.124, 0);
  offset(mark, notes.at, notes.q, .067, -.039, .024);
  expect(Math.hypot(tip[0] - mark[0], tip[1] - mark[1], tip[2] - mark[2])).toBeLessThan(.001);
  const still = pose('hide_L')!.q.slice();
  v.place(0, 0, true, 30); car.wheels[0].spin = Math.PI / 2; see();
  expect(pose('hide_L')!.q).not.toEqual(still);
  expect(Math.abs(pose('wheel_FL')!.q[2])).toBeGreaterThan(.001);
  expect(pose('wind_R')!.at).not.toEqual(pose('crew_pilot_head')!.at);
  expect(pose('pant_R')).toBeNull();
  car.shed![2] = 0; see(); expect(pose('pant_R')).toBeTruthy();
  m.inside = true; see(); expect(pose('wind_R')).toBeNull(); expect(pose('pant_R')).toBeNull(); expect(pose('pant_L')).toBeTruthy();
});

test('cold toes, high steps in snow, then a look at each other over a crest', () => {
  const { car, see, pose } = take(), boot = () => pose('crew_pilot_boot_L')!, head = (who: string) => pose('crew_' + who + '_head')!;
  car.speed = 2; car.shed![1] = .08; see();
  expect(head('pilot').q[1]).toBeGreaterThan(.3); expect(head('scribe').q[1]).toBeLessThan(-.3);
  const flat = boot().at[1];
  car.wheels[1].surface = Surface.DeepWater; see();
  expect(boot().at[1]).toBe(flat); // The planted foot stays put until the next step.
  car.shed![1] += 1; see();
  expect(boot().at[1]).toBeGreaterThan(flat + .06); expect(boot().q[0]).toBeLessThan(-.18);
  function peak(surface: SurfaceId) {
    car.wheels[1].surface = surface;
    let high = 0;
    for (let i = 0; i < 40; i++) { car.shed![1] += .025; see(); high = Math.max(high, boot().at[1]); }
    return high;
  }
  const step = peak(Surface.Tarmac);
  for (const surface of [Surface.Snow, Surface.Rock]) expect(peak(surface)).toBeGreaterThan(step + .1);
  car.speed = -2; car.wheels[1].surface = Surface.Tarmac; car.shed![1] = .08; see();
  expect(boot().q[0]).toBeLessThan(-.18); expect(head('pilot').q[1]).toBeLessThan(-.6);
  car.speed = 24; car.airTime = .25; see();
  for (const name of who) expect(head(name).q[0]).toBeLessThan(-.3);
  car.airTime = .6; see();
  expect(head('pilot').q[1]).toBeGreaterThan(.4); expect(head('scribe').q[1]).toBeLessThan(-.4);
  car.speed = 0; car.airTime = 0; car.shed![3] = -1; see();
  expect(boot().at[1]).toBeGreaterThan(.35); expect(boot().q[0]).toBeGreaterThan(.2);
  expect(pose('pant_L')).toBeTruthy(); expect(pose('pant_R')).toBeTruthy();
});

test('two cars sharing the same timber keep their own readers, from the nose to the spinning toes', async () => {
  const left = take(), right = take(), colours = new Set<string>(), names = ['oat', 'nut', 'honey'];
  const shared = new Float32Array(names.length * 8).fill(.5);
  right.m.mate = 'ravi'; right.see();
  const brown = right.a.materials!(names, shared), copy = brown.slice();
  expect(brown[8]).toBeGreaterThan(brown[9]); expect(brown[9]).toBeGreaterThan(brown[10]);
  for (const mate of CO_DRIVERS) {
    left.m.mate = mate; left.see();
    const tint = left.a.materials!(names, shared);
    expect(tint.slice(0, 8)).toEqual(shared.slice(0, 8));
    expect(tint.slice(11)).toEqual(shared.slice(11));
    expect(brown).toEqual(copy);
    colours.add(tint.slice(8, 11).join());
  }
  expect(colours.size).toBe(CO_DRIVERS.length);
  expect(shared.every(c => c === .5)).toBe(true);
  for (const level of ['', '_lod1', '_lod2']) {
    const nodes = parseGLB(await Bun.file('assets/car/soletrader/car' + level + '.glb').arrayBuffer());
    for (const node of nodes) {
      const reader = /^(crew_scribe_|face_|(wind|rush_echo|rush_fan)_L$)/.test(node.name);
      expect(node.parts.some(p => p.material === 'nut'), node.name).toBe(reader);
    }
  }
});
