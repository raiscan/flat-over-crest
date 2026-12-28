/** The small print and the shortcuts on the way to a rally. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, type El } from './page.ts';
import { CAR_SPEC } from '../../src/contracts.ts';
import { PRIVATE_CARS } from '../../src/shared/privateer/cars.ts';
import { Privateer, readMotor } from '../../src/game/privateer.ts';
import { bench } from '../../src/sim/workshop.ts';
import { CalendarPage } from '../../src/ui/privateer/calendar.ts';
import { Rows, type Shell } from '../../src/ui/privateer/kit.ts';
import { PaperPage } from '../../src/ui/privateer/paper.ts';
import { responsible } from '../../src/ui/privateer/programme.ts';
import { LinePage } from '../../src/ui/privateer/line.ts';

beforeAll(open); afterAll(close);

function visit() {
  const text = JSON.stringify({ on: true, begun: true, seed: 7, week: 1, money: 34000, motors: [{ id: 'pip' }] });
  const book = new Privateer(() => ({ getItem: () => text, setItem() {} })), visits: string[] = [];
  const shell = { book, changed() {}, show() {}, go(t: string) { visits.push(t); }, line() { visits.push('line'); },
    ctx: { settings: () => ({ units: 'mph' }), host: { sound() {}, privateer: { bench } } } } as unknown as Shell;
  const calendar = new CalendarPage(shell);
  return { shell, book, visits, calendar, el: calendar.el as unknown as El };
}

test('a finger can leave a cup, reach the tests and get back to the garage from the line', () => {
  const { shell, book, visits, calendar, el } = visit(), line = new LinePage(shell), start = line.el as unknown as El;
  const row = (page: El, label: string) => page.querySelectorAll('.pv-row').find(e => e.textContent.startsWith(label))!.click();
  book.invite('glen'); calendar.enter(); row(el, 'Back to the original sprint'); expect(book.club).toBeNull();
  row(el, 'Licence tests'); expect(visits.pop()).toBe('events');
  line.enter(); row(start, 'Out to'); expect(visits).toHaveLength(0); expect(book.event).toBeNull();
  for (const [label, tab] of [['Wade Pip', 'garage'], ['Tyres', 'setup'], ['What helps you', 'setup']] as const) {
    start.querySelectorAll('.pv-row').find(e => e.textContent.includes(label))!.click();
    start.querySelector('.pv-press')!.click(); expect(visits.pop()).toBe(tab);
  }
  row(start, 'Not today'); expect(visits.pop()).toBe('calendar'); expect(book.money).toBe(34000);
});

test('the d-pad can read a long calendar card even when the event is closed', () => {
  const { calendar, visits, el } = visit();
  calendar.enter('week'); calendar.nav('right'); calendar.nav('down');
  const body = el.querySelector('.pv-body')!;
  Object.assign(body, { clientHeight: 106, scrollHeight: 355, scrollBy({ top }: { top: number }) { body.scrollTop += top; } });
  const title = el.querySelector('.pv-title')!.textContent;
  expect(calendar.prompts().some(p => p.nav === 'ok' && p.label === 'Read on')).toBe(true);
  calendar.nav('ok'); calendar.nav('down');
  expect(el.querySelector('.pv-title')!.textContent).toBe(title); expect(body.scrollTop).toBeGreaterThan(0);
  calendar.nav('ok'); expect(visits).toHaveLength(0);
  calendar.nav('back'); calendar.enter('sprint');
  calendar.nav('ok'); expect(visits).toHaveLength(0);
  calendar.nav('ok'); expect(visits).toEqual(['line']);
});

test('the bill names the car if the other party was in one', () => {
  expect(responsible('Gran Torque', ['bull'])).toBe('Gran Torque · The Bull');
  expect(responsible('a gate', ['bull'])).toBe('A gate');
});

test('the programme follows the selected car from next weekend onto the start line', () => {
  const { shell, book, calendar, el } = visit(), line = new LinePage(shell);
  while (!book.weekend(1).cross) book.week++;
  const which = (node: El) => node.querySelectorAll('.pv-programme .pv-model').map(e => e.textContent);
  calendar.enter('1/cross');
  const next = which(el);
  expect(new Set(next).size).toBe(4);
  book.week++; calendar.enter('cross');
  expect(which(el)).toEqual(next);
  book.motors.push(readMotor({ id: PRIVATE_CARS.find(id => CAR_SPEC[id].name === next[0]) })!);
  line.on = { kind: 'cross', id: 'l' }; line.enter('go');
  const start = line.el as unknown as El;
  expect(which(start)).toEqual(next);
  line.nav('down'); line.nav('down'); line.nav('right'); line.nav('up'); line.nav('up');
  expect(CAR_SPEC[book.motor!.id].name).toBe(next[0]);
  expect(which(start)).not.toContain(next[0]); expect(which(start).slice(1)).toEqual(next.slice(1));
  book.choose(0); expect(book.enter('cross', 'l')).toEqual(book.cross.road);
  book.choose(1); calendar.enter('on');
  expect(which(el)).toEqual(next);
});

test('the paper knows whose car it is after the handshake, until it is sold on', () => {
  const { shell, book } = visit(), paper = new PaperPage(shell), el = paper.el as unknown as El, headline = () => el.querySelector('.pv-title')!.textContent;
  try {
    paper.enter(); expect(headline()).toContain('wants');
    expect(book.buy(book.ads.findIndex(a => !a.gone && a.ask <= book.money))).toBe(true); const i = book.ads.findIndex(a => a.gone === 'sold');
    (el.querySelectorAll('.ad')[i]!).click(); expect(headline()).toContain('Yours now');
    // sold on, while another one of the same model and price is still there
    book.motors.push({ ...book.motors.pop()!, year: 1901 }); paper.enter(); el.querySelectorAll('.ad')[i]!.click(); expect(headline()).toContain('Sold'); expect(headline()).not.toContain('Yours');
  } finally { paper.leave(); }
});

test('the fourth advert stays in sight when only one follows it', () => {
  const paper = new PaperPage(visit().shell), el = paper.el as unknown as El;
  try {
    paper.enter();
    const box = el.querySelector('.pv-paper')!, ads = el.querySelector('.ads')!, items = el.querySelectorAll('.ad');
    expect(items).toHaveLength(5);
    Object.assign(box, { clientHeight: 240, scrollHeight: 533 });
    ads.offsetTop = 80;
    items.forEach((ad, i) => Object.assign(ad, { offsetTop: Math.floor(i / 2) * 130, offsetHeight: 122 }));
    for (let i = 0; i < 5 && !items[3]!.classList.contains('is-focus'); i++) paper.nav('down');
    expect(items[3]!.classList.contains('is-focus')).toBe(true);
    expect(box.scrollTop).toBeGreaterThanOrEqual(80 + 130 + 122 - 240);
    expect(box.scrollTop).toBeLessThanOrEqual(80 + 130);
    paper.nav('down'); expect(box.scrollTop).toBeGreaterThanOrEqual(80 + 260 + 122 - 240);
  } finally { paper.leave(); }
});

test('even a tall diary entry stays inside the visible list', () => {
  const rows = new Rows(visit().shell.ctx, { ok() {} }), list = rows.el as unknown as El;
  rows.set([{ id: 'first', k: 'The start' }, { id: 'sale', k: 'In part exchange' }]);
  list.clientHeight = 227;
  Object.assign(list.querySelectorAll('.pv-row')[1]!, { offsetTop: 290, offsetHeight: 159 });
  for (const from of [0, 480]) {
    list.scrollTop = from; rows.at('sale');
    expect(list.scrollTop).toBeLessThanOrEqual(290);
    expect(list.scrollTop + list.clientHeight).toBeGreaterThanOrEqual(449);
  }
});
