import { describe, expect, test } from 'bun:test';
import { ALL_CARS, CARS, CAR_SPEC, TYRES, type Fit } from '../../src/contracts';
import { fitted, suits } from '../../src/shared/fit';
import { createBot, createVehicle, referenceTime } from '../../src/sim';
import { TEAM, tuningFor } from '../../src/sim/tuning';
import { createGround, generateStage, STAGES } from '../../src/stage';
import { dt, fixture, winding } from './fixture';

const drives = (fit?: Fit, frames = 900) => {
  const { stage, ground } = fixture(undefined, undefined, winding), v = createVehicle(stage, ground, 'vesper', fit), bot = createBot(stage, .9, 'vesper', fit), c = v.state, out: number[] = [];
  let top = 0, rpm = 0;
  for (let i = 0; i < frames; i++) { v.step(dt, bot.control(c, dt), []); out.push(c.pos[0], c.pos[1], c.pos[2], c.rpm); top = Math.max(top, c.speed); rpm = Math.max(rpm, c.rpm); }
  return { out, top, rpm, s: c.s };
};

describe('tyres, springs and gears', () => {
  test('every machine there is has real gears in every set-up', () => {
    for (const id of ALL_CARS) for (const real of [false, true]) for (const gears of [-1, 0, 1] as const) for (const engine of [0, 3] as const) for (const [i, v] of tuningFor(id, { ...TEAM, gears, engine }, real).drive.speeds.entries()) expect(`${id} ${gears} ${engine} ${i} ${v > 0 && Number.isFinite(v)}`).toBe(`${id} ${gears} ${engine} ${i} true`);
  });
  test('as the team sends it out, a car is to the last bit the one the medals were driven with', () => {
    expect(drives(TEAM).out).toEqual(drives().out);
    for (const id of CARS) { const t = tuningFor(id); expect(tuningFor(id, { ...TEAM })).toEqual(t); expect(t.drive.pull).toEqual([1, 1, 0, 1]); expect(t.chassis.lift).toBe(0); }
  });
  test('soft springs hold the body up, hard ones low, and it stays there', () => {
    const rest = (springs: Fit['springs']) => { const v = fixture().vehicle(); const w = createVehicle(fixture().stage, fixture().ground, 'vesper', { ...TEAM, springs }); for (let i = 0; i < 240; i++) { v.step(dt, { steer: 0, throttle: 0, brake: 1, handbrake: 0, shiftUp: false, shiftDown: false }, []); w.step(dt, { steer: 0, throttle: 0, brake: 1, handbrake: 0, shiftUp: false, shiftDown: false }, []); } return w.state.pos[1] - v.state.pos[1]; };
    expect(rest(-1)).toBeWithin(.015, .04); expect(rest(1)).toBeWithin(-.04, -.015);
  });
  test('gears: first stays with short ones, and they end at about 130 km/h in every rally car; long ones go on for longer', () => {
    for (const id of CARS) {
      const [normal, short, long] = ([0, -1, 1] as const).map(gears => tuningFor(id, { ...TEAM, gears }).drive.speeds);
      expect(short.slice(0, 2)).toEqual(normal.slice(0, 2)); expect(short[6]).toBeWithin(...(CAR_SPEC[id].fan ? [260, 365] : [127, 140]) as [number, number]); expect(long[6] / normal[6]).toBeCloseTo(1.15);
      for (const v of [normal, short, long]) for (let i = 2; i < 7; i++) expect(v[i]).toBeGreaterThan(v[i - 1]);
    }
  });
  test('the team fits what the road asks for, and leaves alone what the player has chosen', () => {
    for (const spec of STAGES) { expect(fitted('team', spec)).toBe(suits(spec).tyres); for (const tyres of TYRES) expect(fitted(tyres, spec)).toBe(tyres); }
  });
});

// The promise of the thumbs in the garage: whoever follows all three is faster than with any one of them changed.
describe('thumbs-up', () => {
  for (const spec of STAGES) test(`${spec.id} likes them`, async () => {
    const stage = await generateStage(spec), ground = createGround(stage), want = suits(spec), time = (fit: Partial<Fit>) => referenceTime(stage, ground, 1, 'vesper', { ...TEAM, ...want, ...fit });
    const best = time({}), others = { team: time(TEAM), ...Object.fromEntries(TYRES.filter(t => t !== want.tyres).map(t => [t, time({ tyres: t })])), springs: time({ springs: -want.springs as Fit['springs'] }), gears: time({ gears: -want.gears as Fit['gears'] }) };
    console.log(spec.id, best.toFixed(1), Object.entries(others).map(([k, t]) => `${k} +${((t / best - 1) * 100).toFixed(2)} %`).join('   '));
    for (const [what, t] of Object.entries(others)) expect(t, what).toBeGreaterThan(best);
  }, 240000); // the island seven times over, on a machine that has other things to do
});
