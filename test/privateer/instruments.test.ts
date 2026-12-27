/** Questions the drawings answer. Exercise the two-speed lorry, the motors and the full range,
 * including a change of driven axle and a change in what limits the stopping distance. */
import { expect, test } from 'bun:test';
import { readMotor } from '../../src/game/privateer.ts';
import { PRIVATE_CARS } from '../../src/shared/privateer/cars.ts';
import { bump, gears, lean, shares, wind } from '../../src/sim/instruments.ts';
import { bench, distance, tuned, type Build } from '../../src/sim/workshop.ts';

test('all the cars stay on the graph. A gear change keeps its road speed and drops the revs', () => {
  for (const id of PRIVATE_CARS) {
    const t = tuned(readMotor({id})!), points = gears(t);
    for (let i=2; i<points.length; i+=2) {
      expect(points[i][1]).toBeLessThan(points[i-1][1]);
      expect(points[i][0]).toBeCloseTo(points[i-1][0],6);
    }
    expect(points.at(-1)![1]).toBe(t.drive.limit);
    const split = shares(id,t,true);
    expect(split.reduce((a,b)=>a+b)).toBeCloseTo(100,6);
    expect(Math.min(...split)).toBeGreaterThanOrEqual(0);
    const height = bump(id,t).map(p=>p[1]);
    expect(Math.max(...height)).toBeGreaterThan(3);
    expect(Math.min(...height)).toBeLessThan(0);
    expect(lean(id,t).degrees).toBeGreaterThan(0);
    expect(wind(id,t,100).at(-1)![2]).toBeGreaterThan(0);
  }
});

test('drive follows the chosen wheels. A spinning inside tyre gives up some of its share to the other side', () => {
  const id = 'vesper', m = readMotor({id})!;
  const front = tuned({...m,kit:{ drive:'front' }}), rear = tuned({...m,kit:{ drive:'rear',diff:'plate' }});
  expect(shares(id,front,false)).toEqual([50,50,0,0]);
  expect(shares(id,rear,false)).toEqual([0,0,50,50]);
  const [l,r,outside,inside] = shares(id,rear,true);
  expect(l+r).toBe(0); expect(outside).toBeGreaterThan(inside);
  expect(outside).toBeGreaterThan(shares(id,tuned({...m,kit:{drive:'rear'}}),true)[2]);
});

test('the dampers settle the nose, the bars check lean and the floor trades less drag for more load', () => {
  const id = 'pip', m = readMotor({id})!, t = tuned(m);
  const settle = (x:Build) => bump(id,tuned(x)).findLastIndex(p=>Math.abs(p[1])>3);
  expect(settle({...m,parts:{suspension:3}})).toBeLessThan(settle(m));
  const low = lean(id,tuned({...m,parts:{suspension:2},knobs:{height:-1},kit:{bars:'bars'}}));
  expect(low.degrees).toBeLessThan(lean(id,t).degrees);
  expect(low.lift).toBeLessThan(lean(id,t).lift);
  const a = wind(id,t,160), b = wind(id,tuned({...m,kit:{floor:'floor'}}),160);
  expect(a[0][1]).toBe(t.chassis.mass);
  expect(b.at(-1)![1]-b[0][1]).toBeGreaterThan(a.at(-1)![1]-a[0][1]);
  expect(b.at(-1)![2]).toBeLessThan(a.at(-1)![2]);
});

test('the stop on gravel is the one on the card. Better brakes earn their keep on tarmac', () => {
  const m = readMotor({id:'vesper'})!;
  const stop = (m:Build,miles=true) => {
    const measure = distance(m,miles);
    for (;;) { const next = measure.next(); if (next.done) return next.value; }
  };
  const [gravel,tar,snow] = stop(m), [,better] = stop({...m,parts:{brakes:2}});
  expect(gravel).toBe(bench(m).sixty.stop);
  expect(stop(m,false)[0]).toBe(bench(m).stop);
  expect(tar).toBeLessThan(gravel); expect(snow).toBeGreaterThan(gravel);
  expect(better).toBeLessThan(tar);
});
