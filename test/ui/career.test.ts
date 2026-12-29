import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, El, open, put } from './page.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import { Career } from '../../src/game/career.ts';
import { Purse } from '../../src/game/purse.ts';
import { STAGES } from '../../src/stage/stages.ts';
import { CareerResultsScreen } from '../../src/ui/career.ts';
import type { Ctx } from '../../src/ui/core.ts';
import type { ResultsData } from '../../src/ui/types.ts';

beforeAll(open); afterAll(close);

test('the finger that has just pulled the handbrake does not turn the page with the medal', () => {
  let now = 5000; put({ performance: { now: () => now }, requestAnimationFrame: () => 1, cancelAnimationFrame() {} });
  const kept = new Map<string, string>(), storage = () => ({ getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } }) as unknown as Storage, purse = new Purse(STAGES, () => undefined, storage), career = new Career(purse, storage), did: string[] = [];
  const ctx = { device: 'gamepad', signs: 'letters', settings: () => structuredClone(DEFAULTS), consider: (s: { name: string }) => did.push(s.name), open: (page: string) => did.push(page), host: { sound() {}, purse, career: Object.assign(career, { start: (id: string) => did.push(id) }) } } as unknown as Ctx;
  career.enter('vesper'); purse.unwrapped('pip'); const done = career.finish('l1', { time: 30, bumps: 0, jump: 0, speed: 0, flicks: 0 }, 'pip');
  const page = new CareerResultsScreen(ctx, { next: road => did.push(`ready ${road.spec.id}`), replay() {}, retry() {}, quit: () => did.push('quit') }), el = page.el as unknown as El; page.show({ time: 30 } as ResultsData, done); page.enter();
  expect(el.textContent).toContain('Passed'); for (now = 5100; now < 6000; now += 100) { page.nav('ok'); page.nav('back'); } expect(did).toEqual([]); now = 6200; page.nav('tabL'); expect(did.splice(0)).toEqual(['Stop!', 'setup']);
  page.nav('right'); page.nav('tabL'); expect(did.splice(0)).toEqual(['Go!', 'setup']);
  page.nav('left'); page.nav('ok'); expect(did).toEqual(['l2']); page.nav('back'); expect(did).toEqual(['l2', 'quit']); page.leave();
});
