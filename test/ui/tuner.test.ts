/** What a driver can do at the spares counter, including going there with nothing to spend. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, type El } from './page.ts';
import { Privateer, readMotor } from '../../src/game/privateer.ts';
import { bench, sound } from '../../src/sim/workshop.ts';
import type { Tuning } from '../../src/sim/tuning.ts';
import type { Shell } from '../../src/ui/privateer/kit.ts';
import { TunerPage } from '../../src/ui/privateer/tuner.ts';
import { SetupPage } from '../../src/ui/privateer/workshop.ts';

beforeAll(open); afterAll(close);
function shop(id = 'pip', compact = false) {
  const book = new Privateer(), m = readMotor({ id, parts: { suspension: 2 } })!, visits: string[] = [], runs: Tuning[] = [], cameras: string[] = [];
  book.motors = [m]; book.money = 40000;
  const root = document.createElement('div'); if (compact) root.classList.add('compact');
  const sh = { book, changed(){}, go(tab:string) { visits.push(tab); }, show(){}, ctx:{ root, settings:()=>({ units:'mph' }), toast(){},
    host:{ sound(){}, privateer:{ bench, bay:(view:string, run?:Tuning) => { cameras.push(view); if (run) runs.push(run); } } } } } as unknown as Shell;
  const page = new TunerPage(sh), el = page.el as unknown as El;
  const card = () => el.querySelector('.pv-card')!.textContent;
  return { book, m, page, el, visits, cameras, card, runs, setup:new SetupPage(sh) };
}

test('one counter, by d-pad and by hand. The rolling road tries the part without charging for it', () => {
  const { page, card, m, el, runs, book, cameras } = shop();
  page.enter(); page.nav('down'); page.nav('right');
  expect(card()).toContain('Big turbo'); expect(card()).toContain('wear'); expect(card()).toContain('kW/t'); expect(cameras.at(-1)).toBe('nose');
  page.nav('ok'); page.nav('right'); page.nav('ok');
  expect(runs.length).toBe(1); expect(book.money).toBe(40000); expect(m.kit).toBeUndefined();
  page.nav('left'); page.nav('ok'); expect(m.kit?.charger).toBe('big'); expect(sound(m)).toEqual(runs[0]);
  page.nav('ok'); page.nav('right'); page.nav('ok');
  expect(runs[1]).toEqual(runs[0]); expect(card()).toContain('Without it');
  expect(el.querySelector('.tune-legend')!.textContent).toContain('┄ On the car━ Without it');
  expect(el.querySelector('.tune-chart')!.classList.contains('as-fitted')).toBe(true);
  page.nav('back'); const money = book.money;
  const item = el.querySelectorAll('.cross-tile').find(n => n.textContent.includes('Roots'))!;
  item.click(); expect(card()).toContain('In place of big turbo'); expect(book.money).toBe(money);
  el.querySelector('.pv-press')!.click(); expect(m.kit?.charger).toBe('roots');
  page.enter('valve'); expect(card()).toContain('Fit a turbo first');
  page.enter('suspension'); expect(cameras.at(-1)).toBe('wheel');
  expect(el.querySelectorAll('.cross-row').length).toBe(17);
});

test('the paper and the scrutineer find their exact part, and a sale still needs confirmation', () => {
  const { book, m, page, card } = shop();
  book.shelf = ['guard']; const money = book.money, price = book.priceOf(m,'guard');
  page.enter('guard'); expect(card()).toContain('Half price');
  page.nav('ok'); page.nav('ok'); expect(m.parts.guard).toBe(1); expect(book.money).toBe(money-price);
  page.nav('ok'); page.nav('ok'); expect(m.parts.guard).toBe(1); expect(card()).toContain('Sure?');
  page.nav('ok'); expect(m.parts.guard).toBeUndefined(); expect(book.money).toBeLessThan(money);
  book.change(m,'open'); page.enter('open'); expect(card()).toContain('No silencer');
});

test('the works engine card gives the actual cut before purchase and on the car', () => {
  for (const id of ['pip', 'cricket']) {
    const { m, page, card, book } = shop(id);
    m.parts.engine = 2; page.enter('engine');
    const limit = sound({ ...m, parts:{ engine:3 } }).drive.limit;
    expect(card()).toContain(limit.toLocaleString('en-GB')+' rpm');
    expect(book.fit(m,'engine')).toBe(true);
    page.enter('engine');
    expect(card()).toContain(sound(m).drive.limit.toLocaleString('en-GB')+' rpm');
  }
});

test('a charge cooler fits an air-cooled car without needing an engine radiator', () => {
  const { page, m, book, card } = shop('ladybird');
  expect(book.change(m,'small')).toBe(true);
  page.enter('large');
  expect(card()).toContain('Large intercooler');
  expect(card()).not.toContain('radiator');
  expect(book.change(m,'large')).toBe(true);
});

test('a single seat takes one harness and the open cars keep their open sides after a respray', () => {
  const { page, card } = shop('cricket');
  page.enter('harness');
  expect(card()).not.toMatch(/two shells|seats and harnesses/i);
  for (const id of ['cricket', 'hedgefund', 'brolly', 'knucklebone', 'bull', 'halfstep']) {
    const { page, card } = shop(id);
    page.enter('body');
    expect(card(), id).not.toMatch(/carpet|take the seats out/i);
    page.nav('right');
    expect(card(), id).toContain('paint job');
    expect(card(), id).not.toMatch(/doors|windows/i);
  }
});

test('the rack and the floor give downforce, the belly pan adds drag alone', () => {
  for (const id of ['errand', 'moonster', 'pip', 'vesper']) {
    const { m, setup } = shop(id), card = () => setup.el.querySelector('.pv-card')!.textContent!;
    m.parts.body = 3; setup.enter('wing');
    expect(card().includes('angle'), id).toBe(id === 'vesper');
    const { downforce, drag } = sound(m).chassis;
    setup.nav('right');
    if (id === 'moonster') {
      expect(sound(m).chassis.downforce).toBe(0);
      expect(card()).toContain(Math.round(sound(m).chassis.drag*(100/3.6)**2)+' N of drag');
    } else expect(sound(m).chassis.downforce, id).toBeGreaterThan(downforce);
    expect(sound(m).chassis.drag, id).toBeGreaterThan(drag);
  }
});

test('a page of settings can be compared, kept and put back from the keyboard', () => {
  const { setup, m } = shop(), card = () => setup.el.querySelector('.pv-card')!.textContent!;
  setup.enter('height'); setup.nav('left'); expect(card()).toContain('-25 mm');
  setup.enter('noteA'); setup.nav('ok'); expect(m.notes?.A?.knobs.height).toBe(-1);
  setup.enter('height'); setup.nav('right'); setup.nav('right'); expect(card()).toContain('25 mm');
  setup.enter('noteB'); setup.nav('ok'); setup.enter('noteA');
  expect(card()).toContain('High  →  Low'); setup.nav('ok'); setup.nav('ok');
  expect(m.knobs?.height).toBe(-1); expect(m.notes?.B?.knobs.height).toBe(1);
});

test('the shelf knows about batteries and oil, and the paper is still there when the car has gone', () => {
  const { page, el, card, book, visits } = shop('twostep');
  page.enter('pack'); expect(card()).toContain('High-current cells'); expect(el.textContent).not.toContain('Forced induction');
  expect(el.textContent).not.toContain('Engine'); expect(el.textContent).not.toContain('Gear change');
  page.enter('gearbox'); expect(el.querySelector('.tune-plot')!.textContent).toContain('Motor · rpm');
  expect(el.textContent).not.toContain('Engine');
  book.motors = []; page.enter(); page.nav('ok'); expect(visits).toEqual(['paper']);
});

test('the centre follows the shelf. Only the engine shelves have a throttle', () => {
  const { page, el, runs } = shop('vesper');
  for (const [shelf,word] of [['gearbox','At the limit'],['rear','Straight ahead'],['plate','Right bend'],['suspension','Nose'],['bars','Peak lean'],['brakes','Snow'],['body','Drag']]) {
    page.enter(shelf);
    const graph = el.querySelector('.tune-plot')!;
    expect(graph.textContent.toLowerCase()).toContain(word.toLowerCase());
    expect(graph.querySelectorAll('.was').length).toBeGreaterThan(0);
    expect(graph.querySelectorAll('.now').length).toBeGreaterThan(0);
    expect(el.textContent).not.toContain('Run it');
    expect(el.textContent).not.toContain('Rolling road');
  }
  page.enter('guard'); expect(el.querySelector('.tune-plot')).toBeNull();
  expect(runs).toEqual([]);
});

test('a phone can open the diagram from the buttons and return to the car without buying', () => {
  const { page, el, book, runs } = shop('pip',true);
  page.enter('brakes'); expect(el.textContent).toContain('Diagram');
  expect(el.querySelector('.tune-plot')).toBeNull();
  page.nav('ok'); page.nav('right'); page.nav('ok');
  expect(el.textContent).toContain('Tarmac'); expect(el.textContent).toContain('Back to car');
  el.querySelector('.tune-run')!.click(); expect(el.querySelector('.tune-plot')).toBeNull();
  expect(book.money).toBe(40000); expect(runs).toEqual([]);
});

test('a second press after fitting a part cannot buy the next stage', () => {
  for (const click of [false, true]) {
    const { page, m, el, book } = shop(), money = book.money - book.priceOf(m,'engine');
    page.enter('engine');
    if (!click) page.nav('ok');
    for (let i=0; i<2; i++) if (click) el.querySelector('.pv-press')!.click(); else page.nav('ok');
    expect(m.parts.engine).toBe(1); expect(book.money).toBe(money);
    expect(el.querySelectorAll('.cross-tile').find(e => e.classList.contains('is-focus'))!.textContent).toContain('Fitted');
  }
});

test('the electric reduction card and graph agree about speed at the same motor revs', () => {
  for (const id of ['halfstep', 'dressrehearsal', 'twostep', 'quickmarch']) {
    const { page, m, el, card } = shop(id);
    page.enter('gearbox');
    const at = (gearbox: number) => sound({ ...m, parts: { gearbox } }).drive.speeds[6];
    const way = at(1) > at(0) ? 'Longer' : 'Shorter';
    expect(card()).toContain(way+' reduction');
    expect(el.querySelector('.tune-plot')!.textContent).toContain(way);
    if (id === 'halfstep') {
      expect(card()).toContain('less pull');
      expect(el.querySelector('.tune-plot')!.textContent).toContain('50 → 54 mph');
    }
    page.nav('right');
    expect(card()).not.toContain('loses nothing');
  }
});
