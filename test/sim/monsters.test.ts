import { expect, test } from 'bun:test';
import { Surface, type SimEvent, type VehicleState } from '../../src/contracts';
import { LEVELS } from '../../src/shared/help';
import { MONSTERS, TRAVEL } from '../../src/shared/monsters';
import { fixture, gas, run } from './fixture';

const pitch = ({ quat: [x, y, z, w] }: VehicleState) => Math.asin(2 * (x * w - y * z));
for (const id of MONSTERS) {
  test(id + ' steers against the front at a walk, follows the thumb and straightens at speed', () => {
    const v = fixture().vehicle(id), w = v.state.wheels;
    v.setAids(LEVELS.off); v.place(0); run(v, 50, gas(0, 1));
    expect(w[0].steer).toBeCloseTo(-TRAVEL[id].lock, 2);
    expect(w[2].steer).toBeCloseTo(TRAVEL[id].rear, 2);
    run(v, 1, { ...gas(0, 1), rear: .5 });
    expect(w[2].steer).toBeGreaterThan(0);
    run(v, 50, { ...gas(0, 1), rear: .5 });
    expect(w[3].steer).toBeCloseTo(-TRAVEL[id].rear * .5, 3);
    run(v, 50, gas(0, 1)); expect(w[3].steer).toBeCloseTo(TRAVEL[id].rear, 2);
    v.place(0, 0, true, 25); run(v, 10, gas(0, 1)); expect(w[3].steer).toBe(0);
  });
  test(id + ' takes the button once, then comes down again', () => {
    const v = fixture().vehicle(id), events: SimEvent[] = [], car = v.state;
    v.setAids(LEVELS.full); v.place(0);
    const held = { ...gas(1), aero: true };
    run(v, 40, held, events);
    if (id === 'pogo') { expect(pitch(car)).toBeGreaterThan(.5); expect(car.wheels[0].contact).toBeFalse(); }
    if (id === 'stilts') expect(car.pos[1]).toBeGreaterThan(.4);
    if (id === 'sixpence') expect(car.wheels[0].steer * car.wheels[2].steer).toBeGreaterThan(0);
    run(v, 280, held, events);
    expect(events.filter(e => e.type === 'trick')).toHaveLength(1);
    expect(car.shed![0]).toBe(1); expect(Math.abs(pitch(car))).toBeLessThan(.16);
    expect(car.wheels.every(w => w.contact)).toBeTrue();
  });
}

test('Pogo takes a jump on the stops, rebounds twice and settles', () => {
  const v = fixture(Surface.Tarmac, s => s < 15 || s > 26 ? 0 : Math.min((s - 15) * .24, (26 - s) * .33)).vehicle('pogo');
  v.setAids(LEVELS.off); v.place(0, 0, true, 19);
  const w = v.state.wheels[0], events: SimEvent[] = [];
  run(v, 99, gas(0), events); expect(w.travel).toBe(-TRAVEL.pogo.droop);
  let bottom = 0, over = 0, crossings = 0;
  for (let i = 0; i < 240; i++) {
    run(v, 1, gas(0), events); bottom = Math.max(bottom, w.travel);
    if (bottom > .32 && Math.abs(v.state.pos[1]) > .012 && Math.sign(v.state.pos[1]) !== over) { crossings++; over = Math.sign(v.state.pos[1]); }
  }
  expect(events.some(e => e.type === 'land')).toBeTrue(); expect(bottom).toBe(TRAVEL.pogo.bump);
  expect(crossings).toBeGreaterThanOrEqual(4); expect(Math.abs(v.state.pos[1])).toBeLessThan(.01);
});
test('the two rear axles share a rock, one end goes up as the other comes down', () => {
  const v = fixture(Surface.Tarmac, (s, d) => s < -2.2 && d < 0 ? .22 : 0).vehicle('sixpence');
  v.place(0); expect(v.state.shed![2]).toBeCloseTo(-.11); expect(v.state.shed![3]).toBe(0);
  expect(v.state.wheels[2].travel).toBeCloseTo(.11, 2);
});
test('both pedals at speed lift the tail on Pogo without help', () => {
  const v = fixture(Surface.Tarmac).vehicle('pogo');
  v.setAids(LEVELS.off); v.place(0, 0, true, 22); run(v, 35, gas(0, 0, 1, 1));
  expect(pitch(v.state)).toBeLessThan(-.76); expect(v.state.wheels[2].contact).toBeFalse();
});
