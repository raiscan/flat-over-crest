/**
 * What becomes of a car in the privateer's garage. `tuned` goes from the car the dealer sold to the works machine of tuning.ts, part by part, and then
 * lets the faults loose on it; with every part and no fault it is that machine to the last digit. `createOwned` drives it: there it also gets hot, wears and breaks.
 */
import { Hit, Surface, type Controls, type Fit, type Ground, type SimEvent, type StageData, type SurfaceId, type Vehicle, type VehicleState } from '../contracts';
import { lineOf, odd, rider, saddled, type PrivateCar } from '../shared/privateer/cars';
import { HOT_GRACE, HOT_WEAR, MET, PER_KM, TROUBLE, oilWear, canHave, knock, thump, type Blame, type FaultId, type Ills } from '../shared/privateer/faults';
import type { Extras, Extra } from '../shared/privateer/specials';
import { deal, missingKit, modify, risks } from './adjust';
import { Pressure, pull, type Drive } from './induction';
import { fitOf, type Motor } from '../shared/privateer/motor';
import { fits, lightness, share, type Parts } from '../shared/privateer/parts';
import { clamp, lerp, saturate } from '../shared/mathx';
import { hash01 } from '../shared/rng';
import { dcos, dsin } from '../stage/dmath';
import { ROAD } from './road';
import { TRUCK_CHANGES, VAN_ENGINES } from './trucks';
import { tuningFor, type Tuning } from './tuning';
import { createVehicle } from './vehicle';

/** as much of a car as the physics wants to know */
export interface Build extends Extras { /** class ceiling, kW per tonne */ ceiling?: number; id: PrivateCar; parts: Parts; ills: Ills; side: -1 | 1; fit: Fit }

/** the most the engine gives, kilowatts, and at how many turns */
function peak({ drive: d }: Tuning): [number, number] {
  let most = 0, at = 0; const see = (kw: number, rpm: number) => { if (kw > most) { most = kw; at = rpm; } };
  if ((d as Drive).charge) {
    const p = new Pressure(); for (let rpm = 1000; rpm <= d.limit; rpm += 50) see(pull(d,rpm,p)*rpm*Math.PI/30000,rpm);
    return [most,at];
  }
  for (let rpm = 1000; rpm <= d.limit; rpm += 100) { const x = rpm/((d as Drive).step ?? 1000), i = Math.floor(x); see(lerp(d.torque[i],d.torque[i+1] ?? d.torque[i],x-i)*rpm*Math.PI/30000,rpm); }
  return [most,at];
}
export const kilowatts = (t: Tuning): number => peak(t)[0];

/** between two sets of numbers; at the ends it is one of them, not nearly one of them */
function mix<T>(a: T, b: T, p: number): T {
  if (p <= 0) return a; if (p >= 1) return b;
  if (typeof a === 'number' && typeof b === 'number') return (a === b ? a : lerp(a,b,p)) as T;
  if (Array.isArray(a) && Array.isArray(b)) return a.map((x,i) => mix(x,b[i],p)) as T;
  return p < .5 ? a : b;
}
const from = <T extends object>(a: T, b: T, keys: readonly (keyof T)[], p: number): Partial<T> => { const out: Partial<T> = {}; for (const k of keys) out[k] = mix(a[k],b[k],p); return out; };

/** what a tyre from the supermarket leaves of the grip, surface by surface */
//             gravel loose mud dirt sand tarmac wet snow deep ice grass forest rock water wood lake
const ROADWEAR = [.88, .84, .70, .89, .80, .95, .94, .72, .70, .64, .90, .95, .96, 1, 1, 1, .86, .80];

/** and what soft springs and tired gas leave of it: on a rough road the wheel is in the air for part of the time. The wheels of vehicle.ts do not hop, so it stands here */
const HOP = [.965, .955, .965, .965, .955, .985, .98, .97, .955, .98, .95, .955, .955, 1, .98, .98, .965, .955];

/** Other gears, and the point where it changes down far enough below, or the box would hunt up and down between two of them. A diesel pulls from low down, and loses much of its speed up a hill while a gear goes in */
const gears = (d: Tuning['drive'], speeds: number[]) => ({ speeds, shiftDown: Math.min(d.shiftDown,(d.diesel ? .66 : .88)*d.shiftUp*Math.min(...speeds.slice(1,-1).map((x,i) => x/speeds[i+2]!))) });

/** the engine and gearbox its maker gave it */
function maker(d: Tuning['drive'], id: PrivateCar): Tuning['drive'] | null {
  const r = ROAD[id]; if (!r) return null; const { limit, front, turbo = [0, d.boostStart, d.boostFull, d.spool/.8] } = r, up = limit*.875; // open differentials let the wheels run ahead of the road: a box that waits for the road would howl on the limiter
  return { ...d, limit, engineBrake: r.engineBrake ?? d.engineBrake, resume: limit-250, shiftUp: up, idle: Math.min(d.idle,900), launch: Math.min(d.launch,limit*.5), torque: d.torque.map((_,i) => r.torque[i] ?? r.torque.at(-1)!*.5), turboShare: turbo[0], boostStart: turbo[1], boostFull: turbo[2], spool: turbo[3]/.8,
    ...gears({ ...d, shiftDown: Infinity, shiftUp: up },[...r.speeds]), ...(front && { rearShare: 0, centreLock: 0 }) };
}

/** as the dealer sold it: heavier, softer, weaker, with long gears and differentials that send the power to the wheel in the air */
function street(t: Tuning, id: PrivateCar): Tuning {
  const { kg, kw, shift, sportsTyres } = lineOf(id), { chassis: b, tyres, steering } = t, seat = saddled(id), made = maker(t.drive,id), d = made ?? { ...t.drive, shiftUp: t.drive.shiftUp*(seat ? 1 : .95), ...(t.electric ? { efficiency: t.drive.efficiency*.95 } : {}) /* nothing to shift faster: what the better gears save is lost on the way */ } /* open differentials let the wheels run ahead of the road: a box that waits for the road would howl on the limiter */, mass = id === 'daft' ? b.mass+LOAD : kg+rider(id), heavy = mass/b.mass, weak = kw/kilowatts({ ...t, drive: d });
  return {
    ...t,
    chassis: { ...b, mass, yawInertia: b.yawInertia*heavy, pitchInertia: b.pitchInertia*heavy, rollInertia: b.rollInertia*heavy, cg: seat ? b.cg : b.cg+.02, // whatever has a saddle falls over with a car's soft springs, and the wind takes hold of its rider
      spring: b.spring*(seat ? .93 : .74), compression: b.compression*(seat ? .86 : .68), rebound: b.rebound*(seat ? .86 : .68), antiRollFront: b.antiRollFront*(seat ? 1 : .64), antiRollRear: b.antiRollRear*(seat ? 1 : .6), fastCompression: b.fastCompression*.8, bump: b.bump*.93,
      downforce: b.downforce*.12, drag: ROAD[id]?.drag ?? b.drag*(seat ? 1.12 : .88) },
    drive: { ...d, torque: d.torque.map(x => x*weak), revRise: d.revRise*.78, spool: d.spool*.8, bangs: false, ...(made ? {} : gears(d,d.speeds.map((x,i) => i ? x*(seat ? .91 : 1.07) : x))), shiftTime: shift,
      axleLock: d.axleLock*.12, centreLock: d.centreLock*.5, brake: d.brake*.66, frontBias: d.frontBias+.05, handbrake: d.handbrake*.72 },
    tyres: { ...tyres, traction: (1+(tyres.traction-1)*.3)*.94 }, // open differentials: what one wheel cannot hold, the other does not get
    steering: { ...steering, rate: steering.rate*.86 },
    surfaces: t.surfaces.map((row,i) => [row[0]*(sportsTyres && (i === Surface.Tarmac || i === Surface.WetTarmac) ? 1.03 : ROADWEAR[i]),...row.slice(1)]),
  };
}

/** A bike or a truck leaves the shop as heavy and as strong as it is in the normal game. What a spanner can take off is a twentieth of it, and nothing of a bike's rider. What the engine parts add is in its line: all of it where the engine is strongest, less the slower it turns */
function bare(t: Tuning, id: PrivateCar): Tuning {
  const { chassis: b, drive: d } = t, light = 1-.05*(1-rider(id)/b.mass), { kw, tuned = [kw,kw,kw] } = lineOf(id), more = tuned[2]/kw-1, slow = ((d as Drive).step ?? 1000)/peak(t)[1];
  return { ...t, drive: { ...d, torque: d.torque.map((x,i) => x*(1+more*Math.min(1,(i+1)*slow))) }, chassis: { ...b, mass: b.mass*light, yawInertia: b.yawInertia*light, pitchInertia: b.pitchInertia*light, rollInertia: b.rollInertia*light } };
}

/** The Daft is sold as a removal van with one engine, and built up from there: a race engine, a second one for the front wheels, and when the last of the body is out it is the Dafter. Kilograms: that second engine, and all that can be thrown out */
const SECOND = 950, LOAD = 2950;
function plinth({ engine = 0, body = 0 }: Parts, fit: Fit): Tuning {
  const two = engine > 2, t = tuningFor(body > 2 ? 'dafter' : 'daft',fit,true,true,two ? { torque: TRUCK_CHANGES.daft.drive!.torque! } : VAN_ENGINES[engine]), { chassis: b } = t, mass = 9000-(two ? 0 : SECOND), light = mass/b.mass;
  return { ...t, chassis: { ...b, mass, yawInertia: b.yawInertia*light, pitchInertia: b.pitchInertia*light, rollInertia: b.rollInertia*light } };
}

/** The works never made one of these. This is what comes of it when a man, a shed and a winter are left alone together */
function shed(t: Tuning): Tuning {
  const { chassis: b, drive: d, tyres, steering } = t, light = .87;
  return {
    ...t,
    chassis: { ...b, mass: b.mass*light, yawInertia: b.yawInertia*light, pitchInertia: b.pitchInertia*light, rollInertia: b.rollInertia*light, cg: b.cg-.03,
      spring: b.spring*1.24, compression: b.compression*1.34, rebound: b.rebound*1.34, antiRollFront: b.antiRollFront*1.5, antiRollRear: b.antiRollRear*1.45, downforce: b.downforce+.42, drag: b.drag+.07 },
    drive: { ...d, torque: d.torque.map((x,i) => x*(1.55+.09*i)), revRise: d.revRise*1.5, bangs: true, ...gears(d,d.speeds.map((x,i) => i > 1 ? x*(1+.045*(i-1)) : x)), shiftTime: .085,
      axleLock: d.axleLock*2.2, brake: d.brake*1.3, handbrake: d.handbrake*1.25, engineBrake: d.engineBrake*1.4 },
    tyres: { ...tyres, traction: tyres.traction+.12, frontGrip: tyres.frontGrip*1.02, rearGrip: tyres.rearGrip*1.03 },
    steering: { ...steering, rate: steering.rate*1.15 },
  };
}

const CHASSIS = { weight: ['mass','yawInertia','pitchInertia','rollInertia'], springs: ['spring','compression','rebound','antiRollFront','antiRollRear','fastCompression','bump','cg'], wing: ['downforce','drag'] } as const;
const DRIVE = { engine: ['torque','limit','resume','idle','launch','turboShare','boostStart','boostFull','revRise','spool','bangs','engineBrake'], gearbox: ['speeds','shiftTime','shiftDown','shiftUp','efficiency'], diffs: ['axleLock','centreLock','rearShare'], brakes: ['brake','frontBias','handbrake'] } as const;

/** Gears are cogs: an engine that turns faster is quicker in every one of them. The first better box has as many as that of the works, spread like the old ones */
function cogs(road: Tuning['drive'], best: Tuning['drive'], limit: number, p: number): Partial<Tuning['drive']> {
  const { speeds: old } = road, n = best.speeds.length, shiftUp = limit*mix(road.shiftUp/road.limit,best.shiftUp/best.limit,p);
  const box = p ? best.speeds.map((_,i) => { const x = i < 2 ? i : 1+(i-1)*(old.length-2)/(n-2), k = Math.min(old.length-2,Math.floor(x)); return old[k]!*(old[k+1]!/old[k]!)**(x-k); }) : old;
  return { shiftUp, ...gears({ ...best, shiftUp, shiftDown: Infinity },box.map((x,i) => limit/mix(road.limit/x,best.limit/best.speeds[i]!,p))) };
}

/** the whole car, sound: its parts, no faults */
type Sound = Pick<Build, 'id' | 'parts' | 'fit' | 'kit' | 'knobs' | 'ceiling'>;
function standard({ id, parts, fit }: Sound): Tuning {
  const bolted = fitOf({ parts, fit }), daft = id === 'daft', base = daft ? plinth(parts,bolted) : tuningFor(id,bolted,true,true), road = street(base,id), best = daft ? base : lineOf(id).humble ? shed(base) : lineOf(id).tuned ? bare(base,id) : base, at = (g: Parameters<typeof share>[1]) => fits(id,g) && !(daft && g === 'engine') ? share(parts,g,id) : 1, light = lightness(parts,id);
  if (light === 1 && (['engine','gearbox','diffs','suspension','brakes','body','tyres'] as const).every(g => at(g) === 1)) return best;
  const engine = from(road.drive,best.drive,DRIVE.engine,at('engine'));
  return {
    ...best,
    chassis: { ...best.chassis, ...from(road.chassis,best.chassis,CHASSIS.weight,light), ...from(road.chassis,best.chassis,CHASSIS.springs,at('suspension')), ...from(road.chassis,best.chassis,CHASSIS.wing,at('body')) },
    drive: { ...best.drive, ...engine, ...from(road.drive,best.drive,DRIVE.gearbox,at('gearbox')), ...(ROAD[id] && cogs(road.drive,best.drive,engine.limit!,at('gearbox'))), ...from(road.drive,best.drive,DRIVE.diffs,at('diffs')), ...from(road.drive,best.drive,DRIVE.brakes,at('brakes')) },
    tyres: { ...best.tyres, ...from(road.tyres,best.tyres,['traction'],at('diffs')) },
    steering: { ...best.steering, rate: mix(road.steering.rate,best.steering.rate,at('suspension')) },
    surfaces: at('suspension') === 1 ? (at('tyres') ? best : road).surfaces : (at('tyres') ? best : road).surfaces.map((row,i) => [row[0]*lerp(HOP[i],1,at('suspension')),...row.slice(1)]),
  };
}

export const beforeStripping = (then: Motor) => then.kit ? missingKit(then,then.kit,standard(then).drive) : '';
export const bargain = (m: Motor, x: Extra) => deal(m,x,standard(m).drive);
export function sound(m: Sound): Tuning {
  const t = modify(standard(m),m);
  if (m.ceiling && Number.isFinite(m.ceiling)) (t.drive as Drive).restrict = m.ceiling*t.chassis.mass;
  return t;
}

/** Measured at inspection, without faults and with the most powerful settings the driver can call on.
 * The reference cars make 56, 118, 132, 157 and 179 kW/t. A class supplies its own restrictor free. */
export const CEILINGS = [70,125,145,170,Infinity];
export function rating(m: Sound): number {
  const t = sound({ ...m, knobs: m.kit?.controller ? { boost: 1 } : undefined });
  return Math.ceil(kilowatts(t)*1000/t.chassis.mass-1e-8);
}

/** Bald tyres let go of everything a little and of water and snow a lot */
const BALD = [.20, .22, .34, .18, .2, .06, .30, .32, .3, .2, .3, .2, .1, .1, .1, 0, .2, .2];

/** What an engine has to give in first gear to creep up the steepest road there is, over soft ground as well: newton metres. Whatever breaks, that much is left. The worst car of all goes uphill at a walk, but it arrives */
const creep = ({ chassis: b, drive: d }: Tuning, id: PrivateCar): number => b.mass*(saddled(id) ? 1.09 : 1) /* a light bike would come to a stop with less */ *9.81*.26*(30/Math.PI)*d.speeds[1]!/(d.limit*3.6*d.efficiency);
/** the least throttle that gives as much from a standstill, where a turbo is half asleep and loses its breath at every misfire */
function least(t: Tuning, id: PrivateCar): number {
  const { drive: d } = t, need = creep(t,id)*(odd(id) ? 1.35 : 1);
  for (let gas = .4; gas < 1; gas += .05) { const rpm = lerp(d.idle,d.launch,gas), i = Math.floor(rpm/1000), boost = d.turboShare ? .65*gas*saturate((rpm-d.boostStart)/(d.boostFull-d.boostStart)) : 1; if (gas*lerp(d.torque[i]!,d.torque[i+1]!,rpm/1000-i)*(1-d.turboShare*(1-boost)) >= need) return gas; }
  return 1;
}

/** the car as it is, faults and all */
export function tuned(m: Build): Tuning {
  const t = sound(m), s = (f: FaultId) => Math.min(1,m.ills[f] ?? 0), { drive: d, chassis: b } = t; if (!Object.values(m.ills).some(Boolean)) return t;
  const strong = 1-(odd(m.id) ? .24 : .4)*s('engine')-.03*s('exhaust') /* a tired lorry or a small single would stop on the hill with less */, hold = 1-.55*s('dampers'), most = Math.max(...d.torque)*strong;
  return {
    ...t,
    chassis: { ...b, compression: b.compression*hold, rebound: b.rebound*hold, fastCompression: b.fastCompression*hold, drag: b.drag*(1+.25*s('body')) },
    drive: { ...d, torque: d.torque.map(x => x*strong), revRise: d.revRise*(1-.3*s('engine')), clutch: s('clutch') > .3 ? Math.max(creep(t,m.id),most*(1.32-.8*s('clutch'))*(m.kit?.clutch ? 1.24 : 1)) : Infinity, shiftTime: d.shiftTime*(1+1.5*s('synchros')),
      brake: d.brake*(1-.14*s('discs')), handbrake: d.handbrake*(1-.85*s('handbrake')) },
    steering: { ...t.steering, pull: s('steering') ? -m.side*.035*s('steering') : 0 },
    surfaces: s('tyres') ? t.surfaces.map((row,i) => [row[0]*(1-BALD[i]*s('tyres')),...row.slice(1)]) : t.surfaces,
  };
}

// ------------------------------------------------------------------------------------------------ on the road

/** what a drive has taken out of the car, and what it feels like just now. The game shows it, the bill adds it up */
export interface Strain {
  /** the faults as they are by now; those of the car itself stay as they were until somebody writes these into it */ ills: Ills; side: -1 | 1;
  /** the tyres we started on */ readonly bald: boolean;
  metres: number;
  /** 0 cold, 1 boiling */ heat: number; /** seconds spent boiling on this road */ hot: number;
  /** 0 cold, 1 the pedal goes soft */ discs: number;
  /** smoke from the exhaust and steam from the bonnet, 0..1 */ smoke: number; steam: number;
  /** the hardest knock so far, m/s, and how often something was hit hard */ worst: number; knocks: number;
  /** how roughly the car was driven, for whoever carries something that spills: metres per second of shaking beyond the gentle */ spilt: number;
  /** what did it, and how many metres in */ blame: Partial<Record<FaultId, Blame>>; /** who the other cars are, for the bill */ who?: readonly string[];
  /** what has just broken, or begins to boil: to be told and taken away by the game */ news: (FaultId | 'boiling' | 'fading')[];
}
export interface Owned extends Vehicle { readonly strain: Strain; readonly tuning: Tuning }

/** `geared`: what the day asks of every car, such as the long gears for the drag strip. It is asked again whenever something breaks. */
export function createOwned(stage: StageData, ground: Ground, m: Build, geared: (t: Tuning) => Tuning = t => t): Owned {
  const now: Build = { ...m, ills: { ...m.ills } }, first = geared(tuned(now));
  // the vehicle reads these three at every step, so whatever breaks is broken at once
  const live: Tuning = { ...first, chassis: { ...first.chassis }, drive: { ...first.drive }, steering: { ...first.steering } };
  const car = createVehicle(stage,ground,m.id,live), c = car.state, { ills } = now, wet = /rain|storm|mist|snow|night|dusk/.test(stage.spec.look) ? .3 : 0;
  const k = m.kit ?? {}, wear = risks(m);
  const tough = { guard: !!m.parts.guard, suspension: share(m.parts,'suspension'), cage: !!m.parts.cage }, cool = cooling(m);
  const strain: Strain = { ills, bald: (ills.tyres ?? 0) >= TROUBLE, side: m.side, metres: 0, heat: .45, hot: 0, discs: 0, smoke: 0, steam: 0, worst: 0, knocks: 0, spilt: 0, blame: {}, news: [] };
  const hands: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false };
  let walk = least(first,m.id), time = 0, damp = wet, stale = false, seen = 0, faded = false, boiled = false, lastX = 0, lastZ = 0, side = 0, calm = 0, by = '';

  const hurt = (f: FaultId, much: number) => {
    if (!(much > 0) || !canHave(m.id,f)) return; if (k.seam && f === 'body') much *= .78;
    if (k.bush && f === 'steering') much *= 1.18;
    const was = ills[f] ?? 0, is = Math.min(1,was+much); ills[f] = is;
    if (f === 'tyres') return; // the tread we set out with lasts to the line, even after a knock
    if (by && much > .04 && much >= (strain.blame[f]?.much ?? 0)) strain.blame[f] = { by, at: c.s, much };
    if (was < TROUBLE && is >= TROUBLE) strain.news.push(f);
    stale ||= Math.floor(is*25) !== Math.floor(was*25);
  };
  function refit() {
    stale = false; const next = geared(tuned(now)); walk = least(next,now.id);
    Object.assign(live.chassis,next.chassis); Object.assign(live.drive,next.drive); Object.assign(live.steering,next.steering);
  }
  function hit(e: SimEvent) {
    if (e.type === 'land') { by = 'a hard landing'; thump(e.speed,false,tough,hurt); return; }
    if (e.type === 'splash') { damp = Math.max(damp,(k.intake ? 1.25 : .9)*e.size); if (k.intake && e.size > .6) hurt('engine',.003*e.size); return; }
    if (e.type !== 'impact') return;
    by = e.car !== undefined ? strain.who?.[e.car] ?? 'another car' : e.kind < 0 ? 'the ground' : MET[e.kind as Exclude<typeof e.kind,-1>];
    // The widest goods reach just over two metres. There is a direction board right beside the spice stall.
    if (stage.spec.place === 'medina' && (e.kind === Hit.Fence || e.kind === Hit.Post) && stage.props.some(p => p.type.startsWith('market:') && (p.x-e.pos[0])**2 + (p.z-e.pos[2])**2 < 2.3**2)
      && !stage.props.some(p => p.type.startsWith('arrow_') && (p.x-e.pos[0])**2 + (p.z-e.pos[2])**2 < .25**2)) by = 'the market goods';
    if (e.kind < 0) { thump(e.speed,true,tough,hurt); return; }
    const [x,y,z,w] = c.quat, fx = -2*(x*z+w*y), fz = 2*(x*x+y*y)-1, front = -(e.normal[0]*fx+e.normal[2]*fz), right = clamp((-(e.pos[0]-c.pos[0])*fz+(e.pos[2]-c.pos[2])*fx),-1,1);
    if (e.speed > 4) { strain.knocks++; strain.worst = Math.max(strain.worst,e.speed); if ((ills.steering ?? 0) < TROUBLE && Math.abs(right) > .2) strain.side = now.side = right > 0 ? 1 : -1; }
    knock(e.kind as Exclude<typeof e.kind,-1>,e.speed,front,right,tough,hurt);
  }

  const s = (f: FaultId) => ills[f] ?? 0;
  return Object.assign(Object.create(car) as Vehicle, {
    strain, tuning: live,
    place(s: number, d?: number, again?: boolean, fast?: number) { car.place(s,d,again,fast); lastX = c.vel[0]; lastZ = c.vel[2]; calm = .3; },
    step(dt: number, controls: Controls, events: SimEvent[]) {
      const v = Math.abs(c.speed); time += dt;
      // hot engine, hot brakes, damp wires: the driver asks, the car gives what it can
      let gas = 1; if (strain.heat > 1) gas -= saturate((strain.heat-1)/.25)*lerp(1-walk,.6,saturate((v-4)/6));
      damp = Math.max(wet,damp-dt*.28); if (s('wiring') > .1 && damp*s('wiring') > hash01(Math.floor(time*7),stage.spec.seed)*1.6) gas = 0;
      const soft = saturate((strain.discs-1)/.6), shake = s('discs') > .1 && v > 4 ? .5*s('discs')*(.5+.5*(Math.abs(c.wheels[0].spinRate) > 1 ? dsin(c.wheels[0].spin) : 0)) : 0; // a wheel that stands still does not shake
      hands.steer = controls.steer; hands.rear = controls.rear; hands.throttle = controls.throttle*gas; hands.brake = controls.brake*(1-.45*soft)*(1-shake); hands.handbrake = controls.handbrake; hands.shiftUp = controls.shiftUp; hands.shiftDown = controls.shiftDown; hands.aero = controls.aero;
      const before = events.length; car.step(dt,hands,events);
      for (let i = before; i < events.length; i++) hit(events[i]!); by = '';
      const km = v*dt/1000, slide = Math.min(8,Math.abs(c.wheels[2].slipLat)+Math.abs(c.wheels[2].slipLong)*.5), hard = c.wheels[0].surface === Surface.Tarmac || c.wheels[0].surface === Surface.WetTarmac ? 1.6 : 1;
      strain.metres += v*dt;
      hurt('tyres',PER_KM.tyres*km*(1+slide*.6)*hard*(k.camber ? 1.2 : 1)); hurt('dampers',PER_KM.dampers*km); hurt('synchros',PER_KM.synchros*km*(k.flat ? 1.8 : 1)); hurt('discs',PER_KM.discs*km*(k.pads ? 1.4 : 1)+over(strain.discs-1)*dt*.004);
      hurt('clutch',PER_KM.clutch*km*wear.clutch+(s('clutch') > .3 ? c.throttle*dt*.00006 : 0));
      if (strain.heat > 1) strain.hot += dt;
      const cooking = strain.hot > HOT_GRACE ? saturate((strain.heat-1)*8)*controls.throttle : 0;
      hurt('engine',PER_KM.engine*km*oilWear(s('sump'))*wear.engine + cooking*dt*HOT_WEAR);
      if (k.anti && c.throttle < .15 && c.boost > .25) hurt('exhaust',.0017*dt);
      const work = live.electric ? .3 : .35+.75*c.throttle*c.rpm/live.drive.limit+wear.heat*c.throttle, air = 1.36*(1-.62*s('radiator'))*(.45+.55*saturate(v/18))*(k.radiator ? 1.26 : 1);
      strain.heat += (work-air*strain.heat)*dt/16; strain.discs += c.brake*v*dt/(185*cool)-strain.discs*dt*(.018+.0016*v);
      strain.steam = saturate((strain.heat-.94)*7); strain.smoke = saturate(s('engine')*1.15-.2)*(.35+.65*c.throttle);
      if (!boiled && strain.heat > 1) { boiled = true; strain.news.push('boiling'); } else if (strain.heat < .9) boiled = false;
      if (!faded && strain.discs > 1.15) { faded = true; strain.news.push('fading'); } else if (strain.discs < .9) faded = false;
      // what shakes the load: how suddenly the speed changes, beyond what a full cup stands
      const ax = (c.vel[0]-lastX)/dt, az = (c.vel[2]-lastZ)/dt; lastX = c.vel[0]; lastZ = c.vel[2]; side += (Math.sqrt(ax*ax+az*az)-side)*Math.min(1,dt*6); calm = Math.max(0,calm-dt);
      if (!calm) strain.spilt += over(side-4.2)*dt+(c.airTime > 0 ? dt*3 : 0);
      if (stale && ++seen > 12) { seen = 0; refit(); }
    },
  }) as Owned;
}
const over = (x: number) => (x > 0 ? x : 0);

// ------------------------------------------------------------------------------------------------ on the bench

export interface Bench { /** kilowatts */ power: number; /** kilograms */ weight: number; /** seconds for a change of gear */ shift: number; /** seconds to 100 km/h on gravel; Infinity: it never gets there */ sprint: number; /** metres from 100 km/h to a standstill, on gravel */ stop: number; /** both of them once more, for people who count in miles: with 60 mph */ sixty: { sprint: number; stop: number }; /** how many of those one after the other until the discs are too hot */ stops: number }

/** The same empty straight for the figures on the card and the drawings in the shop.
 * One optional rounded bump, two metres long and 80 mm high, 1.5 m ahead of the front axle. */
export function rig(id: PrivateCar, t: Tuning, surface: SurfaceId, bump = false) {
  const start = t.chassis.wheelbase/2+1.5;
  const road: Ground = {
    height: () => 0,
    sample(x,z,out) {
      out.y = 0; out.nx = 0; out.ny = 1; out.nz = 0;
      const s = -z-start;
      if (bump && s > 0 && s < 2) {
        out.y = .04*(1-dcos(Math.PI*s));
        const slope = .04*Math.PI*dsin(Math.PI*s);
        out.ny = 1/Math.sqrt(1+slope*slope); out.nz = slope*out.ny;
      }
      out.surface = surface; out.wet = 0; out.s = -z; out.d = x; return out;
    },
  };
  return createVehicle(runway(),road,id,t);
}
let airfield: StageData | null = null;
/** a dead flat runway, as long as the slowest car needs */
function runway(): StageData {
  if (airfield) return airfield; const count = 3200, f = (v = 0) => new Float32Array(count).fill(v), z = f().map((_,i) => 60-i);
  return airfield = { spec: { id: 'bench', place: 'glen', name: '', look: 'jarvi_day', seed: 1, length: count-80, difficulty: 0 }, road: { count, s0: -60, length: count-80, x: f(), y: f(), z, psi: f(), k: f(), grade: f(), bank: f(), halfL: f(6), halfR: f(6), surface: new Uint8Array(count).fill(Surface.Gravel) },
    terrain: { levels: [], lakes: [], minY: 0, maxY: 0, bounds: { x0: 0, z0: 0, x1: 0, z1: 0 } }, scatter: [], props: [], notes: [], splits: [], cameras: [], medals: { gold: 0, silver: 0, bronze: 0 }, colliders: { circles: new Float32Array(0), segments: new Float32Array(0) } };
}
/** how much heat the discs can lose, against those from the dealer */
const cooling = (m: Pick<Build, 'parts' | 'kit'>) => (1+1.5*share(m.parts,'brakes'))*(m.kit?.ducts ? 1.48 : 1)*(m.kit?.pads ? 1.18 : 1);
const known = new Map<string, Bench>();
/** The extra stops can run a few tenths of road time at a sitting while the driver reads the card. */
function* measure(m: Build, surface: SurfaceId): Generator<void,Bench> {
  const key = JSON.stringify([surface,m.id,m.parts,fitOf(m),m.kit,m.knobs,m.ceiling,Object.entries(m.ills).map(([f,x]) => [f,Math.round(x!*20)]),m.side]), done = known.get(key); if (done) return done;
  const t = tuned(m), car = rig(m.id,t,surface), c: VehicleState = car.state, events: SimEvent[] = [], go: Controls = { steer: 0, throttle: 1, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }, dt = 1/60, fast = 100/3.6, sixty = 60/2.236936;
  const out: Bench = { power: kilowatts(t), weight: t.chassis.mass, shift: t.drive.shiftTime, sprint: Infinity, stop: Infinity, sixty: { sprint: Infinity, stop: Infinity }, stops: 0 };
  if (surface === Surface.Gravel) for (let i = 1; i < 60*100; i++) {
    const was = c.speed; events.length = 0; car.step(dt,go,events);
    if (was < sixty && c.speed >= sixty) out.sixty.sprint = (i-(c.speed-sixty)/(c.speed-was))*dt;
    if (c.speed >= fast) { out.sprint = (i-(c.speed-fast)/(c.speed-was))*dt; break; }
  }
  go.throttle = 0; let heat = 1;
  for (const pedal of [1,.8,.65,.5,.4,.3]) {
    car.place(0); c.vel[0] = 0; c.vel[1] = 0; c.vel[2] = -fast; c.speed = fast; for (const w of c.wheels) w.spinRate = fast/t.chassis.radius; go.brake = pedal; let from = 0;
    for (let i = 1; i < 60*12; i++) {
      if (i % 30 === 0) yield;
      const v = c.speed, s = c.s; events.length = 0; car.step(dt,go,events);
      if (v > sixty && c.speed <= sixty) from = s+(c.s-s)*(v-sixty)/(v-c.speed);
      if (c.speed < .3) { if (c.s < out.stop) { out.stop = c.s; out.sixty.stop = c.s-from; heat = pedal*c.s/(185*cooling(m)); } break; }
    }
  }
  out.stops = Number.isFinite(out.stop) ? Math.floor(1/heat) : 0;
  if (known.size > 200) known.clear(); known.set(key,out); return out;
}

/** What a car can do, measured by driving it: flat out to 100 km/h, and then to a standstill by somebody who knows how hard to press on gravel. Takes some hundredths of a second, once for every build */
export function bench(m: Build): Bench {
  const run = measure(m,Surface.Gravel);
  for (;;) { const next = run.next(); if (next.done) return next.value; }
}

/** The same six pedal pressures, from 100 km/h (or the portion below 60 mph). */
export function* distance(m: Build, miles: boolean): Generator<void,number[]> {
  const metres: number[] = [];
  for (const surface of [Surface.Gravel,Surface.Tarmac,Surface.Snow]) {
    const result = yield* measure(m,surface);
    metres.push(miles ? result.sixty.stop : result.stop);
  }
  return metres;
}
