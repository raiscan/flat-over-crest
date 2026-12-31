/** Playing together from the first press to the last, in the whole game with its real pages (pair.ts): once we host and once somebody else does. */
import { expect, test } from 'bun:test';
import { STAGES, otherWay, randomStage } from '../../src/stage/index.ts';
import { begin, entry, game, hosts, key, meet, off, off_we_go, other, pages, press, root, text, there, until } from './pair.ts';

const shows = (what: string) => until(() => text().includes(what)), at = (screen: string) => until(() => game.state.screen === screen), race = async () => { await until(() => other.racing); other.loaded(400); await until(() => game.state.phase === 'running'); };
const rows = () => root.querySelectorAll('.is-in .foc-item').map(e => e.querySelector('.name')!.textContent);
/** whether the button of the shed is there */ const shed = () => root.querySelector('.is-in .foc-shed-door')!.style.display;

test('we host, a friend joins, both race, and once more', async () => {
  await begin(); pages.at(-1)!.go('race'); press('Play together'); expect(game.state.screen).toBe('together'); expect(text()).toContain('Looking for games at home \u2026'); expect(rows()).toEqual(['Host a race', 'New name', 'Back']);
  press('Host a race'); expect(game.state.screen).toBe('lobby'); await shows('Waiting for a friend. On the other computer, choose Play together.'); expect(rows()).toEqual(['Ready', 'Road', 'Random road', 'Car', 'Leave']);
  press('Ready'); expect(game.duel!.view().me!.ready).toBe(false); // alone there is no race
  other.watch(true); await until(() => other.view().games.length); const [found] = other.view().games; expect(found).toMatchObject({ name: game.duel!.view().name, players: 1, seats: 2, same: true, driving: false, road: STAGES[0]!.name }); other.join(found!.id, entry); await shows(other.view().name); expect(text()).not.toContain('Waiting for a friend');
  press('Road'); await until(() => other.view().road?.id === STAGES[1]!.id); key('way'); await Bun.sleep(40); expect(other.view().road!.back).toBeUndefined(); // that takes a medal, as it does alone
  press('Ready'); await shows(`Waiting for ${other.view().name} \u2026`); expect(rows()[0]).toBe('Wait'); await until(() => other.view().others[0]!.ready); other.ready(true); await at('loading'); await race(); expect(game.state.stage!.id).toBe(STAGES[1]!.id);
  await until(() => other.view().games[0]?.driving); game.finish(); await at('lobby'); expect(text()).toContain('You are home!'); expect(text()).toContain(`${other.view().name} is still driving.`);
  other.done(999); await shows('You win!'); expect(rows()[0]).toBe('Again'); expect(other.view().won).toMatchObject({ me: false, name: game.duel!.view().name });
  key('way'); await until(() => other.view().road?.back); key('way'); await until(() => other.view().road?.id === STAGES[1]!.id); // the medal of that race has opened it
  press('Again'); await until(() => other.view().others[0]!.ready); other.ready(true); await at('loading'); await race(); other.done(0.001); game.finish(); await at('lobby'); await shows(`${other.view().name} wins!`); expect(game.duel!.view().me!.wins).toBe(1);
  press('Leave'); expect(game.state.screen).toBe('together'); await until(() => other.view().line === 'left'); await until(() => !there.list().length); key('back'); expect(game.state.screen).toBe('race');
}, 25_000);

test('a friend hosts, we find them in the list, race and go', async () => {
  await begin(); pages.at(-1)!.go('together'); other.host(entry, false); const { name } = other.view(); await shows(name); expect(rows()).toEqual(['Host a race', name, 'New name', 'Back']);
  press(name); expect(game.state.screen).toBe('lobby'); await until(() => other.view().others.length); await shows(name); expect(rows()).toEqual(['Ready', 'Car', 'Leave']); expect(other.view().others[0]!.name).toBe(game.duel!.view().name);
  press('Ready'); await until(() => other.view().others[0]!.ready); other.ready(true); await at('loading'); await race(); game.finish(); other.done(999); await at('lobby'); await shows('You win!'); press('Leave'); await until(() => !other.view().others.length);
}, 20_000);

test('a guest sees the road and cannot turn it', async () => {
  await meet(); pages.at(-1)!.go('lobby'); other.pick(otherWay(STAGES[2]!)); await shows(STAGES[2]!.name); expect(text()).toContain('The other way'); expect(rows()).not.toContain('Road'); expect(rows()).not.toContain('Random road');
  const before = game.duel!.view().road; key('right'); key('way'); await Bun.sleep(60); expect(game.duel!.view().road).toEqual(before); expect(other.view().road).toEqual(before);
  other.look(entry, true); await shows('Real cars'); other.pick(STAGES[3]!); await shows(STAGES[3]!.name); expect(text()).not.toContain('The other way');
}, 15_000);

test('the other way round brings both to the same start, whether we have opened that road or not', async () => {
  await meet(); await off_we_go(otherWay(STAGES[1]!)); await race(); expect(game.state.stage).toEqual(otherWay(STAGES[1]!)); expect(other.view().road).toEqual(otherWay(STAGES[1]!)); other.out(); key('start'); press('Leave the stage'); expect(game.state.screen).toBe('lobby');
}, 15_000);

test('a random road from the lobby: both build the same one, and it counts like alone', async () => {
  await begin(); pages.at(-1)!.go('together'); press('Host a race'); await until(() => there.list().length); other.join(there.list()[0]!.id, entry); await until(() => other.view().road);
  press('Random road'); expect(game.state.screen).toBe('random'); expect(text()).toContain('Take it'); expect(text()).not.toContain('Drive it'); key('back'); expect(game.state.screen).toBe('lobby'); expect(game.duel!.view().road!.id).toBe(STAGES[0]!.id);
  press('Random road'); press('Take it'); expect(game.state.screen).toBe('lobby'); await until(() => other.view().road!.id.startsWith('random-')); expect(other.view().road).toEqual(game.duel!.view().road); await shows('Random road'); const coins = hosts.at(-1)!.purse.coins;
  press('Ready'); await until(() => other.view().others[0]!.ready); other.ready(true); await at('loading'); await race(); expect(game.state.stage).toEqual(other.view().road); game.finish(); other.done(999); await at('lobby'); expect(hosts.at(-1)!.purse.coins).toBeGreaterThan(coins);
  // and on its own page it is still driven at once
  press('Leave'); pages.at(-1)!.go('menu'); pages.at(-1)!.go('random'); expect(text()).toContain('Drive it'); expect(text()).not.toContain('Take it');
}, 25_000);

test('the host leaves in the middle: the race is driven to its end and counts, and then the page says so', async () => {
  await meet(); await off_we_go(); await race(); const { purse, record } = hosts.at(-1)!, coins = purse.coins; other.leave(); await until(() => game.duel!.view().line === 'left'); expect(game.state.phase).toBe('running'); expect(game.state.screen).toBe('drive');
  game.finish(); await at('lobby'); expect(text()).toContain('You are home!'); expect(text()).toContain('The host has left.'); expect(rows()).toEqual(['Leave']); expect(purse.coins).toBeGreaterThan(coins); expect(record(STAGES[1]!.id)).not.toBeNull(); press('Leave'); expect(game.state.screen).toBe('together');
}, 15_000);

test('the host leaves the lobby: the page says so, and leads back to the list', async () => {
  await meet(); pages.at(-1)!.go('lobby'); expect(shed()).toBe(''); other.leave(); await shows('The host has left.'); expect(shed()).toBe('none'); expect(rows()).toEqual(['Leave']); press('Leave'); expect(game.state.screen).toBe('together'); expect(off).toBe(0);
}, 15_000);

test('another version of the game: the list shows it, and choosing it says what to do', async () => {
  for (const [date, says] of [['2026-12-30', 'Theirs is older. It needs the update.'], ['2027-01-02', 'Yours is older. Update it, then try again.'], ['2026-12-31', 'Update both games, then try again.']] as const) {
    await begin(300, `ea56013377cb721e9444ce5967af4bba2966ce14 ${date}`); pages.at(-1)!.go('together'); other.host(entry, false); const { name } = other.view(); await shows(name); press(name); expect(game.state.screen).toBe('lobby');
    expect(text()).toContain('You can\u2019t join yet'); expect(text()).toContain('Their game'); expect(text()).toContain('ea56013'); expect(text()).toContain('Your game'); expect(text()).toContain('d086647'); expect(text()).toContain(says); expect(rows()).toEqual(['Leave']); await Bun.sleep(80); expect(other.view().others).toEqual([]); press('Leave'); expect(game.state.screen).toBe('together'); other.leave();
  }
}, 20_000);

test('a third one finds both places taken, and hears it', async () => {
  await begin(); const { Duel } = await import('../../src/game/duel.ts'), { BUILD } = await import('../net/pretend.ts'), third = new Duel({ start() {}, off() {}, changed() {} }, { home: there.home(), exchange: there.exchange, build: BUILD });
  other.host(entry, false); await until(() => there.list().length); third.join(there.list()[0]!.id, entry); await until(() => other.view().others.length); pages.at(-1)!.go('together'); await shows(other.view().name); press(other.view().name); await shows('Both places are taken.'); expect(rows()).toEqual(['Leave']); third.leave();
}, 15_000);
