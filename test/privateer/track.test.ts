import { expect, test } from 'bun:test';
import { LOOPS, SPARE_MILE, pit } from '../../src/shared/privateer/track.ts';
import { buy, errors, game, host, kept, others, play, playHere, press, results, screen, switchOn, until } from './play.ts';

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
