import { expect, test } from 'bun:test';
import { Surface, type SimEvent, type VehicleState } from '../../src/contracts';
import { LEVELS } from '../../src/shared/help';
import { MONSTERS, TRAVEL } from '../../src/shared/monsters';
import { fixture, gas, run } from './fixture';

const pitch = ({ quat: [x, y, z, w] }: VehicleState) => Math.asin(2 * (x * w - y * z));
for (const id of MONSTERS) {
  test(id + ' starts with a straight rear axle and two ways to steer it', () => {
    const v = fixture().vehicle(id), w = v.state.wheels, deg = Math.PI / 180;
    v.setAids(LEVELS.off); v.place(0); run(v, 50, gas(0, 1));
    expect(w[0].steer).toBeCloseTo(-TRAVEL[id].lock, 2);
    expect(w[2].steer).toBe(0);
    const auto = { ...gas(0, 1), rear: 0 };
    run(v, 50, auto); expect(w[2].steer).toBeCloseTo(-w[0].steer * TRAVEL[id].automatic, 4);
    run(v, 1, { ...auto, rear: .5 }); expect(w[2].steer).toBeGreaterThan(0);
    run(v, 50, { ...auto, rear: .5 }); expect(w[3].steer / deg).toBeCloseTo(-5.5, 2);
    run(v, 70, { ...auto, rear: -2 }); expect(w[2].steer / deg).toBeCloseTo(11, 2);
    run(v, 70, auto); expect(w[3].steer).toBeCloseTo(-w[0].steer * TRAVEL[id].automatic, 4);
    run(v, 1, gas(0, 1)); expect(w[3].steer).toBe(0);
    run(v, 4, { ...auto, steer: -.5 });
    expect(w[2].steer).toBeCloseTo(-w[0].steer / 9, 6);
    run(v, 70, { ...auto, steer: .5 });
    expect(w[2].steer).toBeCloseTo(TRAVEL[id].lock * .5 * TRAVEL[id].automatic, 4);
  });
  test(id + ' takes the button once, then comes down again', () => {
    const v = fixture().vehicle(id), events: SimEvent[] = [], car = v.state;
    v.setAids(LEVELS.full); v.place(0);
    const held = { ...gas(1), aero: true };
    run(v, 40, held, events);
    if (id === 'pogo') { expect(pitch(car)).toBeGreaterThan(.5); expect(car.wheels[0].contact).toBeFalse(); }
    if (id === 'stilts') expect(car.pos[1]).toBeGreaterThan(.4);
    if (id === 'sixpence') { expect(Math.abs(car.pos[0])).toBeGreaterThan(1); expect(car.wheels[2].steer).toBe(0); }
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

test('at speed the automatic eases off on Pogo, and the other thumb still gets its eleven degrees', () => {
  const v = fixture(Surface.Tarmac).vehicle('pogo'), c = v.state;
  v.setAids(LEVELS.off); v.place(100, 0, true, 26);
  run(v, 2, { ...gas(.29, .45), rear: 0 });
  expect(c.wheels[2].steer).toBeCloseTo(-c.wheels[0].steer / 45, 6);
  run(v, 12, { ...gas(.29), rear: -1 }); expect(c.wheels[2].steer).toBeCloseTo(TRAVEL.pogo.rear, 6);
});

test('one hard push at the back cannot tip Stilts with full help', () => {
  for (const km of [60, 90]) {
    const v = fixture(Surface.Tarmac).vehicle('stilts');
    v.setAids(LEVELS.full); v.place(100, 0, true, km / 3.6);
    for (let i = 0; i < 240; i++) {
      run(v, 1, { ...gas(.29), rear: i < 30 ? 1 : 0 });
      if (Math.abs(v.state.quat[2]) > .1 || v.state.upsideDown) throw Error(km + ' km/h at ' + i);
    }
    expect(v.state.wheels.every(w => w.contact)).toBeTrue();
  }
});

test('the two thumbs apart and the foot down will turn Pogo right round', () => {
  const v = fixture(Surface.Tarmac).vehicle('pogo');
  v.setAids(LEVELS.off); v.place(100);
  const u = { ...gas(1, 1), rear: -1 };
  let turn = 0;
  for (let i = 0; i < 360; i++) { run(v, 1, u); turn += v.state.angVel[1] / 60; }
  expect(Math.abs(turn)).toBeGreaterThan(2 * Math.PI);
  expect(v.state.upsideDown).toBeFalse();
});

test('when Stilts is going over, power and front lock towards the low side can catch it', () => {
  for (const km of [60, 90]) for (const side of [-1, 1]) for (const steer of [-1, 0, 1]) {
    const v = fixture(Surface.Tarmac).vehicle('stilts'), car = v.state;
    v.setAids(LEVELS.off); v.place(100, 0, true, km / 3.6);
    const roll = () => {
      const [x, y, z, w] = car.quat;
      return Math.atan2(2 * (w * z + x * y), 1 - 2 * (x * x + z * z));
    };
    run(v, 30, { ...gas(.29), rear: side });
    run(v, 20, { ...gas(.29), rear: 0 });
    expect(roll() * side).toBeLessThan(-.27);
    expect(car.wheels.filter(w => w.contact)).toHaveLength(2);
    run(v, 90, { ...gas(steer ? 1 : .29, steer * side), rear: 0 });
    run(v, 190, { ...gas(.29), rear: 0 });
    if (steer === 1) {
      expect(Math.abs(roll())).toBeLessThan(.06);
      expect(car.wheels.every(w => w.contact)).toBeTrue();
    } else expect(Math.abs(roll())).toBeGreaterThan(1.2);
  }
});

test('Sixpence can follow the bends with just the pedal and full help', () => {
  const bend = (s: number) => s < 100 ? 0 : .016 * Math.sin((s - 100) * .038);
  for (const ground of [Surface.Tarmac, Surface.Gravel, Surface.Snow]) {
    const v = fixture(ground, undefined, bend, 550).vehicle('sixpence'), events: SimEvent[] = [], go = gas();
    v.setAids(LEVELS.full); v.place(0);
    let wide = 0;
    for (let i = 0; i < 3900 && v.state.s < 550; i++) {
      events.length = 0; v.step(1 / 60, go, events);
      wide = Math.max(wide, Math.abs(v.state.d));
    }
    expect(v.state.s).toBeGreaterThanOrEqual(550);
    expect(wide).toBeLessThan(1.6); // 3.4 m of road each side, 1.63 m of truck
  }
});
