import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, type El } from './page.ts';
import { ALL_CARS, CAR_SPEC, type CarId, type StageSpec } from '../../src/contracts.ts';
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
import { Hud } from '../../src/ui/hud.ts';
import { generateStage } from '../../src/stage/index.ts';
import { wantGhost } from '../../src/ui/stages.ts';
import type { HudFrame, StartOptions } from '../../src/ui/types.ts';

beforeAll(open); afterAll(close);

function rider(car: CarId, owns: CarId[], saved?: string) {
  const starts: StartOptions[] = [], where: string[] = [], settings = { ...DEFAULTS, car };
  const hillBook = new HillBook(() => ({ getItem: k => k === 'foc.v1.climb' ? saved ?? null : null, setItem() {}, removeItem() {} }));
  const host = { hillBook, record() { return null; }, sound() {}, purse: { has: (key: string) => owns.includes(key.slice(4) as CarId) }, startStage: (hill: StageSpec, options: StartOptions) => { starts.push(options); where.push(hill.id); } };
  const page = new HillsScreen({ host, suit() {}, ready(plan: Plan) { where.push(plan.from!); plan.go(); }, device: 'keyboard', signs: 'letters', settings: () => settings, open: (screen: string) => where.push(screen) } as unknown as Ctx);
  page.enter();
  return { page, starts, where, settings, hillBook, el: page.el as unknown as El };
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

test('a car driver can ride at once and keeps the car', () => {
  const { page, where, starts, el, settings } = rider('vesper', ['vesper']);
  expect(el.textContent).toContain('On loan'); expect(el.textContent).toContain('Conker');
  page.nav('ok'); page.nav('back');
  expect(starts).toEqual([{ bike: 'conker', ghost: true }]); expect(where).toEqual([HILLS[0].id, 'race']);
  expect(settings.car).toBe('vesper');
  wantGhost(false); page.nav('ok'); wantGhost(true);
  expect(starts[1].ghost).toBe(false);
});

test('a scooter from the shed does not push in front of a bike that can win a medal', () => {
  const { page, starts } = rider('vesper', ['vesper', 'margherita', 'conker']);
  page.nav('ok'); expect(starts[0].bike).toBe('conker');
  page.nav('tabL'); page.enter(); page.nav('ok'); expect(starts[1].bike).toBe('margherita'); // chosen by hand it stays
  const parked = rider('margherita', ['margherita', 'conker']); parked.page.nav('ok'); expect(parked.starts[0].bike).toBe('margherita');
});

test('choose any available solo bike, and only those, with the two shoulder buttons', () => {
  const { page, starts, where, settings } = rider('mousetrap', [...ALL_CARS]);
  const bikes = Object.keys(FRAME).filter(solo);
  for (const _ of bikes) { page.nav('start'); page.nav('tabR'); }
  expect(starts[0].bike).toBe('mousetrap');
  expect(starts.map(o => String(o.bike)).sort()).toEqual(bikes.sort());
  expect(CLIMBERS.every(b => starts.some(x => x.bike === b))).toBe(true);
  page.nav('tabL'); page.nav('left'); page.nav('left'); page.nav('ok');
  expect(where.at(-1)).toBe(HILLS.at(-1)!.id); expect(settings.car).toBe('mousetrap');
  const one = rider('vesper', ['billycan']);
  one.page.nav('tabR'); one.el.querySelector('.ride')!.click();
  expect(one.starts[0].bike).toBe('billycan');
});

test('the road beside the hills takes the machine from the garage and comes back to the hills', () => {
  for (const id of ['vesper', 'daft', 'conker', 'secondwind', 'soletrader', 'six', 'collie', 'pogo'] as const) {
    const { page, el, starts, where, settings, hillBook } = rider(id, [id]);
    page.nav('left'); expect(page.place()).toBe(NOSE.place); expect(el.textContent).toContain(NOSE.name);
    expect(page.says()).toEqual(['Road', CAR_SPEC[id].name, 'Pick a road and beat the clock.']);
    expect(el.textContent).toContain('One set of tyres'); expect(el.textContent).toContain('Choose');
    page.nav('tabR'); page.nav('up'); page.nav('ok');
    expect(where).toEqual(['hills', NOSE.id]); expect(starts).toEqual([{ ghost: true }]); expect(settings.car).toBe(id);
    expect(hillBook.help).toBeUndefined(); page.nav('right'); expect(page.place()).toBe(HILLS[0].place);
  }
});

test('the rider can try all the help on a hill and keep the old settings for the road', () => {
  const { page, settings, hillBook, el } = rider('vesper', []);
  settings.help = 'extra'; page.enter();
  expect(el.textContent).toContain('Help · Extra');
  page.nav('up');
  expect(hillBook.help).toBe('full'); expect(el.textContent).toContain('hold Go');
  expect(page.says().slice(2, 4)).toEqual(['Driving help', 'Full']);
  page.nav('right'); expect(el.textContent).toContain(HILLS[1].hint);
  page.enter(); expect(el.textContent).toContain('Help · Full');
  page.nav('down'); page.nav('down'); expect(hillBook.help).toBe('strong');
  hillBook.reset(); page.enter(); expect(el.textContent).toContain('Help · Extra');
  expect(settings.help).toBe('extra');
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
  const { page, el, starts } = rider('secondwind', ['conker', 'secondwind']);
  page.nav('start'); expect(starts[0].bike).toBe('secondwind');
  expect(el.textContent).toContain('Pedal');
  page.nav('tabR'); expect(el.textContent).not.toContain('Pedal');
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
  const { page, settings, el } = rider('conker', []);
  settings.help = 'extra'; page.enter();
  page.nav('left'); page.nav('left'); page.nav('up');
  expect(page.says()[0]).toBe('Hard Cheese');
  expect(el.textContent).toContain('The first cheese takes your line.');
  expect(el.textContent).toContain('Ease off at yellow.');
});

test('the fourth card opens a race back down, with the same controls and a separate best', () => {
  const { hillBook, page, starts, where, el } = rider('vesper', []);
  const back = el.querySelector('.way-back')!;
  expect(back.textContent).toContain('Get to the top');
  page.nav('left'); page.nav('left'); page.nav('ok');
  expect(where.at(-1)).toBe('climb-cheese'); expect(starts.at(-1)?.down).toBeUndefined();
  hillBook.down.unlock(); hillBook.down.keep('conker', 6.19, 2, () => null); page.enter();
  page.nav('right'); expect(page.says()[0]).toBe('Race'); expect(back.textContent).toContain('Race them down');
  expect(el.textContent).toContain('0:06.19');
  page.nav('ok'); expect(starts.at(-1)).toEqual({ ghost: true, bike: 'conker', down: true });
  page.nav('right'); expect(page.place()).toBe(NOSE.place);
  page.nav('left'); expect(page.says()[0]).toBe('Race');
  page.nav('left'); page.nav('ok'); expect(starts.at(-1)?.down).toBeUndefined();
  back.click(); expect(starts.at(-1)?.down).toBeTrue();
  hillBook.reset(); page.enter(); page.nav('ok'); expect(starts.at(-1)?.down).toBeUndefined();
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

test('crossing other tiles with the mouse on the way to the button keeps the hill that was clicked', () => {
  const { hillBook, page, starts, where, el } = rider('vesper', []);
  hillBook.down.unlock(); page.enter();
  const banks = el.querySelectorAll('.bank'), back = el.querySelector('.way-back')!, ride = el.querySelector('.ride')!;
  banks[0]!.click();
  banks[1]!.fire('pointerenter', { pointerType: 'mouse' });
  banks[4]!.fire('pointerenter', { pointerType: 'mouse' });
  back.fire('pointerenter', { pointerType: 'mouse' });
  ride.click();
  expect(where).toEqual([HILLS[0].id]); expect(starts.at(-1)?.down).toBeUndefined();
  // Same for keys and controller after the mouse has passed over another tile.
  banks[4]!.fire('pointerenter', { pointerType: 'mouse' });
  page.nav('right'); page.nav('ok');
  expect(where.at(-1)).toBe(HILLS[1].id);
});
