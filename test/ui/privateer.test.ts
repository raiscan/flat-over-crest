/** The small print and the shortcuts on the way to a rally. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, type El } from './page.ts';
import { CAR_SPEC } from '../../src/contracts.ts';
import { PRIVATE_CARS } from '../../src/shared/privateer/cars.ts';
import { Privateer, readMotor, type PrivateerResults } from '../../src/game/privateer.ts';
import { RIVALS, SIGNATURES } from '../../src/shared/privateer/events.ts';
import { entries, regulars } from '../../src/shared/privateer/field.ts';
import { bench } from '../../src/sim/workshop.ts';
import { CalendarPage } from '../../src/ui/privateer/calendar.ts';
import { Rows, type Shell } from '../../src/ui/privateer/kit.ts';
import { PaperPage } from '../../src/ui/privateer/paper.ts';
import { entrant, programme, responsible } from '../../src/ui/privateer/programme.ts';
import { ServicePage } from '../../src/ui/privateer/service.ts';
import { untilRaid } from '../../src/shared/privateer/raid.ts';
import { LinePage } from '../../src/ui/privateer/line.ts';

beforeAll(open); afterAll(close);

function visit(signed = {}) {
  const text = JSON.stringify({ on: true, begun: true, seed: 7, week: 1, signed, money: 34000, motors: [{ id: 'pip' }] });
  const kept = new Map([['foc.v1.privateer', text]]), book = new Privateer(() => ({ getItem: k => kept.get(k) ?? null, setItem(k, v) { kept.set(k, v); } })), visits: string[] = [];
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

test('the same weekend opens to a Club car, waits for payment and shows the next stage in camp', () => {
  const novice = visit(), { shell, book, calendar, el } = visit({ l: 2 }), line = new LinePage(shell), camp = new ServicePage(shell);
  const driven: string[] = []; shell.ctx.host.privateer.drive = () => { driven.push(book.drive()!.id); };
  book.week += untilRaid(book.seed, book.week); novice.book.week = book.week; novice.calendar.enter('raid'); novice.calendar.nav('ok');
  expect(novice.visits).toHaveLength(0); expect(novice.book.event).toBeNull();
  book.motors[0] = readMotor({ id: 'vesper', parts: { guard: 1 } })!;
  calendar.enter('raid'); const roads = book.roads({ kind: 'raid', id: 'c' });
  expect(el.querySelectorAll('.pv-journey li b').map(b => b.textContent)).toEqual(roads.map(r => r.name));
  line.on = { kind: 'raid', id: 'c' }; line.enter('go');
  const cash = book.money; line.nav('ok'); expect(book.money).toBe(cash); expect(driven).toHaveLength(0);
  line.nav('back'); const pay = (line.el as unknown as El).querySelector('.pv-press')!; pay.click(); expect(driven).toEqual([roads[0]!.id]); expect(book.money).toBe(cash - book.raid!.entry);
  book.event!.times.push(130, 145); book.event!.service = { spent: 14, done: [] };
  calendar.enter('on'); expect(el.querySelectorAll('.pv-journey .past')).toHaveLength(2);
  expect(el.querySelector('.pv-journey .here b')!.textContent).toBe(roads[2]!.name);
  camp.enter(); camp.nav('up'); camp.nav('ok'); camp.nav('ok'); camp.nav('back'); expect(book.late).toBe(0);
  camp.nav('down'); camp.nav('ok'); expect(driven).toHaveLength(1); camp.nav('ok'); expect(driven[1]).toBe(roads[2]!.id);
  // Two minutes left: the clock shows what the button under the finger takes, whichever one was lit before.
  Object.assign(book.event!.motor, { ills: { steering: .85 }, known: ['steering'] }); book.event!.service = { spent: 12, done: [] }; camp.enter(); const page = camp.el as unknown as El, seconds = (q: string) => page.querySelector(q)!.textContent.match(/\d+/)![0];
  page.querySelectorAll('.pv-row').find(r => /steering/i.test(r.textContent))!.click(); const [whole, quick] = page.querySelectorAll('.pv-press'); expect(quick!.textContent).toContain('Quick');
  quick!.click(); const little = seconds('.cost'); expect(seconds('.armed')).toBe(little); expect(book.event!.service.spent).toBe(12);
  expect(camp.nav('back')).toBe(true); expect(page.querySelector('.armed')).toBeNull(); // the question goes, the page stays
  camp.nav('ok'); camp.nav('right'); whole!.click(); expect(seconds('.armed')).toBe(seconds('.cost')); expect(Number(seconds('.cost'))).toBeGreaterThan(Number(little)); expect(book.event!.service.spent).toBe(12);
  quick!.fire('pointerenter', { pointerType: 'mouse' }); expect(seconds('.cost')).toBe(little); quick!.fire('pointerleave', { pointerType: 'mouse' }); expect(seconds('.cost')).toBe(seconds('.armed'));
});

test('the bill names the car if the other party was in one', () => {
  expect(responsible('Gran Torque', ['bull'])).toBe('Gran Torque · The Bull');
  expect(responsible('a gate', ['bull'])).toBe('A gate');
});

test('Mudwina keeps her draw on Kettle and puts on the Matador body only once it is won', () => {
  const signed = { l: SIGNATURES, c: SIGNATURES, n: SIGNATURES, i: SIGNATURES };
  const saved = JSON.stringify({ on: true, begun: true, seed: 2, week: 17, signed, motors: [{ id: 'vesper' }] });
  let won = false;
  const book = new Privateer(() => ({ getItem: () => saved, setItem() {} }), undefined, undefined, () => won);
  const { cls, road } = book.cross, cars = entries(cls, 2, 17, 'vesper'), original = regulars(cls, 2, 17, 'vesper');
  const row = { name: 'Mudwina', who: RIVALS.indexOf('Mudwina'), time: 210 };
  expect([cls.id, road.id, cars[row.who]]).toEqual(['w', 'kettle-1', 'moonster']);
  const result = { motor: book.motor, rally: { cars } } as PrivateerResults;
  for (won of [false, true]) {
    const name = won ? 'Matador' : 'PICKUP';
    expect(programme(book, cls).textContent).toContain('Mudwina' + name);
    expect(entrant(result, row, book).textContent).toBe('Mudwina' + name);
    expect(responsible('Mudwina', cars, book)).toBe('Mudwina · ' + name);
    const grid = book.regulars(cls);
    expect(grid.map(f => f.car)).toEqual(original.map(f => f.car));
    expect(grid.find(f => f.name === 'Mudwina')!.livery.body).toBe(won ? undefined : 'pickup');
  }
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

test('Church Crest and the camp recommend short gears for the Pip and long ones for the Vesper', () => {
  for (const [id, gears, word] of [['pip', -1, 'Short'], ['vesper', 1, 'Long']] as const) {
    const { shell, book } = visit({ l: 2 }), line = new LinePage(shell), camp = new ServicePage(shell);
    const m = book.motors[0] = readMotor({ id, parts: { gearbox: 1, guard: 1 } })!;
    m.fit.gears = gears; line.on = { kind: 'test', id: 'c4' }; line.enter();
    const start = line.el as unknown as El; expect(start.textContent).toContain('Church Crest');
    expect(start.textContent).toContain('GearsRight for this road' + word);
    m.fit.gears = 0; book.week += untilRaid(book.seed, book.week); book.enter('raid', 'c');
    book.event!.times.push(130); book.event!.service = { spent: 0, done: [] };
    camp.enter(); camp.nav('up'); camp.nav('up'); camp.nav('ok'); camp.nav('down'); camp.nav('down');
    const page = camp.el as unknown as El;
    expect(page.textContent).toContain('For this road: ' + word.toLowerCase());
    expect(page.querySelector('.pv-press')!.textContent).toBe(word + ', 8 min');
  }
});

test('the job card quotes no extra minutes for a new set after changing compound', () => {
  const { shell, book } = visit({ l: 2 }), camp = new ServicePage(shell);
  book.motors[0] = readMotor({ id: 'vesper', parts: { tyres: 2, guard: 1 }, ills: { tyres: .3 } })!;
  book.week += untilRaid(book.seed, book.week); book.enter('raid', 'c');
  book.event!.times.push(130); book.event!.service = { spent: 0, done: [] };
  expect(book.service({ kind: 'tyres', tyre: 'road' })).toBe(true);
  camp.enter(); const page = camp.el as unknown as El;
  expect(page.querySelector('.pv-press')!.textContent).toContain('no extra time');
  expect(page.querySelector('.pv-body')!.textContent).toContain(' · 0 min');
});
