import { expect, test } from 'bun:test';
import { CARS, CAR_SPEC, GARAGE, limitOf, Surface, type CarId, type SimEvent } from '../../src/contracts';
import { createBot, createVehicle } from '../../src/sim';
import { TEAM, tuningFor } from '../../src/sim/tuning';
import { kilowatts, sound } from '../../src/sim/workshop';
import { dt, fixture, gas, winding } from './fixture';

const print = (t: string) => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) h = Math.imul(h^t.charCodeAt(i),0x01000193); return (h>>>0).toString(36); };
const shop = { tyres: 'road', springs: 1, gears: -1, engine: 2 } as const, all = [TEAM, shop, { ...TEAM, gears: 1, engine: 3 }, { ...TEAM, gears: -1 }] as const;

// Fingerprints of every car as the team sends it out and with parts from the shop, and where the computer is after fifteen
// seconds: metres and engine speed. Written down before there were real cars.
const today: Record<CarId, [string, string, number, number]> = {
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
  for (const id of CARS) {
    const [team,parts,s,rpm] = today[id];
    expect([id,print(JSON.stringify(tuningFor(id))),print(JSON.stringify(tuningFor(id,shop)))]).toEqual([id,team,parts]);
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

test('real cars: only engine, gears and limit are others, and the career for grown-ups knows nothing of them yet', () => {
  for (const id of CARS) {
    const { drive, ...rest } = tuningFor(id), { drive: other, ...same } = tuningFor(id,TEAM,true);
    expect(same).toEqual(rest);
    expect([other.brake,other.rearShare,other.axleLock,other.centreLock,other.pull]).toEqual([drive.brake,drive.rearShare,drive.axleLock,drive.centreLock,drive.pull]);
    expect(other.limit).toBe(limitOf(id,true)); expect(limitOf(id)).toBe(CAR_SPEC[id].limit); expect(drive.limit).toBe(CAR_SPEC[id].limit);
    expect(sound({ id, parts: {}, fit: TEAM }).drive.limit).toBe(CAR_SPEC[id].limit);
  }
});

/** kilowatts, gears, and km/h flat out on tarmac */
const real: Record<Exclude<CarId, 'bull'>, [number, number, number]> = {
  vesper: [221,6,206], tarn: [225,6,198], trophee: [735,6,306], dorata: [448,6,258], lama: [204,6,204], dado: [216,6,194], bock: [356,6,209], fubuki: [223,6,200], oni: [223,6,193],
  baram: [284,6,203], pip: [54,4,157], bogey: [117,5,187], citizen: [140,5,195], errand: [83,4,145], dripper: [84,4,127], teatime: [183,6,230], twostep: [300,1,204],
};
const airfield = fixture(Surface.Tarmac,undefined,undefined,5500);

for (const [id,[kw,gears,top]] of Object.entries(real) as [CarId, [number, number, number]][]) {
  test(`${id}, a real one: its power, as many gears as it had, no hunting between them, and the limiter where it was`, () => {
    expect(GARAGE).toContain(id); expect(kilowatts(tuningFor(id,TEAM,true))).toBeWithin(kw-1.5,kw+1.5);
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
