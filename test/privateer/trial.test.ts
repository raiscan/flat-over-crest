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

test('the dealer lends the switches as well as the car', async () => {
  switchOn(); press('Career'); const { book } = host.privateer;
  press('Dealers');
  const to = (scope: string, label: string, way: 'down' | 'right' = 'down') => {
    const at = () => root.querySelectorAll(scope).find(e => e.classList.contains('is-focus'))?.textContent;
    for (let i = 0; i < 28 && !at()?.startsWith(label); i++) key(way);
    expect(at()).toStartWith(label);
  };
  to('.foc-cross .pv-row','Sorak'); to('.cross-tile','Dress Rehearsal','right'); key('ok');
  to('.dl-menu .pv-row','Motor split'); key('right'); to('.dl-menu .pv-row','Eight steps'); key('left');
  to('.dl-menu .pv-row','Anti-lock'); key('right','ok');
  expect(text()).toContain('Road tyres'); key('ok','ok'); await until(() => screen() === 'drive');
  expect(book.event!.motor.knobs).toEqual({ split:1, steps:-1 }); expect(book.event!.motor.set.abs).toBeDefined();
  game.skipCountdown(); game.finish(); press('Back to the dealer'); expect(book.motor).toBeFalsy(); expect(errors).toEqual([]);
});
