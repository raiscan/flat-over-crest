import { expect, test } from 'bun:test';
import { updateSpectator } from '../../src/gfx/props/crowd.ts';
import { direct } from '../../src/gfx/props/fair.ts';
import { layOut } from '../../src/gfx/props/layout.ts';
import { inHand, POSE_STRIDE, writePose } from '../../src/gfx/props/pose.ts';
import { HILLS } from '../../src/shared/climb.ts';
import { CheeseRun } from '../../src/sim/cheese.ts';
import { createGround, generateStage } from '../../src/stage/index.ts';

const hill = HILLS.find(h => h.hill === 'cheese')!, stage = await generateStage(hill), ground = createGround(stage);

test('a flag, four people for the giant and one pair for each ordinary cheese', () => {
  const { people } = layOut(stage, ground), race = new CheeseRun(hill, ground);
  const starter = people.find(p => p.duty?.role === 'starter' && !p.duty.station)!;
  const poses = new Float32Array(people.length * POSE_STRIDE);
  race.reset(2);
  const show = () => {
    for (let i = 0; i < people.length; i++) {
      const p = people[i];
      updateSpectator(p, ground, 1 / 60, null);
      direct(p, race.live, null, ground);
      writePose(poses, i, p, race.live.tick / 120, true);
    }
  };
  show();
  expect(poses.every(Number.isFinite)).toBeTrue();
  expect(inHand(starter)).toBe(2);
  expect(starter.duty!.signal).toBe(1);
  const wheel = race.live.wheels[2];
  expect(wheel.kind).toBe('giant');
  const team = people.filter(p => p.duty?.wheel === wheel);
  expect(team).toHaveLength(4);
  expect(people.filter(p => p.duty?.wheel === race.live.wheels[1])).toHaveLength(2);
  for (let i = 0; i < 200; i++) race.step(0, false);
  show();
  expect(starter.duty!.signal).toBe(0);
  expect(team.every(p => p.duty!.bend > .94)).toBeTrue();
  for (let i = 0; i < 500; i++) race.step(0, false);
  show();
  expect(Math.abs(starter.x)).toBeGreaterThan(hill.width);
  expect(team.every(p => p.duty!.wheel !== wheel)).toBeTrue();
  expect(poses.every(Number.isFinite)).toBeTrue();
});
