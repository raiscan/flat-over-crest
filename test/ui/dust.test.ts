import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, type El } from './page.ts';
import type { Ctx } from '../../src/ui/core.ts';
import { DustRun } from '../../src/game/dust.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import type { CarId, Settings } from '../../src/contracts.ts';
import { CLASSES, dustTimes, ordinary } from '../../src/shared/dust.ts';
import { TRUCK_ROW } from '../../src/shared/prizes.ts';
import { EVERY } from '../../src/stage/stages.ts';
import { ResultsScreen } from '../../src/ui/race.ts';
import { DustScreen, dustLine, dustPlan, trucksLine } from '../../src/ui/dust.ts';
import { dustBadge } from '../../src/ui/shields.ts';

beforeAll(open); afterAll(close);
const world = (own: CarId[] = ['vesper', 'tarn', 'billycan', 'conker']) => {
  let settings: Settings = structuredClone(DEFAULTS); const store = new Map<string, string>(), has = new Set(own.map(id => `car:${id}`)), went: string[] = [], started: unknown[] = [], purse = { coins: 0, fresh: [] as CarId[], has: (t: string) => has.has(t), owns: (t: string) => has.has(t), give: (id: CarId) => { has.add(`car:${id}`); }, earn() {} };
  const offered = new Set<string>(); Object.assign(purse, { offers: (id: string) => offered.has(id) });
  const run = new DustRun(EVERY, purse as never, () => ({ getItem: k => store.get(k) ?? null, setItem: (k, v) => { store.set(k, v); } })), dust = Object.assign(run, { enter() { run.look(); const car = run.on?.car; if (car) settings.car = car; } });
  const host = { sound() {}, purse, dust, record: () => null, startStage: (...a: unknown[]) => { started.push(a); } }, ctx = { device: 'keyboard', signs: 'letters', root: { classList: { contains: () => false } }, host, settings: () => settings, change(f: (s: Settings) => void) { settings = structuredClone(settings); f(settings); }, cars: () => [...own, ...TRUCK_ROW.filter(id => has.has(`car:${id}`) || offered.has(id))], mind: () => null, consider() {}, toast() {}, open: (to: string) => { went.push(to); }, back() {}, look() {}, ready: (plan: { spec: { id: string }; go(): void }) => { went.push('ready ' + plan.spec.id); plan.go(); } } as unknown as Ctx;
  const page = new DustScreen(ctx), el = page.el as unknown as El, text = () => el.textContent, press = (...what: string[]) => { for (const w of what) page.nav(w as never); }, choice = () => el.querySelectorAll('.foc-action').find(e => e.classList.contains('is-focus'))?.textContent;
  return { run, has, offered, page, el, text, press, choice, went, started, ctx, settings: () => settings };
};

test('before the journey: three classes, one machine out of the own garage, and the door of the trucks says what opens it', () => {
  const w = world(); w.page.enter(); expect(w.text()).toContain('Eight stages, one car'); expect(w.text()).toContain('Vesper'); w.press('right'); expect(w.settings().car).toBe('tarn'); w.press('down'); expect(w.settings().car).toBe('billycan'); expect(w.text()).toContain('one motorbike'); w.press('down'); expect(w.text()).toContain('Win a medal on all eight stages'); expect(w.choice()).toBe('Back'); expect(w.settings().car).toBe('billycan');
  w.press('down', 'ok'); expect(w.run.on!.car).toBe('tarn'); expect(w.text()).toContain('Stage 1 of 8'); expect(w.text()).toContain('The Château'); expect(w.choice()).toBe('Drive'); w.press('left', 'right', 'ok'); expect(w.went).toEqual(['ready chateau-1']); expect(w.started).toEqual([[w.run.roads[0], { ghost: expect.any(Boolean), dust: 1 }]]);
  for (const c of CLASSES) expect((dustBadge(c) as unknown as El).querySelectorAll('path').length).toBeGreaterThan(15);
});
test('on the way: the table, the last stage once more, and nobody gives up by accident', () => {
  const w = world(); w.run.begin('vesper'); const [a, b] = w.run.roads as any; w.run.finish(1, a, 'vesper', dustTimes(a.id, 'vesper', false)!.gold, false); w.page.enter(); expect(w.text()).toContain('Stage 2 of 8'); expect(w.text()).toContain('Gran Torque'); expect(w.text()).toContain('YOU'); expect(dustPlan(w.ctx)!.spec).toBe(b); expect(dustPlan(w.ctx, 'again')!.spec).toBe(a);
  w.press('right', 'ok'); expect(w.went).toEqual(['ready chateau-1']); w.press('right', 'ok'); expect(w.text()).toContain('Give up?'); expect(w.run.on).not.toBeNull(); w.press('ok'); expect(w.run.on).not.toBeNull(); w.press('left', 'ok', 'right', 'ok'); expect(w.run.on).toBeNull(); expect(w.text()).toContain('Eight stages');
});
test('there: the place, the trophy, and from now on the class has a medal on every picture', () => {
  const w = world(); w.run.begin('vesper'); for (const r of w.run.roads) w.run.finish(1, r, 'vesper', dustTimes(r.id, 'vesper', false)!.gold * 0.98, false); w.page.enter(); expect(w.text()).toContain('You are there!'); expect(w.text()).toContain('1st of 8'); expect(w.el.querySelectorAll('.foc-way .foc-medal').length).toBe(8); expect(w.choice()).toBe('A new journey'); w.press('ok'); expect(w.run.on).toBeNull();
  w.press('down', 'down'); expect(w.text()).toContain('one truck'); expect(w.text()).toContain('Grandad'); expect(w.text()).not.toContain('garage'); expect(dustLine({ over: null, place: 4 } as never)).toBe('Dust Run: 4th of 8'); expect(dustLine({ over: 2, place: 2 } as never)).toBe('You are there! 2nd of 8');
});
test('whoever looks at the bikes and comes back finds the car that stood there before', () => { const w = world(['biscuit', 'vesper', 'tarn', 'conker']); w.page.enter(); w.press('right'); const { car } = w.settings(); w.press('down'); expect(w.settings().car).toBe('conker'); w.press('up'); expect(w.settings().car).toBe(car); expect(car).toBe('tarn'); });
test('the class of trucks has just been opened: Grandad is there, the others show their price, and nobody starts with one that is not theirs', () => {
  const w = world(), choices = () => w.el.querySelectorAll('.foc-action').map(e => e.textContent); w.run.marks.bike.fill(1); w.run.prize(); for (const id of ['leek', 'millepiedi', 'kitchensink']) w.offered.add(id);
  w.page.enter(); w.press('up'); expect(w.settings().car).toBe('grandad'); expect(w.text()).toContain('The trucks are open, and Grandad is yours!'); expect(w.text()).toContain('Three more trucks wait in the garage.'); expect(choices()).toEqual(['Start']); expect(w.el.querySelectorAll('.price').length).toBe(0);
  expect(trucksLine(w.ctx.host)).toBe('Trucks are open! Grandad is yours, three more are in the garage');
  w.press('right'); expect(w.settings().car).toBe('leek'); expect(w.text()).toContain('This truck costs 20 coins. You can buy it in the garage.'); expect(w.el.querySelector('.price')!.textContent).toBe('20'); expect(choices()).toEqual(['To the garage']);
  w.press('ok'); expect(w.run.on).toBeNull(); expect(w.went).toEqual(['garage']); w.page.leave(); expect(w.settings().car).toBe('leek'); // the garage shows the same one, with its price
  w.offered.delete('leek'); w.has.add('car:leek'); w.page.enter(); expect(w.settings().car).toBe('leek'); expect(choices()).toEqual(['Start']); expect(w.text()).toContain('Two more trucks wait in the garage.');
  w.press('right'); expect(w.settings().car).toBe('millepiedi'); w.page.leave(); expect(w.settings().car).toBe('grandad'); // elsewhere one arrives with a truck of one's own
  w.offered.clear(); w.offered.add('kitchensink'); w.page.enter(); expect(w.text()).toContain('One more truck waits in the garage.'); w.press('ok'); expect(w.run.on!.car).toBe('grandad'); expect(w.text()).not.toContain('garage');
});

test('the finish can show the first time on the board and the new trucks together', () => {
  const w = world(), page = new ResultsScreen(w.ctx, { next() {}, final() {}, season() {}, journey() {}, replay() {}, retry() {}, quit() {} });
  w.run.begin('vesper'); w.run.marks.car.fill(1, 1);
  const spec = w.run.roads[0]!, medals = dustTimes(spec.id, 'vesper', false)!, dust = w.run.finish(1, spec, 'vesper', medals.gold, false)!;
  page.show({ spec, time: medals.gold, medal: 'gold', medals, dust, record: true, previousBest: null, penalty: 0, splits: [], against: 'none', topSpeed: 0, longestJump: 0, next: null, reward: null });
  expect(page.el.textContent).toContain('First time on the board'); expect(page.el.textContent).toContain('Trucks are open!');
});
