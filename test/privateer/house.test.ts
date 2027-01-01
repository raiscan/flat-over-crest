/** The career for grown-ups is played with the keys, and nothing of the normal game or the child's career may notice. */
import { expect, spyOn, test } from 'bun:test';
import { CAR_SPEC, liveryOf } from '../../src/contracts.ts';
import { El } from '../ui/page.ts';
import { Privateer, readMotor } from '../../src/game/privateer.ts';
import { LEVELS } from '../../src/shared/career.ts';
import { CLASSES } from '../../src/shared/privateer/events.ts';
import { FULL, GROUPS } from '../../src/shared/privateer/parts.ts';
import { Rng } from '../../src/shared/rng.ts';
import { STAGES, TRACKS } from '../../src/stage/index.ts';
import { rivalry } from '../../src/ui/stages.ts';
import type { NavInput } from '../../src/ui/types.ts';
import { begin, kept, root, nap, errors, play, read, results, world, until, key, text, press, game, host, screen, others, switchOn, goHome, buy, toTheStart, elsewhere, pages, later, playHere } from './play.ts';

playHere();

/** Along the headings with a shoulder, the shorter way round; once round all of them to come back to the page one is on. */
function visit(name: string) {
  const tabs = root.querySelectorAll('.pv-tabs .foc-tab'), n = tabs.length, on = () => tabs.findIndex(b => b.classList.contains('on')), want = tabs.findIndex(b => b.textContent === name);
  if (want < 0 || on() < 0) throw Error('No way to ' + name);
  const right = (want - on() + n) % n || n, left = n - right || n; for (let i = 0; i < Math.min(left, right); i++) key(left < right ? 'tabL' : 'tabR');
  expect(tabs[on()]!.textContent).toBe(name);
}

test('the door opens after the right sum only, and the way out needs none', () => {
  switchOn(false); expect(host.privateer.on).toBe(false); switchOn(); expect(host.privateer.on).toBe(true); press('Career'); expect(screen()).toBe('privateer'); key('back'); expect(screen()).toBe('race');
  press('Options'); press('Game'); press('Grown-up career'); expect(host.privateer.on).toBe(false); key('back'); press('Career'); expect(['prize', 'career']).toContain(screen()); // the child's banger is still to be unwrapped
});

test('a test for grown-ups: no medal, no coin, no record, no second start, and the normal car stands there again afterwards', async () => {
  const mine = JSON.stringify(host.getSettings()), coins = host.purse.coins; switchOn(); press('Career'); const before = others(); await toTheStart();
  expect(host.getSettings().car).not.toBe(undefined); await until(() => world.scene?.bare?.length); expect(world.scene!.lights.power).toBeLessThan(1); expect(world.applied!.cars[host.getSettings().car].paint).toHaveProperty('plain', true);
  key('start'); expect(screen()).toBe('pause'); expect(text()).not.toContain('Start again'); press('Options'); press('Game'); expect(text()).not.toContain('Grown-up career'); key('back', 'back'); host.retry(); await nap(20); expect(screen()).toBe('drive');
  game.finish(); expect(screen()).toBe('results'); const r = results.at(-1)!; expect([r.medal, r.record, r.reward, r.next]).toEqual([null, false, null, null]); expect(r.privateer).toBeDefined(); expect(r.career).toBeUndefined(); expect(text()).toContain('Crest Motor Club');
  press('Home'); expect(screen()).toBe('privateer'); key('back'); expect(screen()).toBe('race'); expect(JSON.stringify(host.getSettings())).toBe(mine); expect(host.purse.coins).toBe(coins); expect(others()).toBe(before); expect(host.career.begun).toBe(false); expect(errors).toEqual([]);
});

test('after that the child\u2019s career and the normal game are what they always were', async () => {
  switchOn(); press('Career'); await toTheStart(); key('start'); goHome(); expect(screen()).toBe('privateer'); expect(host.privateer.book.event).toBeNull(); key('back'); host.privateer.turn(false);
  press('Career'); host.career.start('l1'); await until(() => screen() === 'drive'); await until(() => world.scene && !world.scene.bare); expect([world.scene!.fumes, world.scene!.lights.power]).toEqual([undefined, undefined]); expect(host.getSettings().car).toBe('pip' as never);
  game.skipCountdown(); game.finish(); expect(results.at(-1)!.career).toBeDefined(); expect(results.at(-1)!.privateer).toBeUndefined(); expect(host.privateer.book.week).toBe(1); /* nothing has been driven to its end there */ host.retry(); await until(() => screen() === 'drive'); host.quit(); expect(['prize', 'career']).toContain(screen());
  host.startStage(STAGES[0]!, { ghost: false }); await until(() => screen() === 'drive'); key('start'); expect(text()).toContain('Start again'); key('back'); game.skipCountdown(); await nap(40); game.finish(); expect(results.at(-1)!.medal).toBe('gold'); expect(results.at(-1)!.record).toBe(true); expect(results.at(-1)!.reward).not.toBeNull(); expect(errors).toEqual([]);
});

test('the Privateer red band starts at the fitted limit, even above the painted clock', async () => {
  switchOn(); press('Career');
  const { book } = host.privateer, motor = readMotor({ id: 'cricket', parts: FULL, kit: { balance: 'balance' } })!;
  book.motors = [motor]; book.choose(0); host.privateer.show(motor);
  const ready = spyOn(pages.at(-1)!, 'stageReady');
  try {
    await toTheStart();
    expect(ready.mock.calls.at(-1)![0].dials).toMatchObject({ car: 'cricket', red: 13600, high: 14000 });
    expect(world.scene!.limit).toBe(13600);
  } finally { ready.mockRestore(); }
});

/** the weekend of that rally, or of a rallycross meeting: the calendar decides when there is one */
const soon = (id: string) => { const { book } = host.privateer; while (book.bar(id === 'x' ? 'cross' : 'rally', id === 'x' ? 'l' : id) === 'date') book.week++; };

test('a private car comes out for its test and leaves no paint or settings in the normal garage', async () => {
  const mine = JSON.stringify(host.getSettings()); switchOn(); press('Career');
  const before = others(), { book } = host.privateer, motor = readMotor({ id: 'chaperone', parts: FULL })!;
  book.motors = [motor]; book.choose(0); host.privateer.show(motor); expect(host.getSettings().car).toBe('chaperone');
  await toTheStart(); expect(world.applied!.car).toBe('chaperone'); expect(world.applied!.cars.chaperone.paint).toHaveProperty('plain', false); game.finish(); press('Home'); key('back');
  const home = host.getSettings();
  expect(liveryOf(home, 'chaperone')).toEqual({ ...CAR_SPEC.chaperone.works, number: home.number, wrap: 'none' });
  expect(JSON.stringify(home)).toBe(mine); expect(others()).toBe(before); expect(errors).toEqual([]);
});

test('whoever starts anything else out of the garage of the grown-ups drives the normal car', async () => {
  const mine = JSON.stringify(host.getSettings()); switchOn(); press('Career'); buy(); host.privateer.enter(); expect(JSON.stringify(host.getSettings())).not.toBe(mine);
  host.startStage(STAGES[1]!, { ghost: false }); await until(() => screen() === 'drive'); expect(JSON.stringify(host.getSettings())).toBe(mine); expect(host.privateer.driving).toBe(false); expect(errors).toEqual([]);
});

test('a race against the computer has its own door, which is shut while the career for grown-ups is on, and nobody comes along to an event of it', async () => {
  const doors = () => root.querySelectorAll('.foc-menu .foc-item').filter(e => { let up: El | null = e; while (up) { if (up.classList.contains('is-out')) return false; up = up.parentNode; } return true; }).map(e => e.textContent.replace(/^\d\d/, '')), main = ['Race', 'Shop', 'Options', 'How to drive'], all = ['Rally', 'Rallycross', 'Rival', 'Career', 'Cups', 'Hill climb', 'Drag race', 'Random stage', 'Garage'];
  expect(doors()).toEqual(main); press('Race'); expect(doors()).toEqual(all); press('Garage'); expect(screen()).toBe('garage'); key('back'); expect(screen()).toBe('race'); press('Rival'); expect(text()).toContain('Race!'); const { name } = rivalry.who; key('ok'); expect(screen()).toBe('ready'); key('ok'); await until(() => screen() === 'drive'); expect(game.foe!.who.name).toBe(name); expect(world.beside).not.toBeNull(); await until(() => world.scene?.rival);
  game.skipCountdown(); await nap(40); game.finish(); expect(results.at(-1)!.rival!.name).toBe(name); host.quit(); while (screen() === 'prize') key('ok'); expect(screen()).toBe('menu');
  switchOn(); press('Race'); expect(doors()).toEqual(all.filter(d => d !== 'Rival')); press('Rally'); expect(text()).not.toContain('Race!'); key('back');
  press('Career'); await toTheStart(); expect(game.foe).toBeNull(); expect(world.beside).toBeNull(); await until(() => world.scene?.bare?.length); expect(world.scene!.rival).toBeNull(); await nap(20); game.finish(); expect(results.at(-1)!.rival).toBeUndefined(); expect(results.at(-1)!.privateer).toBeDefined(); press('Home'); key('back');
  press('Options'); press('Game'); press('Grown-up career'); key('back'); expect(doors()).toEqual(main); press('Race'); expect(doors()).toEqual(all); expect(errors).toEqual([]);
});

test('whoever looks into the race and goes back finds the clock behind every other door', () => {
  press('Rival'); expect(text()).toContain('Race!'); key('back'); press('Cups'); key('ok'); if (screen() === 'stages') expect(text()).not.toContain('Race!'); expect(screen()).toBe('stages');
});

test('the box at Christmas belongs to the normal game: grown-ups pass it by, and it is still there afterwards', () => {
  const box = spyOn(host.purse as { gift: () => number }, 'gift').mockImplementation(() => 25); switchOn(); (navigator as { webdriver: boolean }).webdriver = false;
  try { press('Career'); key('back'); expect(screen()).toBe('race'); host.privateer.turn(false); pages.at(-1)!.go('menu'); expect(screen()).toBe('present'); } finally { (navigator as { webdriver: boolean }).webdriver = true; box.mockRestore(); }
});

test('nothing is read out here, and what the main menu was saying stops at once', async () => {
  await nap(450); /* the pages of the tests before have finished their sentences */ host.setSettings({ ...host.getSettings(), aloud: true }); switchOn(); await until(() => read.some(t => t.length)); read.length = 0; press('Career'); expect(read.at(-1)).toEqual([]); read.length = 0;
  const all: NavInput[] = ['down', 'tabR', 'left', 'down', 'tabL', 'ok', 'down', 'right', 'tabR', 'down', 'right', 'back', 'tabR', 'down']; for (const k of all) { key(k); expect(screen()).toBe('privateer'); await nap(5); } await nap(500); expect(read.flat()).toEqual([]);
});

/** the one thing that leaves this career: the farmer's tractor, for a place among the first three in the Village Cup */
const withTractor = (store: string) => { const all = JSON.parse(store) as [string, string][], purse = all.find(([key]) => key === 'foc.v1.purse')!, kept = JSON.parse(purse[1]); kept.things.push('car:bull'); kept.fresh.push('bull'); purse[1] = JSON.stringify(kept); return JSON.stringify(all); };

test('from the first advertisement to the end of the Village Cup, twice, with the keys alone', async () => {
  const { book } = host.privateer, before = others(), tab = () => root.querySelectorAll('.foc-priv').at(-1)!.dataset.tab, row = (label: string) => root.querySelectorAll('.pv-row').findIndex(e => e.textContent.startsWith(label)), at = () => root.querySelectorAll('.pv-row').findIndex(e => e.classList.contains('is-focus'));
  const to = (label: string) => { const want = row(label); if (want < 0) throw new Error(`no row says ${label}: ${text()}`); while (at() !== want) key(at() < want ? 'down' : 'up'); }, drive = async () => { await until(() => screen() === 'drive'); game.skipCountdown(); await nap(6); game.finish(); expect(screen()).toBe('results'); };
  switchOn(); press('Career'); expect(text()).toContain('\u00a3500'); key('ok'); buy(); key('back'); expect(book.motors).toHaveLength(1);
  for (let round = 0; round < 2; round++) {
    // whatever the examiner thinks of standing still at the finish: the licence is not what is tried out here
    for (const id of ['l1', 'l2', 'l3', 'l4']) if (!book.has(id)) { book.money += 12; book.enter('test', id); host.privateer.drive(); await drive(); (book as any).done.add(id); key('back'); expect(screen()).toBe('privateer'); }
    soon('lr'); visit('Calendar'); expect(tab()).toBe('calendar'); to('Village Cup'); book.money = Math.max(book.money, 25); const money = book.money; key('ok'); expect(tab()).toBe('line'); expect(book.money).toBe(money); expect(text()).toContain('Pay \u00a325'); key('ok'); await drive(); expect(book.money).toBe(money - 25); expect(text()).toContain('To the service park'); expect(book.event!.service).not.toBeNull();
    expect(root.querySelectorAll('.pv-entry .pv-model')).toHaveLength(8);
    while (book.event) { book.motor!.ills.discs = 0.6; key('ok'); expect(screen()).toBe('privateer'); expect(root.querySelectorAll('.foc-priv').at(-1)!.dataset.tab).toBe('service'); expect(at()).toBe(0); /* never on the way out: a second press would drive off with everything broken */ to('A cup of tea'); key('ok'); expect(book.event.service!.spent).toBe(2); to('Out to'); key('ok'); await drive(); }
    expect(text()).toContain('Prize'); expect(book.money).toBeGreaterThan(money - 25); key('back'); expect(screen()).toBe('privateer');
  }
  expect(book.open).toBe(2); expect(book.village).toBeGreaterThan(0); expect(others()).toBe(withTractor(before)); expect(errors).toEqual([]);
}, 20_000);

test('the tractor and the next class on the same evening are one short paragraph: there is room for two lines, then come the buttons', async () => {
  const { book } = host.privateer, to = (label: string) => { for (let i = 0; i < 30 && !root.querySelectorAll('.pv-row').find(e => e.classList.contains('is-focus'))!.textContent.startsWith(label); i++) key('down'); }, drive = async () => { await until(() => screen() === 'drive'); game.skipCountdown(); await nap(6); game.finish(); expect(screen()).toBe('results'); };
  switchOn(); press('Career'); buy(); for (const id of ['l1', 'l2', 'l3', 'l4']) (book as any).done.add(id); (book as any).signed.l = 1; book.motor!.ills = {}; book.money = 900; soon('lr'); visit('Calendar'); to('Village Cup'); key('ok', 'ok'); await drive(); while (book.event) { key('ok'); to('Out to'); key('ok'); await drive(); }
  const news = root.querySelectorAll('.foc-pres .open').map(e => e.textContent); expect(news).toEqual(['And the farmer has given you his tractor. Look in Race, then Garage. The Club class is open.']); expect(errors).toEqual([]);
}, 20_000);

test('the calendar: in the first row left and right turn to the weekends to come, which can be read and not entered; a rallycross meeting is a heat, a service park and a final with four others', async () => {
  play.real = true; try {
  const { book } = host.privateer, tab = () => root.querySelectorAll('.foc-priv').at(-1)!.dataset.tab, rows = () => root.querySelectorAll('.pv-row').map(e => e.textContent), at = () => root.querySelectorAll('.pv-row').findIndex(e => e.classList.contains('is-focus')), to = (label: string) => { const want = rows().findIndex(t => t.startsWith(label)); if (want < 0) throw new Error(`no row says ${label}: ${rows()}`); while (at() !== want) key(at() < want ? 'down' : 'up'); };
  switchOn(); press('Career'); buy(); book.motor!.ills = {}; book.money = 900; soon('x'); const { week } = book, { road, entry } = book.cross; key('back'); press('Career'); visit('Calendar'); expect(tab()).toBe('calendar'); expect(root.querySelectorAll('.pv-weeks .sheet')).toHaveLength(4); expect(root.querySelectorAll('.pv-weeks .sheet')[0]!.classList.contains('is-on')).toBe(true);
  to('This weekend'); key('right'); expect(root.querySelectorAll('.pv-weeks .sheet')[1]!.classList.contains('is-on')).toBe(true); to('A sprint'); expect(text()).toContain('Next weekend'); key('ok', 'ok'); expect([tab(), book.event]).toEqual(['calendar', null]); key('left'); expect(root.querySelectorAll('.pv-weeks .sheet')[1]!.classList.contains('is-on')).toBe(true); /* on every other row they have nothing to say */ to('Next weekend'); key('left'); to(`${road.name} rallycross`); const announced = root.querySelector('.pv-programme')!.textContent; key('ok'); expect(tab()).toBe('line'); expect(root.querySelector('.pv-programme')!.textContent).toBe(announced); expect(text()).toContain('One lap for your place on the grid. Then the final, four laps.'); expect(book.money).toBe(900); key('ok');
  await until(() => screen() === 'drive', 60); expect(book.money).toBe(900 - entry); expect(game.field!.drivers).toHaveLength(4); const grid = () => game.field!.drivers.map(d => [d.who.name, d.who.car] as const), four = grid(); expect(new Set([book.motor!.id, ...four.map(f => f[1])]).size).toBe(5); for (const [name, id] of four) expect(announced).toContain(name + CAR_SPEC[id].name); expect(game.state.length).toBe(road.length); expect(game.state.data!.joker).toBeUndefined(); game.skipCountdown(); await nap(6); game.finish(); expect(screen()).toBe('results'); expect(text()).toContain('Qualifying: one lap'); expect(text()).toContain('on the grid'); expect(text()).not.toContain('of eight'); for (const [name, id] of four) expect(text()).toContain(name + CAR_SPEC[id].name); expect(book.week).toBe(week);
  const { heat } = book.event!; key('ok'); expect(tab()).toBe('service'); expect(text()).toContain('in qualifying'); expect(text()).toContain('grid of the final'); to('Out to'); expect(root.querySelector('.pv-programme')!.textContent).toBe(announced); key('ok'); await until(() => screen() === 'drive', 60); expect(game.state.length).toBe(road.length * 4); expect(game.field!.slot).toBe(heat! - 1); expect(grid()).toEqual(four); game.skipCountdown(); await nap(6); game.finish(); expect(text()).toContain('of five'); expect(text()).toContain('Prize'); expect(book.week).toBe(week + 1); key('ok'); expect([screen(), tab()]).toEqual(['privateer', 'map']); expect(errors).toEqual([]); } finally { play.real = false; }
}, 90_000);

test('a job that makes one late asks first, and says what it costs', () => {
  const { book } = host.privateer; switchOn(); press('Career'); buy(); for (const { id } of LEVELS[0]!.tests) (book as any).done.add(id); book.money = 1e4; soon('lr'); expect(book.enter('rally', 'lr')).toHaveProperty('id'); book.drive(); book.finish({ time: 80, bumps: 0, jump: 0, speed: 0, flicks: 0 }, { ills: { radiator: 0.9 }, side: 1, metres: 900, spilt: 0, blame: {} }); key('back'); press('Career');
  const at = () => root.querySelectorAll('.pv-row').find(e => e.classList.contains('is-focus'))!.textContent, { service } = book.event!, was = book.money, mend = () => press('Put it right'); expect(text()).toContain('Leaking radiator'); expect(at()).toContain('Leaking radiator'); service!.spent = CLASSES[0]!.minutes - 1; key('down', 'up'); mend(); expect([service!.spent, book.money]).toEqual([CLASSES[0]!.minutes - 1, was]); expect(text()).toMatch(/\+\d+ s on the road\. Still\?/); press('+'); expect(service!.spent).toBeGreaterThan(CLASSES[0]!.minutes); expect(book.money).toBeLessThan(was);
  book.drive(); book.motor!.ills = {}; book.finish({ time: 80, bumps: 0, jump: 0, speed: 0, flicks: 0 }, { ills: {}, side: 1, metres: 900, spilt: 0, blame: {} }); key('back', 'ok'); expect(at()).toStartWith('Out to'); expect(errors).toEqual([]);
});

test('the start line: nothing is paid yet, the garage and the set-up are a step away, and Back leads here again', () => {
  const { book } = host.privateer, tab = () => root.querySelectorAll('.foc-priv').at(-1)!.dataset.tab, all = () => root.querySelectorAll('.pv-row').map(e => e.textContent), at = () => root.querySelectorAll('.pv-row').findIndex(e => e.classList.contains('is-focus')), to = (label: string) => { const want = all().findIndex(t => t.startsWith(label)); if (want < 0) throw new Error(`no row says ${label}: ${text()}`); while (at() !== want) key(at() < want ? 'down' : 'up'); };
  switchOn(); press('Career'); buy(); const m = book.motor!; m.ills = { dampers: 0.6 }; m.known = ['dampers']; book.money = 100; for (const { id } of LEVELS[0]!.tests) (book as any).done.add(id); soon('lr'); key('back'); press('Career'); visit('Calendar'); expect(tab()).toBe('calendar'); to('Village Cup'); key('ok'); expect(tab()).toBe('line');
  expect(all()[0]).toStartWith('Out to'); expect(at()).toBe(0); expect(text()).toContain('That leaves \u00a375 in the tin'); expect(text()).toContain('dampers will not get better'); expect(text()).toContain('Road tyres'); expect(text()).toContain('What helps youNothing. That pays 10% more'); expect(book.money).toBe(100); expect(book.event).toBeNull();
  for (const [row, page] of [['198', 'garage'], ['Tyres', 'setup'], ['What helps you', 'setup']] as const) { to(row === '198' ? String(m.year) : row); key('ok'); expect(tab()).toBe(page); if (page === 'setup') visit('Tuning'); key('back'); expect(tab()).toBe('line'); } key('back'); expect(tab()).toBe('calendar'); expect(all()[at()]).toStartWith('Village Cup'); key('back'); expect(tab()).toBe('map');
  visit('Calendar'); to('Village Cup'); key('ok'); to('Not today'); key('ok'); expect(tab()).toBe('calendar'); key('ok'); to(String(m.year)); key('ok'); visit('Bank'); expect(tab()).toBe('bank'); key('back'); expect(tab()).toBe('map'); // whoever has wandered off is no longer waiting
  book.money = 10; visit('Calendar'); to('Village Cup'); expect(text()).toContain('\u00a315 short'); key('ok'); expect(tab()).toBe('calendar'); expect(book.event).toBeNull(); expect(errors).toEqual([]);
});

test('the car behind the pages looks like what it is: bare at first, and in colours of its own after the paint job', async () => {
  const { book } = host.privateer, car = () => { const s = world.applied!; return s.cars[s.car]!; }, all = () => root.querySelectorAll('.pv-row').map(e => e.textContent), at = () => root.querySelectorAll('.pv-row').findIndex(e => e.classList.contains('is-focus')), to = (label: string) => { const want = all().findIndex(t => t.startsWith(label)); if (want < 0) throw new Error(`no row says ${label}: ${all()}`); while (at() !== want) key(at() < want ? 'down' : 'up'); };
  switchOn(); press('Career'); buy(); const m = book.motor!; visit('Garage'); to(all().find(t => t.includes('As it was bought'))!); expect(car()).toMatchObject({ wrap: 'none', paint: { plain: true } }); m.parts.body = 1; book.money = 1e5; expect(book.fit(m, 'body')).toBe(true); key('ok'); expect(text()).toContain('Body');
  key('back'); visit('Garage'); for (const [row, turns] of [['Trim', 1], ['Stickers', 2]] as const) { to(row); for (let i = 0; i < turns; i++) key('right'); } m.ills = { body: 0.5 }; m.known = ['body']; m.side = -1; visit('Garage'); await until(() => game.state.garage.battered === -0.5); to('Bent bodywork'); key('ok'); expect(m.ills.body).toBeUndefined(); await until(() => !game.state.garage.battered);
  expect(m.wrap).toBe('flag'); expect(car()).toMatchObject({ wrap: 'flag', paint: { plain: false, secondary: m.paint.secondary } }); expect(errors).toEqual([]);
});
test('the electric car: no page, no bill and no scrutineer speaks of an engine, of oil or of an exhaust', async () => {
  const PETROL = /\b(engine|exhaust|clutch|cams?|injectors?|oil|petrol|fuel|radiator|sump|gearbox|cylinders?|pistons?|revs?|idles?|synchros)\b/i, { book } = host.privateer; switchOn(); press('Career'); buy(); const m = book.motor!; Object.assign(m, { id: 'twostep', year: 2022, parts: {}, fitted: [], ills: { dampers: 0.6, discs: 0.5, wiring: 0.6, tyres: 0.4, body: 0.5, lamp: 1, sills: 0.6, handbrake: 0.4, steering: 0.5 } }); m.known = Object.keys(m.ills) as typeof m.known; for (const l of LEVELS) for (const { id } of l.tests) (book as any).done.add(id); (book as any).signed = { l: 2, c: 2, n: 2, i: 2 }; book.money = 120; key('back'); press('Career');
  const tab = () => root.querySelectorAll('.foc-priv').at(-1)!.dataset.tab, read = () => { const n = root.querySelectorAll('.pv-row').length; for (let i = 0; i <= n; i++) { expect([tab(), text().match(PETROL)?.[0], text().match(PETROL) && text().slice(Math.max(0, text().search(PETROL) - 80)).slice(0, 160)]).toEqual([tab(), undefined, null]); key('down'); } };
  read(); const bill = () => { for (const [name, t] of [['Garage', 'garage'], ['Tuning', 'tuner'], ['Set-up', 'setup'], ['Calendar', 'calendar'], ['Licences', 'events'], ['Bank', 'bank']] as const) { visit(name); expect(tab()).toBe(t); read(); } key('back'); expect(tab()).toBe('map'); }; bill(); book.money = 1e6; for (const g of GROUPS) while (book.fit(m, g)); expect(m.parts).toEqual(FULL); book.strip(m, 'engine'); bill();
  book.money = 1e6; delete m.ills.sills; soon('wr'); expect(book.enter('rally', 'wr')).toHaveProperty('id'); book.drive(); book.finish({ time: 150, bumps: 0, jump: 0, speed: 0, flicks: 0 }, { ills: { ...m.ills, dampers: 0.9 }, side: 1, metres: 900, spilt: 0, blame: {} }); key('back'); press('Career'); expect(tab()).toBe('service'); read(); expect(errors).toEqual([]);
});
test('the pause page says what going home costs and asks once more; before the clock has started it costs nothing', async () => {
  const { book } = host.privateer; switchOn(); press('Career'); buy(); book.enter('test', 'l1'); host.privateer.drive(); await until(() => screen() === 'drive'); key('start'); expect(text()).toContain('Paused'); expect(text()).not.toContain('other player'); key('up'); expect(text()).toContain('The starter waits for you'); key('ok');
  expect(screen()).toBe('privateer'); expect(book.event).not.toBeNull(); expect(text()).toContain('The starter is waiting'); host.privateer.drive(); await until(() => screen() === 'drive'); game.skipCountdown(); key('start', 'up'); expect(text()).toContain('The examiner keeps his fee'); key('ok'); expect(screen()).toBe('pause'); expect(text()).toContain('Really go home?');
  key('up'); expect(text()).not.toContain('Really go home?'); key('down', 'ok', 'back'); expect(screen()).toBe('drive'); key('start', 'up'); expect(text()).not.toContain('Really go home?'); key('ok', 'ok'); expect(screen()).toBe('privateer'); expect(book.event).toBeNull(); expect(book.week).toBe(1); expect(errors).toEqual([]);
});
test('two windows: what is done in the other one is here at once, but never in the middle of a drive', async () => {
  const { book } = host.privateer, there = () => new Privateer(() => later.localStorage), cheap = (b: Privateer) => b.ads.findIndex(a => a.ask === Math.min(...b.ads.filter(x => !x.gone).map(x => x.ask))), tab = () => root.querySelectorAll('.foc-priv').at(-1)!.dataset.tab;
  switchOn(); press('Career'); visit('Paper'); expect(tab()).toBe('paper'); there().buy(cheap(book)); expect(book.motors).toHaveLength(0); elsewhere(); expect([screen(), tab()]).toEqual(['privateer', 'map']); expect(book.motors).toHaveLength(1); expect(text()).toContain('Only wear on the job card'); visit('Paper'); elsewhere(); expect(tab()).toBe('paper'); // nothing new: nobody is sent back to the desk
  await toTheStart(); const { event } = book, other = there(); other.advertise(other.motors[0]!); other.sell(other.motors[0]!); elsewhere(); expect(book.event).toBe(event); game.finish(); expect(screen()).toBe('results'); expect(book.week).toBe(2); expect(there().week).toBe(2); expect(errors).toEqual([]);
});
test('with a car and too little money the map knows something that can be paid: a smaller rally, or Mr Frost', () => {
  const { book } = host.privateer, first = () => root.querySelectorAll('.pv-row')[0]!.textContent, again = () => { key('back'); press('Career'); }; switchOn(); press('Career'); buy(); while (book.weekend().cross) book.week++; book.money = 6; again(); expect(first()).toContain('Drive for Mr Frost\u00a36 short for the next test'); key('ok'); expect(root.querySelectorAll('.pv-row').find(e => e.classList.contains('is-focus'))!.textContent).toContain('Ice-cream round');
  for (const l of LEVELS.slice(0, 2)) for (const { id } of l.tests) (book as any).done.add(id); (book as any).signed = { l: 2, c: 2 }; book.money = 60; soon('lr'); key('back'); again(); expect(first()).toContain('Village Cup\u00a315 short for the next test. First prize here \u00a3500'); book.money = 1000; again(); expect(first()).toContain('National licence'); expect(errors).toEqual([]);
});
test('what stands on a card is true: what a new part puts right, what the scrutineer misses before what there is to win, and no key for a grey button', async () => {
  const { book } = host.privateer, card = () => root.querySelectorAll('.pv-card').filter(e => { let up: El | null = e; while (up && up !== root) { if (up.classList.contains('is-out')) return false; up = up.parentNode; } return !!up; }).at(-1)!.textContent, rows = () => root.querySelectorAll('.pv-row').map(e => e.textContent), at = () => root.querySelectorAll('.pv-row').findIndex(e => e.classList.contains('is-focus')), to = (label: string) => { const want = rows().findIndex(t => t.startsWith(label)); if (want < 0) throw new Error(`no row says ${label}: ${rows()}`); while (at() !== want) key(at() < want ? 'down' : 'up'); };
  switchOn(); press('Career'); buy(); const m = book.motor!; m.ills = { engine: 0.7, exhaust: 0.6, clutch: 0.2 }; m.known = ['engine', 'exhaust']; m.parts = {}; book.money = 1e5; for (const l of LEVELS.slice(0, 3)) for (const { id } of l.tests) (book as any).done.add(id); (book as any).signed = { l: 2, c: 2 }; soon('nr'); key('back'); press('Career'); visit('Garage');
  to('Clutch'); expect(card()).toContain('Not a fault yet'); expect(card()).not.toContain('rivets'); to('Tired engine'); expect(card()).toContain('piston rings'); visit('Tuning'); to('Engine'); expect(card()).toContain('Also puts right: blowing exhaust.'); const [, bhp] = /Power.*?\u2192\s*(\d+ bhp)/.exec(card())!; key('ok', 'ok'); if (!m.parts.engine) key('ok'); expect(m.parts.engine).toBe(1); expect(Object.keys(m.ills)).toEqual(['engine', 'clutch']); expect(card()).toContain(`Power${bhp}`); key('right'); expect(card()).toContain('Also puts right: tired engine.');
  key('back'); visit('Calendar'); const { rally } = LEVELS[2]!; to(rally.name); expect(card().indexOf('Roll cage')).toBeGreaterThan(0); expect(card().indexOf('Roll cage')).toBeLessThan(card().indexOf('1st')); for (const g of ['guard', 'cage', 'harness', 'extinguisher'] as const) m.parts[g] = 1; visit('Calendar'); to(rally.name); expect(card().indexOf('Roll cage')).toBeGreaterThan(card().indexOf('1st')); expect(text()).toContain('Do it'); book.money = 20; visit('Calendar'); to(rally.name); expect(card()).toContain('short'); expect(text()).not.toContain('Do it'); book.money = 1e5;
  delete m.ills.exhaust; delete m.ills.sills; for (const [units, says] of [['mph', '0 to 60 mph'], ['kmh', '0 to 100 km/h']] as const) { host.setSettings({ ...host.getSettings(), units }); visit('Calendar'); to(rally.name); key('ok'); to('What there is to win'); expect(card()).toContain(says); expect(card()).toContain('1st'); key('back'); } expect(errors).toEqual([]);
});
test('the scrutineer says what he has found, before the start and at the start, and the button leads to where it can be put right', async () => {
  const { book } = host.privateer, page = () => root.querySelectorAll('.foc-priv').at(-1)!, tab = () => page().dataset.tab, rows = () => page().querySelectorAll('.pv-row'), at = () => rows().findIndex(e => e.classList.contains('is-focus')), to = (label: string) => { const want = rows().findIndex(e => e.textContent.startsWith(label)); expect(want).toBeGreaterThan(-1); while (at() !== want) key(at() < want ? 'down' : 'up'); }, on = (done: () => boolean) => { for (let i = 0; i < 3 && !done(); i++) key('ok'); expect(done()).toBe(true); };
  switchOn(); press('Career'); buy(); const m = book.motor!, { rally } = LEVELS[1]!; Object.assign(m, { ills: { sills: 0.6 }, known: [], parts: {} }); book.money = 5000; for (const l of LEVELS.slice(0, 2)) for (const { id } of l.tests) (book as any).done.add(id); (book as any).signed = { l: 2 }; soon('cr'); key('back'); press('Career'); visit('Calendar');
  expect(tab()).toBe('calendar'); to(rally.name); expect(text()).toContain('There are stones here'); expect(text()).toContain('as far as you know'); expect(text()).toContain('To the tuning shop'); on(() => tab() === 'tuner'); expect(rows()[at()]!.textContent).toStartWith('Sump guard'); on(() => m.parts.guard === 1);
  key('back'); visit('Calendar'); to(rally.name); on(() => text().includes('Out to')); expect(text()).toContain('Pay \u00a380, and go'); on(() => text().includes('To the job card')); expect(book.money).toBeGreaterThan(4000); expect(book.event).toBeNull(); expect(text()).toContain('I have put my thumb through it'); expect(text()).toContain('No rust in the sills'); expect(text()).not.toContain('as far as you know');
  on(() => tab() === 'garage'); expect(rows()[at()]!.textContent).toStartWith('Rusty sills'); on(() => !m.ills.sills); expect(book.bar('rally', rally.id)).toBeNull(); expect(errors).toEqual([]);
});
test('starting over: a quiet row at the end of the programme, and the same key pressed again and again changes nothing', async () => {
  const { book } = host.privateer, kept1 = () => kept.get('foc.v1.privateer'), tab = () => root.querySelectorAll('.foc-priv').at(-1)!.dataset.tab; switchOn(); press('Career'); buy(); (book as any).done.add('l1'); (book as any).signed.l = 1; book.week = 7; book.save(); key('back'); press('Career');
  const before = others(), was = kept1(), seed = book.seed, last = root.querySelectorAll('.pv-row').at(-1)!; expect(last.textContent).toBe('Start over'); expect(last.classList.contains('mild')).toBe(true);
  key('up'); for (let i = 0; i < 7; i++) key('ok'); expect(tab()).toBe('over'); expect(text()).toContain(book.motor!.year + ' '); expect(text()).toContain('Finished rallies1'); expect(text()).toContain('One test'); expect(text()).toContain('Seven weeks'); expect(kept1()).toBe(was);
  key('back'); expect(tab()).toBe('map'); key('ok', 'tabR', 'tabL', 'up', 'down'); expect(tab()).toBe('over'); expect(kept1()).toBe(was); const buttons = root.querySelectorAll('.pv-overpage .pv-press'); expect(buttons.map(b => b.textContent)).toEqual(['Leave it as it is', 'Start over']); expect(buttons[0]!.classList.contains('is-focus')).toBe(true);
  key('right', 'ok'); expect(tab()).toBe('map'); expect([book.on, book.week, book.money, book.motors.length, book.event, book.has('l1'), book.open, book.diary.length, book.signatures(CLASSES[0]!)]).toEqual([true, 1, 500, 0, null, false, 1, 1, 0]); expect(book.seed).not.toBe(seed); expect(text()).toContain('\u00a3500'); expect(kept1()).not.toBe(was);
  expect(new Privateer(() => ({ getItem: () => kept1()!, setItem() {} })).money).toBe(500); expect(others()).toBe(before); expect(errors).toEqual([]); buy(); key('back'); press('Career'); expect(book.motors).toHaveLength(1);
});

test('without a penny and without a car: Mr Frost first, or another tin, on the map and in the empty garage; and wiping the normal game leaves all of it alone', () => {
  const { book } = host.privateer; switchOn(); book.money = 4; book.save(); expect(book.broke).toBe(true); press('Career'); expect(text()).toContain('Drive for Mr Frost'); expect(root.querySelectorAll('.pv-row').at(-1)!.textContent).toContain('another tin');
  visit('Garage'); expect(text()).toContain('Nothing left to sell'); expect(root.querySelectorAll('.pv-press').map(b => b.textContent)).toEqual(['Drive for Mr Frost', 'Start over']); key('ok', 'ok'); expect(root.querySelectorAll('.pv-row').find(e => e.classList.contains('is-focus'))!.textContent).toContain('Ice-cream round');
  const was = kept.get('foc.v1.privateer'); host.resetProgress(); expect(kept.get('foc.v1.privateer')).toBe(was!); expect(book.money).toBe(4);
  key('back'); visit('Garage'); key('ok', 'right', 'ok'); expect(text()).toContain('House clearance'); expect(book.money).toBe(4); key('right', 'ok'); expect(book.money).toBe(500); expect(book.broke).toBe(false); expect(text()).toContain('Buy a car'); expect(errors).toEqual([]);
});

test('five thousand keys in any order: no page stumbles, and the rest of the store does not move', async () => {
  const store = JSON.parse(kept.get('foc.v1.purse')!); store.things.push('car:bull'); kept.set('foc.v1.purse', JSON.stringify(store)); host.purse.unwrapped('bull'); expect(host.purse.has('car:bull')).toBe(true); // the tractor is there already, or it would come along the way
  switchOn(); press('Career'); host.privateer.book.money = 30000; const before = others(), dice = new Rng(77), keys: NavInput[] = ['up', 'down', 'down', 'down', 'left', 'right', 'right', 'ok', 'ok', 'ok', 'tabL', 'tabR', 'back'], seen = new Set<string>(), kinds = new Set<string>(); let runs = 0;
  for (let i = 0; i < 5000; i++) {
    if (i % 200 === 199 && screen() === 'privateer') { const { book } = host.privateer; for (const { id } of LEVELS[0]!.tests) (book as unknown as { done: Set<string> }).done.add(id); if (!book.motor) { book.money = 30000; book.buy(book.ads.findIndex((_, k) => !book.shut(k))); } const turn = Math.floor(i / 200) % 4; if (turn % 3) soon(turn === 1 ? 'lr' : 'x'); if (turn === 3) while (!book.day) book.week++; turn === 0 ? book.enter('sprint', 'l') : turn === 1 ? book.enter('rally', 'lr') : book.enter(turn === 2 ? 'cross' : 'strip', 'l'); } // so that everything has its turn; "Start over" takes the licence away again
    if (i % 1000 === 500 && screen() === 'privateer') { root.querySelectorAll('.pv-tabs .foc-tab').find(b => b.textContent === 'Cups')!.click(); root.querySelectorAll('.pv-row').find(e => e.textContent === 'Album and accounts')!.click(); key('ok'); } // the last row of a long list: chance alone comes by too seldom
    if (screen() === 'menu' || screen() === 'race') press('Career'); if (screen() === 'loading') await until(() => screen() !== 'loading');
    if (screen() === 'drive' && game.state.stage?.practice) {
      const saved = kept.get('foc.v1.privateer'); key('start', 'down', 'down', 'ok');
      expect(screen()).toBe('privateer'); expect(kept.get('foc.v1.privateer')).toBe(saved);
    } else if (screen() === 'drive') { runs++; game.skipCountdown(); if (dice.next() < 0.2) { key('start'); goHome(); } else if (game.strip) { game.drive('bot'); play.fast = true; await until(() => screen() === 'slip', 20); play.fast = false; game.drive(null); kinds.add('strip'); } else { await nap(8); game.finish(); kinds.add(results.at(-1)!.privateer!.kind); } }
    if (screen() === 'privateer') { seen.add(root.querySelectorAll('.foc-priv').at(-1)!.dataset.tab!); if (host.privateer.book.money < 500) host.privateer.book.money = 30000; } key(dice.pick(keys)); for (let n = 0; n < 4; n++) await Promise.resolve(); expect(['privateer', 'menu', 'race', 'loading', 'results', 'slip', 'replay']).toContain(screen()); if (screen() === 'replay') key('back');
  }
  if (screen() !== 'menu') { for (let i = 0; i < 9 && screen() !== 'menu'; i++) { if (screen() === 'loading') await until(() => screen() !== 'loading'); if (screen() === 'drive') { key('start'); if (game.state.stage?.practice) key('down', 'down', 'ok'); else if (game.state.phase === 'running') goHome(); else press('Go home'); } else key('back'); } }
  expect([...seen].sort()).toEqual(['bank', 'calendar', 'cups', 'dealer', 'events', 'garage', 'line', 'map', 'over', 'paper', 'service', 'setup', 'shelf', 'tuner']);
  // The dealer may also lend a car along the way. trial.test.ts drives it deliberately.
  expect([...kinds]).toEqual(expect.arrayContaining(['cross', 'rally', 'round', 'sprint', 'strip', 'test']));
  expect(runs).toBeGreaterThan(20); expect(others()).toBe(before); expect(errors).toEqual([]);
}, 60_000);
test('whoever has raced on one circuit is known on every other, also after the page was opened again: nobody there drives as if they were a stranger', async () => {
  play.real = true; try {
    const pace = async () => { host.startStage(TRACKS.at(-1)!, { ghost: false, cross: { heat: true, grid: 5 } }); await until(() => screen() === 'drive', 60); const { temper } = game.field!; host.quit(); return temper; }; expect(host.getSettings().help).toBe('full'); host.setSettings({ ...host.getSettings(), help: 'medium' });
    const stranger = await pace(); kept.set('foc.v1.records', JSON.stringify({ [TRACKS[0]!.id]: { best: 206.81, medal: 'gold', splits: [51, 103, 155, 206.81] } })); await begin(); host.setSettings({ ...host.getSettings(), help: 'medium', asked: true }); const known = await pace(); expect(stranger.pace).toBeLessThan(0.75); expect(known.pace).toBeGreaterThan(0.95); expect(errors).toEqual([]);
  } finally { play.real = false; }
}, 90_000);

test('the first paper leaves room for the tests, then the map points to the very part the rally needs', () => {
  const { book } = host.privateer, focus = () => root.querySelectorAll('.pv-row').find(e => e.classList.contains('is-focus'))!.textContent;
  switchOn(); press('Career'); expect(text()).toContain('Keep £73');
  key('ok'); const i = root.querySelectorAll('.ad').findIndex(e => e.classList.contains('is-focus'));
  expect(book.ads[i].ask).toBe(Math.min(...book.ads.map(a => a.ask)));
  expect(text()).toContain(`£${book.money - book.ads[i].ask} left.`);
  key('ok', 'ok', 'ok'); expect(book.motor).toEqual({ ...book.ads[i].motor, paid: book.ads[i].ask, outlay: book.ads[i].ask, since: book.week });
  const m = book.motor!;
  Object.assign(m, { ills: { body: .7 }, known: ['body'] });
  key('back'); expect(focus()).toStartWith('Novice licence');
  visit('Licences'); expect(focus()).toStartWith('Moving off');
  m.ills = { discs: .1 }; book['done'].add('l1'); key('back'); expect(text()).toContain('Only wear on the job card');
  key('ok'); expect(focus()).toStartWith('Stopping');
  for (const t of LEVELS[0].tests) book['done'].add(t.id);
  for (let n = 0; n < 60 && (!book.weekend().cross || !book.due(CLASSES[0]) || book.bar('sprint', 'l')); n++) book.week++;
  key('back'); expect(focus()).toContain('sprint'); expect(focus()).toContain('Village Cup next weekend');
  key('ok'); expect(focus()).toContain('sprint');
  for (const t of LEVELS[1].tests) book['done'].add(t.id);
  book['signed'].l = 2; book.money = 80; key('back'); expect(focus()).toContain('short for sump guard and entry');
  book.money += book.priceOf(m, 'guard'); visit('Garage'); key('back');
  expect(focus()).toStartWith('Tuning shop'); const before = book.money;
  key('ok'); expect(focus()).toStartWith('Sump guard'); expect(book.money).toBe(before);
  expect(errors).toEqual([]);
});

test('the examiner need not collect the same fee for the same short jump every week', () => {
  switchOn(); press('Career'); buy();
  const { book } = host.privateer, m = book.motor!, jump = LEVELS[1].tests[3];
  const focus = () => root.querySelectorAll('.pv-row').find(e => e.classList.contains('is-focus'))!.textContent;
  book['signed'].l = 2;
  for (const t of LEVELS[1].tests.slice(0, 3)) book['done'].add(t.id);
  m.known = []; book.money = book.priceOf(m, 'engine') + CLASSES[1].test;
  key('back'); press('Career'); expect(focus()).toStartWith('Club licence'); expect(focus()).toContain('One test to pass, £30'); expect(focus()).not.toContain('each');
  key('ok'); expect(text()).toContain('13.02 metres through the air'); key('back');
  book.marks[jump.road.id] = { id: m.id, time: 37 };
  book.money--; visit('Garage'); key('back'); expect(focus()).toContain('£1 short for more power and a test');
  book.money++; visit('Garage'); key('back'); expect(focus()).toContain('More pull for the jump');
  key('ok'); expect(focus()).toStartWith('Engine'); expect(m.parts.engine).toBeUndefined();
  m.parts.engine = 1; m.ills.tyres = .18; key('back'); expect(focus()).toContain('Fresh tyres for the run-up');
  key('ok'); expect(focus()).toStartWith('Tyres'); key('ok', 'back'); expect(focus()).toStartWith('Club licence');
  expect(errors).toEqual([]);
});

test('the garage on the map goes straight to the job card. The programme only offers repairs we know about and can afford', () => {
  switchOn(); press('Career'); buy();
  const { book } = host.privateer, m = book.motor!;
  Object.assign(m, { ills: { sills: 0.9, engine: 0.6 }, known: ['engine'] });
  const cost = book.price(m, 'engine'), focus = () => root.querySelectorAll('.pv-row').find(e => e.classList.contains('is-focus'))!.textContent;
  const service = () => { for (let i = 0; i < 40 && !focus().startsWith('The garage'); i++) key('down'); key('ok'); };
  const first = () => { for (let i = 0; i < 40 && !root.querySelectorAll('.pv-row')[0]!.classList.contains('is-focus'); i++) key('up'); return focus(); };
  book.money = cost - 1; service(); expect(focus()).toStartWith('Tired engine');
  key('back'); expect(first()).not.toContain('Service the car');
  book.money = cost; visit('Garage'); key('back'); expect(first()).toContain('Service the car');
  key('ok'); expect(focus()).toStartWith('Tired engine'); expect(book.money).toBe(cost);
  key('ok'); expect(m.ills.engine).toBeUndefined(); expect(m.ills.sills).toBe(0.9); expect(book.money).toBe(0);
  key('back'); service(); expect(focus()).toStartWith('Look underneath');
  expect(errors).toEqual([]);
});

test('the shoulders go along the ten headings, round and round, from every page and from inside every card, and nothing else', () => {
  switchOn(); press('Career'); buy();
  const { book } = host.privateer, tab = () => root.querySelectorAll('.foc-priv').at(-1)!.dataset.tab, on = () => root.querySelectorAll('.pv-tabs .on').map(b => b.textContent);
  const order = ['Map', 'Calendar', 'Licences', 'Cups', 'Garage', 'Tuning', 'Set-up', 'Dealers', 'Paper', 'Bank'], n = order.length;
  expect(root.querySelectorAll('.pv-tabs .foc-tab').map(b => b.textContent)).toEqual(order);
  expect(root.querySelectorAll('.pv-tabs .end').map(b => b.textContent)).toEqual(['Q', 'E']);
  // once from the lists and once out of the cards, there and back again: nothing is bought by the way
  for (const oks of [0, 1]) for (const hand of ['tabR', 'tabL'] as const) for (let i = 0; i < n; i++) {
    const at = order.indexOf(on()[0]!), was = [book.money, book.week, book.motors.length];
    if (oks && ['Tuning', 'Dealers', 'Paper'].includes(order[at]!)) { key('ok'); expect(root.querySelectorAll('.foc-priv .foc-prompt').at(-2)!.textContent).toMatch(/List|Makers/); }
    key(hand); expect(on()).toEqual([order[(at + (hand === 'tabR' ? 1 : n - 1)) % n]!]); expect([book.money, book.week, book.motors.length]).toEqual(was);
    const foot = root.querySelectorAll('.foc-priv .foc-prompt').map(b => b.textContent); expect(foot.at(-1)).toBe('QEPage'); expect(foot.at(-2)).toBe('Esc' + (order[(at + (hand === 'tabR' ? 1 : n - 1)) % n] === 'Map' ? 'Race' : 'Map'));
  }
  expect(tab()).toBe('map'); key('back'); expect(screen()).toBe('race'); expect(errors).toEqual([]);
});

/** what stands at the foot, by the name of the key */
const foot = () => Object.fromEntries(root.querySelectorAll('.foc-priv .foc-prompt').map(b => { const word = b.lastChild!.textContent; return [b.textContent.slice(0, -word.length) || 'arrows', word]; }));

test('every page has one list, and it is as one has left it', () => {
  switchOn(); press('Career'); buy();
  const at = () => root.querySelectorAll('.pv-row').findIndex(e => e.classList.contains('is-focus')), first = new Map<string, string>(), row = () => root.querySelectorAll('.pv-row')[at()]!.textContent;
  for (const name of ['Calendar', 'Licences', 'Cups', 'Garage', 'Tuning', 'Set-up', 'Dealers', 'Paper', 'Bank']) {
    visit(name); expect(root.querySelectorAll('.pv-rows').length).toBeGreaterThan(0); expect(at()).toBeGreaterThan(-1);
    if (name !== 'Bank') { const was = at(); key('down'); expect(at()).not.toBe(was); } first.set(name, row());
  }
  for (const name of [...first.keys()].reverse()) { visit(name); expect([name, row()]).toEqual([name, first.get(name)!]); key('back'); expect(root.querySelectorAll('.foc-priv').at(-1)!.dataset.tab).toBe('map'); }
  expect(errors).toEqual([]);
});

test('left and right never leave a page, never spend anything and never press a button', () => {
  switchOn(); press('Career'); buy(); const { book } = host.privateer; book.money = 5000; book.motor!.ills = { discs: 0.6, clutch: 0.7 }; book.motor!.known = ['discs', 'clutch'];
  const tab = () => root.querySelectorAll('.foc-priv').at(-1)!.dataset.tab, was = JSON.stringify([book.money, book.week, book.motors.map(m => [m.id, m.parts, m.ills, m.kit])]);
  for (const name of root.querySelectorAll('.pv-tabs .foc-tab').map(b => b.textContent)) {
    visit(name); const here = tab(); for (let i = root.querySelectorAll('.pv-row').length; i >= 0; i--) { key('right', 'right', 'left'); expect(tab()).toBe(here); expect(root.querySelectorAll('.foc-priv').at(-1)!.classList.contains('inside')).toBe(false); key('down'); }
  }
  expect(JSON.stringify([book.money, book.week, book.motors.map(m => [m.id, m.parts, m.ills, m.kit])])).toBe(was); expect(errors).toEqual([]);
});

test('a second press after something has been paid for does not buy the next thing', () => {
  switchOn(); press('Career'); buy(); const { book } = host.privateer, m = book.motor!; m.ills = { discs: 0.6, clutch: 0.7, dampers: 0.5 }; m.known = ['discs', 'clutch', 'dampers']; book.money = 5000;
  const focus = () => root.querySelectorAll('.pv-row').find(e => e.classList.contains('is-focus'))!.textContent, lit = () => root.querySelectorAll('.pv-press').filter(e => e.classList.contains('is-focus')).map(e => e.textContent), to = (label: string) => { for (let i = 0; i < 40 && !focus().startsWith(label); i++) key('down'); expect(focus()).toStartWith(label); };
  // the row that is mended goes, and the next one comes up under the marker
  visit('Garage'); to(root.querySelectorAll('.pv-row').map(e => e.textContent).find(t => /worn|bad|tired/i.test(t) && !t.startsWith('Put'))!.slice(0, 5)); key('ok'); const left = Object.keys(m.ills).length, money = book.money; expect(left).toBe(2); expect(money).toBeLessThan(5000);
  key('ok'); expect([Object.keys(m.ills).length, book.money]).toEqual([left, money]); expect(lit()).toHaveLength(1); key('back'); expect(lit()).toEqual([]);
  // the same row, still there: an hour on the ramp is paid for once
  to('Look underneath'); key('ok'); const after = book.money; expect(after).toBeLessThan(money); key('ok'); expect(book.money).toBe(after);
  // whoever moves on may press again at once
  key('back', 'down', 'up', 'ok'); expect(book.money).toBeLessThan(after); expect(errors).toEqual([]);
});

test('a car is bought or sold, all of it mended and the career given up only on a button that has lit up first', () => {
  switchOn(); press('Career'); const { book } = host.privateer, page = () => root.querySelectorAll('.foc-priv').at(-1)!, focus = () => root.querySelectorAll('.pv-row').filter(e => e.classList.contains('is-focus')).at(-1)!.textContent;
  const lit = () => page().querySelectorAll('.pv-press').some(e => e.classList.contains('is-focus')) || page().classList.contains('inside') && page().querySelectorAll('.dl-action').length > 0;
  const to = (label: string) => { for (let i = 0; i < 90 && !focus().startsWith(label); i++) key('down'); expect(focus()).toStartWith(label); };
  /** OK, again and again, until it has happened; every press that changes anything has to be on a button one could see lit */
  const hammer = (what: () => unknown) => { const was = JSON.stringify(what()); let n = 0; for (; n < 8 && JSON.stringify(what()) === was; n++) { const seen = lit(); key('ok'); if (JSON.stringify(what()) !== was) expect([focus(), seen]).toEqual([focus(), true]); } expect(JSON.stringify(what())).not.toBe(was); expect(n).toBeGreaterThan(1); return n; };
  const cars = () => [book.motors.length, book.money];
  visit('Paper'); expect(hammer(cars)).toBe(3); book.money = 60000;
  visit('Dealers'); key('ok'); to('Buy'); hammer(cars); expect(book.motors).toHaveLength(2);
  visit('Garage'); book.motor!.ills = { discs: 0.6, clutch: 0.7 }; book.motor!.known = ['discs', 'clutch']; visit('Garage'); to('Put all of it right'); expect(hammer(cars)).toBe(3); expect(book.motor!.ills).toEqual({});
  to('Sell it'); expect(hammer(cars)).toBe(3); expect(book.motors).toHaveLength(1);
  // somebody has rung up about it: then there are three buttons, and the first one sells
  book.advertise(book.motor!); for (let i = 0; i < 60 && !book.callerFor(book.motor!); i++) book.week++; visit('Garage'); to('Sell it'); expect(hammer(cars)).toBe(3); expect(book.motors).toHaveLength(0);
  key('back'); to('Start over'); key('ok'); const { seed } = book; key('ok'); expect(book.seed).toBe(seed); /* that was "Leave it as it is" */ to('Start over'); key('ok', 'right'); expect(lit()).toBe(true); key('ok'); expect(book.money).toBe(500); expect(errors).toEqual([]);
});

test('the paper: the owner is rung up first, then asked, then paid, and after that the line is quiet', () => {
  switchOn(); press('Career'); const { book } = host.privateer; visit('Paper'); expect(foot()).toMatchObject({ Enter: 'Ring up' });
  key('ok'); expect(book.motors).toHaveLength(0); expect(foot()).toMatchObject({ Enter: 'Do it', Esc: 'List' }); key('ok'); expect(book.motors).toHaveLength(0); expect(text()).toContain('Hand over'); key('right', 'left', 'ok'); expect(book.motors).toHaveLength(0); /* asked anew */
  key('ok'); expect(book.motors).toHaveLength(1); const { money } = book; key('ok', 'ok', 'ok'); expect([book.motors.length, book.money]).toEqual([1, money]); expect(text()).toContain('Yours now');
  // an offer on the telephone: left and right are the price, Back puts the receiver down
  while (book.ads[root.querySelectorAll('.ad').findIndex(e => e.classList.contains('is-focus'))]!.gone || book.ads[root.querySelectorAll('.ad').findIndex(e => e.classList.contains('is-focus'))]!.firm) key('down'); book.money = 90000; visit('Paper');
  key('ok', 'right', 'ok'); expect(foot()).toMatchObject({ Enter: 'Say it', Esc: 'Better not' }); const bid = root.querySelector('.bid b')!.textContent; key('left'); expect(root.querySelector('.bid b')!.textContent).not.toBe(bid); key('back'); expect(root.querySelector('.bid')).toBeNull(); expect(book.motors).toHaveLength(1);
  key('back'); expect(foot()).toMatchObject({ Enter: 'Ring up', Esc: 'Map' }); expect(errors).toEqual([]);
});

test('the map without graphics: a turn and back, future flags, a local sprint and a change of mind', () => {
  switchOn(); press('Career');
  const { book } = host.privateer, { money, week, sprint } = book, tab = () => root.querySelectorAll('.foc-priv').at(-1)!.dataset.tab;
  const row = () => root.querySelectorAll('.pv-row').find(e => e.classList.contains('is-focus'))!.textContent;
  key('right'); expect(root.querySelector('.pv-map')!.classList.contains('close')).toBe(false); /* only for whoever asks for it */
  for (let i = 0; i < 40 && !row().startsWith('Explore'); i++) key('down'); key('ok'); const start = row(); key('right'); expect(row()).not.toBe(start); key('left'); expect(row()).toBe(start);
  key('back', 'back'); expect(screen()).toBe('race'); press('Career');
  while (!row().startsWith('This weekend')) key('up'); key('right', 'down', 'ok'); expect(tab()).toBe('calendar'); expect(root.querySelector('.pv-weeks .is-on')?.textContent).toContain('Next weekend');
  key('ok', 'ok'); expect(book.event).toBeNull(); key('back');
  root.querySelectorAll('.pv-tag').find(b => b.textContent === 'Glen Corrie')!.click();
  expect(row()).toContain('Stuffed Trout');
  root.querySelector('.pv-fold')!.click(); expect(root.querySelector('.pv-map')!.classList.contains('close')).toBe(false);
  expect(row()).toContain('Stuffed Trout'); key('ok'); expect(tab()).toBe('cups');
  expect(root.querySelectorAll('.pv-silver')).toHaveLength(21); expect(text()).toContain('The Stuffed Trout');
  key('ok'); expect(tab()).toBe('calendar'); expect(book.sprint.road.place).toBe('glen'); expect(row()).toContain('Round 1');
  key('down', 'ok'); expect(book.sprint.road.id).toBe(sprint.road.id); expect(book.club).toBeNull();
  expect([book.money, book.week, book.event]).toEqual([money, week, null]); expect(errors).toEqual([]);
});

test('another window sold the car while it was out on a test', async () => {
  switchOn(); press('Career'); await toTheStart();
  const b = new Privateer(() => later.localStorage); b.retire(); b.sell(b.motor!); elsewhere(); game.finish();
  expect(screen()).toBe('privateer'); expect(text()).toContain('did not count');
  const c = new Privateer(() => later.localStorage);
  expect(c.money).toBe(b.money); expect(c.motors).toHaveLength(0); expect(c.week).toBe(1);
});

test('a late job before the final costs a grid place, without a time penalty', () => {
  const { book } = host.privateer; switchOn(); press('Career'); buy(); book.motor!.ills = {}; book.money = 500; soon('x');
  book.enter('cross', 'l'); book.drive();
  const road = { time: 40, bumps: 0, jump: 0, speed: 0, flicks: 0 }, toll = { ills: {}, side: 1 as const, metres: 600, spilt: 0, blame: {} };
  book.finish(road, toll); const e = book.event!; e.heat = 1; e.service!.spent = book.cross.cls.minutes;
  key('back'); press('Career'); key('up', 'ok', 'ok');
  expect(text()).toContain('Last row of the grid. Still?'); expect(text()).not.toContain('s on the road. Still?');
  expect(book.grid).toBe(1); key('ok'); expect(book.grid).toBe(5);
  book.drive(); expect(book.finish(road, toll)?.late).toBe(0);
});

test('the other window finishes a stage while it still loads in this one: it counts once', async () => {
  switchOn(); press('Career'); const { book } = host.privateer;
  book.motors = [readMotor({ id: 'pip', parts: { guard: 1 } })!]; (book as any).signed.l = 2; while (!book.raid) book.week++;
  book.enter('raid', 'c'); host.privateer.drive(); await until(() => screen() === 'loading');
  const there = new Privateer(() => later.localStorage); there.finish({ time: 200, bumps: 0, jump: 0, speed: 0, flicks: 0 }, { ills: {}, side: 1, metres: 2500, spilt: 0, blame: {} }); elsewhere();
  await until(() => screen() === 'drive'); game.skipCountdown(); game.finish();
  expect(screen()).toBe('privateer'); expect(book.event!.times).toEqual([200]); expect(new Privateer(() => later.localStorage).event!.times).toEqual([200]); expect(errors).toEqual([]);
});

test('Dust Run in the career leaves the ordinary journey and its prizes alone', async () => {
  switchOn(); press('Career');
  const { book } = host.privateer, { dust } = host, store = later.localStorage;
  book.motors = [readMotor({ id: 'pip', parts: { guard: 1 } })!]; (book as any).signed.l = 2;
  while (!book.raid) book.week++;
  const outside = () => JSON.parse(others()).filter(([k]: string[]) => k !== 'foc.v1.privateer.raids');
  const before = outside(), reads = spyOn(store, 'getItem'), writes = spyOn(store, 'setItem');
  try {
    book.enter('raid', 'c'); host.privateer.drive(); await until(() => screen() === 'drive'); game.skipCountdown(); game.finish();
    expect(results.at(-1)).toMatchObject({ medal: null, reward: null, record: false, privateer: { kind: 'raid' } });
    expect(results.at(-1)!.dust).toBeUndefined();
    for (const spy of [reads, writes]) expect(spy.mock.calls.map(([key]) => key)).not.toContain('foc.v1.dust');
    expect(dust.roadsOpen || dust.trucksEarned || dust.arrived.car || dust.marks.car.some(Boolean)).toBeFalsy();
    expect(outside()).toEqual(before);
  } finally { reads.mockRestore(); writes.mockRestore(); }
});

test('the examiner says when to pull the handbrake before the money changes hands', () => {
  switchOn(); press('Career'); buy(); const { book } = host.privateer;
  Object.assign(book['signed'], { l:2, c:2, n:2 }); book.money = 200;
  visit('Licences'); key('down','down'); expect(text()).toContain('then hold the handbrake');
  expect(text()).toContain('Let it swing'); expect(text()).toContain('Practise first');
  key('ok', 'ok'); expect(text()).toContain('Elk Fence'); expect(text()).toContain('30–37 mph');
  expect(text()).toContain('then hold the handbrake'); expect(book.money).toBe(200);
});

test('the jump comes by the start line, and the next attempt is two presses away', async () => {
  switchOn(); press('Career'); buy();
  const { book } = host.privateer, m = book.motor!, tab = () => root.querySelectorAll('.foc-priv').at(-1)!.dataset.tab;
  book['signed'].l = 2; book.money = 200; m.parts = FULL; m.ills = {};
  visit('Licences'); key('down', 'down', 'down'); expect(text()).toContain('13.02 metres through the air');
  key('ok', 'ok'); expect(tab()).toBe('line'); expect(book.money).toBe(200); expect(book.event).toBeNull();
  expect(text()).toContain('Church Crest'); expect(text()).toContain('13.02 metres through the air'); expect(text()).not.toContain('What there is to win');
  key('back'); expect(tab()).toBe('events'); key('ok', 'ok', 'down', 'down', 'right', 'down', 'left', 'down', 'left');
  expect(m.fit).toMatchObject({ springs: -1, gears: -1 }); const fit = { ...m.fit };
  key('ok'); expect(tab()).toBe('setup'); key('back'); expect(tab()).toBe('line'); expect(book.money).toBe(200);
  key('up', 'up', 'up', 'up', 'ok'); await until(() => screen() === 'drive'); expect(book.money).toBe(170);
  game.skipCountdown(); game.finish(); expect(text()).toContain('Not today');
  key('ok'); expect(tab()).toBe('line'); expect(text()).toContain('Pay £30, and go'); expect(book.money).toBe(170);
  key('ok'); await until(() => screen() === 'drive'); expect(book.money).toBe(140); expect(book.event?.id).toBe('c4'); expect(book.event?.motor.fit).toEqual(fit); expect(errors).toEqual([]);
});

test('the price of new tyres is on the receipt and the job card, even when the tin is empty', async () => {
  switchOn(); press('Career'); buy(); const { book } = host.privateer, m = book.motor!;
  m.ills = { tyres: .35 }; m.known = ['tyres']; book.money = 12;
  await toTheStart();
  const finish = book.finish.bind(book);
  const timing = spyOn(book,'finish').mockImplementation((d,t) => finish(d,{ ...t, hot:61.2 }));
  game.finish(); timing.mockRestore(); expect(text()).toContain('Ran hot'); expect(text()).toContain('61 seconds');
  const quote = `New set £${book.price(m,'tyres')} · 4 min`;
  expect(text()).toContain(quote); expect(text()).toContain('less grip'); key('back'); visit('Garage'); key('down');
  expect(text()).toContain(quote); expect(book.money).toBe(0); expect(m.ills.tyres).toBeGreaterThanOrEqual(.35);
});

test('from qualifying to the final, the job card comes first and the car can be set up without money', () => {
  const { book } = host.privateer; switchOn(); press('Career'); buy(); soon('x');
  const m = book.motors[0] = readMotor({ id:'vesper', parts:FULL, fitted:['abs'], year:1993 })!;
  book.enter('cross','l'); book.drive(); book.finish({ time:45, bumps:0, jump:0, speed:0, flicks:0 }, { ills:{ tyres:.26 }, side:1, metres:600, spilt:0, blame:{} });
  const park = book.event!.service!, row = () => root.querySelectorAll('.pv-row').find(e => e.classList.contains('is-focus'))!.textContent;
  const to = (name: string) => { for (let i = 0; i < 24 && !row().startsWith(name); i++) key('down'); expect(row()).toStartWith(name); };
  book.money = 0; book.save(); key('back'); press('Career');
  expect(row()).toStartWith('Bald tyres'); expect(text()).toContain('less grip'); expect(text()).not.toContain('Ride height');
  to('Set-up'); key('ok'); expect(row()).toStartWith('Tyres'); expect(text()).toContain('Ride height');
  to('Springs'); expect(text()).toContain('5 min'); key('ok'); expect(park.spent).toBe(0); key('ok'); expect(park.spent).toBe(5); expect(m.fit.springs).not.toBe(0);
  to('Gears'); key('ok','ok'); expect(park.spent).toBe(13);
  to('Brake balance'); key('ok','ok'); expect(park.spent).toBe(14);
  to('Ride height'); key('ok','ok'); expect(text()).toContain('Last row of the grid. Still?'); key('back'); expect(park.spent).toBe(14);
  to('Anti-lock'); const before = m.set.abs; key('right'); expect(m.set.abs).not.toBe(before); expect(park.spent).toBe(14);
  key('back'); expect(row()).toStartWith('Set-up'); to('Out to'); expect(text()).toContain('set-up, 14 min'); expect(book.money).toBe(0);
  expect(errors).toEqual([]);
});

test('a licence paid and finished in the other window brings the start line up to date before a second fee', async () => {
  switchOn(); press('Career'); buy(); const { book } = host.privateer;
  book.money = 200; book.save(); visit('Licences'); key('ok', 'ok');
  expect(text()).toContain('That leaves £188');
  const other = new Privateer(() => later.localStorage);
  other.enter('test', 'l1'); other.drive();
  other.finish({ time: 30, bumps: 0, jump: 0, speed: 0, flicks: 0 }, { ills: {}, side: 1, metres: 500, spilt: 0, blame: {} });
  key('ok'); expect(book.week).toBe(other.week); expect(book.event).toBeNull();
  expect(text()).toContain('That leaves £176'); expect(new Privateer(() => later.localStorage).money).toBe(188);
  key('ok', 'ok'); await until(() => screen() === 'drive'); expect(book.money).toBe(176); expect(book.event?.id).toBe('l1');
});
