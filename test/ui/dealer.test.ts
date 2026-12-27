/** Press the real tickets with the four arrows and with a finger. The photographs and the cars can come in the wrong order. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, type El } from './page.ts';
import { Privateer } from '../../src/game/privateer.ts';
import { bench } from '../../src/sim/workshop.ts';
import { DealerPage } from '../../src/ui/privateer/dealer.ts';
import type { Motor } from '../../src/shared/privateer/motor.ts';
import { dealer, listPrice } from '../../src/shared/privateer/paper.ts';
import { MAKERS } from '../../src/shared/privateer/makers.ts';
import { COLOURS, shownIn } from '../../src/shared/privateer/paint.ts';
import type { NavInput } from '../../src/ui/types.ts';

beforeAll(open); afterAll(close);

function visit(money = 50000) {
  let text = JSON.stringify({ on: true, begun: true, seed: 7, week: 5, money, motors: [{ id: 'vesper', parts: {} }] });
  const book = new Privateer(() => ({ getItem: () => text, setItem: (_, v) => { text = v; } }));
  const queue: { m: Motor; show: (ok: boolean) => void }[] = [], pages: string[] = [];
  const view = { bench, show(m: Motor, ready: (ok: boolean) => void) { queue.push({ m, show: ready }); } };
  const page = new DealerPage({ book, go: (tab: string) => pages.push(tab), changed() {}, ctx: { host: { privateer: view, sound() {} }, settings: () => ({ units: 'mph' }) } } as never);
  const el = page.el as unknown as El, card = () => el.querySelector('.dl-ticket')!.textContent;
  const press = (...keys: NavInput[]) => { for (const key of keys) page.nav(key); };
  const click = (name: string) => el.querySelectorAll('button').find(b => b.textContent === name)!.click();
  page.enter(); return { page, book, el, card, queue, pages, press, click };
}

test('both shoulders switch counters, a quiet road or a slow model cannot delay a choice', () => {
  const { page, el, queue, press, card, click } = visit();
  const glass = el.querySelector('.dl-glass')!; expect(queue[0].m.id).toBe('pip');
  press('down', 'right'); expect(card()).toContain('Tarn'); const latest = queue.at(-1)!;
  queue[0].show(true); expect(glass.classList.contains('here')).toBe(false);
  latest.show(true); expect(glass.classList.contains('here')).toBe(true);
  press('tabR'); expect(card()).toContain('Second-hand'); queue.at(-1)!.show(false); expect(glass.textContent).toContain('still at the works');
  press('tabL'); expect(card()).toContain('Tarn'); press('ok'); expect(card()).toContain('National');
  click('Second-hand'); expect(el.dataset.sheet).toBe('ticket'); click('New'); expect(page.nav('back')).toBe(false);
});

test('a long row reaches the rallycross model, the old car is named and changing the exchange cancels confirmation', () => {
  const { book, pages, el, card, queue, press } = visit(), allow = dealer(book.motor!), next = COLOURS[(shownIn('cabbage') + 1) % COLOURS.length]!;
  press('right', 'right', 'right'); expect(queue.at(-1)!.m.id).toBe('cabbage');
  press('ok', 'right', 'down'); expect(card().toLowerCase()).toContain(next[1]); press('back', 'ok', 'left');
  expect(card()).toContain('No part exchange'); press('down', 'ok'); expect(card()).toContain('Vesper'); expect(card()).toContain('Hand over');
  press('up', 'ok'); expect(book.money).toBe(50000); press('back', 'down', 'ok', 'ok');
  expect(el.dataset.sheet).toBe('keys'); expect(book.money).toBe(50000 + allow - listPrice('cabbage'));
  expect(book.motors.map(m => m.id)).toEqual(['cabbage']); expect(book.motor!.paint.primary).toBe(next[0]);
  press('ok'); expect(pages).toEqual(['garage']);
});

test('the same second-hand ticket cannot sell twice and lack of money never spends any', () => {
  const { click, press, book, card, el } = visit();
  click('Second-hand'); el.querySelector('.cross-tile')!.click(); expect(card()).toContain('under guarantee'); click('Buy');
  click('Buy this car'); el.querySelector('.dl-action')!.click(); expect(book.motors).toHaveLength(2);
  press('back'); expect(card()).toContain('Sold'); press('ok'); expect(card()).not.toContain('Sold'); expect(book.motors).toHaveLength(2);
  const poor = visit(10); poor.press('ok', 'left', 'ok', 'ok'); expect(poor.card()).toContain('short'); expect(poor.book.money).toBe(10);
});

test('the fault on the car in the window stays on the bill and the map remains the way home', () => {
  const { page, press, card, book, el, queue } = visit();
  // The second-hand rows change when the makers add a model. Find a real dent on this week's forecourt.
  press('tabR');
  const dent = () => queue.at(-1)!.m.known.includes('body');
  for (let i = 0; i < MAKERS.length && !dent(); i++) {
    press('right');
    if (!dent()) press('down');
  }
  expect(dent()).toBe(true);
  expect(card()).toContain('Bent bodywork');
  expect(page.prompts().find(p => p.nav === 'back')?.label).toBe('Map');
  press('ok', 'left', 'down'); expect(card()).toContain('Bent bodywork'); expect(card()).toContain('Vesper with parts');
  book.noPicture = true; press('back', 'ok');
  expect(el.querySelector('.dl-choices')!.textContent).not.toContain('Test drive');
  press('left'); expect(card()).toContain('Buy this car');
});

test('the ticket and the comparison quote the same parts as the shop this week', () => {
  const { press, book, card, queue, click } = visit(), m = queue[0]!.m;
  book.shelf = ['tyres', 'cage', 'guard']; press('ok');
  const tyre = book.priceOf(m, 'tyres'), guard = book.priceOf(m, 'guard');
  const national = (['guard', 'cage', 'harness', 'extinguisher'] as const).reduce((n, g) => n + book.priceOf(m, g), 0);
  expect(card()).toContain('Gravel wheels and tyres£' + tyre); expect(card()).toContain('Sump guard£' + guard);
  expect(card()).toContain('All the jobs for National£' + national.toLocaleString('en-GB'));
  const own = book.priceOf(book.motor!, 'tyres'); book.motor!.parts.tyres = 2; click('Compare');
  expect(card()).toContain('Tyres£' + own + '£' + tyre);
});
