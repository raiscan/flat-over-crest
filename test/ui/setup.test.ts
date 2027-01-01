import { close, open } from './page.ts';
import { NOSE } from '../../src/shared/nose.ts';
import { TRUCKS } from '../../src/contracts.ts';
import type { Ctx } from '../../src/ui/core.ts';
import { expect, test } from 'bun:test';
import { suits } from '../../src/shared/fit.ts';
import { mayRace } from '../../src/shared/rwc.ts';
import { EVERY, otherWay, randomStage, STAGES } from '../../src/stage/stages.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import { STRIPS } from '../../src/shared/strip.ts';
import { fitWords, thumbsFor, SetupScreen } from '../../src/ui/setup.ts';

test('three thumbs to collect on every road; the team starts with one', () => {
  for (const spec of [...STAGES, NOSE]) {
    const want = suits(spec), wrong = { tyres: want.tyres === 'snow' ? 'road' : 'snow', springs: 0, gears: 0 } as const;
    expect([thumbsFor(wrong, spec), thumbsFor({ tyres: 'team', springs: 0, gears: 0 }, spec), thumbsFor({ ...want, gears: 0 }, spec), thumbsFor(want, spec)]).toEqual([0, 1, 2, 3]);
  }
});
test('a real van or the old banger wants short gears everywhere but on the long lap', () => {
  for (const spec of STAGES) { for (const car of ['pip', 'errand', 'dripper'] as const) { expect(suits(spec, car, true).gears).toBe(spec.place === 'island' ? 1 : -1); expect(suits(spec, car, false)).toEqual(suits(spec)); } for (const car of ['vesper', 'dorata', 'midge'] as const) expect(suits(spec, car, true)).toEqual(suits(spec)); }
  const x = { ...structuredClone(DEFAULTS), car: 'dripper' as const, real: true }, spec = STAGES.find(s => s.id === 'jarvi-1')!, fit = { ...suits(spec), gears: -1 } as const; expect(thumbsFor(fit, spec, x)).toBe(3); expect(thumbsFor(fit, spec, { ...x, real: false })).toBe(2);
});
test('the Daft pulls out of bends in short gears and still gets the long set on the fast roads', () => {
  const long = ['coast-1', 'coast-2', 'savanna-1', 'island-1', 'dunes-1', 'salt-1', 'storm-1'];
  const roads = EVERY.filter(spec => mayRace('daft', spec, { rwc: true, rxwc: true }));
  for (const spec of [...roads, NOSE]) for (const real of [false, true]) {
    const fit = { ...suits(spec), gears: long.includes(spec.id) ? 1 : -1 } as const;
    expect(thumbsFor(fit, spec, { ...DEFAULTS, car: 'daft', real }), spec.id).toBe(3);
    expect(suits(spec, 'grandad', real)).toEqual(suits(spec));
  }
  for (const spec of roads.filter(s => ['coast-1', 'coast-2', 'savanna-2'].includes(s.id)).map(otherWay)) for (const real of [false, true]) {
    const fit = { ...suits(spec), gears: spec.id === 'coast-2-back' ? 1 : -1 } as const;
    expect(thumbsFor(fit, spec, { ...DEFAULTS, car: 'daft', real }), spec.id).toBe(3);
  }
  expect(suits(randomStage('yards-0.3', 'coast', 2700, 0.3), 'daft').gears).toBe(-1);
  expect(suits(randomStage('yards-0.65', 'savanna', 2700, 0.65), 'daft').gears).toBe(1);
});
test('on the drag strip the team has fitted the right gears, unless somebody chose others', () => {
  for (const spec of STRIPS) for (const car of ['vesper', 'pip', 'highc'] as const) {
    const x = { ...DEFAULTS, car }, want = suits(spec, car), n = (gears: -1 | 0 | 1) => thumbsFor({ tyres: 'team', springs: 1, gears }, spec, x);
    expect(n(0)).toBe(3); expect(n(want.gears)).toBe(3); for (const g of [-1, 1] as const) if (g !== want.gears) expect(n(g)).toBe(2);
  }
  open();
  try {
    const settings = structuredClone(DEFAULTS), ctx = { host: { sound() {}, getSettings: () => settings }, device: 'keyboard', signs: 'letters', mind: () => STRIPS[0]!, consider() {}, insist() {}, settings: () => settings, change(edit: (x: typeof settings) => void) { edit(settings); } } as unknown as Ctx;
    const page = new SetupScreen(ctx); page.enter(); page.nav('down'); page.nav('down'); expect(page.says()).toEqual(['Gears', 'Normal', 'The team picks the gears for you.']);
    page.nav('left'); expect(page.says()[1]).toBe('Bends'); expect(page.says()[2]).toStartWith('Short gears'); expect(settings.cars.vesper.fit.gears).toBe(-1);
  } finally { close(); }
});
test('a set-up in a word or two', () => {
  expect(fitWords({ tyres: 'team', springs: 0, gears: 0 })).toBe('Team');
  expect(fitWords({ tyres: 'snow', springs: -1, gears: 1 })).toBe('Snow \u00b7 Soft \u00b7 Fast');
  expect(fitWords({ tyres: 'team', springs: 1, gears: 0 })).toBe('Hard');
});

test('changing vehicles changes the snow picture and the spoken note together', () => {
  open();
  try {
    const settings = structuredClone(DEFAULTS), screen = new SetupScreen({ device: 'keyboard', settings: () => settings, mind: () => STAGES[0], consider() {}, host: {} } as unknown as Ctx);
    for (const id of ['vesper', ...TRUCKS, 'moonster', 'settee', 'bull', 'pip'] as const) {
      settings.car = id; const fit = settings.cars[id].fit, ribs = id === 'moonster' || TRUCKS.some(t => t === id), chains = id === 'bull' || ribs;
      fit.tyres = 'snow'; screen.enter();
      const snow = screen.el.querySelectorAll('.foc-tile')[3].firstElementChild!;
      expect(screen.says()[2]).toContain(chains ? 'chains' : 'spikes');
      expect(!!snow.querySelector('circle')).toBe(!chains);
      expect([...snow.querySelectorAll('ellipse')].some(e => e.getAttribute('stroke-dasharray'))).toBe(chains);
      fit.tyres = 'road'; expect(screen.says()[2].includes('ribs')).toBe(ribs);
      fit.tyres = 'gravel'; expect(screen.says()[2].includes('bars')).toBe(id === 'bull' || id === 'moonster');
    }
  } finally { close(); }
});

test('a set of wide tyres for the quad, then the usual ones when the driver changes back', () => {
  open();
  try {
    const settings = structuredClone(DEFAULTS), page = new SetupScreen({ device: 'keyboard', signs: 'letters', host: { sound() {} }, bound: () => null, settings: () => settings, change: (edit: (x: typeof settings) => void) => edit(settings), mind: () => STAGES[0], consider() {}, insist() {} } as unknown as Ctx);
    const blocks = () => page.el.querySelectorAll('.foc-tile')[3]!.querySelectorAll('.pic circle').length;
    settings.car = 'vesper'; page.enter(); const before = blocks(); page.leave();
    settings.car = 'six'; page.enter(); expect(page.el.querySelector('.title')!.textContent).toBe('Set up the bike'); expect(blocks()).toBeGreaterThan(before);
    for (const what of ['blocks', 'grooves', 'studs']) { page.nav('right'); expect(page.says()[2]).toContain(what); }
    page.leave(); settings.car = 'vesper'; page.enter(); expect(blocks()).toBe(before); expect(page.el.querySelector('.where b')!.textContent).toBe('Set up the car');
  } finally { close(); }
});
