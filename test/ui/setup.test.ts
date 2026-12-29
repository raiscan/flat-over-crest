import { expect, test } from 'bun:test';
import { suits } from '../../src/shared/fit.ts';
import { mayRace } from '../../src/shared/rwc.ts';
import { EVERY, randomStage, STAGES } from '../../src/stage/stages.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import { fitWords, thumbsFor } from '../../src/ui/setup.ts';

test('three thumbs to collect on every road; the team starts with one', () => {
  for (const spec of STAGES) {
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
  for (const spec of roads) for (const real of [false, true]) {
    const fit = { ...suits(spec), gears: long.includes(spec.id) ? 1 : -1 } as const;
    expect(thumbsFor(fit, spec, { ...DEFAULTS, car: 'daft', real }), spec.id).toBe(3);
    expect(suits(spec, 'grandad', real)).toEqual(suits(spec));
  }
  expect(suits(randomStage('yards-0.3', 'coast', 2700, 0.3), 'daft').gears).toBe(-1);
  expect(suits(randomStage('yards-0.65', 'savanna', 2700, 0.65), 'daft').gears).toBe(1);
});
test('a set-up in a word or two', () => {
  expect(fitWords({ tyres: 'team', springs: 0, gears: 0 })).toBe('Team');
  expect(fitWords({ tyres: 'snow', springs: -1, gears: 1 })).toBe('Snow \u00b7 Soft \u00b7 Fast');
  expect(fitWords({ tyres: 'team', springs: 1, gears: 0 })).toBe('Hard');
});
