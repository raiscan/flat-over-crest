import { expect, test } from 'bun:test';
import { ALL_CARS, CAR_SPEC, CARS, DEALER_ONLY, GARAGE, HOUSE_CARS, SHED, Surface, TRUCKS, isTruck, type CarId, type SimEvent } from '../../src/contracts.ts';
import { CameraRig, newCamera } from '../../src/game/camera.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { Purse } from '../../src/game/purse.ts';
import { Ghost, Records, packGhost } from '../../src/game/records.ts';
import { Shed } from '../../src/game/shed.ts';
import { whole } from '../../src/game/showroom.ts';
import { proper } from '../../src/net/proper.ts';
import { CLASS } from '../../src/shared/career.ts';
import { PRICE, ROW, WON } from '../../src/shared/prizes.ts';
import { FOES } from '../../src/shared/foes.ts';
import { PRIVATE_CARS } from '../../src/shared/privateer/cars.ts';
import { mayEnter } from '../../src/shared/rwc.ts';
import { DEEDS, TRICK, hasTrick, inShed } from '../../src/shared/shed.ts';
import { AGAIN, BOIL } from '../../src/sim/trucks.ts';
import { createBot, createVehicle } from '../../src/sim/index.ts';
import type { Drive } from '../../src/sim/induction.ts';
import { kilowatts } from '../../src/sim/workshop.ts';
import { tuningFor } from '../../src/sim/tuning.ts';
import { STAGES } from '../../src/stage/index.ts';
import { dt, fixture, gas, winding } from '../sim/fixture.ts';

const tilt = (q: ArrayLike<number>) => Math.asin(2 * (q[0]! * q[1]! + q[3]! * q[2]!)) * 180 / Math.PI;
const store = () => { const kept = new Map<string, string>(); return { kept, getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } }; };

test('a truck is in no other list: no medal, no ghost number, no price and no career goes by it', () => {
  expect(ALL_CARS as readonly CarId[]).toEqual([...CARS, ...DEALER_ONLY, ...SHED, ...TRUCKS]); expect(HOUSE_CARS).toEqual([...CARS, ...SHED, ...TRUCKS]);
  for (const id of TRUCKS) {
    expect(isTruck(id)).toBe(true); for (const list of [CARS, DEALER_ONLY, SHED, PRIVATE_CARS, ROW] as readonly (readonly CarId[])[]) expect(list).not.toContain(id);
    expect(PRICE.has(`car:${id}`)).toBe(false); expect(WON.has(`car:${id}`)).toBe(true); expect(CLASS[id]).toBe(9); expect(mayEnter(id)).toBe(false);
    for (const n of [1, 2, 3] as const) expect(PRICE.has(`engine:${id}:${n}`)).toBe(false);
  }
  for (const foe of FOES) expect(isTruck(foe.car)).toBe(false);
});

test('while its race is not there nobody sees the Daft, buys it, wins it or borrows it', () => {
  expect(CAR_SPEC.daft.soon).toBe(true); expect(GARAGE).not.toContain('daft');
  const s = store(), p = new Purse(STAGES, () => 'gold', () => s); p.earn(1e6); expect(p.has('car:daft')).toBe(false); expect(p.buy('car:daft')).toBe(false); expect(p.has('car:daft')).toBe(false); expect(p.fresh).not.toContain('daft');
  const now = new Records(() => store() as unknown as Storage).settings(), lent = p.borrow(now); expect(p.has('car:daft')).toBe(false); expect(p.allowed({ ...lent, car: 'daft' }).car).toBe('vesper');
  const says = (car: string) => proper({ t: 'entry', entry: { car, livery: { ...CAR_SPEC.vesper.works, number: 7, wrap: 'none' }, metal: 0, tyres: 'team', horn: 'own', real: false } }); expect(says('vesper')).toBe(true); expect(says('daft')).toBe(false);
});

test('a test drive leaves nothing behind', () => {
  const s = store(), r = new Records(() => s as unknown as Storage), p = new Purse(STAGES, () => null, () => r.store), before = JSON.stringify([...s.kept]);
  const shed = new Shed(() => ({ ...s, removeItem: k => { s.kept.delete(k); } })); shed.trying = true; shed.open('all'); shed.used('royal'); shed.remember('tarn');
  r.trying = true; p.loan = 'daft'; expect(p.has('car:daft')).toBe(true); expect(p.allowed({ ...r.settings(), car: 'daft' }).car).toBe('daft');
  r.saveSettings({ ...r.settings(), car: 'daft' }); p.earn(50); r.save('glen-1', { best: 1, medal: 'gold', splits: [] }, 'x'); expect(JSON.stringify([...s.kept])).toBe(before);
});

test('settings from before the trucks get a row for them and keep the rest', () => {
  const s = store(), old = structuredClone(new Records(() => store() as unknown as Storage).settings()) as unknown as { car: string; cars: Record<string, { wrap: string }> };
  for (const id of TRUCKS) delete old.cars[id]; old.car = 'fubuki'; old.cars.fubuki!.wrap = 'stars'; s.kept.set('foc.v1.settings', JSON.stringify(old));
  const now = new Records(() => s as unknown as Storage).settings(); expect(now.car).toBe('fubuki'); expect(now.cars.fubuki.wrap).toBe('stars'); expect(now.cars.daft.paint).toEqual(CAR_SPEC.daft.works);
});

test('its figures: twelve tons, two thousand horsepower, 218 km/h', () => {
  const t = tuningFor('daft'), { drive: d } = t; expect(t.chassis.mass).toBe(12200); expect(kilowatts(t) / .7355).toBeWithin(1990, 2080);
  expect((d.torque.length - 1) * (d as Drive).step!).toBeGreaterThan(d.limit); expect(d.diesel).toBe(true);
  const f = fixture(Surface.Tarmac, undefined, undefined, 7000), v = createVehicle(f.stage, f.ground, 'daft'), c = v.state; let top = 0; v.place(0);
  while (c.s < 6500) { v.step(dt, gas(), []); top = Math.max(top, c.speed * 3.6); } expect(top).toBeWithin(213, 222); expect(c.gear).toBe(7);
});

test('it leans until one looks away, and stays on its wheels', () => {
  for (const [ground, kmh] of [[Surface.Gravel, 110], [Surface.Gravel, 150], [Surface.WetTarmac, 100], [Surface.Tarmac, 90]] as const) {
    const f = fixture(ground), v = createVehicle(f.stage, f.ground, 'daft'); v.place(0, 0, true, kmh / 3.6); let most = 0;
    for (let i = 0; i < 260; i++) { v.step(dt, gas(.5, i < 10 ? 0 : i < 60 ? 1 : i < 130 ? -1 : 0), []); most = Math.max(most, Math.abs(tilt(v.state.quat))); } // full lock to one side and then to the other
    expect(most).toBeWithin(5, 14);
  }
});

test('the computer drives it round a winding road, and everything stays finite', () => {
  for (const surface of [Surface.Gravel, Surface.Snow, Surface.Sand]) for (const skill of [.35, 1]) {
    const f = fixture(surface, (s: number) => 1.4 * Math.sin(s / 34), winding, 1500), v = createVehicle(f.stage, f.ground, 'daft'), bot = createBot(f.stage, skill, 'daft'), c = v.state, events: SimEvent[] = []; v.place(0); let t = 0;
    while (c.s < 1500 && t < 240) { v.step(dt, bot.control(c, dt), events); t += dt; expect(Number.isFinite(c.speed + c.pos[0] + c.quat[3])).toBe(true); }
    expect(c.s).toBeGreaterThanOrEqual(1500); expect(c.upsideDown).toBe(false);
  }
});

test('the cameras stand far enough back to see round it, and those of every other car where they always stood', () => {
  const f = fixture(), stand = (id: CarId, mode: 'chase' | 'far') => { const view = newCamera(), rig = new CameraRig(f.stage, f.ground, view), car = vehicleState(); rig.setCar(id); rig.cut(); rig.update(car, mode, false, 0, .02); return view.pos; };
  const [, up, back] = stand('daft', 'chase'); expect(up).toBeGreaterThan(CAR_SPEC.daft.size[1] + 1.8); expect(back).toBeGreaterThan(CAR_SPEC.daft.size[2] / 2 + 6); expect(stand('daft', 'far')[2]).toBeGreaterThan(back! + 3);
  const [, low, near] = stand('vesper', 'chase'); expect(low).toBeCloseTo(1.39 + .74, 1); expect(near).toBeCloseTo(4.35 + 1.35, 1); expect(whole('daft').top).toBeLessThan(6.6); // under the garage's ceiling
});

test('both kettles on: three seconds of push on a straight, upright, and then they have to boil again', () => {
  for (const [surface, kmh] of [[Surface.Gravel, 0], [Surface.Tarmac, 100], [Surface.Tarmac, 200], [Surface.Sand, 60]] as const) {
    const run = (press: boolean) => {
      const f = fixture(surface, (s: number) => .5 * Math.sin(s / 40), undefined, 6000), v = createVehicle(f.stage, f.ground, 'daft'), c = v.state, events: SimEvent[] = []; v.place(200, 0, true, kmh / 3.6); let lean = 0, hot = 0;
      for (let i = 0; i < 60 * 4; i++) { v.step(dt, { ...gas(), aero: press && i > 5 }, events); lean = Math.max(lean, Math.abs(tilt(c.quat))); if (c.shed![1] > .5) hot += dt; }
      return { speed: c.speed * 3.6, lean, hot, side: Math.abs(c.d), kettles: events.filter(e => e.type === 'trick' && e.what === 'kettle').length, ready: c.shed![0] };
    };
    const without = run(false), both = run(true); expect(without).toMatchObject({ hot: 0, kettles: 0, ready: 1 });
    expect(both.kettles).toBe(1); expect(both.hot).toBeWithin(BOIL - .1, BOIL + .1); expect(both.speed - without.speed).toBeWithin(12, 40); expect(both.lean).toBeLessThan(1); expect(both.side).toBeLessThan(.4); expect(both.ready).toBeWithin(3.5 / AGAIN, 4.5 / AGAIN);
  }
});

test('the kettles neither lay it on its side in a bend nor change a drive in which nobody touches them', () => {
  const lap = (press: boolean) => {
    const f = fixture(Surface.Tarmac, (s: number) => 1.4 * Math.sin(s / 34), winding, 1500), v = createVehicle(f.stage, f.ground, 'daft'), bot = createBot(f.stage, 1, 'daft'), c = v.state; v.place(0); let t = 0, lean = 0;
    while (c.s < 1500 && t < 200) { v.step(dt, { ...bot.control(c, dt), aero: press && t % 1 < .5 }, []); t += dt; lean = Math.max(lean, Math.abs(tilt(c.quat))); } return { t, lean, over: c.upsideDown };
  };
  const calm = lap(false), hot = lap(true); expect(hot.over).toBe(false); expect(hot.lean).toBeLessThan(calm.lean + 2); expect(hot.t).toBeLessThan(calm.t);
  for (const press of [false, true]) { const f = fixture(Surface.Tarmac), v = createVehicle(f.stage, f.ground, 'daft'); v.place(0, 0, true, 100 / 3.6); let lean = 0; for (let i = 0; i < 300; i++) { v.step(dt, { ...gas(.6, i > 10 ? 1 : 0), aero: press && i > 5 }, []); lean = Math.max(lean, Math.abs(tilt(v.state.quat))); } expect(lean).toBeLessThan(12); }
});

test('the button is that of the shed, and that is all they share', () => {
  expect(hasTrick('daft')).toBe(true); expect(inShed('daft')).toBe(false); expect(hasTrick('vesper')).toBe(false); expect(TRICK.daft).toMatchObject({ word: 'Kettles on', event: 'kettle' }); expect(Object.values(DEEDS)).not.toContain('daft');
  const book = new Shed(() => ({ ...store(), removeItem: () => {} })); book.open('all'); expect(book.event('daft', { type: 'trick', what: 'kettle', size: 1, pos: [0, 0, 0] }, 1)).toBeNull(); expect(new Purse(STAGES, () => null, () => store(), undefined, undefined, book).has('car:daft')).toBe(false);
});

test('a ghost knows that it was a truck', () => {
  const f = fixture(), tape = { duration: 4, sample: (t: number, out: ReturnType<typeof vehicleState>) => { Object.assign(out, vehicleState()); out.s = 10 * t; out.pos[2] = -10 * t; } };
  for (const id of ['daft', 'vesper', 'moonster'] as const) { const text = packGhost(tape as never, f.stage.road, f.stage.spec, id); expect(Ghost.carOf(text)).toBe(id); expect(Ghost.open(text, f.stage.road, f.stage.spec)!.pose.car).toBe(id); }
});
