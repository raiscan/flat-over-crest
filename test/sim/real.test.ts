import { expect, test } from 'bun:test';
import { CAR_SPEC, limitOf, RALLY_CARS, Surface, type CarId, type SimEvent } from '../../src/contracts';
import { createBot, createVehicle } from '../../src/sim';
import { TEAM, tuningFor, type Tuning } from '../../src/sim/tuning';
import { kilowatts } from '../../src/sim/workshop';
import { dt, fixture, gas, winding } from './fixture';

const print = (t: string) => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) h = Math.imul(h^t.charCodeAt(i),0x01000193); return (h>>>0).toString(36); };
/** what only the real ones have, or something out of the shed. With everybody else it is worth nothing, and was not there when the prints below were taken */
const none = { front: .5, flywheel: 0, wide: 1, diesel: false, balance: 0, air: 0, feet: null, beam: 0, lead: 0, chain: false, rolling: 1, rough: 0, /* what a plastic barrier takes, and there were none */ blockLoss: .12 };
/** and the sixteen kinds of ground there were then: sand of the open desert came later */
const text = (t: Tuning) => JSON.stringify(t,(k,v) => k === 'surfaces' ? v.slice(0,16) : k === 'aero' || k in none && v === none[k as keyof typeof none] ? undefined : v as unknown);
const shop = { tyres: 'road', springs: 1, gears: -1, engine: 2 } as const, all = [TEAM, shop, { ...TEAM, gears: 1, engine: 3 }, { ...TEAM, gears: -1 }] as const;

// Fingerprints of every car as the team sends it out and with parts from the shop, and where the computer is after fifteen
// seconds: metres and engine speed. Written down before there were real cars.
const today: Partial<Record<CarId, [string, string, number, number]>> = {
  vesper: ['1o0qx54', 'pwip8l', 256.8398231458149, 6629.886679951506],
  tarn: ['pmkhxt', '1t6o27p', 256.53636529890576, 6656.066145661407],
  trophee: ['1lqa7r6', '1imigbt', 259.94147478184834, 6015.467384143735],
  dorata: ['1lzyr1e', 'qc0mzw', 260.6444858341824, 6105.457652356602],
  lama: ['in9i6', '1q1cr66', 237.88270468213886, 6305.574396478923],
  dado: ['1r9lvlj', '1x25yu1', 256.8882565397725, 6718.10438869896],
  bock: ['oqz23m', '11y4jw1', 257.6109576914451, 6863.419068107703],
  fubuki: ['hccghp', 'ela0gg', 257.77808215372494, 6765.709463155383],
  oni: ['17pzelz', 'b5m5y7', 257.17541368843405, 6646.7419548748785],
  baram: ['1l3yl48', '95mw86', 261.3446939852485, 6396.936713320715],
  pip: ['e18m0n', '1faieol', 214.2908660401543, 3942.2648409537287],
  bull: ['1gde6wy', 'ghocqb', 243.8273573354053, 4254.639389214947],
  bogey: ['1yywbid', 'zmof9i', 221.93501822798257, 4710.202443670847],
  citizen: ['113jds4', '3dgkql', 225.02534481899607, 7468.737496317867],
  errand: ['tz86n4', 'uouw1x', 235.64702008765707, 3826.0537028912895],
  dripper: ['1hfwe6e', 'd57c51', 236.67703591094204, 4275.428056053318],
  teatime: ['14cgbnh', 'jrnxhw', 258.4429286594496, 6765.935791026339],
  twostep: ['7hbzc2', '1lve3c6', 261.9842091996605, 4753.424142566786],
};

test('with real cars off, all of them are what they always were', () => {
  for (const id of RALLY_CARS) {
    const [team,parts,s,rpm] = today[id]!;
    expect([id,print(text(tuningFor(id))),print(text(tuningFor(id,shop)))]).toEqual([id,team,parts]);
    const f = fixture(undefined,undefined,winding), v = createVehicle(f.stage,f.ground,id), bot = createBot(f.stage,.9,id), c = v.state;
    for (let i=0; i<900; i++) v.step(dt,bot.control(c,dt),[]);
    // Other systems' maths libraries round the last digits of a sine differently.
    expect(c.s,id).toBeCloseTo(s,8); expect(c.rpm,id).toBeCloseTo(rpm,5);
  }
});

test('the tractor is the same tractor whatever is chosen', () => {
  expect(CAR_SPEC.bull.real).toBeUndefined();
  for (const fit of all) expect(tuningFor('bull',fit,true)).toEqual(tuningFor('bull',fit));
});

test('real cars: engine, gears, weight and balance are others; the size, the steering and the driver are not', () => {
  for (const id of RALLY_CARS) {
    if (id === 'bull') continue;
    const now = tuningFor(id), t = tuningFor(id,TEAM,true), more = t.chassis.mass/now.chassis.mass;
    for (const k of ['wheelbase','track','radius','roof','cg','drag','downforce'] as const) expect(t.chassis[k]).toBe(now.chassis[k]);
    expect([t.steering,t.driver,t.crash]).toEqual([now.steering,now.driver,now.crash]);
    expect([t.drive.axleLock,t.drive.centreLock,t.drive.pull]).toEqual([now.drive.axleLock,now.drive.centreLock,now.drive.pull]);
    // springs and brakes suit the weight, so that a heavy one neither sags nor stops late
    expect(t.chassis.spring/now.chassis.spring).toBeCloseTo(more,9); expect(t.drive.brake/now.drive.brake).toBeCloseTo(more,9);
    expect([t.drive.rearShare === 0,t.drive.rearShare === 1]).toEqual([now.drive.rearShare === 0,now.drive.rearShare === 1]); // driven by the same wheels
    expect(t.drive.limit).toBe(limitOf(id,true)); expect(limitOf(id)).toBe(CAR_SPEC[id].limit); expect(now.drive.limit).toBe(CAR_SPEC[id].limit);
  }
});

test('long gears let a real car get as fast as its engine would take it, and only them; without the option they are what they were', () => {
  const mph: Partial<Record<CarId, number>> = { vesper: 159, tarn: 158, trophee: 213, dorata: 201, lama: 163, dado: 156, bock: 179, fubuki: 161, oni: 153, baram: 166, errand: 104, dripper: 97, pip: 107, bull: 120, bogey: 134, citizen: 140, teatime: 156, twostep: 141 }, f = fixture(Surface.Tarmac,undefined,undefined,9000), long = { ...TEAM, tyres: 'road', gears: 1 } as const;
  for (const id of RALLY_CARS) {
    const t = tuningFor(id,long,true), team = tuningFor(id,TEAM,true), off = tuningFor(id,TEAM), v = createVehicle(f.stage,f.ground,id,t), c = v.state, want = mph[id]!/2.236936; v.place(20,0,false,want*.96);
    for (let i=0; i<60*45; i++) v.step(dt,gas(1,-.02*c.d-.03*c.vel[0]),[]); expect(Math.abs(c.speed-want)*2.237,id).toBeLessThan(3);
    const s = t.drive.speeds; for (let i=2; i<s.length; i++) expect(s[i]!/s[i-1]!,`${id} ${i}`).toBeWithin(1.1,1.7); // no hole between any two of them
    expect(tuningFor(id,long).drive.speeds).toEqual(off.drive.speeds.map((x,i) => (i ? x*1.15 : x))); expect(tuningFor(id,long,true,true).drive.speeds).toEqual(tuningFor(id,TEAM,true,true).drive.speeds.map((x,i) => (i ? x*1.15 : x))); // the career has gearboxes of its own
    expect([team.chassis.maxSpeed,tuningFor(id,long).chassis.maxSpeed]).toEqual([off.chassis.maxSpeed,off.chassis.maxSpeed]); expect(team.tyres.maxSpin).toBe(tuningFor(id,{ ...TEAM, gears: -1 },true).tyres.maxSpin);
  }
});

test('real cars stand level, with their weight where the engine is', () => {
  for (const id of RALLY_CARS) {
    if (id === 'bull') continue;
    const t = tuningFor(id,TEAM,true), f = fixture(), v = createVehicle(f.stage,f.ground,id,t), c = v.state, { front, mass } = t.chassis;
    for (let i=0; i<180; i++) v.step(dt,gas(0),[]);
    expect(Math.abs(c.pos[1]),id).toBeLessThan(.004); expect(Math.abs(c.s),id).toBeLessThan(.05);
    for (const [i,w] of c.wheels.entries()) { expect(w.load/(mass*9.81/2),id).toBeCloseTo(i<2 ? front : 1-front,2); expect(Math.abs(w.travel),id).toBeLessThan(.004); }
    if (!t.drive.rearShare) expect(front).toBeGreaterThan(.57); // pulled by the front wheels: that is where it needs the weight
  }
  expect(tuningFor('lama',TEAM,true).chassis.front).toBeLessThan(.45); // the engine hangs out behind the back axle
});

test('real cars: revs held before the start are worth something where the tyres have grip to spare, and the front wheels pull with weight on them', () => {
  const away = (id: CarId, t: Tuning, revs = 1) => {
    const f = fixture(Surface.Tarmac), v = createVehicle(f.stage,f.ground,id,t), c = v.state; v.setHeld(true);
    for (let i=0; i<120; i++) v.step(dt,gas(revs),[]);
    v.setHeld(false); let i = 0; while (c.speed < 60/3.6 && ++i < 900) v.step(dt,gas(),[]);
    return i*dt;
  };
  for (const id of ['vesper','bock','pip'] as const) {
    const t = tuningFor(id,TEAM,true); expect(away(id,t),id).toBeLessThan(away(id,t,0)-.05);
  }
  const pip = tuningFor('pip',TEAM,true); expect(away('pip',pip)).toBeLessThan(away('pip',{ ...pip, drive: { ...pip.drive, flywheel: 0 } })-.05); // no turbo there: it is all the flywheel's
  for (const id of ['bogey','citizen'] as const) expect(away(id,tuningFor(id,TEAM,true)),id).toBeLessThan(away(id,tuningFor(id))*.86);
});

test('real cars come over crests and through a spin like any other', () => {
  let air = 0;
  for (const id of RALLY_CARS) {
    const f = fixture(undefined,s => 1.2*Math.sin(s*.09)), v = createVehicle(f.stage,f.ground,id,tuningFor(id,TEAM,true)), c = v.state;
    for (let i=0; i<600; i++) { v.step(dt,gas(1,-.15*c.d),[]); air = Math.max(air,c.airTime); }
    expect(c.upsideDown,id).toBe(false); expect(Math.abs(c.d),id).toBeLessThan(4);
    for (let i=0; i<150; i++) v.step(dt,gas(0,1,0,1),[]);
    expect([...c.pos,...c.vel,...c.quat,...c.angVel,c.rpm].every(Number.isFinite),id).toBe(true); expect(c.speed,id).toBeLessThan(30);
  }
  expect(air).toBeGreaterThan(.3);
});

/** kilowatts, gears, and km/h flat out on tarmac */
const real: Partial<Record<CarId, [number, number, number]>> = {
  vesper: [221,6,206], tarn: [225,6,198], trophee: [735,6,306], dorata: [448,6,258], lama: [204,6,204], dado: [216,6,194], bock: [356,6,209], fubuki: [223,6,200], oni: [223,6,193],
  baram: [284,6,203], pip: [54,4,157], bogey: [117,5,187], citizen: [140,5,195], errand: [83,4,145], dripper: [84,4,127], teatime: [183,6,230], twostep: [300,1,204],
};
const airfield = fixture(Surface.Tarmac,undefined,undefined,5500);

for (const [id,[kw,gears,top]] of Object.entries(real) as [CarId, [number, number, number]][]) {
  test(`${id}, a real one: its power, as many gears as it had, no hunting between them, and the limiter where it was`, () => {
    expect(CAR_SPEC[id].fan).toBeUndefined(); expect(kilowatts(tuningFor(id,TEAM,true))).toBeWithin(kw-1.5,kw+1.5);
    for (const fit of all) {
      const t = tuningFor(id,fit,true), { speeds, torque, limit, resume, shiftUp } = t.drive;
      for (let i=2; i<speeds.length; i++) expect(speeds[i]).toBeGreaterThan(speeds[i-1]);
      expect(torque.length).toBeGreaterThan(limit/1000+1); expect(shiftUp).toBeLessThanOrEqual(resume); expect(resume).toBeLessThanOrEqual(limit);
      const v = createVehicle(airfield.stage,airfield.ground,id,t), c = v.state, events: SimEvent[] = []; let most = 0, fastest = 0;
      for (let i=0; i<60*60; i++) { v.step(dt,gas(),events); most = Math.max(most,c.rpm); fastest = Math.max(fastest,c.speed*3.6); }
      expect([id,events.filter(e=>e.type==='shift').length]).toEqual([id,c.gear-1]); // up through the box, each gear once
      if (fit === TEAM) { expect(c.gear).toBe(gears); expect(fastest).toBeWithin(top-3,top+3); }
      if (CAR_SPEC[id].electric) continue;
      expect(most).toBeLessThanOrEqual(limit); expect(most).toBeGreaterThan(shiftUp);
      if (fit === TEAM) { while (c.speed > 1) v.step(dt,gas(0,0,.4),events); expect(c.gear).toBe(1); }
    }
  });
}

test('the help in the bends holds nobody back on a straight: with real cars on its driver has no top speed', () => {
  for (const id of RALLY_CARS) { const { guard, driver, chassis } = tuningFor(id, TEAM, true); expect(tuningFor(id).guard, id).toBeUndefined(); if (id === 'bull') continue; expect(guard!.cruise+guard!.sprint, id).toBeGreaterThan(chassis.maxSpeed); expect({ ...guard, sprint: driver.sprint }, id).toEqual(driver); }
});
