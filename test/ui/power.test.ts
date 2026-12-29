import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, type El } from './page.ts';
import { NOSE, NOSE_PARTS } from '../../src/shared/ascent.ts';
import { Hud } from '../../src/ui/hud.ts';
import type { Ctx } from '../../src/ui/core.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { STAGES } from '../../src/stage/stages.ts';
import { createOwned } from '../../src/sim/workshop.ts';
import { newFit } from '../../src/shared/privateer/motor.ts';
import { fixture } from '../sim/fixture.ts';
import { makePreview } from '../../src/game/rules.ts';
import type { HudFrame } from '../../src/ui/types.ts';

beforeAll(open); afterAll(close);

import { Surface, ALL_CARS, CAR_SPEC, limitOf } from '../../src/contracts.ts';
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
  for (const id of ALL_CARS) {
    if (id === 'soletrader') expect(yearOf(id)).toBeLessThan(0);
    else expect(yearOf(id)).toBeWithin(1900, 2100);
    hud.setCar(id);
    if (id === 'secondwind') { see({}); expect((hud.el as unknown as El).querySelector('.foc-pedals')).toBeTruthy(); continue; } // two pedals where others have a dial
    for (const real of [false, true]) {
      const limit = limitOf(id, real), high = topOf(limit);
      expect(high).toBeGreaterThan(limit);
      expect(high - limit).toBeLessThanOrEqual(1000);
      expect(fraction({ low: 0, high, red: limit - 600, step: 1000 }, limit)).toBeLessThan(1);
      const dial = see({ rpm: limit, rpmMax: high, rpmRedline: limit - 600, gear: 2, power: CAR_SPEC[id].electric ? 1 : undefined });
      expect(dial.classList.contains(asBuilt(id))).toBe(true);
      expect(dial.querySelector('.gear')!.textContent).toBe(id === 'soletrader' ? '' : CAR_SPEC[id].electric ? 'D' : '2');
    }
  }
  expect(asBuilt('biscuit')).toBe('chrome');
  expect(asBuilt('cabbage')).toBe('square');
  expect(asBuilt('twostep')).toBe('screen');
  expect(asBuilt('peregrine')).toBe('works');
});

test('the mountain shows the height and names each place on the way up', () => {
  const { hud, see } = panel(), el = hud.el as unknown as El, pose = vehicleState(), splits = NOSE_PARTS.slice(1).map(p => p[0]);
  const run = { spec: NOSE, notes: [], ghost: false, record: null,
    preview: { length: NOSE.length, xz: new Float32Array(6), y: new Float32Array([4, 340, 710]), surfaces: [], medals: { gold: 316, silver: 460, bronze: 1006 }, splits } };
  hud.setUnits('kmh'); hud.setCar('conker'); hud.begin(run);
  expect(el.classList.contains('ascent')).toBe(true);
  pose.pos[1] = 321.7; see({ s: 3400, pose });
  const next = el.querySelector('.next')!;
  expect(next.textContent).toBe('Height 321 mThe ladder · 510 m');
  for (const [i, s] of splits.entries()) {
    see({ s: s - 30 }); expect(next.textContent).toContain(NOSE_PARTS[i + 1]![1]);
    hud.showSplit({ index: i, time: 136, delta: -1, finish: false, against: 'best' });
    expect(el.querySelector('.foc-split')!.textContent).toContain(NOSE_PARTS[i + 1]![1]);
  }
  hud.setUnits('mph'); pose.pos[1] = 701.9; see({ s: 6700 });
  expect(next.textContent).toBe('Height 701 mFinish · 30 yd');
  hud.begin({ ...run, spec: STAGES[0]! }); see({ s: 0 });
  expect(el.classList.contains('ascent')).toBe(false);
  expect(next.textContent).toContain('Split 1'); expect(next.textContent).not.toContain('Height');
});

test('the trip keeps turning on the way back and the distance returns to the previous split', () => {
  const { hud, see } = panel(), el = hud.el as unknown as El;
  hud.setUnits('kmh');
  const run = { spec: STAGES[0], notes: [], ghost: false, record: null,
    preview: { length: 1000, xz: new Float32Array(6), y: new Float32Array([0, 1, 0]), surfaces: [], medals: { gold: 30, silver: 50, bronze: 80 }, splits: [300, 700] } };
  hud.begin({ ...run, dials: { car: 'vesper', top: 200, high: 8000, red: 6400, night: false, out: 0, back: 0, blown: true, odometer: 123456 } });
  see({ s: 280, trip: 340 });
  expect(el.querySelector('.next')!.textContent).toBe('Trip 0.34 kmSplit 1 · 20 m');
  see({ s: 300, trip: 360 });
  expect(el.querySelector('.next')!.textContent).toContain('Split 2 · 400 m');
  see({ s: 249, trip: 411 });
  expect(el.querySelector('.next')!.textContent).toBe('Trip 0.41 kmSplit 1 · 60 m');
  hud.setUnits('mph');
  see({ s: 900, trip: 1080 });
  expect(el.querySelector('.next')!.textContent).toBe('Trip 0.67 miFinish · 110 yd');
  hud.begin(run);
  expect(see({}).textContent).toContain('TRIP');
  expect(el.querySelector('.next')!.textContent).toBe('Finish · 110 yd');
});

test('the tyre lamp waits for the next start even if the tread goes on this road', () => {
  const { hud, see } = panel(), { stage, ground } = fixture();
  const start = (tyres: number) => createOwned(stage, ground, { id: 'pip', ills: { tyres }, parts: {}, fit: newFit(), side: 1 }).strain;
  const lamp = () => (hud.el as unknown as El).querySelectorAll('.tells span').find(e => (e as unknown as HTMLElement).title === 'Worn tyres')!;
  const strain = start(.24); see({ strain }); expect(lamp().hidden).toBe(true);
  strain.ills.tyres = .26; see({ strain }); expect(lamp().hidden).toBe(true);
  see({ strain: start(.26) }); expect(lamp().hidden).toBe(false);
});

test('a brief intervention lights a lamp, an enabled aid on its own does not', () => {
  const { hud, see } = panel(), el = hud.el as unknown as El, pose = vehicleState();
  const names = () => el.querySelectorAll('.tells span').filter(e => !e.hidden).map(e => (e as unknown as HTMLElement).title);
  const aids = { kw: 0, abs: false, tc: false, stability: false };
  see({ pose, aids });
  expect(names()).toEqual([]);
  aids.abs = true; pose.handbrake = 1;
  see({ time: 5 });
  expect(names()).toEqual(['Handbrake', 'ABS']);
  pose.handbrake = 0; aids.abs = false;
  see({ time: 5.1 }); expect(names()).toEqual(['ABS']);
  pose.wheels[2].surface = Surface.Ice; pose.wheels[2].contact = true;
  see({ time: 5.3, lamps: true }); expect(names()).toEqual(['Ice or snow', 'Lamps']);
  pose.wheels[2].contact = false;
  see({ lamps: false }); expect(names()).toEqual([]);
});

test('all four rivals remain visible on a circuit even if they are level', () => {
  const { hud, see } = panel(), el = hud.el as unknown as El, { stage } = fixture();
  const others = Array.from({ length: 4 }, () => ({ car: vehicleState() }));
  const info = { spec: stage.spec, notes: [], ghost: false, record: null, preview: makePreview(stage.road, [500, 1000]) };
  hud.begin({ ...info, roads: { road: stage.road, once: stage.road } });
  see({ s: 3, race: { place: 1, of: 5, lap: 1, laps: 3, joker: false }, others });
  const field = el.querySelector('.foc-field')!, card = field.querySelector('.card')!; expect(field.textContent).toContain('Lap1 of 3'); expect(card.classList.contains('none')).toBe(false);
  see({ race: { place: 1, of: 5, lap: 1, laps: 1, joker: null } }); expect(field.textContent).toContain('QualifyingOne lap'); expect(field.textContent).not.toContain('of 1'); expect(card.classList.contains('none')).toBe(true); // a heat: no joker to play
  see({ race: { place: 1, of: 5, lap: 1, laps: 4, joker: false } }); expect(field.textContent).toContain('Lap1 of 4'); expect(card.classList.contains('none')).toBe(false);
  const dots = el.querySelectorAll('.other').filter(e => !e.hidden);
  expect(new Set(dots.map(e => e.style.top)).size).toBe(4);
  const first = dots[0].style.transform;
  others[0].car.s = 450;
  see({ s: 300 });
  expect(dots[0].style.transform).not.toBe(first);
  expect(el.querySelector('.next')!.textContent).toStartWith('Line');
  hud.begin(info);
  expect(dots.every(dot => dot.hidden)).toBe(true);
});

test('the Plinth shows its feet and the breath left in the runners', () => {
  const { hud, see } = panel(), pose = vehicleState();
  hud.setCar('soletrader'); pose.shed = [1, .25, 1, 0];
  const dial = see({ pose }), bars = dial.querySelectorAll('.breath');
  const lit = () => bars.filter(b => b.getAttribute('opacity') === '1').length;
  expect(dial.classList.contains('feet')).toBe(true);
  expect(dial.textContent).not.toMatch(/RPM|1000|kW/);
  expect(lit()).toBe(10); expect(dial.querySelector('.speed')!.textContent).toBe('45');
  pose.shed[2] = .25;
  expect(see({ pose, gear: -1 }).querySelector('.gear')!.textContent).toBe('R');
  expect(lit()).toBe(3);
  pose.shed[2] = 0; see({ pose }); expect(lit()).toBe(0);
  hud.setCar('vesper'); expect(see({}).classList.contains('feet')).toBe(false);
});
