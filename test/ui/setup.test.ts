import { expect, test } from 'bun:test';
import { suits } from '../../src/shared/fit.ts';
import { STAGES } from '../../src/stage/stages.ts';
import { fitWords, thumbsFor } from '../../src/ui/setup.ts';

test('three thumbs to collect on every road; the team starts with one', () => {
  for (const spec of STAGES) {
    const want = suits(spec), wrong = { tyres: want.tyres === 'snow' ? 'road' : 'snow', springs: 0, gears: 0 } as const;
    expect([thumbsFor(wrong, spec), thumbsFor({ tyres: 'team', springs: 0, gears: 0 }, spec), thumbsFor({ ...want, gears: 0 }, spec), thumbsFor(want, spec)]).toEqual([0, 1, 2, 3]);
  }
});
test('a set-up in a word or two', () => {
  expect(fitWords({ tyres: 'team', springs: 0, gears: 0 })).toBe('Team');
  expect(fitWords({ tyres: 'snow', springs: -1, gears: 1 })).toBe('Snow \u00b7 Soft \u00b7 Fast');
  expect(fitWords({ tyres: 'team', springs: 1, gears: 0 })).toBe('Hard');
});
