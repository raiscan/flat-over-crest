import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, type El } from './page.ts';
import { Hud } from '../../src/ui/hud.ts';
import type { Ctx } from '../../src/ui/core.ts';
import type { HudFrame } from '../../src/ui/types.ts';

beforeAll(open); afterAll(close);

test('an electric car shows a power bar and D, every other car its revs and its gear', () => {
  const hud = new Hud({ device: 'keyboard', signs: 'letters', host: { sound() {}, resetCar() {} } } as unknown as Ctx), el = hud.el as unknown as El, rev = el.querySelector('.foc-rev')!, fill = rev.querySelector('i')!;
  const f: HudFrame = { speed: 20, gear: 1, rpm: 6000, rpmRedline: 13400, rpmMax: 14000, shiftLight: false, time: 1, countdown: -10, s: 0, penalty: 0, wrongWay: false, resetPrompt: false, photoHint: false, ghostGap: NaN, ghostS: NaN };
  const see = (more: Partial<HudFrame>) => { Object.assign(f, more); hud.frame(f); return [el.querySelector('.gear')!.textContent, fill.style.transform, rev.classList.contains('wins')]; };
  hud.setCar('twostep'); expect(rev.classList.contains('power')).toBe(true);
  expect(see({ power: 0 })).toEqual(['D', 'translateX(32.5%) scaleX(0)', false]);
  expect(see({ power: 1 })).toEqual(['D', 'translateX(32.5%) scaleX(0.675)', false]);
  expect(see({ power: -1 })).toEqual(['D', 'translateX(0%) scaleX(0.325)', true]);      // back to the left end, and green
  expect(see({ power: 0.5, gear: -1 })).toEqual(['R', 'translateX(32.5%) scaleX(0.3375)', false]);
  hud.setCar('oni'); expect(rev.classList.contains('power')).toBe(false);
  expect(see({ power: undefined, gear: 3, rpm: 4000, rpmMax: 8000, rpmRedline: 7000 })).toEqual(['3', 'scaleX(0.5)', false]);
  expect(see({ rpm: 7400, shiftLight: true })[0]).toBe('3'); expect(rev.classList.contains('hot')).toBe(true); hud.setCar('twostep'); expect(rev.classList.contains('hot')).toBe(false);
});
