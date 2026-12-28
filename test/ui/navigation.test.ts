import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, type El } from './page.ts';
import { type PaceNote } from '../../src/contracts.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { makePreview } from '../../src/game/rules.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import { Hud } from '../../src/ui/hud.ts';
import { arrival, Directions, heading } from '../../src/ui/hud/navigation.ts';
import { MOTORBIKES } from '../../src/shared/shed.ts';
import { navigation } from '../../src/ui/hud/scales.ts';
import type { Ctx } from '../../src/ui/core.ts';
import type { HudFrame } from '../../src/ui/types.ts';
import { fixture } from '../sim/fixture.ts';

beforeAll(open); afterAll(close);

test('the year on the papers decides which satnav was fitted', () => {
  expect(navigation('teatime')).toBe('portable');
  expect(navigation('teatime', 'car', 2004)).toBe('off');
  expect(navigation('teatime', 'car', 2005)).toBe('portable');
  expect(navigation('errand', 'always')).toBe('portable');
  expect(navigation('baram')).toBe('built-in');
  expect(navigation('twostep', 'never')).toBe('off');
});

test('of our motorbikes only the Carry-On has a satnav, unless the player says always or never', () => {
  const ours = MOTORBIKES.filter(id => !['puddle', 'margherita', 'sidekick'].includes(id)); expect(ours.length).toBeGreaterThan(7);
  expect(ours.filter(id => navigation(id) !== 'off')).toEqual(['carryon']);
  for (const id of ours) { expect(navigation(id, 'never')).toBe('off'); expect(navigation(id, 'always')).not.toBe('off'); }
});

test('a driver facing west sees the road to the north on the right', () => {
  const yaw = heading([0, Math.SQRT1_2, 0, Math.SQRT1_2]);
  expect(yaw).toBeCloseTo(Math.PI / 2);
  expect(heading([0, 0, 0, 1])).toBeCloseTo(0);
  expect(heading([0, -Math.SQRT1_2, 0, Math.SQRT1_2])).toBeCloseTo(-yaw);
});

test('at the silver pace the estimate holds steady, adding time only once for a penalty', () => {
  expect(arrival(2000, 100, -4, 0, 0)).toBe(100);
  expect(arrival(2000, 100, 800, 40, 0)).toBe(100);
  expect(arrival(2000, 100, 800, 45, 5)).toBe(105);
  expect(arrival(2000, 100, 800, 61, 0)).toBeGreaterThan(110);
  expect(arrival(2000, 100, 2001, 143, 5)).toBe(143);
});

test('cutting a corner gets no remark, a field gets one and the destination gets the last word', () => {
  const box = new Directions();
  expect(box.remark(3, 2000, false, true)).toBe('');
  expect(box.remark(4, 1900, false, false)).toBe('');
  expect(box.remark(12, 1700, false, true)).toBe('');
  expect(box.remark(14, 1690, false, true)).toBe('Recalculating');
  expect(box.remark(18, 1690, true, true)).toBe('');
  expect(box.remark(60, 1400, true, false)).toBe('Make a U-turn where possible');
  expect(box.remark(111, 5, false, false)).toBe('You have reached your destination');
  expect(box.remark(117, 2, false, false)).toBe('');
});

test('changing satnav or units in a pause updates the first bend without changing the instruments', () => {
  const { stage } = fixture(), { road, spec } = stage;
  const hud = new Hud({ device: 'keyboard', signs: 'letters', host: { sound() {}, resetCar() {} } } as unknown as Ctx);
  const el = hud.el as unknown as El;
  const note: PaceNote = { s: 115, apex: 130, kind: 'corner', dir: 'L', grade: 2, mods: [], gap: 60, into: false, voice: [], text: 'Left two' };
  const settings = { ...DEFAULTS, car: 'errand' as const, instruments: 'works' as const };
  hud.choose(settings);
  hud.begin({ spec, roads: { road }, notes: [note], ghost: false, record: null, preview: makePreview(road) });
  const frame: HudFrame = { pose: vehicleState(), speed: 0, gear: 1, rpm: 800, rpmRedline: 5000, rpmMax: 6000, shiftLight: false, time: 0, countdown: 3, s: 15, penalty: 0, wrongWay: false, resetPrompt: false, photoHint: false, ghostGap: NaN, ghostS: NaN };
  hud.frame(frame);
  expect(el.querySelector('.foc-nav')).toBeNull();
  const face = el.querySelector('.foc-face');
  hud.choose({ ...settings, satnav: 'always' }); hud.frame(frame);
  expect(el.querySelector('.foc-face')).toBe(face);
  expect(el.querySelector('.foc-nav .head')!.textContent).toStartWith('110 yd');
  expect(el.querySelector('.foc-nav path')!.getAttribute('transform')).toContain('scale(-1');
  hud.setUnits('kmh'); hud.frame(frame);
  expect(el.querySelector('.foc-nav .head')!.textContent).toStartWith('100 m');
  frame.s = 190; hud.frame(frame);
  expect(el.querySelector('.foc-nav .head')!.textContent).toStartWith('1310 m');
  hud.choose({ ...settings, satnav: 'never' }); hud.frame(frame);
  expect(el.querySelector('.foc-nav')).toBeNull();
  expect(el.querySelector('.works')).not.toBeNull();
});

test('out in the open the sign for something far ahead comes up only when it matters; on every other road at once', () => {
  const { stage } = fixture(), { road, spec } = stage, frame: HudFrame = { pose: vehicleState(), speed: 0, gear: 1, rpm: 800, rpmRedline: 5000, rpmMax: 6000, shiftLight: false, time: 0, countdown: 3, s: 15, penalty: 0, wrongWay: false, resetPrompt: false, photoHint: false, ghostGap: NaN, ghostS: NaN };
  const shown = (from: number | undefined, s: number) => {
    const hud = new Hud({ device: 'keyboard', signs: 'letters', host: { sound() {}, resetCar() {} } } as unknown as Ctx), note: PaceNote = { s: 1500, apex: 1510, kind: 'jump', mods: [], gap: 60, into: false, voice: [], text: 'Jump', ...from !== undefined && { from } };
    hud.choose({ ...DEFAULTS }); hud.begin({ spec, roads: { road }, notes: [note], ghost: false, record: null, preview: makePreview(road) }); frame.s = s; hud.frame(frame); const cell = (hud.el as unknown as El).querySelector('.foc-note-cell')!; return !cell.classList.contains('early') && cell.classList.contains('s0');
  };
  expect(shown(undefined, 15)).toBe(true); expect(shown(1120, 15)).toBe(false); expect(shown(1120, 1119)).toBe(false); expect(shown(1120, 1121)).toBe(true);
});

test('the automatic screen leaves room to see the car alongside, Always keeps the larger map', () => {
  const { stage } = fixture(), { road, spec } = stage;
  const hud = new Hud({ device: 'keyboard', signs: 'letters', host: { sound() {}, resetCar() {} } } as unknown as Ctx);
  const el = hud.el as unknown as El;
  hud.choose({ ...DEFAULTS, car: 'cricket' });
  hud.begin({ spec, roads: { road, once: road }, notes: [], ghost: false, record: null, preview: makePreview(road) });
  expect(el.querySelector('.small-lap')).not.toBeNull();
  hud.choose({ ...DEFAULTS, car: 'cricket', satnav: 'always' });
  expect(el.querySelector('.small-lap')).toBeNull();
  expect(el.querySelector('.foc-nav')).not.toBeNull();
});
