/** Run what you brung: the drag strip in the career for grown-ups. Who meets whom, when they mean to be home, and what the book makes of it. */
import { expect, test } from 'bun:test';
import { CAR_SPEC, type SimEvent } from '../../src/contracts.ts';
import { Lane, StripFoe, StripRace, holdOf, paceOf, straight, stripAids, stripTuning } from '../../src/game/strip.ts';
import { Privateer, readMotor, type Finish } from '../../src/game/privateer.ts';
import { climbOf } from '../../src/shared/privateer/calendar.ts';
import { PRIVATE_CARS, ROOM, lineOf, type PrivateCar } from '../../src/shared/privateer/cars.ts';
import { CLASSES, CUPS, RIVALS, standings } from '../../src/shared/privateer/events.ts';
import { TROUBLE } from '../../src/shared/privateer/faults.ts';
import { SHEDS, trim } from '../../src/shared/privateer/field.ts';
import { newFit } from '../../src/shared/privateer/motor.ts';
import { FULL } from '../../src/shared/privateer/parts.ts';
import { aidsFor } from '../../src/shared/privateer/tech.ts';
import { BREAK, OPEN_DAY, RACES, against, dayIn, draw, facing, openDay, order, placeAfter, type Pace } from '../../src/shared/privateer/strip.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { APART, STRIPS } from '../../src/shared/strip.ts';
import { createVehicle } from '../../src/sim/index.ts';
import { CEILINGS, createOwned, rating, sound } from '../../src/sim/workshop.ts';
import { createGround, generateStage } from '../../src/stage/index.ts';

const quiet = { ills: {}, side: 1 as const, metres: 400, spilt: 0, blame: {} }, road = { tyres: 'road' as const, springs: 0 as const, gears: 0 as const, engine: 0 as const };
const store = () => { const m = new Map<string, string>(); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };
const career = (id: PrivateCar, more: object = {}, seed = 1) => { const s = store(), p = new Privateer(() => s, () => 0.4); p.toggle(true); p.seed = seed; p.motors = [readMotor({ id, year: lineOf(id).years[0], ...more })!]; p.chosen = 0; p.money = 5000; while (!p.day) p.week++; return { p, s }; };
const run = (time: number, more: Partial<Finish> = {}): Finish => ({ time, bumps: 0, jump: 0, speed: 0, flicks: 0, ...more });
/** as quick as the car can go, and as slow as nobody would */
const quick = (p: Privateer) => run(p.lane!.mine[1] + .01), slow = (p: Privateer) => run(p.lane!.mine[0] * 1.2);

test('the gate opens on the weekends without a hill climb, over all three distances in turn, and everybody may come in', () => {
  for (let seed = 1; seed < 40; seed++) {
    const days = Array.from({ length: 24 }, (_, w) => openDay(seed, w + 1)); days.forEach((d, w) => expect(!!d).toBe(!climbOf(seed, w + 1, 5)));
    const held = days.filter(d => d !== null); expect(held).toHaveLength(12); for (let i = 2; i < held.length; i++) expect(new Set(held.slice(i - 2, i + 1)).size).toBe(3);
  }
  for (const [i, cls] of CLASSES.entries()) { const { entry, prizes } = dayIn(cls, STRIPS[0]!); expect(prizes).toHaveLength(8); expect(prizes[7]).toBeGreaterThan(entry); if (i) expect(prizes[7]! - entry).toBeGreaterThan(dayIn(CLASSES[i - 1]!, STRIPS[0]!).prizes[7]! - dayIn(CLASSES[i - 1]!, STRIPS[0]!).entry); for (let n = 1; n < 8; n++) expect(prizes[n]).toBeLessThanOrEqual(prizes[n - 1]!); }
  // no licence, no scrutineer, no matter what it is; only the class has to be open
  for (const id of PRIVATE_CARS) { const { p } = career(id, { ills: { sills: 1, exhaust: 1, body: 1 } }); expect([id, p.bar('strip', 'l')]).toEqual([id, null]); expect(p.day!.cls.id).toBe('l'); expect(p.fee('strip', 'l')).toBe(5); p.money = 4; expect(p.bar('strip', 'l')).toBe('money'); p.week++; expect(p.bar('strip', 'l')).toBe('date'); }
});

test('three different opponents, stronger and stronger, and the places fit together', () => {
  for (let seed = 1; seed < 60; seed++) for (let week = 1; week < 12; week++) {
    const all = draw(seed, week), met = RACES.map((_, i) => facing(seed, week, i)); expect([...all].sort()).toEqual([0, 1, 2, 3, 4, 5, 6]); expect(new Set(met).size).toBe(3); expect(met.map(w => all.indexOf(w))).toEqual([3, 1, 0]);
    for (let won = 0; won < 4; won++) {
      const end = order(seed, week, won); expect(end).toHaveLength(8); expect(new Set(end).size).toBe(8); expect(end.indexOf(-1) + 1).toBe(placeAfter(won));
      // whoever has beaten us is in front of us, and whoever we have beaten behind
      met.forEach((who, i) => { if (i < won) expect(end.indexOf(who)).toBeGreaterThan(end.indexOf(-1)); else if (i === won) expect(end.indexOf(who)).toBeLessThan(end.indexOf(-1)); });
    }
  }
  expect(new Set(Array.from({ length: 200 }, (_, i) => facing(i, 3, 2))).size).toBe(RIVALS.length); // nobody is in every final
});

test('a foot on the floor is enough for the first race and hardly ever for the last one, and whoever changes gear on the light can win them all', () => {
  const mine: Pace = [15.6, 15], share = (i: number, race: number, time: number) => { let n = 0; for (let seed = 0; seed < 400; seed++) { const a = against(CLASSES[i]!, race, mine, 14.2, seed, 5); n += Number(time < a.time + a.wait); } return n / 400; };
  for (let i = 0; i < 5; i++) { expect(share(i, 0, mine[0])).toBe(1); expect(share(i, 1, mine[0])).toBeGreaterThan(share(i, 2, mine[0])); for (let race = 0; race < 3; race++) expect(share(i, race, mine[1] + .15)).toBe(1); if (i) for (let race = 0; race < 3; race++) expect(share(i, race, 15.35)).toBeLessThanOrEqual(share(i - 1, race, 15.35)); }
  expect(share(0, 1, mine[0])).toBe(1); expect(share(4, 1, mine[0])).toBeLessThan(.5); expect(share(0, 2, mine[0])).toBe(0); expect(share(4, 2, 15.4)).toBeLessThan(.2);
  // the slower one leaves first, by what the cars differ, and nobody stands there for ever
  for (const [me, them] of [[15, 12], [12, 15], [75, 45], [30, 75]] as const) { const a = against(CLASSES[2]!, 1, [me + .5, me], them, 3, 4); expect(Math.sign(a.wait)).toBe(Math.sign(me - them)); expect(Math.abs(a.wait)).toBeLessThanOrEqual(20); expect(a.time + a.wait - me).toBeWithin(.2, .8); if (Math.abs(me - them) < 20) expect(a.time - them).toBeWithin(.2, .8); }
});

test('the club reckons with a car that is worn; what is broken or badly set costs its driver, and nobody can make themselves look slow', () => {
  const at = (more: object) => { const { p } = career('vesper', more); return p.lane!.mine; }, parts = { gearbox: 1, suspension: 2, tyres: 2 };
  const good = at({ parts }), worn = at({ parts, ills: { engine: TROUBLE - .01 } }), broken = at({ parts, ills: { engine: .9 } }); expect(worn[1]).toBeGreaterThan(good[1] + .3); expect(broken[1] - worn[1]).toBeWithin(0, .05);
  for (const fit of [{ ...road, tyres: 'gravel' }, { ...road, springs: 1 }, { ...road, gears: -1 }]) expect(at({ parts, fit })).toEqual(good);
  expect(at({ parts: { ...parts, engine: 3 } })[1]).toBeLessThan(good[1] - .5);
  // and the class goes by the car, as far as that one is open
  const { p } = career('vesper', { parts: FULL }); expect(p.day!.cls.id).toBe('l'); (p as unknown as { signed: Record<string, number> }).signed = { l: 9, c: 9, n: 9, i: 9 }; expect(p.open).toBe(5); expect(p.day!.cls.id).toBe('w'); p.motors = [readMotor({ id: 'pip', year: 1983 })!]; expect(p.day!.cls.id).toBe('l');
});

test('three wins: the purse, ten points and ten minutes in between', () => {
  const { p, s } = career('vesper', { parts: { tyres: 2 }, ills: { dampers: .5, handbrake: .6, lamp: .5, wiring: .4 }, known: ['dampers', 'handbrake', 'lamp', 'wiring'] }), had = p.money, { entry, prizes, road } = p.day!, first = p.lane!;
  expect(p.enter('strip', 'whatever')).toBe(road); expect(p.event!.id).toBe('l'); expect(p.event!.limited).toBeUndefined(); expect(p.money).toBe(had - entry); expect(p.lane).toEqual(first); expect(p.diary.at(-1)!.text).toBe(`${OPEN_DAY}: the entry.`);
  const met = [first.foe.name];
  for (let race = 0; race < 3; race++) {
    expect(p.drive()).toBe(road); const lane = p.lane!; expect(lane.race).toBe(race); expect(p.placeAt(5, .5)).toBe(0); expect(p.grid).toBeNull();
    // the same people in the same cars for whoever opens the page again
    const again = new Privateer(() => s, () => .4); expect(again.event!.times).toHaveLength(race); expect(again.lane).toEqual(lane); if (race) met.push(lane.foe.name);
    const r = p.finish({ ...quick(p), foe: 15.5, won: true, by: .25 }, quiet)!; expect(r.name).toBe(OPEN_DAY); expect(r.rally!.rows.map(q => [q.name, q.time])).toEqual([['YOU', lane.mine[1] + .01], [lane.foe.name, 15.5]]); expect([r.rally!.road, r.rally!.roads, r.rally!.by, r.late]).toEqual([race, 3, .25, 0]);
    if (race < 2) {
      expect([r.rally!.over, r.rally!.prize, r.rally!.place, r.cup]).toEqual([false, 0, 1, undefined]); expect(p.event!.service).toEqual({ spent: 0, done: [] });
      if (!race) { // ten minutes, and not one more
        const jobs = p.tasks.filter(t => p.can(t)); expect(jobs.length).toBeGreaterThan(2); expect(jobs.every(t => t.minutes <= BREAK)).toBe(true); expect(p.tasks.some(t => t.minutes > BREAK && !p.can(t))).toBe(true);
        let left: number = BREAK; for (let n = 0; n < 20; n++) { const t = p.tasks.find(t => p.can(t) && t.minutes > 0); if (!t) break; expect(p.service(t.job)).toBe(true); left -= t.minutes; } expect(left).toBeGreaterThanOrEqual(0); expect(p.event!.service!.spent).toBe(BREAK - left); expect(p.late).toBe(0);
      }
    } else { expect([r.rally!.over, r.rally!.place, r.rally!.prize]).toEqual([true, 1, prizes[0]!]); expect(r.cup).toEqual({ cup: 'strip', round: 1, place: 1, points: 10 }); expect(p.cabinet.strip!.rounds[0]).toHaveLength(8); }
  }
  expect(new Set(met).size).toBe(3); expect(p.event).toBeNull(); expect(p.diary.some(e => e.text.startsWith(`${OPEN_DAY}: 1st of eight.`))).toBe(true); expect(p.news).toContain('won by'); expect(p.day).toBeNull(); expect(p.lane).toBeNull();
  // the start costs clutch and rubber
  expect(p.motor!.ills.clutch).toBeCloseTo(.06, 5); expect(p.motor!.ills.tyres).toBeCloseTo(.036, 5); expect(p.marks[road.id]).toEqual({ time: Math.round((first.mine[1] + .01) * 100) / 100, id: 'vesper' });
  const kept = new Privateer(() => s, () => .4); expect(kept.marks[road.id]).toEqual(p.marks[road.id]!); expect(kept.cabinet.strip).toEqual(p.cabinet.strip!); expect(kept.motor!.ills).toEqual(p.motor!.ills);
});

test('one lost race and it is over: fifth, third or second, paid like that, and no time for whoever jumped the start', () => {
  for (const won of [0, 1, 2]) for (const how of ['slow', 'told', 'foul'] as const) {
    const { p } = career('vesper'), { prizes, road } = p.day!, week = p.week, seed = p.seed, had = p.money - p.day!.entry; p.enter('strip', 'l');
    for (let i = 0; i < won; i++) { p.drive(); expect(p.finish(quick(p), quiet)!.rally!.over).toBe(false); }
    p.drive(); const before = structuredClone(p.marks[road.id]), who = RIVALS.indexOf(p.lane!.foe.name as never), r = p.finish(how === 'slow' ? slow(p) : how === 'told' ? { ...quick(p), won: false } : { ...run(9), foul: 'soon', won: true }, quiet)!, place = placeAfter(won);
    expect([r.rally!.over, r.rally!.place, r.rally!.prize]).toEqual([true, place, prizes[place - 1]!]); expect(r.rally!.rows[0]!.who).toBe(who); expect(p.week).toBe(week + 1); expect(p.event).toBeNull(); expect(p.money).toBe(had + prizes[place - 1]! + r.rally!.purist);
    expect(p.cabinet.strip!.rounds).toEqual([order(seed, week, won)]); expect(p.diary.some(e => e.text.startsWith(`${OPEN_DAY}: ${placeWord(place)} of eight.`))).toBe(true); expect(p.news).not.toContain('last one home'); expect(p.news).not.toBe('');
    if (how === 'foul') expect(p.marks[road.id]).toEqual(before!); else expect(p.marks[road.id]!.id).toBe('vesper');
  }
});
const placeWord = (n: number) => n + (n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');

test('the Tape Measure: three good meetings bring it home, and a car with it, once', () => {
  const { p, s } = career('vesper'); let given = 0;
  for (let n = 0; n < 6; n++) {
    while (!p.day) p.week++; p.motors.forEach(m => { m.ills = {}; }); p.chosen = 0; p.enter('strip', 'l');
    let r; do { p.drive(); r = p.finish(quick(p), quiet)!; } while (!r.rally!.over); expect(r.cup!.round).toBe(n % 3 + 1); if (r.gift) { given++; expect(n).toBe(2); expect(CAR_SPEC[r.gift].shed).toBeUndefined(); }
  }
  expect(given).toBe(1); expect(p.motors).toHaveLength(2); expect(p.cabinet.strip!.won).toBe(2); expect(p.gifts.has('strip')).toBe(true);
  const again = new Privateer(() => s, () => .4); expect(again.cabinet.strip).toEqual(p.cabinet.strip!); expect(again.gifts.has('strip')).toBe(true); expect(again.motors).toHaveLength(2);
});

test('the club knows the best gears for a car: none to choose without a gearbox for it, and never a slower set', () => {
  const { p } = career('vesper'), car = (id: PrivateCar, parts: object) => readMotor({ id, year: lineOf(id).years[0], parts })!, sets = new Set<number>();
  for (const road of STRIPS) for (const [id, parts] of [['vesper', {}], ['vesper', { gearbox: 1 }], ['chaperone', { gearbox: 1, tyres: 2 }], ['citizen', { gearbox: 2, engine: 2 }]] as const) {
    const m = car(id, parts), { gears, pace } = p.gearing(road, m); sets.add(gears); if (!('gearbox' in parts)) expect(gears).toBe(0);
    else for (const other of [-1, 0, 1] as const) { const t = paceOf(m.id, sound({ ...m, fit: { ...newFit(), tyres: 'road', gears: other } }), road, LEVELS.strong, true), own = paceOf(m.id, sound({ ...m, fit: { ...newFit(), tyres: 'road', gears } }), road, LEVELS.strong, true); expect(own - t, `${id} ${road.id} ${other}`).toBeLessThan(.08); }
    expect(pace[1]).toBeLessThan(pace[0]);
  }
  expect(sets.size).toBe(3);
}, 20000);

test('every car has a time, whatever is fitted to it: with gears it spins in, or a steering that pulls, or more power than it can hold', () => {
  const { p } = career('vesper'), strong = PRIVATE_CARS.map(id => { const m = readMotor({ id, year: lineOf(id).years[0], parts: { engine: 3, gearbox: 1 } })!; return { m, kw: rating(m) }; }).sort((a, b) => b.kw - a.kw).slice(0, 5).map(c => c.m);
  for (const m of [...strong, readMotor({ id: 'vesper', year: 1990 })!]) for (const road of [STRIPS[0]!, STRIPS[2]!]) {
    const { pace: [hold, best] } = p.gearing(road, m), worn = p.gearing(road, { ...m, ills: { steering: TROUBLE } }).pace; expect(best, `${road.id}: ${rating(m).toFixed(0)} kW/t`).toBeWithin(6, 40); expect(hold).toBeWithin(best, best + 6); expect(worn).toEqual([hold, best]);
  }
}, 30000);

test('the others know their best gears too, and whoever is really slower leaves first', () => {
  let boxed = 0, other = 0;
  for (const [i, signed] of ([{}, { l: 9, c: 9 }, { l: 9, c: 9, n: 9, i: 9 }] as Record<string, number>[]).entries()) for (let seed = 1; seed < 4; seed++) {
    const { p } = career('vesper', { parts: i ? FULL : {} }, seed); (p as unknown as { signed: Record<string, number> }).signed = signed; const { road, cls } = p.day!, lane = p.lane!, id = lane.foe.car, parts = trim(cls, id);
    const at = (gears: -1 | 0 | 1) => paceOf(id, sound({ id, parts, fit: { ...newFit(), tyres: 'road', gears } }), road, LEVELS.strong, true); expect(paceOf(id, lane.tuning, road, LEVELS.strong, true)).toBeCloseTo(lane.plan.best, 6);
    if (parts.gearbox) { boxed++; const all = ([-1, 0, 1] as const).map(at); expect(lane.plan.best, `${lane.foe.name}, ${id}, ${road.id}`).toBeLessThan(Math.min(...all) + .021); if (all[1]! > lane.plan.best + .021) other++; } const gap = lane.mine[1] - lane.plan.best; if (Math.abs(gap) > .05) expect(lane.wait).toBeCloseTo(gap, 6);
  }
  expect(boxed).toBeGreaterThan(3); expect(other).toBeGreaterThan(1);
  for (const [gap, wait] of [[.02, 0], [-.04, 0], [.07, .07], [-.07, -.07]] as const) expect(against(CLASSES[0]!, 1, [12.5, 12], 12 - gap, 3, 4).wait).toBeCloseTo(wait, 6); // nobody sets a clock for two hundredths, and then they do leave together
}, 30000);

test('a car holds its lane by itself only with something in it that does so: active steering or a lane assistant', () => {
  const held = (id: PrivateCar, year: number, more: object = {}) => holdOf(stripAids(aidsFor(readMotor({ id, year, ...more })!)));
  expect(held('biscuit', lineOf('biscuit').years[0])).toBe(false); expect(held('teatime', 2010)).toBe(false); // stability control alone only brakes
  expect(held('twostep', 2021)).toBe(true); expect(held('twostep', 2021, { set: { steer: 0, lane: 0 } })).toBe(false);
});

test('whoever goes out in the same race shares the place, on the board of the cup as well', () => {
  const round = [3, 1, 0, 2, -1, 4, 5, 6], at = (cup: 'strip' | 'climb', who: number) => standings(cup, { rounds: [round], won: 0 }).find(r => r.who === who)!;
  expect(round.map(who => at('strip', who).points)).toEqual([10, 7, 5, 5, 3, 3, 3, 3]); expect(round.map(who => at('climb', who).points)).toEqual([10, 7, 5, 4, 3, 2, 1, 0]);
  // one final and two semi-finals are more than one meeting won and two first races lost
  const season = standings('strip', { rounds: [[-1, 0, 1, 2, 3, 4, 5, 6], [5, 6, 4, 0, -1, 1, 2, 3], [3, 4, 1, 0, -1, 2, 5, 6]], won: 0 }); expect([season[0]!.who, season[0]!.points]).toEqual([0, 17]); expect(season.find(r => r.who < 0)!.points).toBe(16);
});

test('two windows: what one of them has paid for or driven, the other one reads before it does anything', () => {
  const { p, s } = career('vesper'), other = new Privateer(() => s, () => .4); p.save(); expect(other.look()).toBe(true); expect(other.enter('strip', 'l')).toBe(other.day!.road); const { money } = other;
  expect(p.enter('strip', 'l')).toBeNull(); expect(p.event?.kind).toBe('strip'); expect(p.money).toBe(money); // it had been paid already
  other.drive(); while (other.event) { other.finish(quick(other), quiet); other.drive(); } expect(p.drive()).toBeNull(); expect([p.week, p.money, p.event]).toEqual([other.week, other.money, null]); expect(p.cabinet.strip).toEqual(other.cabinet.strip!);
});

test('leaving the line costs clutch and rubber, even if somebody goes home on the way; standing there does not', () => {
  for (const [metres, clutch, tyres] of [[0, 0, 0], [150, .02, .012]] as const) { const { p } = career('vesper'); p.enter('strip', 'l'); p.drive(); expect(p.retire({ ...quiet, metres })).toBe(true); expect(p.event).toBeNull(); expect(p.motors[0]!.ills.clutch ?? 0).toBeCloseTo(clutch, 6); expect(p.motors[0]!.ills.tyres ?? 0).toBeCloseTo(tyres, 6); }
});

test('a meeting that stands in no calendar is not driven, and a garage with every prize in it comes back whole', () => {
  const { p, s } = career('vesper'); p.enter('strip', 'l'); p.drive(); p.finish(quick(p), quiet); expect(new Privateer(() => s, () => .4).event?.times).toHaveLength(1);
  const [key, text] = [...s.m].find(([, v]) => v.includes('"event"'))!, book = JSON.parse(text); book.week++; s.m.set(key, JSON.stringify(book)); const spoilt = new Privateer(() => s, () => .4); expect(spoilt.event).toBeNull(); expect(spoilt.motors).toHaveLength(1);
  p.week++; expect(p.lane).toBeNull(); s.m.clear(); expect(p.finish(run(9, { foul: 'soon' }), quiet)).toBeNull(); expect(p.cabinet.strip).toBeUndefined();
  const full = career('vesper'), all = ROOM + CLASSES.length + CUPS.length + 2; full.p.motors = Array.from({ length: all }, () => readMotor({ id: 'pip', year: 1983 })!); full.p.save(); expect(new Privateer(() => full.s, () => .4).motors).toHaveLength(all);
});

test('a surprise stays one: without the prize Mudwina brings a plain pickup', () => {
  for (let seed = 1, seen = 0; seen < 3; seed++) {
    const { p } = career('vesper', { parts: FULL }, seed); (p as unknown as { signed: Record<string, number> }).signed = { l: 9, c: 9, n: 9, i: 9 };
    for (let w = 0; w < 60 && seen < 3; w++, p.week++) if (p.day && p.lane!.foe.car === 'moonster') { seen++; expect(p.lane!.foe.livery.body).toBe('pickup'); }
  }
});

test('they do what they mean to do: everybody the seven bring is home when the book says so, over every distance', async () => {
  const strips = await Promise.all(STRIPS.map(async spec => { const stage = await generateStage(spec); return { stage, ground: createGround(stage) }; })), dt = 1 / 120;
  for (const [i, cls] of CLASSES.entries()) for (const [n, name] of RIVALS.entries()) {
    const car = SHEDS[name][cls.id][(i + n) % SHEDS[name][cls.id].length]!, { stage, ground } = strips[(i + n) % 3]!, tuning = sound({ id: car, parts: trim(cls, car), fit: road }), best = paceOf(car, tuning, stage.spec, LEVELS.strong, true);
    const { wait, ...plan } = against(cls, n % 3, [best + 1.4, best + 1], best, n, 3), foe = new StripFoe({ name, car } as never, stage, ground, plan, tuning), me = createVehicle(stage, ground, 'vesper').state;
    foe.lane.green = 1; for (let now = dt; !foe.lane.time && now < 120; now += dt) foe.step(dt, now, -1, me, 'vesper', 1300);
    expect(Math.abs(foe.lane.time - plan.time), `${name} in a ${car}, ${cls.name}`).toBeLessThan(.12); expect(foe.lane.soon || foe.lane.wide).toBe(false); expect(wait).toBeCloseTo(1, 5);
  }
}, 30000);

test('our own car on the real strip is as quick as the club has reckoned, and slower with what is broken', async () => {
  const stage = await generateStage(STRIPS[0]!), ground = createGround(stage), dt = 1 / 120;
  const drive = (m: NonNullable<ReturnType<typeof readMotor>>) => {
    const { p } = career('vesper'); p.motors = [m]; while (p.day?.road !== stage.spec) p.week++; const { mine } = p.lane!, car = createOwned(stage, ground, m, t => stripTuning(t, stage.spec)); car.setAids(stripAids(LEVELS.off));
    const race = new StripRace(stage, car, car.tuning, m.id, { strict: true, byHand: false }, null, 0, .5), events: SimEvent[] = []; for (let n = 0; !race.mine.time && n < 9000; n++) { race.step(dt, race.ace(), events); events.length = 0; } return [race.mine.time - mine[1], car.strain.ills.engine ?? 0] as const;
  };
  const { p } = career('vesper'), parts = { gearbox: 1, tyres: 2 }, m = (more: object = {}) => { const car = readMotor({ id: 'vesper', year: 1990, parts, fit: { ...newFit(), tyres: 'road' }, ...more })!; return { ...car, fit: { ...car.fit, gears: car.fit.gears || p.gearing(STRIPS[0]!, car).gears } }; };
  expect(Math.abs(drive(m())[0])).toBeLessThan(.06); expect(Math.abs(drive(m({ ills: { engine: .2, tyres: .2 } }))[0])).toBeLessThan(.06);
  expect(drive(m({ ills: { engine: .7 } }))[0]).toBeGreaterThan(.5); const wrong = p.gearing(STRIPS[0]!, m({ parts: FULL })).gears > 0 ? -1 : 1; for (const fit of [{ ...newFit(), tyres: 'gravel' }, { ...newFit(), tyres: 'road', gears: wrong }]) expect(drive(m({ parts: FULL, fit }))[0], JSON.stringify(fit)).toBeGreaterThan(.15);
  expect(CEILINGS.length).toBe(5); expect(rating(m())).toBeGreaterThan(100); expect(APART).toBeGreaterThan(5); expect(new Lane(createVehicle(stage, ground, 'vesper'), sound(m()), stage, 'vesper').geared).toBe(true); expect(straight).toBeFunction();
}, 30000);
