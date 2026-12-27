import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, type El } from './page.ts';
import { Hud } from '../../src/ui/hud.ts';
import type { Ctx } from '../../src/ui/core.ts';
import type { HudFrame } from '../../src/ui/types.ts';

beforeAll(open); afterAll(close);

import { CARS, CAR_SPEC, limitOf } from '../../src/contracts.ts';
import { asBuilt, fraction, topOf, yearOf } from '../../src/ui/hud/scales.ts';

function panel() {
  const hud = new Hud({ device: 'keyboard', signs: 'letters', host: { sound() {}, resetCar() {} } } as unknown as Ctx);
  const f: HudFrame = { speed: 20, gear: 1, rpm: 6000, rpmRedline: 0, rpmMax: 0, shiftLight: false, time: 1, countdown: -10, s: 0, penalty: 0, wrongWay: false, resetPrompt: false, photoHint: false, ghostGap: NaN, ghostS: NaN };
  const see = (more: Partial<HudFrame>) => { Object.assign(f, more); hud.frame(f); return (hud.el as unknown as El).querySelector('.foc-face')!; };
  return { hud, see };
}

test('the power meter crosses zero when the car gives some back, even with the pedal down at the line', () => {
  const { hud, see } = panel();
  hud.setCar('twostep');
  const meter = see({ power: .55, kw: 0 });
  expect(meter.querySelector('.gear')!.textContent).toBe('D');
  expect(meter.querySelector('.load')!.textContent).toBe('0');
  expect(see({ kw: 176 })).toBe(meter);
  expect(meter.querySelector('.load')!.textContent).toBe('176');
  expect(see({ kw: -81 }).classList.contains('wins')).toBe(true);
  expect(meter.querySelector('.load')!.textContent).toBe('-81');
  expect(see({ kw: 54, gear: -1 }).querySelector('.gear')!.textContent).toBe('R');
  expect(meter.classList.contains('wins')).toBe(false);
  hud.setCar('oni');
  const t = see({ power: undefined, kw: undefined, gear: 3, rpm: 4000, rpmMax: 8000, rpmRedline: 7000 });
  expect(t.classList.contains('power')).toBe(false);
  expect(t.querySelector('.gear')!.textContent).toBe('3');
  expect(t.querySelector('.hand')!.style.transform).toBe('rotate(0deg)');
  expect(see({ rpm: 7400, shiftLight: true }).classList.contains('shift')).toBe(true);
  expect(t.querySelector('.speed')!.textContent).toBe('45');
  hud.setUnits('kmh');
  expect(see({}).querySelector('.speed')!.textContent).toBe('72');
});

test('every car has an age, a working gear display and room on the dial beyond its limiter', () => {
  const { hud, see } = panel();
  for (const id of CARS) {
    expect(yearOf(id)).toBeWithin(1900, 2100);
    hud.setCar(id);
    for (const real of [false, true]) {
      const limit = limitOf(id, real), high = topOf(limit);
      expect(high).toBeGreaterThan(limit);
      expect(high - limit).toBeLessThanOrEqual(1000);
      expect(fraction({ low: 0, high, red: limit - 600, step: 1000 }, limit)).toBeLessThan(1);
      const dial = see({ rpm: limit, rpmMax: high, rpmRedline: limit - 600, gear: 2, power: CAR_SPEC[id].electric ? 1 : undefined });
      expect(dial.classList.contains(asBuilt(id))).toBe(true);
      expect(dial.querySelector('.gear')!.textContent).toBe(CAR_SPEC[id].electric ? 'D' : '2');
    }
  }
  expect(asBuilt('biscuit')).toBe('chrome');
  expect(asBuilt('cabbage')).toBe('square');
  expect(asBuilt('twostep')).toBe('screen');
  expect(asBuilt('peregrine')).toBe('works');
});
