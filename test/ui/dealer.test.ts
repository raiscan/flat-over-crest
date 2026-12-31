/** Press the real rows and tickets with the four arrows and with a finger. The photographs and the cars can come in the wrong order. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, type El } from './page.ts';
import { Privateer } from '../../src/game/privateer.ts';
import { bench } from '../../src/sim/workshop.ts';
import { DealerPage } from '../../src/ui/privateer/dealer.ts';
import { figures } from '../../src/ui/privateer/workshop.ts';
import type { Motor } from '../../src/shared/privateer/motor.ts';
import { dealer, listPrice } from '../../src/shared/privateer/paper.ts';
import { MAKERS } from '../../src/shared/privateer/makers.ts';
import { COLOURS, shownIn } from '../../src/shared/privateer/paint.ts';
import type { NavInput } from '../../src/ui/types.ts';

beforeAll(open); afterAll(close);

function visit(money = 50000, hasMatador?: () => boolean) {
  let text = JSON.stringify({ on: true, begun: true, seed: 7, week: 5, money, motors: [{ id: 'vesper', parts: {} }] });
  const book = new Privateer(() => ({ getItem: () => text, setItem: (_, v) => { text = v; } }), undefined, undefined, hasMatador);
  const queue: { m: Motor; show: (ok: boolean) => void }[] = [], pages: string[] = [];
  const view = { bench, show(m: Motor, ready: (ok: boolean) => void) { queue.push({ m, show: ready }); } };
  const page = new DealerPage({ book, go: (tab: string) => pages.push(tab), changed() {}, ctx: { host: { privateer: view, sound() {} }, settings: () => ({ units: 'mph' }) } } as never);
  const el = page.el as unknown as El, card = () => el.querySelector('.dl-ticket')!.textContent;
  const press = (...keys: NavInput[]) => { for (const key of keys) page.nav(key); };
  const rows = () => el.querySelector(el.dataset.sheet === 'ticket' ? '.foc-cross .pv-rows' : '.dl-menu')!.querySelectorAll('.pv-row');
  /** along the list, as somebody does who reads it */ const to = (name: string) => { for (let i = 0; i < 30 && !rows().find(e => e.classList.contains('is-focus'))!.textContent.startsWith(name); i++) press('down'); expect(rows().find(e => e.classList.contains('is-focus'))!.textContent).toStartWith(name); };
  const click = (name: string) => [...el.querySelectorAll('button'), ...rows()].find(b => b.textContent.startsWith(name))!.click();
  page.enter(); return { page, book, el, card, queue, pages, press, click, to, rows };
}

test('the first row switches counters, a quiet road or a slow model cannot delay a choice', () => {
  const { page, el, queue, press, card, to, rows } = visit();
  const glass = el.querySelector('.dl-glass')!; expect(queue[0].m.id).toBe('pip');
  press('down', 'right'); expect(card()).toContain('Tarn'); const latest = queue.at(-1)!;
  queue[0].show(true); expect(glass.classList.contains('here')).toBe(false);
  latest.show(true); expect(glass.classList.contains('here')).toBe(true);
  press('up', 'up'); expect(rows()[0]!.textContent).toBe('CarsNew'); press('right'); expect(rows()[0]!.textContent).toBe('CarsSecond-hand'); expect(card()).toContain('Second-hand'); expect(card()).toContain('Wade'); /* the last maker one has looked at */ queue.at(-1)!.show(false); expect(glass.textContent).toContain('still at the works');
  press('ok'); expect(rows()[0]!.textContent).toBe('CarsNew'); to('Corran'); expect(card()).toContain('Tarn'); press('ok'); expect(card()).toContain('National');
  press('back'); rows()[0]!.click(); expect(el.dataset.sheet).toBe('ticket'); expect(page.nav('back')).toBe(false);
});

test('a Midge or a Peregrine is only ever new, and a used Gale waits for the World class', () => {
  const { book, card, queue, to, rows } = visit(), names = () => rows().map(e => e.textContent).join();
  for (const [maker, name] of [['Thimble', 'Midge'], ['Updraught', 'Peregrine']] as const) {
    to(maker); expect(card()).toContain(name); rows()[0]!.click(); expect(card()).toContain('Second-hand'); expect(card()).not.toContain(name); expect(card()).toContain(queue.at(-1)!.m.year + '');
    expect(names()).not.toMatch(/Thimble|Updraught|Fairweather/); rows()[0]!.click(); expect(names()).toMatch(/Fairweather.*Thimble.*Updraught/);
  }
  Object.assign((book as unknown as { signed: object }).signed, { l: 9, c: 9, n: 9, i: 9 }); rows()[0]!.click(); expect(names()).toContain('Fairweather'); expect(names()).not.toMatch(/Thimble|Updraught/);
});

test('a long row reaches the rallycross model, the old car is named and changing the exchange cancels confirmation', () => {
  const { page, book, pages, el, card, queue, press, to } = visit(), allow = dealer(book.motor!), next = COLOURS[(shownIn('cabbage') + 1) % COLOURS.length]!;
  press('right', 'right', 'right'); expect(queue.at(-1)!.m.id).toBe('cabbage');
  press('ok'); to('Paint'); press('right'); expect(card().toLowerCase()).toContain(next[1]); press('back', 'ok'); to('Buy');
  expect(card()).toContain('No part exchange'); to('Part exchange'); press('right'); expect(card()).toContain('Vesper'); press('ok', 'ok', 'ok', 'left'); expect(book.motors).toHaveLength(1); /* here nothing is bought */ if (!card().includes('Vesper')) press('right');
  to('Buy'); press('ok'); expect(card()).toContain('Hand over'); expect(page.deep).toBe(true); press('down', 'up', 'left', 'right'); expect(card()).toContain('Hand over'); /* the marker is on the button, and stays there */ press('back'); expect(page.deep).toBe(false); to('Part exchange'); press('left'); to('Buy'); expect(card()).not.toContain('Hand over'); expect(card()).not.toContain('Pay '); press('ok'); expect(book.money).toBe(50000);
  press('back'); expect(el.dataset.sheet).toBe('bill'); /* the question is taken back first */ to('Part exchange'); press('right'); to('Buy'); press('ok', 'ok');
  expect(el.dataset.sheet).toBe('keys'); expect(book.money).toBe(50000 + allow - listPrice('cabbage'));
  expect(book.motors.map(m => m.id)).toEqual(['cabbage']); expect(book.motor!.paint.primary).toBe(next[0]);
  press('ok'); expect(pages).toEqual(['garage']);
});

test('the same second-hand ticket cannot sell twice and lack of money never spends any', () => {
  const { click, press, book, card, el } = visit();
  press('up', 'right'); expect(card()).toContain('Second-hand'); el.querySelector('.cross-tile')!.click(); expect(card()).toContain('under guarantee'); click('Buy');
  click('Buy this car'); el.querySelector('.dl-action')!.click(); expect(book.motors).toHaveLength(2);
  press('back'); expect(card()).toContain('Sold'); press('ok'); expect(card()).not.toContain('Sold'); expect(book.motors).toHaveLength(2);
  const poor = visit(10); poor.press('ok'); poor.to('Buy'); poor.press('ok', 'ok'); expect(poor.card()).toContain('short'); expect(poor.book.money).toBe(10);
});

test('the fault on the car in the window stays on the bill and the map remains the way home', () => {
  const { page, press, card, book, el, queue, to, rows } = visit();
  // The second-hand rows change when the makers add a model. Find a real dent on this week's forecourt.
  press('up', 'right', 'down');
  const dent = () => queue.at(-1)!.m.known.includes('body');
  for (let i = 0; i < MAKERS.length && !dent(); i++) {
    press('right');
    if (!dent()) press('down');
  }
  expect(dent()).toBe(true);
  expect(card()).toContain('Bent bodywork');
  expect(page.prompts().find(p => p.nav === 'back')).toBeUndefined(); // the page around it says "Map"
  press('ok'); expect(page.prompts().find(p => p.nav === 'back')?.label).toBe('Makers'); to('Part exchange'); press('right'); expect(card()).toContain('Bent bodywork'); expect(card()).toContain('Vesper with parts');
  book.noPicture = true; press('back', 'ok');
  expect(rows().map(e => e.textContent).join()).not.toContain('Test drive');
  to('Buy'); expect(card()).toContain('Buy this car'); expect(el.dataset.sheet).toBe('bill');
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

test('a bike is weighed without anybody on it: on the ticket, beside another car and in the workshop', () => {
  const { page, card, queue, press, click, to } = visit(); to('Wade'); for (let i = 0; i < 20 && queue.at(-1)!.m.id !== 'tabby'; i++) press('right');
  expect(queue.at(-1)!.m.id).toBe('tabby'); expect(card()).toContain('214 kg'); press('ok'); expect(card()).toContain('per tonne with you on it');
  click('Compare'); expect(card()).toContain('Weight1425 kg214 kg');
  expect(figures((page as unknown as { sh: Parameters<typeof figures>[0] }).sh, queue.at(-1)!.m).textContent).toContain('214 kg');
});

test('the dealer shows the Matador only to a driver who has won it', () => {
  for (const won of [false, true]) {
    const { page, el, queue, press } = visit(50000, () => won);
    page.enter('Lambkin');
    for (let i = 0; i < 4; i++) press('right');
    expect(queue.some(q => q.m.id === 'moonster')).toBe(won);
    if (!won) expect(el.textContent).not.toContain('Matador');
  }
});
