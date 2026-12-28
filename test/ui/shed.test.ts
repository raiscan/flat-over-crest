import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, El, open, put } from './page.ts';
import { SHED, type Settings } from '../../src/contracts.ts';
import { Purse } from '../../src/game/purse.ts';
import { DEFAULTS, Records } from '../../src/game/records.ts';
import { Shed } from '../../src/game/shed.ts';
import { frameOf } from '../../src/shared/bikes.ts';
import { STAGES, TRACKS } from '../../src/stage/index.ts';
import { createUI, type NavInput, type UIHost } from '../../src/ui/index.ts';

beforeAll(() => { open(); put({ requestAnimationFrame: () => 1 }); }); afterAll(close);

function game(saved?: Shed, car: Settings['car'] = 'vesper') {
  const root = new El('div'), nowhere = () => { throw new Error('closed'); }, shed = saved ?? new Shed(nowhere), purse = new Purse(STAGES, () => null, nowhere, undefined, undefined, shed);
  let settings = structuredClone(DEFAULTS); settings.car = car;
  const host = { stages: STAGES, tracks: TRACKS, purse, shed, career: { away: null, begun: false }, privateer: { on: false, leave() {} }, rwc: { won: 0 }, rxwc: { won: 0 },
    getSettings: () => settings, setSettings: (s: Settings) => { settings = s; }, record: () => null, preview: () => new Promise(() => {}), sound() {}, firstGesture() {}, screenChanged() {} } as unknown as UIHost;
  const ui = createUI(root as unknown as HTMLElement, host); ui.scenery(null);
  return { root, ui, shed, purse, settings: () => settings, car: () => settings.car, press: (...keys: NavInput[]) => { for (const k of keys) ui.nav(k, 'keyboard'); return ui.screen; } };
}

test('all at the end of the row, with keys instead of prices and no set-up to buy', () => {
  const { root, ui, shed, car, press } = game(); ui.go('garage');
  const marks = () => root.querySelectorAll('.foc-mark').slice(-SHED.length), rows = () => root.querySelectorAll('.foc-row').filter(r => r.style.display !== 'none').map(r => r.querySelector('.k')!.textContent);
  for (let i = 0; i < SHED.length; i++) {
    marks()[i]!.click(); expect(car()).toBe(SHED[i]!); expect(rows()).not.toContain('Buy this car'); expect(rows()).not.toContain('Set up the car');
    expect(rows().includes('Cheat')).toBe(i > 0);
  }
  press('down', 'ok'); expect(shed.has('piggyback')).toBe(true); expect(rows()).toContain('Body'); expect(rows()).toContain('Start number');
  marks()[1]!.click(); press('back'); expect(car()).toBe('piggyback'); expect(shed.has('royal')).toBe(false); ui.dispose();
});

test('the whole shed stands in both rows, for rallies and for rallycross, and each remembers its machine', () => {
  const { ui, car, shed, settings, press } = game(); shed.open('all'); ui.go('garage');
  const row = () => { const seen: string[] = []; while (!seen.includes(car())) { seen.push(car()); press('right'); } return seen; };
  const rally = row(); for (const id of SHED) expect(rally).toContain(id); expect(rally).toContain('vesper'); expect(rally).not.toContain('biscuit');
  press('left'); expect(car()).toBe(SHED.at(-1)!); press('up', 'right', 'down'); expect(car()).toBe('biscuit');
  const cross = row(); for (const id of SHED) expect(cross).toContain(id); expect(cross).not.toContain('vesper');
  press('left', 'left'); expect(settings().taken).toEqual({ rally: 'piggyback', cross: 'sidekick' });
  const again = new Records(() => ({ getItem: (k: string) => k.endsWith('settings') ? JSON.stringify(settings()) : null, setItem() {} }) as unknown as Storage).settings();
  expect(again.taken).toEqual({ rally: 'piggyback', cross: 'sidekick' }); ui.dispose();
});

test('one door from Ready, one press beside a deed, a second press to take the car', () => {
  const { ui, root, car, shed, press } = game(); ui.go('ready');
  root.querySelector('.foc-shed-door')!.click(); expect(ui.screen).toBe('shed');
  root.querySelectorAll('.tile')[3]!.click();
  expect(car()).toBe('vesper'); expect(root.querySelector('.clue')!.textContent).toContain('Fences count');
  const take = root.querySelector('.foc-take')!; expect(take.textContent).toBe('Cheat'); take.click();
  expect(shed.has('fishtank')).toBe(true); expect(shed.has('potato')).toBe(false); expect(take.textContent).toBe('Take it');
  take.click(); expect(car()).toBe('fishtank'); expect(ui.screen).toBe('ready');
  expect(root.querySelectorAll('.foc-card4')[2]!.textContent).toContain('The shed');
  expect(press('right', 'right', 'ok')).toBe('shed'); press('right', 'back'); expect(car()).toBe('fishtank');
  ui.dispose();
});

test('the last owned ordinary car still stands in at the shop after closing the game', () => {
  const first = game(new Shed(), 'tarn'); first.ui.go('ready'); first.press('tabL', 'ok');
  expect(first.car()).toBe('runnerbean'); first.ui.dispose();
  const again = game(new Shed(), first.car()); again.ui.go('shop'); expect(again.car()).toBe('tarn');
  again.ui.go('menu'); expect(again.car()).toBe('runnerbean'); again.shed.reset(); again.ui.dispose();
});

test('button or directions for all of them, also when sitting on a paint row', () => {
  for (const door of ['shed', 'garage'] as const) {
    const { ui, shed, root } = game(); ui.go(door);
    if (door === 'shed') root.querySelector('.all')!.click();
    else for (const key of ['down', 'down', 'down', 'up', 'up', 'down', 'down', 'up', 'up', 'down', 'down'] as const) ui.nav(key, 'gamepad');
    expect(SHED.every(id => shed.has(id))).toBe(true); ui.dispose();
  }
});

test('the last tile takes them all, then up and down stay in their column', () => {
  const { ui, root, shed, press } = game(); ui.go('shed');
  const focus = () => root.querySelector('.shelf .is-focus')!, across = 3, lowest = (column: number) => SHED.findLast((_, i) => i % across === column)!;
  press('left'); expect(focus().textContent).toContain('Cheat: all of them'); press('left'); expect(focus().dataset.car).toBe('piggyback');
  press('right', 'right'); expect(focus().dataset.car).toBe('runnerbean'); press('right', 'right', 'up'); expect(focus().textContent).toContain('Cheat: all of them');
  press('up'); expect(focus().dataset.car).toBe(lowest(2)); press('down', 'down'); expect(focus().dataset.car).toBe('potato');
  press('up', 'ok'); expect(SHED.every(id => shed.has(id))).toBe(true); expect(focus().dataset.car).toBe('royal');
  for (const column of [1, 2, 0]) {
    while (SHED.indexOf(focus().dataset.car as never) !== column) press('right');
    press('up'); expect(focus().dataset.car).toBe(lowest(column)); press('down'); expect(focus().dataset.car).toBe(SHED[column]!);
    for (let i = column; i < SHED.length; i += across) { expect(focus().dataset.car).toBe(SHED[i]!); press('down'); }
    expect(focus().dataset.car).toBe(SHED[column]!);
  }
  ui.dispose();
});

test('the solo bikes and board have numbers and paint, and no stickers', () => {
  const { root, ui, shed } = game(); shed.open('all'); ui.go('garage');
  for (const [i, dot] of root.querySelectorAll('.foc-mark').slice(-SHED.length).entries()) {
    dot.click(); const rows = root.querySelectorAll('.foc-row').filter(r => r.style.display !== 'none').map(r => r.querySelector('.k')!.textContent);
    expect(rows.includes('Stickers')).toBe(!frameOf(SHED[i]!) && SHED[i] !== 'piggyback'); expect(rows).toContain('Start number'); expect(rows).toContain('Paint');
  }
  ui.dispose();
});
