import { expect, test } from 'bun:test';
import { CAR_SPEC, type Vec3 } from '../../src/contracts.ts';
import { endOfCord, finale, lip } from '../../src/gfx/opening/actor.ts';
import { drive, pip } from '../../src/gfx/opening/drive.ts';
import { height } from '../../src/gfx/atlas/relief.ts';
import { traffic } from '../../src/gfx/opening/traffic.ts';
import { Axles } from '../../src/gfx/opening/road.ts';
import { cars, callTime } from '../../src/gfx/opening/calls.ts';
import { programme } from '../../src/gfx/opening/works/index.ts';
import { beasts } from '../../src/gfx/opening/stands.ts';
import { feet, flock, sleigh } from '../../src/gfx/opening/flock.ts';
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

test('the parcels clear the red post and settle separately before the end of the shot', () => {
  const lift = new Pose(), cast = cars('fjell',()=>[lift,lift]);
  const sample = cast.get('flatpack')!.roles[0], pose = Array.from({length:14},()=>new Pose());
  const at = pose.map(():Vec3=>[0,0,0]);
  at[10]=[.315,1.5075,1.42]; at[11]=[-.265,1.589,.9]; at[12]=[.31,1.5075,.56]; at[13]=[-.29,1.5075,.79];
  for (let i=0;i<=110;i++) {
    sample(40.38+i*.01,0,pose,at);
    for (let j=10;j<=13;j++) {
      const r = pose[j].row;
      if (Math.abs(r[3]+.281)<.033) expect(r[7]).toBeGreaterThan(2.119);
    }
  }
  for (let j=10;j<=13;j++) {
    const r = pose[j].row;
    expect(r[7]).toBeCloseTo(1.857,5);
    expect(r[3]).toBeGreaterThan(-.23); expect(r[3]).toBeLessThan(.24);
    for (let k=10;k<j;k++) expect(Math.abs(r[3]-pose[k].row[3])).toBeGreaterThan(.1);
  }
});

test('the tape repeats its route while the tyre keeps turning', () => {
  const run = cars('island',()=>undefined).get('cricket')!.roles[0];
  const p = Array.from({length:14},()=>new Pose()), at = p.map(():Vec3=>[0,0,0]);
  run(76.2,0,p,at);
  const car = p[0].row.slice(), tyre = p[1].row.slice();
  run(78.73,1,p,at);
  for (let i=0;i<12;i++) expect(p[0].row[i]).toBeCloseTo(car[i],5);
  expect(p[1].row).not.toEqual(tyre);
});

test('all seventeen closing drives stay on dry card and carry their own wheel phase', () => {
  let count = 0;
  traffic(undefined,(_land,id,_number,run)=>{
    const a = new Axles(CAR_SPEC[id]);
    if (!run(85.69,a,0)) return;
    count++;
    for (let i=0;i<36;i++) {
      const s = run(84+i/10,a,0)!.row;
      expect(height('village',s[3],s[11])).toBeGreaterThan(.018);
      const d = a.distance;
      run(86.41,a,1); run(84+i/10,a,0);
      expect(a.distance).toBe(d);
    }
  });
  expect(count).toBe(17);
});

test('every passenger has a pin in both moulds', () => {
  const pins = [...flock,sleigh,...beasts.map(b=>[b.land,b.piece] as const)];
  for (const small of [false,true]) {
    for (const [land,works] of programme()) {
      const seats = pins.filter(([on])=>on===land);
      if (!seats.length) continue;
      const { k } = buildWorks(works,small);
      for (const [,piece] of seats) expect(k.names).toContain(piece);
    }
  }
});

test('the Twostep rides up with the first crest and leaves without a step', () => {
  const { k,motion } = buildWorks(programme('jarvi').get('jarvi')!,false);
  const seat = motion.pair(k.names.indexOf('crest 0'));
  const jump = cars('jarvi',()=>seat).get('twostep')!.roles[0];
  const poses = Array.from({length:14},()=>new Pose()), at = poses.map((): Vec3=>[0,0,0]);
  const height = (t:number, prev:0|1)=>{
    expect(jump(54+t,prev,poses,at)).toBe(true);
    return poses[0].row[7];
  };
  motion.at(3.43,3.17);
  expect(height(3.43,0)-height(3.17,1)).toBeCloseTo(seat[0].row[7]-seat[1].row[7],5);
  motion.at(3.64,3.639);
  expect(Math.abs(height(3.64,0)-height(3.639,1))).toBeLessThan(.002);
  expect(height(4.605,0)).toBeGreaterThan(1.1);
});

test('the live cast shares six cars without losing a role or replacing a close-up', () => {
  const seat = () => [new Pose(),new Pose()] as const;
  const all = cars(undefined,seat), live = cars(undefined,seat,true);
  const roles = (cast:typeof all) => [...cast.values()].reduce((n,c)=>n+c.roles.length,0);
  expect(all.size).toBe(18); expect(live.size).toBe(6);
  expect(roles(live)).toBe(roles(all));
  for (const job of live.values()) {
    expect(job.number).toBe(all.get(job.id)!.number);
    expect(callTime[job.id]).toBeDefined();
  }
  expect([...cars('sakura',seat,true).keys()]).toEqual(['fubuki','oni','citizen','baram']);
});
