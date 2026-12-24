import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, type El } from './page.ts';
import type { Ctx } from '../../src/ui/core.ts';
import { PresentScreen } from '../../src/ui/present.ts';

beforeAll(open); afterAll(close);

test('the box at Christmas: open it, watch the coins, and off to the menu', async () => {
  let coins = 7, left = 25; const went: string[] = [], sounds: string[] = [];
  const host = { stages: [{ id: 'glen-1', place: 'glen' }], record: () => null, sound: (s: string) => sounds.push(s), purse: { get coins() { return coins; }, cups: {}, fresh: [], has: () => true, gift: () => left, unwrapGift: () => { const n = left; coins += n; left = 0; return n; } } };
  const page = new PresentScreen({ host, open: (s: string) => went.push(s), look() {} } as unknown as Ctx), el = page.el as unknown as El, purse = () => el.querySelector('.foc-purse')!.textContent;
  page.enter(); expect(page.says()).toEqual(['Merry Christmas!', 'A present for you!', 'Open it!']); expect(el.classList.contains('open')).toBe(false); expect(purse()).toBe('7');
  page.nav('left'); expect(went).toEqual([]); page.nav('ok'); expect(el.classList.contains('open')).toBe(true); expect(sounds).toContain('prize'); expect(page.says()[0]).toBe('25 coins!');
  await Bun.sleep(2400); expect(purse()).toBe('32'); expect(sounds.filter(s => s === 'coin').length).toBe(13);
  page.nav('ok'); expect(went).toEqual(['menu']); page.leave();
  page.enter(); page.nav('ok'); expect(went).toEqual(['menu', 'menu']); expect(coins).toBe(32); // it was opened in another window meanwhile
});

test('with a Christmas road in the game, the first button after the coins leads there, until it has a medal', () => {
  let medal: string | null = null, left = 25; const went: string[] = [], roads = [{ id: 'glen-1', place: 'glen' }, { id: 'noel-1', place: 'noel' }, { id: 'noel-2', place: 'noel' }];
  const host = { stages: roads, record: (id: string) => (id === 'noel-1' && medal ? { medal } : null), sound() {}, purse: { coins: 0, cups: {}, fresh: [], has: () => true, gift: () => left, unwrapGift: () => { const n = left; left = 0; return n; } } };
  const page = new PresentScreen({ host, open: (s: string) => went.push(s), consider: (s: { id: string }) => went.push(s.id), look() {} } as unknown as Ctx);
  page.enter(); page.nav('ok'); page.nav('ok'); expect(went).toEqual(['noel-1', 'stages']); page.leave();
  medal = 'bronze'; left = 25; page.enter(); page.nav('ok'); page.nav('ok'); expect(went.slice(2)).toEqual(['noel-2', 'stages']); page.leave();
});
