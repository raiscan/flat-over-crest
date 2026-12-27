import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, type El } from './page.ts';
import { INSTRUMENTS, type Settings } from '../../src/contracts.ts';
import { Records } from '../../src/game/records.ts';
import type { Ctx } from '../../src/ui/core.ts';
import { Sample } from '../../src/ui/hud/sample.ts';
import { Instruments } from '../../src/ui/hud/face.ts';
import { revScale } from '../../src/ui/hud/scales.ts';
import { OptionsScreen } from '../../src/ui/menus.ts';

beforeAll(open); afterAll(close);

test('older settings follow the car and the two choices come back independently', () => {
  let saved = '{"units":"kmh","real":true}';
  const records = new Records(() => ({ getItem: (key: string) => key.endsWith('.settings') ? saved : null, setItem: (_: string, value: string) => { saved = value; } }) as Storage);
  const s = records.settings();
  expect([s.instruments, s.satnav, s.units, s.real]).toEqual(['car', 'car', 'kmh', true]);
  records.saveSettings({ ...s, instruments: 'farm', satnav: 'always' });
  expect(records.settings()).toEqual({ ...s, instruments: 'farm', satnav: 'always' });
  saved = '{"instruments":"toString","satnav":"sometimes"}';
  expect(records.settings()).toEqual({ ...new Records(() => localStorage).settings(), instruments: 'car', satnav: 'car' });
});

test('the d-pad tries every set of clocks and leaves the other controls as they were', () => {
  const s = new Records(() => localStorage).settings();
  const ctx = { device: 'gamepad', signs: 'letters', settings: () => s, racing: () => false,
    change: (edit: (s: Settings) => void) => edit(s), host: { sound() {}, privateer: { on: false }, purse: {} } } as unknown as Ctx;
  const page = new OptionsScreen(ctx), el = page.el as unknown as El;
  page.enter(); page.nav('tabR');
  for (let i = 0; i < 7; i++) page.nav('down');
  expect(el.querySelector('.is-focus')!.textContent).toContain('Instruments');
  for (const choice of INSTRUMENTS.slice(1)) {
    page.nav('right');
    expect(s.instruments).toBe(choice);
    expect(el.querySelector('.sample .foc-face')!.classList.contains(choice)).toBe(true);
  }
  page.nav('right'); page.nav('down'); page.nav('left');
  expect([s.instruments, s.satnav, s.rumble]).toEqual(['car', 'never', true]);
  page.nav('tabR'); expect(el.querySelector('.sample')!.hidden).toBe(true);
});

test('a five-place counter carries through every drum, the newer clock has another place', () => {
  for (const face of ['chrome', 'sport'] as const) {
    const clock = new Instruments({ face, scale: revScale(6000, 5000), mph: true, night: false, top: 160, counter: 'ODO' });
    const drums = (clock.el as unknown as El).querySelectorAll('g').filter(g => g.kids.length === 2 && g.kids.every(k => k.tag === 'text'));
    const read = () => drums.map(d => d.kids[0].textContent).reverse().join('');
    clock.show(10, 1, 1400, false, 0, 99999.9);
    expect(read()).toBe(face === 'chrome' ? '999999' : '0999999');
    clock.show(10, 1, 1400, false, .01, 99999.95);
    expect(drums.every(d => d.style.transform === 'translateY(-12px)')).toBe(true);
    clock.show(10, 1, 1400, false, .02, 100000);
    expect(read()).toBe(face === 'chrome' ? '000000' : '1000000');
  }
});

test('a pause can show the fitted engine of a dealer car absent from the normal garage', () => {
  const sample = new Sample(), el = sample.el as unknown as El, settings = new Records(() => localStorage).settings();
  sample.show({ ...settings, instruments: 'plain' }, { car: 'chaperone', top: 179, high: 9000, red: 7580, night: true, out: 0, back: 0, blown: false });
  expect(el.querySelector('.foc-label')!.textContent).toContain('Chaperone');
  expect(el.querySelector('.plain')!.textContent).toStartWith('0123456789');
  sample.hide();
});
