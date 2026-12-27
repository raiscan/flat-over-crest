/** The small print and the shortcuts on the way to a rally. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, type El } from './page.ts';
import { Privateer } from '../../src/game/privateer.ts';
import { bench } from '../../src/sim/workshop.ts';
import { CalendarPage } from '../../src/ui/privateer/calendar.ts';
import type { Shell } from '../../src/ui/privateer/kit.ts';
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
  calendar.enter(); calendar.nav('right');
  const body = el.querySelector('.pv-body')!;
  Object.assign(body, { clientHeight: 106, scrollHeight: 355, scrollBy({ top }: { top: number }) { body.scrollTop += top; } });
  const title = el.querySelector('.pv-title')!.textContent;
  expect(calendar.prompts().some(p => p.nav === 'ok' && p.label === 'Read on')).toBe(true);
  calendar.nav('ok'); calendar.nav('down');
  expect(el.querySelector('.pv-title')!.textContent).toBe(title); expect(body.scrollTop).toBeGreaterThan(0);
  calendar.nav('ok'); expect(visits).toHaveLength(0);
  calendar.nav('back'); calendar.nav('left'); calendar.enter('sprint');
  calendar.nav('ok'); expect(visits).toHaveLength(0);
  calendar.nav('ok'); expect(visits).toEqual(['line']);
});
