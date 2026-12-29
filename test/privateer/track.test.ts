import { expect, test } from 'bun:test';
import { LEVELS } from '../../src/shared/career.ts';
import { EXAM } from '../../src/shared/privateer/events.ts';
import { asIs, setupMinutes } from '../../src/shared/privateer/service.ts';
import { FULL } from '../../src/shared/privateer/parts.ts';
import { ARCH, LOOPS, SPARE_MILE, pit } from '../../src/shared/privateer/track.ts';
import { buy, errors, game, host, kept, key, others, root, text, play, playHere, press, results, screen, switchOn, until } from './play.ts';

playHere();

test('the test track borrows the car without entering an event or changing either book', async () => {
  switchOn(); press('Career');
  const club = host.privateer, p = club.book;
  club.practise!(); expect(screen()).toBe('privateer'); expect(p.motor).toBeNull();
  buy();
  const before = kept.get('foc.v1.privateer'), rest = others(), car = structuredClone(p.motor);
  club.practise!(); await until(() => screen() === 'drive', 15);
  expect(game.state.stage?.id).toBe(SPARE_MILE.id); expect(game.state.phase).toBe('running'); expect(p.event).toBeNull();
  expect(game.state.car!.s).toBeCloseTo(pit(LOOPS[0]), 1);
  play.fast = true;
  game.drive({ steer: 0, throttle: 1, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false });
  await until(() => game.state.car!.s < 300); play.fast = false;
  game.teleport(LOOPS[2].base + 52); host.resetCar();
  expect(game.state.car!.s).toBeCloseTo(pit(LOOPS[2]), 1);
  game.finish(); expect(game.state.phase).toBe('running'); expect(results).toHaveLength(0);
  expect(kept.get('foc.v1.privateer')).toBe(before); // even if the tab goes away now
  host.quit(); expect(screen()).toBe('privateer'); expect(p.event).toBeNull();
  expect(p.motor).toEqual(car); expect(kept.get('foc.v1.privateer')).toBe(before); expect(others()).toBe(rest);
  expect(errors).toEqual([]);
}, 20000);

test('overshooting the stop gives another run from seventy metres back, on the same clock', async () => {
  switchOn(); press('Career'); buy();
  host.privateer.practise!('l2'); await until(() => screen() === 'drive', 12);
  game.teleport(LOOPS[0].length - 6);
  game.drive({ steer: 0, throttle: 1, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false });
  play.fast = true;
  try { await until(() => game.state.car!.s > 5 && game.state.car!.s < ARCH); } finally { play.fast = false; }
  game.drive({ steer: 0, throttle: 0, brake: 1, handbrake: 0, shiftUp: false, shiftDown: false });
  game.teleport(ARCH + 46);
  await until(() => game.state.car!.s < ARCH, 1);
  expect(game.state.car!.s).toBeCloseTo(ARCH - 70, 1); expect(screen()).toBe('drive');
  expect(text()).toContain('Too far! Once more.'); expect(results).toHaveLength(0); host.quit();
}, 20000);

test('even a paid test still waiting on the line shuts the test track', () => {
  switchOn(); press('Career'); buy();
  const club = host.privateer, p = club.book;
  expect(p.enter('test', 'l1')).toBeTruthy();
  const before = kept.get('foc.v1.privateer'), e = p.event;
  club.practise!(); expect(screen()).toBe('privateer'); expect(p.event).toBe(e); expect(kept.get('foc.v1.privateer')).toBe(before);
});

const choose = (label: string) => {
  const page = root.querySelectorAll('.club-pause').find(e => e.classList.contains('is-in'))!, line = page.querySelectorAll('.pv-row').find(l => l.textContent.startsWith(label));
  if (!line) throw Error(label + ' absent from ' + page.textContent);
  line.click();
};

test('try the fitted parts, leave from these pits, undo and take only the final set-up home', async () => {
  switchOn(); press('Career'); buy();
  const club = host.privateer, p = club.book, m = p.motor!;
  Object.assign(m, { id: 'vesper', year: 2010, parts: { ...FULL }, ills: {} }); p.save();
  const before = structuredClone(m), week = p.week, money = p.money;
  club.practise!('i3'); await until(() => screen() === 'drive', 12);
  expect(game.state.car!.s).toBeCloseTo(pit(LOOPS[2]), 1);
  key('start'); expect(screen()).toBe('pause'); expect(text()).toContain('The Scandinavian flick');
  choose('Tyres'); key('right'); choose('Springs'); key('left'); choose('Gears'); key('right');
  expect(m.fit.tyres).not.toBe(before.fit.tyres); expect(m.fit.springs).toBe(-1); expect(m.fit.gears).toBe(1);
  choose('Ride height'); key('right'); expect(m.knobs?.height).toBe(1);
  choose('Anti-lock brakes'); key('right'); expect(m.set).not.toEqual(before.set);
  expect(JSON.parse(kept.get('foc.v1.privateer')!).motors[0].fit.springs).toBe(-1);
  expect(p.money).toBe(money); expect(p.week).toBe(week);
  key('back'); expect(screen()).toBe('drive'); expect(game.state.car!.s).toBeCloseTo(pit(LOOPS[2]), 1);
  expect(m.fit.tyres).toBe(game.state.scene.tyres!);
  game.teleport(2000); key('start'); choose('As I arrived'); expect(m).toEqual(before); key('start');
  expect(game.state.car!.s).toBeCloseTo(pit(LOOPS[1]), 1);
  key('start'); choose('Springs'); key('right'); choose('Leave the track');
  expect(screen()).toBe('privateer'); expect(p.motor).toEqual({ ...before, fit: { ...before.fit, springs: 1 } });
  expect(p.money).toBe(money); expect(p.week).toBe(week); expect(errors).toEqual([]);
}, 20000);

test('running on worn tyres and changing the set-up costs no tyres, service minutes or money', async () => {
  switchOn(); press('Career'); buy();
  const club = host.privateer, book = club.book, car = book.motor!;
  Object.assign(car, { id: 'vesper', year: 2010, parts: { ...FULL }, ills: { tyres: .31 } }); book.save();
  const arrival = structuredClone(car), { money, week } = book;
  const minutes = () => book.event?.service?.spent ?? 0;
  club.practise!(); await until(() => screen() === 'drive', 12);
  game.drive({ steer: 0, throttle: 1, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false });
  play.fast = true;
  try { await until(() => game.state.car!.s > 170 && game.state.car!.s < 340); } finally { play.fast = false; }
  key('start'); choose('Tyres'); key('right'); choose('Springs'); key('left');
  expect(setupMinutes(asIs(arrival), asIs(car))).toBeGreaterThan(0); // these same jobs in the service park
  expect(minutes()).toBe(0); expect(book.event).toBeNull();
  key('back'); expect(screen()).toBe('drive'); expect(game.state.car!.s).toBeCloseTo(pit(LOOPS[0]), 1);
  key('start'); choose('Leave the track');
  expect(book.motor).toEqual({ ...arrival, fit: car.fit }); expect(car.ills.tyres).toBe(.31);
  expect(book.money).toBe(money); expect(book.week).toBe(week); expect(minutes()).toBe(0); expect(book.late).toBe(0);
  expect(JSON.parse(kept.get('foc.v1.privateer')!).motors[0].ills.tyres).toBe(.31); expect(errors).toEqual([]);
}, 20000);

test('an old car cannot borrow a rack of tyres or buy a part at the track', async () => {
  switchOn(); press('Career'); buy();
  const club = host.privateer, p = club.book;
  p.motor!.parts = {}; p.motor!.year = 1985; p.save(); const before = kept.get('foc.v1.privateer');
  club.practise!(); await until(() => screen() === 'drive', 12); key('start');
  choose('Tyres'); key('right'); choose('Gears'); key('right'); choose('Springs'); key('left');
  expect(text()).not.toContain('Anti-lock brakes'); expect(text()).not.toContain('Have it fitted');
  key('back'); host.quit(); expect(kept.get('foc.v1.privateer')).toBe(before); expect(errors).toEqual([]);
}, 20000);

test('a sale before pause opens the map and leaves the game in the garage', async () => {
  switchOn(); press('Career'); buy(); host.privateer.practise!(); await until(() => screen() === 'drive', 12);
  const name = 'foc.v1.privateer', sold = { ...JSON.parse(kept.get(name)!), motors: [], money: 715 };
  kept.set(name, JSON.stringify(sold)); key('start');
  expect(screen()).toBe('privateer'); expect(host.privateer.book.motor).toBeNull();
  expect(kept.get(name)).toBe(JSON.stringify(sold)); expect(errors).toEqual([]);
}, 20000);

test('a second window has sold the car while the driver sits in the pits', async () => {
  switchOn(); press('Career'); buy();
  const club = host.privateer, p = club.book;
  p.motor!.parts = { suspension: 2 }; p.save();
  club.practise!(); await until(() => screen() === 'drive', 12); key('start'); choose('Springs');
  const keyName = 'foc.v1.privateer', next = { ...JSON.parse(kept.get(keyName)!), motors: [], money: 715 };
  kept.set(keyName, JSON.stringify(next)); key('right');
  expect(screen()).toBe('privateer'); expect(p.motor).toBeNull(); expect(p.money).toBe(715);
  expect(kept.get(keyName)).toBe(JSON.stringify(next)); expect(errors).toEqual([]);
}, 20000);

const house = () => root.querySelectorAll('.foc-priv').find(e => e.classList.contains('is-in'))!;
const visit = (row: string) => {
  const line = house().querySelectorAll('.pv-row').find(l => l.textContent.startsWith(row));
  if (!line) throw Error(row + ' missing from ' + house().textContent); line.click();
};
const lit = () => house().querySelectorAll('.pv-row').find(l => l.classList.contains('is-focus'))!.textContent;
const leave = () => { key('start'); choose('Leave the track'); expect(screen()).toBe('privateer'); };

test('all twenty licence cards have a free way in, even when the fee is out of reach', async () => {
  switchOn(); press('Career'); buy();
  const p = host.privateer.book; p.money = 0; p['signed'] = { l: 2, c: 2, n: 2, i: 2 }; p.save();
  const before = kept.get('foc.v1.privateer');
  press('Licences');
  for (const t of LEVELS.flatMap(l => l.tests)) {
    visit(EXAM[t.id][0] + 'Licence test'); expect(house().textContent).toContain('Practise first');
  }
  visit('The Scandinavian flick'); key('ok', 'ok');
  await until(() => screen() === 'drive', 12); expect(game.state.car!.s).toBeCloseTo(pit(LOOPS[2]), 1); leave();
  expect(house().dataset.tab).toBe('events'); expect(lit()).toStartWith('The Scandinavian flick');
  expect(kept.get('foc.v1.privateer')).toBe(before); expect(p.event).toBeNull(); expect(errors).toEqual([]);
}, 20000);

test('back to the same place in the programme, at the village pin and in the garage', async () => {
  switchOn(); press('Career'); expect(house().textContent).not.toContain('Test track');
  buy(); press('Map'); const p = host.privateer.book, before = kept.get('foc.v1.privateer');
  expect(p.week).toBe(1);
  visit('Test track'); await until(() => screen() === 'drive', 12); leave();
  expect(house().dataset.tab).toBe('map'); expect(lit()).toStartWith('Test track');
  press('Test track'); expect(house().querySelector('.pv-map')!.classList.contains('close')).toBe(true);
  key('ok'); await until(() => screen() === 'drive', 12); leave();
  expect(house().querySelector('.pv-map')!.classList.contains('close')).toBe(true);
  key('back'); press('Set-up'); visit('Try it'); await until(() => screen() === 'drive', 12); leave();
  expect(house().dataset.tab).toBe('setup'); expect(lit()).toStartWith('Try it');
  expect(kept.get('foc.v1.privateer')).toBe(before); expect(errors).toEqual([]);
}, 20000);

test('the paid button still starts the test and all ways to the track close during an event', async () => {
  switchOn(); press('Career'); press('Licences'); visit('Moving off'); expect(house().textContent).not.toContain('Practise first');
  buy(); press('Licences'); const p = host.privateer.book, money = p.money;
  visit('Moving off'); key('ok', 'ok'); expect(house().dataset.tab).toBe('line');
  expect(p.money).toBe(money); expect(p.event).toBeNull(); key('ok'); await until(() => screen() === 'drive');
  expect(p.event?.kind).toBe('test'); expect(p.money).toBe(money - 12); game.skipCountdown(); host.quit();
  expect(p.enter('test', 'l1')).toBeTruthy();
  press('Map'); expect(house().textContent).not.toContain('Test track');
  press('Licences'); visit('Stopping'); expect(house().textContent).not.toContain('Practise first');
  press('Set-up'); expect(house().textContent).not.toContain('Try it'); expect(errors).toEqual([]);
});
