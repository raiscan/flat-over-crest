import { expect, test } from 'bun:test';
import { Hit, Surface, type GroundHit, type SimEvent, type StageData } from '../../src/contracts.ts';
import { FoeDriver } from '../../src/game/foe.ts';
import { carTimes } from '../../src/game/carmedals.ts';
import { knownMedals, platinumOf } from '../../src/game/medals.ts';
import { Ghost, packGhost } from '../../src/game/records.ts';
import { RunTape } from '../../src/game/pose.ts';
import { testStage } from '../../src/game/teststage.ts';
import { FOES } from '../../src/shared/foes.ts';
import { CAR_PACE } from '../../src/shared/carpace.ts';
import { suits } from '../../src/shared/fit.ts';
import { factsOf } from '../../src/shared/places.ts';
import { createVehicle } from '../../src/sim/index.ts';
import { Carver } from '../../src/stage/carve.ts';
import { createGround } from '../../src/stage/ground.ts';
import { MEASURED, randomStage, stageById, STAGES } from '../../src/stage/index.ts';
import { makePlan } from '../../src/stage/plan.ts';

/** What is different on one long lap: a flying start after a crash, a rival with a head start, a ghost for 25 kilometres */
const STEP = 1 / 120, short = testStage(), stage: StageData = { ...short, spec: { ...short.spec, place: 'island' } }, ground = createGround(stage), rule = factsOf('island')!.lap!;

test('put back at 90 km/h the car rolls on straight and stays on the road', () => {
  for (const car of ['vesper', 'tarn', 'dado'] as const) {
    const v = createVehicle(stage, ground, car), events: SimEvent[] = []; v.setAutoGears(true); v.place(5, 0, false, rule.roll); expect(v.state.speed).toBeCloseTo(rule.roll, 0); expect(v.state.gear).toBeGreaterThan(0);
    for (let i = 0; i < 60; i++) v.step(STEP, { steer: 0, throttle: 1, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }, events);
    expect(v.state.s).toBeGreaterThan(16); expect(v.state.speed).toBeGreaterThan(rule.roll * 0.88); expect(Math.abs(v.state.d)).toBeLessThan(0.5); expect(events.filter(e => e.type === 'impact')).toEqual([]);
    v.place(5); expect(v.state.speed).toBeCloseTo(0, 6);
  }
});

test('in the evening it is the same lap: the same road, the same medals, the same record', () => {
  const day = stageById('island-1')!, dusk = { ...day, look: rule.dusk! }; expect(dusk.look).not.toBe(day.look); expect(knownMedals(dusk)).toEqual(knownMedals(day)); expect(platinumOf(dusk, true)).toBe(platinumOf(day, true)); expect(knownMedals({ ...stageById('glen-1')!, look: 'glen_rain' })).toBeNull();
  const a = makePlan(day), b = makePlan(dusk); expect(b.track.road.y).toEqual(a.track.road.y); expect(new Carver(b).tile(1, 3, 9).height).toEqual(new Carver(a).tile(1, 3, 9).height); expect(new Carver(b).tile(1, 3, 9).mask).toEqual(new Carver(a).tile(1, 3, 9).mask);
}, 30000);

test('the thumbs in the garage point at what is quickest here: road tyres, stiff springs, long gears', () => { expect(suits(stageById('island-1')!)).toEqual({ tyres: 'road', springs: 1, gears: 1 }); });

test('the rival waits for the start out in front, on the road', () => {
  const foe = new FoeDriver(FOES[0]!, stage, ground, 0.74, 1); expect(foe.car.s).toBeCloseTo(rule.ahead, 0); expect(Math.abs(foe.car.d)).toBeLessThan(2.5); expect(foe.ahead).toBe(rule.ahead); expect(new FoeDriver(FOES[0]!, short, createGround(short), 0.74, 1).car.s).toBeCloseTo(0, 0);
});

test('whoever is quick here hunts a rival who is quick as well', () => {
  const n = 1200, f = () => new Float32Array(n), wide = () => new Float32Array(n).fill(3), road = { ...short.road, count: n, s0: 0, length: 1100, x: f(), y: f(), z: Float32Array.from({ length: n }, (_, i) => -i), psi: f(), k: f(), grade: f(), bank: f(), halfL: wide(), halfR: wide(), surface: new Uint8Array(n).fill(Surface.Tarmac) };
  const flat = { height: () => 0, sample: (x: number, z: number, out: GroundHit) => Object.assign(out, { y: 0, nx: 0, ny: 1, nz: 0, surface: Surface.Tarmac, wet: 0, s: -z, d: x }) }, open = { circles: new Float32Array(0), segments: new Float32Array(0) }, lap = { ...stage, road, colliders: open, medals: knownMedals(stageById('island-1')!)! };
  const after = (best: number) => { const foe = new FoeDriver(FOES[0]!, lap, flat, 0.74, 0, true, best), me = structuredClone(foe.car); foe.go(); for (let i = 0; i < 12 * 120; i++) { me.s = foe.car.s - 200; me.pos[2] = -me.s; foe.step(STEP, me, 'vesper'); } return foe.car.s; };
  expect(after(546)).toBeGreaterThan(after(700) + 4);
});

test('scraping along a wall costs speed on the lap, a little, and nothing more than before elsewhere', () => {
  const wall = { circles: new Float32Array(0), segments: new Float32Array([-1.6, 400, -1.6, -900, 0.3, 50, Hit.Wall, 1.6, 400, 1.6, -900, 0.3, 50, Hit.Wall]) }, slide = (at: StageData) => { const v = createVehicle({ ...at, colliders: wall }, flat, 'vesper'), events: SimEvent[] = []; v.setAutoGears(true); v.place(0, 0, true, 40); for (let i = 0; i < 120; i++) v.step(STEP, { steer: 0.3, throttle: 0, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }, events); return v.state.speed; };
  const f = (n: number) => new Float32Array(n), road = { ...short.road, x: f(1000), z: Float32Array.from({ length: 1000 }, (_, i) => 80 - i), y: f(1000), psi: f(1000), k: f(1000), grade: f(1000), bank: f(1000) }, flat = { height: () => 0, sample: (_x: number, _z: number, out: GroundHit) => Object.assign(out, { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, wet: 0, s: 0, d: 0 }) };
  const here = slide({ ...stage, road }), there = slide({ ...short, road }); expect(there - here).toBeGreaterThan(0.5); expect(there - here).toBeLessThan(6); expect(here).toBeGreaterThan(20);
});

test('a ghost knows where it was on 25 kilometres', () => {
  const n = 25400, f = () => new Float32Array(n), road = { ...stage.road, count: n, s0: -90, length: 25000, x: f(), y: f(), z: Float32Array.from({ length: n }, (_, i) => 90 - i), psi: f(), k: f() }, spec = { ...stage.spec, seed: 25 }, tape = new RunTape(), car = structuredClone(createVehicle(stage, ground, 'vesper').state);
  for (let i = 0; i <= 60; i++) { car.s = i * 415; car.pos = [0.5, 0.4, -car.s]; tape.push(car, i, false); }
  const ghost = Ghost.open(packGhost(tape, road, spec, 'vesper'), road, spec)!; expect(ghost).not.toBeNull(); for (const t of [0, 31, 59]) { const p = ghost.sample(t); expect(p.pos[2]).toBeCloseTo(-t * 415, 0); expect(ghost.s).toBeCloseTo(t * 415, -1); }
});

test('its medals are round figures that somebody has thought of, and nine minutes, more than a hundred miles an hour, is the hidden one', () => {
  const lap = stageById('island-1')!; expect(knownMedals(lap)).toEqual({ gold: 610, silver: 755, bronze: 1800 }); expect(platinumOf(lap, false)).toBeNull(); expect(platinumOf(lap, true)).toBe(540); expect(lap.length / 1609.344 / (540 / 3600)).toBeGreaterThan(100);
  expect(carTimes(lap, 'vesper', false)).toBeNull(); expect(carTimes(STAGES[0]!, 'vesper', false)).not.toBeNull(); expect(MEASURED.length).toBe(STAGES.length - 1); expect(CAR_PACE.off.vesper!.length).toBe(MEASURED.length);
});

test('no dice ever make a road on the island', () => { for (let i = 0; i < 400; i++) expect(randomStage('any words ' + i).place).not.toBe('island'); });
