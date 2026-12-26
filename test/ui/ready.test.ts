import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, put, type El } from './page.ts';
import { Career } from '../../src/game/career.ts';
import { Purse } from '../../src/game/purse.ts';
import { Records } from '../../src/game/records.ts';
import { LEVELS } from '../../src/shared/career.ts';
import { STAGES } from '../../src/stage/stages.ts';
import { createUI } from '../../src/ui/index.ts';
import type { GameUI, NavInput, ResultsData, UIHost } from '../../src/ui/types.ts';

beforeAll(() => { open(); put({ requestAnimationFrame: () => 1 }); }); afterAll(close);

/** the whole interface with a game behind it that only writes down what it is asked for */
function game() {
  const root = (document as unknown as { createElement(t: string): El }).createElement('div'), store = new Map<string, string>(), storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } } as unknown as Storage, did: string[] = [], purse = new Purse(STAGES, () => null, () => storage), career = new Career(purse, () => storage);
  let settings = purse.allowed(new Records(() => storage).settings()), ui: GameUI;
  const own = Object.assign(Object.create(career) as Career, { start: (id: string) => did.push('career ' + id), enter: () => { settings = { ...settings, car: career.enter(settings.car) }; }, leave: () => {} });
  const host = new Proxy({ stages: STAGES, two: null, medals: { count: () => [0, 0, 0], golden: () => false }, purse, career: own, privateer: { on: false, enter() {}, leave() {} } as never, getSettings: () => settings, setSettings: (n: typeof settings) => { settings = n; }, record: () => null, preview: () => new Promise(() => {}), sound() {}, startStage: (s: { id: string }) => did.push('start ' + s.id), ahead: (s: { id: string }) => did.push('ahead ' + s.id), quit: (to?: 'ready') => { did.push('quit ' + to); ui.go(to ?? 'menu'); } } as Partial<UIHost>, { get: (t: any, k) => k in t ? t[k] : () => {} }) as UIHost;
  ui = createUI(root as unknown as HTMLElement, host); ui.scenery(null); const page = () => root.querySelector('.foc-ready')!;
  return { ui, did, page, career, purse, press: (...keys: NavInput[]) => { for (const k of keys) ui.nav(k, 'keyboard'); return ui.screen; }, focus: () => page().querySelector('.is-focus')!.textContent, get settings() { return settings; }, change: (f: (s: typeof settings) => void) => { settings = structuredClone(settings); f(settings); } };
}

test('a road, "Ready?", and off: one more press for whoever is happy with everything', () => {
  const g = game(); g.ui.go('stages'); expect(g.press('down', 'ok')).toBe('ready'); expect(g.did.filter(x => x.startsWith('start'))).toEqual([]); expect(g.did.at(-1)).toBe('ahead jarvi-1'); // it is loading already
  expect(g.page().querySelector('.name')!.textContent).toBe('J\u00e4rvilinna'); expect(g.focus()).toStartWith('Go!'); g.press('ok'); expect(g.did.at(-1)).toBe('start jarvi-1');
});

test('the car, the set-up and the help are one press away, and Back leads here again', () => {
  const g = game(); g.ui.go('stages'); g.press('ok');
  expect(g.press('right', 'ok')).toBe('garage'); expect(g.press('back')).toBe('ready'); expect(g.focus()).toStartWith('Go!');
  expect(g.press('right', 'right', 'ok')).toBe('setup'); expect(g.press('back')).toBe('ready'); expect(g.press('left')).toBe('ready'); expect(g.focus()).toContain('Strong'); expect(g.press('ok')).toBe('help'); g.press('right'); expect(g.press('back')).toBe('ready');
  expect(g.settings.help).toBe('extra'); g.press('left'); expect(g.focus()).toContain('Extra'); expect(g.press('back')).toBe('stages'); expect(g.did.some(x => x.startsWith('start'))).toBe(false);
});

test('tyres left over from the snow are off before the page shows them; whoever chooses them here keeps them, with a thumb down', () => {
  const g = game(); g.change(s => { s.cars[s.car].fit.tyres = 'snow'; }); g.ui.go('stages'); g.press('ok'); expect(g.settings.cars[g.settings.car].fit.tyres).toBe('team');
  g.press('right', 'right', 'ok', 'right', 'right', 'right', 'back'); expect(g.settings.cars[g.settings.car].fit.tyres).toBe('snow'); expect(g.ui.screen).toBe('ready');
  const set = g.page().querySelectorAll('.foc-card4')[2]!; expect(set.children.at(-1)!.classList.contains('foc-thumb')).toBe(true); g.press('right', 'right'); expect(g.page().querySelector('.foc-note')!.textContent).toContain('wrong tyres');
  g.press('start'); expect(g.did.at(-1)).toStartWith('start'); expect(g.settings.cars[g.settings.car].fit.tyres).toBe('snow');
});

test('the next stage after a result comes by the same page; Back leads to the roads', async () => {
  const g = game(), next = STAGES[3]!, d: ResultsData = { spec: STAGES[2]!, time: 90, penalty: 0, medal: 'gold', medals: { gold: 100, silver: 120, bronze: 140 }, splits: [{ time: 90, delta: 0 }], against: 'none', previousBest: null, record: true, topSpeed: 30, longestJump: 3, next } as ResultsData;
  g.ui.go('results', d); await Bun.sleep(1150); expect(g.press('ok')).toBe('ready'); expect(g.did.slice(-2)).toEqual([`ahead ${next.id}`, 'quit ready']); expect(g.page().querySelector('.name')!.textContent).toBe(next.name);
  expect(g.press('back')).toBe('stages'); g.ui.go('results', d); await Bun.sleep(1150); g.press('ok', 'ok'); expect(g.did.at(-1)).toBe('start ' + next.id);
});

test('the career: a test starts at once, every road of a rally comes by this page', async () => {
  const g = game(), [first] = LEVELS, { rally } = first!; g.ui.go('menu'); g.career.enter('vesper'); g.purse.unwrapped('pip'); g.ui.go('career'); g.press('ok'); expect(g.did.at(-1)).toBe('career l1');
  for (const t of first!.tests) g.career.finish(t.id, { time: 1, bumps: 0, jump: 99, speed: 99, flicks: 9 }, 'pip');
  g.ui.go('career'); expect(g.press('ok')).toBe('ready'); expect(g.page().textContent).toContain(`${rally.name}  \u00b7  Road 1 of ${rally.roads.length}`); expect(g.page().querySelector('.name')!.textContent).toBe(rally.roads[0]!.name);
  expect(g.press('back')).toBe('career'); g.press('ok', 'ok'); expect(g.did.at(-1)).toBe('career ' + rally.id);
  const d = { spec: rally.roads[0], time: 60, penalty: 0, medal: 'gold', medals: { gold: 100, silver: 120, bronze: 140 }, splits: [{ time: 60, delta: 0 }], against: 'none', previousBest: null, record: true, topSpeed: 30, longestJump: 3, career: g.career.finish(rally.id, { time: 60, bumps: 0, jump: 0, speed: 0, flicks: 0 }, 'pip') } as unknown as ResultsData; g.ui.go('results', d); await Bun.sleep(1150);
  expect(g.press('ok')).toBe('ready'); expect(g.did.at(-1)).toBe('quit ready'); expect(g.page().textContent).toContain(`Road 2 of ${rally.roads.length}`); expect(g.press('back')).toBe('career');
});
