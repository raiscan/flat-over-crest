import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, type El } from './page.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import { CAR_SPEC } from '../../src/contracts.ts';
import { NOSE, NOSE_PARTS } from '../../src/shared/nose.ts';
import { standings } from '../../src/shared/dust.ts';
import { FOES } from '../../src/shared/foes.ts';
import { SPARE_MILE } from '../../src/shared/privateer/track.ts';
import { STAGES, otherWay } from '../../src/stage/stages.ts';
import type { Ctx } from '../../src/ui/core.ts';
import { LoadingScreen, ResultsScreen } from '../../src/ui/race.ts';
import { TracksScreen } from '../../src/ui/tracks.ts';
import { TRACKS } from '../../src/stage/stages.ts';
import { CupsScreen, PrizeScreen } from '../../src/ui/cups.ts';
import { RaceMenu } from '../../src/ui/menus.ts';
import { ShopScreen } from '../../src/ui/shop.ts';
import { StagesScreen, rivalry } from '../../src/ui/stages.ts';
import type { ResultsData } from '../../src/ui/types.ts';

beforeAll(open); afterAll(close);

const s = structuredClone(DEFAULTS), heard: string[] = [], started: string[] = [];
const host = { sound: (x: string) => { heard.push(x); }, screenChanged() {}, stages: STAGES, tracks: [], dust: { on: null, best: {}, arrived: {}, roads: [], roadsOpen: false }, rwc: { on: null, won: 0, roads: STAGES }, rxwc: { on: null, won: 0, roads: [] }, record: () => null, preview: () => new Promise(() => {}), purse: { coins: 12, cups: {}, fresh: [], has: () => true }, career: { away: null }, privateer: { on: false } };
const ctx = { device: 'keyboard', signs: 'letters', root: { classList: { contains: () => false } }, host, settings: () => s, change: (edit: (x: typeof s) => void) => edit(s), mind: () => STAGES[0], consider() {}, toast() {}, open() {}, back() {}, look() {}, portrait: { look: '', el: null } } as unknown as Ctx;
const told = (page: { el: HTMLElement }) => (page.el as unknown as El).textContent;

test('the page of a race says against whom, and somebody else can be asked for', () => {
  const page = new StagesScreen(ctx, spec => { started.push(`${spec.id} ${rivalry.on ? rivalry.who.name : 'clock'}`); });
  rivalry.on = false; page.refresh(); page.enter(); expect(told(page)).toContain('Ghost car'); expect(told(page)).toContain('Driving help'); page.nav('ok');
  rivalry.on = true; page.refresh(); page.enter(); expect(told(page)).toContain('Race!'); expect(told(page)).toContain('You againstDusty Road'); expect(told(page)).not.toContain('Ghost car'); expect(page.says()).toContain('Dusty Road'); page.nav('ok');
  const was = s.help; page.nav('tabR'); expect(s.help).toBe(was); expect(told(page)).toContain('Lotta Speed'); expect(page.says()).toContain('Lotta Speed'); page.nav('ok');
  for (let i = 1; i < FOES.length; i++) page.nav('tabR'); expect(rivalry.who.name).toBe('Dusty Road'); expect(started).toEqual(['glen-1 clock', 'glen-1 Dusty Road', 'glen-1 Lotta Speed']);
});

test('one long lap has no second stage but somebody to catch, whether or not a race was asked for', () => {
  const lap = STAGES.find(q => q.id === 'island-1')!, went: (string | undefined)[] = [], page = new StagesScreen({ ...ctx, mind: () => lap } as unknown as Ctx, spec => { went.push(rivalry.against(spec)); });
  rivalry.on = rivalry.hunt = false; page.enter(); expect(told(page)).toContain('By day'); expect(told(page)).toContain('Catch Dusty Road'); expect(told(page)).not.toContain('Stage 1'); expect(told(page)).toContain('Ghost car'); page.nav('ok');
  page.nav('right'); expect(told(page)).toContain('Golden evening'); expect(told(page)).toContain('Ghost car');
  page.nav('right'); expect(told(page)).toContain('Race!'); expect(told(page)).toContain('You againstDusty Road'); expect(told(page)).not.toContain('Ghost car'); page.nav('ok'); page.nav('tabR'); expect(told(page)).toContain('Catch Lotta Speed'); page.nav('ok');
  expect(rivalry.on).toBe(false); expect(rivalry.against(STAGES[0]!)).toBeUndefined(); page.nav('up'); expect(told(page)).toContain('Stage 1'); expect(told(page)).toContain('Ghost car'); // the other roads know nothing of it
  page.nav('down'); page.nav('left'); page.nav('ok'); expect(went).toEqual([undefined, 'Dusty Road', 'Lotta Speed', undefined]);
  rivalry.on = true; page.enter(); expect(told(page)).not.toContain('By day'); expect(told(page)).toContain('Catch Lotta Speed'); for (let i = 1; i < FOES.length; i++) page.nav('tabR'); expect(rivalry.who.name).toBe('Dusty Road'); rivalry.on = false;
});

test('whoever has only looked at the race drives for medals the next time', () => {
  const menu = new RaceMenu({ ...ctx, host: { ...host, career: { away: null, leave() {} } } } as unknown as Ctx); rivalry.on = true; menu.enter(); expect(rivalry.on).toBe(false); menu.nav('down'); menu.nav('ok'); expect(rivalry.on).toBe(true); menu.enter(); expect(rivalry.on).toBe(false);
});

test('behind Race the list stays where it was left, and back leads to the main menu', () => {
  const went: string[] = [], menu = new RaceMenu({ ...ctx, host: { ...host, career: { away: null, leave() {} } }, open: (to: string) => { went.push(to); } } as unknown as Ctx); menu.enter(); while (went.at(-1) !== 'cups') { menu.nav('down'); menu.nav('ok'); if (went.length > 9) break; }
  menu.enter(); menu.nav('ok'); expect(went.slice(-2)).toEqual(['cups', 'cups']); menu.nav('back'); expect(went.at(-1)).toBe('menu'); rivalry.on = false;
});

test('whoever is beaten makes way for the next one, and whoever was quicker is there again', () => {
  const page = new ResultsScreen(ctx, { next() {}, final() {}, season() {}, journey() {}, replay() {}, retry() { started.push('again'); }, quit() {} });
  const run: ResultsData = { spec: STAGES[0]!, time: 200, penalty: 0, medal: 'bronze', medals: { gold: 150, silver: 170, bronze: 210 }, splits: [{ time: 200, delta: NaN }], against: 'none', previousBest: null, record: true, topSpeed: 30, longestJump: 0, next: STAGES[1]!, reward: { run: 2, best: 1, cups: [] } };
  page.show({ ...run, rival: { name: 'Dusty Road', won: false, by: 1.24 } }); expect(told(page)).toContain('Dusty Road was 1.2 s quicker'); expect(page.says()[0]).toBe('Dusty Road was quicker'); expect(rivalry.who.name).toBe('Dusty Road');
  page.show({ ...run, rival: { name: 'Dusty Road', won: true, by: 3 } }); expect(told(page)).toContain('You won the race!'); expect(told(page)).toContain('You beat Dusty Road!'); expect(page.says()[0]).toBe('You beat Dusty Road!'); expect(rivalry.who.name).toBe('Lotta Speed');
  page.show({ ...run, rival: { name: 'Dusty Road', won: true, by: 3 } }); expect(rivalry.who.name).toBe('Lotta Speed'); // beaten twice: the next one is still the next one
  page.show(run); expect(told(page)).toContain('Stage complete'); expect(told(page)).not.toContain('Road');
});

test('at the top all ten splits, the other seven and another go at once', () => {
  let again = false;
  const chosen: string[] = [];
  const page = new ResultsScreen({ ...ctx, consider: s => chosen.push(s.id), open: name => chosen.push(name) },
    { next() {}, final() {}, season() {}, journey() {}, replay() {}, retry() { again = true; }, quit() {} });
  const car = 'conker', board = standings('bike', NOSE.seed, 0, [331], [{ gold: 349, pace: 401 }]);
  const splits = NOSE_PARTS.map((_, i) => ({ time: 33.1 * (i + 1), delta: -1.5 }));
  const run: ResultsData = { spec: NOSE, time: 331, penalty: 0, medal: 'gold', medals: { gold: 349, silver: 478, bronze: 1006 }, splits,
    against: 'best', previousBest: 332.5, record: true, topSpeed: 38, longestJump: 8, next: null, reward: null, ascent: { car, board } };
  page.show(run); page.enter();
  for (const line of ['At the top!', 'Quickest up!', CAR_SPEC[car].name, 'Again', 'Choose a machine', 'Hill climb', 'Finish', ...NOSE_PARTS.slice(1).map(p => p[1]), ...board.map(d => d.name)])
    expect(told(page)).toContain(line);
  expect(told(page)).not.toContain('The other way');
  for (const action of ['Again', 'Watch the replay', 'Garage', 'Back']) { expect(page.says()).toContain(action); page.nav('right'); }
  page.nav('tabL'); expect(chosen).toEqual([NOSE.id, 'setup']);
  page.nav('ok'); expect(again).toBe(true);
  page.show({ ...run, ascent: undefined, shed: { car: 'runnerbean', before: null, counts: { mop: 1 } } });
  page.nav('right'); expect(page.says()).toContain('Back'); page.nav('right'); expect(page.says()).toContain('Garage');
  page.show({ ...run, spec: STAGES[0]!, ascent: undefined });
  expect(told(page)).not.toContain('At the top!'); expect(told(page)).toContain('Split 1');
});

test('the test track has its own welcome and gives the normal loading page back afterwards', () => {
  const load = new LoadingScreen(ctx);
  load.begin(SPARE_MILE); expect(told(load)).toContain('The Spare Mile'); expect(told(load)).toContain('Nothing to pay.');
  load.begin(STAGES[0]); expect(told(load)).not.toContain('The Spare Mile'); expect(told(load)).not.toContain('Free practice');
});

test('the heat calls itself qualifying over one lap, on the way in and on its page, and says what the place is good for', () => {
  const load = new LoadingScreen({ ...ctx, host: { ...host, party: undefined, privateer: undefined } } as unknown as Ctx), spec = TRACKS[0]!; load.begin(spec, undefined, true); expect(told(load)).toContain('Qualifying: one lap'); expect(load.says()[0]).toContain('place on the grid'); expect(load.says()[0]).toContain('The joker is closed');
  load.begin(spec); expect(told(load)).not.toContain('Qualifying'); expect(load.says()[0]).toContain('the long way round');
  const chosen: string[] = [], page = new ResultsScreen({ ...ctx, consider: s => chosen.push(s.id), open: name => chosen.push(name) }, { next() {}, final() { started.push('final'); }, season() {}, journey() {}, replay() {}, retry() {}, quit() {} }), table = ['Dusty Road', 'You', 'Mudwina', 'Sid Ways', 'Hans Brake'].map((name, i) => ({ name, time: 60 + i, you: name === 'You' }));
  const run: ResultsData = { spec, time: 61, penalty: 0, medal: null, medals: { gold: 220, silver: 240, bronze: 260 }, splits: [{ time: 61, delta: NaN }], against: 'none', previousBest: null, record: false, topSpeed: 30, longestJump: 0, next: null, reward: null, standing: { heat: true, place: 2, table } };
  page.show(run); for (const words of ['Rallycross  \u00b7  Qualifying: one lap', '2nd', 'That is your place on the grid', 'To the final', 'Qualify again']) expect(told(page)).toContain(words); expect(told(page)).not.toMatch(/heat|joker|Lap 1|The race/i); expect(told(page)).toContain('The grid'); expect((page.el as unknown as El).querySelectorAll('.foc-medal')).toHaveLength(0); // no medal is won here
  page['since'] = performance.now()-1200; page.nav('tabL'); expect(chosen).toEqual([spec.id,'setup']); page.nav('ok'); expect(started.at(-1)).toBe('final');
  page.show({ ...run, medal: 'silver', standing: { heat: false, place: 2, table } }); expect(told(page)).toContain('Final'); expect(told(page)).not.toContain('Qualify'); expect(told(page)).not.toContain('place on the grid');
});

test('two medals at the finish: one for the road and one for the car, each with its own way to go', () => {
  const page = new ResultsScreen(ctx, { next() {}, final() {}, season() {}, journey() {}, replay() {}, retry() {}, quit() {} }), run: ResultsData = { spec: STAGES[0]!, time: 200, penalty: 0, medal: 'bronze', medals: { gold: 150, silver: 170, bronze: 210 }, splits: [{ time: 200, delta: NaN }], against: 'none', previousBest: null, record: false, topSpeed: 30, longestJump: 0, next: STAGES[1]!, reward: { run: 2, best: 0, car: 2, cups: [] },
    car: { car: 'errand', medal: 'silver', best: 'silver', medals: { gold: 190, silver: 220, bronze: 400 }, coins: 2, golden: false } };
  page.show(run); const both = (page.el as unknown as El).querySelector('.both')!.textContent; expect(both).toContain('RoadBronze30.00 s from silver'); expect(both).toContain('CarSilver10.00 s from gold'); expect(told(page)).not.toContain('golden sticker');
  expect((page.el as unknown as El).querySelector('.two')).not.toBeNull(); page.show({ ...run, car: null }); expect((page.el as unknown as El).querySelector('.two')).toBeNull(); // the coins make room for the second medal
  page.show({ ...run, car: { ...run.car!, medal: 'gold', best: 'gold', golden: true } }); expect(told(page)).toContain('A golden sticker');
});

test('platinum: not a word of it before somebody has it, and then like the other medals', () => {
  const page = new ResultsScreen(ctx, { next() {}, final() {}, season() {}, journey() {}, replay() {}, retry() {}, quit() {} }), run: ResultsData = { spec: STAGES[0]!, time: 140, penalty: 0, medal: 'gold', medals: { gold: 150, silver: 170, bronze: 210 }, splits: [{ time: 140, delta: NaN }], against: 'none', previousBest: null, record: true, topSpeed: 30, longestJump: 0, next: STAGES[1]!, reward: { run: 5, best: 1, cups: [] } };
  page.show(run); expect(told(page)).not.toMatch(/platinum/i); expect(page.says()[0]).toBe('Gold');
  page.show({ ...run, platinum: { time: 141, first: true } }); expect(told(page)).toContain('A secret medal: platinum!'); expect(told(page)).toContain('Platinum2:21.00'); expect(page.says()[0]).toBe('Platinum');
  const big = () => { const all = told(page); return all.slice(0, all.indexOf('A secret medal')); }; expect(big()).toContain('Platinum'); expect(big()).not.toContain('Gold'); // also on the island, where no car has a medal of its own
  page.show({ ...run, time: 145, previousBest: 140, platinum: { time: 141, first: false } }); expect(told(page)).not.toContain('secret'); expect(told(page)).toContain('Platinum2:21.00'); expect(page.says()[0]).toBe('Gold'); // won before; this time it was gold
  const list = (real: boolean, won: boolean) => { s.real = real; rivalry.on = false; const stages = new StagesScreen({ ...ctx, host: { ...host, record: (id: string) => id === 'glen-1' ? { best: 140, medal: 'gold', splits: [], ...(won && { platinum: 141 }) } : null } } as unknown as Ctx, () => {}); stages.refresh(); stages.enter(); s.real = false; return told(stages); };
  expect(list(true, false)).not.toMatch(/platinum/i); expect(list(true, true)).toContain('Platinum2:21.00'); expect(list(true, true)).not.toContain('Bronze'); expect(list(true, false)).toContain('Bronze'); expect(list(false, true)).not.toContain('2:21.00'); // its time is one for real cars
});

test('three cars in the dark: not a name before they are won, no price and no engine for them, and then the curtain', () => {
  const mine = new Set<string>(), purse = { ...host.purse, fresh: [] as string[], has: (t: string) => !/^car:(midge|gale|peregrine)$/.test(t) || mine.has(t) }, c = { ...ctx, host: { ...host, purse, medals: undefined } } as unknown as Ctx, cups = new CupsScreen(c), names = /Midge|Gale|Peregrine|Thimble|Updraught|Fairweather/;
  cups.enter(); expect(told(cups).match(/\?/g)).toHaveLength(3); expect(told(cups)).not.toMatch(names); mine.add('car:midge'); cups.enter(); expect(told(cups).match(/\?/g)).toHaveLength(2);
  for (const [id, head] of [['midge', 'A secret prize'], ['peregrine', 'A secret prize'], ['gale', 'Rally World Cup'], ['six', 'Rallycross World Cup']] as const) { purse.fresh = [id]; const page = new PrizeScreen(c); page.enter(); expect(told(page)).toContain(head); expect(page.says()).toEqual(['You won it! And with it comes \u2026']); page.leave(); }
  const was = s.car; s.car = 'midge'; const shop = new ShopScreen(c); shop.enter(); expect(told(shop)).toContain('There is no stronger engine than this one.'); shop.nav('right'); expect(s.cars.midge.fit.engine).toBe(0); expect(shop.says()[1]).toBe('Normal'); s.car = was;
});

test('the way line takes the car back on just the road with the medal', () => {
  const there = STAGES[0]!, home = otherWay(there), trips: string[] = [];
  const page = new StagesScreen({ ...ctx, host: { ...ctx.host, otherWay: s => s.back ? there : s.id === there.id ? home : null } }, s => trips.push(s.id));
  page.enter(); expect(told(page)).toContain('The other way'); page.nav('way'); page.nav('ok');
  page.nav('way'); page.nav('ok'); page.nav('right'); expect(told(page)).toContain('Win a medal first'); page.nav('way'); page.nav('ok');
  expect(trips).toEqual([home.id, there.id, STAGES[1]!.id]);
});

test('the first medal has a way straight back from the finish', () => {
  let chose = ''; const page = new ResultsScreen(ctx, { next(s) { chose = s.id; }, final() {}, season() {}, journey() {}, replay() {}, retry() {}, quit() {} });
  const spec = STAGES[0]!, opened = otherWay(spec);
  page.show({ spec, medal: 'bronze', opened, time: 140, splits: [], medals: { gold: 88, silver: 102, bronze: 150 }, topSpeed: 0, longestJump: 0, against: 'none', previousBest: null, record: true, penalty: 0, next: null, reward: null });
  expect(told(page)).toContain('The other way is open!'); page.el.querySelector<HTMLButtonElement>('.foc-action')!.click(); expect(chose).toBe(opened.id);
});

test('a tap can choose the other way on a second circuit without starting on the first one', () => {
  const trips: string[] = [], page = new TracksScreen({ ...ctx, host: { ...ctx.host, tracks: TRACKS, otherWay: s => s.back ? TRACKS[1]! : otherWay(s) }, ready: p => trips.push(p.spec.id) });
  page.enter(); const second = page.el.querySelectorAll<HTMLButtonElement>('.foc-track')[1]!;
  second.click(); expect(trips).toHaveLength(0); page.nav('way'); second.click(); expect(trips).toEqual([otherWay(TRACKS[1]!).id]);
});

test('the first silver leaves a season and a lost race on Try again', () => {
  const page = new ResultsScreen(ctx, { next() {}, final() {}, season() {}, journey() {}, replay() {}, retry() {}, quit() {} });
  const spec = STAGES[0]!, next = STAGES[1]!, run: ResultsData = { spec, medal: 'silver', opened: otherWay(spec), time: 100, splits: [], medals: { gold: 88, silver: 102, bronze: 150 }, topSpeed: 0, longestJump: 0, against: 'none', previousBest: null, record: true, penalty: 0, next, reward: null };
  const rwc = { road: 1, of: 10, gold: false, short: 12, next }, focus = () => page.el.querySelector('.is-focus')!.textContent;
  page.show({ ...run, rwc }); expect(focus()).toBe('Try again'); expect(told(page)).toContain('The other way');
  page.show({ ...run, medal: 'gold', rwc: { ...rwc, gold: true, short: 0 } }); expect(focus()).toBe('Next road');
  page.show({ ...run, cup: 'rxwc', standing: { heat: false, place: 2, table: [{ name: 'Dusty Road', time: 99, you: false }, { name: 'You', time: 100, you: true }] }, rxwc: rwc }); expect(focus()).toBe('Final again');
  for (const road of [next, null]) { page.show({ ...run, next: road, rival: { name: 'Dusty Road', won: false, by: 1 } }); expect(focus()).toBe('Try again'); }
});
