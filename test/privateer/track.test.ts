import { expect, test } from 'bun:test';
import { FULL } from '../../src/shared/privateer/parts.ts';
import { LOOPS, SPARE_MILE, pit } from '../../src/shared/privateer/track.ts';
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

test('an old car cannot borrow a rack of tyres or buy a part at the track', async () => {
  switchOn(); press('Career'); buy();
  const club = host.privateer, p = club.book;
  p.motor!.parts = {}; p.motor!.year = 1985; p.save(); const before = kept.get('foc.v1.privateer');
  club.practise!(); await until(() => screen() === 'drive', 12); key('start');
  choose('Tyres'); key('right'); choose('Gears'); key('right'); choose('Springs'); key('left');
  expect(text()).not.toContain('Anti-lock brakes'); expect(text()).not.toContain('Have it fitted');
  key('back'); host.quit(); expect(kept.get('foc.v1.privateer')).toBe(before); expect(errors).toEqual([]);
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
