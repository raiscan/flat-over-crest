import { describe, expect, test } from 'bun:test';
import { Hit, Surface, type CarId, type Controls, type SimEvent } from '../../src/contracts.ts';
import { LINES, lineOf } from '../../src/shared/privateer/cars.ts';
import { FAULT, FAULTS, canHave, knock, thump, type FaultId, type Hurt } from '../../src/shared/privateer/faults.ts';
import { newFit } from '../../src/shared/privateer/motor.ts';
import { find } from '../../src/shared/privateer/paper.ts';
import { FULL, GROUPS, steps, type Parts } from '../../src/shared/privateer/parts.ts';
import { createVehicle } from '../../src/sim/vehicle.ts';
import { tuningFor } from '../../src/sim/tuning.ts';
import { bench, createOwned, sound, tuned, type Build } from '../../src/sim/workshop.ts';
import { Rng } from '../../src/shared/rng.ts';
import { fixture } from '../sim/fixture.ts';

const build = (id: Build['id'], parts: Parts = {}, ills: Build['ills'] = {}): Build => ({ id, parts, ills, side: 1, fit: newFit() });
/** those whose model is still being built as well */
const all = Object.keys(LINES) as CarId[], works = all.filter(id => !lineOf(id).humble);

describe('from the dealer to the works', () => {
  test('with every part a rally car is the works car, to the last digit, whatever is chosen for it', () => {
    for (const id of works) for (const fit of [newFit(), { tyres: 'snow', springs: 1, gears: -1, engine: 0 } as const]) expect(sound({ id, parts: FULL, fit })).toEqual(tuningFor(id, fit));
  });
  test('the works made every car lighter and stronger than the dealer had it', () => { for (const id of works) { const road = lineOf(id), b = bench(build(id, FULL)); expect(b.weight).toBeLessThan(road.kg); expect(b.power).toBeGreaterThan(road.kw); } });
  test('a car from the dealer weighs, pulls and shifts as its line says', () => { for (const id of all) { const b = bench(build(id)), l = lineOf(id); expect(b.weight).toBe(l.kg); expect(b.power).toBeCloseTo(l.kw, 5); expect(b.shift).toBe(l.shift); expect(b.sprint).toBeLessThan(20); } });
  test('60 mph comes a little before 100 km/h, and is a little easier to lose again', () => { for (const id of all) for (const parts of [{}, FULL]) { const { sprint, stop, sixty } = bench(build(id, parts)); expect(sixty.sprint / sprint).toBeWithin(0.85, 0.99); expect(sixty.stop / stop).toBeWithin(0.88, 0.96); } });
  test('no step makes it slower off the line or longer to stop than it was at the dealer\'s', () => {
    for (const id of ['vesper', 'pip'] as const) { const road = bench(build(id)); for (const g of GROUPS) for (let n = 1; n <= steps(g); n++) { const b = bench(build(id, { [g]: n })); expect(b.power).toBeGreaterThanOrEqual(road.power - 1e-9); expect(b.sprint).toBeLessThan(road.sprint * 1.02 + 0.05); expect(b.stop).toBeLessThan(road.stop * 1.05); } expect(bench(build(id, FULL)).sprint).toBeLessThan(road.sprint * 0.75); }
  });
});

describe('faults', () => {
  test('every one that can be felt changes the car, or what the road does to it', () => {
    const whole = tuned(build('vesper')), onTheRoad: FaultId[] = ['radiator', 'sump', 'wiring', 'lamp']; for (const f of FAULTS) { const ill = tuned(build('vesper', {}, { [f]: 0.8 })); if (FAULT[f].quiet || onTheRoad.includes(f)) expect(ill).toEqual(whole); else expect(ill).not.toEqual(whole); }
    expect(bench(build('vesper', {}, { engine: 0.9 })).sprint).toBeGreaterThan(bench(build('vesper')).sprint * 1.2); expect(bench(build('vesper', {}, { clutch: 0.95 })).sprint).toBeGreaterThan(bench(build('vesper')).sprint * 1.05); expect(bench(build('vesper', {}, { discs: 1, tyres: 1 })).stop).toBeGreaterThan(bench(build('vesper')).stop * 1.1);
  });
  test('it breaks where it is hit, and a guard is worth its weight', () => {
    const hits = (...how: Parameters<typeof knock> extends [...infer A, infer _T, Hurt] ? A : never) => { const all: Partial<Record<FaultId, number>> = {}; knock(...how, { guard: false, suspension: 0, cage: false }, (f, x) => { all[f] = (all[f] ?? 0) + x; }); return all; };
    const nose = hits(Hit.Tree, 15, 1, 0), side = hits(Hit.Tree, 15, 0, 1), tail = hits(Hit.Tree, 15, -1, 0); expect(nose.radiator).toBeGreaterThan(0.3); expect(nose.lamp).toBe(1); expect(side.steering).toBeGreaterThan(0.3); expect(side.radiator).toBeUndefined(); expect(tail.exhaust).toBeGreaterThan(0.3); expect(hits(Hit.Bush, 25, 1, 0)).toEqual({}); expect(hits(Hit.Tree, 2, 1, 0)).toEqual({});
    let bare = 0, plated = 0; thump(9, true, { guard: false, suspension: 0, cage: false }, (f, x) => { if (f === 'sump') bare += x; }); thump(9, true, { guard: true, suspension: 0, cage: false }, (f, x) => { if (f === 'sump') plated += x; }); expect(plated).toBeLessThan(bare * 0.2);
  });
});

describe('on the road', () => {
  const go: Controls = { steer: 0, throttle: 1, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false };
  const run = (m: Build, seconds: number, drive: Partial<Controls> = {}) => { const { stage, ground } = fixture(), car = createOwned(stage, ground, m), events: SimEvent[] = []; car.place(0); for (let i = 0; i < seconds * 60; i++) { events.length = 0; car.step(1 / 60, { ...go, ...drive }, events); } return car; };
  test('the works car with nothing wrong drives exactly as the game drives it', () => {
    const { stage, ground } = fixture(), a = createOwned(stage, ground, build('vesper', FULL)), b = createVehicle(stage, ground, 'vesper', newFit()), ea: SimEvent[] = [], eb: SimEvent[] = []; a.place(0); b.place(0);
    for (let i = 0; i < 240; i++) { const c = { ...go, steer: i > 60 ? 0.2 : 0 }; a.step(1 / 60, c, ea); b.step(1 / 60, c, eb); } expect(a.state.pos).toEqual(b.state.pos); expect(a.state.rpm).toBe(b.state.rpm);
  });
  test('bent steering pulls to its side, a hole in the radiator boils, and miles wear', () => {
    const left = run({ ...build('vesper', {}, { steering: 1 }), side: -1 }, 5, { throttle: 0.5 }), right = run({ ...build('vesper', {}, { steering: 1 }), side: 1 }, 5, { throttle: 0.5 }); expect(left.state.d).toBeLessThan(-0.3); expect(right.state.d).toBeGreaterThan(0.3);
    const hot = run(build('vesper', {}, { radiator: 1 }), 14), cool = run(build('vesper'), 14); expect(hot.strain.heat).toBeGreaterThan(cool.strain.heat * 1.3); expect(cool.strain.ills.tyres).toBeGreaterThan(0); expect(cool.strain.metres).toBeGreaterThan(100);
  });
  test('whoever has broken everything still creeps up the steepest hill, boiling, smoking and slipping', () => {
    for (const id of all) { // the career has no hill above 13 per cent. Not the steering: it would drive in circles
      const { stage, ground } = fixture(Surface.Gravel, s => Math.max(0, s) * 0.13), ills = Object.fromEntries(FAULTS.filter(f => canHave(id, f) && f !== 'steering').map(f => [f, 1])), car = createOwned(stage, ground, build(id, {}, ills)), events: SimEvent[] = []; car.place(0); let from = 0;
      for (let i = 0; i < 50 * 60; i++) { events.length = 0; car.step(1 / 60, go, events); if (i === 40 * 60) from = car.state.s; } if (id !== 'twostep') expect(car.strain.heat).toBeGreaterThan(1); expect([id, car.state.s - from > 10 * 2]).toEqual([id, true]);
    }
  });
  test('an electric car has no clutch to burn and no exhaust to lose, neither in the advertisement nor on the road', () => {
    const petrol: FaultId[] = ['engine', 'clutch', 'synchros', 'radiator', 'sump', 'exhaust'], seen = new Set<string>(); for (let n = 1; n < 60; n++) for (const f in find('twostep', new Rng(n), 1).ills) seen.add(f); expect(seen.size).toBeGreaterThan(7); for (const f of petrol) expect(seen.has(f)).toBe(false);
    const car = run(build('twostep'), 14).strain; expect(car.ills.tyres).toBeGreaterThan(0); expect(car.heat).toBeLessThan(0.6); for (const f of petrol) expect(car.ills[f]).toBeUndefined();
  });
});
