import { expect, test } from 'bun:test';
import { ALL_CARS, BIKES, CAR_SPEC, CARS, DEALER_ONLY, DRAGSTERS, GARAGE, HOUSE_CARS, SHED, Surface, TRUCKS, isTruck, type CarId, type SimEvent } from '../../src/contracts.ts';
import { CameraRig, newCamera } from '../../src/game/camera.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { DustRun } from '../../src/game/dust.ts';
import { Purse } from '../../src/game/purse.ts';
import { Ghost, Records, packGhost } from '../../src/game/records.ts';
import { Shed } from '../../src/game/shed.ts';
import { whole } from '../../src/game/showroom.ts';
import { proper } from '../../src/net/proper.ts';
import { CLASS } from '../../src/shared/career.ts';
import { PRICE, ROW, TRUCK_ROW, WON, sold } from '../../src/shared/prizes.ts';
import { FOES } from '../../src/shared/foes.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { PRIVATE_CARS } from '../../src/shared/privateer/cars.ts';
import { instead, mayEnter, mayRace } from '../../src/shared/rwc.ts';
import { createBot, createVehicle } from '../../src/sim/index.ts';
import type { Drive } from '../../src/sim/induction.ts';
import { kilowatts } from '../../src/sim/workshop.ts';
import { tuningFor } from '../../src/sim/tuning.ts';
import { EVERY, STAGES, TRACKS } from '../../src/stage/index.ts';
import { dt, fixture, gas, winding } from '../sim/fixture.ts';

const tilt = (q: ArrayLike<number>) => Math.asin(2 * (q[0]! * q[1]! + q[3]! * q[2]!)) * 180 / Math.PI;
const store = () => { const kept = new Map<string, string>(); return { kept, getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } }; };

test('a truck is in no other list: no medal and no ghost number goes by it, and only the grown-up career sells it', () => {
  const split = SHED.indexOf('secondwind') + 1, first = SHED.slice(0, split), later = SHED.slice(split);
  expect(ALL_CARS as readonly CarId[]).toEqual([...CARS, ...DEALER_ONLY, ...first, ...BIKES, ...TRUCKS, ...later, ...DRAGSTERS]);
  expect(HOUSE_CARS).toEqual([...CARS, ...BIKES, ...first, ...TRUCKS, ...later]);
  for (const id of TRUCKS) {
    expect(isTruck(id)).toBe(true); for (const list of [CARS, DEALER_ONLY, SHED, ROW] as readonly (readonly CarId[])[]) expect(list).not.toContain(id); expect(PRIVATE_CARS as readonly CarId[]).toContain(id);
    expect(WON.has(`car:${id}`)).toBe(true); expect(sold(id)).toBe(false); expect(CLASS[id]).toBe(9); expect(mayEnter(id)).toBe(false);
    for (const n of [1, 2, 3] as const) expect(PRICE.has(`engine:${id}:${n}`)).toBe(false);
  }
  for (const foe of FOES) expect(isTruck(foe.car)).toBe(false);
});

/** somebody with a million coins, and how far they are in Dust Run */
const player = (things: string[] = [], coins = 1e6) => { const s = store(); s.kept.set('foc.v1.purse', JSON.stringify({ coins, cups: {}, things, fresh: [] })); const p = new Purse(STAGES, () => null, () => s); return { s, p, run: new DustRun(EVERY, p, () => s) }; };
const BOUGHT = ['leek', 'millepiedi', 'kitchensink'] as const;

for (const id of TRUCKS) test(`nobody sees ${CAR_SPEC[id].name} before Dust Run, buys it or borrows it`, () => {
  expect(CAR_SPEC[id].soon).toBeUndefined(); expect(GARAGE).not.toContain(id); const it = `car:${id}` as const, { p, run } = player();
  const unseen = () => { expect(p.offers(id)).toBe(false); expect(p.buy(it)).toBe(false); expect(p.has(it)).toBe(false); expect(p.coins).toBe(1e6); expect(p.fresh).not.toContain(id); }; unseen(); expect(run.opens('truck')).toBe(false); expect(run.begin(id)).toBe(false);
  const now = new Records(() => store() as unknown as Storage).settings(), lent = p.borrow(now); unseen(); expect(p.allowed({ ...lent, car: id }).car).toBe('vesper'); p.handBack(now, true);
  const says = (car: string) => proper({ t: 'entry', entry: { car, livery: { ...CAR_SPEC.vesper.works, number: 7, wrap: 'none' }, metal: 0, tyres: 'team', horn: 'own', real: false } }); expect(says(id)).toBe(true); // whoever has one brings it to the race of two
});

test('a medal on all eight stages brings Grandad alone, and from then on three more have a price, the weakest first', () => {
  expect(TRUCK_ROW).toEqual(['grandad', 'leek', 'millepiedi', 'kitchensink', 'daft']); expect([...TRUCK_ROW].sort()).toEqual([...TRUCKS].sort()); expect(TRUCK_ROW.map(id => PRICE.get(`car:${id}`) ?? 0)).toEqual([0, 20, 30, 35, 0]);
  const power = BOUGHT.map(id => kilowatts(tuningFor(id))); expect(power).toEqual([...power].sort((a, b) => a - b));
  for (const c of ['car', 'bike'] as const) {
    const { p, run } = player(); run.marks[c].fill(1); run.prize(); expect(TRUCKS.filter(id => p.owns(`car:${id}`))).toEqual(['grandad']); expect(p.fresh).toEqual(['grandad']); expect(run.opens('truck')).toBe(true); expect(run.begin('grandad')).toBe(true);
    expect(TRUCK_ROW.filter(id => p.offers(id))).toEqual([...BOUGHT]); expect(p.buy('car:daft')).toBe(false);
    for (const n of [1, 2, 3] as const) for (const id of TRUCKS) expect(p.buy(`engine:${id}:${n}`)).toBe(false);
  }
});

test('a truck goes on every rally road and on no circuit, whatever has been won', () => {
  for (const id of TRUCKS) for (const doors of [{ rwc: false, rxwc: false }, { rwc: true, rxwc: true }]) { for (const spec of EVERY.filter(s => !TRACKS.some(t => t.id === s.id))) expect(mayRace(id, spec, doors), spec.id).toBe(true); for (const spec of TRACKS) expect(mayRace(id, spec, doors), spec.id).toBe(false); }
  expect(instead('grandad', STAGES[0]!, { rwc: false, rxwc: false })).toBe('grandad'); expect(instead('grandad', TRACKS[0]!, { rwc: false, rxwc: false })).toBe('biscuit');
});

test('a truck is paid for once, stays, and is neither lent nor sold at the table of two', () => {
  const { s, p, run } = player([], 49); run.marks.bike.fill(1); run.prize(); const now = new Records(() => store() as unknown as Storage).settings();
  p.borrow(now); expect(p.has('car:grandad')).toBe(true); for (const id of BOUGHT) { expect(p.has(`car:${id}`)).toBe(false); expect(p.offers(id)).toBe(false); expect(p.buy(`car:${id}`)).toBe(false); } expect(p.coins).toBe(49); p.handBack(now, true);
  expect(p.buy('car:millepiedi')).toBe(true); expect(p.coins).toBe(19); expect(p.buy('car:millepiedi')).toBe(true); expect(p.coins).toBe(19); expect(p.offers('millepiedi')).toBe(false); expect(p.buy('car:leek')).toBe(false); expect(p.offers('leek')).toBe(true); /* one coin is missing */ expect(p.fresh).not.toContain('millepiedi');
  const later = new Purse(STAGES, () => null, () => s); expect(later.owns('car:millepiedi')).toBe(true); expect(later.allowed({ ...now, car: 'millepiedi' }).car).toBe('millepiedi'); expect(later.allowed({ ...now, car: 'leek' }).car).toBe('vesper');
});

test('whoever had the trucks before they had a price keeps them, with every coin', () => {
  const four = ['leek', 'grandad', 'millepiedi', 'kitchensink'] as const, s = store(); // as the game of 28 December 2026 left it
  s.kept.set('foc.v1.purse', JSON.stringify({ coins: 12, cups: {}, things: ['horn:cow', ...four.map(id => `car:${id}`)], fresh: ['kitchensink'], given: 2026 })); s.kept.set('foc.v1.dust', JSON.stringify({ count: 1, marks: { car: Array(8).fill(3), bike: Array(8).fill(0), truck: Array(8).fill(0) }, best: { car: 3 }, on: null }));
  const p = new Purse(STAGES, () => null, () => s), run = new DustRun(EVERY, p, () => s), now = new Records(() => store() as unknown as Storage).settings();
  for (const id of four) { expect(p.owns(`car:${id}`)).toBe(true); expect(p.offers(id)).toBe(false); expect(p.allowed({ ...now, car: id }).car).toBe(id); expect(run.begin(id)).toBe(true); run.giveUp(); } expect(p.coins).toBe(12); expect(p.fresh).toEqual(['kitchensink']); expect(p.owns('car:daft')).toBe(false);
  run.marks.truck.fill(3); run.prize(); expect(p.owns('car:daft')).toBe(true); expect(p.coins).toBe(12);
});

test('one motorbike is nobody’s: not for sale, not to borrow, not a word about it, until it is given', async () => {
  const id = 'toaster', thing = `car:${id}` as const; expect(WON.has(thing)).toBe(true); expect(PRICE.has(thing)).toBe(false); for (const n of [1, 2, 3] as const) expect(PRICE.has(`engine:${id}:${n}`)).toBe(false); expect(sold(id)).toBe(false); expect(mayEnter(id)).toBe(false);
  const s = store(), p = new Purse(STAGES, () => 'gold', () => s), now = new Records(() => store() as unknown as Storage).settings(); p.earn(1e6);
  expect(p.buy(thing)).toBe(false); expect(p.has(thing)).toBe(false); expect(p.fresh).not.toContain(id); expect(p.allowed({ ...now, car: id }).car).toBe('vesper');
  const lent = p.borrow(now); expect(p.has('car:billycan')).toBe(true); expect(p.has(thing)).toBe(false); expect(p.allowed({ ...lent, car: id }).car).toBe('vesper'); p.handBack(now, true); // the table of two
  const home = `${import.meta.dir}/../../`, silent = [...new Bun.Glob('src/ui/**/*.ts').scanSync(home)].filter(f => !f.endsWith('scales.ts') /* the year of every vehicle */); expect(silent.length).toBeGreaterThan(20);
  for (const file of [...silent, 'README.md', 'docs/SHED.md']) expect((await Bun.file(home + file).text()).toLowerCase()).not.toContain(id);
  p.give(id); for (const q of [p, new Purse(STAGES, () => null, () => s)]) { expect(q.fresh).toContain(id); expect(q.owns(thing)).toBe(true); expect(q.allowed({ ...now, car: id }).car).toBe(id); }
});

for (const id of TRUCKS) test(`a test drive in ${CAR_SPEC[id].name} leaves nothing behind`, () => {
  const s = store(), r = new Records(() => s as unknown as Storage), p = new Purse(STAGES, () => null, () => r.store), before = JSON.stringify([...s.kept]);
  const shed = new Shed(() => ({ ...s, removeItem: k => { s.kept.delete(k); } })); shed.trying = true; shed.open('all'); shed.used('royal'); shed.remember('tarn');
  r.trying = true; p.loan = id; expect(p.has(`car:${id}`)).toBe(true); expect(p.allowed({ ...r.settings(), car: id }).car).toBe(id);
  r.saveSettings({ ...r.settings(), car: id }); p.earn(50); r.save('glen-1', { best: 1, medal: 'gold', splits: [] }, 'x'); expect(JSON.stringify([...s.kept])).toBe(before);
});

test('settings from before the trucks get a row for them and keep the rest', () => {
  const s = store(), old = structuredClone(new Records(() => store() as unknown as Storage).settings()) as unknown as { car: string; cars: Record<string, { wrap: string }> };
  for (const id of TRUCKS) delete old.cars[id]; old.car = 'fubuki'; old.cars.fubuki!.wrap = 'stars'; s.kept.set('foc.v1.settings', JSON.stringify(old));
  const now = new Records(() => s as unknown as Storage).settings(); expect(now.car).toBe('fubuki'); expect(now.cars.fubuki.wrap).toBe('stars'); for (const id of TRUCKS) expect(now.cars[id].paint).toEqual(CAR_SPEC[id].works);
});

test('the Daft: ten and a half tons, two thousand horsepower, 60 mph in about four and a half seconds, 100 in about ten, and the pressure stays up through the gears', () => {
  const t = tuningFor('daft'), { drive: d } = t; expect(t.chassis.mass).toBe(10500); expect(kilowatts(t) / .7355).toBeWithin(1990, 2080);
  expect((d.torque.length - 1) * (d as Drive).step!).toBeGreaterThan(d.limit); expect(d.diesel).toBe(true);
  const f = fixture(Surface.Tarmac, undefined, undefined, 7000), v = createVehicle(f.stage, f.ground, 'daft'), c = v.state; let top = 0, time = 0, sixty = 0, hundred = 0, least = 1; v.place(0);
  while (c.s < 6500) { v.step(dt, gas(), []); time += dt; const mph = c.speed * 2.23694; if (mph < 60) sixty = time; if (mph < 100) hundred = time; if (time > 4) least = Math.min(least, c.boost); top = Math.max(top, mph); }
  expect(sixty).toBeWithin(4.2, 4.9); expect(hundred).toBeWithin(9.5, 11); expect(least).toBeGreaterThan(0.9); expect(top).toBeWithin(178, 190); expect(c.gear).toBe(6);
});

// The four ordinary ones: tons, horsepower, km/h, gears. None of them has more than a third of what the Daft has for every kilogram.
for (const [id, tons, hp, kmh, gears] of [['leek', 6.4, 307, 138, 6], ['grandad', 7.6, 367, 139, 6], ['millepiedi', 9.6, 448, 154, 8], ['kitchensink', 10, 481, 138, 7]] as const) test(`${CAR_SPEC[id].name}: ${tons} tons, ${hp} horsepower, ${kmh} km/h`, () => {
  const t = tuningFor(id), { drive: d } = t, daft = tuningFor('daft'); expect(t.chassis.mass).toBe(tons * 1000); expect(kilowatts(t) / .7355).toBeWithin(hp - 12, hp + 12); expect(kilowatts(t) / t.chassis.mass).toBeLessThan(kilowatts(daft) / daft.chassis.mass / 2.9);
  expect((d.torque.length - 1) * (d as Drive).step!).toBeGreaterThan(d.limit); expect(d.diesel).toBe(true); expect(d.limit).toBe(CAR_SPEC[id].limit);
  for (let i = 2; i < d.speeds.length; i++) expect(d.shiftUp * d.speeds[i - 1]! / d.speeds[i]!, `after changing up into gear ${i} it does not change down again`).toBeGreaterThan(d.shiftDown + 60);
  const f = fixture(Surface.Tarmac, undefined, undefined, 7000), v = createVehicle(f.stage, f.ground, id), c = v.state; let top = 0; v.place(0);
  while (c.s < 6500) { v.step(dt, gas(), []); top = Math.max(top, c.speed * 3.6); } expect(top).toBeWithin(kmh - 4, kmh + 4); expect(c.gear).toBe(gears);
});

for (const id of TRUCKS) test(`${CAR_SPEC[id].name} leans until one looks away, and stays on its wheels`, () => {
  for (const [ground, kmh] of [[Surface.Gravel, 110], [Surface.Gravel, 150], [Surface.WetTarmac, 100], [Surface.Tarmac, 90]] as const) {
    const f = fixture(ground), v = createVehicle(f.stage, f.ground, id); v.place(0, 0, true, kmh / 3.6); let most = 0;
    for (let i = 0; i < 260; i++) { v.step(dt, gas(.5, i < 10 ? 0 : i < 60 ? 1 : i < 130 ? -1 : 0), []); most = Math.max(most, Math.abs(tilt(v.state.quat))); } // full lock to one side and then to the other
    expect(most).toBeWithin(5, 14);
  }
});

for (const id of TRUCKS) test(`whoever has full help cannot throw ${CAR_SPEC[id].name} over${id === 'daft' ? '' : ', and nobody else can either'}`, () => {
  for (const level of id === 'daft' ? ['full'] as const : ['off', 'medium', 'strong', 'extra', 'full'] as const) for (const kmh of id === 'daft' ? [60, 90, 120, 200, 275] : [60, 90, 120]) for (const steer of [(i: number) => i < 10 ? 0 : i < 90 ? 1 : i < 200 ? -1 : 0, (i: number) => i < 10 || i > 300 ? 0 : Math.floor(i / 70) % 2 ? 1 : -1]) {
    const f = fixture(Surface.Tarmac), v = createVehicle(f.stage, f.ground, id); v.setAids(LEVELS[level]); v.place(0, 0, true, kmh / 3.6); let most = 0;
    for (let i = 0; i < 360; i++) { v.step(dt, gas(.5, steer(i)), []); most = Math.max(most, Math.abs(tilt(v.state.quat))); } expect(most, `${level} ${kmh}`).toBeLessThan(25);
  }
});

for (const id of TRUCKS) test(`the computer drives ${CAR_SPEC[id].name} round a winding road, and everything stays finite`, () => {
  for (const surface of [Surface.Gravel, Surface.Snow, Surface.Sand]) for (const skill of [.35, 1]) {
    const f = fixture(surface, (s: number) => 1.4 * Math.sin(s / 34), winding, 1500), v = createVehicle(f.stage, f.ground, id), bot = createBot(f.stage, skill, id), c = v.state, events: SimEvent[] = []; v.place(0); let t = 0;
    while (c.s < 1500 && t < 240) { v.step(dt, bot.control(c, dt), events); t += dt; expect(Number.isFinite(c.speed + c.pos[0] + c.quat[3])).toBe(true); }
    expect(c.s).toBeGreaterThanOrEqual(1500); expect(c.upsideDown).toBe(false);
  }
});

test('the cameras stand far enough back to see round it, and those of every other car where they always stood', () => {
  const f = fixture(), stand = (id: CarId, mode: 'chase' | 'far') => { const view = newCamera(), rig = new CameraRig(f.stage, f.ground, view), car = vehicleState(); rig.setCar(id); rig.cut(); rig.update(car, mode, false, 0, .02); return view.pos; };
  for (const id of TRUCKS) { const [, up, back] = stand(id, 'chase'); expect(up).toBeGreaterThan(CAR_SPEC[id].size[1] + 1.8); expect(back).toBeGreaterThan(CAR_SPEC[id].size[2] / 2 + 6); expect(stand(id, 'far')[2]).toBeGreaterThan(back! + (id === 'daft' ? 3 : 2.5)); }
  const [, low, near] = stand('vesper', 'chase'); expect(low).toBeCloseTo(1.39 + .74, 1); expect(near).toBeCloseTo(4.35 + 1.35, 1); for (const id of TRUCKS) expect(whole(id).top).toBeLessThan(6.6); // under the garage's ceiling
});

test('a ghost knows that it was a truck', () => {
  const f = fixture(), tape = { duration: 4, sample: (t: number, out: ReturnType<typeof vehicleState>) => { Object.assign(out, vehicleState()); out.s = 10 * t; out.pos[2] = -10 * t; } };
  for (const id of [...TRUCKS, 'vesper', 'moonster'] as const) { const text = packGhost(tape as never, f.stage.road, f.stage.spec, id); expect(Ghost.carOf(text)).toBe(id); expect(Ghost.open(text, f.stage.road, f.stage.spec)!.pose.car).toBe(id); }
});

test('the order of the trucks is what their ghosts go by: a new one goes to the end', () => { expect(TRUCKS.slice(0, 5)).toEqual(['daft', 'leek', 'grandad', 'millepiedi', 'kitchensink']); });
