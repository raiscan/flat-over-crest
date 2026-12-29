import { expect, test } from 'bun:test';
import { CameraRig, DRIVE_CAMERAS, newCamera } from '../../src/game/camera.ts';
import { HillBook, Round, crowd, higher, ribbon, type Mark } from '../../src/game/climb.ts';
import { RunTape, vehicleState } from '../../src/game/pose.ts';
import { Ghost, packGhost } from '../../src/game/records.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { HILLS, landing, room, shelf, slide, solo } from '../../src/shared/climb.ts';
import { HillBike } from '../../src/sim/climb.ts';
import { trial } from '../../tools/climb.ts';
import { gas } from '../sim/fixture.ts';
import { createGround, generateStage } from '../../src/stage/index.ts';

test('one saddle, two wheels', () => {
  expect(solo('conker')).toBe(true); expect(solo('puddle')).toBe(true); expect(solo('secondwind')).toBe(true);
  expect(solo('vesper')).toBe(false); expect(solo('piggyback')).toBe(false);
  expect(solo('toString')).toBe(false);
});

test('see the crest from the start and look up the bank from every seat', async () => {
  for (const hill of HILLS) {
    const stage = await generateStage(hill), ground = createGround(stage);
    const bike = new HillBike(stage, ground, 'conker'), camera = newCamera(), rig = new CameraRig(stage, ground, camera);
    rig.setCar(bike.id);
    const look = (s: number, mode: typeof DRIVE_CAMERAS[number]) => {
      bike.place(s); rig.cut(); rig.update(bike.state, mode, false, 0, 1 / 60);
      const [x, y, z] = camera.pos;
      expect(y).toBeGreaterThan(ground.height(x, z) + .1);
      return -Math.asin(camera.back[1]);
    };
    const up = look(0, 'chase');
    expect(up).toBeGreaterThan(.12);
    expect(up + camera.fov / 2).toBeGreaterThan(Math.atan2(hill.rise, hill.length));
    for (const view of DRIVE_CAMERAS) expect(look(.65 * hill.length, view), view).toBeGreaterThan(view === 'far' || view === 'chase' ? .1 : .35);
    look(.65 * hill.length, 'chase');
    // On the ledge the left side is a cliff face. Stand out over the drop instead.
    expect(camera.up[1]).toBeGreaterThan(.96);
    expect(camera.pos[0] * (hill.hill === 'rock' ? 1 : -1)).toBeGreaterThan(2.7);
    bike.state.shed![1] = 4.5; bike.state.shed![2] = bike.state.pos[0]; bike.state.shed![3] = bike.state.pos[2]; rig.cut(); rig.update(bike.state, 'chase', false, 0, 1 / 60);
    expect(camera.back[1]).toBeGreaterThan(.6); expect(camera.back[2]).toBeLessThan(-.35);
  }
});

test('a replay sees over the last lip and the helicopter follows a wide line', async () => {
  const stage = await generateStage(HILLS[0]), ground = createGround(stage);
  const bike = new HillBike(stage, ground, 'conker'), camera = newCamera(), rig = new CameraRig(stage, ground, camera);
  rig.setCar(bike.id);
  for (const view of ['replay', 'helicopter'] as const) {
    rig.cut();
    let least = 100, far = 0;
    trial(bike, 'exact', 'medium', 0, 0, () => {
      const car = bike.state;
      rig.update(car, view, false, 0, 1 / 20);
      const [x, y, z] = camera.pos;
      far = Math.max(far, Math.abs(x - car.pos[0]));
      for (let j = 0; j < 48; j++) {
        const f = j / 48;
        const h = ground.height(x + f * (car.pos[0] - x), z + f * (car.pos[2] - z));
        least = Math.min(least, y + f * (car.pos[1] + 1 - y) - h);
      }
    });
    expect(bike.end).toBe('top');
    expect(least, view).toBeGreaterThan(0);
    if (view === 'helicopter') expect(far).toBeLessThan(12);
  }
});

test('seeking straight to a tumble keeps both the rider and the bike this side of the dune', async () => {
  const stage = await generateStage(HILLS[0]), ground = createGround(stage);
  const bike = new HillBike(stage, ground, 'conker'), camera = newCamera(), rig = new CameraRig(stage, ground, camera);
  const car = bike.state, hands = gas();
  rig.setCar(bike.id);
  trial(bike, 'wide', 'off');
  expect(bike.end).toBe('back');
  for (let i = 0; i < 12; i++) {
    bike.step(.1, hands, []); rig.cut(); rig.update(car, 'replay', false, 0, 0);
    const [x, y, z] = camera.pos, [, t, left, at] = car.shed!;
    const rx = landing('sand', left, at, t), rz = slide(at, t);
    for (const [px, py, pz] of [[car.pos[0], car.pos[1] + .25, car.pos[2]], [rx, ground.height(rx, rz) + .9, rz]]) {
      let clear = 10;
      for (let j = 1; j < 60; j++) {
        const u = j / 60;
        clear = Math.min(clear, y + u * (py - y) - ground.height(x + u * (px - x), z + u * (pz - z)));
      }
      expect(clear).toBeGreaterThan(0);
    }
  }
});

const hill = HILLS[0];
const mark: Mark = { bike: 'conker', x: 3, s: 63, height: hill.bronze, time: null };
const top: Mark = { ...mark, height: hill.rise, s: hill.length, time: 23 };

test('the last ledge on The Cheese Grater counts all the way to its left edge', async () => {
  const hill = HILLS.find(h => h.hill === 'rock')!, stage = await generateStage(hill);
  const bike = new HillBike(stage, createGround(stage), 'carryon');
  const s = hill.length - .1, x = shelf(s) - room(s) + .1;
  expect(x).toBeLessThan(-hill.width - 1);
  bike.place(s + bike.tuning.chassis.wheelbase / 2, x, true, 6);
  bike.step(.05, gas(), []);
  expect(bike.end).toBe('top');
  const run = new Round().finish(bike);
  expect(run.x).toBeCloseTo(x);
  const disk = new Map<string, string>(), store = () => ({
    getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => { disk.set(k, v); }, removeItem: (k: string) => { disk.delete(k); },
  });
  expect(new HillBook(store).keep(hill, run, () => null)).toBeTrue();
  expect(new HillBook(store).best(hill)?.x).toBeCloseTo(x);
});

test('height wins until somebody goes over, then time wins', () => {
  expect(ribbon(hill, mark)).toBe('bronze'); expect(ribbon(hill, { ...mark, height: hill.silver })).toBe('silver'); expect(ribbon(hill, top)).toBe('gold');
  expect(higher({ ...mark, height: hill.bronze - 1, s: hill.length }, mark)).toBe(false);
  expect(higher({ ...mark, height: hill.rise }, top)).toBe(false);
  expect(higher({ ...top, time: 22.99 }, top)).toBe(true);
  expect(higher({ ...top }, top)).toBe(false);
});

test('a fourth go starts another round and unseating the rider does not improve the mark', async () => {
  const stage = await generateStage(hill), ground = createGround(stage), round = new Round(), bike = new HillBike(stage, ground, 'conker');
  for (const height of [12, 43, 39]) {
    round.next(); bike.height = height; bike.time = 5; bike.end = 'back'; round.finish(bike);
  }
  expect(round.best?.height).toBe(43); expect(round.best?.time).toBeNull();
  round.next(); expect(round.best).toBeNull(); expect(round.tries).toHaveLength(0);
});

test('two windows, a full book, a broken flag and a reset all leave every old save alone', () => {
  const old = [['foc.v1.records', 'times'], ['foc.v1.ghost.random-1', 'keep'], ['foc.v1.settings', 'the old car']] as [string, string][];
  const disk = new Map(old), store = () => ({
    getItem: (k: string) => disk.get(k) ?? null,
    setItem: (k: string, v: string) => { if (v.length > 300) throw new Error('full'); disk.set(k, v); },
    removeItem: (k: string) => { disk.delete(k); },
  });
  const a = new HillBook(store), b = new HillBook(store);
  expect(a.keep(hill, top, () => 'x'.repeat(400))).toBe(true);
  expect(b.keep(hill, mark, () => { throw new Error('no need to pack'); })).toBe(false);
  expect(b.best(hill)).toMatchObject({ ...top, ghost: undefined });
  expect(JSON.parse(disk.get('foc.v1.climb.2')!)[hill.id]).toEqual(top);
  expect(b.keep(hill, { ...top, bike: 'puddle', time: 1 }, () => 'no')).toBe(false);
  expect(b.keep(hill, { ...top, time: 20 }, () => 'film')).toBe(true);
  expect(new HillBook(store).best(hill)?.ghost).toBe('film');
  for (const saved of ['{', 'null', JSON.stringify({ [hill.id]: { ...top, x: 99e5 } }), JSON.stringify({ [hill.id]: { ...mark, time: 1 } })]) {
    disk.set('foc.v1.climb.2', saved); expect(new HillBook(store).best(hill)).toBeNull();
  }
  b.reset(); expect([...disk]).toEqual(old); expect(b.best(hill)).toBeNull();
  // Two films that don't fit. Both flags do.
  const c = new HillBook(store), film = () => 'x'.repeat(401);
  c.keep(hill, mark, film); c.keep(HILLS[1], { ...mark, height: 20 }, film);
  expect(c.best(hill)?.ghost).toHaveLength(401);
  const again = new HillBook(store); expect(again.best(hill)?.height).toBe(mark.height); expect(again.best(HILLS[1])?.height).toBe(20);
  b.reset();
  const blocked = new HillBook(() => { throw new Error('blocked'); });
  expect(blocked.keep(hill, mark, () => null)).toBe(true); expect(blocked.best(hill)?.height).toBe(mark.height);
});

for (const hill of HILLS) test(hill.name + ' keeps every old medal and starts a fresh race against the clock', () => {
  const key = 'foc.v1.climb', old = { ...top, s: hill.length, height: hill.rise, time: 8, ghost: 'through the hill' };
  const other = HILLS.find(h => h !== hill)!;
  const disk = new Map<string, string>(), store = () => ({
    getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => { disk.set(k, v); }, removeItem: (k: string) => { disk.delete(k); },
  });
  for (const [prize, past] of [['gold', old], ['silver', { ...mark, height: hill.silver }], ['bronze', { ...mark, height: hill.bronze }]] as const) {
    disk.set(key, JSON.stringify({ [hill.id]: past }));
    const a = new HillBook(store), b = new HillBook(store);
    expect(a.medal(hill)).toBe(prize); expect(a.best(hill)).toBeNull();
    a.keep(other, { ...mark, height: 21 }, () => null);
    expect(new HillBook(store).medal(hill)).toBe(prize);
    expect(b.keep(hill, { ...mark, height: 5 }, () => 'new line')).toBeTrue();
    const first = new HillBook(store);
    expect(first.best(hill)?.ghost).toBe('new line'); expect(first.medal(hill)).toBe(prize);
    expect(a.keep(hill, { ...old, time: 32 }, () => 'over the new lip')).toBeTrue();
    const again = new HillBook(store);
    expect(again.best(hill)?.time).toBe(32); expect(again.best(hill)?.ghost).toBe('over the new lip'); expect(again.medal(hill)).toBe('gold');
    again.reset(); expect(again.medal(hill)).toBeNull();
  }
});

test('an older page writing grass cannot undo a gold on sand or replace the new ghost', () => {
  const disk = new Map<string, string>(), store = () => ({
    getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => { disk.set(k, v); }, removeItem: (k: string) => { disk.delete(k); },
  });
  const old = 'foc.v1.climb', grass = HILLS[1];
  disk.set(old, JSON.stringify({ [hill.id]: top }));
  const a = new HillBook(store);
  a.keep(hill, mark, () => 'new film');
  // The old page copies only the fields it knows when it saves a mark on another hill.
  const { bike, height, x, s, time } = JSON.parse(disk.get(old)!)[hill.id];
  disk.set(old, JSON.stringify({ [hill.id]: { bike, height, x, s, time }, [grass.id]: { ...mark, height: grass.bronze } }));
  const b = new HillBook(store);
  expect(b.medal(hill)).toBe('gold'); expect(b.medal(grass)).toBe('bronze');
  expect(b.best(hill)).toEqual({ ...mark, ghost: 'new film' }); expect(b.best(grass)).toBeNull();
});

test('a full store leaves the old Hard Cheese gold and the way down intact', () => {
  const cheese = HILLS.find(h => h.hill === 'cheese')!, key = 'foc.v1.climb';
  const win = { ...top, time: 13, height: cheese.rise, s: cheese.length, ghost: '' };
  const old = { [hill.id]: mark, [cheese.id]: win };
  win.ghost = 'x'.repeat(493 - key.length - JSON.stringify(old).length);
  const saved = JSON.stringify(old), disk = new Map([[key, saved]]);
  const store = () => ({
    getItem: (k: string) => disk.get(k) ?? null, removeItem: (k: string) => { disk.delete(k); },
    setItem(k: string, v: string) {
      let used = k.length + v.length;
      for (const [name, value] of disk) if (name !== k) used += name.length + value.length;
      if (used > 493) throw Error('full');
      disk.set(k, v);
    },
  });
  const a = new HillBook(store);
  expect(a.medal(cheese)).toBe('gold'); expect(a.down.open).toBeTrue();
  expect(a.keep(hill, top, () => 'tape')).toBeTrue(); expect(a.best(hill)?.time).toBe(top.time);
  const b = new HillBook(store);
  expect(b.medal(cheese)).toBe('gold'); expect(b.down.open).toBeTrue(); expect(b.best(cheese)).toBeNull();
  expect(disk.get(key)).toBe(saved);
});

test('both old books keep their medals, including those saved by the preview', () => {
  const cheese = HILLS.find(h => h.hill === 'cheese')!, old = 'foc.v1.climb', own = 'foc.v1.climb.cheese';
  const past = JSON.stringify({ [hill.id]: { ...mark, face: 2, earned: 'silver' }, [cheese.id]: { ...mark, height: cheese.silver } });
  const up = JSON.stringify({ ...mark, face: 2, earned: 'gold', ghost: 'old film' });
  const disk = new Map([[old, past], [own, up]]), store = () => ({
    getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => { disk.set(k, v); }, removeItem: (k: string) => { disk.delete(k); },
  });
  const book = new HillBook(store);
  expect(book.medal(hill)).toBe('silver'); expect(book.medal(cheese)).toBe('gold'); expect(book.down.open).toBeTrue();
  expect(book.best(cheese)).toBeNull(); expect(book.best(hill)).toBeNull();
  book.keep(cheese, mark, () => 'new film'); book.keep(hill, top, () => 'sand');
  const again = new HillBook(store);
  expect(again.medal(hill)).toBe('gold'); expect(again.medal(cheese)).toBe('gold'); expect(again.best(cheese)?.ghost).toBe('new film');
  expect(disk.get(old)).toBe(past); expect(disk.get(own)).toBe(up);
  again.reset(); expect(disk.size).toBe(0);
});

test('a new uphill mark retires the old clock and leaves the race down untouched', () => {
  const h = HILLS.find(h => h.hill === 'cheese')!, up = 'foc.v1.climb.cheese', down = 'foc.v1.cheese';
  const descent = JSON.stringify({ open: true, place: 2, fastest: { bike: 'conker', time: 6.19, ghost: 'down' } });
  const disk = new Map([[up, JSON.stringify({ ...top, height: h.rise, s: h.length, ghost: 'up' })], [down, descent]]);
  const store = () => ({ getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => { disk.set(k, v); }, removeItem: (k: string) => { disk.delete(k); } });
  const before = new HillBook(store);
  expect(before.best(h)).toBeNull(); expect(before.medal(h)).toBe('gold');
  expect(before.keep(h, { ...mark, height: 6 }, () => 'first try')).toBeTrue();
  const after = new HillBook(store);
  expect(after.medal(h)).toBe('gold'); expect(after.best(h)?.ghost).toBe('first try'); expect(after.best(h)?.time).toBeNull();
  expect(after.down.fastest?.ghost).toBe('down'); expect(disk.get(down)).toBe(descent);
});

test('a quad cannot set a ghost or open the way down on Hard Cheese', () => {
  const hill = HILLS.find(h => h.hill === 'cheese')!, disk = new Map<string, string>();
  disk.set('foc.v1.climb.cheese', JSON.stringify({ ...top, bike: 'bog', height: hill.rise, s: hill.length }));
  const store = () => ({ getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => { disk.set(k, v); }, removeItem: (k: string) => { disk.delete(k); } });
  const book = new HillBook(store);
  expect(book.best(hill)).toBeNull(); expect(book.down.open).toBeFalse();
  disk.set('foc.v1.cheese', JSON.stringify({ open: true, place: 2, fastest: { bike: 'candles', time: 5, ghost: 'quad' } }));
  expect(new HillBook(store).down.fastest).toBeNull();
});

test('a full book drops the Hard Cheese film without disturbing the three other hills', () => {
  const cheese = HILLS.find(h => h.hill === 'cheese')!, disk = new Map<string, string>();
  const store = () => ({
    getItem: (k: string) => disk.get(k) ?? null, removeItem: (k: string) => { disk.delete(k); },
    setItem: (k: string, v: string) => { if (v.length > 300) throw Error('full'); disk.set(k, v); },
  });
  const a = new HillBook(store), b = new HillBook(store);
  a.keep(hill, top, () => 'old film');
  a.keep(cheese, mark, () => 'x'.repeat(400));
  expect(a.best(cheese)?.ghost).toHaveLength(400);
  expect(b.keep(cheese, { ...mark, height: 1 }, () => null)).toBeFalse();
  expect(b.best(cheese)?.height).toBe(mark.height); expect(b.best(cheese)?.ghost).toBeUndefined();
  expect(b.best(hill)?.ghost).toBe('old film');
  disk.set('foc.v1.climb', '{');
  expect(new HillBook(store).best(cheese)?.height).toBe(mark.height);
  disk.set('foc.v1.climb', JSON.stringify({ [hill.id]: top })); disk.set('foc.v1.climb.cheese', '{');
  expect(new HillBook(store).medal(hill)).toBe('gold'); expect(new HillBook(store).best(hill)?.ghost).toBe('old film');
});

test('the ghost follows both tyres off centre all the way to the mark', async () => {
  const stage = await generateStage(hill), ground = createGround(stage), tape = new RunTape(), bike = new HillBike(stage, ground, 'conker');
  const dt = 1 / 120, full = gas(); bike.place(0, -3); tape.push(bike.state, 0);
  for (let i = 1; i <= 120 * 66 && !bike.end; i++) {
    bike.step(dt, full, []); if (!(i % 2) || bike.end) tape.push(bike.state, i * dt);
  }
  expect(bike.end).not.toBeNull(); expect(bike.time).toBe(Math.round(bike.time * 120) / 120);
  const ghost = Ghost.open(packGhost(tape, stage.road, hill, bike.id), stage.road, hill)!;
  const last = ghost.sample(ghost.duration);
  for (let i = 0; i < 3; i++) expect(Math.abs(last.pos[i] - bike.state.pos[i])).toBeLessThan(.01);
  expect(last.shed).toBeDefined(); expect(ghost.duration).toBeCloseTo(bike.time, 6);
});

test('people get louder as the climb goes on and jump when a flag goes by, in feet as well', () => {
  const car = vehicleState(), frame = { crowd: 0, crowdDistance: 0 };
  const at = (metres: number, feet = false, t = 0) => {
    car.pos[1] = metres; car.shed = [1, t, 0, 0];
    frame.crowdDistance = 30;
    const jump = crowd(frame, hill, car, 0, feet);
    return { jump, level: frame.crowd / (1 + (frame.crowdDistance / 12) ** 2.15) };
  };
  expect(at(9).jump).toBe(false);
  expect(at(10).jump).toBe(true);
  expect(at(18.5, true).jump).toBe(true);
  expect(at(18.5).jump).toBe(false);
  expect(at(40).level).toBeGreaterThan(at(10).level);
  expect(at(70).level).toBeGreaterThan(at(40).level);
  expect(at(hill.rise, false, -1).jump).toBe(true);
  expect(at(32, false, 1.55).jump).toBe(false);
  expect(at(32, false, 2.7).jump).toBe(true);
});

test('the landing point of a push bike cannot be saved as a pedal stroke', async () => {
  const stage = await generateStage(hill), tape = new RunTape(), car = vehicleState();
  car.shed = [.6, 0, 4, .3]; tape.push(car, 0);
  car.shed = [.6, .01, 33, -72]; tape.push(car, 1, true);
  expect(packGhost(tape, stage.road, hill, 'secondwind')).toBeNull();
});
