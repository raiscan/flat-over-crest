/** Motorbikes in the grown-up career: the hills, their cup, and what fits a machine with a saddle. */
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { voiceOf } from '../../src/audio/engine.ts';
import { Privateer, readMotor } from '../../src/game/privateer.ts';
import { HILLS, solo } from '../../src/shared/climb.ts';
import { climbName, climbOf, course, reverse } from '../../src/shared/privateer/calendar.ts';
import { PRIVATE_CARS, apart, forSale, lineOf, odd, rider, saddled } from '../../src/shared/privateer/cars.ts';
import { CLASSES, CUPS, STUCK, climbTable, downTable, height, reached, region } from '../../src/shared/privateer/events.ts';
import { STAGES } from '../../src/stage/stages.ts';
import { riders } from '../../src/shared/privateer/field.ts';
import { FULL, GROUP, GROUPS, fits, groupOf, lookOf, partPrice } from '../../src/shared/privateer/parts.ts';
import { newFit, withoutPart } from '../../src/shared/privateer/motor.ts';
import { CEILINGS, bargain, bench, kilowatts, rating, sound, type Build } from '../../src/sim/workshop.ts';
import { tuningFor } from '../../src/sim/tuning.ts';
import { parseGLB } from '../../src/gfx/glb.ts';
import { CAR_SPEC, isTruck } from '../../src/contracts.ts';

const nothing = { ills: {}, side: 1 as const, metres: 300, spilt: 0, blame: {} };
const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };
const career = (ride: string) => { const s = store(), p = new Privateer(() => s, () => 0.4); p.toggle(true); p.motors = [readMotor({ id: ride, year: lineOf(ride as 'conker').years[0] })!]; p.chosen = 0; p.money = 500; while (!p.climb) p.week++; return { p, s }; };

test('the hills take turns, every other weekend, and never a class that is not open yet', () => {
  for (let seed = 1; seed < 40; seed++) for (let open = 1; open <= 5; open++) {
    const met = Array.from({ length: 16 }, (_, w) => climbOf(seed, w + 1, open)), held = met.filter(c => c !== null);
    expect(held).toHaveLength(8); met.forEach((c, i) => { if (i) expect(!!c).toBe(!met[i - 1]); });
    expect(new Set(held.slice(0, 5).map(climbName)).size).toBe(HILLS.length + 1); // four up, one down
    for (const c of held) { expect(CLASSES.indexOf(c.cls)).toBeLessThan(open); expect(c.entry).toBeLessThan(c.prizes[0]!); }
  }
});

test('higher beats lower, over the top beats both, and there the clock decides', () => {
  const over = (time: number) => reached({ height: 80, time }), up = (m: number) => reached({ height: m, time: null });
  expect(over(20)).toBeLessThan(over(25)); expect(over(120)).toBeLessThan(up(79)); expect(up(60)).toBeLessThan(up(20)); expect(height(up(60))).toBe(60); expect(height(over(20))).toBeNull();
  for (const cls of CLASSES) for (const hill of HILLS) for (let seed = 0; seed < 50; seed++) {
    const rows = climbTable(cls, seed, hill, up(10)); expect(rows).toHaveLength(8); expect(new Set(rows.map(r => r.who)).size).toBe(8);
    for (const r of rows) { const m = height(r.time); if (m === null) expect(r.time).toBeWithin(5, 200); else expect(m).toBeWithin(1, hill.rise); }
  }
  // it gets harder from class to class
  const won = (i: number) => { let n = 0; for (let seed = 0; seed < 200; seed++) for (const hill of HILLS) n += Number(climbTable(CLASSES[i]!, seed, hill, over(hill.beat.billycan * 1.15))[0]!.who < 0); return n; };
  expect(won(0)).toBeGreaterThan(won(2)); expect(won(2)).toBeGreaterThan(won(4));
});

test('only a motorbike may enter: no car, no truck and nothing on four wheels', () => {
  for (const id of PRIVATE_CARS) { const { p } = career(id); expect([id, p.bar('climb', 'l')]).toEqual([id, solo(id) ? null : 'bike']); }
  // to everything else one may bring what one likes: twelve tons to a rallycross, if one is silly enough
  for (const id of PRIVATE_CARS.filter(apart)) { const { p } = career(id); while (!p.weekend().cross) p.week++; expect([id, p.bar('cross', 'l')]).toEqual([id, null]); expect([id, p.bar('sprint', 'l')]).toEqual([id, null]); }
  for (let seed = 1; seed < 30; seed++) { const r = riders(seed); expect(r).toHaveLength(7); expect(new Set(r).size).toBe(7); expect(r.every(id => solo(id))).toBe(true); }
});

test('down behind the cheese the place is the one from the road, and never a record for the climb', () => {
  for (let seed = 0; seed < 40; seed++) for (let place = 1; place <= 8; place++) for (const time of [9, 14.2, STUCK]) {
    const rows = downTable(seed, place, time), at = rows.findIndex(r => r.who < 0); expect(rows).toHaveLength(8); expect(new Set(rows.map(r => r.who)).size).toBe(8);
    expect(at + 1).toBe(time === STUCK ? 8 : place); rows.forEach((r, i) => { expect(r.time).toBeGreaterThan(4); if (i) expect(r.time).toBeGreaterThan(rows[i - 1]!.time); });
  }
  const { p } = career('conker'); while (!p.climb?.down) p.week++; expect(p.enter('climb', 'l')).toBeTruthy(); p.drive();
  const r = p.finish({ time: 12, place: 3, bumps: 0, jump: 0, speed: 0, flicks: 0 }, nothing)!; expect([r.down, r.rally!.place, r.name]).toEqual([true, 3, 'Hard Cheese downhill']); expect(p.marks['climb-cheese']).toBeUndefined(); expect(r.cup).toMatchObject({ cup: 'climb', place: expect.any(Number) });
});

test('round three goes the other way, and whoever has won gets the other road', () => {
  const back = new Set<string>(); for (const cup of CUPS) if (region(cup) && cup !== 'nose') for (const won of [0, 1]) back.add(course(STAGES, cup, { rounds: [[-1], [-1]], won }).id);
  expect([...back].sort()).toEqual(STAGES.map(s => reverse(s).id).sort());
});

test('a used Gale waits for the World class, and the arcade for both cups', () => {
  const { p } = career('conker'); expect(p.offered('gale')).toBe(true); expect(p.secondHand('gale')).toBe(false); expect(p.secondHand('pip')).toBe(true);
  for (let seed = 1; seed < 400; seed++) { p.seed = seed; (p as unknown as { print(n: number): void }).print(9e4); expect(p.ads.map(a => a.motor.id)).not.toContain('gale'); }
  for (const c of CLASSES.slice(0, 4)) (p as unknown as { signed: Record<string, number> }).signed[c.id] = 9; expect(p.secondHand('gale')).toBe(true);
  expect(p.arcade).toBe(false); p.best.w = 5; expect(p.arcade).toBe(false); p.cabinet.cross = { rounds: [], won: 0, best: 4 }; expect(p.arcade).toBe(true);
});

test('three wins bring the Tall Ladder home and a new bike with it, once', () => {
  const { p, s } = career('conker'); let given = 0;
  for (let n = 0; n < 6; n++) {
    while (!p.climb) p.week++; p.motors.forEach(m => { m.ills = {}; }); p.chosen = 0;
    const had = p.money, { entry, prizes } = p.climb; expect(p.enter('climb', 'l')).toBeTruthy(); p.drive();
    const r = p.finish({ time: 1, place: 1, bumps: 0, jump: 0, speed: 0, flicks: 0 }, nothing)!;
    expect(r.rally!.place).toBe(1); expect(p.money).toBeGreaterThanOrEqual(had - entry + prizes[0]!); expect(p.event).toBeNull(); if (r.gift) { given++; expect(solo(r.gift)).toBe(true); expect(n).toBe(2); }
  }
  expect(given).toBe(1); expect(p.motors).toHaveLength(2); expect(p.cabinet.climb!.won).toBe(2);
  const again = new Privateer(() => s, () => 0.4); expect(again.motors.map(m => m.id)).toEqual(p.motors.map(m => m.id)); expect(again.cabinet.climb).toEqual(p.cabinet.climb!); expect(again.gifts.has('climb')).toBe(true);
});

test('bikes and trucks are for sale, nothing from the shed is, and a saddle has no roll cage', () => {
  expect(PRIVATE_CARS.filter(odd)).toHaveLength(21); expect(forSale().filter(id => CAR_SPEC[id].shed)).toEqual([]);
  for (const id of PRIVATE_CARS.filter(saddled)) { expect(fits(id, 'cage')).toBe(false); expect(fits(id, 'engine')).toBe(true); const m = readMotor({ id, year: lineOf(id).years[0], parts: FULL })!; for (const g of GROUPS) expect([id, g, !!m.parts[g]]).toEqual([id, g, fits(id, g)]); }
});

test('a new bike weighs what it does in the normal game, the same rider gets onto each of them, and spanners take a twentieth off the bike alone', async () => {
  const cards = await Bun.file(new URL('../../art/bikes/machines.json', import.meta.url)).json() as Record<string, { kerb: number } | undefined>, quads: Record<string, number> = { candles: 173, bog: 390, six: 457 };
  const build = (id: Build['id'], parts = {}): Build => ({ id, parts, ills: {}, side: 1, fit: newFit() });
  for (const id of PRIVATE_CARS.filter(saddled)) {
    const alone = cards[id]?.kerb ?? quads[id]!, fresh = bench(build(id)).weight, bare = bench(build(id, FULL)).weight;
    expect([id, rider(id), lineOf(id).kg, fresh]).toEqual([id, 75, alone, tuningFor(id).chassis.mass]); expect(bare - 75, id).toBeCloseTo(alone * .95, 6);
  }
  expect([lineOf('tabby').kg, lineOf('mousetrap').kg, rider('vesper'), rider('daft')]).toEqual([214, 90, 0, 0]);
  // the class each of them belongs to as it is sold
  const sold = { conker: 0, teaspoon: 1, billycan: 1, mousetrap: 2, elbows: 2, bog: 2 } as Record<string, number>;
  for (const id of PRIVATE_CARS.filter(saddled)) expect([id, CEILINGS.findIndex(most => rating(build(id)) <= most)]).toEqual([id, sold[id] ?? 4]);
});

test('a new truck weighs what it does in the normal game and stays in the lowest class, and each of them has a turbo to cool and to turn up', () => {
  const build = (id: Build['id'], parts = {}): Build => ({ id, parts, ills: {}, side: 1, fit: newFit() }), trucks = PRIVATE_CARS.filter(isTruck); expect(trucks).toHaveLength(5);
  for (const id of trucks) {
    const { kg } = lineOf(id); if (id !== 'daft') /* is built up: below */ { expect([id, kg, bench(build(id)).weight]).toEqual([id, tuningFor(id).chassis.mass, kg]); expect(bench(build(id, FULL)).weight, id).toBeCloseTo(kg * .95, 6); for (const parts of [{}, FULL]) expect(rating(build(id, parts)), id).toBeLessThanOrEqual(CEILINGS[0]!); }
    for (const x of ['air', 'gate', 'controller'] as const) expect([id, x, bargain(readMotor({ id })!, x).need]).toEqual([id, x, '']);
    expect(groupOf(id, 'engine').steps.map(s => s.name)).not.toContain('Turbocharger');
  }
  // an old van has none before its second engine part
  for (const id of ['errand', 'cabbage'] as const) for (const [engine, need] of [[0, 'Fit a compressor first.'], [1, 'Fit a compressor first.'], [2, '']] as const) expect(bargain(readMotor({ id, parts: { engine } })!, 'air').need, id).toBe(need);
});

test('the Daft is sold as a van with one engine, and its parts make it the Daft and then the Dafter', () => {
  const build = (parts: Build['parts'] = {}): Build => ({ id: 'daft', parts, ills: {}, side: 1, fit: newFit() }), kw = kilowatts(tuningFor('daft')), { kg, tuned } = lineOf('daft');
  const row = (parts?: Build['parts']) => { const { weight, power } = bench(build(parts)); return [Math.round(weight), Math.round(power), CEILINGS.findIndex(most => rating(build(parts)) <= most)]; };
  expect(row()).toEqual([kg, 261, 0]); expect(row({ engine: 1 })).toEqual([11000, 374, 0]); expect(row({ engine: 2 })).toEqual([11000, 747, 0]);
  expect(row({ engine: 3 })).toEqual([11950, 1494, 2]); expect(row({ engine: 3, body: 1 })[2]).toBe(2); expect(row({ engine: 3, body: 2 })).toEqual([tuningFor('daft').chassis.mass, Math.round(kw), 2]); expect(row({ engine: 3, body: 3 })[2]).toBe(3); expect(row(FULL)).toEqual([tuningFor('dafter').chassis.mass, Math.round(kw), 3]);
  for (const [n, x] of tuned!.entries()) expect(Math.abs(bench(build({ engine: n + 1 })).power / x - 1)).toBeLessThan(.001);
  // the last of its horses come from the shelf with the extras
  expect(CEILINGS.findIndex(most => rating({ ...build(FULL), kit: { gate: 'gate', controller: 'controller' } }) <= most)).toBe(4);
  // one engine drives the back wheels, the second one those in front
  for (const engine of [0, 1, 2, 3]) { const { drive: d } = sound(build({ engine })); expect([engine, d.rearShare === 1, !!(d as { single?: boolean }).single]).toEqual([engine, engine < 3, engine < 3]); expect(voiceOf('daft', d)).toBe(engine < 3 ? 'single' : 'daft'); }
  for (const id of ['leek', 'grandad'] as const) expect(voiceOf(id, sound({ ...build(), id }).drive)).toBe(id);
  // with every part it drives like the Dafter in all but its power
  const all = sound(build(FULL)), real = tuningFor('dafter', undefined, true, true); expect({ ...all, drive: { ...all.drive, torque: 0 } } as object).toEqual({ ...real, drive: { ...real.drive, torque: 0 } }); expect(all.drive.torque).toEqual(tuningFor('daft').drive.torque);
  // what can be seen: the front engine with its chimney, the tail lift, and what has become of the van
  const nodes = (id: string) => { const raw = readFileSync(`assets/car/${id}/car.glb`); return parseGLB(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length) as ArrayBuffer).map(n => n.name); };
  expect(nodes('daft')).toContain('twin'); expect(nodes('daft')).toContain('lift'); expect(nodes('dafter')).toContain('twin'); expect(nodes('dafter')).not.toContain('lift');
  const seen = (parts: Build['parts']) => { const { as, bare } = lookOf('daft', parts); return [as, bare.includes('twin'), bare.includes('lift')]; };
  expect([seen({}), seen({ engine: 2, body: 1 }), seen({ engine: 3 }), seen({ engine: 3, body: 3 })]).toEqual([[undefined, true, false], [undefined, true, true], [undefined, false, false], ['dafter', false, true]]);
  // the van is cheap and its parts are not: together they cost what the finished one used to, 64000 with parts at their usual price
  const usual = GROUPS.reduce((sum, g) => sum + GROUP[g].steps.reduce((n, s) => n + s.price * (GROUP[g].flat ? 1 : 2.2), 0), 64000), now = GROUPS.reduce((sum, g) => sum + GROUP[g].steps.reduce((n, _, i) => n + partPrice('daft', g, i + 1), 0), lineOf('daft').price); expect(Math.abs(now / usual - 1)).toBeLessThan(.01);
});

test('a Daft from an old save keeps both its engines and its ABS, and a van bought since does not get a second one as a present', () => {
  const old = readMotor({ id: 'daft', year: 1988, parts: { engine: 1, body: 2 }, set: { abs: 3 } })!; expect([old.year, old.parts.engine, old.parts.body, old.fitted, old.set.abs]).toEqual([1987, 3, 2, ['abs'], 3]);
  expect(readMotor(JSON.parse(JSON.stringify(old)))).toEqual(old); expect(readMotor(JSON.parse(JSON.stringify(withoutPart(old, 'engine'))))!.parts.engine).toBe(2);
  const van = readMotor({ id: 'daft', year: 1987, parts: {} })!; expect([van.parts, van.fitted]).toEqual([{}, []]); expect(readMotor({ id: 'leek', year: 1995, parts: {} })!.parts).toEqual({});
});

test('a new bike or truck is as strong as in the normal game, and each engine part adds what its line says: most to an old engine, hardly any to a race engine', () => {
  const build = (id: Build['id'], engine = 0): Build => ({ id, parts: engine ? { engine } : {}, ills: {}, side: 1, fit: newFit() });
  for (const id of PRIVATE_CARS) {
    const { kw, tuned, mill, twoStroke } = lineOf(id); expect([id, !!tuned]).toEqual([id, saddled(id) || isTruck(id)]); if (!tuned || id === 'daft') { expect(mill).toBeUndefined(); continue; }
    const real = tuningFor(id).drive.torque; expect(Math.abs(kilowatts(tuningFor(id)) / kw - 1), id).toBeLessThan(.005);
    const got = [0, 1, 2, 3].map(n => bench(build(id, n)).power); for (const [n, x] of [kw, ...tuned].entries()) { expect(Math.abs(got[n]! / x - 1), `${id} ${n}`).toBeLessThan(.005); if (n) expect(got[n]!, id).toBeGreaterThan(got[n - 1]!); }
    expect(tuned[2] / kw - 1, id).toBeWithin(.02, mill === 'racer' ? .05 : isTruck(id) ? .61 : .36);
    for (const [i, x] of sound(build(id, 3)).drive.torque.entries()) expect(x, `${id} ${i}`).toBeGreaterThanOrEqual(real[i]! * .995); // no part takes pull away anywhere
    const words = groupOf(id, 'engine').steps.map(s => s.name + ' ' + s.line).join(' '); if (mill) expect(words, id).not.toMatch(/chip|injector/i); if (twoStroke || mill === 'racer') expect(words, id).not.toMatch(/cams?\b|valve/i); if (twoStroke && !mill) expect(words, id).toMatch(/ported cylinder/i);
  }
  // what has to be mixed with oil has no valves to work on
  expect(PRIVATE_CARS.filter(id => lineOf(id).twoStroke).sort()).toEqual(['conker', 'mousetrap', 'teaspoon', 'toaster']);
});
