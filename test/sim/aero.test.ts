// What moves in the wind, and what it does to the driving: the Teatime's blade, the fans, the wing that comes up on the brakes; and the three cars that have them.
import { expect, test } from 'bun:test';
import { CAR_SPEC, CARS, RALLY_CARS, Surface, type CarId, type Controls, type SimEvent, type SurfaceId, type Vehicle } from '../../src/contracts';
import { createBot, createVehicle } from '../../src/sim';
import { Aero, DOWN, HOLD, UP } from '../../src/sim/aero';
import { TEAM, tuningFor } from '../../src/sim/tuning';
import { vehicleState } from '../../src/game/pose';
import { dt, fixture, gas, winding } from './fixture';

const held = (on: boolean, more: Partial<Controls> = {}): Controls => ({ ...gas(0), ...more, aero: on }), none: SimEvent[] = [];
const down = (v: Vehicle) => v.state.wheels.reduce((n,w) => n+w.load,0);
/** the car on a straight road, let go at so many m/s */
function rolling(id: CarId, surface: SurfaceId, speed: number, real = true) {
  const f = fixture(surface,undefined,undefined,4000), v = createVehicle(f.stage,f.ground,id,tuningFor(id,TEAM,real)), c = v.state;
  c.vel[2] = -speed; c.speed = speed; for (const w of c.wheels) w.spinRate = speed/CAR_SPEC[id].radius; return v;
}
/** what presses it onto the road at that speed besides its own weight, in kilograms */
function pressed(id: CarId, surface: SurfaceId, speed: number, k: Controls = gas(.3), seconds = 1, real = true) {
  const v = rolling(id,surface,speed,real), c = v.state, mass = tuningFor(id,TEAM,real).chassis.mass; let sum = 0, n = 0;
  for (let i=0; i<60*seconds; i++) { c.vel[2] = -speed; v.step(dt,k,none); if (i > 30*seconds) { sum += down(v); n++; } }
  return sum/n/9.81-mass;
}

test('the blade: up by hand and up until the next press, down again what came up by itself, and nothing at all above 75', () => {
  const t = tuningFor('teatime'), a = new Aero(t,t.aero!), c = vehicleState(), at = (...speeds: number[]) => speeds.map(v => { c.speed = v; a.update(c,false,dt,0); return c.blade; }), press = (v: number) => { c.speed = v; a.update(c,true,dt,0); a.update(c,true,dt,0); };
  expect(UP*2.236936).toBeCloseTo(75,0); expect(DOWN*2.236936).toBeCloseTo(30,0); expect(at(0,10,UP-1)).toEqual([false,false,false]);
  press(5); expect(at(5,0,20,UP+5,20,5,0)).toEqual([true,true,true,true,true,true,true]); press(0); expect(at(0,20)).toEqual([false,false]); // slow or fast, it stays until somebody presses again
  expect(at(UP+1,UP-5,DOWN+1,DOWN-1,UP-1)).toEqual([true,true,true,false,false]); // by itself
  at(UP+1); press(UP+1); expect(at(UP+1,DOWN+1,DOWN-1)).toEqual([true,true,false]); // up there the button does nothing, now or later
  at(UP+1); at(25); press(25); expect(at(25,UP-1,UP+1,DOWN-1)).toEqual([false,false,true,false]); // on the way back it can be sent down early, and then it minds itself again
  press(5); a.clear(); expect(at(5)).toEqual([false]);
});

test('the blade is for show with the option off, and with real cars worth a little on the road and something above 75', () => {
  const run = (real: boolean, up: boolean, speed: number) => { const v = rolling('teatime',Surface.Tarmac,speed,real), c = v.state; v.step(dt,held(up && speed < UP),none); let rear = 0; for (let i=0; i<120; i++) { c.vel[2] = -speed; v.step(dt,gas(.3),none); if (i >= 60) rear += (c.wheels[2].load+c.wheels[3].load)/60; } return { rear, load: down(v), up: c.blade }; };
  const flat = run(false,false,25), raised = run(false,true,25); expect([flat.up,raised.up]).toEqual([false,true]); expect(raised.load).toBe(flat.load);
  const a = run(true,false,25), b = run(true,true,25); expect((b.rear-a.rear)/9.81).toBeWithin(8,35); // twenty-five m/s: a school bag on the tail
  const t = tuningFor('teatime',TEAM,true).aero!; expect(t.down*UP**2/9.81).toBeWithin(20,40); expect(t.down*45**2/9.81).toBeWithin(40,70);
});

test('a tap goes 70, 80, 90, 100 and round again, never to off; holding it switches the fan off, and a tap brings it back as it was', () => {
  for (const id of ['midge','gale'] as const) {
    const f = fixture(Surface.Tarmac), v = createVehicle(f.stage,f.ground,id), c = v.state, press = (seconds: number) => { for (let t=0; t<seconds; t+=dt) v.step(dt,held(true),none); v.step(dt,held(false),none); v.step(dt,held(false),none); return c.fan; };
    v.step(dt,held(false),none); expect(c.fan).toBe(1); expect([press(.1),press(.1),press(.3),press(.02),press(.1),press(.1)]).toEqual([.7,.8,.9,1,.7,.8]);
    expect(press(HOLD+.2)).toBe(0); expect(press(.1)).toBe(.8); expect(press(3)).toBe(0); expect(press(3)).toBe(0); expect(press(.1)).toBe(.8);
    v.place(30); v.step(dt,held(false),none); expect(c.fan).toBe(.8); // back on the road: as the driver has it
    v.setHeld(true); v.setHeld(false); v.step(dt,held(false),none); expect(c.fan).toBe(1); // a new start
  }
  for (const id of ['vesper','teatime','peregrine'] as const) { const f = fixture(), v = createVehicle(f.stage,f.ground,id); v.step(dt,held(true),none); v.step(dt,held(false),none); expect(v.state.fan).toBeUndefined(); expect(v.state.blade === undefined).toBe(id === 'vesper'); }
});

test('suction: the Midge has it standing still, the Gale only at speed, on tarmac all of it and on gravel next to nothing', () => {
  const still = (id: CarId, surface: SurfaceId) => { const f = fixture(surface), v = createVehicle(f.stage,f.ground,id); for (let i=0; i<180; i++) v.step(dt,held(false),none); return down(v)/9.81-tuningFor(id).chassis.mass; };
  expect(still('midge',Surface.Tarmac)).toBeWithin(1950,2050); expect(still('midge',Surface.WetTarmac)).toBeWithin(1950,2050); expect(still('midge',Surface.Gravel)).toBeWithin(120,200); expect(still('gale',Surface.Tarmac)).toBeWithin(-20,20); expect(still('peregrine',Surface.Tarmac)).toBeWithin(670,730);
  expect(pressed('gale',Surface.Tarmac,70)).toBeWithin(950,1100); expect(pressed('gale',Surface.Tarmac,86)).toBeWithin(1150,1250); // twelve hundred, and no more
  expect(pressed('gale',Surface.Gravel,60)).toBeLessThan(pressed('gale',Surface.Tarmac,60)*.75);
});

test('less fan is less grip, and the motors have to feed it', () => {
  const taps = (n: number) => { const f = fixture(Surface.Tarmac,undefined,undefined,3000), v = createVehicle(f.stage,f.ground,'midge'); for (let i=0; i<n*20; i++) v.step(dt,held(i%20 < 5),none); return v; };
  const load = [1,2,3,0].map(n => { const v = taps(n); for (let i=0; i<90; i++) v.step(dt,held(false),none); return down(v); }); for (let i=1; i<4; i++) expect(load[i]!).toBeGreaterThan(load[i-1]!+1500);
  const top = (off: boolean) => { const v = rolling('midge',Surface.Tarmac,60), c = v.state; for (let i=0; i<60; i++) { c.vel[2] = -60; v.step(dt,held(off,{ throttle: 1 }),none); } const from = c.speed; for (let i=0; i<60; i++) v.step(dt,held(off,{ throttle: 1 }),none); return c.speed-from; };
  expect(top(true)).toBeGreaterThan(top(false)); // on the straight it is quicker without
});

test('over a crest the suction breaks and comes back within a second: felt, and survived', () => {
  const f = fixture(Surface.Tarmac,s => 2.6*Math.exp(-(((s-260)/16)**2)),undefined,1500), v = createVehicle(f.stage,f.ground,'midge'), c = v.state, bot = createBot(f.stage,1,'midge'); let least = Infinity, air = 0, back = NaN;
  for (let i=0; i<60*20 && c.s<900; i++) { const k = bot.control(c,dt); v.step(dt,{ ...k, throttle: c.speed < 45 ? 1 : .2, brake: 0 },none); air = Math.max(air,c.airTime); if (c.s>250) { least = Math.min(least,down(v)); if (air && !c.airTime && isNaN(back) && down(v) > 9.81*3000) back = c.s; } }
  expect(least).toBeLessThan(9.81*400); expect(air).toBeGreaterThan(.05); expect(back).toBeLessThan(400); expect(c.upsideDown).toBe(false); expect(Math.abs(c.d)).toBeLessThan(3); expect(c.s).toBeGreaterThan(800);
});

test('the Peregrine\'s wing lies flat until somebody brakes or turns, and then it presses', () => {
  const v = rolling('peregrine',Surface.Tarmac,80), c = v.state; for (let i=0; i<60; i++) { c.vel[2] = -80; v.step(dt,gas(1),none); } expect(c.blade).toBe(false); const flat = down(v);
  for (let i=0; i<30; i++) { c.vel[2] = -80; v.step(dt,gas(0,0,.3),none); } expect(c.blade).toBe(true); expect(down(v)-flat).toBeGreaterThan(9.81*700);
  for (let i=0; i<60; i++) { c.vel[2] = -80; v.step(dt,gas(1),none); } expect(c.blade).toBe(false);
  expect(pressed('peregrine',Surface.Tarmac,80.5,gas(0,0,.2))).toBeWithin(2900,3500); // wings and floor 2,500 kg at 180 mph, and the fan's seven hundred
});

test('the three do what their papers say', () => {
  const sheet = (id: CarId) => { const f = fixture(Surface.Tarmac,undefined,undefined,9000), t = tuningFor(id,{ ...TEAM, tyres: 'road' }), v = createVehicle(f.stage,f.ground,id,t), c = v.state; let sixty = NaN, top = 0; for (let i=1; i<60*70 && c.s<8800; i++) { v.step(dt,gas(1,-.02*c.d-.03*c.vel[0]),none); if (isNaN(sixty) && c.speed >= 26.82) sixty = i*dt; top = Math.max(top,c.speed); } return { sixty, top: top*2.236936, gear: c.gear, mass: t.chassis.mass }; };
  const m = sheet('midge'), g = sheet('gale'), p = sheet('peregrine');
  expect(m.top).toBeWithin(185,195); expect(m.sixty).toBeWithin(1.2,2); expect(m.mass).toBe(1430); expect(g.top).toBeWithin(188,198); expect(g.sixty).toBeWithin(2,4); expect(p.top).toBeWithin(236,248); expect(p.sixty).toBeWithin(1.6,3);
  for (const id of ['midge','gale','peregrine'] as const) for (const fit of [TEAM,{ ...TEAM, tyres: 'snow' as const, springs: 1 as const, gears: -1 as const }]) expect(tuningFor(id,fit,true)).toEqual(tuningFor(id,fit)); // "Real cars" means nothing to them
  expect(CARS.filter(id => tuningFor(id).aero)).toEqual(['teatime','midge','gale','peregrine']); for (const id of RALLY_CARS) for (const real of [false,true]) expect(tuningFor(id,TEAM,real).chassis.balance).toBe(0);
});

test('downforce that presses more in front turns the nose down, and only then', () => {
  const nose = (balance: number) => { const f = fixture(Surface.Tarmac,undefined,undefined,3000), t = tuningFor('baram'), v = createVehicle(f.stage,f.ground,'baram',{ ...t, chassis: { ...t.chassis, balance } }), c = v.state; let front = 0; for (let i=0; i<120; i++) { c.vel[2] = -50; v.step(dt,gas(.4),none); if (i >= 60) front += (c.wheels[0].load+c.wheels[1].load)/down(v)/60; } return front; };
  expect(nose(.15)).toBeGreaterThan(nose(0)+.01); expect(nose(-.15)).toBeLessThan(nose(0)-.01);
});

test('the same drive twice is the same to the digit, buttons and all', () => {
  const run = () => { const f = fixture(Surface.Tarmac,undefined,winding), v = createVehicle(f.stage,f.ground,'midge'), bot = createBot(f.stage,.8,'midge'); for (let i=0; i<900; i++) v.step(dt,{ ...bot.control(v.state,dt), aero: i%97 < 8 || i > 500 && i < 560 },none); return JSON.stringify(v.state); }; expect(run()).toBe(run());
});
