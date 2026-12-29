import { expect, test } from 'bun:test';
import { CAR_SPEC, type SimEvent } from '../../src/contracts.ts';
import { ArenaRun } from '../../src/game/arena.ts';
import { neutral } from '../../src/game/input.ts';
import { STEP } from '../../src/game/rules.ts';
import { domino } from '../../src/gfx/arena/domino.ts';
import { kerbs } from '../../src/gfx/arena/shapes.ts';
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
  sound(kerbs(floor.islands));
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
    const run = new ArenaRun(floor, id), v = createVehicle(stage, floor, id), log: SimEvent[] = [], pedal = { ...neutral, throttle: 1 };
    v.setHeld(false); v.setAids(LEVELS.medium); v.place(START - 40, 4, true, 0, 0);
    let most = 0, top = 0, low = 0;
    for (let i = 0; i < 120 * 20; i++) {
      if (i < 540) { v.step(STEP, pedal, log); run.step(v, STEP, pedal, log); }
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
