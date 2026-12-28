/** A borrowed model may be outside the ordinary game's garage altogether. */
import { expect, test } from 'bun:test';
import { game, host, errors, key, others, playHere, press, results, root, screen, switchOn, text, until } from './play.ts';

playHere();

test('a borrowed rallycross car comes back without a mark, a week, coins or an entry in either career', async () => {
  const normal = JSON.stringify(host.getSettings());
  switchOn(); press('Career');
  const { book } = host.privateer, before = others(), money = book.money;
  press('Dealers'); key('right', 'right', 'right', 'ok'); root.querySelectorAll('.dl-menu .pv-row').find(e => e.textContent === 'Test drive')!.click(); key('ok', 'back');
  expect(screen()).toBe('privateer'); expect(book.event).toBeNull();
  key('ok', 'ok'); await until(() => screen() === 'drive'); game.skipCountdown();
  expect(book.event?.kind).toBe('trial'); expect(host.getSettings().car).toBe('cabbage');
  game.finish(); expect(screen()).toBe('results'); expect(text()).toContain('Keys returned');
  const r = results.at(-1)!; expect([r.medal, r.record, r.reward, r.next]).toEqual([null, false, null, null]);
  expect([book.event, book.motor, book.money, book.week]).toEqual([null, null, money, 1]);
  press('Back to the dealer'); expect(text()).toContain('Cabbage'); key('back', 'back'); expect(JSON.stringify(host.getSettings())).toBe(normal); expect(others()).toBe(before); expect(errors).toEqual([]);
});
