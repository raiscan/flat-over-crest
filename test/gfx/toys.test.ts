import { expect, test } from 'bun:test';
import { CAR_SPEC, type Vec3 } from '../../src/contracts.ts';
import { endOfCord, finale, lip } from '../../src/gfx/opening/actor.ts';
import { drive, pip } from '../../src/gfx/opening/drive.ts';
import { feet } from '../../src/gfx/opening/flock.ts';
import { Pose } from '../../src/gfx/opening/motion.ts';
import { buildWorks } from '../../src/gfx/opening/works.ts';
import { lamp } from '../../src/gfx/opening/works/lamp.ts';
import { heat } from '../../src/gfx/opening/bulb.ts';
import { SCALE, LAMP } from '../../src/gfx/opening/score.ts';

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
test('three pairs of bearings share their axles and the latch arrests the three rings', () => {
  const { k, motion } = buildWorks([lamp()],false);
  const [a,b,c] = ['tachometer','brake disc','steering wheel'].map(name => motion.pair(k.names.indexOf(name))[0]);
  for (const t of [1.5,3.78,6.9,48.44,50.44,87.82,88.5]) {
    motion.sample(t);
    for (const [p,q,h] of [[a,b,[1.39,0,0]],[b,c,[0,1.083,0]]] as const) {
      const x = LAMP[0]+h[0], y = LAMP[1]+h[1], z = LAMP[2];
      const u = p.point(x,y,z,[0,0,0]), v = q.point(x,y,z,[0,0,0]);
      for (let j=0;j<3;j++) expect(u[j]).toBeCloseTo(v[j],5);
    }
  }
  for (const p of [a,b,c]) expect(p.row).toEqual(new Pose().row);
  expect(heat(1.49)).toBe(0);
  expect(heat(1.61)).toBeLessThan(heat(2.3));
  expect(heat(94.49)).toBe(1);
  expect(heat(94.5)).toBe(0);
});

test('a planted hoof moves with the tread and returns to its pin off duty', () => {
  const p = Array.from({length:21},()=>new Pose());
  p[0].scale(.155).turn('y',Math.PI);
  const foot = (d?:number) => {
    feet(p,d);
    return p[11].point(-.105,0,-.2735,[0,0,0]);
  };
  const a = foot(0), b = foot(.49*.1/.155);
  expect(b[2]-a[2]).toBeCloseTo(-.049,5);
  expect(b[1]).toBeCloseTo(0,5);
  expect(foot()[2]).toBeCloseTo(.2735*.155,5);
});
