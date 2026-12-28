import { expect, test } from 'bun:test';
import type { Controls, RoadData, StageData, VehicleState } from '../../src/contracts.ts';
import { FORGOTTEN, Laps } from '../../src/game/laps.ts';
import { Rescue, arrived, room } from '../../src/game/rescue.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { testStage } from '../../src/game/teststage.ts';
import { createGround } from '../../src/stage/index.ts';

/** Open country (docs/DUST-RUN.md): a faint track with a band beside it in which everybody may go where they like. Roads without a band stay what they were */
const stage = testStage(), ground = createGround(stage), plain = stage.road, band = (l: number, r: number): RoadData => ({ ...plain, wide: [new Float32Array(plain.count).fill(l), new Float32Array(plain.count).fill(r)] });
const go: Controls = { steer: 0, throttle: 1, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false };
/** seconds until somebody comes to help a car that drives along so far beside the middle; 99: nobody does */
function helped(road: RoadData, d: number, s = 100): number {
  const rescue = new Rescue(), car: VehicleState = vehicleState(); car.d = d; car.s = s; car.gear = 3; car.vel[2] = -30;
  for (let n = 1; n < 120 * 20; n++) { car.pos[2] -= 30 / 120; if (rescue.step(car, go, road, ground, 1 / 120) !== 'no') return n / 120; } return 99;
}

test('in the band nobody is fetched back, beyond it after three seconds, on each side as far as that side goes', () => {
  const road = band(90, 45); for (const d of [0, 30, -60, -89, 44]) expect(helped(road, d)).toBe(99);
  for (const d of [-91, 46, 120]) expect(helped(road, d)).toBeCloseTo(3, 1);
  expect(room(road, 200, -1)).toBe(90); expect(room(road, 200, 1)).toBe(45);
});
test('a road without a band is what it was: twenty metres beside it', () => {
  for (const d of [0, 6, -19.9, 19.9]) expect(helped(plain, d)).toBe(99); for (const d of [-20.1, 20.1, 60]) expect(helped(plain, d)).toBeCloseTo(3, 1); expect(room(plain, 200, 1)).toBe(plain.halfR[200]!);
});
test('the finish counts across the whole band, and within fifteen metres of every other road', () => {
  const at = (road: RoadData, d: number, s = plain.length + 0.5) => arrived(road, { s, d }), road = band(90, 45);
  expect([-89, -30, 0, 44].map(d => at(road, d))).toEqual([true, true, true, true]); expect([-91, 46].map(d => at(road, d))).toEqual([false, false]); expect(at(road, 0, plain.length - 0.5)).toBe(false);
  expect([-14.9, 0, 14.9].map(d => at(plain, d))).toEqual([true, true, true]); expect([-15.1, 15.1].map(d => at(plain, d))).toEqual([false, false]);
  expect(at(band(5, 5), 14)).toBe(true); // a narrow band takes nothing away
});
test('a second way on a road without laps is no joker: nobody pays for not having taken it', () => {
  const fork: StageData = { ...stage, joker: plain }; expect(new Laps(fork).penalty).toBe(0); expect(new Laps(fork).due(vehicleState())).toBe(false);
  expect(new Laps({ ...fork, road: { ...plain, lap: plain.length } }).penalty).toBe(FORGOTTEN); expect(new Laps(stage).penalty).toBe(0);
});
