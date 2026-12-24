import { expect, test } from 'bun:test';
import { CARS, CAR_SPEC, Hit, Surface, type CarId, type SimEvent } from '../../src/contracts';
import { referenceTime } from '../../src/sim';
import { tuningFor } from '../../src/sim/tuning';
import { dt, fixture, gas, run, winding } from './fixture';
import { jump, lap, slipAngle, sprint } from './measure';

test('default Vesper keeps the pre-garage medal and comparison times', () => {
  // This road is independent of the evolving stage generator. These are
  // unrounded times recorded before adding the other three cars.
  const f = fixture(Surface.Gravel,undefined,winding);
  const skills = [.35,.75,.8,1];
  const expected = [112.26651873768252,100.74067452416799,99.65831308794505,95.84729526213015];
  expect(skills.map(skill=>referenceTime(f.stage,f.ground,skill))).toEqual(expected);
  for (const id of CARS) {
    expect(referenceTime(f.stage,f.ground,.8,id)).toBeCloseTo(lap(f.stage,f.ground,.8,false,id).time,10);
  }
});

const mass = { vesper: 1230, tarn: 1230, trophee: 1650, dorata: 1400, lama: 960, dado: 1130, bock: 1100, fubuki: 1230, oni: 1230, baram: 1260 };
const top = { vesper: 190, tarn: 190, trophee: 265, dorata: 240, lama: 187, dado: 185, bock: 209, fubuki: 195, oni: 191, baram: 206 };

for (const id of CARS) {
  test(`${id} wheel centres, static weight, body, roof and bumper match the model`, () => {
    const spec = CAR_SPEC[id], [width,height,length] = spec.size;
    const { chassis, crash } = tuningFor(id);
    const f = fixture();
    f.stage.colliders.segments = Float32Array.of(-4,-30,4,-30,.1,1.8,Hit.Wall);
    const v = f.vehicle(id), c = v.state;
    expect(chassis.roof).toBe(height);
    expect(chassis.radius).toBe(spec.radius);
    expect(crash.radius*2).toBe(width);
    expect(crash.end+crash.radius).toBeCloseTo(length/2,10);
    for (const [i,w] of c.wheels.entries()) {
      expect(w.px).toBe((i%2 ? 1 : -1)*spec.track/2);
      expect(w.pz).toBe((i<2 ? -1 : 1)*spec.wheelbase/2);
    }
    run(v,120,gas(0));
    expect(c.wheels.reduce((a,w)=>a+w.load,0)).toBeCloseTo(mass[id]*9.81,0);
    const events: SimEvent[] = [];
    for (let i=0; i<300 && !events.some(e=>e.type==='impact'); i++) v.step(dt,gas(),events);
    expect(events.some(e=>e.type==='impact' && e.kind===Hit.Wall)).toBe(true);
    expect(c.s).toBeWithin(30-.1-length/2-.05,30-.1-length/2+.01);
  });

  test(`${id} engine, top gear and landing`, () => {
    const v = fixture(Surface.Tarmac).vehicle(id), c = v.state;
    const full = gas(), events: SimEvent[] = [];
    v.setHeld(true);
    let maxRpm = 0, maxBoost = 0, maxSpeed = 0;
    for (let i=0; i<2400; i++) {
      if (i===90) v.setHeld(false);
      v.step(dt,full,events);
      maxRpm = Math.max(maxRpm,c.rpm);
      maxBoost = Math.max(maxBoost,c.boost);
      maxSpeed = Math.max(maxSpeed,c.speed*3.6);
    }
    expect(maxRpm).toBe(CAR_SPEC[id].limit);
    if (id==='dorata' || id==='lama') expect(maxBoost).toBe(0);
    else expect(maxBoost).toBeGreaterThan(.85);
    expect(c.gear).toBe(6);
    expect(maxSpeed).toBeWithin(top[id]-4,top[id]+4);
    const j = jump(undefined,id);
    expect(j.airtime).toBeGreaterThan(1);
    expect(j.upright).toBe(true);
    expect(j.exit/j.takeoff).toBeWithin(.9,1.05);
    expect(Math.abs(j.settled)).toBeLessThan(.025);
  });
}

// Approach at the same speed, apply a fixed step of lock, then open the
// steering and accelerate out. Measure response and recovery separately.
function corner(id: CarId) {
  const v = fixture().vehicle(id), c = v.state;
  const events: SimEvent[] = [];
  for (let i=0; i<600 && c.speed<20; i++) v.step(dt,gas(),events);
  let entry = 0, peak = 0;
  for (let i=0; i<210; i++) {
    v.step(dt,gas(i<45 ? .48 : .85,i<60 ? -.62 : 0),events);
    if (i===12) entry = c.angVel[1];
    peak = Math.max(peak,Math.abs(slipAngle(c)));
  }
  expect(Math.abs(slipAngle(c))).toBeLessThan(1);
  expect(peak).toBeLessThan(18);
  return {entry,peak};
}

test('distinct assisted turn-in, tail response and gravel launches', () => {
  const v = corner('vesper'), t = corner('tarn'), heavy = corner('trophee'), sharp = corner('dorata');
  expect(t.peak).toBeGreaterThan(v.peak+.5);
  expect(heavy.entry).toBeLessThan(v.entry*.88);
  expect(sharp.entry).toBeGreaterThan(v.entry*1.1);
  expect(sharp.peak).toBeGreaterThan(t.peak);
  const [a,b,c,d] = CARS.map(id=>sprint(Surface.Gravel,undefined,id));
  expect(Math.abs(a.time-b.time)).toBeLessThan(.1);
  expect(c.time).toBeLessThan(a.time*.9);
  expect(c.distance).toBeGreaterThan(a.distance+1);
  expect(d.time).toBeWithin(c.time,a.time);
});
