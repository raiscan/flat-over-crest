import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, type El } from './page.ts';
import { ALL_CARS, type CarId, type StageSpec } from '../../src/contracts.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import { makePreview } from '../../src/game/rules.ts';
import { PLANKS } from '../../src/shared/ascent.ts';
import { FRAME } from '../../src/shared/bikes.ts';
import { NOSE } from '../../src/shared/nose.ts';
import { CLIMBERS, HILLS, solo } from '../../src/shared/climb.ts';
import { HillBook, Round, type Try } from '../../src/game/climb.ts';
import { altitude, HillScore, HillsScreen } from '../../src/ui/climb.ts';
import type { Ctx, Plan } from '../../src/ui/core.ts';
import { PauseScreen } from '../../src/ui/menus.ts';
import { ReadyScreen } from '../../src/ui/ready.ts';
import { Hud } from '../../src/ui/hud.ts';
import { generateStage } from '../../src/stage/index.ts';
import { wantGhost } from '../../src/ui/stages.ts';
import type { HudFrame, StartOptions } from '../../src/ui/types.ts';

beforeAll(open); afterAll(close);

function rider(car: CarId, owns: CarId[], saved?: string) {
  const starts: StartOptions[] = [], where: string[] = [], settings = { ...DEFAULTS, car };
  const hillBook = new HillBook(() => ({ getItem: k => k === 'foc.v1.climb' ? saved ?? null : null, setItem() {}, removeItem() {} }));
  const host = { hillBook, record() { return null; }, sound() {}, purse: { has: (key: string) => owns.includes(key.slice(4) as CarId) }, startStage: (hill: StageSpec, options: StartOptions) => { starts.push(options); where.push(hill.id); } };
  let plan: Plan, ready: ReadyScreen;
  const ctx = { host, suit() {}, ready(next: Plan) {
    if (!next.ride) { where.push(next.from!); next.go(); return; }
    plan = next; ready ??= new ReadyScreen(ctx, () => plan); ready.refresh(); ready.enter();
  }, device: 'keyboard', signs: 'letters', settings: () => settings, open: (screen: string) => where.push(screen) } as unknown as Ctx;
  const page = new HillsScreen(ctx); page.enter();
  return { page, get ready() { return ready; }, starts, where, settings, hillBook, el: page.el as unknown as El };
}

test('a medal on the old hill shows on the card without an old clock', () => {
  const hill = HILLS[0], old = { bike: 'carryon', s: hill.length, x: -40, height: hill.rise, time: 8 };
  const { el, page, hillBook, settings } = rider('conker', [], JSON.stringify({ [hill.id]: old }));
  settings.units = 'kmh';
  expect(el.querySelector('.lapel')!.textContent).toBe('Gold');
  for (const [height, word] of [[hill.silver, 'Silver'], [hill.bronze, 'Bronze']] as const) {
    const saved = { ...old, height, time: null };
    const other = rider('conker', [], JSON.stringify({ [hill.id]: saved }));
    expect(other.el.querySelector('.lapel')!.textContent).toBe(word);
  }
  hillBook.keep(hill, { ...old, bike: 'conker', height: 20, time: null }, () => null); page.enter();
  expect(el.querySelector('.lapel')!.textContent).toContain('20 m'); expect(hillBook.medal(hill)).toBe('gold');
});

test('a car driver can borrow the Conker and keeps the car', () => {
  const r = rider('vesper', ['vesper']);
  r.page.nav('ok'); expect(r.starts).toHaveLength(0);
  expect(r.ready.el.textContent).toContain('On loan'); expect(r.ready.el.textContent).toContain('Conker');
  r.ready.nav('ok'); r.page.nav('back');
  expect(r.starts).toEqual([{ bike: 'conker', ghost: true }]); expect(r.where).toEqual([HILLS[0].id, 'race']);
  expect(r.settings.car).toBe('vesper');
  wantGhost(false); r.page.nav('ok'); r.ready.nav('start'); wantGhost(true);
  expect(r.starts[1].ghost).toBe(false);
});

test('a scooter from the shed does not push in front of a bike that can win a medal', () => {
  const r = rider('vesper', ['vesper', 'margherita', 'conker']);
  r.page.nav('ok'); r.ready.nav('ok'); expect(r.starts[0].bike).toBe('conker');
  r.ready.nav('tabL'); r.page.enter(); r.page.nav('ok'); r.ready.nav('ok');
  expect(r.starts[1].bike).toBe('margherita'); // chosen by hand it stays
  expect(r.ready.el.textContent).toContain('Just for fun');
  const parked = rider('margherita', ['margherita', 'conker']); parked.page.nav('ok'); parked.ready.nav('ok'); expect(parked.starts[0].bike).toBe('margherita');
});

test('choose any available solo bike, and only those, with the two shoulder buttons', () => {
  const r = rider('mousetrap', [...ALL_CARS]), { page, starts, where, settings } = r;
  const bikes = Object.keys(FRAME).filter(solo);
  page.nav('start');
  for (const _ of bikes) { r.ready.nav('start'); r.ready.nav('tabR'); }
  expect(starts[0].bike).toBe('mousetrap');
  expect(starts.map(o => String(o.bike)).sort()).toEqual(bikes.sort());
  expect(CLIMBERS.every(b => starts.some(x => x.bike === b))).toBe(true);
  r.ready.nav('tabL'); page.nav('left'); page.nav('left'); page.nav('ok'); r.ready.nav('start');
  expect(where.at(-1)).toBe(HILLS.at(-1)!.id); expect(settings.car).toBe('mousetrap');
  const one = rider('vesper', ['billycan']);
  one.el.querySelector('.foc-track')!.click(); one.ready.nav('tabR'); one.ready.el.querySelector<HTMLButtonElement>('.go')!.click();
  expect(one.starts[0].bike).toBe('billycan');
});

test('the road beside the hills takes the machine from the garage and comes back to the hills', () => {
  for (const id of ['vesper', 'daft', 'conker', 'secondwind', 'soletrader', 'six', 'collie', 'pogo'] as const) {
    const { page, el, starts, where, settings, hillBook } = rider(id, [id]);
    page.nav('left'); expect(page.place()).toBe(NOSE.place); expect(el.textContent).toContain(NOSE.name);
    expect(page.says().slice(0, 2)).toEqual([NOSE.name, 'Road · All machines']);
    expect(el.textContent).toContain('One set of tyres'); expect(el.textContent).toContain('Choose');
    page.nav('tabR'); page.nav('ok');
    expect(where).toEqual(['hills', NOSE.id]); expect(starts).toEqual([{ ghost: true }]); expect(settings.car).toBe(id);
    expect(hillBook.help).toBeUndefined(); page.nav('right'); expect(page.place()).toBe(HILLS[0].place);
  }
});

test('the rider can try all the help on a hill and keep the old settings for the road', () => {
  const r = rider('vesper', []), { page, settings, hillBook } = r;
  settings.help = 'extra'; page.enter(); page.nav('ok');
  const { ready } = r; expect(ready.el.textContent).toContain('Extra');
  ready.nav('left'); ready.nav('up');
  expect(hillBook.help).toBe('full'); expect(ready.el.textContent).toContain('hold Go');
  expect(ready.says()[0]).toBe('Hill help · Full');
  page.nav('right'); page.enter(); page.nav('ok');
  expect(ready.el.textContent).toContain(HILLS[1].hint); expect(ready.el.textContent).toContain('Full');
  ready.nav('down'); ready.nav('down'); expect(hillBook.help).toBe('strong');
  hillBook.reset(); page.enter(); page.nav('ok'); expect(ready.el.textContent).toContain('Extra');
  expect(settings.help).toBe('extra');
});

test('a tap changes the bike, ghost and help without setting off', () => {
  const r = rider('vesper', ['conker', 'billycan']); r.page.nav('ok');
  const cards = r.ready.el.querySelectorAll<HTMLButtonElement>('.foc-card4'), first = cards[1]!.textContent;
  cards[1]!.click(); expect(cards[1]!.textContent).not.toBe(first);
  cards[2]!.click(); expect(cards[2]!.textContent).toContain('Off');
  cards[3]!.click(); expect(r.hillBook.help).not.toBe(r.settings.help);
  expect(r.starts).toHaveLength(0); cards[0]!.click(); wantGhost(true);
  expect(r.starts[0].ghost).toBe(false);
});

test('pausing on a hill shows the height and where leaving takes you', () => {
  const back: string[] = [];
  const page = new PauseScreen({ device: 'keyboard', signs: 'letters', host: { sound() {} } } as unknown as Ctx, { hill: true, retry() {}, resume() {}, quit: () => back.push('hills') });
  page.setInfo('Ben Slippy', '40 m'); page.enter();
  expect(page.el.textContent).toContain('40 m');
  expect(page.el.textContent).toContain('Leave the hill');
  page.nav('up'); expect(page.el.textContent).toContain('Choose another hill');
  page.nav('ok'); expect(back).toEqual(['hills']);
});

test('the target becomes a clock after gold and stays visible as a flag goes by', () => {
  const hill = HILLS[0], book = new HillBook(() => ({ getItem: () => null, setItem() {}, removeItem() {} }));
  const hud = new Hud({ device: 'keyboard', signs: 'letters', host: { hillBook: book, sound() {}, resetCar() {} } } as unknown as Ctx);
  hud.setUnits('kmh'); hud.setCar('conker');
  const el = hud.el as unknown as El, goal = el.querySelector('.goal')!, up = el.querySelector('.foc-rise')!;
  const climb = { hill, id: 'conker' as const, height: 0, time: 0, end: null, started: false };
  const frame: HudFrame = { climb, climbTry: 1, speed: 0, gear: 1, rpm: 1300, rpmRedline: 0, rpmMax: 0, shiftLight: false, time: 0, countdown: -10,
    s: 0, penalty: 0, wrongWay: false, resetPrompt: false, photoHint: false, ghostGap: NaN, ghostS: NaN };
  hud.frame(frame);
  expect(up.textContent).toContain('0 m'); expect(goal.textContent).toContain('16 m');
  hud.setUnits('mph'); climb.height = 15.87; hud.frame(frame);
  expect(up.textContent).toContain('52 ft'); expect(goal.textContent).toContain('52.5 ft');
  hud.setUnits('kmh'); climb.started = true; climb.height = 20;
  hud.frame(frame); expect(goal.textContent).toContain('46 m');
  book.keep(hill, { bike: 'conker', height: hill.rise, x: 0, s: hill.length, time: 25 }, () => null);
  frame.climbTry = 2; climb.height = 0; climb.started = false;
  hud.frame(frame); expect(goal.textContent).toContain('0:00.0');
  climb.started = true; frame.time = 8.22; climb.height = 15.99;
  hud.frame(frame); climb.height = 16.01; hud.frame(frame);
  expect(up.textContent).toContain('16 m'); expect(goal.textContent).toContain('0:08.2');
  hud.setUnits('mph'); hud.frame(frame);
  expect(up.textContent).toContain('52 ft'); expect(goal.textContent).toContain('0:08.2');
});

test('Again shows the latest time down the hill without leaving the race', () => {
  const book = new HillBook(() => ({ getItem: () => null, setItem() {}, removeItem() {} }));
  const hud = new Hud({ device: 'keyboard', signs: 'letters', host: { hillBook: book, sound() {}, resetCar() {} } } as unknown as Ctx);
  hud.setUnits('kmh'); hud.setCar('conker'); book.down.unlock();
  const personal = (hud.el as unknown as El).querySelector('.personal')!;
  const frame = { climb: { hill: HILLS[3], id: 'conker', started: false, down: { place: 1 } },
    time: 0, speed: 0, gear: 1, rpm: 1300, rpmMax: 0, rpmRedline: 0, ghostGap: NaN } as HudFrame;
  hud.frame(frame); expect(personal.textContent).toBe('');
  book.down.keep('conker', 6.35, 3, () => null);
  hud.frame(frame); expect(personal.textContent).toBe('Best 0:06.35');
  book.down.keep('conker', 6.19, 1, () => null);
  hud.frame(frame); expect(personal.textContent).toBe('Best 0:06.19');
});

test('the push bike tells you which foot goes first and when to sound the horn', () => {
  const r = rider('secondwind', ['conker', 'secondwind']);
  r.page.nav('start'); expect(r.starts).toHaveLength(0);
  expect(r.ready.el.textContent).toContain('Pedal');
  r.ready.nav('tabR'); expect(r.ready.el.textContent).not.toContain('Pedal');
  r.ready.nav('tabL'); r.ready.nav('start'); expect(r.starts[0].bike).toBe('secondwind');
  const ctx = { device: 'keyboard', signs: 'letters', host: { sound() {}, resetCar() {} } } as unknown as Ctx;
  const hud = new Hud(ctx), gate = (hud.el as unknown as El).querySelector('.foc-climb-go')!;
  hud.setCar('secondwind'); hud.drawPrompts();
  expect(gate.textContent).toContain('Pedal in turn'); expect(gate.textContent).toContain('B');
  Object.assign(ctx, { device: 'gamepad' }); hud.drawPrompts();
  expect(gate.textContent).toContain('LT'); expect(gate.textContent).toContain('RT'); expect(gate.textContent).toContain('RB');
  hud.setCar('conker'); hud.drawPrompts(); expect(gate.textContent).toContain('Go!');
});

test('the planks call for a lift until the rider has once been well past them', () => {
  const book = new HillBook(() => ({ getItem: () => null, setItem() {}, removeItem() {} })), hill = HILLS[0];
  const ctx = { device: 'keyboard', signs: 'letters', host: { hillBook: book, sound() {}, resetCar() {} } } as unknown as Ctx;
  const hud = new Hud(ctx), sign = (hud.el as unknown as El).querySelector('.foc-climb-ease')!, lit = () => sign.classList.contains('is-in');
  hud.setUnits('kmh'); hud.setCar('conker'); hud.drawPrompts();
  const climb = { hill, id: 'conker' as const, height: 20, time: 5, end: null, started: true, ease: false };
  const frame = { climb, climbTry: 1, speed: 9, gear: 2, rpm: 5000, rpmMax: 0, rpmRedline: 0, time: 5, countdown: -1, ghostGap: NaN } as HudFrame;
  hud.frame(frame); expect(lit()).toBeFalse();
  climb.ease = true; hud.frame(frame); expect(lit()).toBeTrue(); expect(sign.textContent).toContain('Let go!');
  climb.ease = false; hud.frame(frame); expect(lit()).toBeFalse();
  const mark = { bike: 'conker' as const, x: 0, time: null };
  book.keep(hill, { ...mark, height: 30, s: PLANKS.sand + 2 }, () => null);
  climb.ease = true; hud.frame(frame); expect(lit()).toBeTrue();
  book.keep(hill, { ...mark, height: 45, s: PLANKS.sand + 20 }, () => null);
  hud.frame(frame); expect(lit()).toBeFalse();
  Object.assign(ctx, { device: 'gamepad' }); hud.drawPrompts(); expect(sign.textContent).toContain('RT');
  hud.setCar('secondwind'); hud.drawPrompts(); expect(sign.textContent).toBe('Stop pedalling!');
});

test('leaving a hill puts the sign out, and a bike from the shed learns the planks for this visit', async () => {
  const book = new HillBook(() => ({ getItem: () => null, setItem() {}, removeItem() {} })), hill = HILLS[0], { road } = await generateStage(hill);
  const hud = new Hud({ device: 'keyboard', signs: 'letters', host: { hillBook: book, sound() {}, resetCar() {} } } as unknown as Ctx);
  const sign = (hud.el as unknown as El).querySelector('.foc-climb-ease')!, lit = () => sign.classList.contains('is-in');
  hud.setUnits('kmh'); hud.setCar('puddle');
  const climb = { hill, id: 'puddle' as const, height: 28, time: 5, end: null, started: true, ease: true, markS: PLANKS.sand as number };
  const frame = { climb, climbTry: 1, speed: 9, gear: 2, rpm: 5000, rpmMax: 0, rpmRedline: 0, time: 5, countdown: -1, ghostGap: NaN } as HudFrame;
  hud.frame(frame); expect(lit()).toBeTrue();
  hud.begin({ spec: hill, roads: { road }, notes: [], ghost: false, record: null, preview: makePreview(road) }); expect(lit()).toBeFalse();
  hud.frame(frame); expect(lit()).toBeTrue();
  climb.markS = PLANKS.sand + 20; hud.frame(frame); expect(lit()).toBeFalse();
  climb.markS = PLANKS.sand; hud.frame(frame); expect(lit()).toBeFalse();
  hud.frame({ ...frame, climb: { ...climb, hill: HILLS[1] } }); expect(lit()).toBeTrue();
});

test('the board says why the front wheel came up, and says nothing after any other fall', () => {
  const page = new HillScore({ settings: () => DEFAULTS } as unknown as Ctx), round = new Round();
  const ride: Try = { bike: 'conker', height: 25, x: 0, s: 78, time: null, end: 'back', planks: true };
  const says = (now: Try) => { page.show({ hill: HILLS[0], ride: now, round, record: false }); return page.el.textContent; };
  round.tries.push(ride); round.best = ride;
  expect(says(ride)).toContain('Front wheel up? Let go of the gas!');
  expect(says({ ...ride, bike: 'secondwind' })).toContain('Front wheel up? Stop pedalling!');
  expect(says({ ...ride, planks: false })).not.toContain('Front wheel');
});

test('a tyre that stops inches short shows the fraction still to go in feet', () => {
  const page = new HillScore({ settings: () => ({ ...DEFAULTS, units: 'mph' }) } as unknown as Ctx);
  const round = new Round(), ride: Try = { bike: 'conker', height: 15.87, x: 0, s: 49, time: null, end: 'stuck' };
  round.tries.push(ride); round.best = ride;
  page.show({ hill: HILLS[0], ride, round, record: false });
  expect(page.el.textContent).toContain('52 ft'); expect(page.el.textContent).toContain('Bronze at 52.5 ft');
  page.show({ hill: HILLS[0], ride: { ...ride, height: 45.94 }, round, record: false });
  expect(page.el.textContent).toContain('150 ft'); expect(page.el.textContent).toContain('Silver at 150.9 ft');
});

test('again comes first on the third try too, with the highest mark picked out', () => {
  const actions: string[] = [], add = (s: string) => () => actions.push(s);
  const score = new HillScore({ host: { sound() {}, retry: add('again'), quit: add('hills'), watchReplay: add('watch') }, settings: () => DEFAULTS } as unknown as Ctx);
  const round = new Round(), hill = HILLS[0], ride: Try = { bike: 'conker', height: 27, x: 6, s: 46, time: null, end: 'stuck' };
  round.tries.push({ ...ride, height: 30 }, { ...ride, height: 42 }, ride); round.best = round.tries[1];
  score.show({ round, ride, hill, record: false }); score.enter();
  const el = score.el as unknown as El;
  expect(el.textContent).toContain('Best of three');
  expect(el.querySelector('.high')!.textContent).toBe(altitude(42, DEFAULTS.units));
  expect(score.says()).toEqual(['bronze', 'Again']);
  score.nav('ok'); score.nav('right'); expect(score.says()).toEqual(['bronze', 'Watch the replay']);
  score.nav('ok'); score.enter(); // back from the replay
  expect(score.says()).toEqual(['bronze', 'Again']);
  score.nav('ok'); score.nav('left'); expect(score.says()).toEqual(['bronze', 'Back']);
  score.nav('back');
  expect(actions).toEqual(['again', 'watch', 'again', 'hills']);
  round.next();
  ride.end = 'top'; ride.time = 13.45; ride.height = hill.rise;
  round.tries.push(ride); round.best = ride;
  score.show({ round, ride, hill, record: true }); score.enter();
  expect(el.textContent).toContain('0:13.45'); expect(el.textContent).toContain('New best!');
  expect(el.textContent).toContain('Time beaten!'); expect(score.says()).toEqual(['gold', 'Again']);
  score.show({ round, ride: { ...ride, time: 31 }, hill, record: true }); score.enter();
  expect(el.textContent).toContain('Beat 0:24.00');
  score.show({ round, ride: { ...ride, bike: 'carousel', time: 15.45 }, hill, record: false }); score.enter();
  expect(el.textContent).toContain('Beat 0:14.00');
  score.nav('ok'); expect(actions.at(-1)).toBe('again');
  score.show({ round, ride: { ...ride, bike: 'puddle' }, hill, record: false }); score.enter();
  expect(el.textContent).toContain('Just for fun'); expect(score.says()).toEqual(['Again']);
});

test('full help on the meadow still calls for a lift', () => {
  const r = rider('conker', []);
  r.settings.help = 'extra'; r.page.enter();
  r.page.nav('down'); r.page.nav('ok'); r.ready.nav('up');
  expect(r.page.says()[0]).toBe('Hard Cheese');
  expect(r.ready.el.textContent).toContain('The first cheese takes your line.');
  expect(r.ready.el.textContent).toContain('Ease off at yellow.');
});

test('reaching the fourth summit opens the way down with a separate best', () => {
  const r = rider('vesper', []), { hillBook, page, starts, where, el } = r;
  const tiles = el.querySelectorAll('.foc-track'), back = tiles[4]!;
  expect(tiles).toHaveLength(6); expect(back.textContent).toContain('Reach the top of Hard Cheese');
  back.click(); expect(where).toEqual([]); expect(starts).toEqual([]);
  page.nav('right'); page.nav('down'); expect(page.says()[0]).toBe(HILLS[1]!.name);
  page.nav('left'); page.nav('left'); page.nav('left'); page.nav('ok'); r.ready.nav('ok');
  expect(where.at(-1)).toBe('climb-cheese'); expect(starts.at(-1)?.down).toBeUndefined();
  hillBook.down.unlock(); hillBook.down.keep('conker', 6.19, 2, () => null); page.enter();
  page.nav('right'); expect(page.says()[0]).toBe('Race them down'); expect(back.textContent).toContain('0:06.19');
  page.nav('ok'); expect(r.ready.el.textContent).toContain('Race them down');
  r.ready.nav('ok'); expect(starts.at(-1)).toEqual({ ghost: true, bike: 'conker', down: true });
  page.nav('right'); expect(page.place()).toBe(NOSE.place);
  page.nav('left'); expect(page.says()[0]).toBe('Race them down');
  page.nav('left'); page.nav('ok'); r.ready.nav('ok'); expect(starts.at(-1)?.down).toBeUndefined();
  back.click(); r.ready.nav('start'); expect(starts.at(-1)?.down).toBeTrue();
  hillBook.reset(); page.enter(); page.nav('ok'); r.ready.nav('ok'); expect(starts.at(-1)?.down).toBeUndefined();
});

test('a third try with a summit offers the race and a sliding finish still earns a medal', () => {
  const starts: StartOptions[] = [];
  const score = new HillScore({ host: { sound() {}, startStage(_: StageSpec, options: StartOptions) { starts.push(options); } }, settings: () => DEFAULTS } as unknown as Ctx);
  const hill = HILLS.find(h => h.hill === 'cheese')!, round = new Round();
  const gold: Try = { bike: 'conker', height: hill.rise, x: 1, s: hill.length, time: 19, end: 'top' };
  const low: Try = { ...gold, height: 10, s: 34, time: null, end: 'cheese' };
  round.tries.push(gold, low, low); round.best = gold;
  score.show({ round, ride: low, hill, record: false }); score.enter();
  expect(score.says()).toEqual(['Again']);
  score.nav('right'); score.nav('ok');
  expect(starts).toEqual([{ bike: 'conker', ghost: true, down: true }]);
  score.show({ down: true, hill, bike: 'conker', place: 4, time: 6.5, fallen: true, record: true }); score.enter();
  expect(score.says()).toEqual(['Fourth', 'silver', 'Again']);
  expect(score.el.textContent).toContain('4th'); expect(score.el.textContent).toContain('0:06.50');
  score.nav('right'); expect(score.says()).toEqual(['Fourth', 'silver', 'Watch the replay']);
  score.show({ down: true, hill, bike: 'puddle', place: 1, time: 5.8, fallen: false, record: false }); score.enter();
  expect(score.el.textContent).toContain('Just for fun'); expect(score.says()).toEqual(['First', 'Again']);
});

test('the arrows move between the same columns as on the circuit page', () => {
  const { hillBook, page } = rider('vesper', []);
  hillBook.down.unlock(); page.enter();
  for (let i = 0; i < 3; i++) {
    expect(page.says()[0]).toBe(HILLS[i]!.name);
    page.nav('down'); expect(page.says()[0]).toBe([HILLS[3]!.name, 'Race them down', NOSE.name][i]);
    page.nav('up'); expect(page.says()[0]).toBe(HILLS[i]!.name); page.nav('right');
  }
});
