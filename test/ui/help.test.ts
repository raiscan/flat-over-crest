import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, type El } from './page.ts';
import { HELP_LEVELS, type HelpLevel, type Settings } from '../../src/contracts.ts';
import { LEVELS } from '../../src/shared/help.ts';
import type { Ctx } from '../../src/ui/core.ts';
import { HelpScreen } from '../../src/ui/help.ts';

beforeAll(open); afterAll(close);

test('every kind of driving help: the bars follow the level, and whoever moves one has a level of their own', () => {
  const s = { help: 'strong', aids: LEVELS.medium } as Settings, said: string[] = [];
  const ctx = { device: 'keyboard', signs: 'letters', settings: () => s, change: (edit: (s: Settings) => void) => edit(s), host: { sound: (x: string) => said.push(x), privateer: { on: false } }, back: () => said.push('left') } as unknown as Ctx;
  const page = new HelpScreen(ctx), el = page.el as unknown as El, rows = () => el.querySelectorAll('.foc-row').map(r => r.textContent), note = () => el.querySelector('.foc-note')!.textContent;
  page.enter(); expect(rows()).toEqual(['Driving helpStrong', 'BrakesStrong', 'WheelspinStrong', 'SlidesStrong', 'CatchingStrong', 'TurningStrong', 'BendsStrong', 'RoadOff', 'JumpsStrong']);
  const seen: HelpLevel[] = []; for (let i = 0; i < HELP_LEVELS.length; i++) { page.nav('right'); seen.push(s.help); } expect(seen).toEqual(['extra', 'full', 'custom', 'off', 'light', 'medium', 'strong']);
  page.nav('right'); expect(rows().slice(6, 8)).toEqual(['BendsStrong', 'RoadMedium']); expect(note()).toContain('steers along a little');
  // one kind by itself: the others stay as the level had them
  for (let i = 0; i < 7; i++) page.nav('down'); expect(note()).toStartWith('Lane assistant.'); page.nav('left'); expect(s.help).toBe('custom'); expect(s.aids).toEqual({ ...LEVELS.extra, lane: 1 }); expect(rows()[0]).toBe('Driving helpCustom');
  page.nav('left'); page.nav('left'); page.nav('left'); expect(s.aids.lane).toBe(0); for (let i = 0; i < 6; i++) page.nav('right'); expect(s.aids.lane).toBe(4); expect(rows()[7]).toBe('RoadFull');
  expect(LEVELS.extra.lane).toBe(2); expect(LEVELS.medium.lane).toBe(0); // the levels themselves are nobody's to change
  page.nav('back'); expect(said.at(-1)).toBe('left');
});
