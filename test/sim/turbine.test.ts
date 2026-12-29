import { expect, test } from 'bun:test';
import { Surface, type SimEvent, type SurfaceId } from '../../src/contracts.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { MONSTERS } from '../../src/shared/monsters.ts';
import { rack } from '../../src/gfx/monsters/rack.ts';
import { createVehicle } from '../../src/sim/vehicle.ts';
import { fixture, gas, run } from './fixture.ts';

const horn = { ...gas(0), aero: true };
const off = gas(0);
function turbine(surface: SurfaceId = Surface.Tarmac, bank = (_s: number) => 0) {
  const { stage, ground } = fixture(surface, bank);
  const v = createVehicle(stage, ground, 'stilts', undefined, true);
  v.setAids(LEVELS.off); v.place(0);
  return v;
}

test('a tap gives a short shove, without the throttle or a hop, and no shove before the start', () => {
  const v = turbine(), events: SimEvent[] = [], s = v.state.shed!;
  v.setHeld(true); run(v, 35, horn, events);
  expect(s).toEqual([1, 0, 0, 0]); expect(events).toHaveLength(0);
  v.setHeld(false); run(v, 6, horn, events);
  expect(v.state.speed).toBeGreaterThan(.4); expect(v.state.speed).toBeLessThan(1);
  expect(s[2]).toBeGreaterThan(.5); expect(s[3]).toBeCloseTo(.025, 6);
  run(v, 1, off, events);
  expect(s[2]).toBe(0); expect(s[3]).toBeLessThan(.025);
  expect(v.state.wheels.every(w => w.contact)).toBeTrue();
  run(v, 31, off, events); run(v, 20, horn, events);
  expect(events.filter(e => e.type === 'trick')).toHaveLength(2);
  v.place(0); run(v, 3, horn, events);
  expect(v.state.shed).toEqual([1, 0, 0, 0]);
});

test('four seconds of fire, four to cool, and one ignition per press', () => {
  const v = turbine(), events: SimEvent[] = [], s = v.state.shed!;
  run(v, 240, horn, events);
  expect(s[2]).toBe(1); expect(s[3]).toBe(1);
  expect(v.state.speed).toBeGreaterThan(26); expect(v.state.speed).toBeLessThan(31);
  run(v, 1, horn, events);
  expect(s[2]).toBe(0); expect(s[3]).toBeLessThan(1);
  run(v, 15, off, events); run(v, 240, horn, events);
  expect(s[0]).toBe(1); expect(s[2]).toBe(0); expect(s[3]).toBe(0);
  expect(events.filter(e => e.type === 'trick')).toHaveLength(1);
  run(v, 1, off, events); run(v, 9, horn, events);
  expect(s[2]).toBe(1); expect(events.filter(e => e.type === 'trick')).toHaveLength(2);
});

test('with the pedal down on either surface the jet stays on the ground and gives up speed gradually', () => {
  for (const surface of [Surface.Gravel, Surface.Tarmac]) for (const help of [LEVELS.off, LEVELS.full]) {
    const v = turbine(surface); v.setAids(help);
    const on = { ...gas(1), aero: true };
    for (let i = 0; i < 240; i++) {
      const before = v.state.speed;
      run(v, 1, on); expect(v.state.airTime).toBe(0); expect(v.state.speed - before).toBeLessThan(.4);
    }
    expect(v.state.speed * 3.6).toBeGreaterThan(125); expect(v.state.speed * 3.6).toBeLessThan(145);
    const top = v.state.speed; run(v, 12, on);
    expect(v.state.speed).toBeLessThan(top); expect(v.state.speed).toBeGreaterThan(top - 2);
  }
});

test('in flight it pushes on the pitched axis without any torque', () => {
  const pair = () => turbine(Surface.Gravel, s => s <= 10 ? 0 : s <= 21 ? (s - 10) * .2 : -3);
  const a = pair(), b = pair();
  for (const v of [a, b]) {
    v.place(0, 0, true, 19);
    for (let i = 0; i < 120 && v.state.airTime < .1; i++) run(v, 1, off);
  }
  expect(a.state.airTime).toBeGreaterThan(.09);
  const [x, y, z, w] = a.state.quat, rise = 2 * (x * w - y * z);
  expect(rise).toBeGreaterThan(.04);
  a.step(1 / 240, off, []); b.step(1 / 240, horn, []);
  const [dx, dy, dz] = b.state.vel.map((q, i) => q - a.state.vel[i]);
  expect(dy / Math.hypot(dx, dy, dz)).toBeCloseTo(rise, 4);
  expect(dz).toBeLessThan(0);
  expect(a.state.angVel).toEqual(b.state.angVel); expect(a.state.quat).toEqual(b.state.quat);
});

test('every body without a turbine drives exactly like its bare frame, trick and rear steering included', () => {
  const { stage, ground } = fixture();
  for (const id of MONSTERS) {
    const plain = createVehicle(stage, ground, id);
    const others = rack(id).filter(b => !b.jet).map(b => createVehicle(stage, ground, id, undefined, b.jet));
    for (let i = 0; i < 120; i++) {
      const input = { ...gas(.85, i < 54 ? .44 : -.31), rear: i < 40 ? 0 : -.7, aero: i === 15 };
      const events: SimEvent[] = [];
      run(plain, 1, input, events);
      for (const v of others) {
        const other: SimEvent[] = [];
        run(v, 1, input, other);
        expect(v.state).toEqual(plain.state); expect(other).toEqual(events);
      }
    }
  }
});
