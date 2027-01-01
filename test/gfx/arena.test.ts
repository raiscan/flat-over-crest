import { expect, test } from 'bun:test';
import { CAR_SPEC, type SimEvent } from '../../src/contracts.ts';
import { ArenaRun } from '../../src/game/arena.ts';
import { neutral } from '../../src/game/input.ts';
import { STEP } from '../../src/game/rules.ts';
import { domino, loo } from '../../src/gfx/arena/domino.ts';
import { kerbs } from '../../src/gfx/arena/shapes.ts';
import { masonry } from '../../src/gfx/arena/stands.ts';
import { parkedShape } from '../../src/gfx/arena/tin.ts';
import { Wares } from '../../src/gfx/arena/wares.ts';
import { parseGLB, type Part } from '../../src/gfx/glb.ts';
import { Loose } from '../../src/gfx/loose.ts';
import { POINTS } from '../../src/shared/arena-set.ts';
import { START } from '../../src/shared/bullring.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { MONSTERS } from '../../src/shared/monsters.ts';
import { createVehicle } from '../../src/sim/vehicle.ts';
import type { ArenaGround } from '../../src/stage/arena-ground.ts';
import { bullring } from '../../src/stage/bullring.ts';
import { createGround } from '../../src/stage/ground.ts';

const stage = bullring(POINTS), floor = createGround(stage) as ArenaGround;
const wares = new Wares(floor);

function sound(p: Part) {
  expect(p.position.length).toBeGreaterThan(0);
  expect(p.position.every(Number.isFinite) && p.normal.every(Number.isFinite)).toBeTrue();
  expect(p.index.every(i => i < p.position.length / 3)).toBeTrue();
  expect(p.color!.length * 3).toBe(p.position.length * 4);
}

test('all the pieces already have a shape when the shelves are set out', () => {
  for (const p of [...wares.whole.values(), ...wares.parts.values()]) sound(p);
  for (const p of wares.parts.values()) expect(p.position.every(u => Math.abs(u) <= .501)).toBeTrue();
  for (let n = 0; n < 6; n++) sound(domino(n));
  sound(loo()); sound(kerbs(floor.islands));
});

test('a course of stone keeps its scale round the oval and meets its first joint', () => {
  const p = masonry(); sound(p);
  expect(p.uv!.every(Number.isFinite)).toBeTrue();
  const rim: [number, number, number][] = [];
  // The high back wall circles the stands. A UV step must follow distance, even at the narrow ends.
  for (let j = 0; j < p.position.length / 3; j++) {
    const x = p.position[3*j], y = p.position[3*j+1], z = p.position[3*j+2];
    if (p.color![4*j+3] === 6 && y > 13) rim.push([x, z, p.uv![j*2]]);
  }
  rim.sort((a, b) => a[2] - b[2]);
  expect(rim.length).toBeGreaterThan(100);
  const first = rim[0], last = rim.at(-1)!;
  expect(Math.hypot(first[0] - last[0], first[1] - last[1])).toBeLessThan(.001);
  expect(last[2] - first[2]).toBeCloseTo(Math.round(last[2] - first[2]), 4);
  for (let j = 1; j < rim.length; j++) {
    const [x,z,u] = rim[j - 1], [a,b,v] = rim[j];
    expect(Math.hypot(x-a, z-b)).toBeCloseTo((v-u) * 2.25, 1);
  }
});

test('empty cars end up with creased roofs at the height the tyres feel', async () => {
  for (const p of floor.cars) {
    const nodes = parseGLB(await Bun.file(`assets/car/${CAR_SPEC[p.model].like ?? p.model}/car_lod2.glb`).arrayBuffer());
    const { body, change } = parkedShape(nodes, p); sound(body);
    let high = 0, flat = 0, bent = 0;
    for (let i = 1; i < body.position.length; i += 3) {
      high = Math.max(high, body.position[i]); flat = Math.max(flat, body.position[i] + change[i]); bent = Math.max(bent, Math.abs(change[i - 1]));
    }
    expect(high).toBeGreaterThan(.85 * p.high);
    expect(Math.abs(flat - p.fold)).toBeLessThan(.21); expect(bent).toBeGreaterThan(.12);
  }
});

test('each truck sends crockery high above the shop, the pieces land and settle, retry clears them', () => {
  for (const id of MONSTERS) {
    const loose = new Loose([], floor, stage.colliders, [], false, { shed() {}, sway() {}, hide() {}, thud() {} });
    const v = createVehicle(stage, floor, id), run = new ArenaRun(floor, id, v), log: SimEvent[] = [], pedal = { ...neutral, throttle: 1 };
    v.setHeld(false); v.setAids(LEVELS.medium); v.place(START - 40, 4, true, 0, 0);
    let most = 0, top = 0, low = 0;
    for (let i = 0; i < 120 * 20; i++) {
      if (i < 540) { v.step(STEP, pedal, log); run.step(STEP, pedal, log); }
      if (!(i % 2)) continue;
      wares.scatter(loose, { events: log, car: v.state }); log.length = 0;
      loose.live(STEP * 2, i < 540 ? v.state : null, id);
      let sky = 0;
      for (const b of loose.bodies) {
        const h = b.y - floor.height(b.x, b.z);
        if (h > 2.3) sky++;
        top = Math.max(top, b.y); low = Math.min(low, h);
      }
      most = Math.max(most, sky);
    }
    expect(loose.bodies.every(b => wares.parts.has(b.model))).toBeTrue();
    expect(most).toBeGreaterThan(20); expect(top).toBeGreaterThan(5); expect(top).toBeLessThan(12);
    expect(low).toBeGreaterThan(-.15); expect(loose.awake).toBe(0); loose.reset(); expect(loose.bodies).toBeEmpty();
  }
});
test('the piano sheds its keys, the greenhouse its panes and each rose comes from the seats', () => {
  const loose = new Loose([], floor, stage.colliders, [], false, { shed() {}, sway() {}, hide() {}, thud() {} });
  const c = createVehicle(stage, floor, 'pogo').state;
  const log: SimEvent[] = [];
  for (const p of floor.stock) if (p.what === 'piano' || p.what === 'greenhouse' || p.what === 'gnome' || p.what === 'boxes') {
    const { pos, nth, kind } = floor.targets[p.hit];
    log.push({ type: 'smash', target: p.hit, pos, nth, kind, speed: 11, direct: true });
  }
  log.push({ type: 'cheer', flowers: 2, roses: 6, shout: 'ole' });
  wares.scatter(loose, { events: log, car: c });
  const count = (name: string) => loose.bodies.filter(b => b.model.startsWith(name)).length;
  expect(count('keys')).toBe(1); expect(count('pane')).toBe(12);
  expect(count('gnome')).toBe(8); expect(count('box')).toBe(10); expect(count('rose')).toBe(2);
  expect(loose.bodies.every(b => wares.parts.has(b.model))).toBeTrue();
  for (const b of loose.bodies) if (b.model === 'rose') expect(Math.hypot(b.x, b.z)).toBeGreaterThan(52);
  for (let i = 0; i < 240; i++) loose.live(STEP, null, 'pogo');
  for (const b of loose.bodies) if (b.model === 'rose') expect(Math.hypot(b.x, b.z)).toBeLessThan(60);
});
