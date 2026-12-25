import { expect, test } from 'bun:test';
import type { SimEvent, StageData } from '../../src/contracts.ts';
import { FoeDriver } from '../../src/game/foe.ts';
import { knownMedals } from '../../src/game/medals.ts';
import { Ghost, packGhost } from '../../src/game/records.ts';
import { RunTape } from '../../src/game/pose.ts';
import { testStage } from '../../src/game/teststage.ts';
import { FOES } from '../../src/shared/foes.ts';
import { factsOf } from '../../src/shared/places.ts';
import { createBot, createVehicle } from '../../src/sim/index.ts';
import { createGround } from '../../src/stage/ground.ts';
import { stageById } from '../../src/stage/index.ts';

/** What is different on one long lap: a flying start after a crash, a rival with a head start, a ghost for 25 kilometres */
const STEP = 1 / 120, short = testStage(), stage: StageData = { ...short, spec: { ...short.spec, place: 'island' } }, ground = createGround(stage), rule = factsOf('island')!.lap!;

test('put back at 90 km/h the car rolls on straight and stays on the road', () => {
  for (const car of ['vesper', 'tarn', 'dado'] as const) {
    const v = createVehicle(stage, ground, car), events: SimEvent[] = []; v.setAutoGears(true); v.place(5, 0, false, rule.roll); expect(v.state.speed).toBeCloseTo(rule.roll, 0); expect(v.state.gear).toBeGreaterThan(0);
    for (let i = 0; i < 60; i++) v.step(STEP, { steer: 0, throttle: 1, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }, events);
    expect(v.state.s).toBeGreaterThan(16); expect(v.state.speed).toBeGreaterThan(rule.roll * 0.95); expect(Math.abs(v.state.d)).toBeLessThan(0.5); expect(events.filter(e => e.type === 'impact')).toEqual([]);
    v.place(5); expect(v.state.speed).toBe(0);
  }
});

test('the rival is out in front and is hunted down', () => {
  const me = createVehicle(stage, ground, 'vesper'), bot = createBot(stage, 1), foe = new FoeDriver(FOES[0]!, stage, ground, 0.74, 1), events: SimEvent[] = []; expect(foe.car.s).toBeCloseTo(rule.ahead, 0);
  me.setAutoGears(true); me.place(0); foe.go(); let last = foe.car.s - me.state.s, least = last; for (let n = 0; n < 120 * 200 && me.state.s < stage.road.length; n++) { foe.step(STEP, me.state, 'vesper'); me.step(STEP, bot.control(me.state, STEP), events); least = Math.min(least, last = foe.car.s - me.state.s); }
  expect(least).toBeLessThan(5);
});

test('a ghost knows where it was on 25 kilometres', () => {
  const n = 25400, f = () => new Float32Array(n), road = { ...stage.road, count: n, s0: -90, length: 25000, x: f(), y: f(), z: Float32Array.from({ length: n }, (_, i) => 90 - i), psi: f(), k: f() }, spec = { ...stage.spec, seed: 25 }, tape = new RunTape(), car = structuredClone(createVehicle(stage, ground, 'vesper').state);
  for (let i = 0; i <= 60; i++) { car.s = i * 415; car.pos = [0.5, 0.4, -car.s]; tape.push(car, i, false); }
  const ghost = Ghost.open(packGhost(tape, road, spec, 'vesper'), road, spec)!; expect(ghost).not.toBeNull(); for (const t of [0, 31, 59]) { const p = ghost.sample(t); expect(p.pos[2]).toBeCloseTo(-t * 415, 0); expect(ghost.s).toBeCloseTo(t * 415, -1); }
});

test('its medals are round figures that somebody has thought of', () => { expect(knownMedals(stageById('island-1')!)).toEqual({ gold: 560, silver: 640, bronze: 1500 }); });
