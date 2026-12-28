import { expect, test } from 'bun:test';
import { Hit, Surface, type SimEvent } from '../../src/contracts';
import { BREW, FRAME, type Bike } from '../../src/shared/bikes';
import { LEVELS } from '../../src/shared/help';
import { createBot } from '../../src/sim';
import { dt, fixture, gas, run, winding } from './fixture';

const tricks = (events: SimEvent[]) => events.flatMap(e => e.type === 'trick' ? [e.what] : []);
const ramp = (s: number) => Math.max(0, Math.min((s - 18) * .23, (37 - s) * 1.61 / 12));

for (const id of Object.keys(FRAME) as Bike[]) {
  test(id + ' leans into a loose left, then dives on the brakes', () => {
    const v = fixture().vehicle(id), c = v.state;
    v.setAids(LEVELS.strong); v.place(0, 0, true, 16);
    run(v, 42, gas(.48, -.4));
    expect(c.quat[2]).toBeGreaterThan(.15); expect(c.wheels[2].slipLat).toBeGreaterThan(.35);
    expect(c.wheels[1].px).toBe(c.wheels[0].px); expect(c.wheels[3].pz).toBe(c.wheels[2].pz);
    run(v, 24, gas(0, 0, 1));
    expect(c.wheels[0].travel - c.wheels[2].travel).toBeGreaterThan(.04);
  });
  test(id + ' keeps the back tyre loaded when riding away up a steep hill', () => {
    const v = fixture(Surface.Tarmac, s => .31 * s).vehicle(id);
    v.setAids(LEVELS.off); v.place(10, 0, false, 6);
    run(v, 220, gas());
    expect(v.state.s).toBeGreaterThan(36); expect(v.state.speed).toBeGreaterThan(8);
  });
  test(id + ' comes off at a tree and rides away again on the road before a second and a half', () => {
    const f = fixture(Surface.Tarmac), events: SimEvent[] = [];
    f.stage.colliders.circles = Float32Array.of(2, -30, .6, 3, Hit.Tree);
    const v = f.vehicle(id), c = v.state;
    v.setAids(LEVELS.strong); v.place(0, 2, true, 22);
    for (let i = 0; i < 100 && !c.shed![1]; i++) v.step(dt, gas(), events);
    expect(tricks(events)).toEqual(['fall']);
    run(v, 30, gas(), events);
    expect(Math.abs(c.quat[2])).toBeGreaterThan(.5);
    for (let i = 0; i < 59; i++) {
      const last = c.shed![1]; v.step(dt, gas(), events);
      expect(c.shed![1] - last).toBeWithin(0, .02);
    }
    expect(tricks(events)).toEqual(['fall', 'mount']);
    expect(Math.abs(c.d)).toBeLessThan(.1); expect(c.speed).toBeGreaterThan(4);
    expect(c.quat[3]).toBeGreaterThan(.98); expect(c.shed![1]).toBe(1);
  });
}

test('one wheel, faster, for as long as the button is down, then a single thump', () => {
  const f = fixture(Surface.Tarmac), v = f.vehicle('puddle'), ordinary = f.vehicle('puddle'), events: SimEvent[] = [];
  for (const bike of [v, ordinary]) bike.place(0, 0, true, 14);
  run(v, 140, { ...gas(), aero: true }, events); run(ordinary, 140, gas());
  expect(v.state.s).toBeGreaterThan(ordinary.state.s + 5);
  expect(v.state.speed).toBeCloseTo(-v.state.vel[2], 1);
  expect(v.state.wheels.map(w => w.contact)).toEqual([false, false, true, true]);
  run(v, 55, gas(), events);
  expect(v.state.wheels.every(w => w.contact)).toBe(true);
  expect(tricks(events)).toEqual(['wheelie', 'thump']);
});

test('holding a wheelie through level bends keeps the driven tyre down and earns no jump bonus', () => {
  const f = fixture(Surface.Gravel, () => 0, winding, 460), v = f.vehicle('puddle'), events: SimEvent[] = [];
  v.setAids(LEVELS.strong);
  const bot = createBot(f.stage, .78, 'puddle');
  let airtime = 0, wide = 0;
  for (let frame = 0; frame < 2400 && v.state.s < 455; frame++) {
    const input = bot.control(v.state, dt);
    input.aero = true; v.step(dt, input, events);
    airtime = Math.max(airtime, v.state.airTime); wide = Math.max(wide, Math.abs(v.state.d));
  }
  expect(v.state.s).toBeGreaterThanOrEqual(455); expect(wide).toBeLessThan(3.4);
  expect(airtime).toBe(0); expect(tricks(events)).not.toContain('bravo');
});

test('over a crest the rider lets go and earns a push, the scooter loses a pizza', () => {
  const f = fixture(Surface.Gravel, ramp), v = f.vehicle('puddle'), events: SimEvent[] = [];
  v.setAids(LEVELS.strong); v.place(0, 0, true, 21);
  run(v, 80, gas(), events); expect(v.state.airTime).toBeGreaterThan(.1);
  run(v, 25, { ...gas(), aero: true }, events); expect(v.state.shed![3]).toBeGreaterThan(.8);
  run(v, 75, gas(), events);
  expect(tricks(events)).toEqual(['bravo']);
  const delivery = f.vehicle('margherita'); delivery.place(0, 0, true, 21);
  events.length = 0; run(delivery, 180, gas(), events);
  expect(tricks(events)).toEqual(['pizza']);
});

test('a held button opens the lid once and only real deliveries count, on arrival', () => {
  const f = fixture(), events: SimEvent[] = [], button = { ...gas(), aero: true };
  f.stage.props.push({ type: 'crowd', x: 9, y: 0, z: -20, s: 20, d: 9, yaw: 0, path: [9, 0, -20, 9, 0, 4] });
  const v = f.vehicle('margherita'); v.setHeld(true); run(v, 40, button, events); v.setHeld(false);
  run(v, 10, button, events); expect(tricks(events)).toEqual(['pizza']);
  expect(events.find(e => e.type === 'trick')?.pos).toEqual([9, .045, 0]);
  run(v, 160, button, events); expect(tricks(events)).toEqual(['pizza', 'delivered']);
});

test('eight quick taps are one trick kept, not eight in a row', () => {
  for (const [id, what] of [['puddle', 'wheelie'], ['margherita', 'pizza'], ['billycan', 'brew'], ['conker', 'bonk'], ['mousetrap', 'snap']] as const) {
    const v = fixture().vehicle(id), events: SimEvent[] = [];
    for (let i = 0; i < 8; i++) { run(v, 2, { ...gas(.2), aero: true }, events); run(v, 2, gas(.2), events); }
    const during = tricks(events).filter(w => w === what).length; events.length = 0; run(v, 720, gas(.2), events);
    expect(during).toBe(1); expect(tricks(events).filter(w => w === what)).toHaveLength(1);
  }
});

test('a brew gives a push for a second, on the wheels, and then the water has to boil again', () => {
  const f = fixture(Surface.Tarmac), v = f.vehicle('billycan'), plain = f.vehicle('billycan'), events: SimEvent[] = [];
  for (const bike of [v, plain]) bike.place(0, 0, true, 12);
  run(v, 60, { ...gas(), aero: true }, events); run(plain, 60, gas());
  expect(v.state.speed - plain.state.speed).toBeWithin(1.5, 3); expect(v.state.airTime).toBe(0); expect(tricks(events)).toEqual(['brew']);
  run(v, 2, gas(), events); run(v, 30, { ...gas(), aero: true }, events); expect(tricks(events)).toEqual(['brew']); expect(v.state.shed![0]).toBeLessThan(.5);
  run(v, BREW * 60, { ...gas(), aero: true }, events); expect(tricks(events)).toEqual(['brew', 'brew']);
});

test('the Mousetrap goes over backwards at full gas, not on an easy hand, and full help never lets it', () => {
  const ride = (level: keyof typeof LEVELS, easy: boolean) => {
    const v = fixture().vehicle('mousetrap'), events: SimEvent[] = []; v.setAids(LEVELS[level]); v.place(0, 0, true, 12);
    for (let i = 0; i < 300; i++) v.step(dt, { ...gas(easy && i % 48 > 30 ? .2 : 1), aero: true }, events);
    return tricks(events).slice(0, 2);
  };
  expect(ride('off', false)).toEqual(['snap', 'fall']); expect(ride('strong', false)).toEqual(['snap', 'fall']);
  expect(ride('off', true)).toEqual(['snap']); expect(ride('full', false)).toEqual(['snap']);
});

test('the Conker keeps its rider where the others have long let go, and always while the conkers swing', () => {
  const crash = (id: Bike, speed: number, bonk = false) => {
    const f = fixture(Surface.Tarmac), events: SimEvent[] = []; f.stage.colliders.circles = Float32Array.of(0, -30, .6, 3, Hit.Tree);
    const v = f.vehicle(id); v.setAids(LEVELS.medium); v.place(bonk ? 20 : 0, 0, true, speed); run(v, bonk ? 40 : 200, { ...gas(.3), aero: bonk }, events); return tricks(events).includes('fall');
  };
  expect(crash('billycan', 14)).toBe(true); expect(crash('conker', 14)).toBe(false);
  expect(crash('conker', 25)).toBe(true); expect(crash('conker', 25, true)).toBe(false);
});

test('out of a bend at full gas the rider of the Mousetrap leans on the front wheel, and with help it goes on steering', () => {
  const pull = (level: keyof typeof LEVELS) => {
    const v = fixture(Surface.Tarmac, s => -.12 * s).vehicle('mousetrap'), c = v.state; v.setAids(LEVELS[level]); v.place(0, 0, false, 11); let light = 0;
    for (let i = 0; i < 90; i++) { v.step(dt, gas(1, .45), []); if (!c.wheels[0].contact) light++; } return light;
  };
  expect(pull('strong')).toBeLessThan(12); expect(pull('off')).toBeGreaterThan(pull('strong') + 12);
});
