import { beforeAll, expect, test } from 'bun:test';
import { Surface, type CarId, type Ground, type StageData } from '../../src/contracts.ts';
import { FORGOTTEN, Laps } from '../../src/game/laps.ts';
import { LEVELS } from '../../src/shared/help.ts';
import { createBot, createVehicle } from '../../src/sim/index.ts';
import { createGround, generateStage, stageById } from '../../src/stage/index.ts';
import { SOGGY } from '../../src/stage/place/soggy.ts';

let stage: StageData, ground: Ground; const { from, to } = SOGGY.plan.joker, L = SOGGY.plan.length;
beforeAll(async () => { stage = await generateStage(stageById('soggy-1')!); ground = createGround(stage); }, 60000);

/** the computer drives a whole race and takes the longer way in this lap (0: never) */
function race(car: CarId, when: number) {
  const v = createVehicle(stage, ground, car), c = v.state, main = createBot(stage, 0.92, car), side = createBot({ ...stage, road: stage.joker! }, 0.92, car), rules = new Laps(stage), laps: number[] = [0]; let t = 0, wide = 0, back = 0;
  v.setAutoGears(true); v.place(0, 0); while (c.s < stage.road.length && t < 400) {
    const q = c.s % L, long = Math.floor(c.s / L) + 1 === when && q > from - 45 && q < to + 10, was = c.s; v.step(1 / 240, (long ? side : main).control(c, 1 / 240), []); t += 1 / 240; back = Math.max(back, was - c.s); wide = Math.max(wide, Math.abs(c.d)); if (rules.step(c) === 'lap') laps.push(t);
  }
  laps.push(t); return { rules, wide, back, laps: laps.slice(1).map((x, i) => x - laps[i]!) };
}

test('four laps are one road that lies on itself, and the picture has it once', () => {
  const { road, once } = stage; expect(road.length).toBe(4 * L); expect(road.lap).toBe(L); expect(once!.length).toBe(L); expect(stage.splits).toEqual([L, 2 * L, 3 * L]);
  for (const s of [0, 137, 584, 999]) for (const lap of [1, 2, 3]) for (const a of ['x', 'y', 'z', 'k', 'halfL'] as const) expect(Math.abs(road[a][s + 90]! - road[a][s + 90 + lap * L]!)).toBeLessThan(1e-3);
  expect(Math.abs(once!.y[90]! - once!.y[90 + L]!)).toBeLessThan(1e-3); let turn = 0; for (let i = 1; i < road.count; i++) turn = Math.max(turn, Math.abs(road.psi[i]! - road.psi[i - 1]!)); expect(turn).toBeLessThan(0.12);
});

test('part of it is tar and part is earth, for the wheels as for the eye; the longer way is earth and belongs to nobody else', () => {
  const hit = { y: 0, nx: 0, ny: 1, nz: 0, surface: Surface.Gravel as number, wet: 0, s: 0, d: 0 } as Parameters<Ground['sample']>[2], at = (r: StageData['road'], s: number) => ground.sample(r.x[s + 90]!, r.z[s + 90]!, hit).surface;
  expect(at(stage.road, 40)).toBe(Surface.Tarmac); expect(at(stage.road, 300)).toBe(Surface.Gravel); expect(at(stage.joker!, 150)).toBe(Surface.Gravel); expect(at(stage.joker!, 205)).toBe(Surface.Water); // the duck pond
  for (let s = from + SOGGY.plan.joker.ease; s < to - SOGGY.plan.joker.ease; s += 5) { const i = s + 90; expect(Math.hypot(stage.joker!.x[i]! - stage.road.x[i]!, stage.joker!.z[i]! - stage.road.z[i]!)).toBeGreaterThan(SOGGY.plan.half + SOGGY.plan.joker.half + 4); }
});

test('the longer way costs two to six seconds, counts once, and whoever forgets it pays ten', () => {
  for (const car of ['vesper', 'pip'] as const) {
    const without = race(car, 0), with_ = race(car, 2); expect(without.laps).toHaveLength(4); expect(without.rules.jokers).toBe(0); expect(without.rules.penalty).toBe(FORGOTTEN); expect(with_.rules.jokers).toBe(1); expect(with_.rules.penalty).toBe(0);
    const cost = with_.laps[1]! - without.laps[1]!; expect(cost).toBeGreaterThan(2); expect(cost).toBeLessThan(6); expect(Math.abs(with_.laps[3]! - without.laps[3]!)).toBeLessThan(0.2);
    for (const r of [without, with_]) { expect(r.wide).toBeLessThan(3); expect(r.back).toBeLessThan(2); }
  }
}, 60000);

test('nothing solid stands on the road or on the longer way, and a board says where it goes off', () => {
  const { circles, segments } = stage.colliders, clear = (r: StageData['road'], x: number, z: number) => { let d = 1e9; for (let i = 90; i < 90 + L; i++) d = Math.min(d, Math.hypot(r.x[i]! - x, r.z[i]! - z) - (r === stage.joker && r.x[i] !== stage.road.x[i] ? r.halfL[i]! : Math.min(stage.road.halfL[i]!, stage.road.halfR[i]!))); return d; };
  for (let i = 0; i < circles.length; i += 5) for (const r of [stage.road, stage.joker!]) expect(clear(r, circles[i]!, circles[i + 1]!) - circles[i + 2]!).toBeGreaterThan(0.2);
  for (let i = 0; i < segments.length; i += 7) for (const q of [0, 0.5, 1]) for (const r of [stage.road, stage.joker!]) expect(clear(r, segments[i]! + (segments[i + 2]! - segments[i]!) * q, segments[i + 1]! + (segments[i + 3]! - segments[i + 1]!) * q)).toBeGreaterThan(0.2);
  const boards = stage.props.filter(p => p.type === 'joker_R'); expect(boards.length).toBeGreaterThan(1); expect(boards[0]!.s).toBeLessThan(from); expect(stage.props.filter(p => p.type === 'tyres').length).toBeGreaterThan(20); expect(stage.props.filter(p => p.type === 'duck').length).toBeGreaterThan(3);
});

test('whoever only holds "go" and has the car do the rest is taken the longer way, once, and is not punished', () => {
  const v = createVehicle(stage, ground, 'vesper'), c = v.state, rules = new Laps(stage), in_: number[] = []; let t = 0; v.setAids(LEVELS.full); v.setAutoGears(true); v.place(1, 0);
  while (c.s < stage.road.length && t < 400) { v.turnOff(rules.due(c)); v.step(1 / 240, { steer: 0, throttle: 1, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }, []); t += 1 / 240; if (rules.step(c) === 'joker') in_.push(rules.lap); }
  expect(t).toBeLessThan(300); expect(in_).toEqual([2]); expect(rules.penalty).toBe(0);
}, 60000);
