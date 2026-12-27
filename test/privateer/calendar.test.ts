import { describe, expect, test } from 'bun:test';
import { entries, WEEKS } from '../../src/shared/privateer/field.ts';
import { forSale } from '../../src/shared/privateer/cars.ts';
import { CLASSES, checks, classOf, levelFor } from '../../src/shared/privateer/events.ts';
import { AHEAD, EVERY, crossPace, crossTable, meetingOf, pack, richer, untilRally, weekendOf } from '../../src/shared/privateer/calendar.ts';
import { TRACKS } from '../../src/stage/stages.ts';
import { Privateer, readMotor, type Toll } from '../../src/game/privateer.ts';

const nothing: Toll = { ills: {}, side: 1, metres: 1000, spilt: 0, blame: {} }, run = { time: 200, bumps: 0, jump: 0, speed: 0, flicks: 0 };
/** somebody with money, a car that is let in, and a calendar */
const career = (seed = 7, open = 1) => {
  const kept = new Map<string, string>(), s = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } }, p = new Privateer(() => s, () => 0.4); p.on = true; p.begin(); p.seed = seed; p.money = 5000;
  p.motors = [readMotor({ id: 'vesper', year: 1990, parts: classOf('w').ref.parts })!]; p.chosen = 0; (p as any).signed = Object.fromEntries(CLASSES.slice(0, open - 1).map(c => [c.id, 2])); return { p, s };
}, until = (p: Privateer, kind: 'rally' | 'cross', id: string) => { while (p.bar(kind, id) === 'date') p.week++; };

test('the same private car can start on either surface and keeps its miles after a sale', () => {
  for (const id of forSale()) for (const kind of ['rally', 'cross'] as const) {
    const { p, s } = career(), event = kind === 'rally' ? 'lr' : 'l';
    p.motors = [readMotor({ id })!]; for (const t of levelFor(CLASSES[0]!).tests) (p as any).done.add(t.id);
    until(p, kind, event); expect(p.enter(kind, event), id).toHaveProperty('id');
    p.drive(); expect(p.event!.motor.id).toBe(id); p.retire({ ...nothing, metres: 1609.344 });
    p.sell(p.motor!); const q = new Privateer(() => s); expect(q.motor).toBeNull(); expect(q.album[id]).toBe(1);
  }
});

describe('the calendar', () => {
  test('two to four things on every weekend, rallies as often as their class has them, and a meeting about every other time', () => {
    let all = 0, clashed = 0;
    for (let seed = 1; seed < 40; seed++) for (let open = 1; open <= 5; open++) {
      let met = 0, clashes = 0; for (let week = 1; week <= 60; week++) {
        const w = weekendOf(seed, week, open, TRACKS), n = w.rallies.length + Number(!!w.cross) + 1; expect(n).toBeWithin(2, 5); if (w.cross) met++; if (w.clash) clashes++; expect(weekendOf(seed, week, open, TRACKS)).toEqual(w);
        for (const c of w.rallies) expect(CLASSES.indexOf(c)).toBeLessThan(open);
      }
      expect(met).toBeWithin(29, 48); expect(clashes).toBeLessThan(31); for (let week = 1; week < 40; week++) expect([0, 1, 2, 3].some(n => weekendOf(seed, week + n, open, TRACKS).cross)).toBe(true); /* one of them is always on the wall */ all += met; clashed += clashes;
      for (let week = 1; week < 12; week++) expect(untilRally(seed, week, open, CLASSES[open - 1]!, TRACKS)).toBeLessThan(EVERY[open - 1]!); // nobody waits for long for the rally they need
    }
    expect(all / 39 / 5 / 60).toBeWithin(0.48, 0.66); expect(clashed / 39 / 5 / 60).toBeWithin(0.1, 0.35);
    const six = Array.from({ length: 6 }, (_, i) => ({ ...TRACKS[0]!, id: `t${i}` })); for (const step of [1, 2]) for (let from = 1; from < 9; from++) { const seen = Array.from({ length: 12 }, (_, i) => meetingOf(3, from + i * step, 1, six).road.id); expect(new Set(seen).size).toBe(6); seen.forEach((id, i) => expect(id).not.toBe(seen[i + 1])); }
  });
  test('a rally is driven on its weekend and on no other, and the others are gone by then', () => {
    const { p } = career(); for (const t of levelFor(CLASSES[0]!).tests) (p as any).done.add(t.id); while (p.until(CLASSES[0]!) !== 1) p.week++; expect(p.bar('rally', 'lr')).toBe('date'); expect(p.enter('rally', 'lr')).toBeNull(); expect(p.weekend(1).rallies).toContain(CLASSES[0]!);
    expect(p.enter('sprint', 'l')).toHaveProperty('id'); p.drive(); p.finish({ ...run, time: 60 }, nothing); expect(p.bar('rally', 'lr')).toBeNull(); expect(p.enter('rally', 'lr')).toHaveProperty('id');
  });
  test('when two clubs want the same weekend both pay a quarter more', () => { const { p } = career(); while (!p.weekend().clash) p.week++; const cls = p.cross.cls; expect(p.prizes('rally', cls.id + 'r')).toEqual(richer(cls.prizes)); expect(richer([400])).toEqual([500]); expect(p.prizes('cross', 'l')[0]!).toBeGreaterThan(p.cross.prizes[0]!); p.week++; while (p.weekend().clash) p.week++; expect(p.prizes('rally', cls.id + 'r')).toEqual(cls.prizes); });
});

describe('a rallycross meeting', () => {
  test('the heat gives the place on the grid, the final the money, and it takes one week', () => {
    const { p, s } = career(); until(p, 'cross', 'l'); const { week, money } = p, { road, entry } = p.cross, prizes = p.prizes('cross', 'l'), table = (me: number) => ['Dusty Road', 'Mudwina', 'Sid Ways', 'Hans Brake'].map((name, i) => ({ name, time: 160 + i * 4, you: false })).concat({ name: 'You', time: me, you: true }).sort((a, b) => a.time - b.time);
    expect(p.enter('cross', 'l')).toEqual(road); expect(p.money).toBe(money - entry); expect(p.grid).toBeNull(); p.drive(); const heat = p.finish({ ...run, time: 165, table: table(165) }, { ...nothing, ills: { body: 0.5 }, blame: { body: { by: 'Mudwina', at: 700, much: 0.5 } } })!;
    expect(heat.rally).toMatchObject({ place: 3, over: false, prize: 0 }); expect(heat.bill[0]!.blame!.by).toBe('Mudwina'); expect(p.week).toBe(week); expect(p.grid).toBe(3); expect(p.marks[road.id]).toBeUndefined(); // a heat is shorter: no best time
    const q = new Privateer(() => s); expect([q.grid, q.event!.kind, q.road!.id]).toEqual([3, 'cross', road.id]); // the page was closed in between
    p.drive(); const end = p.finish({ ...run, time: 210, table: table(158).map(r => ({ ...r, time: r.time + 52 })) }, nothing)!; expect(end.rally).toMatchObject({ place: 1, over: true, prize: prizes[0]!, signatures: 0 }); expect(end.rally!.rows).toHaveLength(5); expect(p.week).toBe(week + 1); expect(p.marks[road.id]!.time).toBe(210); expect(p.news).toContain('rallycross won by');
  });
  test('whoever is not ready in time starts from the last row, and loses no seconds', () => {
    const { p } = career(); until(p, 'cross', 'l'); p.enter('cross', 'l'); p.drive(); p.finish({ ...run, time: 100 }, nothing); expect(p.grid).toBe(1); p.event!.service!.spent = 99; expect(p.late).toBeGreaterThan(0); expect(p.grid).toBe(5); const r = p.finish({ ...run, time: 210 }, nothing)!; expect(r.late).toBe(0); expect(r.rally!.rows.find(x => x.who < 0)!.time).toBe(210);
  });
  test('no licence is asked for, but the scrutineer looks', () => { const { p } = career(7, 3); until(p, 'cross', 'l'); expect(p.bar('cross', 'l')).toBeNull(); p.motors[0]!.parts = {}; expect(checks(CLASSES[2]!, p.motor!).some(c => !c.ok)).toBe(true); expect(p.bar('cross', 'l')).toBe('scrutineer'); });
  test('four different people, quicker from class to class, and never quicker than the car can go', () => {
    for (let week = 1; week < 30; week++) expect(new Set(pack(3, week)).size).toBe(4);
    for (const [i, c] of CLASSES.entries()) for (let k = 0; k < 4; k++) { const v = crossPace(c, k); expect(v).toBeWithin(0.45, 1.0001); if (k) expect(v).toBeLessThan(crossPace(c, k - 1)); if (i) expect(v).toBeGreaterThan(crossPace(CLASSES[i - 1]!, k)); }
    const rows = crossTable(CLASSES[1]!, 5, 9, TRACKS[0]!, 4, 1); expect(rows[0]!.who).toBe(-1); expect(rows).toHaveLength(5);
  });
  test('an old heat save goes on to the final and the bill keeps that season when the week turns', () => {
    const { p, s } = career(); p.week = WEEKS; p.save();
    const old = JSON.parse(s.getItem('foc.v1.privateer')!);
    old.event = { kind: 'cross', id: 'l', seed: 88, week: p.week, motor: 0, times: [207], heat: 2, pure: true, service: { spent: 2, done: [] } };
    s.setItem('foc.v1.privateer', JSON.stringify(old));
    const q = new Privateer(() => s), cls = classOf('l');
    expect(q.grid).toBe(2); expect(q.drive()).toEqual(p.cross.road);
    const r = q.finish({ ...run, time: 292 }, nothing)!.rally!;
    expect(r.over).toBe(true); expect(q.week).toBe(WEEKS + 1);
    expect(r.cars).toEqual(entries(cls, p.seed, p.week, p.motor!.id));
    expect(r.cars).not.toEqual(entries(cls, q.seed, q.week, q.motor!.id));
  });
  test('a career from before there was a calendar goes on: also in the middle of a rally on a weekend that has none', () => {
    const { p, s } = career(); while (!p.until(CLASSES[0]!)) p.week++; const old = JSON.parse((p.save(), s.getItem('foc.v1.privateer')!)); old.event = { kind: 'rally', id: 'lr', seed: 5, week: p.week, motor: 0, times: [80], pure: true, service: { spent: 3, done: [] } }; s.setItem('foc.v1.privateer', JSON.stringify(old));
    const q = new Privateer(() => s); expect(q.event!.times).toEqual([80]); q.drive(); q.finish({ ...run, time: 80 }, nothing); q.drive(); expect(q.finish({ ...run, time: 80 }, nothing)!.rally!.over).toBe(true); expect(q.week).toBe(p.week + 1);
  });
});
test('four weekends hang on the wall', () => expect(AHEAD).toBe(4));

test('a class squeezed off the programme still has a date through its cup. It takes one place only, and the change can be undone', () => {
  const { p, s } = career(11, 5);
  let swaps = 0;
  for (let seed = 1; seed <= 24; seed++) for (const cls of CLASSES) {
    p.seed = seed;
    const day = p.due(cls), usual = p.weekend(day); expect(day).toBeLessThan(AHEAD);
    if (usual.rallies.includes(cls)) continue;
    p.askFor(cls); swaps++;
    const changed = p.weekend(day);
    expect(changed.rallies).toEqual([cls, usual.rallies.at(-1)!]);
    expect(changed.cross).toEqual(usual.cross); expect(changed.sprint).toEqual(usual.sprint);
    const q = new Privateer(() => s); expect(q.weekend(day)).toEqual(changed);
    for (let i = 0; i <= day; i++) {
      expect(q.request).toBe(cls); q.enter('round', 'l'); q.finish(run, nothing);
    }
    expect(q.request).toBeUndefined();
    p.askFor(); expect(p.weekend(day)).toEqual(usual);
  }
  expect(swaps).toBeGreaterThan(0);
});
