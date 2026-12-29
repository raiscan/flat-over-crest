import { expect, test } from 'bun:test';
import { Surface, type Vec3 } from '../../src/contracts';
import { offset } from '../../src/gfx/shed/crew';
import { act } from '../../src/gfx/shed/soletrader';
import type { Moment } from '../../src/gfx/shed';
import { partner } from '../../src/shared/soletrader';
import { dt, fixture, gas, run } from '../sim/fixture';

const who = ['pilot', 'scribe'], feet = ['L', 'R'];
function take(slope = false) {
  const { vehicle, ground } = fixture(Surface.Tarmac, (s, d) => slope ? .064 * s + .03 * d : 0);
  const v = vehicle('soletrader'), car = v.state, a = act();
  const m: Moment = { car, ground, dt, time: 0, events: [], push: [0, 0, 0], parked: false, inside: false };
  const pose = (name: string) => a.pose(name, [0, 0, 0, 1], [0, 0, 0]);
  return { m, v, car, a, pose, see() { a.update(m); m.time += dt; } };
}

test('a sole stays on one spot, even round a bend on a bank and grade', () => {
  for (const speed of [1.5, 3, 6, 9]) {
    const { v, car, see, pose, m } = take(true), seen = new Map<string, Vec3>(), p: Vec3 = [0, 0, 0], at: Vec3 = [0, 0, 0];
    let count = 0, error = 0;
    v.place(10, 0, true, speed);
    for (let i = 0; i < 240; i++) {
      run(v, 1, gas(Math.max(.01, .13 + (speed - car.speed) * .47), .15)); see();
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
    expect(count).toBeGreaterThan(300); expect(error).toBeLessThan(.0001);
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
