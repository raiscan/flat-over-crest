import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test';
import { close, open } from './page.ts';
import { WRAPS, type Settings, type WrapId } from '../../src/contracts.ts';
import { Purse } from '../../src/game/purse.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import { PRICE } from '../../src/shared/prizes.ts';
import { StickersScreen, wrapWord } from '../../src/ui/stickers.ts';

beforeAll(open); afterAll(close);
let x: Settings, purse: Purse, page: StickersScreen, heard: string[], left: boolean;
beforeEach(() => {
  x = structuredClone(DEFAULTS); purse = new Purse([], () => null, () => ({ getItem: () => null, setItem() {} })); purse.coins = 7; heard = []; left = false;
  page = new StickersScreen({ device: 'keyboard', host: { purse, sound: (s: string) => heard.push(s) }, settings: () => x, change: (edit: (s: Settings) => void) => { x = structuredClone(x); edit(x); }, press() {}, open() {}, back: () => { left = true; page.leave(); } } as any); page.enter();
});
const el = () => page.el as any, tiles = () => el().querySelectorAll('.foc-tile'), on = () => x.cars[x.car].wrap, go = (id: WrapId) => { for (let i = 0; on() !== id && i < WRAPS.length; i++) page.nav('right'); expect(on()).toBe(id); }, note = () => el().querySelector('.foc-note').textContent as string;

test('fifteen tiles, one word each, and a price where it costs something', () => {
  expect(tiles().map((t: any) => t.querySelector('b').textContent)).toEqual(WRAPS.map(wrapWord)); expect(tiles().filter((t: any) => t.style.display !== 'none').length).toBe(15); expect(tiles().at(-1).style.display).toBe('none');
  for (const [i, id] of WRAPS.entries()) { expect(wrapWord(id)).toMatch(/^[A-Z][a-z]+$/); expect(tiles()[i].querySelector('.price')?.textContent ?? '0').toBe(String(PRICE.get(`wrap:${id}`) ?? 0)); }
  for (const id of ['none', 'stripes', 'stars', 'bananas'] as const) expect(purse.has(`wrap:${id}`)).toBe(true);
});
test('it shows itself on the car, and comes off at the door when it was not paid for', () => {
  go('stripes'); page.nav('ok'); go('tartan'); expect(note()).toContain('It costs 5 coins.'); expect(purse.coins).toBe(7); page.nav('back'); expect(left).toBe(true); expect(on()).toBe('stripes');
  page.enter(); go('poo'); page.nav('back'); expect(on()).toBe('stripes'); // the bananas on the way there were only passed by
  page.enter(); go('bananas'); page.nav('back'); expect(on()).toBe('bananas'); // free, and on the car when the player leaves
});
test('F for full screen while trying: the page opens a second time, and nothing is given away', () => {
  go('shark'); expect(note()).toContain('You need 3 more.'); page.enter(); expect(on()).toBe('none'); go('shark'); page.enter(); page.nav('back'); expect(on()).toBe('none'); expect(purse.has('wrap:shark')).toBe(false);
});
test('bought once, it stays, for every car; without the coins nothing happens', () => {
  go('flames'); page.nav('ok'); expect([purse.coins, purse.has('wrap:flames'), heard.at(-1)]).toEqual([2, true, 'coin']); expect(tiles()[WRAPS.indexOf('flames')].querySelector('.price')).toBe(null);
  page.nav('ok'); expect(purse.coins).toBe(2); go('zebra'); page.nav('ok'); expect([purse.coins, purse.has('wrap:zebra'), heard.at(-1)]).toEqual([2, false, 'penalty']); page.nav('back'); expect(on()).toBe('flames');
  x.car = 'tarn'; page.enter(); expect(on()).toBe('none'); go('flames'); page.nav('back'); expect([on(), x.cars.vesper.wrap]).toEqual(['flames', 'flames']);
});
test('with a mouse or a finger: the first touch shows it, the second one buys it', () => {
  const eyes = WRAPS.indexOf('eyes'); tiles()[eyes].click(); expect([on(), purse.coins]).toEqual(['eyes', 7]); tiles()[eyes].click(); expect([on(), purse.coins]).toEqual(['eyes', 2]); page.leave(); expect(on()).toBe('eyes');
});
test('up and down go from row to row, and round the edges', () => {
  page.nav('down'); expect(on()).toBe('flames'); page.nav('down'); expect(on()).toBe('shark'); page.nav('down'); expect(on()).toBe('none'); page.nav('up'); expect(on()).toBe('shark'); page.nav('left'); expect(on()).toBe('dinos'); page.leave(); expect(on()).toBe('none');
});
test('the golden one is there for the car that has earned it, and for no other', () => {
  const earned = new StickersScreen({ device: 'keyboard', host: { purse, medals: { count: () => [20, 0, 0], golden: (id: string) => id === 'errand' }, sound() {} }, settings: () => x, change: (edit: (s: Settings) => void) => { x = structuredClone(x); edit(x); }, press() {}, open() {}, back() {} } as any), shown = () => (earned.el as any).querySelectorAll('.foc-tile').filter((t: any) => t.style.display !== 'none').length;
  earned.enter(); expect(shown()).toBe(15); earned.nav('left'); expect(on()).toBe('eyes'); earned.leave(); x.car = 'errand'; earned.enter(); expect(shown()).toBe(16); earned.nav('left'); expect(on()).toBe('gold'); earned.nav('ok'); earned.leave(); expect(x.cars.errand.wrap).toBe('gold'); expect(purse.coins).toBe(7);
  earned.enter(); expect(on()).toBe('gold'); earned.nav('up'); expect(on()).toBe('dinos'); earned.leave(); x.car = 'pip'; earned.enter(); expect(shown()).toBe(15); expect(on()).toBe('none'); earned.leave();
});
