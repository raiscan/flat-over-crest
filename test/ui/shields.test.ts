import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, type El } from './page.ts';
import type { Ctx } from '../../src/ui/core.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import { RaceMenu } from '../../src/ui/menus.ts';
import { shield } from '../../src/ui/shields.ts';

beforeAll(open); afterAll(close);
const host = { sound() {}, privateer: { on: false }, purse: { coins: 0, has: () => true }, career: { away: null, begun: false, leave() {} }, rwc: { on: null }, two: null, getSettings: () => DEFAULTS };
const ctx = { device: 'keyboard', signs: 'letters', root: { classList: { contains: () => false } }, host, settings: () => DEFAULTS, change() {}, mind: () => null, consider() {}, toast() {}, open() {}, back() {}, look() {}, portrait: { look: '', el: null } } as unknown as Ctx;

test('the shield of the RWC hangs on the wall while its line is chosen, and at no other time', () => {
  const menu = new RaceMenu(ctx), el = menu.el as unknown as El, up = () => el.querySelectorAll('.foc-shield').map(e => e.classList.contains('on')), names = el.querySelectorAll('.foc-item').map(e => e.textContent.replace(/^\d\d/, '')), at = names.indexOf('RWC'); menu.enter(); expect(at).toBeGreaterThan(0); expect(up()).toEqual([false]);
  for (let i = 0; i < names.length; i++) { expect(up()).toEqual([i === at]); menu.nav('down'); }
});

test('every shield has its own letters, and two of a kind on one page do not share what they are cut out with', () => {
  const ids = (['rwc', 'rwc', 'rxwc'] as const).map(q => { const el = shield(q) as unknown as El; expect(el.querySelectorAll('path').length).toBeGreaterThan(12); return el.querySelectorAll('clippath, clipPath')[0]!.attrs.get('id'); }); expect(new Set(ids).size).toBe(3);
});
