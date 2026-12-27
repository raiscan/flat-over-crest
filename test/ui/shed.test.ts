import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, El, open, put } from './page.ts';
import { SHED, type Settings } from '../../src/contracts.ts';
import { Purse } from '../../src/game/purse.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import { Shed } from '../../src/game/shed.ts';
import { STAGES, TRACKS } from '../../src/stage/index.ts';
import { createUI, type NavInput, type UIHost } from '../../src/ui/index.ts';

beforeAll(() => { open(); put({ requestAnimationFrame: () => 1 }); }); afterAll(close);

function game() {
  const root = new El('div'), nowhere = () => { throw new Error('closed'); }, shed = new Shed(nowhere), purse = new Purse(STAGES, () => null, nowhere, undefined, undefined, shed);
  let settings = structuredClone(DEFAULTS);
  const host = { stages: STAGES, tracks: TRACKS, purse, shed, career: { away: null, begun: false }, privateer: { on: false, leave() {} }, rwc: { won: 0 }, rxwc: { won: 0 },
    getSettings: () => settings, setSettings: (s: Settings) => { settings = s; }, record: () => null, preview: () => new Promise(() => {}), sound() {}, firstGesture() {}, screenChanged() {} } as unknown as UIHost;
  const ui = createUI(root as unknown as HTMLElement, host); ui.scenery(null);
  return { root, ui, shed, purse, car: () => settings.car, press: (...keys: NavInput[]) => { for (const k of keys) ui.nav(k, 'keyboard'); return ui.screen; } };
}

test('seven at the end of the row, with keys instead of prices and no set-up to buy', () => {
  const { root, ui, shed, car, press } = game(); ui.go('garage');
  const marks = () => root.querySelectorAll('.foc-mark').slice(-7), rows = () => root.querySelectorAll('.foc-row').filter(r => r.style.display !== 'none').map(r => r.querySelector('.k')!.textContent);
  for (let i = 0; i < 7; i++) {
    marks()[i]!.click(); expect(car()).toBe(SHED[i]!); expect(rows()).not.toContain('Buy this car'); expect(rows()).not.toContain('Set up the car');
    expect(rows().includes('Cheat')).toBe(i > 0);
  }
  press('down', 'ok'); expect(shed.has('sidekick')).toBe(true); expect(rows()).toContain('Body'); expect(rows()).toContain('Start number');
  marks()[1]!.click(); press('back'); expect(car()).toBe('sidekick'); expect(shed.has('royal')).toBe(false); ui.dispose();
});
