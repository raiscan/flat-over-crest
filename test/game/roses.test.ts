import { expect, test } from 'bun:test';
import { Surface, type SimEvent } from '../../src/contracts.ts';
import { vehicleState } from '../../src/shared/pose.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { MONSTERS } from '../../src/shared/monsters.ts';
import { Flight } from '../../src/game/roses.ts';
import { STEP } from '../../src/game/rules.ts';
import { fixture, gas } from '../sim/fixture.ts';

function attempt() {
  const car = vehicleState(), flight = new Flight();
  function wheels(front: boolean, rear: boolean) {
    car.wheels[0].contact = car.wheels[1].contact = front;
    car.wheels[2].contact = car.wheels[3].contact = rear;
  }
  const wait = (n: number) => {
    let awards = 0;
    for (let i = 0; i < n; i++) if (flight.step(car, 0, 0, 16)) awards++;
    return awards;
  };
  function land(air = .25, distance = 8, trick = true) {
    wheels(true, false); car.airTime = 0;
    if (trick) flight.trick(air);
    expect(flight.step(car, air, distance, 16)).toBe(false);
    wheels(true, true);
  }
  return { car, flight, land, wait, wheels };
}

test('a short press as the front wheels lift waits for the back, even if the button is up by then', () => {
  const { car, flight, wheels } = attempt();
  wheels(true, true); expect(flight.button(car, true)).toBe(true);
  flight.button(car, false); wheels(false, true);
  expect(flight.button(car, true)).toBe(false);
  for (let i = 0; i < 12; i++) expect(flight.button(car, false)).toBe(false);
  wheels(false, false); car.airTime = STEP;
  expect(flight.button(car, false)).toBe(true);
  expect(flight.button(car, false)).toBe(false);
  expect(flight.button(car, true)).toBe(true);
});

test('a front axle on its own gets the trick back but cannot earn anything', () => {
  const { car, flight, wheels, land, wait } = attempt();
  wheels(false, true); expect(flight.button(car, true)).toBe(false);
  wheels(true, true); expect(flight.button(car, false)).toBe(true);
  flight.trick(0); land(.58, 17, false); expect(wait(130)).toBe(0);
});

test('both distance and time matter, then a full second on the road earns just one cheer', () => {
  const { land, wait } = attempt();
  land(.19, 7); expect(wait(130)).toBe(0);
  land(.4, 5.99); expect(wait(130)).toBe(0);
  land(.4, 11, false); expect(wait(130)).toBe(0);
  land(.2, 6); expect(wait(119)).toBe(0); expect(wait(1)).toBe(1); expect(wait(600)).toBe(0);
  land(.4, 10); expect(wait(120)).toBe(1);
});

test('a rescue or a landing on the roof spoils the jump, a small bounce does not', () => {
  const { car, land, flight, wait, wheels } = attempt();
  land(); wait(119); flight.reset(); expect(wait(121)).toBe(0);
  land(); wait(40); car.upsideDown = true; wait(1); car.upsideDown = false; expect(wait(120)).toBe(0);
  land(); wait(40); wheels(false, false); car.airTime = .05; wait(7); land(.06, 1.2, false);
  expect(wait(71)).toBe(0); expect(wait(1)).toBe(1);
  land(); wait(119); car.airTime = .5; wheels(false, false); expect(wait(200)).toBe(0);
});

for (const id of MONSTERS) test(id + ' needs a jump of its own, even with a well-timed horn on a kerb', () => {
  const trial = (shape: (s: number) => number, speed: number, tap: 'road' | 'front' | 'air') => {
    const v = fixture(Surface.Tarmac, shape).vehicle(id), flight = new Flight(), c = v.state;
    v.setAids(LEVELS.full); v.place(0, 0, true, speed);
    const k = gas(.9), events: SimEvent[] = [];
    let used = false, knocks = 0, cheers = 0, metres = 0;
    for (let i = 0; i < 480; i++) {
      const before = c.airTime;
      const press: boolean = !used && (tap === 'road' ? i === 10 : tap === 'front' ? !c.wheels[0].contact && !c.wheels[1].contact : before > .13);
      used ||= press;
      k.aero = flight.button(c, press);
      events.length = 0; v.step(STEP, k, events);
      const speed = Math.hypot(c.vel[0], c.vel[2]);
      for (const e of events) if (e.type === 'trick') { flight.trick(before); knocks++; }
      if (flight.step(c, before, metres, speed, id === 'pogo')) cheers++;
      metres = c.airTime ? metres + speed * STEP : 0;
    }
    return [knocks, cheers];
  };
  const ramp = (s: number) => s < 15 || s > 26 ? 0 : Math.min((s - 15) * .24, (26 - s) * .33);
  expect(trial(() => 0, 30, 'road')).toEqual([1, 0]);
  expect(trial(s => s > 16 && s < 24 ? .22 : 0, 35, 'front')[1]).toBe(0);
  for (const tap of ['front', 'air'] as const) expect(trial(ramp, 23, tap)).toEqual([1, 1]);
});

test('a long crest keeps even a single tap until the rear axle clears', () => {
  const { car, flight, wheels } = attempt();
  wheels(false, true); expect(flight.button(car, true)).toBe(false);
  for (let i = 0; i < 53; i++) expect(flight.button(car, false)).toBe(false);
  wheels(false, false); car.airTime = STEP;
  expect(flight.button(car, false)).toBe(true);
  expect(flight.button(car, false)).toBe(false);
});

test('only Pogo can use the run up to a wheelie, and only if the back wheels really follow', () => {
  const drive = (pogo: boolean, air: number, backDown = false) => {
    const { car, flight, wheels, wait } = attempt();
    wheels(false, true);
    for (let i = 0; i < 14; i++) flight.step(car, 0, 0, 31, pogo);
    if (backDown) { wheels(true, true); flight.step(car, 0, 0, 31, pogo); }
    wheels(false, false); car.airTime = STEP;
    flight.step(car, 0, 0, 31, pogo); flight.trick(car.airTime);
    wheels(false, true); car.airTime = 0;
    flight.step(car, air, air * 31, 31, pogo);
    wheels(true, true); return wait(120);
  };
  expect(drive(true, .13)).toBe(1);
  expect(drive(true, .13, true)).toBe(0);
  expect(drive(true, .03)).toBe(0);
  expect(drive(false, .13)).toBe(0);
});

test('after a charge, the garage jet still takes an early tap on the next jump', () => {
  const { car, flight, wheels } = attempt();
  car.shed = [1, 4, 0, 0]; // fully charged, with the previous shot still on the clock
  wheels(false, true); expect(flight.button(car, true)).toBe(false);
  wheels(false, false); car.airTime = STEP;
  expect(flight.button(car, false)).toBe(true);
});
