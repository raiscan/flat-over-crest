import { expect, test } from 'bun:test';
import { Hit, type CarId, type SimEvent } from '../../src/contracts.ts';
import { ArenaRun } from '../../src/game/arena.ts';
import { CameraRig, newCamera } from '../../src/game/camera.ts';
import { neutral } from '../../src/game/input.ts';
import { STEP } from '../../src/game/rules.ts';
import { fromEdge, HIGH, POINTS, SETS } from '../../src/shared/arena-set.ts';
import { START } from '../../src/shared/bullring.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { MONSTERS } from '../../src/shared/monsters.ts';
import { Contact } from '../../src/sim/smash.ts';
import { createVehicle } from '../../src/sim/vehicle.ts';
import { ArenaGround } from '../../src/stage/arena-ground.ts';
import { bullring } from '../../src/stage/bullring.ts';
import { createGround } from '../../src/stage/ground.ts';

const ring = bullring(POINTS), floor = createGround(ring) as ArenaGround;
const pedal = { ...neutral, throttle: 1 };
function start(x: number, z: number, heading = 0, id: CarId = 'pogo') {
  const v = createVehicle(ring, floor, id), c = v.state, run = new ArenaRun(floor, id, v), log: SimEvent[] = [];
  v.setHeld(false); v.setAids(LEVELS.medium); v.place(x + START, z, true, 0, heading);
  const tick = () => { v.step(STEP, pedal, log); run.step(STEP, pedal, log); };
  return { c, tick, log, smash: run.smash };
}
test('the set is a list. Just drive has no row or shop and a different game can bring its own row', () => {
  const drive = createGround(bullring()) as ArenaGround;
  expect(drive.islands.length + drive.rows.length).toBe(0); expect(drive.cars.length).toBeGreaterThan(0);
  expect(drive.height(-40, -13)).toBeCloseTo(0); expect(floor.height(-40, -13)).toBeCloseTo(HIGH);
  const small = new ArenaGround(drive, [{ kind: 'row', count: 5, path: t => [-22, 12 + 6 * t] }]);
  expect(small.targets.map(s => s.pos[2])).toEqual([12, 13.5, 15, 16.5, 18]);
  expect(small.cars.length + small.islands.length).toBe(0);
  expect(SETS.points.filter(p => p.kind === 'car').length).toBe(floor.cars.length);
});

test('a tap in the middle sends a row both ways, to the last tile. None stands up while it can be seen', () => {
  const { smash, log } = start(0, 10), row = floor.rows[1], mid = row.tiles.length >> 1;
  const events = () => log.filter(e => e.type === 'smash' && e.kind === Hit.Domino);
  const eye = { lookBack: false, lookAside: 0 };
  const wait = (ticks: number) => { for (let j = 0; j < ticks; j++) smash.step(STEP, log, eye); };
  smash.strike(row, mid, 5, true); wait(24);
  expect(events().map(e => e.type === 'smash' && e.nth)).toEqual([mid, mid - 1, mid + 1]);
  expect(row.tiles[mid - 1].tilt).toBeLessThan(0); expect(row.tiles[mid + 1].tilt).toBeGreaterThan(0);
  expect(smash.falling).toBeTrue(); wait(229); expect(smash.falling).toBeTrue();
  wait(29); expect(smash.falling).toBeFalse(); expect(events().length).toBe(row.tiles.length);
  wait(8 * 120); expect(row.tiles.every(t => t.tipped)).toBeTrue();
  eye.lookBack = true; wait(1); expect(row.tiles.every(t => !t.tipped && !t.tilt)).toBeTrue();
});

test('the top of each domino rests on the next face as they fall, even when the bumper catches up', () => {
  for (const sign of [1, -1]) {
    const { smash, log } = start(0, 10), row = floor.rows[0];
    const t = row.tiles.slice(); if (sign < 0) t.reverse();
    let through = 0, before = 0;
    const strike = (i: number, speed: number) => smash.strike(row, sign > 0 ? i : t.length - i - 1, speed, sign > 0);
    strike(0, 5);
    for (let i = 0; i < 520; i++) {
      if (i % 7 === 0 && i < 176) strike(i / 7, 21);
      smash.step(STEP, log);
      for (let j = 1; j < t.length; j++) {
        const a = t[j - 1], b = t[j], gap = Math.hypot(a.x - b.x, a.z - b.z);
        if (Math.abs(b.tilt) < 1.31)
          through = Math.max(through, 2.5 * Math.sin((a.tilt - b.tilt) * sign) + .34 - gap * Math.cos(b.tilt));
        if (!b.tipped) before = Math.max(before, Math.abs(a.tilt));
      }
    }
    expect(through).toBeLessThan(.005); expect(before).toBeGreaterThan(.36);
    expect(t.at(-1)!.tilt).toBeCloseTo(sign * Math.PI * .5);
  }
});

test('a fast drive up the row can overtake the wave without scoring twice, even with a wave coming the other way', () => {
  const { smash, log, tick } = start(-23.65, 16.22, -2.34), row = floor.rows[0];
  for (let i = 0; i < 333; i++) tick();
  expect(row.tiles.filter(t => t.direct).length).toBeGreaterThanOrEqual(9);
  const struck = row.tiles.filter(t => t.tipped);
  expect(struck.at(-1)!.start - struck[0].start).toBeLessThan(.16 * (struck.length - 1));
  smash.strike(row, row.tiles.length - 1, 10, false);
  for (let i = 0; i < 120 * 3; i++) tick();
  const hits = log.filter(e => e.type === 'smash' && e.kind === Hit.Domino);
  expect(hits.length).toBe(row.tiles.length); expect(new Set(hits.map(e => e.type === 'smash' && e.nth)).size).toBe(row.tiles.length);
  expect(row.tiles.at(-2)?.direction).toBe(-1);
});

test('only a loaded tyre can start a roof folding, and the truck actually heaves on the row', () => {
  for (const id of MONSTERS) {
    const { c, tick, log } = start(-13, 0, -Math.PI / 2, id), p = floor.cars[0], height = () => floor.height(p.x, p.z);
    let bump = 0, sink = 0, old = height();
    expect(old).toBeCloseTo(p.high);
    for (let i = 0; i < 540; i++) {
      tick(); const h = height(); bump = Math.max(bump, c.pos[1]); sink = Math.max(sink, old - h); old = h;
    }
    expect(sink).toBeLessThan(.12); expect(height()).toBeCloseTo(p.fold);
    expect(bump).toBeGreaterThan(1.15); expect(bump).toBeLessThan(4); expect(c.pos[0]).toBeGreaterThan(-5);
    expect(log.filter(e => e.type === 'smash' && e.kind === Hit.Tin).length).toBeGreaterThanOrEqual(3);
    floor.reset(); expect(height()).toBeCloseTo(p.high);
  }
});

test('trucks get up the kerb on all sides, a rally car turns away', () => {
  const shop = floor.islands[0];
  for (const id of [...MONSTERS, 'vesper'] as const) for (const [x, z, yaw] of [[-55, -13, -Math.PI / 2], [-40, 3, 0], [-24, -13, Math.PI / 2], [-40, -29, Math.PI]]) {
    const { c, tick, log } = start(x, z, yaw, id); let near = 100, air = 0;
    for (let i = 0; i < 120 * 4; i++) { tick(); near = Math.min(near, fromEdge(shop, c.pos[0], c.pos[2])); air = Math.max(air, c.airTime); }
    const got = log.filter(e => e.type === 'smash' && e.kind === Hit.China);
    if (id === 'vesper') { expect(near).toBeGreaterThan(1); expect(got).toBeEmpty(); }
    else { expect(near).toBeLessThan(-2); expect(air).toBeGreaterThan(.25); expect(got.length).toBeGreaterThanOrEqual(2); }
  }
});
test('the loos rock over in sequence from either end, the first clack low, then up', () => {
  for (const backwards of [true,false]) {
    const { smash, log } = start(0, 10), row = floor.rows.find(r => r.loo)!;
    const n = row.tiles.length;
    smash.strike(row, backwards ? n - 1 : 0, 6, !backwards);
    for (let i = 0; i < 120 * 3; i++) smash.step(STEP, log);
    const heard = log.filter(e => e.type === 'smash' && e.kind === Hit.Loo);
    expect(heard).toHaveLength(n); expect(smash.falling).toBeFalse();
    for (let i = 0; i < n; i++) {
      const tile = row.tiles[backwards ? n - i - 1 : i];
      expect(tile.tilt * (backwards ? -1 : 1)).toBeGreaterThan(.6);
      expect(heard[i]).toMatchObject({ rank: i, direct: i === 0, nth: backwards ? n - i - 1 : i });
    }
  }
});

test('the shelves, garden and house stand on the flat. A truck can break each one into pieces', () => {
  const { smash, log, c } = start(0, 10);
  expect(floor.islands.map(p => p.shop)).toEqual(['china','house','garden']);
  for (const p of floor.stock) {
    expect(floor.height(p.x,p.z), p.what).toBeCloseTo(HIGH, 2);
    c.pos[0] = p.x; c.pos[1] = HIGH + .52; c.pos[2] = p.z;
    c.vel[2] = 6;
    smash.step(STEP, log);
    expect(p.broken).toBeGreaterThan(0);
    expect(log.filter(e => e.type === 'smash' && e.target === p.hit)).toHaveLength(1);
  }
  for (const row of floor.rows) for (const t of row.tiles) expect(floor.height(t.x, t.z)).toBeCloseTo(0);
});

test('two waves meeting in the middle leave a tent, also when one gets there first', () => {
  for (const row of floor.rows) {
    const { smash, log } = start(0, 10), t = row.tiles;
    smash.strike(row, 0, 6, true); smash.strike(row, t.length - 1, 6, false);
    for (let i = 0; i < 480; i++) smash.step(STEP, log);
    const j = t.findIndex(tile => tile.direction < 0), a = t[j - 1], b = t[j];
    const reach = (row.loo ? 2.4 : 2.5) * (Math.sin(a.tilt) - Math.sin(b.tilt)) + (row.loo ? 1.15 : .34);
    expect(a.tilt).toBeGreaterThan(0); expect(b.tilt).toBeLessThan(0);
    expect(reach).toBeCloseTo(Math.hypot(a.x - b.x, a.z - b.z), 3);
  }
});

test('a roof stands up on the same tick at 30, 60 and 144 pictures a second', () => {
  const stand = (hz: number) => {
    const { smash, c, log } = start(0, 10), p = floor.cars[0];
    c.pos[0] = p.x; c.pos[2] = p.z - 32;
    p.flat = p.pressure = 1; p.touched = 1; smash.time = 14.01;
    const eye = Object.assign(newCamera(), { lookBack: false, lookAside: 0 }), rig = new CameraRig(ring, floor, eye);
    rig.setCar('pogo');
    let picture = 0;
    for (let i = 0; i < 350; i++) {
      const half = Math.max(0, Math.PI / 2 - i * STEP * .7);
      c.quat[1] = Math.sin(half); c.quat[3] = Math.cos(half);
      if (picture <= i * STEP) { rig.update(c, 'chase', false, 1, 1 / hz); picture += 1 / hz; }
      smash.step(STEP, log, eye);
      if (!p.flat) return i;
    }
    throw Error('The car stayed flat');
  };
  const tick = stand(60);
  expect(tick).toBeGreaterThan(120); expect(stand(30)).toBe(tick); expect(stand(144)).toBe(tick);
});

test('looking over the shoulder keeps a car flat, even on a straight', () => {
  const { smash, c, log } = start(0, 10), p = floor.cars[0];
  c.pos[0] = p.x - 25; c.pos[2] = p.z - 23;
  p.flat = p.pressure = 1; p.touched = 1; smash.time = 15;
  smash.step(STEP, log, { lookBack: true, lookAside: 0 }); expect(p.flat).toBe(1);
  smash.step(STEP, log, { lookBack: false, lookAside: 1 }); expect(p.flat).toBe(1);
  smash.step(STEP, log, { lookBack: false, lookAside: 0 }); expect(p.flat).toBe(0);
});

test('a second vehicle brings its own width and shares the clock, the fallen row and the weight on one roof', () => {
  const { c, smash, log } = start(-32, 2, 0, 'vesper'), other = createVehicle(ring, floor, 'pogo').state;
  const row = floor.rows[0], p = floor.stock[0];
  smash.strike(row, 0, 5, true);
  c.pos[0] = p.x + p.r + 1.4; c.pos[2] = p.z; c.vel[0] = 2;
  smash.step(STEP, log); expect(p.broken).toBe(-1);
  other.pos = [...c.pos]; other.vel = [...c.vel]; other.quat = [...c.quat];
  smash.drivers.push(new Contact('pogo', other));
  smash.step(STEP, log); expect(p.broken).toBeCloseTo(2 * STEP, 6);
  expect(row.fallen).toBe(1); expect(smash.time).toBe(2 * STEP);
  const roof = floor.cars[0];
  for (const car of [c, other]) {
    car.pos[0] = roof.x; car.pos[2] = roof.z;
    for (const w of car.wheels) w.contact = false;
    Object.assign(car.wheels[0], { px: roof.x, pz: roof.z, load: 600, contact: true });
  }
  smash.step(STEP, log);
  expect(roof.flat).toBeCloseTo(1.6 * STEP, 7); expect(roof.touched).toBe(3 * STEP);
  expect(log.filter(e => e.type === 'smash' && e.target === roof.hit)).toHaveLength(1);
  for (let i = 0; i < 600; i++) smash.step(STEP, log);
  expect(row.fallen).toBe(row.tiles.length);
});
