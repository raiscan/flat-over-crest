import { describe, expect, test } from 'bun:test';
import { CARS, type CarId } from '../../src/contracts';
import { Career, tractor } from '../../src/game/career';
import { Lesson } from '../../src/game/lesson';
import { Privateer } from '../../src/game/privateer';
import { knownMedals } from '../../src/game/medals';
import { Purse } from '../../src/game/purse';
import { CLASS, LEVELS, PLACE_PAY, RIVALS, ROADS, TEST_PAY, gradeFor, letUp, more, paceOf, placeOf, rivalTime, standings, targets, type Drive } from '../../src/shared/career';
import { PACE } from '../../src/shared/pace';
import { CUP_PAY, START } from '../../src/shared/prizes';
import { STAGES } from '../../src/stage/stages';

const shelf = () => { const kept = new Map<string, string>(); return { kept, storage: () => ({ getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } }) as unknown as Storage }; };
const player = (at = shelf()) => { const purse = new Purse(STAGES, () => undefined, at.storage); return { at, purse, career: new Career(purse, at.storage) }; };
const drive = (time: number, also: Partial<Drive> = {}): Drive => ({ time, bumps: 0, jump: 99, speed: 99, flicks: 9, ...also });
/** passes the four tests of a level, all of them with gold */
const lessons = (career: Career, level = LEVELS[0]!) => level.tests.map(t => { expect(career.begin(t.id)).toBe(t.road); return career.finish(t.id, drive(1), 'pip'); });
/** drives a whole rally as the quickest (0), or as slow as number n of the others */
const rally = (career: Career, level = LEVELS[0]!, behind = 0) => level.rally.roads.map(road => { expect(career.begin(level.rally.id)).toBe(road); return career.finish(level.rally.id, drive(behind ? rivalTime(level, behind - 1, 0, road, 'pip') + 0.01 : 1), 'pip'); });

describe('the roads', () => {
  test('there are thirty-nine, each with a name of its own and a time for the banger', () => {
    expect(ROADS.length).toBe(39); expect(new Set(ROADS.map(r => r.id)).size).toBe(39); expect(new Set(ROADS.map(r => r.name)).size).toBe(39);
    for (const r of ROADS) { const [pip, vesper] = PACE[r.id]!; expect(pip).toBeGreaterThan(vesper); expect(r.length / pip).toBeWithin(8, 40); expect(knownMedals(r)).not.toBeNull(); }
  });
  test('gold asks for more than silver, whatever it is about, and never for more than the best driver can do', () => {
    for (const level of LEVELS) for (const t of level.tests) {
      const { gold, silver } = targets(level, t, 'pip'), up = more(t.goal), [, , pip, vesper] = PACE[t.road.id]!, best = t.goal === 'flicks' ? 6 : up ? pip! : t.goal === 'bumps' ? 0 : paceOf(t.road, 'pip');
      if (up && t.goal !== 'flicks') expect(vesper!).toBeGreaterThanOrEqual(best); if (t.goal === 'jump') expect(best).toBeGreaterThan(12);
      expect(up ? gold > silver : gold < silver).toBe(true); expect(up ? gold <= best : gold >= best).toBe(true);
      expect(gradeFor(level, t, 'pip', gold)).toBe(3); expect(gradeFor(level, t, 'pip', silver)).toBe(2); expect(gradeFor(level, t, 'pip', up ? 0 : 999)).toBe(1);
    }
  });
});

describe('two windows', () => {
  test('what is won in one counts in the other, and no test pays twice', () => {
    const at = shelf(), a = player(at), b = player(at); a.career.enter('tarn'); a.career.finish('l1', drive(1), 'pip'); const coins = a.purse.coins;
    const again = b.career.finish('l1', drive(1), 'pip'); expect(again.reward.run).toBe(0); expect(b.purse.coins).toBe(coins); b.career.finish('l2', drive(1), 'pip');
    a.career.finish('l3', drive(1), 'pip'); const later = player(at).career; expect(['l1', 'l2', 'l3', 'l4'].map(id => later.grade(id))).toEqual([3, 3, 3, 0]);
  });
  test('a rally goes on where the other window has left it', () => {
    const at = shelf(), a = player(at).career; lessons(a); const b = player(at).career, { rally: r } = LEVELS[0]!; a.begin('lr'); a.finish('lr', drive(50), 'pip'); expect(b.on).toBeNull(); expect(b.begin('lr')).toBe(r.roads[1]!); expect(b.on!.runs.length).toBe(1);
  });
});

describe('licences', () => {
  test('at first there is one row of tests and an old banger', () => {
    const { career, purse } = player();
    expect(career.begun).toBe(false); expect(career.enter('dorata')).toBe('pip'); expect(career.begun).toBe(true); expect(purse.fresh).toEqual(['pip']); expect(purse.has('car:pip')).toBe(true); expect(career.cars()).toEqual(['pip']);
    expect(LEVELS.flatMap(l => [...l.tests.map(t => t.id), l.rally.id]).filter(id => career.open(id))).toEqual(['l1', 'l2', 'l3', 'l4']);
    expect(career.next).toBe('l1'); expect(career.begin('lr')).toBeNull(); expect(career.begin('c1')).toBeNull();
    expect(career.leave('pip')).toBe('dorata'); expect(career.leave('pip')).toBeNull(); expect(career.enter('tarn')).toBe('pip'); expect(purse.fresh).toEqual(['pip']);
  });
  test('whoever gets to the end has passed; only a better medal pays again', () => {
    const { career, purse } = player(), slow = career.finish('l1', drive(500), 'pip');
    expect(slow.test).toMatchObject({ grade: 1, better: true, value: 500 }); expect(slow.reward.run).toBe(TEST_PAY[1]); expect(slow.next).toBe('l2'); expect(purse.coins).toBe(START + 1);
    const quick = career.finish('l1', drive(1), 'pip'); expect(quick.test!.grade).toBe(3); expect(quick.reward.run).toBe(TEST_PAY[3] - TEST_PAY[1]);
    const again = career.finish('l1', drive(500), 'pip'); expect(again.test).toMatchObject({ grade: 1, better: false }); expect(again.reward.run).toBe(0); expect(career.grade('l1')).toBe(3);
  });
  test('the fourth test brings the licence and opens the rally, a cup the next level', () => {
    const { career } = player(), four = lessons(career); expect(four.map(r => r.licence)).toEqual([false, false, false, true]); expect(career.next).toBe('lr'); expect(career.open('c1')).toBe(false);
    expect(rally(career, LEVELS[0], 3).at(-1)).toMatchObject({ opened: null, rally: { place: 4, over: true }, next: 'lr' }); expect(career.open('c1')).toBe(false); // fourth: no cup, once more
    expect(rally(career).at(-1)).toMatchObject({ opened: LEVELS[1], rally: { place: 1, over: true }, next: 'c1' }); expect(career.open('c1')).toBe(true);
  });
  test('all the way through, with nothing but the banger', () => {
    const { career, purse } = player(); for (const level of LEVELS) { lessons(career, level); rally(career, level); }
    expect(LEVELS.every(l => career.grade(l.rally.id) === 3 && career.licensed(l))).toBe(true); expect(ROADS.length && career.next).toBe('l1');
    expect(purse.coins).toBe(START + 20 * TEST_PAY[3] + 5 * (PLACE_PAY[0] + CUP_PAY[3]));
  });
  test('a better car needs its licence, and has to belong to the player', () => {
    const { career, purse } = player(); expect(career.cars()).toEqual(['pip']); lessons(career); rally(career); expect(career.cars()).toEqual(['pip', 'bull']); // the tractor is the Village Cup's prize, the cars of class two are others'
    lessons(career, LEVELS[1]); rally(career, LEVELS[1]); expect(career.cars()).toEqual(CARS.filter(id => CLASS[id] <= 3 && purse.has(`car:${id}`) || id === 'pip')); expect(career.cars()).toContain('vesper');
    expect(career.enter('vesper')).toBe('pip'); expect(career.leave('vesper')).toBe('vesper'); expect(career.enter('tarn')).toBe('vesper'); expect(career.leave('vesper')).toBe('tarn'); // each side remembers its own
  });
});

describe('rallies', () => {
  test('the times of all roads are added up, and the last road brings cup and coins', () => {
    const { career, purse } = player(); lessons(career); const before = purse.coins, [a, b, c] = rally(career, LEVELS[0], 2);
    expect([a, b, c].map(r => r!.rally!.over)).toEqual([false, false, true]); expect([a, b, c].map(r => r!.rally!.road)).toEqual([0, 1, 2]); expect(a!.reward).toEqual({ run: 0, best: 0, cups: [] });
    const { rows, place } = c!.rally!; expect(rows.length).toBe(RIVALS.length + 1); expect(rows.map(r => r.time)).toEqual(rows.map(r => r.time).sort((x, y) => x - y)); expect(rows[place - 1]!.who).toBe(-1); expect(place).toBe(3);
    expect(c!.reward).toEqual({ run: PLACE_PAY[2], best: 0, cups: [{ id: 'Village Cup', grade: 1, coins: CUP_PAY[1], car: 'bull' }] }); expect(purse.has('car:bull')).toBe(true); expect(purse.coins).toBe(before + PLACE_PAY[2] + CUP_PAY[1]); expect(career.on).toBeNull();
    const won = rally(career).at(-1)!; expect(won.reward).toEqual({ run: PLACE_PAY[0], best: 0, cups: [{ id: 'Village Cup', grade: 3, coins: CUP_PAY[3] - CUP_PAY[1], car: null }] }); expect(rally(career).at(-1)!.reward).toEqual({ run: PLACE_PAY[0], best: 0, cups: [] });
  });
  test('nobody is stuck: always the same drive, however slow, gets into the first three at the fourth try', () => {
    for (const level of LEVELS) for (const slow of [1.3, 2, 3.5]) {
      let at = 0; const places: number[] = [], runs = level.rally.roads.map(road => ({ time: paceOf(road, 'pip') * slow, car: 'pip' as CarId }));
      for (let n = 0; n < 4; n++) { places.push(placeOf(level, at, runs)); const next = letUp(level, at, runs); expect(next).toBeGreaterThanOrEqual(at + 1); at = next; }
      expect(places[3]).toBeLessThanOrEqual(3); for (let n = 1; n < 4; n++) if (places[n - 1]! > 3) expect(places[n]).toBeLessThan(places[n - 1]!);
    }
    const { career, at } = player(); lessons(career); const last = LEVELS[0]!.rally.roads.map(road => { career.begin('lr'); return career.finish('lr', drive(paceOf(road, 'pip') * 3), 'pip'); }).at(-1)!; expect(last.rally!.place).toBe(8);
    const again = player(at).career, second = LEVELS[0]!.rally.roads.map(road => { again.begin('lr'); return again.finish('lr', drive(paceOf(road, 'pip') * 3), 'pip'); }).at(-1)!; expect(second.rally!.place).toBeLessThanOrEqual(6); // kept, fractions and all
  });
  test('with every try the others get slower', () => {
    const level = LEVELS[0]!, runs = level.rally.roads.map(r => ({ time: paceOf(r, 'pip') * 1.75, car: 'pip' as CarId })), places = [0, 1, 2, 3, 4, 5, 6].map(n => 1 + standings(level, n, runs).findIndex(r => r.who < 0));
    expect(places).toEqual([...places].sort((x, y) => y - x)); expect(places[0]).toBeGreaterThan(3); expect(places.at(-1)).toBeLessThanOrEqual(3);
  });
  test('the place on the way is the place in the table once the road is done', () => {
    const { career } = player(); lessons(career); const level = LEVELS[0]!, road = career.begin('lr')!, time = rivalTime(level, 3, 0, road, 'pip') + 0.01;
    expect(career.placeAt('lr', time / 2, 0.5, 'pip')).toBe(5); const place = career.placeAt('lr', time, 1, 'pip'); expect(place).toBe(5); expect(career.finish('lr', drive(time), 'pip').rally!.place).toBe(place);
    career.begin('lr'); expect(career.placeAt('lr', 1, 1, 'pip')).toBeLessThan(5); // a miracle on the second road makes good for the first
  });
});

describe('what is kept', () => {
  test('medals, the rally that is under way and both cars are still there tomorrow', () => {
    const one = player(); one.career.enter('trophee'); lessons(one.career); one.career.begin('lr'); one.career.finish('lr', drive(70), 'pip');
    const two = player(one.at).career; expect(two.begun).toBe(true); expect(two.away).toBe('trophee'); expect(two.grade('l4')).toBe(3); expect(two.on).toEqual({ id: 'lr', runs: [{ time: 70, car: 'pip' }] }); expect(two.next).toBe('lr'); expect(two.begin('lr')).toBe(LEVELS[0]!.rally.roads[1]!);
    expect(two.leave('pip')).toBe('trophee'); two.reset(); const three = player(one.at).career; expect(three.begun).toBe(false); expect(three.next).toBe('l1'); expect(three.on).toBeNull();
  });
  test('nonsense in the browser means a new career, not a broken page', () => {
    for (const junk of ['', '{', 'null', '7', '[]', '{"done":7,"tries":"x","on":5,"car":"bus"}', '{"done":{"l1":9,"x":3},"on":{"id":"lr","runs":[{"time":-1,"car":"pip"}]}}', '{"on":{"id":"zz","runs":[]}}', '{"on":{"id":"lr","runs":[{"time":1,"car":"pip"},{"time":1,"car":"pip"},{"time":1,"car":"pip"}]}}']) {
      const at = shelf(); at.kept.set('foc.v1.career', junk); const { career } = player(at); expect(career.next).toBe('l1'); expect(career.on).toBeNull(); expect(career.car).toBe('pip'); expect(career.enter('vesper')).toBe('pip');
    }
  });
});

describe('lessons', () => {
  test('a knock counts once, however long it scrapes', () => {
    const l = new Lesson('bumps'); expect(l.knock(1)).toBe(false); expect(l.knock(5)).toBe(true); expect(l.knock(5)).toBe(false); for (let i = 0; i < 100; i++) l.step(1 / 120, -300, 10, () => {}); expect(l.knock(5)).toBe(true); expect(l.bumps).toBe(2); expect(new Lesson('time').knock(20)).toBe(false);
  });
  test('stop between the flags and the arch', () => {
    const said: string[] = [], l = new Lesson('stop'), wait = (past: number, speed: number, seconds: number) => { for (let i = 0; i < seconds * 120; i++) { const now = l.step(1 / 120, past, speed, t => said.push(t)); if (now !== 'drive') return now; } return 'drive'; };
    expect(wait(-300, 0, 2)).toBe('drive'); expect(said).toEqual([]); expect(wait(-40, 20, 1)).toBe('drive'); expect(wait(-30, 0, 2)).toBe('drive'); expect(said).toEqual(['A bit further!']);
    expect(wait(-6, 8, 3)).toBe('drive'); expect(wait(-6, 0, 0.2)).toBe('drive'); expect(wait(6, 8, 2)).toBe('drive'); expect(said.length).toBe(2); expect(said[1]).toStartWith('Too far!'); expect(wait(60, 20, 0.1)).toBe('again');
    expect(wait(-6, 0, 0.6)).toBe('there'); expect(new Lesson('time').step(1, 60, 0, () => {})).toBe('drive');
  });
});

describe('the Village Cup of the grown-ups', () => {
  const grownUp = (best: object) => { const kept = JSON.stringify({ on: true, begun: true, week: 5, seed: 7, money: 300, best, motors: [{ id: 'pip', parts: {}, year: 1988 }] }); return new Privateer(() => ({ getItem: k => (k === 'foc.v1.privateer' ? kept : null), setItem: () => {} })); };
  test('counts like that of the normal career: a cup for the first three', () => {
    expect([{}, { l: 1 }, { l: 2 }, { l: 3 }, { l: 4 }, { l: 8 }, { c: 1 }].map(best => grownUp(best).village)).toEqual([0, 3, 2, 1, 0, 0, 0]);
  });
  test('brings the tractor into the garage of the normal game, once, however long ago it was won', () => {
    const { at, purse, career } = player(); expect(purse.has('car:bull')).toBe(false); expect(tractor(purse, 0)).toBe(false); expect(purse.has('car:bull')).toBe(false);
    const coins = purse.coins; expect(tractor(purse, grownUp({ l: 3 }).village)).toBe(true); expect(purse.has('car:bull')).toBe(true); expect(purse.fresh).toContain('bull'); expect(purse.coins).toBe(coins);
    expect(tractor(purse, 3)).toBe(false); expect(player(at).purse.has('car:bull')).toBe(true); // and it is still there tomorrow
    lessons(career); const last = rally(career).at(-1)!; expect(purse.has('car:bull')).toBe(true); expect(last.reward.cups[0]!.car).toBeNull(); // whoever wins the other cup as well does not get a second one
  });
  test('gives nothing to somebody who has bought it', () => { const { purse } = player(); purse.give('bull'); purse.fresh.length = 0; expect(tractor(purse, 3)).toBe(false); expect(purse.fresh).toEqual([]); });
});
