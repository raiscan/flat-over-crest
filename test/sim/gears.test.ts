import { expect, test } from 'bun:test';
import { Surface, type AidStep, type SimEvent, type SurfaceId, type VehicleState } from '../../src/contracts';
import { aidsFor } from '../../src/shared/privateer/tech';
import { readMotor } from '../../src/game/privateer';
import { LEVELS } from '../../src/shared/help';
import { Powertrain } from '../../src/sim/powertrain';
import { tuningFor } from '../../src/sim/tuning';
import { rig, tuned } from '../../src/sim/workshop';
import { dt, fixture, gas } from './fixture';

const all = (...names: string[]) => Object.fromEntries(names.map(n => [n, n]));
/** a much-modified hatchback from the career, with far more engine than its front wheels can hold */
const motor = (tc: AidStep) => ({ ...readMotor({ id: 'citizen' })!, year: 1997,
  ills: { discs: .125, sump: .089, clutch: .123, synchros: .05, body: .147, dampers: .099, engine: .124, steering: .003, tyres: .073, exhaust: .068 },
  parts: { engine: 3, suspension: 3, brakes: 2, body: 2, tyres: 2, guard: 1, harness: 1, diffs: 2, lamps: 1, cage: 1, extinguisher: 1, gearbox: 2 },
  fitted: ['ebd', 'tc'], set: { ebd: 2, tc }, fit: { tyres: 'gravel', springs: 0, gears: 0, engine: 0 }, knobs: { bias: -1 },
  kit: { ...all('ducts', 'intake', 'header', 'forged', 'bush', 'pump', 'jets', 'crank', 'oil', 'valve', 'gate', 'controller', 'mist', 'clutch'), tail: 'box', charger: 'scroll', cooler: 'air' },
}) as unknown as Parameters<typeof tuned>[0] & Parameters<typeof aidsFor>[0];

/** twelve seconds of full throttle on the flat: how often the engine runs into its limit, how fast it goes, and every gear change */
function pull(tc: AidStep, surface: SurfaceId, eager?: boolean) {
  const m = motor(tc), v = rig('citizen', tuned(m), surface), c = v.state, events: SimEvent[] = [], speeds: number[] = []; let hits = 0, was = false;
  v.setAids(aidsFor(m)); if (eager !== undefined) v.setAutoGears(true, eager);
  for (let i = 0; i < 720; i++) { v.step(dt, gas(), events); if (c.limiter && !was) hits++; was = c.limiter; speeds.push(c.speed); }
  return { hits, speeds, speed: c.speed, down: events.filter(e => e.type === 'shift' && e.to < e.from).length };
}

test('wheels that spin no longer hold the engine at its limit', () => {
  for (const [tc, surface] of [[1, Surface.Gravel], [1, Surface.Tarmac], [1, Surface.Snow], [2, Surface.Gravel]] as const) {
    const before = pull(tc, surface, false), now = pull(tc, surface, true);
    expect(now.hits).toBeLessThan(before.hits * .4); expect(now.speed).toBeGreaterThan(before.speed); expect(now.down).toBe(0);
  }
});

test('the computer drives with the old gearbox, and so does whoever has no traction control', () => {
  for (const tc of [1, 2] as const) expect(pull(tc, Surface.Gravel, false).speeds).toEqual(pull(tc, Surface.Gravel).speeds);
  expect(pull(0, Surface.Gravel, true).speeds).toEqual(pull(0, Surface.Gravel).speeds);
});

test('soft sand makes nobody change up and down without end', () => {
  // With the big engine their second gear is too long for this sand, and the limiter would ask for it again and again: the van's flat out, the coupe's at half throttle.
  for (const [id, help, pedal] of [['dripper', LEVELS.medium, 1], ['soprabito', LEVELS.light, .5]] as const) {
    const v = fixture(Surface.SoftSand).vehicle(id, tuningFor(id, { tyres: 'team', springs: 0, gears: 0, engine: 2 }, true)), events: SimEvent[] = [];
    v.setAids(help); v.setAutoGears(true, true); for (let i = 0; i < 720; i++) v.step(dt, gas(pedal), events);
    expect(events.flatMap(e => e.type === 'shift' ? [[e.from, e.to]] : [])).toEqual([[1, 2], [2, 1]]);
  }
});

test('a gear that had to come out waits for the road, unless the driver took it out', () => {
  const tuning = tuned(motor(1)), { drive: d } = tuning, c = fixture().vehicle('citizen').state, box = new Powertrain(tuning); box.eager = true;
  for (const w of c.wheels) w.contact = true;
  /** half a second with spinning wheels while the road goes by at this speed */
  const go = (speed: number, pedal = 1, brake = 0, hand = 0) => { for (let i = 0; i < 60; i++) { Object.assign(c, { speed, rpm: d.limit, limiter: true, handbrake: hand }); box.update(c, false, pedal, brake, 0, 0, []); } return c.gear; };
  const third = d.speeds[3]! / 3.6, soon = .88 * third, asked = 1.02 * third * d.shiftUp / d.limit, slow = .98 * d.speeds[4]! / 3.6 * d.shiftDown / d.limit;
  const again = (between: () => void) => { box.reset(); c.gear = 3; expect(go(soon)).toBe(4); between(); return go(soon); };
  expect(again(() => { expect(go(slow)).toBe(3); })).toBe(3);
  expect(again(() => { expect(go(slow, .3)).toBe(3); })).toBe(3);
  expect(again(() => { go(slow); expect(go(asked)).toBe(4); expect(go(slow)).toBe(3); })).toBe(4); // the road asked for it in between
  expect(again(() => { expect(go(asked)).toBe(4); expect(go(slow)).toBe(3); })).toBe(4);           // it had proved itself before it came out
  expect(again(() => { expect(go(slow, 0, 1)).toBe(3); })).toBe(4);                                // braking
  expect(again(() => { expect(go(slow, 1, 0, 1)).toBe(3); })).toBe(4);                             // a handbrake turn
  expect(again(() => { go(slow); go(0, 0, 1); expect(go(0, 0, 1)).toBe(-1); c.gear = 3; })).toBe(4); // reverse
});

test('what keeps the gear in: grip, a bend, the air, or a next gear that would come straight back out', () => {
  const tuning = tuned(motor(1)), { drive: d } = tuning;
  const after = (share: number, change: (c: VehicleState) => void = () => {}, eager = true, from = 3, own = tuning) => {
    const c = fixture().vehicle('citizen').state, box = new Powertrain(own); box.eager = eager;
    for (const w of c.wheels) w.contact = true;
    c.gear = from; c.speed = own.drive.speeds[from]! / 3.6 * share; c.rpm = own.drive.limit; c.limiter = true; change(c); box.update(c, false, 1, 0, 0, 0, []); return c.gear;
  };
  expect(after(.88)).toBe(4);
  expect(after(.88, undefined, false)).toBe(3);
  expect(after(.88, c => { c.limiter = false; })).toBe(3);
  expect(after(.8)).toBe(3);
  for (const turn of [-.3, .3]) expect(after(.88, c => { c.angVel[1] = turn; })).toBe(3);
  // only the wheels that push count
  expect(after(.88, c => { c.wheels[2]!.contact = c.wheels[3]!.contact = false; })).toBe(4);
  expect(after(.88, c => { c.wheels[0]!.contact = c.wheels[1]!.contact = false; })).toBe(3);
  const sidecar = tuningFor('sidekick'); // its chain turns the wheel on the right, the one on the left only holds the friend up
  expect(after(.88, c => { c.wheels[2]!.contact = false; }, true, 2, sidecar)).toBe(3);
  expect(after(.88, c => { c.wheels[3]!.contact = false; }, true, 2, sidecar)).toBe(2);
  // the first gears are far apart: the third would be out again at once
  const then = .84 * d.limit * d.speeds[2]! / d.speeds[3]!; expect(then).toBeLessThan(d.shiftDown * 1.04); expect(after(.84, undefined, true, 2)).toBe(2);
});
