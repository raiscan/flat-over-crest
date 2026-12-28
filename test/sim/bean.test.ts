import { expect, test } from 'bun:test';
import { Surface, type SimEvent } from '../../src/contracts.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { dt, fixture, gas, run } from './fixture.ts';

test('one long press puts the mop down once, catches the chair on the ropes and lets it spring back', () => {
  const f = fixture(Surface.Tarmac), car = f.vehicle('runnerbean'), plain = f.vehicle('runnerbean'), events: SimEvent[] = [];
  const hands = { ...gas(), aero: true }, tricks = () => events.filter(e => e.type === 'trick').map(e => e.what);
  car.place(0, 0, true, 15); plain.place(0, 0, true, 15);
  run(plain, 115, gas()); run(car, 115, hands, events);
  expect(tricks()).toEqual(['mop']); expect(car.state.speed).toBeGreaterThan(plain.state.speed + 3);
  expect(car.state.shed![2]).toBeGreaterThan(.12);
  run(car, 21, hands, events); expect(car.state.shed![2]).toBeLessThan(0);
  run(car, 300, hands, events); expect(tricks()).toEqual(['mop', 'twang']);
  expect(car.state.shed![0]).toBe(1);
  run(car, 1, gas()); run(car, 1, hands, events);
  expect(tricks()).toEqual(['mop', 'twang', 'mop']);
  car.place(0); expect(car.state.shed).toEqual([1, 0, 0, 0]);
});

test('over a crest the load floats above the roof, then settles after landing', () => {
  const ramp = (s: number) => Math.max(0, Math.min(22, s - 20)) * .24;
  const v = fixture(Surface.Tarmac, ramp).vehicle('runnerbean'), car = v.state, events: SimEvent[] = [];
  v.place(0, 0, true, 28);
  let rise = 0;
  for (let i = 0; i < 240; i++) {
    v.step(dt, gas(.75), events);
    if (car.airTime > .1) rise = Math.max(rise, car.shed![3]);
  }
  expect(rise).toBeGreaterThan(.2);
  expect(events.some(e => e.type === 'land')).toBe(true);
  expect(car.shed![3]).toBe(0);
  expect(car.wheels.every(w => w.contact)).toBe(true);
});

for (const way of [-1, 1]) test('one front tyre, a rear wheel in the air, a slide, two heaves and away again, turning ' + (way < 0 ? 'left' : 'right'), () => {
  const v = fixture(Surface.Tarmac).vehicle('royal'), car = v.state, e: SimEvent[] = [];
  v.place(0, 0, true, 20); v.setAids(LEVELS.strong);
  let wheel = false, door = false, count = 0, last = 0;
  for (let i = 0; i < 121; i++) {
    v.step(dt, gas(.3, i < 65 ? way : 0), e);
    const [a, b, l, r] = car.wheels, lean = car.shed![2] * way;
    expect([a.px, a.pz]).toEqual([b.px, b.pz]);
    if (!door && (way > 0 ? !r.contact && l.contact : !l.contact && r.contact)) wheel = true;
    if (car.shed![3] === way && !a.contact && !l.contact && !r.contact) door = true;
    if (lean > .45 && last <= .45) count++; last = lean;
  }
  expect(wheel && door).toBe(true); expect(count).toBe(2);
  expect(e.filter(event => event.type === 'trick').map(event => event.what)).toEqual(['tip', 'right']);
  expect(e.some(event => event.type === 'scrape')).toBe(true);
  expect(car.wheels.every(w => w.contact)).toBe(true);
  expect(car.speed).toBeGreaterThan(10); expect(car.s).toBeGreaterThan(25);
});

test('leaning before the bend holds the van up, pressing on the door gets it up early', () => {
  const v = fixture(Surface.Tarmac).vehicle('royal'), e: SimEvent[] = [], turn = { ...gas(.4, 1), aero: true };
  v.setAids(LEVELS.strong); v.place(0, 0, true, 20);
  run(v, 82, turn, e); expect(e.filter(event => event.type === 'trick').map(event => event.what)).toEqual(['lean']);
  expect(v.state.shed![1]).toBe(1); expect(v.state.shed![3]).toBe(0);
  v.place(0, 0, true, 20); run(v, 45, gas(.4, 1), e); expect(v.state.shed![3]).toBe(1);
  run(v, 22, { ...gas(), aero: true }, e);
  expect(v.state.shed![3]).toBe(0); expect(v.state.shed![0]).toBeLessThan(.2);
  expect(e.filter(event => event.type === 'trick').map(event => event.what)).toEqual(['lean', 'tip', 'right']);
});

for (const [id, trick] of [['runnerbean', 'mop'], ['royal', 'lean']] as const) {
  test(id + ' saves a tap at the lights for the first racing tick', () => {
    const v = fixture().vehicle(id), events: SimEvent[] = [];
    v.setHeld(true); run(v, 6, gas(0)); run(v, 1, { ...gas(0), aero: true }, events); run(v, 53, gas(0), events);
    expect(events.some(e => e.type === 'trick')).toBe(false);
    v.setHeld(false); run(v, 1, gas(0), events);
    expect(events.filter(e => e.type === 'trick').map(e => e.what)).toEqual([trick]);
  });

  test(id + ' waits for a fresh press after a rescue', () => {
    const v = fixture().vehicle(id), events: SimEvent[] = [], press = { ...gas(.2), aero: true };
    run(v, 54, press, events); v.place(2, 0, false); run(v, 60, press, events);
    expect(events.filter(e => e.type === 'trick').map(e => e.what)).toEqual([trick]);
    run(v, 1, gas(.2)); run(v, 1, press, events);
    expect(events.filter(e => e.type === 'trick').map(e => e.what)).toEqual([trick, trick]);
  });
}

test('once back on its wheels the van stays there for a while, longer for whoever has more help', () => {
  const pause = (help: 'off' | 'strong' | 'full') => {
    const v = fixture(Surface.Tarmac).vehicle('royal'), e: SimEvent[] = []; v.setAids(LEVELS[help]); v.place(0, 0, true, 20);
    let down = false, up = 0; for (let i = 0; i < 900; i++) { v.step(dt, gas(.5, i % 120 < 60 ? 1 : -1), e); const lies = !!v.state.shed![3]; if (lies && up) return (i - up) * dt; if (down && !lies) up ||= i; down = lies; }
    return NaN;
  };
  const [off, strong, full] = [pause('off'), pause('strong'), pause('full')];
  expect(off).toBeWithin(1.4, 3); expect(strong).toBeGreaterThan(4.9); expect(full).toBeGreaterThan(6);
});
