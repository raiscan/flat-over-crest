/** Run what you brung, driven from the first race to the last with the game's own pages: one start for each, the slip, the bill, the service park. */
import { expect, test } from 'bun:test';
import { Privateer, readMotor } from '../../src/game/privateer.ts';
import { lineOf } from '../../src/shared/privateer/cars.ts';
import { nameOf } from '../../src/shared/privateer/motor.ts';
import { BREAK, RACES } from '../../src/shared/privateer/strip.ts';
import { secs } from '../../src/ui/format.ts';
import { game, host, kept, key, others, play, playHere, press, results, root, screen, switchOn, text, until } from './play.ts';

playHere();

/** a garage with one decent car in it, on a weekend when the strip is open for the quarter mile */
function toTheAirfield() {
  switchOn(); press('Career'); const { book } = host.privateer;
  book.motors = [readMotor({ id: 'vesper', year: lineOf('vesper').years[0], parts: { gearbox: 1, tyres: 2 } })!]; book.chosen = 0; book.money = 500; while (book.day?.road.id !== 'strip-1') book.week++;
  return book;
}
/** along the list, to the row that begins like this */
function to(label: string) { const rows = () => root.querySelectorAll('.pv-row'), at = () => rows().findIndex(e => e.classList.contains('is-focus')), want = rows().findIndex(e => e.textContent.startsWith(label)); if (want < 0) throw new Error(`no row says ${label}: ${text()}`); while (at() !== want) key(at() < want ? 'down' : 'up'); }
/** from the calendar over the start line, where the entry is paid; or out of the service park */
function pay() {
  const { book } = host.privateer, { name } = book.lane!.foe, money = book.money; key('back'); press('Career'); press('Calendar'); to('Run what you brung'); expect(text()).toContain('Quarter mile. Any car, no questions'); expect(text()).toContain('Your car sets the class: Novice.'); press('To the start line');
  expect(text()).toContain('Out to the strip'); expect(text()).toContain('First race'); expect(text()).toContain(name); expect(text()).toMatch(/Yours is the slower car|Theirs is the slower car|You leave together/); expect(text()).not.toContain('scrutineer'); expect(book.money).toBe(money);
  // the club has had the car down the runway, and says which gears it wants
  if (book.motor!.fit.gears !== -1) { expect(text()).toContain('timed it with the short gears'); to('Gears'); expect(text()).toContain('The stopwatch says short'); key('left'); expect(book.motor!.fit).toMatchObject({ gears: -1 }); }
  expect(text()).toContain('GearsRight for this road'); expect(text()).not.toContain('timed it with'); to('What there is to win'); expect(text()).toContain('By the club\u2019s stopwatch'); to('Out to the strip'); press('Pay \u00a35, and go'); expect(book.money).toBe(money - 5); expect(book.event).toMatchObject({ kind: 'strip', id: 'l' });
}
/** up to the line, and it is somebody else every time */
async function toTheLine(race: number) {
  const { book } = host.privateer; expect(book.lane!.race).toBe(race); const { name } = book.lane!.foe; if (race) { expect(text()).toContain(`Through to the ${RACES[race]!.toLowerCase()}. `); expect(text()).toContain(name); expect(text()).toContain('They wait for nobody'); expect(root.querySelectorAll('.pv-clock i')).toHaveLength(BREAK); to('Out to the strip'); expect(text()).toMatch(/You leave|They leave/); press('Drive out'); } else pay(); await until(() => screen() === 'loading'); expect(text()).toContain(`${RACES[race]}  \u00b7  You against ${name}`);
  await until(() => screen() === 'drive', 20); expect(game.state.phase).toBe('running'); expect(game.strip!.rival!.who.name).toBe(name); return name;
}

test('three wins with the pages of the game: through to the semi-final, to the final, and the purse', async () => {
  const book = toTheAirfield(), before = others(), met = new Set<string>();
  for (let race = 0; race < 3; race++) {
    const name = await toTheLine(race), run = game.strip!; met.add(name); expect(run.mine.vehicle).toHaveProperty('strain'); expect(host.privateer.lost).toBe('strip');
    // nobody starts twice
    host.retry(); await Bun.sleep(5); expect(game.strip).toBe(run); expect(game.state.phase).toBe('running');
    game.drive('bot'); play.fast = true; await until(() => screen() === 'slip', 20); play.fast = false; expect(run.winner).toBe(1); expect(run.mine.time).toBeWithin(13.9, 14.4);
    // it is in the book before anybody has pressed anything
    expect(book.event?.times.length ?? 3).toBe(race + 1); const words = text(); expect(words).toContain(`You beat ${name}!`); expect(words).toContain(race === 0 ? 'Through to the semi-final.' : race === 1 ? 'Through to the final.' : 'First of eight.'); expect(words).toContain(`${RACES[race]}  \u00b7  Quarter mile  \u00b7  ${nameOf('vesper')}`);
    for (const no of ['Again', 'Next rival', 'medal', 'Gold', 'New best']) expect(words).not.toContain(no); host.retry(); expect(game.strip).toBe(run);
    // the film goes back to the page that asked for it
    press('Replay'); expect(screen()).toBe('replay'); key('back'); expect(screen()).toBe('slip');
    press('Go on'); expect(screen()).toBe('results'); const { rally } = results.at(-1)!.privateer!; expect(rally!.place).toBe(1); expect(rally!.over).toBe(race === 2); expect(run.rival!.lane.time).toBeGreaterThan(0);
    expect(rally!.rows.map(r => r.time)).toEqual([run.mine.time, run.rival!.lane.time]); expect(rally!.by).toBeCloseTo(run.lead, 6);
    const paper = text(); expect(paper).toContain(`${RACES[race]}  \u00b7  Quarter mile`); expect(paper).toContain(race < 2 ? `Won` + `through to the ${RACES[race + 1]!.toLowerCase()}` : '1stof eight'); expect(paper).toContain(`${race < 2 ? 'By' : 'Won by'} ${secs(run.lead)} s`); expect(words).toContain(`By ${secs(run.lead)} seconds` /* the same on both papers */); expect(paper).toContain(`${secs(run.mine.time)} s`); expect(paper).toMatch(/What the strip took|No fresh damage/);
    press('Watch the replay'); expect(screen()).toBe('replay'); key('back'); expect(screen()).toBe('results');
    press(race < 2 ? 'To the service park' : 'Home'); expect(screen()).toBe('privateer'); expect(game.strip).toBeNull(); game.drive(null);
  }
  expect(met.size).toBe(3); expect(book.event).toBeNull(); expect(book.money).toBeGreaterThan(495); expect(book.diary.some(d => d.text.includes('1st of eight'))).toBe(true);
  // the normal game knows nothing of all this
  expect(others()).toBe(before); expect(kept.has('foc.v1.drag')).toBe(false);
}, 60000);

test('one lost race and it is over; the jump start is always strict, whatever the driving help says', async () => {
  const book = toTheAirfield(); await toTheLine(0); host.setSettings({ ...host.getSettings(), help: 'strong' }); expect(game.strip!.mine.rules).toMatchObject({ strict: true, hold: false /* nothing in this car would do that */ }); play.fast = true;
  game.drive({ steer: 0, throttle: .5, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }); await until(() => screen() === 'slip', 30); expect(game.strip!.winner).toBe(-1);
  expect(text()).toContain('5th of eight. The chairs are by the tower.'); expect(book.event).toBeNull(); press('Go on'); expect(results.at(-1)!.privateer!.rally).toMatchObject({ place: 5, over: true }); expect(text()).toContain('Lost by '); expect(text()).toContain('5thof eight'); press('Home'); expect(screen()).toBe('privateer');

  while (book.day?.road.id !== 'strip-1') book.week++; play.fast = false; const name = await toTheLine(0), run = game.strip!, hands = { steer: 0, throttle: 1, brake: 1, handbrake: 0, shiftUp: false, shiftDown: false }; game.drive(hands);
  await until(() => run.lamps(run.mine) === 3, 10); hands.brake = 0; await until(() => run.mine.away); play.fast = true; await until(() => screen() === 'slip', 30); expect(run.mine.soon).toBe(true); expect(text()).toContain('Too soon!'); expect(text()).toContain('5th of eight'); expect(text()).not.toContain(`You beat ${name}`); press('Go on'); expect(text()).toContain('Left before the green light'); expect(text()).not.toContain('your best');
}, 60000);

test('a race that the other window has driven already is not driven twice, and nobody retires from it', async () => {
  const book = toTheAirfield(); await toTheLine(0); const store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) }, other = new Privateer(() => store, () => .4); other.drive();
  expect(other.finish({ time: other.lane!.mine[1], bumps: 0, jump: 0, speed: 0, flicks: 0, won: true }, { ills: {}, side: 1, metres: 402, spilt: 0, blame: {} })!.rally!.over).toBe(false); const was = structuredClone(other.motor!.ills), n = results.length;
  game.drive('bot'); play.fast = true; await until(() => screen() === 'privateer', 20); play.fast = false; game.drive(null); expect(game.strip).toBeNull(); expect(results).toHaveLength(n); expect(book.event).toMatchObject({ kind: 'strip', service: { spent: 0 } }); expect(book.event!.times).toHaveLength(1); expect(book.motor!.ills).toEqual(was); expect(book.diary.some(d => d.text.includes('went home early'))).toBe(false);
}, 60000);

test('whoever goes home on the line has been there, and that was the weekend', async () => {
  const book = toTheAirfield(), { week } = book; await toTheLine(0); host.quit(); expect(screen()).toBe('privateer'); expect(book.event).toBeNull(); expect(game.strip).toBeNull();
  expect(book.diary.at(-1)!.text).toContain('went home early'); expect(book.week).toBe(week); expect(book.money).toBe(495);
});
