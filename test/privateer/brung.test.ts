/** Run what you brung, driven from the first race to the last with the game's own pages: one start for each, the slip, the bill, the service park. */
import { expect, test } from 'bun:test';
import { readMotor } from '../../src/game/privateer.ts';
import { lineOf } from '../../src/shared/privateer/cars.ts';
import { nameOf } from '../../src/shared/privateer/motor.ts';
import { RACES } from '../../src/shared/privateer/strip.ts';
import { game, host, kept, key, others, play, playHere, press, results, screen, switchOn, text, until } from './play.ts';

playHere();

/** a garage with one decent car in it, on a weekend when the strip is open for the quarter mile */
function toTheAirfield() {
  switchOn(); press('Career'); const { book } = host.privateer;
  book.motors = [readMotor({ id: 'vesper', year: lineOf('vesper').years[0], parts: { gearbox: 1, tyres: 2 } })!]; book.chosen = 0; book.money = 500; while (book.day?.road.id !== 'strip-1') book.week++;
  return book;
}
/** up to the line, and it is somebody else every time */
async function toTheLine(race: number) {
  const { book } = host.privateer; expect(book.lane!.race).toBe(race); const { name } = book.lane!.foe; host.privateer.drive(); await until(() => screen() === 'loading'); expect(text()).toContain(`${RACES[race]}  \u00b7  You against ${name}`);
  await until(() => screen() === 'drive', 20); expect(game.state.phase).toBe('running'); expect(game.strip!.rival!.who.name).toBe(name); return name;
}

test('three wins with the pages of the game: through to the semi-final, to the final, and the purse', async () => {
  const book = toTheAirfield(), before = others(), met = new Set<string>(); expect(book.enter('strip', 'l')).toBeTruthy(); expect(book.money).toBe(495);
  for (let race = 0; race < 3; race++) {
    const name = await toTheLine(race), run = game.strip!; met.add(name); expect(run.mine.vehicle).toHaveProperty('strain'); expect(host.privateer.lost).toBe('strip');
    // nobody starts twice
    host.retry(); await Bun.sleep(5); expect(game.strip).toBe(run); expect(game.state.phase).toBe('running');
    game.drive('bot'); play.fast = true; await until(() => screen() === 'slip', 20); play.fast = false; expect(run.winner).toBe(1); expect(run.mine.time).toBeWithin(14.4, 15.2);
    // it is in the book before anybody has pressed anything
    expect(book.event?.times.length ?? 3).toBe(race + 1); const words = text(); expect(words).toContain(`You beat ${name}!`); expect(words).toContain(race === 0 ? 'Through to the semi-final.' : race === 1 ? 'Through to the final.' : 'First of eight.'); expect(words).toContain(`${RACES[race]}  \u00b7  Quarter mile  \u00b7  ${nameOf('vesper')}`);
    for (const no of ['Again', 'Next rival', 'medal', 'Gold', 'New best']) expect(words).not.toContain(no); host.retry(); expect(game.strip).toBe(run);
    // the film goes back to the page that asked for it
    press('Replay'); expect(screen()).toBe('replay'); key('back'); expect(screen()).toBe('slip');
    press('Go on'); expect(screen()).toBe('results'); const { rally } = results.at(-1)!.privateer!; expect(rally!.place).toBe(1); expect(rally!.over).toBe(race === 2); expect(run.rival!.lane.time).toBeGreaterThan(0);
    expect(rally!.rows.map(r => r.time)).toEqual([run.mine.time, run.rival!.lane.time]); expect(rally!.by).toBeCloseTo(run.lead, 6);
    press('Watch the replay'); expect(screen()).toBe('replay'); key('back'); expect(screen()).toBe('results');
    press(race < 2 ? 'To the service park' : 'Home'); expect(screen()).toBe('privateer'); expect(game.strip).toBeNull(); game.drive(null);
  }
  expect(met.size).toBe(3); expect(book.event).toBeNull(); expect(book.money).toBeGreaterThan(495); expect(book.diary.some(d => d.text.includes('1st of eight'))).toBe(true);
  // the normal game knows nothing of all this
  expect(others()).toBe(before); expect(kept.has('foc.v1.drag')).toBe(false);
}, 60000);

test('one lost race and it is over; the jump start is always strict, whatever the driving help says', async () => {
  const book = toTheAirfield(); book.enter('strip', 'l'); await toTheLine(0); play.fast = true;
  game.drive({ steer: 0, throttle: .5, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }); await until(() => screen() === 'slip', 30); expect(game.strip!.winner).toBe(-1);
  expect(text()).toContain('5th of eight. The chairs are by the tower.'); expect(book.event).toBeNull(); press('Go on'); expect(results.at(-1)!.privateer!.rally).toMatchObject({ place: 5, over: true }); press('Home'); expect(screen()).toBe('privateer');

  while (book.day?.road.id !== 'strip-1') book.week++; play.fast = false; book.enter('strip', 'l'); const name = await toTheLine(0), run = game.strip!, hands = { steer: 0, throttle: 1, brake: 1, handbrake: 0, shiftUp: false, shiftDown: false }; game.drive(hands);
  await until(() => run.lamps(run.mine) === 3, 10); hands.brake = 0; await until(() => run.mine.away); play.fast = true; await until(() => screen() === 'slip', 30); expect(run.mine.soon).toBe(true); expect(text()).toContain('Too soon!'); expect(text()).toContain('5th of eight'); expect(text()).not.toContain(`You beat ${name}`);
}, 60000);

test('whoever goes home on the line has been there, and that was the weekend', async () => {
  const book = toTheAirfield(), { week } = book; book.enter('strip', 'l'); await toTheLine(0); host.quit(); expect(screen()).toBe('privateer'); expect(book.event).toBeNull(); expect(game.strip).toBeNull();
  expect(book.diary.at(-1)!.text).toContain('went home early'); expect(book.week).toBe(week); expect(book.money).toBe(495);
});
