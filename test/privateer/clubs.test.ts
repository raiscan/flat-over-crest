import { expect, test } from 'bun:test';
import { OPEN } from '../../src/contracts.ts';
import { CLASSES, CUPS, RIVALS, checks, SILVER, nextRound, paceFor, region, score, standings, type Cabinet } from '../../src/shared/privateer/events.ts';
import { Privateer, type PrivateerResults, type Toll } from '../../src/game/privateer.ts';
import { REF } from '../../src/shared/privateer/pace.ts';
import { ROOM, lineOf } from '../../src/shared/privateer/cars.ts';
import { SHEDS } from '../../src/shared/privateer/field.ts';
import { MEASURED } from '../../src/stage/stages.ts';

const key = 'foc.v1.privateer', road = { time: 45, bumps: 0, jump: 0, speed: 0, flicks: 0 }, bill: Toll = { ills: {}, side: 1, metres: 1200, spilt: 0, blame: {} };
function old() {
  const json = JSON.stringify({ on: true, begun: true, week: 5, seed: 7, money: 3045, best: { l: 1 }, won: { l: 2 }, done: ['l1'], signed: { l: 1 }, marks: { 'random-career-l1': { time: 34, id: 'pip' } }, motors: [{ id: 'vesper', parts: { guard: 1 }, year: 1988 }] });
  const all = new Map([[key, json]]);
  const read = () => new Privateer(() => ({ getItem: k => all.get(k) ?? null, setItem: (k, v) => { all.set(k, v); } }));
  return { p: read(), read };
}
test('a club in every land offers a measured road in place of the sprint, even when the cabinet is empty', () => {
  const { p } = old(), ordinary = p.weekend();
  expect([...OPEN, 'nose'].sort()).toEqual(CUPS.filter(region).sort()); // and one for the mountain
  for (const spec of MEASURED) { expect(REF[spec.id]).toHaveLength(5); expect(REF[spec.id]!.every(t => t > 40 && t < 400)).toBe(true); }
  for (const club of CUPS.filter(region)) {
    p.invite(club); const s = p.sprint;
    expect(s.road.place).toBe(club); expect(paceFor(s.cls, s.road)).toBeGreaterThan(50);
    expect(p.weekend()).toEqual({ ...ordinary, sprint: { ...ordinary.sprint, road: s.road } });
  }
  p.invite(null); expect(p.weekend()).toEqual(ordinary); expect(p.week).toBe(5); expect(p.money).toBe(3045);
});
test('an old save survives a trip to the coast, a reload at the line and two seasons. Only the usual sprint money changes hands', () => {
  const { p, read } = old(); expect(p.cabinet).toEqual({}); p.invite('coast');
  const first = p.sprint, fee = p.fee('sprint', 'l'); expect(p.enter('sprint', 'l')).toEqual(first.road);
  p.invite('lava'); const q = read(); expect(q.road).toEqual(first.road); expect(q.money).toBe(3045 - fee);
  expect([q.has('l1'), q.motor?.parts.guard, q.marks['random-career-l1']?.time, q.best.l, q.won.l]).toEqual([true, 1, 34, 1, 2]);
  const result = q.finish(road, bill)!; expect(result.rally!.rows.some(r => r.name === SILVER.coast[1])).toBe(true);
  expect(q.money).toBe(3045 - fee + first.prizes[0]! + result.rally!.purist); expect(q.week).toBe(6); expect(q.club).toBeNull();
  for (let i = 1; i < 6; i++) {
    if (q.sprint.only && !q.sprint.only.ok(q.motor!)) { q.enter('round', 'l'); q.finish(road, bill); i--; continue; }
    q.invite('coast'); if (i === 1) expect(q.sprint.road.id).not.toBe(first.road.id);
    expect(q.enter('sprint', 'l')).toBeTruthy(); const r = q.finish({ ...road, time: i < 3 ? 45 : 900 }, bill)!;
    expect(r.cup?.round).toBe(i % 3 + 1);
    if (i === 2) { expect(q.cabinet.coast?.won).toBe(1); expect(nextRound(q.cabinet.coast)).toBe(0); }
  }
  const again = read(); expect(again.marks[first.road.id]!.time).toBe(45); expect(again.cabinet.coast?.won).toBe(1);
  expect(again.open).toBe(1); expect(again.won.l).toBe(2); expect(again.best.l).toBe(1); again.begin(); expect(again.cabinet).toEqual({});
});
test('no points for a heat, a retirement or an ordinary sprint. The final goes on the common board', () => {
  const { p, read } = old(); p.enter('sprint', 'l'); p.finish(road, bill); p.invite('terra'); p.enter('sprint', 'l'); p.retire();
  expect(p.cabinet).toEqual({}); while (!p.weekend().cross) p.week++;
  p.enter('cross', 'l'); p.finish(road, bill); expect(p.cabinet).toEqual({}); const q = read();
  expect(q.finish(road, bill)!.cup).toMatchObject({ cup: 'cross', round: 1, points: 10 }); expect(q.cabinet.cross?.rounds[0]).toHaveLength(5);
});
test('a final that somebody missed, because their car did not load, counts and is still on the board after a reload', () => {
  const { p, read } = old(), row = (name: string) => ({ name, time: 50, you: false }), you = { name: 'You', time: 45, you: true };
  for (const rivals of [RIVALS.slice(0, 4), RIVALS.slice(0, 3)]) {
    while (!p.weekend().cross) p.week++;
    p.enter('cross', 'l'); p.finish(road, bill); p.finish({ ...road, table: [you, ...rivals.map(row)] }, bill);
  }
  expect(p.cabinet.cross?.rounds.map(r => r.length)).toEqual([5, 4]); expect(p.diary.at(-1)?.text).toContain('1st of four.');
  const q = read(); expect(q.cabinet).toEqual(p.cabinet); expect(nextRound(q.cabinet.cross)).toBe(2);
  expect(standings('cross', q.cabinet.cross).find(r => r.who === 3)?.points).toBe(standings('cross', { rounds: [q.cabinet.cross!.rounds[0]!], won: 0 }).find(r => r.who === 3)?.points);
});
test('a tie goes to the better last finish, and a missing driver earns nothing', () => {
  const shelf: Cabinet = {}, run = (...order: number[]) => score(shelf, 'cross', order.map(who => ({ name: '', who, time: 0 })));
  run(0, -1, 2, 3, 4); run(-1, 0, 1, 5, 6); const board = standings('cross', shelf.cross);
  expect(board.slice(0, 2).map(r => [r.who, r.points])).toEqual([[-1, 17], [0, 17]]); expect(board.find(r => r.who === 2)?.points).toBe(5);
  run(-1, 3, 4, 5, 6); expect(shelf.cross?.won).toBe(1);
});

test('after losing the picture nobody takes a fee and the book still opens after a reload', () => {
  const { p, read } = old(), money = p.money;
  p.noPicture = true; p.invite('col'); expect(p.enter('sprint', 'l')).toBeNull();
  expect(p.event).toBeNull(); expect(p.money).toBe(money);
  const q = read(); expect(q.club).toBe('col'); expect(q.noPicture).toBe(false); expect(q.money).toBe(money);
});

test('the first win of a cup brings a plain new car of that class, ready for the scrutineer, even to a full garage, and only once', () => {
  for (const cls of CLASSES) {
    const { p, read } = old(); p.motors = Array.from({ length: ROOM }, () => structuredClone(p.motors[0]!)); p.money = 9000; p.save();
    const win = (cup: string) => { const r = { cls } as PrivateerResults; (p as unknown as { present(r: PrivateerResults, cup: string, name: string): void }).present(r, cup, 'The cup'); return r.gift; };
    const { money } = p, id = win('glen')!, m = p.motors.at(-1)!; expect(m.id).toBe(id); expect(m.id).not.toBe('pip'); expect(p.motors).toHaveLength(ROOM + 1); expect(p.money).toBe(money);
    expect([m.miles, m.ills]).toEqual([0, {}]); expect(checks(cls, m).every(c => c.ok)).toBe(true);
    const there = [...new Set(Object.values(SHEDS).flatMap(s => s[cls.id]))].map(c => lineOf(c).price).sort((a, b) => a - b); expect(there).toContain(lineOf(id).price); expect(lineOf(id).price).toBeLessThanOrEqual(there[Math.ceil(there.length / 2) - 1]!);
    expect(win('glen')).toBeUndefined(); p.save(); const q = read(); expect(q.motors.map(x => x.id)).toEqual(p.motors.map(x => x.id)); expect([...q.gifts]).toEqual(['glen']);
    for (const cup of [...CLASSES.map(c => c.id), ...CUPS]) win(cup); p.save(); expect(read().motors).toHaveLength(ROOM + CLASSES.length + CUPS.length); p.begin(); expect(p.gifts.size).toBe(0);
  }
});
