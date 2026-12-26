import { expect, test } from 'bun:test';
import { RALLY_CARS, CAR_SPEC, Hit, Surface, type CarId, type SimEvent } from '../../src/contracts';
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
  const times = skills.map(skill=>referenceTime(f.stage,f.ground,skill));
  // Other systems' maths libraries round the last digits of a sine or a power differently.
  if (process.platform === 'linux') expect(times).toEqual(expected);
  else times.forEach((time,i)=>expect(time).toBeCloseTo(expected[i],9));
  for (const id of RALLY_CARS) {
    expect(referenceTime(f.stage,f.ground,.8,id)).toBeCloseTo(lap(f.stage,f.ground,.8,false,id).time,10);
  }
});

const mass = { vesper: 1230, tarn: 1230, trophee: 1650, dorata: 1400, lama: 960, dado: 1130, bock: 1100, fubuki: 1230, oni: 1230, baram: 1260, pip: 880, bull: 1480, bogey: 1010, citizen: 1060, errand: 1290, dripper: 1560, teatime: 1290, twostep: 1750 };
const top = { vesper: 190, tarn: 190, trophee: 265, dorata: 240, lama: 187, dado: 185, bock: 209, fubuki: 195, oni: 191, baram: 206, pip: 154, bull: 168, bogey: 178, citizen: 192, errand: 166, dripper: 156, teatime: 200, twostep: 205 };

for (const id of RALLY_CARS) {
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
    if (CAR_SPEC[id].electric) expect(maxRpm).toBeWithin(.9*CAR_SPEC[id].limit,CAR_SPEC[id].limit); else expect(maxRpm).toBe(CAR_SPEC[id].limit); // no engine that howls while the car is held
    if (['dorata','lama','pip','bull','bogey','citizen','errand','dripper','teatime','twostep'].includes(id)) expect(maxBoost).toBe(0);
    else expect(maxBoost).toBeGreaterThan(.85);
    expect(c.gear).toBe(CAR_SPEC[id].electric ? 1 : 6);
    expect(maxSpeed).toBeWithin(top[id]-4,top[id]+4);
    const j = jump(undefined,id);
    expect(j.airtime).toBeGreaterThan(id==='pip' ? .9 : 1); // the banger comes to the ramp more slowly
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
  const [a,b,c,d] = RALLY_CARS.map(id=>sprint(Surface.Gravel,undefined,id));
  expect(Math.abs(a.time-b.time)).toBeLessThan(.1);
  expect(c.time).toBeLessThan(a.time*.9);
  expect(c.distance).toBeGreaterThan(a.distance+1);
  expect(d.time).toBeWithin(c.time,a.time);
});

test('the electric car: all its push from standstill, no gears to change, and the foot off slows it down and charges', () => {
  const v = fixture().vehicle('twostep'), c = v.state, events: SimEvent[] = []; v.setHeld(true); for (let i=0; i<30; i++) v.step(dt,gas(),events);
  expect([c.speed,c.rpm,c.gear]).toEqual([0,0,1]); expect(c.power).toBeGreaterThan(.4); v.setHeld(false); v.setAutoGears(false);
  let t = 0, asked = 0; while (c.speed < 100/3.6 && t < 6) { v.step(dt,{...gas(),shiftUp:asked%30===0,shiftDown:asked%30===15},events); asked++; t += dt; }
  expect(t).toBeLessThan(4.4); expect(c.power).toBeWithin(.8,1.001); expect(c.gear).toBe(1); expect(c.shifting || c.limiter).toBe(false);
  const rolling = (id: 'twostep' | 'oni') => { const w = fixture().vehicle(id), s = w.state; while (s.speed < 25) w.step(dt,gas(),events.slice()); let u = 0; while (s.speed > 12 && u < 30) { w.step(dt,gas(0),[]); u += dt; } return [u,s.power ?? 0] as const; };
  const [mine,power] = rolling('twostep'), [theirs,none] = rolling('oni'); expect(mine).toBeLessThan(.6*theirs); expect(power).toBeWithin(-1,-.4); expect(none).toBe(0);
  while (c.speed > .01) v.step(dt,gas(0,0,1),events); for (let i=0; i<180; i++) v.step(dt,gas(0,0,1),events); expect(c.gear).toBe(-1); expect(c.speed*3.6).toBeWithin(-50,-15); expect(c.power).toBeGreaterThan(0);
  for (let i=0; i<150; i++) v.step(dt,gas(),events); expect(c.gear).toBe(1); expect(c.speed).toBeGreaterThan(5); expect(events.filter(e => e.type === 'shift' || e.type === 'backfire')).toEqual([]);
});

test('the electric car charges all the while it brakes, also with a foot hard down on loose ground', () => {
  for (const surface of [Surface.Gravel,Surface.Snow,Surface.Tarmac]) for (const foot of [.4,1]) {
    const v = fixture(surface).vehicle('twostep'), c = v.state; while (c.speed < 25) v.step(dt,gas(),[]);
    for (let i=0; i<12; i++) v.step(dt,gas(0,0,foot),[]);
    while (c.speed > 10) { v.step(dt,gas(0,0,foot),[]); expect(c.power).toBeWithin(-1.001,-.6); }
  }
});
