import { expect, test } from 'bun:test';
import { ALL_CARS, CARS, CAR_SPEC, CIRCUITS, DUST, OPEN, RANDOM, TRUCKS, type CarId } from '../../src/contracts.ts';
import { carTimes } from '../../src/game/carmedals.ts';
import { knownMedals } from '../../src/game/medals.ts';
import { Records, kept } from '../../src/game/records.ts';
import { awardMedal } from '../../src/game/rules.ts';
import { DustRun } from '../../src/game/dust.ts';
import { CLASSES, OTHERS, PRIZES, all, classOf, dustTimes, goes, journey, letUp, mishap, ordinary, placeOf, standings } from '../../src/shared/dust.ts';
import { DUST_MEDALS, DUST_PACE } from '../../src/shared/dustpace.ts';
import { season } from '../../src/shared/rwc.ts';
import { MOTORBIKES } from '../../src/shared/shed.ts';
import { EVERY, MEASURED, STAGES, TRACKS, randomStage } from '../../src/stage/stages.ts';

/** Dust Run (docs/DUST-RUN.md): eight stages in a row, three classes, medals from journey to journey, and nothing is ever lost */
const shop = () => { const has = new Set<string>(), given: CarId[] = []; let coins = 0; return { given, get coins() { return coins; }, has: (t: string) => has.has(t), give: (car: CarId) => { given.push(car); has.add(`car:${car}`); }, earn: (n: number) => { coins += n; } }; };
const memory = () => { const kept = new Map<string, string>(); return { kept, removeItem: (k: string) => kept.delete(k), getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } }; };
const roads = journey(EVERY), gold = (i: number, car: CarId = 'vesper') => dustTimes(roads[i]!.id, car, false)!.gold;
const make = (purse = shop(), store = memory()) => ({ purse, store, run: new DustRun(EVERY, purse as never, () => store) });
/** all the way, every stage in so many times its gold */
const drive = (run: DustRun, car: CarId, k: number) => { expect(run.begin(car)).toBe(true); return roads.map((r, i) => run.finish(run.count, r, car, gold(i, car) * k, false)!); };

test('the eight stages in their order; no cup, no dice, no championship knows them', () => {
  expect(roads.map(r => r.place)).toEqual([...DUST]); expect(roads.length).toBe(8); for (const list of [OPEN, RANDOM, CIRCUITS]) for (const p of DUST) expect(list).not.toContain(p);
  for (const list of [STAGES, TRACKS, MEASURED, season(STAGES)]) expect(list.some(s => DUST.includes(s.place))).toBe(false); for (let i = 0; i < 400; i++) expect(DUST).not.toContain(randomStage('road ' + i).place);
  const km = roads.reduce((sum, r) => sum + r.length, 0) / 1000; expect(km).toBeGreaterThan(36); expect(km).toBeLessThan(46);
});

test('every machine that may go has times of its own on every stage, and the slow ones get longer', () => {
  expect(Object.keys(DUST_MEDALS)).toEqual(roads.map(r => r.id));
  for (const car of [...CARS, ...MOTORBIKES]) expect(goes(car)).toBe(!CAR_SPEC[car].soon);
  for (const car of [...CARS, ...MOTORBIKES, ...(TRUCKS as readonly CarId[])].filter(goes)) { for (const set of ['off', 'on'] as const) expect(DUST_PACE[set][car]?.length).toBe(8); for (const r of roads) { const t = dustTimes(r.id, car, false)!; expect(t.gold).toBeGreaterThan(30); expect(t.silver).toBeGreaterThan(t.gold * 1.1); expect(t.bronze).toBeGreaterThan(t.silver * 1.2); } }
  expect(gold(0, 'bull')).toBeGreaterThan(gold(0)); expect(goes('royal')).toBe(false); expect(goes('potato')).toBe(false); expect(classOf('vesper')).toBe('car'); for (const id of MOTORBIKES) expect(classOf(id)).toBe('bike');
});

/** Worked out with every way, but this yardstick does not fit there: on long flat-out stretches a slow machine gains nothing on the computer, which is flat out as well, and a quick one a lot, because the computer never plans for more than 114 mph. A comparison by top speed would be needed */
const FLAT_OUT = ['gorge-1', 'dunes-1', 'salt-1'];
// A known exception has to match the drive we watched even when it comes back inside the usual spread. The same time stands for both settings unless the second is given.
const UNUSUAL: Record<string, [why: string, off?: number, on?: number]> = {
  'moonster pass-1': ['its own best on the tar of the pass is hardly quicker than the computer (98 % of its pace), on the gravel of the château 88 %'],
  'daft ferry-1': ['measured before and after the new city with the same result; what is usual for it moved, for it gains more between wide walls than between containers (6.7 %)'],
  'longweekend storm-1': ['the rough fork saves a second and the last two kilometres cost it nearly as much again, with the brake on for 9 % of the drive against 3 % on the track', 190.41],
  'boilwash storm-1': ['on team parts even the rough fork saves less than a second, and it brakes for 26 % of the drive against 22 % on the track', 145.72],
  'kettle storm-1': ['a whistle every six seconds takes it from 79 to 98 km/h and saves nearly eight seconds in the fork alone', 204.59],
  'sidekick storm-1': ['with every push it reaches 141 km/h against 128 on the track, but the passenger cannot make up the full tenth allowed elsewhere', 150.24],
  'billycan storm-1': ['with the long gears it reaches 131 km/h against 121 on the track, and hardly touches the brake even on the rough way', 152.24],
  'toaster storm-1': ['the rough dirt line with the team gears wins at 138 km/h against 183 on the track. It holds back for the lamps on the straights', 136.05],
  'tabby storm-1': ['the dirt line limits it to 140 km/h against 171 on the track. The rough fork saves just over two seconds', 147.05],
  'carousel storm-1': ['on smooth dirt it reaches 138 km/h against 163 on the track. It gains half a second in the fork and four in the last two kilometres', 140.89],
  'teatime storm-1': ['with Real cars it takes the rough way at full throttle for 81 % of the drive against 56 % on the track. Without them it takes the smooth way', 137.20, 133.36],
  // These three now fall just inside 6 %. Keep checking their measured drives too.
  'elbows storm-1': ['the throttle is wide open 89 % of both drives, but with the long gears it gains 12 km/h and five seconds in the fork', 146.79],
  'lighthouse storm-1': ['with the long gears it reaches 166 km/h against 154 and gains nearly six seconds in the fork alone', 142.05],
  'flatpack storm-1': ['with Real cars the long gears give it 175 km/h against 160 and it spends half as long braking', 140.36, 135.20],
};
test('gold is as hard for every machine as for the others: against its own pace, and against what is usual on that stage for its class', () => {
  const stages = roads.map(r => r.id).filter(id => !FLAT_OUT.includes(id)), middle = (v: number[]) => { const q = [...v].sort((x, y) => x - y), n = q.length >> 1; return q.length % 2 ? q[n]! : (q[n - 1]! + q[n]!) / 2; }, odd: string[] = [], all: number[] = [];
  for (const real of [false, true]) for (const kind of [...CLASSES, 'fan'] as const) { // the three with a fan are given other times on purpose (FAN in tools/dust.ts): they are compared with each other
    const who = (Object.keys(DUST_PACE.off) as CarId[]).filter(id => (CAR_SPEC[id].fan ? 'fan' : classOf(id)) === kind), share = stages.map(s => who.map(id => { const t = dustTimes(s, id, real)!; return Math.log(t.gold / t.pace); })); let stage = stages.map(() => 0), own = who.map(() => 0);
    for (let n = 0; n < 20; n++) { stage = share.map(row => middle(row.map((v, i) => v - own[i]!))); own = who.map((_, i) => middle(share.map((row, s) => row[i]! - stage[s]!))); }
    who.forEach((id, i) => {
      const name = id + (real ? ' real' : '');
      if (Math.abs(own[i]!) > 0.08) odd.push(`${name} everywhere: ${(own[i]! * 100).toFixed(1)} %`);
      stages.forEach((s, n) => {
        const off = share[n]![i]! - own[i]! - stage[n]!, known = UNUSUAL[`${id} ${s}`], drive = real ? known?.[2] ?? known?.[1] : known?.[1]; all.push(Math.abs(off));
        if (!known && Math.abs(off) > 0.06) odd.push(`${name} ${s}: ${(off * 100).toFixed(1)} %`);
        if (drive !== undefined) {
          const gap = dustTimes(s, id, real)!.gold - drive * 1.02;
          if (Math.abs(gap) > 0.08) odd.push(`${name} ${s}: ${gap.toFixed(2)} s from the measured drive with 2 %`);
        }
      });
    });
  }
  console.log(`${all.length} golds on ${stages.length} stages, in the middle ${(middle(all) * 100).toFixed(1)} % away from what is usual, at most ${(Math.max(...all) * 100).toFixed(1)} %`); expect(odd).toEqual([]);
});

test('one goes on whatever the place; the stage just done may be driven again, and the better time counts', () => {
  const { run } = make(); expect(run.next).toBeNull(); expect(run.begin('royal')).toBe(false); expect(run.begin('vesper')).toBe(true); expect(run.begin('tarn')).toBe(false); expect(run.next).toBe(roads[0]!); expect(run.again).toBeNull();
  expect(run.finish(run.count, roads[1]!, 'vesper', 1, false)).toBeNull(); expect(run.finish(run.count, roads[0]!, 'tarn', 1, false)).toBeNull(); expect(run.finish(run.count + 1, roads[0]!, 'vesper', 1, false)).toBeNull(); // not its turn, not the car, another journey
  const slow = run.finish(run.count, roads[0]!, 'vesper', gold(0) * 9, false)!; expect(slow).toMatchObject({ stage: 1, class: 'car', medal: 0, place: 8, over: null, next: roads[1]! }); expect(run.next).toBe(roads[1]!); expect(run.again).toBe(roads[0]!);
  const better = run.finish(run.count, roads[0]!, 'vesper', gold(0) * 0.99, false)!; expect(better).toMatchObject({ medal: 3, best: 3, better: true, place: 1 }); expect(run.on!.runs).toEqual([{ time: gold(0) * 0.99, gold: gold(0), pace: dustTimes(roads[0]!.id, 'vesper', false)!.pace }]);
  run.finish(run.count, roads[0]!, 'vesper', gold(0) * 5, false); expect(run.on!.runs[0]!.time).toBeCloseTo(gold(0) * 0.99, 9); expect(run.marks.car[0]).toBe(3);
  run.finish(run.count, roads[1]!, 'vesper', gold(1) * 1.1, false); expect(run.finish(run.count, roads[0]!, 'vesper', 1, false)).toBeNull(); // once the next one is done there is no way back
});

test('a break after every stage: it is all there again after the page was closed, and in a second window', () => {
  const store = memory(), first = make(shop(), store).run; first.begin('tarn'); first.finish(first.count, roads[0]!, 'tarn', gold(0, 'tarn'), false); const again = make(shop(), store).run; expect(again.on).toEqual(first.on); expect(again.next).toBe(roads[1]!); expect(again.marks.car[0]).toBe(3);
  again.finish(again.count, roads[1]!, 'tarn', gold(1, 'tarn'), false); first.look(); expect(first.next).toBe(roads[2]!);
  for (const junk of ['null', '{}', 'x', '[]', '{"on":{"car":"royal","runs":[]}}', '{"on":{"car":"vesper","runs":[{"time":"a"}]},"marks":{"car":[9,-1,"x"]},"best":5}', '{"on":{"car":"vesper","runs":7},"count":-4}']) { const s = memory(); s.setItem('foc.v1.dust', junk); const { run } = make(shop(), s); run.begin('vesper'); expect(run.on!.runs).toEqual([]); expect(run.next).toBe(roads[0]!); for (const c of CLASSES) expect(run.marks[c].length).toBe(8); }
});

for (const [index, car, then] of [
  [6, 'settee', { gold: 124.22 * 1.362, pace: 154.98 * 1.171, time: 169 }],
  [5, 'settee', { gold: 131.23 * 1.328, pace: 168.35 * 1.101, time: 174 }],
] as const) test(`a new time to beat on ${roads[index]!.name} leaves an old gold alone, on the journey and on a single drive`, () => {
  const store = memory(), stage = roads[index]!;
  const { run } = make(shop(), store); run.begin(car); for (const road of roads.slice(0, index)) run.finish(run.count, road, car, 180, false);
  const saved = JSON.parse(store.getItem('foc.v1.dust')!); saved.on.runs.push(then); saved.marks.bike[index] = 3; store.setItem('foc.v1.dust', JSON.stringify(saved));
  const back = make(shop(), store).run, rows = back.rows(); expect(back.next).toBe(roads[index + 1]!); expect(back.on!.runs[index]).toEqual(then);
  expect(back.finish(back.count, stage, car, then.time + 1, false)).toMatchObject({ medal: 2, best: 3, better: false }); expect(back.rows()).toEqual(rows);
  expect(make(shop(), store).run.on!.runs[index]).toEqual(then);
  // Single drives on the eight have a stage record, outside the collection for each car.
  expect(knownMedals(stage)!.gold).toBe(gold(index)); expect(carTimes(stage, car, false)).toBeNull();
  const read = () => new Records(() => store as unknown as Storage), key = kept(stage.id, false);
  read().save(key, { best: then.time, splits: [], medal: 'gold' }, null);
  const best = then.time - 1, medal = awardMedal(best, dustTimes(stage.id, car, false)!); expect(medal).toBe('silver');
  read().save(key, { best, splits: [], medal }, null); expect(read().get(key)!.best).toBe(best);
  for (const real of [false, true]) expect(read().shown(stage.id, real)!.medal).toBe('gold');
});

test('all the way with gold: the trophy, its coins once, the sticker once, and the roads for single drives', () => {
  const { run, purse } = make(), out = drive(run, 'vesper', 0.98), last = out.at(-1)!; expect(out[0]!.over).toBeNull(); expect(last).toMatchObject({ over: 3, place: 1, sticker: true, roads: true, next: null }); expect(run.best.car).toBe(3); expect(run.roadsOpen).toBe(true); expect(purse.coins).toBe(25);
  expect(run.over).toBe(true); expect(run.next).toBeNull(); expect(run.finish(run.count, roads[7]!, 'vesper', gold(7) * 0.9, false)).toMatchObject({ over: 3, sticker: false, roads: false }); expect(purse.coins).toBe(25); expect(run.arrived.car).toBe(1);
  drive(run, 'tarn', 0.98); expect(purse.coins).toBe(25); expect(run.arrived.car).toBe(2);
});

test('whoever arrives last has the sticker and no trophy; and the next time the others let up', () => {
  const { run, purse } = make(), last = drive(run, 'vesper', 1.75).at(-1)!; expect(last).toMatchObject({ over: 0, sticker: true, roads: false, trucks: true /* bronze on all eight */ }); expect(run.roadsOpen).toBe(false); expect(purse.coins).toBe(0);
  const places = [last.place]; for (let i = 0; i < 6 && places.at(-1)! > 3; i++) places.push(drive(run, 'vesper', 1.75).at(-1)!.place); expect(places.at(-1)!).toBeLessThanOrEqual(3); expect(places.length).toBeLessThan(6);
  expect(letUp('car', 1, 0, [1], [{ gold: 1, pace: 1.1 }])).toBe(0);
});

test('a medal on all eight, all with bikes or all with cars, opens the trucks; a mixture does not. Without an ordinary truck the door stays shut', () => {
  const { run } = make(); drive(run, 'vesper', 1.1); expect(run.trucksEarned).toBe(true); expect(run.opens('truck')).toBe(ordinary().length > 0); expect(run.opens('car')).toBe(true); expect(run.opens('bike')).toBe(true);
  const mixed = make().run; mixed.marks = { car: [3, 3, 3, 3, 0, 0, 0, 0], bike: [0, 0, 0, 0, 3, 3, 3, 3], truck: Array(8).fill(0) as 0[] }; expect(mixed.trucksEarned).toBe(false); expect(ordinary()).not.toContain(PRIZES.truck as CarId);
  for (const id of TRUCKS as readonly CarId[]) expect(make().run.begin(id)).toBe(false);
});

test('gold on all eight brings the prize of the class if it exists, however many journeys it takes, and only gold does', () => {
  const { run, purse } = make(); drive(run, 'conker', 1.1); expect(all(run.marks.bike, 3)).toBe(false); const before = purse.given.length; drive(run, 'mousetrap', 0.98); expect(all(run.marks.bike, 3)).toBe(true); const there = (ALL_CARS as readonly string[]).includes(PRIZES.bike!); expect(purse.given.length - before).toBe(there ? 1 : 0);
  const cars = make(); drive(cars.run, 'vesper', 0.98); expect(cars.purse.given.filter(id => id === PRIZES.truck || id === PRIZES.bike)).toEqual([]);
});

test('the others: seven in every class with names of their own, the same ones for the same journey, and bad luck now and then', () => {
  expect(new Set(CLASSES.flatMap(c => OTHERS[c])).size).toBe(21); const marks = roads.map(r => dustTimes(r.id, 'vesper', false)!), g = marks.map(m => m.gold), a = standings('bike', 4, 0, g, marks); expect(a).toEqual(standings('bike', 4, 0, g, marks)); expect(a.length).toBe(8); expect(placeOf(a)).toBe(1); expect(standings('bike', 5, 0, g, marks)).not.toEqual(a);
  let n = 0; for (let no = 1; no <= 50; no++) for (let i = 0; i < 8; i++) { const bad = mishap(no, i); if (!bad) continue; n++; expect(bad.cost).toBeGreaterThan(15); expect(bad.cost).toBeLessThan(75); expect(bad.what.length).toBeLessThan(32); expect(OTHERS.car[bad.who]).toBeDefined(); } expect(n).toBeGreaterThan(150); expect(n).toBeLessThan(320);
  // a drive of gold wins, but not by minutes; whoever keeps to the track with all the help there is gets onto the box about every second time; bronze is none
  const place = (times: number[]) => { let sum = 0; for (let no = 1; no <= 40; no++) sum += placeOf(standings('car', no, 0, times, marks)); return sum / 40; }, helped = marks.map(m => m.pace * 1.06), ahead = Array.from({ length: 40 }, (_, no) => { const r = standings('car', no + 1, 0, g, marks); return r[1]!.time - r[0]!.time; });
  console.log(`average place: gold ${place(g)}, gold and a twentieth ${place(g.map(t => t * 1.05))}, all the help there is ${place(helped)}; with gold somebody wins by ${Math.min(...ahead).toFixed(0)} to ${Math.max(...ahead).toFixed(0)} s, mostly by ${[...ahead].sort((a, b) => a - b)[20]!.toFixed(0)}`); expect(place(g)).toBeLessThan(1.3); expect([...ahead].sort((a, b) => a - b)[20]!).toBeLessThan(90); /* once in a while the two quickest are stuck in the sand */ expect(Math.max(...ahead)).toBeLessThan(180); expect(place(helped)).toBeLessThan(3.6); expect(place(marks.map(m => m.pace * 1.6))).toBeGreaterThan(7);
});

test('what is a secret stays one: no page speaks of the prize for the bikes', async () => {
  for (const file of ['dust', 'cups', 'race', 'stages', 'menus', 'format']) { const text = await Bun.file(new URL(`../../src/ui/${file}.ts`, import.meta.url)).text(); expect(text.toLowerCase()).not.toContain('toaster'); }
});

test('starting again from nothing', () => { const { run } = make(); drive(run, 'vesper', 0.9); run.reset(); expect(run.on).toBeNull(); expect(run.roadsOpen).toBe(false); expect(run.marks.car.every(g => g === 0)).toBe(true); expect(run.arrived.car).toBe(0); });
