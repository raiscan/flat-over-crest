import { expect, setSystemTime, test } from 'bun:test';
import { camp, raidEntry } from '../../tools/drivers.ts';
import { Hit } from '../../src/contracts.ts';
import { knock, PER_KM } from '../../src/shared/privateer/faults.ts';
import { CLASSES, checks, classOf } from '../../src/shared/privateer/events.ts';
import { CAMP, RAID_EVERY, minutesFor, raidOf, untilRaid } from '../../src/shared/privateer/raid.ts';
import { LATE, MOST_LATE, tasks, work } from '../../src/shared/privateer/service.ts';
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

test('a night in camp and a week away cost no extra minutes, money or roads', () => {
  try {
    setSystemTime('2027-01-01T23:59:00Z');
    const { p, s } = career(); p.enter('raid', cls.id); p.drive();
    p.finish(run, { ...nothing, ills: { tyres: .7, steering: .85, radiator: .6 } });
    expect(p.service({ kind: 'mend', fault: 'steering' })).toBe(true);
    expect(p.service({ kind: 'bodge', fault: 'radiator' })).toBe(true);
    setSystemTime('2027-01-02T00:01:00Z');
    const q = new Privateer(() => s); expect(q.event!.service).toEqual(p.event!.service); expect(q.late).toBe(3 * LATE);
    expect(q.motor!.ills).toEqual({ tyres: .7, radiator: .33 }); expect(q.drive()).toEqual(roads[1]);
    setSystemTime('2027-01-16T12:00:00Z');
    const r = new Privateer(() => s); expect(r.drive()).toEqual(roads[1]); expect(r.week).toBe(p.week); expect(r.money).toBe(p.money);
    expect(r.finish(run, nothing)!.late).toBe(q.late); expect(q.finish(run, nothing)).toBeNull(); expect(q.road).toEqual(roads[2]);
    expect(q.event!.times).toEqual([run.time, run.time + 3 * LATE]); expect(q.late).toBe(0);
  } finally { setSystemTime(); }
});

test('a second window cannot write an old camp over a repair or a finish', () => {
  const { p, s } = career(); p.save(); const other = new Privateer(() => s);
  p.enter('raid', cls.id); p.drive(); p.finish(run, { ...nothing, ills: { tyres: .7 } });
  expect(other.enter('raid', cls.id)).toBeNull();
  const q = new Privateer(() => s);
  expect(p.service({ kind: 'mend', fault: 'tyres' })).toBe(true);
  expect(q.drive()).toBeNull(); expect(q.money).toBe(p.money); expect(q.motor!.ills).toEqual({});
  p.drive(); p.finish(run, nothing);
  expect(q.service({ kind: 'tea' })).toBe(false); expect(new Privateer(() => s).road).toEqual(roads[2]);
});

test('a reader that does not know the event still opens the rest of the book', () => {
  const { p, s } = career(); p.enter('raid', cls.id); p.drive(); p.finish(run, { ...nothing, ills: { tyres: .7 } });
  const key = 'foc.v1.privateer', data = JSON.parse(s.getItem(key)!); data.event.kind = 'unknown'; s.setItem(key, JSON.stringify(data));
  const q = new Privateer(() => s); expect(q.event).toBeNull(); expect(q.money).toBe(p.money); expect(q.week).toBe(p.week);
  expect(q.motors).toEqual(p.motors); expect(q.diary).toEqual(p.diary); expect(q.open).toBe(p.open);
});

test('a game from before Dust Run writes the book in between: the journey, the results and the money are still there', () => {
  // That one knew neither the event nor its roads. It kept what it knew and signed with the old name.
  const key = 'foc.v1.privateer', older = (s: Pick<Storage, 'getItem' | 'setItem'>, change = {}) => { const old = JSON.parse(s.getItem(key)!); delete old.raids; for (const { id } of roads) delete old.marks[id]; s.setItem(key, JSON.stringify({ ...old, writer: 'atlas', event: null, ...change })); return new Privateer(() => s); };
  const { p, s } = career(); p.raids = { runs: 2, best: 3 }; p.motors.push(readMotor({ ...p.motors[0], miles: p.motors[0]!.miles + 7 })!); // the same model, week and price
  const same = (q: Privateer) => { expect(q.event).toEqual(p.event); expect(q.event!.motor).toBe(q.motors[0]!); expect([q.money, q.week, q.late, q.raids, q.marks]).toEqual([p.money, p.week, p.late, p.raids, p.marks]); };
  p.enter('raid', cls.id); same(older(s, { chosen: 1 })); p.save();
  p.drive(); p.finish(run, { ...nothing, ills: { tyres: .7, steering: .85 } }); p.service({ kind: 'mend', fault: 'steering' }); p.service({ kind: 'mend', fault: 'tyres' }); expect(p.late).toBeGreaterThan(0); same(older(s)); p.save();
  // Another car was sold there, and the one that is entered stands somewhere else now.
  { const { motors } = JSON.parse(s.getItem(key)!), q = older(s, { motors: [motors[1], motors[0]] }); expect(q.event!.motor).toBe(q.motors[1]!); expect(q.event!.motor).toEqual(p.event!.motor); p.save(); }
  // Only for the same career and weekend, with the same entry and its car. Whoever has gone home stays at home.
  const book = JSON.parse(s.getItem(key)!); for (const other of [{ week: book.week + 1 }, { entries: book.entries + 1 }, { motors: [book.motors[1]] }, { seed: book.seed + 1 }]) { expect(older(s, other).event).toBeNull(); p.save(); }
  expect(older(s, { seed: book.seed + 1 }).raids.runs).toBe(0); p.save();
  p.retire(nothing); const q = older(s); expect(q.event).toBeNull(); expect(q.raids).toEqual(p.raids); expect(q.marks).toEqual(p.marks);
});

test('the plain car gets home in every class, on time with wear, late after a wall', () => {
  for (const cls of CLASSES.slice(1)) for (const crash of [false, true]) {
    const p = raidEntry(cls); let late = 0;
    for (const spec of roads) {
      expect(p.drive()).toBe(spec);
      const m = p.motor!, ills = { ...m.ills };
      ills.tyres = (ills.tyres ?? 0) + PER_KM.tyres * spec.length / 1000;
      if (crash && spec === roads[0]) knock(Hit.Wall, 16, 1, 1, { guard: !!m.parts.guard, cage: !!m.parts.cage, suspension: 0 }, (f, x) => { ills[f] = x; });
      const out = p.finish(run, { ...nothing, ills })!; late += out.late;
      if (p.event) camp(p);
      else expect(out.rally!.rows.find(row => row.who < 0)!.time).toBe(roads.length * run.time + late);
    }
    expect(p.raids.runs).toBe(1); expect(late > 0).toBe(crash);
  }
});

test('two mechanics count only the differences from arrival, even across a night away', () => {
  const { p, s } = career(), m = p.motor!;
  m.parts = { ...m.parts, tyres: 2, suspension: 3, brakes: 2, gearbox: 1, body: 3 };
  m.fit = { tyres: 'team', gears: 0, springs: 0, engine: 0 };
  p.settings(m,'A',true); p.adjust(m,'bias',-1); p.adjust(m,'bars',1); p.setup(m,{ tyres:'snow', gears:-1 }); p.settings(m,'B',true); p.settings(m,'A',false);
  p.enter('raid',cls.id); p.drive(); p.finish(run,nothing);
  const money = p.money, spent = () => p.event!.service!.spent;
  expect(p.service({ kind:'tea' })).toBe(true);
  expect(p.service({ kind:'page', page:'B' })).toBe(true); expect(spent()).toBe(19); expect(p.late).toBe(50);
  expect(p.service({ kind:'tyres', tyre:'gravel' })).toBe(true); expect(spent()).toBe(19);
  expect(p.service({ kind:'adjust', key:'gears', value:0 })).toBe(true); expect(spent()).toBe(11); expect(p.late).toBe(0);
  expect(p.service({ kind:'adjust', key:'boost', value:1 })).toBe(false);
  const q = new Privateer(() => s);
  expect(q.motor!.knobs).toEqual({ bars:1, bias:-1 }); expect(q.motor!.fit.tyres).toBe('gravel');
  expect(q.service({ kind:'page', page:'A' })).toBe(true); expect(q.event!.service!.spent).toBe(2); expect(q.money).toBe(money);
  expect(q.motor!.fit).toEqual(m.notes!.A!.fit); expect(q.motor!.notes).toEqual(m.notes);
  expect(p.service({ kind:'adjust', key:'bias', value:1 })).toBe(false);
});

test('the park has the same knobs, including the electric ones, and only for parts on the car', () => {
  const m = career().p.motor!;
  m.kit = { controller:'controller', switch:'switch', map:'works' };
  for (const [key, minutes] of [['springs',5],['gears',8],['damping',2],['bars',4],['height',5],['bias',1],['wing',3],['map',1],['boost',1],['steps',1],['split',1]] as const) {
    if (key === 'steps' || key === 'split') m.id = 'dressrehearsal';
    const options = tasks(m).filter(t => t.job.kind === 'adjust' && t.job.key === key);
    expect(options).toHaveLength(2);
    for (const t of options) expect([t.price,t.minutes]).toEqual([0,minutes]);
    work(m,options[0]!.job);
    expect(key === 'springs' || key === 'gears' ? m.fit[key] : m.knobs![key]).toBe(-1);
  }
  expect(tasks(readMotor({ id:'pip' })!).some(t => t.job.kind === 'adjust' || t.job.kind === 'tyres')).toBe(false);
});

test('a new set and a change of compound need only four minutes, in either order', () => {
  for (const first of [true,false]) {
    const { p, s } = career(), m = p.motor!;
    p.enter('raid',cls.id); p.drive(); const bill = p.finish(run,{ ...nothing, ills:{ tyres:.35 }, hot:63 }); expect(bill!.hot).toBe(63);
    const cash = p.money, price = p.price(m,'tyres');
    const change = { kind:'tyres', tyre:'snow' } as const, replace = { kind:'mend', fault:'tyres' } as const;
    expect(p.service(first ? change : replace)).toBe(true); expect(p.event!.service!.spent).toBe(4);
    const q = new Privateer(() => s); expect(q.service(first ? replace : change)).toBe(true);
    expect(q.money).toBe(cash-price); expect(q.event!.service!.spent).toBe(4); expect(q.motor!.fit.tyres).toBe('snow');
    expect(q.motor!.ills.tyres).toBeUndefined(); expect(q.service({ kind:'tyres', tyre:'team' })).toBe(true);
    expect(q.event!.service!.spent).toBe(4);
  }
});

test('undoing the gears in a second window cannot make a late departure punctual', () => {
  const { p, s } = career(); p.enter('raid', cls.id); p.drive(); p.finish(run, nothing);
  p.event!.service!.spent = CAMP;
  expect(p.service({ kind: 'adjust', key: 'gears', value: 1 })).toBe(true);
  p.drive(); expect(p.late).toBe(8 * LATE);
  const other = new Privateer(() => s);
  expect(other.service({ kind: 'adjust', key: 'gears', value: 0 })).toBe(true);
  expect(other.late).toBe(0);
  expect(p.finish(run, nothing)!.late).toBe(8 * LATE);
  expect(new Privateer(() => s).event!.times).toEqual([run.time, run.time + 8 * LATE]);
});
