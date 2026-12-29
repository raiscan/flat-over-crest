import { expect, test } from 'bun:test';
import { Surface, type SimEvent } from '../../src/contracts';
import { LEVELS } from '../../src/shared/help';
import { QUADS, type Quad } from '../../src/shared/quads';
import { referenceTime } from '../../src/sim';
import { fixture, gas, dt, run, winding } from './fixture';
import { jump, slipAngle } from './measure';

test('the solid back axle spins both wheels together as the rider hangs off to the inside', () => {
  const slide = (pedal: number) => {
    const v = fixture().vehicle('candles'), c = v.state, [, , left, right] = c.wheels;
    v.place(0, 0, true, 17); v.setAids(LEVELS.off);
    run(v, 68, gas(pedal, .65));
    expect(left.spinRate).toBe(right.spinRate); expect(left.spin).toBe(right.spin);
    return { hang: c.shed![2], angle: Math.abs(slipAngle(c)), away: c.shed![1] };
  };
  const loose = slide(.8); expect(loose.away).toBe(0); expect(loose.hang).toBeGreaterThan(.2);
  expect(loose.angle).toBeGreaterThan(25); expect(slide(1).angle).toBeLessThan(loose.angle);
  const over = jump(undefined, 'candles'); expect(over.airtime).toBeGreaterThan(.75); expect(over.upright).toBe(true);
});

test('too much lock on tar lifts the inside wheels, then the rider gets back on', () => {
  for (const level of ['off', 'strong', 'full'] as const) {
    const v = fixture(Surface.Tarmac).vehicle('candles'), events: SimEvent[] = [];
    v.place(0, 0, true, 18); v.setAids(LEVELS[level]);
    let lifts = 0;
    for (let i = 0; i < 105; i++) {
      v.step(dt, gas(.17, .8), events);
      if (v.state.wheels.some(w => !w.contact)) lifts++;
    }
    expect(lifts > 0).toBe(level === 'off');
    run(v, 100, gas(.3), events);
    expect(events.flatMap(e => e.type === 'trick' ? [e.what] : [])).toEqual(level === 'off' ? ['fall', 'mount'] : []);
  }
});

for (const id of Object.keys(QUADS) as Quad[]) test(id + ' goes round the bends with the robot or just the throttle', () => {
  for (const surface of [Surface.Gravel, Surface.Tarmac, Surface.Snow, Surface.Sand]) {
    const { stage, ground } = fixture(surface, undefined, winding, 600);
    expect(referenceTime(stage, ground, 1, id)).toBeLessThan(90);
    const v = fixture(surface, undefined, winding, 600).vehicle(id), events: SimEvent[] = [];
    v.setAids(LEVELS.full);
    for (let i = 0; i < 5400 && v.state.s < 600; i++) v.step(dt, gas(), events);
    expect(v.state.s).toBeGreaterThanOrEqual(600); expect(v.state.shed![1]).toBe(0);
  }
});
