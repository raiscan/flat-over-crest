import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, type El } from './page.ts';
import type { Ctx } from '../../src/ui/core.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import { CUPS } from '../../src/shared/prizes.ts';
import { STAGES } from '../../src/stage/stages.ts';
import { CupsScreen } from '../../src/ui/cups.ts';
import { RaceMenu } from '../../src/ui/menus.ts';
import { shield } from '../../src/ui/shields.ts';

beforeAll(open); afterAll(close);
const host = { sound() {}, privateer: { on: false }, purse: { coins: 0, cups: {}, has: () => true, owns: () => false }, career: { away: null, begun: false, leave() {} }, dust: { on: null, best: {}, arrived: {}, roads: [], roadsOpen: false }, rwc: { on: null, won: 0, roads: STAGES }, rxwc: { on: null, won: 0, roads: [] }, stages: STAGES, tracks: [], record: () => null, two: null, getSettings: () => DEFAULTS };
const ctx = { device: 'keyboard', signs: 'letters', root: { classList: { contains: () => false } }, host, settings: () => DEFAULTS, change() {}, mind: () => null, consider() {}, toast() {}, open() {}, back() {}, look() {}, portrait: { look: '', el: null } } as unknown as Ctx;

test('the shield of the RWC hangs on the wall while the cups are chosen, and at no other time', () => {
  const menu = new RaceMenu(ctx), el = menu.el as unknown as El, up = () => el.querySelectorAll('.foc-shield').map(e => e.classList.contains('on')), names = el.querySelectorAll('.foc-item').map(e => e.textContent.replace(/^\d\d/, '')), at = names.indexOf('Cups'); menu.enter(); expect(at).toBeGreaterThan(0); expect(up()).toEqual([false]);
  for (let i = 0; i < names.length; i++) { expect(up()).toEqual([i === at]); menu.nav('down'); }
});

test('every shield has its own letters, and two of a kind on one page do not share what they are cut out with', () => {
  const ids = (['rwc', 'rwc', 'rxwc'] as const).map(q => { const el = shield(q) as unknown as El; expect(el.querySelectorAll('path').length).toBeGreaterThan(12); return el.querySelectorAll('clippath, clipPath')[0]!.attrs.get('id'); }); expect(new Set(ids).size).toBe(3);
});

test('on the page with the cups the championship and Dust Run come last, and lead to their own pages', () => {
  const went: string[] = [], page = new CupsScreen({ ...ctx, open: (to: string) => { went.push(to); } } as unknown as Ctx), cards = (page.el as unknown as El).querySelectorAll('.foc-cupcard'), on = () => cards.findIndex(e => e.classList.contains('is-focus')); page.enter();
  expect(cards).toHaveLength(CUPS.length + 2); expect(cards.at(-1)!.classList.contains('door')).toBe(true); expect(on()).toBe(0); page.nav('left'); expect(on()).toBe(CUPS.length + 1); page.nav('ok'); page.nav('left'); expect(on()).toBe(CUPS.length); page.nav('ok'); expect(went).toEqual(['dust', 'rwc']);
  page.nav('right'); page.nav('right'); expect(on()).toBe(0); page.nav('down'); expect(on()).toBe(Math.ceil(CUPS.length / 2)); page.nav('up'); expect(on()).toBe(0); page.nav('up'); expect(on()).toBe(0); page.nav('ok'); expect(went).toEqual(['dust', 'rwc', 'stages']);
});
