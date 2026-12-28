import { expect, test } from 'bun:test';
import { CLASSES, checks, classOf } from '../../src/shared/privateer/events.ts';
import { CAMP, RAID_EVERY, minutesFor, raidOf, untilRaid } from '../../src/shared/privateer/raid.ts';
import { LATE, MOST_LATE } from '../../src/shared/privateer/service.ts';
import { weekendOf } from '../../src/shared/privateer/calendar.ts';
import { journey } from '../../src/shared/dust.ts';
import { EVERY, TRACKS } from '../../src/stage/stages.ts';
import { Privateer, readMotor, type Toll } from '../../src/game/privateer.ts';

/** Dust Run in the career for grown-ups: a fee, eight stages driven once, a camp after each with little time, and what breaks comes along */
const nothing: Toll = { ills: {}, side: 1, metres: 5000, spilt: 0, blame: {} }, run = { time: 200, bumps: 0, jump: 0, speed: 0, flicks: 0 }, roads = journey(EVERY);
const career = (open = 3) => {
  const kept = new Map<string, string>(), s = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } }, p = new Privateer(() => s, () => 0.4); p.on = true; p.begin(); p.money = 9000;
  p.motors = [readMotor({ id: 'vesper', year: 1990, parts: classOf('w').ref.parts })!]; p.chosen = 0; (p as any).signed = Object.fromEntries(CLASSES.slice(0, open - 1).map(c => [c.id, 2])); while (!p.raid && open > 1) p.week++; return { p, s };
};
const cls = CLASSES[2]!;

test('every ten weeks, from the Club class on, and the calendar says so four weeks before', () => {
  for (let seed = 1; seed < 60; seed++) { const weeks = Array.from({ length: 60 }, (_, i) => i + 1).filter(w => raidOf(seed, w, 2)); expect(weeks.length).toBe(6); for (let i = 1; i < 6; i++) expect(weeks[i]! - weeks[i - 1]!).toBe(RAID_EVERY); expect(raidOf(seed, weeks[0]!, 1)).toBeNull(); expect(weekendOf(seed, weeks[1]!, 3, TRACKS).raid!.cls).toBe(CLASSES[2]!); expect(untilRaid(seed, weeks[1]! - 3)).toBe(3); }
  const { p } = career(1); expect(p.bar('raid', 'l')).toBe('date'); const late = career().p; late.week++; expect(late.bar('raid', 'n')).toBe('date'); expect(late.enter('raid', 'n')).toBeNull();
});

test('somebody pays, drives eight stages, and is paid by place; it is all there again after every break', () => {
  const { p, s } = career(), { entry, prizes } = p.raid!, money = p.money, week = p.week; expect(checks(cls, p.motor!).every(c => c.ok)).toBe(true); expect(p.bar('raid', cls.id)).toBeNull(); expect(p.nameOf({ kind: 'raid', id: cls.id })).toBe('Dust Run'); expect(p.enter('raid', cls.id)).toEqual(roads[0]!); expect(p.money).toBe(money - entry); expect(entry).toBeGreaterThan(cls.entry * 2); expect(p.bar('sprint', 'l')).toBe('busy');
  let q = p; for (const [i, r] of roads.entries()) { expect(q.road).toEqual(r); q.drive(); expect(q.placeAt(10, 0.5)).toBeWithin(1, 9); const out = q.finish({ ...run, time: r.length / 60 }, nothing)!; expect(out).toMatchObject({ kind: 'raid', name: 'Dust Run', rally: { road: i, roads: 8, place: 1, over: i === 7 } }); if (i < 7) { expect(q.event!.service).toEqual({ spent: 0, done: [] }); q = new Privateer(() => s); expect(q.event!.times.length).toBe(i + 1); expect(q.week).toBe(week); } else { expect(out.earned).toBe(prizes[0]! + out.rally!.purist); expect(out.rally!.signatures).toBe(0); } }
  expect(q.event).toBeNull(); expect(q.week).toBe(week + 1); expect(q.raids).toEqual({ runs: 1, best: 1 }); expect(new Privateer(() => s).raids).toEqual({ runs: 1, best: 1 }); expect(q.marks['dunes-1']!.time).toBeCloseTo(roads[4]!.length / 60, 1); expect(q.news.length).toBeGreaterThan(20);
});

test('what breaks comes along, the camp is short, and whoever is late starts late', () => {
  const { p } = career(); p.enter('raid', cls.id); p.drive(); p.finish(run, { ...nothing, ills: { dampers: 0.7, tyres: 0.5, engine: 0.4 } }); expect(p.motor!.ills.dampers).toBeCloseTo(0.7, 2); expect(minutesFor(p.event!)).toBe(CAMP); expect(CAMP).toBeLessThan(Math.min(...CLASSES.map(c => c.minutes)));
  p.drive(); p.finish(run, { ...nothing, ills: { ...p.motor!.ills } }); expect(p.motor!.ills.dampers).toBeCloseTo(0.7, 2); // nobody has mended it
  const e = p.event!; e.service!.spent = CAMP + 3; expect(p.late).toBe(3 * LATE); expect(p.can({ job: { kind: 'tea' }, name: '', line: '', minutes: MOST_LATE - 2, price: 0 })).toBe(false); expect(p.can({ job: { kind: 'tea' }, name: '', line: '', minutes: MOST_LATE - 3, price: 0 })).toBe(true); p.drive(); const r = p.finish(run, { ...nothing, ills: { ...p.motor!.ills } })!; expect(r.late).toBe(3 * LATE); expect(p.event!.times.at(-1)).toBe(run.time + 3 * LATE);
});

test('going home early costs the entry and nothing else, and an older book opens as it was', () => {
  const { p, s } = career(), money = p.money; p.enter('raid', cls.id); p.drive(); p.retire(nothing); expect(p.event).toBeNull(); expect(p.money).toBe(money - p.raid!.entry); expect(p.raids.runs).toBe(0); const old = JSON.parse(s.getItem('foc.v1.privateer')!); delete old.raids; s.setItem('foc.v1.privateer', JSON.stringify(old)); expect(new Privateer(() => s).raids).toEqual({ runs: 0, best: 0 }); expect(new Privateer(() => s).money).toBe(p.money);
});
