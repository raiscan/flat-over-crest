import { expect, test } from 'bun:test';
import { BIKES, CAR_SPEC, Hit, Surface, type SimEvent, type SurfaceId } from '../../src/contracts';
import { FRAME, type Bike } from '../../src/shared/bikes';
import { LEVELS } from '../../src/shared/help';
import { createBot } from '../../src/sim';
import type { Drive } from '../../src/sim/induction';
import { tuningFor } from '../../src/sim/tuning';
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
    expect(c.wheels[0].travel - c.wheels[2].travel).toBeGreaterThan(id === 'longweekend' || id === 'kettle' /* hardly any brake in front */ ? .01 : .04);
  });
  test(id + ' keeps the back tyre loaded when riding away up a steep hill', () => {
    const v = fixture(Surface.Tarmac, s => (id === 'kettle' /* one gear */ ? .16 : .31) * s).vehicle(id);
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
  for (const [id, what] of [['puddle', 'wheelie'], ['margherita', 'pizza'], ['longweekend', 'notch'], ['fullenglish', 'sizzle'], ['boilwash', 'spin'], ['kettle', 'whistle']] as const) {
    const v = fixture().vehicle(id), events: SimEvent[] = [];
    for (let i = 0; i < 8; i++) { run(v, 2, { ...gas(.2), aero: true }, events); run(v, 2, gas(.2), events); }
    const during = tricks(events).filter(w => w === what).length; events.length = 0; run(v, 720, gas(.2), events);
    expect(during).toBe(1); expect(tricks(events).filter(w => w === what)).toHaveLength(1);
  }
});

test('the horn of a bike from the garage is only a horn: nothing pushes, and no step is any different', () => {
  for (const id of BIKES) {
    const ride = (aero: boolean) => { const v = fixture().vehicle(id), events: SimEvent[] = []; v.place(0, 0, true, 12); for (let i = 0; i < 240; i++) v.step(dt, { ...gas(.8, .1 * Math.sin(i / 40)), aero }, events); return [JSON.stringify(v.state), tricks(events)] as const; };
    expect(ride(true), id).toEqual(ride(false)); expect(ride(true)[1], id).toEqual([]);
  }
});

/** two-strokes, and the others: what the engine takes away with the throttle shut */
const TWO: readonly Bike[] = ['conker', 'mousetrap', 'margherita', 'teaspoon', 'boilwash', 'toaster'], FOUR: readonly Bike[] = ['billycan', 'lighthouse', 'elbows', 'carryon', 'organetto', 'longweekend', 'fullenglish', 'settee'];
test('the Toaster throws whoever opens it too early in a bend, and nobody with all the help or a light hand', () => {
  const ride = (help: keyof typeof LEVELS, kmh: number, throttle: number, surface: SurfaceId = Surface.Gravel) => { const v = fixture(surface, undefined, undefined, 3000).vehicle('toaster'), c = v.state, events: SimEvent[] = []; v.setAids(LEVELS[help]); v.place(0, 0, true, kmh / 3.6); for (let i = 0; i < 240 && !c.shed![1]; i++) v.step(dt, gas(throttle, -.25), events); return { falls: tricks(events).filter(t => t === 'fall').length, thrown: c.shed![2] }; };
  for (const [kmh, surface] of [[60, Surface.Gravel], [100, Surface.Gravel], [60, Surface.Snow]] as const) {
    expect(ride('off', kmh, 1, surface)).toEqual({ falls: 1, thrown: 1 });
    for (const help of ['strong', 'full'] as const) expect(ride(help, kmh, 1, surface)).toEqual({ falls: 0, thrown: 0 });
  }
  expect(ride('off', 100, .35)).toEqual({ falls: 0, thrown: 0 }); expect(ride('medium', 100, 1)).toEqual({ falls: 0, thrown: 0 });
});

test('off the throttle at eighty a two-stroke runs on, and a four-stroke holds back', () => {
  // m/s² over three seconds on level tarmac
  const slowing = (id: Bike) => { const v = fixture(Surface.Tarmac).vehicle(id), c = v.state; v.place(0, 0, true, 80 / 3.6); run(v, 24, gas(.3)); const from = c.speed; run(v, 180, gas(0)); return (from - c.speed) / 3; };
  const two = TWO.map(slowing), four = FOUR.map(slowing); expect(Math.max(...two)).toBeLessThan(1.15); expect(Math.min(...four)).toBeGreaterThan(Math.max(...two) + .5);
  for (const id of TWO) { const { engineBrake, torque } = tuningFor(id).drive; expect(engineBrake / Math.max(...torque), id).toBeWithin(.005, .035); } for (const id of FOUR) { const { engineBrake, torque } = tuningFor(id).drive; expect(engineBrake / Math.max(...torque), id).toBeGreaterThan(.18); }
});

test('the Mousetrap has a light front wheel at full gas on tarmac, but it is no brute, and its gearbox keeps it screaming', () => {
  const pull = (level: keyof typeof LEVELS) => {
    const v = fixture(Surface.Tarmac).vehicle('mousetrap'), events: SimEvent[] = [], c = v.state; v.setAids(LEVELS[level]); v.place(0, 0, true, 8); let light = 0, most = 0, low = Infinity;
    for (let i = 0; i < 300; i++) { v.step(dt, gas(1), events); if (c.wheels[0].load < 40) light++; most = Math.max(most, 2 * Math.asin(c.quat[0])); if (i > 30 && !c.shifting) low = Math.min(low, c.rpm); }
    expect(tricks(events)).toEqual([]); return [light, most, low] as const;
  };
  const [free, high, band] = pull('off'), [held, , helped] = pull('full'); expect(free).toBeGreaterThan(8); expect(high).toBeWithin(.02, .2); expect(held).toBeLessThan(free); expect(Math.min(band, helped)).toBeGreaterThan(8800);
  const { drive: d } = tuningFor('mousetrap'); expect(d.torque[7]!).toBeLessThan(.4 * Math.max(...d.torque)); expect(d.torque[9]!).toBeGreaterThan(.85 * Math.max(...d.torque)); // nothing, nothing, nothing, snap
});

test('the Conker keeps its rider where the others have long let go', () => {
  const crash = (id: Bike, speed: number) => {
    const f = fixture(Surface.Tarmac), events: SimEvent[] = []; f.stage.colliders.circles = Float32Array.of(0, -30, .6, 3, Hit.Tree);
    const v = f.vehicle(id); v.setAids(LEVELS.medium); v.place(0, 0, true, speed); run(v, 200, gas(.3), events); return tricks(events).includes('fall');
  };
  expect(crash('billycan', 14)).toBe(true); expect(crash('conker', 14)).toBe(false); expect(crash('conker', 25)).toBe(true);
});

test('out of a bend at full gas the rider of the Mousetrap leans on the front wheel, and with help it goes on steering', () => {
  const pull = (level: keyof typeof LEVELS) => {
    const v = fixture(Surface.Tarmac, s => -.12 * s).vehicle('mousetrap'), c = v.state; v.setAids(LEVELS[level]); v.place(0, 0, false, 11); let light = 0;
    for (let i = 0; i < 90; i++) { v.step(dt, gas(1, .45), []); if (c.wheels[0].load < 60) light++; } return light;
  };
  expect(pull('strong')).toBeLessThan(12); expect(pull('off')).toBeGreaterThan(pull('strong') + 12);
});

test('what the clay cards say about our motorbikes is what they do: power, top speed, and how much the engine holds back', async () => {
  const cards = await Bun.file(new URL('../../art/bikes/machines.json', import.meta.url)).json() as Record<string, { short: string; kerb: number; torque: [number, number][] }>;
  const ours = (Object.keys(FRAME) as Bike[]).filter(id => id !== 'puddle' && id !== 'margherita'); expect(ours.length).toBeGreaterThan(7);
  for (const id of ours) {
    const card = cards[id]!, { drive: d, chassis } = tuningFor(id), step = (d as Drive).step ?? 1000, at = (rpm: number) => { const i = Math.floor(rpm / step); return d.torque[i]! + ((d.torque[i + 1] ?? d.torque[i]!) - d.torque[i]!) * (rpm / step - i); };
    let kw = 0; for (let rpm = step; rpm <= CAR_SPEC[id].limit; rpm += step / 20) kw = Math.max(kw, at(rpm) * rpm / 9549);
    const said = Math.max(...card.torque.map(([rpm, nm]) => rpm * nm / 9549)); expect(Math.abs(kw / said - 1), `${id}: ${kw} kW, card ${said}`).toBeLessThan(.05); expect(chassis.mass, id).toBe(card.kerb + 75);
    const f = fixture(Surface.Tarmac, undefined, undefined, 9000), v = f.vehicle(id), c = v.state; v.place(0); let top = 0; for (let t = 0; t < 75 && c.s < 8200; t += dt) { v.step(dt, gas(1), []); top = Math.max(top, c.speed * 3.6); }
    const written = Number(/(\d+) km\/h/.exec(card.short)![1]); expect(Math.abs(top / written - 1), `${id}: ${top} km/h, card ${written}`).toBeLessThan(.03);
    const back = d.engineBrake / Math.max(...d.torque); if (TWO.includes(id)) expect(back, id).toBeLessThanOrEqual(.03); else if (FOUR.includes(id)) expect(back, id).toBeGreaterThanOrEqual(.2);
  }
});
