import { expect, test } from 'bun:test';
import { CAR_SPEC, type Vec3 } from '../../src/contracts.ts';
import { endOfCord, finale, lip } from '../../src/gfx/opening/actor.ts';
import { drive, pip } from '../../src/gfx/opening/drive.ts';
import { Pose } from '../../src/gfx/opening/motion.ts';
import { SCALE } from '../../src/gfx/opening/score.ts';

test('the lift carries both samples and the tyres roll the length of the ramp', () => {
  const now = new Pose().shift(0,.15,0), before = new Pose().shift(0,.2,0);
  const pose = Array.from({length:9},() => new Pose()), at = pose.map((): Vec3 => [0,0,0]);
  const sample = drive('pip',pip([now,before]));
  sample(17.5,0,pose,at); expect(pose[0].row[7]).toBeCloseTo(.412,6);
  sample(17.48,1,pose,at); expect(pose[0].row[7]).toBeCloseTo(.462,6);
  sample(18.5,0,pose,at);
  const metres = (pose[0].row[3]+1.68)*SCALE;
  expect(metres).toBeGreaterThan(.5);
  expect(pose[1].row[5]*SCALE).toBeCloseTo(Math.cos(metres/CAR_SPEC.pip.radius),4);
  const first = pose.map(p => p.row.slice());
  sample(20.1,1,pose,at); sample(18.5,0,pose,at);
  expect(pose.map(p => p.row)).toEqual(first);
});

test('the last bite grips the line through the click, even after a seek', () => {
  const p = Array.from({length:7},()=>new Pose()), end = endOfCord();
  const height = end(93.25)[1];
  for (let i=0; i<=75; i++) {
    const t = 93.25+i/60;
    finale(t,p); end(1.5);
    expect(end(t)).toEqual(p[4].point(...lip,[0,0,0]));
  }
  expect(end(94.5)[1]).toBeLessThan(height-.055);
  expect(end(94.4)[1]).toBeGreaterThan(end(94.5)[1]);
});
