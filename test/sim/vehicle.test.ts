import { expect, test } from 'bun:test';
import { AIDS, CARS, CAR_SPEC, Hit, Surface, type Aids, type SimEvent } from '../../src/contracts';
import { Rng } from '../../src/shared/rng';
import { createBot, referenceTime } from '../../src/sim';
import { Contacts } from '../../src/sim/collisions';
import { tuningFor } from '../../src/sim/tuning';
import { dt, fixture, gas, run, winding } from './fixture';
import { frameCost, jump, slide, slipAngle, sprint, tree, windingLap } from './measure';

test('ride height, static load and reset after a turn', () => {
  const v = fixture().vehicle(), c = v.state;
  run(v,180,gas(0));
  expect(Math.abs(c.pos[1])).toBeLessThan(.002);
  for (const w of c.wheels) {
    expect(w.contact).toBe(true);
    expect(Math.abs(w.travel)).toBeLessThan(.002);
    expect(w.load).toBeCloseTo(1230*9.81/4,-1);
  }
  run(v,210,gas(.9,-.45));
  v.place(44,1);
  expect(c.s).toBeCloseTo(44); expect(c.d).toBeCloseTo(1);
  expect(c.speed).toBe(0); expect(c.angVel).toEqual([0,0,0]);
  expect(c.wheels.every(w=>w.spin===0 && w.steer===0)).toBe(true);
});

test('held start, boost, limiter, automatic shift and reverse', () => {
  const v = fixture().vehicle(), c = v.state, events: SimEvent[] = [];
  v.setHeld(true);
  let limiter = false;
  for (let i=0; i<120; i++) { v.step(dt,gas(),events); limiter ||= c.limiter; }
  expect(limiter).toBe(true); expect(c.rpm).toBeGreaterThan(7000);
  expect(c.boost).toBeGreaterThan(.5); expect(c.s).toBeCloseTo(0);
  v.setHeld(false);
  run(v,200,gas(),events);
  expect(events.some(e=>e.type==='shift' && e.from===1 && e.to===2)).toBe(true);
  expect(events.some(e=>e.type==='backfire')).toBe(true);
  run(v,320,gas(0,0,1));
  expect(c.gear).toBe(-1); expect(c.speed).toBeLessThan(-2);
  run(v,300,gas());
  expect(c.gear).toBeGreaterThan(0); expect(c.speed).toBeGreaterThan(1);
});

test('manual shift edges survive sub-tick input, including neutral and reverse', () => {
  const v = fixture().vehicle(), c = v.state;
  v.setAutoGears(false);
  v.step(.001,{...gas(0),shiftDown:true},[]);
  run(v,15,gas(0));
  expect(c.gear).toBe(0);
  run(v,60,gas()); expect(c.speed).toBeCloseTo(0);
  v.step(dt,{...gas(0),shiftDown:true},[]);
  run(v,90,gas());
  expect(c.gear).toBe(-1); expect(c.speed).toBeLessThan(-2);
});

test('gravel and tarmac launches, squat, braking distance and dive', () => {
  const gravel = sprint(Surface.Gravel), dry = sprint(Surface.Tarmac), wet = sprint(Surface.WetTarmac);
  expect(gravel.time).toBeWithin(4.4,5.6);
  expect(dry.time).toBeWithin(3.5,4.5);
  expect(gravel.distance).toBeWithin(42,55);
  expect(dry.distance).toBeWithin(33,42);
  expect(dry.distance/wet.distance).toBeWithin(.64,.79);
  expect(gravel.squat).toBeGreaterThan(.025);
  expect(gravel.dive).toBeGreaterThan(.03);
});

test('sixth at full speed, and no tunnelling through thin barriers', () => {
  const f = fixture(Surface.Tarmac);
  f.stage.colliders.segments = Float32Array.of(-12,-1100,12,-1100,.01,2,Hit.Barrier);
  const v = f.vehicle(), c = v.state, events: SimEvent[] = [];
  for (let i=0; i<350; i++) {
    v.step(.1,gas(),events);
    if (events.some(e=>e.type==='impact')) break;
  }
  const impact = events.find(e=>e.type==='impact');
  expect(impact?.kind).toBe(Hit.Barrier);
  expect(impact!.speed*3.6).toBeWithin(183,195);
  expect(c.s).toBeLessThan(1098);
  expect(Math.abs(c.speed)).toBeLessThan(6);
});

test('left turn settles to steady lateral acceleration and loads outside springs', () => {
  const v = fixture().vehicle(), c = v.state;
  run(v,165,gas());
  for (let i=0; i<6; i++) {
    run(v,60,gas(.22,-.32));
    expect(c.speed*c.angVel[1]).toBeWithin(5.3,6.4);
    expect(c.wheels[1].travel-c.wheels[0].travel).toBeGreaterThan(.03);
    expect(c.wheels[3].slipLat).toBeGreaterThan(0);
  }
});

test('handbrake rotates the car then helped steering catches the slide', () => {
  const v = fixture().vehicle(), c = v.state;
  run(v,195,gas()); run(v,30,gas(.5,-.8,0,1));
  expect(c.wheels[2].slipLong).toBeLessThan(-10);
  expect(c.angVel[1]).toBeGreaterThan(.9);
  let peak = 0;
  for (let i=0; i<150; i++) { v.step(dt,gas(.5),[]); peak = Math.max(peak,slipAngle(c)); }
  expect(peak).toBeWithin(20,38);
  expect(Math.abs(slipAngle(c))).toBeLessThan(2);
  expect(c.speed).toBeGreaterThan(15);
});

test('unassisted opposite lock holds a powered gravel slide', () => {
  const result = slide();
  expect(result.held).toBeGreaterThan(1.5);
  expect(result.peak).toBeWithin(25,36);
  expect(result.exit).toBeGreaterThan(20);
});

test('uphill costs speed, washboard shakes the wheel and water splashes', () => {
  const flat = fixture().vehicle(), hill = fixture(Surface.Gravel,s=>.12*s).vehicle();
  run(flat,240,gas()); run(hill,240,gas());
  expect(flat.state.speed-hill.state.speed).toBeGreaterThan(1);
  const rough = fixture(Surface.Gravel,s=>.018*Math.sin(s*4)).vehicle();
  let spread = 0;
  for (let i=0; i<180; i++) {
    rough.step(dt,gas(),[]);
    spread = Math.max(spread,Math.abs(rough.state.wheels[0].load-3000));
  }
  expect(spread).toBeGreaterThan(1000);
  const water = fixture(Surface.Water).vehicle(), events: SimEvent[] = [];
  run(water,240,gas(),events);
  expect(events.some(e=>e.type==='splash')).toBe(true);
  expect(water.state.speed).toBeLessThan(flat.state.speed*.8);
});

test('120 km/h crest unloads the car', () => {
  const v = fixture(Surface.Gravel,s=>-.004*Math.min(12,Math.abs(s-130))**2).vehicle();
  let air = 0, speed = 0;
  for (let i=0; i<490; i++) {
    v.step(dt,gas(),[]);
    if (v.state.s>126 && v.state.s<134) {
      air = Math.max(air,v.state.airTime); speed = v.state.speed*3.6;
    }
  }
  expect(speed).toBeWithin(112,125); expect(air).toBeGreaterThan(.07);
});

test('1.5 m ramp near 110 km/h, full bump on landing then settled', () => {
  const j = jump();
  expect(j.takeoff).toBeWithin(105,115); expect(j.airtime).toBeGreaterThan(.9);
  expect(j.landing).toBeWithin(5,10); expect(j.compression).toBeGreaterThan(.1);
  expect(j.exit).toBeWithin(96,115); expect(j.upright).toBe(true);
  expect(Math.abs(j.settled)).toBeLessThan(.025);
});

test('100 km/h square and glancing tree impacts', () => {
  const square = tree(0), glance = tree(1.13);
  expect(square.kind).toBe(Hit.Tree); expect(square.closing*3.6).toBeWithin(98,102);
  expect(square.after).toBeLessThan(3); expect(square.s).toBeLessThan(73);
  expect(glance.after/glance.before).toBeGreaterThan(.8);
});

test('the lorry rubs along a rounded kerb without bouncing or tipping', () => {
  const tuning = tuningFor('daft'), edge = 4.3;
  const kerb = new Contacts({ circles: new Float32Array(), segments: Float32Array.of(edge,10,edge,-10,.22,.78,Hit.Kerb) },tuning);
  const speed: [number,number,number] = [5,0,-22], events: SimEvent[] = [];
  kerb.solve([edge-tuning.crash.radius,0,0],speed,0,1,0,events);
  expect(events).toHaveLength(1); expect(speed[0]).toBeCloseTo(0);
  expect(speed[2]).toBeLessThan(-18); expect(kerb.rollImpulse).toBe(0);
});

test('the handcart and the jars each take a little speed, even from a bike or a lorry', () => {
  const f = fixture();
  f.stage.colliders.segments = Float32Array.of(0,-14,0,-16,.85,1.4,Hit.Post, 0,-23,0,-23,.4,1.15,Hit.Fence);
  for (const id of ['vesper', 'conker', 'daft'] as const) {
    const v = f.vehicle(id), events: SimEvent[] = [];
    v.place(0); v.state.vel[2] = -20;
    run(v,120,gas(),events);
    expect(events.filter(e=>e.type==='impact').map(e=>e.kind)).toEqual([Hit.Post,Hit.Fence]);
    expect(v.state.s).toBeGreaterThan(32); expect(v.state.speed).toBeGreaterThan(15); expect(v.state.upsideDown).toBe(false);
  }
});

test('giving obstacles register only once, reset restores them', () => {
  const f = fixture();
  f.stage.colliders.circles = Float32Array.of(0,-25,.2,2,Hit.Post, 0,-35,.5,2,Hit.Bush, 0,-50,.4,2,Hit.Bale);
  const v = f.vehicle();
  for (let j=0; j<2; j++) {
    const events: SimEvent[] = [];
    v.place(0); run(v,300,gas(),events);
    expect(events.filter(e=>e.type==='impact').map(e=>e.kind)).toEqual([Hit.Post,Hit.Bush,Hit.Bale]);
    expect(v.state.s).toBeGreaterThan(55);
  }
});

test('identical results across irregular step sizes and after place', () => {
  const a = fixture().vehicle(), b = fixture().vehicle(), ea: SimEvent[] = [], eb: SimEvent[] = [];
  run(b,240,gas(.7,.1)); b.place(0);
  for (let i=0; i<200; i++) {
    const u = gas(.8,Math.sin(i*.1)*.5);
    a.step(.1,u,ea);
    for (const t of [.002,.023,.038,.037]) b.step(t,u,eb);
  }
  expect(b.state).toEqual(a.state); expect(eb).toEqual(ea);
});

for (const id of CARS) test(`${id} 10,000 seeded random-input seconds stay finite, grounded and energy bounded`, () => {
  const rng = new Rng(78211), events: SimEvent[] = [];
  const f = fixture(Surface.Gravel,(s,d)=>1.3*Math.sin(s*.09)+.5*Math.cos(.21*d)+.018*Math.sin(1.5*s));
  const v = f.vehicle(id), c = v.state;
  const speedLimit = id==='trophee' ? 80 : 70, { droop, bump } = tuningFor(id).chassis;
  let u = gas();
  for (let i=0; i<100000; i++) {
    if (i%500===0) { v.setAids(rng.chance(.2) ? null : Object.fromEntries(AIDS.map(a=>[a,rng.pick([0,1,2,3,4])])) as Aids); v.place(rng.range(0,100)); }
    if (rng.chance(.16)) u = gas(rng.next(),rng.range(-1,1),rng.chance(.22)?rng.next():0,rng.chance(.09)?1:0);
    events.length = 0; v.step(.1,u,events);
    const y = f.ground.height(c.pos[0],c.pos[2]);
    const norm = Math.hypot(...c.quat);
    if (!(Math.abs(norm-1)<1e-6 && Math.hypot(...c.vel)<speedLimit && Math.hypot(...c.angVel)<10 &&
      Math.abs(c.speed)<speedLimit && c.pos[1]-y>-.24 && c.pos[1]-y<5 && (c.rpm>0 || !!CAR_SPEC[id].electric && !c.rpm) && c.rpm<=CAR_SPEC[id].limit))
      throw Error('Invalid motion at frame '+i+' '+JSON.stringify(c));
    for (const w of c.wheels) if (!(w.load>=0 && w.travel>-droop-1e-9 && w.travel<bump+1e-9 && Number.isFinite(w.spin+w.slipLong+w.slipLat)))
      throw Error('Invalid wheel at frame '+i);
  }
}, 60000);

test('bun frame time stays under the 60 Hz physics budget', () => {
  expect(frameCost()).toBeLessThan(.35);
});

test('winding road, banked curve, snow, skill ordering and easy throttle-only lap', () => {
  const slow = windingLap(.5), good = windingLap(.8), fast = windingLap(1);
  expect(slow.time).toBeGreaterThan(good.time); expect(good.time).toBeGreaterThan(fast.time);
  for (const lap of [slow,good,fast,windingLap(.8,Surface.Snow),windingLap(.5,Surface.Gravel,true)]) {
    expect(lap.maxD).toBeLessThan(2); expect(lap.impacts).toBe(0);
  }
  const f = fixture(Surface.Gravel,(s,d)=>winding(s)*d,winding);
  expect(referenceTime(f.stage,f.ground,.8)).toBeWithin(80,120);
});

test('snow compresses before stopping the car and reversing frees it', () => {
  const f = fixture();
  f.stage.colliders.segments = Float32Array.of(-3,-30,3,-30,.08,2,Hit.SnowBank);
  const v = f.vehicle(), c = v.state, events: SimEvent[] = [];
  let impact = false, deepest = 0;
  for (let i=0; i<310; i++) {
    v.step(dt,gas(),events);
    deepest = Math.max(deepest,c.s);
    if (!impact && events.some(e=>e.type==='impact')) {
      impact = true;
      expect(c.speed).toBeGreaterThan(8);
    }
  }
  expect(impact).toBe(true);
  expect(deepest).toBeWithin(27.9,28.2);
  expect(Math.abs(c.speed)).toBeLessThan(.1);
  run(v,120,gas(0,0,1));
  expect(c.s).toBeLessThan(24);
});

test('one-sided bank trips the car, roof slides, place clears the rollover', () => {
  const f = fixture(Surface.Gravel,(s,d)=>Math.max(0,Math.min(1,d+.5))*Math.min(1,Math.max(0,s-80)*.9));
  const v = f.vehicle(), c = v.state, events: SimEvent[] = [];
  run(v,600,gas(),events);
  expect(c.upsideDown).toBe(true);
  expect(events.some(e=>e.type==='scrape')).toBe(true);
  expect(c.pos[1]-f.ground.height(c.pos[0],c.pos[2])).toBeGreaterThan(.5);
  v.place(10);
  expect(c.upsideDown).toBe(false); expect(c.airTime).toBe(0);
  run(v,120,gas()); expect(c.speed).toBeGreaterThan(12);
});

for (const id of CARS) test(`${id} helped steering handles a gentle stage at full pedal with coarse, infrequent corrections`, () => {
  const f = fixture(Surface.Gravel,undefined,s=>s<80 ? 0 : .006*Math.sin((s-80)*.018),1100);
  const v = f.vehicle(id), c = v.state, bot = createBot(f.stage,.8,id), input = gas();
  const events: SimEvent[] = [];
  let maxD = 0;
  for (let i=0; i<60*60 && c.s<1100; i++) {
    if (i%9===0) input.steer = Math.round(bot.control(c,dt).steer*3)/3;
    v.step(dt,input,events);
    maxD = Math.max(maxD,Math.abs(c.d));
  }
  expect(c.s).toBeGreaterThanOrEqual(1100);
  expect(maxD).toBeLessThan(2);
});
