import { Hit, Surface, type CarId, type SimEvent, type SurfaceId, type VehicleState, type Ground, type StageData } from '../../src/contracts';
import { LEVELS } from '../../src/shared/help';
import { createBot, createVehicle, homeward } from '../../src/sim';
import { dt, fixture, gas, run, winding } from './fixture';

export function slipAngle(c: VehicleState) {
  const [x,y,z,w] = c.quat;
  const psi = Math.atan2(2*(w*y+x*z),1-2*(x*x+y*y));
  return Math.atan2(c.vel[0]*Math.cos(psi)-c.vel[2]*Math.sin(psi),c.speed)*180/Math.PI;
}

export type Trace = (c: VehicleState) => void;

export function sprint(surface: SurfaceId, trace?: Trace, id?: CarId) {
  const v = fixture(surface).vehicle(id), c = v.state;
  const events: SimEvent[] = [], full = gas(), brake = gas(0,0,1);
  let time = 0, mark = 0, dive = 0, squat = 0;
  for (let i=0; i<60*35; i++) {
    const previous = c.speed;
    v.step(dt,time ? brake : full,events);
    trace?.(c);
    if (!time) {
      squat = Math.max(squat,c.wheels[2].travel);
      if (c.speed >= 100/3.6) {
        time = (i+(100/3.6-previous)/(c.speed-previous))*dt;
        mark = c.s;
      }
    } else {
      dive = Math.max(dive,c.wheels[0].travel);
      if (c.speed<.05) return {time, distance:c.s-mark, dive, squat};
    }
  }
  throw Error('Did not complete sprint on surface '+surface);
}

export function slide(trace?: Trace) {
  const v = fixture().vehicle(), c = v.state;
  const events: SimEvent[] = [];
  v.setAids(LEVELS.off);
  run(v,195,gas());
  let held = 0, best = 0, peak = 0;
  for (let i=0; i<300; i++) {
    const entry = i<24;
    v.step(dt,gas(entry ? .35 : .8,entry ? -.6 : .2,0,i<18 ? 1 : 0),events);
    trace?.(c);
    const angle = slipAngle(c);
    peak = Math.max(peak,angle);
    held = !entry && angle>=20 && angle<=35 && c.speed>10 ? held+dt : 0;
    best = Math.max(best,held);
  }
  return {held:best,peak,exit:c.speed};
}

export function jump(trace?: Trace, id?: CarId) {
  const ramp = (s: number) => s<77 ? 0 : s<92 ? (s-77)**2/150 : Math.max(0,1.5-.3*(s-92));
  const v = fixture(Surface.Gravel,ramp).vehicle(id), c = v.state;
  const events: SimEvent[] = [];
  let takeoff = 0, airtime = 0, peak = 0, compression = 0, exit = Infinity;
  for (let i=0; i<60*10; i++) {
    v.step(dt,gas(),events);
    if (c.s>60) trace?.(c);
    if (c.airTime>0 && !takeoff) takeoff = c.speed*3.6;
    airtime = Math.max(airtime,c.airTime);
    peak = Math.max(peak,c.pos[1]);
    if (takeoff && !c.airTime) {
      compression = Math.max(compression,c.wheels[0].travel,c.wheels[2].travel);
      exit = Math.min(exit,c.speed*3.6);
    }
  }
  const land = events.find(e=>e.type==='land');
  return {takeoff, airtime, peak, compression, exit, landing:land?.speed ?? 0,
    upright:!c.upsideDown && c.wheels.every(w=>w.contact), settled:c.pos[1]};
}

export function tree(offset: number) {
  const f = fixture();
  f.stage.colliders.circles = Float32Array.of(offset,-75,.28,8,Hit.Tree);
  const v = f.vehicle(), c = v.state;
  const events: SimEvent[] = [];
  for (let i=0; i<600; i++) {
    const before = c.speed;
    v.step(dt,gas(),events);
    const impact = events.find(e=>e.type==='impact');
    if (impact) return {before,after:Math.hypot(...c.vel),s:c.s,kind:impact.kind,closing:impact.speed};
  }
  throw Error('Missed tree');
}

export function lap(stage: StageData, ground: Ground, skill: number, easy = false, id?: CarId) {
  const v = createVehicle(stage,ground,id), c = v.state, bot = createBot(stage,skill,id);
  const events: SimEvent[] = [], full = gas();
  if (easy) v.setAids(LEVELS.full);
  let maxD = 0, off = 0, impacts = 0, maxAir = 0, maxSpeed = 0, worstAt = 0;
  const r = stage.road;
  for (let i=0; i<60*(30+r.length/3); i++) {
    events.length = 0;
    const previous = c.s;
    v.step(dt,easy ? full : bot.control(c,dt),events);
    const j = Math.min(r.count-1,Math.max(0,Math.round(c.s-r.s0)));
    if (Math.abs(c.d)>maxD) { maxD = Math.abs(c.d); worstAt = c.s; }
    off = Math.max(off,c.d-r.halfR[j],-c.d-r.halfL[j]);
    maxAir = Math.max(maxAir,c.airTime);
    maxSpeed = Math.max(maxSpeed,c.speed);
    for (const e of events) if (e.type==='impact') impacts++;
    if (c.s < r.length) continue;
    const time = (i+(r.length-previous)/(c.s-previous))*dt;
    let astray = 0; // and home: the robot brings the car to a stop, on the road
    for (let n=0; n<60*30 && c.speed>.8; n++) {
      v.step(dt,homeward(bot.control(c,dt)),events);
      const k = Math.min(r.count-1,Math.max(0,Math.round(c.s-r.s0)));
      astray = Math.max(astray,c.d-r.halfR[k],-c.d-r.halfL[k]);
    }
    return {time,maxD,off,worstAt,impacts,maxAir,maxSpeed,astray,stop:c.s-r.length,upright:!c.upsideDown};
  }
  throw Error(`Did not finish ${stage.spec.id} at skill ${skill}, s=${c.s} d=${c.d} peak=${maxD} at ${worstAt}`);
}

export function windingLap(skill: number, surface: SurfaceId = Surface.Gravel, easy = false) {
  const f = fixture(surface,undefined,winding);
  return lap(f.stage,f.ground,skill,easy);
}

export function frameCost() {
  const f = fixture(), v = f.vehicle(), events: SimEvent[] = [];
  const u = gas(.8,-.3);
  run(v,600,u,events);
  const t = performance.now(), frames = 6000;
  for (let i=0; i<frames; i++) {
    events.length = 0;
    v.step(dt,u,events);
  }
  return (performance.now()-t)/frames;
}
