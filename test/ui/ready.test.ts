import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, put, type El } from './page.ts';
import { Career } from '../../src/game/career.ts';
import { Purse } from '../../src/game/purse.ts';
import { Records } from '../../src/game/records.ts';
import { LEVELS } from '../../src/shared/career.ts';
import { NOSE } from '../../src/shared/nose.ts';
import { suits } from '../../src/shared/fit.ts';
import { HILLS } from '../../src/shared/climb.ts';
import { BIKES, CAR_SPEC, type CarId } from '../../src/contracts.ts';
import { WON } from '../../src/shared/prizes.ts';
import { STAGES } from '../../src/stage/stages.ts';
import { createUI } from '../../src/ui/index.ts';
import type { GameUI, NavInput, RaceInfo, ResultsData, UIHost } from '../../src/ui/types.ts';

beforeAll(() => { open(); put({ requestAnimationFrame: () => 1 }); }); afterAll(close);

/** the whole interface with a game behind it that only writes down what it is asked for */
function game() {
  const root = (document as unknown as { createElement(t: string): El }).createElement('div'), store = new Map<string, string>(), storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } } as unknown as Storage, did: string[] = [], purse = new Purse(STAGES, () => null, () => storage), career = new Career(purse, () => storage);
  let settings = purse.allowed(new Records(() => storage).settings()), ui: GameUI;
  const own = Object.assign(Object.create(career) as Career, { start: (id: string) => did.push('career ' + id), enter: () => { settings = { ...settings, car: career.enter(settings.car) }; }, leave: () => {} });
  const host = new Proxy({ stages: STAGES, party: null, shed: undefined, hillBook: undefined, medals: { count: () => [0, 0, 0], golden: () => false }, showBike: id => did.push('show ' + id), purse, career: own, privateer: { on: false, enter() {}, leave() {} } as never, getSettings: () => settings, setSettings: (n: typeof settings) => { settings = n; }, record: () => null, preview: () => new Promise(() => {}), sound() {}, startStage: (s: { id: string }) => did.push('start ' + s.id), ahead: (s: { id: string }) => did.push('ahead ' + s.id), quit: (to?: 'ready') => { did.push('quit ' + to); ui.go(to ?? 'menu'); } } as Partial<UIHost>, { get: (t: any, k) => k in t ? t[k] : () => {} }) as UIHost;
  ui = createUI(root as unknown as HTMLElement, host); ui.scenery(null); const page = () => root.querySelector('.foc-ready')!;
  return { ui, did, root, page, career, purse, press: (...keys: NavInput[]) => { for (const k of keys) ui.nav(k, 'keyboard'); return ui.screen; }, focus: () => page().querySelector('.is-focus')!.textContent, get settings() { return settings; }, change: (f: (s: typeof settings) => void) => { settings = structuredClone(settings); f(settings); } };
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

test('the mountain opens at Ready with gravel, and keeps a deliberate change of tyres', () => {
  const g = game(); g.change(s => { s.cars[s.car].fit.tyres = 'snow'; }); g.ui.go('hills');
  expect(g.press('left', 'ok')).toBe('ready'); expect(g.page().querySelector('.name')!.textContent).toBe(NOSE.name);
  expect(g.did).toContain('ahead ' + NOSE.id); expect(g.settings.cars[g.settings.car].fit.tyres).toBe('team');
  expect(suits(NOSE)).toEqual({ tyres: 'gravel', springs: 1, gears: -1 });
  expect(g.press('right', 'right', 'ok')).toBe('setup');
  expect(g.press('right', 'right', 'back')).toBe('ready'); expect(g.settings.cars[g.settings.car].fit.tyres).toBe('road');
  expect(g.press('back')).toBe('hills'); g.press('ok', 'start');
  expect(g.did.at(-1)).toBe('start ' + NOSE.id); expect(g.settings.cars[g.settings.car].fit.tyres).toBe('road');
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

test('the loading page stays in front of the road until the first picture of it is drawn', async () => {
  const g = game(), page = () => g.root.querySelector('.foc-loading'), gone = () => page()!.classList.contains('is-out'), off = () => { g.ui.go('loading', { spec: STAGES[0]! }); g.ui.go('drive'); expect(g.ui.screen).toBe('drive'); };
  await g.ui.ready; off(); await Bun.sleep(260); expect(gone()).toBe(false); expect(page()!.classList.contains('is-in')).toBe(true); g.ui.scenery(null); expect(gone()).toBe(true); await Bun.sleep(260); expect(page()).toBeNull();
  off(); g.ui.go('menu'); expect(gone()).toBe(true); // whoever goes somewhere else does not take it along
  g.ui.go('loading', { spec: STAGES[1]! }); g.ui.scenery(null); expect(gone()).toBe(false); // the next road has only begun to load
});

/** what comes by when somebody goes once through all the cars in the garage */
const row = (g: ReturnType<typeof game>) => { const seen: string[] = []; for (let i = 0; i < 40 && !seen.includes(g.settings.car); i++) { seen.push(g.settings.car); g.press('right'); } return seen as CarId[]; };
test('the garage asks what for, and never offers a car that may not go there', () => {
  const g = game(); g.ui.go('garage'); const rally = row(g); expect(rally).toContain('vesper'); expect(rally.length).toBeGreaterThan(5); expect(rally.filter(id => CAR_SPEC[id].cross)).toEqual([]);
  g.press('up', 'right'); expect(g.settings.car).toBe('biscuit'); g.press('down'); const cross = row(g); expect(cross.filter(id => !CAR_SPEC[id].cross && !CAR_SPEC[id].bike)).toEqual([]);
  const open = BIKES.filter(id => !WON.has(`car:${id}`)).sort(); expect([rally, cross].map(ids => ids.filter(id => CAR_SPEC[id].bike).sort())).toEqual([open, open]);
  g.press('up', 'left'); expect(CAR_SPEC[g.settings.car].cross).toBeFalsy();
});
test('each kind of race finds the car again that was taken for it, also after the page was closed', () => {
  const g = game(); g.change(s => { s.car = 'tarn'; }); g.ui.go('garage'); g.press('up', 'right'); expect(g.settings.car).toBe('biscuit'); expect(g.settings.taken).toEqual({ rally: 'tarn', cross: 'biscuit' }); g.press('back');
  g.ui.go('stages'); g.press('ok'); expect(g.ui.screen).toBe('ready'); expect(g.settings.car).toBe('tarn');
  const again = new Records(() => ({ getItem: () => JSON.stringify(g.settings), setItem() {} }) as unknown as Storage).settings(); expect(again.taken).toEqual({ rally: 'tarn', cross: 'biscuit' });
});
test('on the way to a road the garage does not ask: there it is clear', () => {
  const g = game(); g.ui.go('stages'); g.press('ok', 'right', 'ok'); expect(g.ui.screen).toBe('garage'); expect(row(g).filter(id => CAR_SPEC[id].cross)).toEqual([]); g.press('up', 'right'); expect(CAR_SPEC[g.settings.car].cross).toBeFalsy();
});
test('settings from before there were two: the car taken then stays, and the other kind gets the one everybody has', () => {
  const load = (car: string) => new Records(() => ({ getItem: (k: string) => k.endsWith('settings') ? JSON.stringify({ car }) : null, setItem() {} }) as unknown as Storage).settings();
  expect(load('tarn').taken).toEqual({ rally: 'tarn', cross: 'biscuit' }); expect(load('biscuit')).toMatchObject({ car: 'biscuit', taken: { rally: 'vesper', cross: 'biscuit' } });
});
test('a pause explains the controls of the bike on the hill, not of the car at home', () => {
  const g = game(), says = () => g.root.querySelector('.foc-howto .cols')!.textContent;
  const dials = { car: 'secondwind', top: 10, high: 1, red: 1, night: false, out: 0, back: 0, blown: false };
  g.ui.stageReady({ spec: HILLS[0], dials, preview: { length: 1, xz: [], y: [], surfaces: [], medals: {}, splits: [] }, notes: [], record: null, ghost: false } as unknown as RaceInfo);
  g.ui.go('pause'); expect(g.press('up', 'up', 'ok', 'right')).toBe('howto'); expect(g.settings.car).toBe('vesper'); expect(says()).toContain('Pedal in turn');
  g.press('back'); g.ui.go('menu'); g.ui.go('howto'); expect(says()).not.toContain('Pedal in turn');
});

test('crossing other places with the mouse on the way to Drive keeps the place that was clicked', async () => {
  const g = game(); await g.ui.ready;
  g.ui.go('stages');
  const places = g.root.querySelectorAll('.foc-place');
  places[0]!.click();
  places[1]!.fire('pointerenter', { pointerType: 'mouse' });
  places[2]!.fire('pointerenter', { pointerType: 'mouse' });
  const driveBtn = g.root.querySelectorAll('.foc-prompt').find(b => b.textContent.includes('Drive'))!;
  driveBtn.click();
  expect(g.ui.screen).toBe('ready');
  expect(g.page().querySelector('.name')!.textContent).toBe(STAGES[0]!.name);
});

test('returning from the mountain and clicking a hill opens that ride even if the pointer crosses the mountain', async () => {
  const g = game(); await g.ui.ready; g.ui.go('hills');
  const tiles = g.root.querySelectorAll('.foc-track');
  tiles[5]!.click(); expect(g.ui.screen).toBe('ready');
  // Load fails and returns the player to the hills page.
  g.ui.go('hills');
  tiles[0]!.click(); expect(g.ui.screen).toBe('ready');
  tiles[1]!.fire('pointerenter', { pointerType: 'mouse' });
  tiles[5]!.fire('pointerenter', { pointerType: 'mouse' });
  g.page().querySelector('.go')!.click();
  expect(g.did.at(-1)).toBe('start ' + HILLS[0]!.id);
  // Keyboard and controller navigation after the mouse rests over another tile.
  for (const [i, device] of (['keyboard', 'gamepad'] as const).entries()) {
    g.ui.go('hills'); tiles[5]!.fire('pointerenter', { pointerType: 'mouse' });
    g.ui.nav('right', device); g.ui.nav('ok', device); expect(g.ui.screen).toBe('ready');
    g.ui.nav('ok', device); expect(g.did.at(-1)).toBe('start ' + HILLS[i + 1]!.id);
  }
});

test('the bike stands in for the road car only while getting ready for a short hill', () => {
  const g = game(); g.change(s => { s.car = 'tarn'; s.cars.tarn.fit.tyres = 'snow'; });
  const parked = structuredClone(g.settings); g.ui.go('hills');
  expect(g.press('right', 'ok')).toBe('ready'); expect(g.focus()).toStartWith('Go!');
  expect(g.did).toContain('ahead ' + HILLS[1]!.id); expect(g.did.at(-1)).toBe('show conker');
  expect(g.purse.has('car:conker')).toBe(true);
  expect(g.page().textContent).toContain('Your bike'); expect(g.page().textContent).not.toContain('Set up');
  expect(g.page().querySelector('.foc-shed-door')!.style.display).toBe('none');
  expect(g.press('right', 'ok', 'tabL', 'tabR')).toBe('ready');
  expect(g.press('back')).toBe('hills'); expect(g.did.at(-1)).toBe('show null');
  expect(g.root.querySelector('.foc-hills .is-focus')!.textContent).toContain(HILLS[1]!.name);
  expect(g.settings).toEqual(parked); expect(g.did.some(s => s.startsWith('start'))).toBe(false);
  expect(g.press('left', 'left', 'ok')).toBe('ready');
  expect(g.page().textContent).toContain('Set up'); expect(g.page().textContent).toContain('Strong');
  expect(g.page().textContent).not.toContain('On loan'); expect(g.press('right', 'ok')).toBe('garage');
});
