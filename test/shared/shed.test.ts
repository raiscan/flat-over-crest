import { quad } from '../../src/shared/quads.ts';
import { TWIN, type Dressed } from '../../src/shared/dressed.ts';
import { expect, test } from 'bun:test';
import { ALL_CARS, BIKES, CARS, CAR_SPEC, CO_DRIVERS, CROSS_CARS, HOUSE_CARS, RALLY_CARS, SHED, Surface, isDragster, type CarId, type SimEvent } from '../../src/contracts.ts';
import { CAR_FLOATS, interpolateCar, packCar, unpackCar, vehicleState } from '../../src/game/pose.ts';
import { CLASS } from '../../src/shared/career.ts';
import { CAR_PACE } from '../../src/shared/carpace.ts';
import { ONESIE, mateOf } from '../../src/shared/onesies.ts';
import { PRICE, ROW, WON, slowness, sold } from '../../src/shared/prizes.ts';
import { PRIVATE_CARS } from '../../src/shared/privateer/cars.ts';
import { RWC, RXWC, mayEnter, mayRace } from '../../src/shared/rwc.ts';
import { FRAME } from '../../src/shared/bikes.ts';
import { MOTORBIKES, forFun, inShed, motorbike } from '../../src/shared/shed.ts';
import { MEASURED, STAGES, TRACKS } from '../../src/stage/index.ts';
import { dt, fixture, gas } from '../sim/fixture';

test('motorbikes count, everything else in the shed is for fun, and a ghost will always know its bike', () => {
  // The place in the list is written into every ghost. New ones go to the end.
  expect(MOTORBIKES.slice(0, 20)).toEqual(['puddle', 'margherita', 'sidekick', 'billycan', 'conker', 'mousetrap', 'lighthouse', 'elbows', 'carryon', 'organetto', 'teaspoon', 'longweekend', 'fullenglish', 'boilwash', 'kettle', 'toaster', 'settee', 'tembo', 'tabby', 'carousel']);
  for (const id of ALL_CARS) expect([id, motorbike(id), forFun(id)]).toEqual([id, id in FRAME && id !== 'secondwind' || quad(id) || id === 'sidekick', inShed(id) && !motorbike(id)]);
  expect(SHED.filter(forFun)).toEqual(['runnerbean', 'royal', 'potato', 'fishtank', 'piggyback', ...Object.keys(TWIN) as Dressed[], 'secondwind', 'soletrader',
      'stilts', 'pogo', 'sixpence']);
});

test('the motorbikes of the garage stand right behind the cars one can buy, slowest first, and of the careers and championships only the grown-up one has them', () => {
  const from = Math.min(...BIKES.map(id => ROW.indexOf(id))), bikes = ROW.slice(from, from + BIKES.length); expect([...bikes].sort()).toEqual([...BIKES].sort());
  expect(bikes[0]).toBe('conker'); expect(bikes.map(slowness)).toEqual(bikes.map(slowness).sort((a, b) => b - a)); expect(sold(ROW[from - 1]!)).toBe(true); expect(sold(ROW[from + BIKES.length]!)).toBe(false);
  for (const id of BIKES) {
    const given = id === 'toaster' || id === 'six'; expect([inShed(id), motorbike(id), forFun(id), sold(id), PRICE.has(`engine:${id}:3`), WON.has(`car:${id}`)], id).toEqual([false, true, false, id !== 'conker' /* that one is everybody's */ && !given, !given, given]);
    for (const list of [CARS, RALLY_CARS, CROSS_CARS] as readonly (readonly CarId[])[]) expect(list, id).not.toContain(id); expect(PRIVATE_CARS as readonly CarId[]).toContain(id); expect(HOUSE_CARS).toContain(id); expect(CLASS[id], id).toBe(9);
    expect([mayEnter(id), RWC.may(id, true), RXWC.may(id, true)], id).toEqual([false, false, false]); for (const set of [CAR_PACE.off, CAR_PACE.on]) expect(set[id]?.length, id).toBe(MEASURED.length);
    for (const spec of [...STAGES, ...TRACKS]) expect(mayRace(id, spec, { rwc: false, rxwc: false }), `${id} ${spec.id}`).toBe(true);
  }
});

test('no career, no championship and no shop has ever heard of the shed', () => {
  const doors = { rwc: true, rxwc: true };
  for (const id of ALL_CARS) expect(inShed(id), id).toBe((SHED as readonly CarId[]).includes(id) || isDragster(id));
  for (const id of SHED) {
    for (const list of [CARS, RALLY_CARS, CROSS_CARS, PRIVATE_CARS, ROW] as readonly (readonly CarId[])[]) expect(list, id).not.toContain(id);
    expect([PRICE.has(`car:${id}`), WON.has(`car:${id}`), PRICE.has(`engine:${id}:1`)], id).toEqual([false, false, false]);
    expect([mayEnter(id), RWC.may(id, true), RXWC.may(id, true)], id).toEqual([false, false, false]);
    expect(CLASS[id], id).toBe(9); for (const set of [CAR_PACE.off, CAR_PACE.on]) expect(set[id]?.length, id).toBe(forFun(id) ? undefined : MEASURED.length);
    for (const spec of [...STAGES, ...TRACKS]) expect(mayRace(id, spec, { rwc: false, rxwc: false }) && mayRace(id, spec, doors), `${id} ${spec.id}`).toBe(true);
    expect(HOUSE_CARS).toContain(id);
  }
});

test('what a machine shows travels with the replay and to the other player, and a car shows nothing', () => {
  const a = vehicleState(), b = vehicleState(), out = vehicleState(), tape = new Float32Array(CAR_FLOATS * 2 + 1);
  a.shed = [0.25, -1.5, 3, 0]; packCar(tape, 0, a); packCar(tape, CAR_FLOATS, b); expect(tape[CAR_FLOATS * 2]).toBe(0);
  unpackCar(tape, 0, out); expect(out.shed).toEqual([0.25, -1.5, 3, 0]); expect(out.wheels[3].contact).toBe(false); unpackCar(tape, CAR_FLOATS, out); expect(out.shed).toBeUndefined();
  b.shed = [0.75, 0.5, 3, 1]; interpolateCar(out, a, b, 0.5); expect(out.shed as number[] | undefined).toEqual([0.5, -0.5, 3, 0.5]);
});

/** left, right, nice and slow */ const pedal = (i: number) => i % 72 < 36 ? gas(0, 0, +(i % 36 < 22)) : gas(+(i % 36 < 22));
for (const id of SHED) test(`${CAR_SPEC[id].name} gets going, and survives wild hands`, () => {
  const f = fixture(Surface.Gravel, (s, d) => 0.9 * Math.sin(s * 0.09) + 0.3 * Math.cos(0.21 * d)), v = f.vehicle(id), c = v.state, events: SimEvent[] = [];
  v.place(0); for (let i = 0; i < 480; i++) v.step(dt, id === 'secondwind' ? pedal(i) : gas(), events); expect(c.speed).toBeGreaterThan(6);
  let bits = 11; const chance = () => (bits = Math.imul(bits, 1664525) + 1013904223 | 0) / 4294967296 + 0.5;
  for (let i = 0, u = gas(); i < 12000; i++) {
    if (i % 1200 === 0) v.place(chance() * 100); if (i % 24 === 0) u = { ...gas(chance(), chance() * 2 - 1, chance() > 0.8 ? 1 : 0, chance() > 0.9 ? 1 : 0), aero: chance() > 0.5 }; v.step(dt, u, events);
    if (![...c.pos, ...c.quat, ...c.vel, ...c.angVel, ...(c.shed ?? [])].every(Number.isFinite) || Math.hypot(...c.vel) > 90 || c.pos[1] - f.ground.height(c.pos[0], c.pos[2]) > 12) throw new Error(`step ${i}: ${JSON.stringify(c)}`);
  }
});

test('everybody has a onesie of their own, and nobody beside you is a pig', () => {
  expect(new Set(CO_DRIVERS.map(id => ONESIE[id].animal)).size).toBe(CO_DRIVERS.length);
  expect([mateOf('gran'), mateOf('off'), mateOf()]).toEqual(['gran', 'rory', 'rory']); expect(ONESIE.rory.animal).toBe('pig');
});
