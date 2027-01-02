import { CAR_SPEC, Surface, type CarId, type Controls, type Fit, type Ground, type GroundHit,
  type ShedCar, type SimEvent, type StageData, type Vehicle, type VehicleState, type WheelState } from '../contracts';
import { clamp, lerp, saturate, wrapPi } from '../shared/mathx';
import { ROCKER, TANDEM } from '../shared/quads';
import { factsOf } from '../shared/places';
import { dsin, dcos, datan, datan2, dexp } from '../stage/dmath';
import { Aero } from './aero';
import { FlickGauge } from './flick';
import { Band } from './band';
import { Contacts, type Moving } from './collisions';
import { createBot, steerLock } from './driver';
import { Motors } from './motors';
import { Feet } from './shed/soletrader';
import { Powertrain } from './powertrain';
import { matador } from './shed/monsters';
import { MACHINES, type Body } from './shed';
import { LATE } from './shed/lean';
import { START } from '../shared/bullring';
import { arenaTuning, Bank } from './arena';
import { bodyOf, eases, feelOf, tuningFor, tuningOf, type Tuning } from './tuning';

/** how firmly the help holds the nose in a slide that somebody made on purpose: 1/s for every step of the help with slides */
const HOLD = 1.5;
const hit = (): GroundHit => ({ y:0, nx:0, ny:1, nz:0, surface:Surface.Gravel, wet:0, s:0, d:0 });
const wheel = (): WheelState => ({
  steer:0, spin:0, spinRate:0, travel:0, contact:true, surface:Surface.Gravel,
  wet:0, load:0, slipLong:0, slipLat:0, px:0, py:0, pz:0,
});

export function createVehicle(stage: StageData, ground: Ground, id: CarId = 'vesper', fit?: Fit | Tuning, jet = false, bull?: { turn: number }): Vehicle {
  const arena = stage.spec.arena, tuning = arena ? arenaTuning(id,tuningOf(id,fit)) : tuningOf(id,fit,stage.spec);
  const bank = arena ? new Bank(Math.min(3.65, tuning.crash.radius + tuning.crash.end + .2), ground, id) : null;
  const { chassis: b, drive, steering, tyres, surfaces } = tuning;
  const dt = 1/b.hz, half = b.wheelbase/2, track = b.track/2, weight = b.gravity*b.mass/4, high = b.cg+b.lift;
  const tandem = id === 'six' ? hit() : null;
  const inLine = b.feet?.every(x => x === 0);
  const leftRight = b.feet ?? [-track,track,-track,track], foreAft = [half,half,-half+b.lead,-half];
  // On an outfit the rider holds against the tug at the bars. A little of it still gets through.
  const pullAt = b.lead ? leftRight.map(x => .08*x) : leftRight;
  // The centre of mass lies so far ahead of the middle between the axles. Each wheel carries its share of the weight on a spring
  // that suits it, so that the car stands level, and its tyre is made for a load of its own.
  const ahead = b.wheelbase*(b.front-.5)+b.lead*(1-b.front)*.5, lever = foreAft.map(f => f-ahead);
  const bears = [b.front,b.front,1-b.front,1-b.front].map(x => 2*x*weight), firm = bears.map(x => x/weight), made = [2-tyres.wide,2-tyres.wide,tyres.wide,tyres.wide].map(x => x*weight);
  const car: VehicleState = {
    pos:[0,0,0], quat:[0,0,0,1], vel:[0,0,0], angVel:[0,0,0], wheels:[wheel(),wheel(),wheel(),wheel()],
    speed:0, rpm:drive.idle, throttle:0, brake:0, handbrake:0, boost:0, limiter:false, gear:1, shifting:false,
    airTime:0, upsideDown:false, handwheel:0, s:0, d:0,
  };
  if (tuning.electric) car.power = 0;
  const {pos, vel, angVel, wheels, quat} = car;
  /** what it does that no car does; a car: null, and nothing below is any different */ const antics = id === 'moonster' ? matador() : (CAR_SPEC[id].shed || CAR_SPEC[id].bike) && MACHINES[id as ShedCar].antics?.(tuning,stage,jet) || null;
  const lean = MACHINES[id as ShedCar]?.lean?.(tuning);
  const contacts = new Contacts(stage.colliders,tuning,factsOf(stage.spec.place)?.lap?.scrape);
  const motors = tuning.electric ? new Motors(tuning,tuning.electric) : null, engine = motors ?? (id === 'soletrader' ? new Feet(tuning) : new Powertrain(tuning, stage.spec.place === 'nose' && id !== 'secondwind' ? stage.road.y[-stage.road.s0] : undefined));
  const pencil = stage.spec.practice ? new FlickGauge(steering) : undefined;
  const gauges = { ...(pencil && { flick: pencil }), kw: 0, abs: false, tc: false, stability: false };
  const aero = tuning.aero ? new Aero(tuning,tuning.aero) : null, lift = tuning.aero?.at ?? 0, swift = !!CAR_SPEC[id].fan;
  const coach = createBot(stage,steering.easySkill,id,tuning);
  /** the same helpers for the longer way of a circuit, and whether they mean to go there next */
  const aside = stage.joker ? { ...stage, road: stage.joker } : null, coachAside = aside && createBot(aside,steering.easySkill,id,tuning); let turning = false;
  const ace = createBot(stage,1,id,tuning.guard ? { ...tuning, driver: tuning.guard } : tuning);
  const aceAside = aside && createBot(aside,1,id,tuning.guard ? { ...tuning, driver: tuning.guard } : tuning);
  /** open country: there the help goes by where the car is going, not by the plan of the track */ const band = stage.road.wide ? new Band(stage) : null;
  const centre = hit(), groundHits = [hit(), hit(), hit(), hit()];
  const compression = new Float64Array(4), damping = new Float64Array(4), fastBump = new Float64Array(4);
  const slopeX = new Float64Array(4), slopeZ = new Float64Array(4);
  let feel = feelOf(tuning,null), /** its share in the speed where there is no plan to follow, for the careful driver of full help too */ watch: (typeof eases)[number] = null, held = false;
  let accumulator = 0, shift = 0, splash = 0, scrape = 0, throttleCut = 0;
  let sunk = 0; // how far below the surface of a lake the wheels have gone
  let cx = 0, cy = 0, cz = 0; // centre of mass
  let yaw = 0, pitch = 0, roll = 0, yawRate = 0, pitchRate = 0, rollRate = 0;
  let sy = 0, dy = 1, rx = 1, ry = 0, rz = 0, fx = 0, fy = 0, fz = -1, ux = 0, uy = 1, uz = 0;
  let steer = 0;
  let swung = 0, jab = 0, gone = 9, loose = 0, shown = false; // the flick: last side, how long the stick was there, how long ago that was, how long the help still keeps out of it
  /** how far the tail is out on purpose, by the handbrake or a flick, until the path has come round to the nose; radians */ let slid = 0;
  /** on two wheels: how late the driver may be before the help leans in; for how long somebody has been pulling against it, to which side they pull, and whether they do it on purpose */ let spare = 1, against = 0, pulled = 0, meant = false;
  let along = 0, reach = 0; // the point of the road that the car is level with, and how far that may move on

  const hands: Controls = { steer:0, throttle:0, brake:0, handbrake:0, shiftUp:false, shiftDown:false, aero:false };
  const frame: { -readonly [K in keyof Body]: Body[K] } = { car, tuning, ground, stage, contacts, dt, aids:null, remount:0, held:false, yaw:0, pitch:0, roll:0, yawRate:0, pitchRate:0, rollRate:0, grounded:false, ahead:0, aside:0, push:0, shove:0, lift:0, turn:0, nose:0, lean:0 };
  let pressed = false, stale = false; // the button for the trick, and whether it has been down since before the car was put back: that is no new press
  function lend() { frame.held = held; frame.yaw = yaw; frame.pitch = pitch; frame.roll = roll; frame.yawRate = yawRate; frame.pitchRate = pitchRate; frame.rollRate = rollRate; }
  function take() { ({ yaw, pitch, roll, yawRate, pitchRate, rollRate } = frame); }

  // Body axes from yaw, nose-up pitch, right-side-up roll, in that order.
  function axes() {
    sy = dsin(yaw); dy = dcos(yaw);
    const sp = dsin(pitch), cp = dcos(pitch), sr = dsin(roll), cr = dcos(roll);
    fx = -sy*cp; fy = sp; fz = -dy*cp;
    rx = dy*cr+sy*sp*sr; ry = cp*sr; rz = -sy*cr+dy*sp*sr;
    ux = -dy*sr+sy*sp*cr; uy = cp*cr; uz = sy*sr+dy*sp*cr;
    pos[0] = cx-b.cg*ux-ahead*fx; pos[1] = cy-b.cg*uy-ahead*fy; pos[2] = cz-b.cg*uz-ahead*fz;
  }

  function publish() {
    const a = dcos(yaw/2), h = dsin(yaw/2), c = dcos(pitch/2), s = dsin(pitch/2);
    const u = dcos(roll/2), v = dsin(roll/2);
    quat[0] = a*s*u+h*c*v; quat[1] = h*c*u-a*s*v;
    quat[2] = a*c*v-h*s*u; quat[3] = a*c*u+h*s*v;
    angVel[0] = dy*pitchRate-fx*rollRate; angVel[1] = yawRate-fy*rollRate; angVel[2] = -sy*pitchRate-fz*rollRate;
    car.upsideDown = uy < 0;
    // On one wheel the fork can point up at the sky while the speedometer still reads road speed.
    car.speed = inLine && !wheels[0].contact ? -vel[0]*sy-vel[2]*dy : vel[0]*fx+vel[1]*fy+vel[2]*fz;
    car.handwheel = steer*steering.ratio;
    follow();
  }

  const road = stage.road, sameRoad = 6, shortCut = 60, lap = road.lap ?? 0, longer = stage.joker;
  const away = (i: number, r = road) => (pos[0]-r.x[i])*(pos[0]-r.x[i])+(pos[2]-r.z[i])*(pos[2]-r.z[i]);
  /** where it would be on the longer way of a circuit: both roads are the same everywhere else */ let beside = 0;
  /** so near to the place where the longer way crosses the road, squared, nobody changes from one to the other: whoever comes over it stays on their own */ const OVER = 26*26, cross = stage.crossing;

  // The ground knows the nearest road. Beyond a hairpin or beside a loop
  // that is another leg, perhaps the last one before the finish. The car
  // belongs to the stretch it was driving, and changes to another only when
  // it stands on it and has cut no more than a corner.
  function follow() {
    ground.sample(pos[0],pos[2],centre);
    // In the pits any of the three circuits is ours to take. There is no prescribed route or shortcut.
    if (stage.spec.practice) { car.s = centre.s; car.d = centre.d; along = clamp(Math.round(car.s-road.s0),0,road.count-1); return; }
    if (lap) centre.s += lap*Math.round((road.s0+along-centre.s)/lap); // the ground knows one lap, the car how many it has driven
    // Across the inside of a bend the road goes by faster than the car, but not any faster than this.
    reach = Math.min(8,reach+3*dt*Math.sqrt(vel[0]*vel[0]+vel[2]*vel[2]));
    let best = away(along), step = 1;
    while (reach >= 1) {
      const i = along+step, d = i >= 0 && i < road.count ? away(i) : Infinity;
      if (d < best) { along = i; best = d; reach--; }
      else if (step > 0) step = -1;
      else break;
    }
    if (longer) {
      beside = clamp(beside,along-90,along+90); let far = away(beside,longer);
      for (let n = 0; n < 8; n++) { const up = beside+1 < road.count ? away(beside+1,longer) : Infinity, down = beside > 0 ? away(beside-1,longer) : Infinity; if (up < far && up <= down) { beside++; far = up; } else if (down < far) { beside--; far = down; } else break; }
      // in the fork it belongs to the one it is nearer to, and does not change its mind for a hand's breadth.
      // Whoever lets the car steer all by itself is not taken round again because somebody has pushed them: only when they are to turn off, or have left the road
      const shoved = feel.lane === 1 && !car.joker && !turning && best < road.halfR[along]*road.halfR[along];
      if (!cross || (pos[0]-cross.x)*(pos[0]-cross.x)+(pos[2]-cross.z)*(pos[2]-cross.z) > OVER) car.joker = !shoved && road.x[beside] !== longer.x[beside] && far < best-(car.joker ? -.6 : .6);
      if (car.joker) {
        const x = pos[0]-longer.x[beside], z = pos[2]-longer.z[beside], psi = longer.psi[beside]; along = beside;
        car.s = road.s0+beside-(x*dsin(psi)+z*dcos(psi)); car.d = x*dcos(psi)-z*dsin(psi); return;
      }
      if (Math.abs(beside-along) > 60) beside = along;
    }
    const s = road.s0+along, leap = Math.abs(centre.s-s);
    if (leap > sameRoad || road.wide && Math.abs(centre.d) > 95) { // the ground knows the way to the road only as far as a hundred metres
      const width = centre.d < 0 ? road.halfL : road.halfR, there = clamp(Math.round(centre.s-road.s0),0,road.count-1);
      if (leap > shortCut || Math.abs(centre.d) > width[there] || car.airTime > 0 || uy < b.probeRoof) {
        const x = pos[0]-road.x[along], z = pos[2]-road.z[along], psi = road.psi[along];
        car.s = road.wide ? s-clamp(x*dsin(psi)+z*dcos(psi),-1,1) : s; car.d = Math.sqrt(best)*(x*dcos(psi)-z*dsin(psi) < 0 ? -1 : 1);
        return;
      }
      along = there;
    }
    car.s = centre.s; car.d = centre.d;
  }

  function suspension(initialize: boolean) {
    let afloat = 0;
    for (let i=0; i<4; i++) {
      const w = wheels[i], h = groundHits[i], x = leftRight[i], f = foreAft[i];
      w.px = pos[0]+rx*x+fx*f; w.pz = pos[2]+rz*x+fz*f;
      if (tandem && i >= 2) {
        // Rocker bogie. One driven shaft per side, two contact patches. The pivot sees their mean
        // height until it hits a stop, then rides up with the higher one. Take grip from the loaded end.
        ground.sample(w.px+fx*TANDEM,w.pz+fz*TANDEM,h);
        ground.sample(w.px-fx*TANDEM,w.pz-fz*TANDEM,tandem);
        const tilt = clamp(.5*(h.y-tandem.y)-fy*TANDEM,-ROCKER,ROCKER);
        h.y = Math.max(h.y-fy*TANDEM-tilt,tandem.y+fy*TANDEM+tilt);
        h.nx = .5*(h.nx+tandem.nx); h.ny = .5*(h.ny+tandem.ny); h.nz = .5*(h.nz+tandem.nz);
        if (tilt < 0) { h.surface = tandem.surface; h.wet = tandem.wet; }
      } else ground.sample(w.px,w.pz,h);
      w.surface = h.surface; w.wet = h.wet;
      if (b.beam && i >= 2) {
        // The walking beam puts half the load at each end. Remember its tilt for the picture and the film.
        const a = ground.height(w.px+fx*b.beam,w.pz+fz*b.beam), z = ground.height(w.px-fx*b.beam,w.pz-fz*b.beam);
        h.y = .5*(a+z); car.shed![i] = clamp(.5*(a-z)-fy*b.beam,-.19,.19);
      }
      if (h.surface === Surface.DeepWater) { h.y -= sunk; afloat++; }
      w.py = h.y + surfaces[h.surface][6]*dsin(w.px*tyres.chatterX+w.pz*tyres.chatterZ);
      const gap = w.py - (pos[1]+ry*x+fy*f) + b.lift;
      const travel = uy > b.minUpright ? Math.max(-b.droop,gap) : -b.droop;
      const blend = initialize ? 1 : b.slopeFilter*dt;
      slopeX[i] += blend*(clamp(h.nx/Math.max(.1,h.ny),-b.maxSlope,b.maxSlope)-slopeX[i]);
      slopeZ[i] += blend*(clamp(h.nz/Math.max(.1,h.ny),-b.maxSlope,b.maxSlope)-slopeZ[i]);
      const shaft = (travel-compression[i])/dt;
      const rate = clamp(shaft,-b.damperSpeed,b.damperSpeed);
      // Limit the high-speed valve to motion into the filtered road
      // plane. A single sharp rut should not kick the body like a jump.
      const approach = -vel[1]-vel[0]*slopeX[i]-vel[2]*slopeZ[i]-pitchRate*lever[i]-rollRate*x;
      fastBump[i] = initialize ? 0 : b.fastCompression*Math.max(0,Math.min(shaft,approach)-b.highSpeed);
      damping[i] = initialize ? 0 : damping[i]+b.damperFilter*dt*(rate-damping[i]);
      compression[i] = travel;
      w.travel = Math.min(b.bump,travel) - b.lift;
      w.contact = gap > -b.droop && uy > b.minUpright;
      if (!w.contact) { damping[i] = 0; w.py = pos[1]+ry*x+fy*f-(b.droop+b.lift)*uy; }
    }
    sunk = initialize ? 0 : clamp(sunk+(afloat>1 ? tyres.sinking : -2*tyres.sinking)*dt,0,tyres.depth);
    for (let i=0; i<4; i++) {
      const w = wheels[i], rate = damping[i];
      const spring = bears[i] + firm[i]*b.spring*compression[i] + b.bumpRate*Math.max(0,compression[i]-b.bump);
      const bar = (i<2 ? b.antiRollFront : b.antiRollRear)*(w.travel-wheels[i^1].travel);
      w.load = w.contact ? clamp(spring + bar + fastBump[i] + firm[i]*rate*(rate>0 ? b.compression : b.rebound),0,b.peakLoad) : 0;
    }
  }

  function place(s: number, d = 0, again = true, fast = 0, heading?: number) {
    const r = car.joker && longer || road, idx = clamp(s-r.s0,0,r.count-1.000001); // whoever is helped on the longer way goes on there
    const i = Math.floor(idx), t = idx-i;
    along = beside = Math.round(idx);
    yaw = lerp(r.psi[i],r.psi[i+1],t);
    const x = lerp(r.x[i],r.x[i+1],t) + d*dcos(yaw);
    const z = lerp(r.z[i],r.z[i+1],t) - d*dsin(yaw);
    if (heading !== undefined) yaw = heading;
    pitch = datan(lerp(r.grade[i],r.grade[i+1],t));
    roll = datan(lerp(r.bank[i],r.bank[i+1],t));
    axes();
    cx = x+b.cg*ux+ahead*fx; cy = ground.height(x,z)+(b.cg+b.lift)*uy+ahead*fy; cz = z+b.cg*uz+ahead*fz;
    aero?.settle();
    yawRate = pitchRate = rollRate = steer = accumulator = shift = splash = scrape = throttleCut = swung = loose = slid = against = pulled = 0;
    vel.fill(0); slopeX.fill(0); slopeZ.fill(0);
    pencil?.reset(); engine.reset(); contacts.reset(again); gauges.kw = 0; gauges.abs = gauges.tc = gauges.stability = false;
    car.gear = 1; car.rpm = drive.idle; car.shifting = car.limiter = false;
    car.throttle = car.brake = car.handbrake = car.airTime = car.boost = 0;
    if (tuning.electric) car.power = 0;
    if (!frame.remount) { stale = pressed; antics?.reset(car); }
    for (const w of wheels) w.spin = w.spinRate = w.slipLong = w.slipLat = w.steer = 0;
    axes();
    if (fast) { vel[0] = fx*fast; vel[1] = fy*fast; vel[2] = fz*fast; for (const w of wheels) w.spinRate = fast/b.radius; if (!tuning.electric) car.gear = Math.min(3, drive.speeds.length-1); }
    if (heading !== undefined) { car.gear = 1; cy += .23; vel[1] = 2.4; axes(); }
    suspension(true); publish();
  }

  // Floor, sill and roof probes catch a bottomed suspension or a rollover.
  function body(events: SimEvent[]) {
    // Catch a narrow ridge between the tyres as well as individual corners.
    const under = groundHits[0].surface === Surface.DeepWater || groundHits[1].surface === Surface.DeepWater ? sunk : 0;
    let depth = Math.max(0,ground.height(pos[0],pos[2])-under-pos[1]-b.belly), side = 0, arm = 0;
    for (let i=0; i<(uy < b.probeRoof ? 8 : 4); i++) {
      const x = (i&1 ? 1 : -1)*(i<4 ? track : b.roofWidth);
      const f = (i&2 ? -1 : 1)*(i<4 ? half : b.roofLength);
      const y = i<4 ? b.belly : b.roof;
      const floor = i<4 && uy > b.probeRoof ? groundHits[i].y :
        ground.height(pos[0]+x*rx+f*fx+y*ux,pos[2]+x*rz+f*fz+y*uz)-under;
      const through = floor-(pos[1]+x*ry+f*fy+y*uy);
      if (through > depth) { depth = through; side = x*dcos(roll)-(y-b.cg)*dsin(roll); arm = f-ahead; }
    }
    if (!depth) return;
    cy += depth; pos[1] += depth;
    // at 200 mph a road that falls away beneath the car is not something it drops onto. The others have never been told, and are not quick enough to notice
    const falls = swift ? -vel[0]*slopeX[0]-vel[2]*slopeZ[0] : 0, impact = Math.max(0,falls-vel[1]-side*rollRate-arm*pitchRate);
    const impulse = impact/(1/b.mass+side*side/b.rollInertia+arm*arm/b.pitchInertia);
    vel[1] += impulse/b.mass; rollRate += impulse*side/b.rollInertia; pitchRate += impulse*arm/b.pitchInertia;
    const speed = Math.sqrt(vel[0]*vel[0]+vel[2]*vel[2]);
    const friction = uy > b.probeRoof ? b.skidPlateFriction : b.bodyFriction;
    const slow = Math.max(0, 1-(b.gravity*dt+impulse/b.mass)*friction/Math.max(1,speed));
    vel[0] *= slow; vel[2] *= slow;
    if (uy < b.probeRoof) yawRate *= slow;
    if (scrape<=0 && (impact > b.scrapeSpeed || speed > b.scrapeSpeed)) {
      if (impact > b.impactSpeed) events.push({ type:'impact', kind:-1, pos:[...pos], normal:[0,1,0], speed:impact });
      else events.push({type:'scrape', speed, pos:[...pos], surface:centre.surface});
      scrape = b.scrapeDelay;
    }
  }

  // Swing away from the bend, come off the power, throw the car into it: the tail comes round by itself. Whoever does that
  // means it, so the help keeps out of it for a moment. It is still there to catch the slide with the steering.
  function flick(stick: number, pedal: number, slip: number, hand: number, events: SimEvent[]) {
    loose = Math.max(0,loose-dt); gone += dt;
    pencil?.step(dt,stick,hand,slip,loose);
    if (loose && !shown && Math.abs(slip) > steering.flickAngle) { shown = true; events.push({type:'flick'}); pencil?.counted(); }
    if (Math.abs(stick) < steering.flickStick) return;
    const to = Math.sign(stick);
    if (to !== swung) {
      if (gone < steering.flickGap && jab < steering.flickSwing && pedal < steering.flickPedal && car.speed > steering.flickSpeed && !car.airTime) { loose = steering.flickTime; shown = false; pencil?.swing(hand); }
      else if (pencil && swung && (!loose || shown)) pencil.missed(car,jab,gone,pedal);
      swung = to; jab = 0;
    } else if (gone > steering.flickGap) jab = 0; // the stick was let go in between, so this is a new swing and not the rest of the last bend
    jab += dt; gone = 0;
  }

  function tick(input: Controls, events: SimEvent[]) {
    if (antics?.hands) { Object.assign(hands,input); hands.rear = input.rear; pressed = !!input.aero; stale &&= pressed; hands.aero = pressed && !stale; lend(); antics.hands(frame,hands,events); if (!held) take(); input = hands; }
    let pedal = input.throttle, brake = input.brake, stick = input.steer;
    const speed = Math.abs(car.speed), side = vel[0]*dy-vel[2]*sy;
    const slip = datan2(side,Math.max(steering.helpSpeed,car.speed));
    if (!held) flick(input.steer,input.throttle,slip,input.handbrake,events);
    // Whoever throws the tail out wants to leave the way the nose points. The tyres need about a second to bring the path round to it, and until they
    // have, the help keeps the nose where it is. It used to turn it back to where the car had come from. A car that steers all by itself still does that: it follows the road.
    const out = Math.abs(slip);
    if (!frame.aids || antics?.bars || feel.lane === 1) slid = 0;
    else if (input.handbrake > .3) slid = out;
    else if (loose && shown) slid = Math.max(slid,out);
    else if ((slid = Math.min(slid,out+.05)) < Math.max(.1,feel.slip)) slid = 0;
    const help = car.speed > 0 ? saturate(car.speed/steering.helpSpeed)*(1-input.handbrake) : 0, firm = help*(1-saturate(loose/steering.flickFade));
    /** in the open only a car that steers all by itself follows the track; the others are free, and may go so fast */
    const free = band && feel.lane < 1 && car.gear > 0 && speed > steering.helpSpeed && !input.handbrake && !held ? band.open(along) : 0;
    const most = free ? band!.limit(along,pos[0],pos[2],vel[0],vel[2],surfaces[wheels[0].surface][0]*b.gravity) : Infinity;
    if (!arena && (feel.lane || feel.pedals || spare < 1) && car.gear > 0 && !input.handbrake && !held) {
      const mountain = stage.spec.place === 'nose' && feel.lane === 1;
      // Ease off as the line opens out. A fast bike on road tyres needs room to recover on the gravel.
      const haste = mountain ? 1 - .12*saturate(Math.abs(car.d) - .3) : 1;
      const guide = (coachAside && (car.joker || turning) ? coachAside : coach).control(car,dt,haste,true);
      if (spare < 1) { // two wheels lean before they turn, and the help sees the bend before the driver does: where somebody is late it leans in for them. In open country there is no bend
        const wants = Math.sign(guide.steer), least = Math.abs(guide.steer)-spare-free, side = Math.abs(stick) > .1 ? Math.sign(stick) : 0;
        if (side !== pulled) { pulled = side; meant = side !== 0 && side*guide.steer < .05; } // who pulls where the road does not go means to; who still pulls when the bend is over is only late
        against = stick*wants < -.02 ? against+dt : Math.max(0,against-3*dt);
        if (least > 0) stick = wants*Math.max(stick*wants,lerp(least,stick*wants,stick*wants < 0 && meant ? 1 : saturate((against-.5)*2.5)));
      }
      // A hand held hard over can usually overrule full help. Here there is air beyond the edge.
      let room = 1;
      if (mountain) {
        const psi = road.psi[along]!, across = vel[0]*dcos(psi) - vel[2]*dsin(psi);
        // Leave enough ground to catch a swing in either direction, even while crossing the middle.
        // A heavy bike needs the same allowance for rolling back as on the way into a bend.
        room = spare*saturate((2.35 - Math.abs(car.d) - .85*Math.abs(across))*.75);
      }
      const bias = feel.lane*(1 - steering.easyOverride*Math.abs(stick)*room)*(1-free*saturate((most-speed)/8)); // out there it only takes the wheel of somebody who is about to leave
      stick = lerp(stick,guide.steer,bias);
      if (feel.pedals && !free && speed > steering.helpSpeed) {
        pedal = Math.min(pedal,guide.throttle);
        brake = Math.max(brake,guide.brake);
      }
    }
    const ease = free ? watch : feel.ease;
    if (!arena && ease && !(free && car.airTime) && car.gear > 0 && speed > steering.helpSpeed && !input.handbrake && !held) {
      const plan = (aceAside && (car.joker || turning) ? aceAside : ace).pace(car), best = free ? Math.min(most/free,plan/Math.max(1e-6,1-free)) : plan;
      pedal = Math.min(pedal,saturate(1-(car.speed-best*ease.from)/ease.over));
      brake = Math.max(brake,ease.most*saturate((car.speed-best*ease.brakeFrom)/ease.brakeOver));
    }
    if (bank && !held && !car.airTime && car.speed > 1.5 && car.gear > 0 && !input.handbrake) stick = bank.guide(pos,sy,dy,yawRate,stick);
    if (feel.lift && car.speed > steering.liftStart && !input.handbrake) {
      const corner = saturate(Math.abs(stick)/steering.liftStick)*(free ? lerp(1,saturate((Math.abs(yawRate*speed)-2)/4),free) : 1); // out there a touch of the wheel on the way straight on is no bend
      const lift = saturate((car.speed-steering.liftStart)/(steering.liftFull-steering.liftStart));
      pedal = Math.min(pedal,1-feel.lift*lift*corner);
    }
    const counter = clamp(slip*feel.counter*help,-steering.maxCorrection,steering.maxCorrection);
    const asked = antics?.bars ? antics.bars(frame,stick,slip,counter) : -stick*steerLock(speed,steering)-counter;
    const target = clamp(asked+steering.pull*help,-steering.lock,steering.lock);
    const rate = steering.rate*dt/(1+steering.rateSpeed*speed)*(steer*(target-steer)<0 ? steering.returnRate : 1);
    steer += clamp(target-steer,-rate,rate);
    wheels[0].steer = wheels[1].steer = steer;
    antics?.rear?.(frame,input.rear);
    car.handbrake = input.handbrake;
    if (aero) { aero.update(car,!!input.aero,dt,yawRate*speed); engine.drain = aero.watts; }
    engine.update(car,held,pedal,brake,shift,throttleCut,events);
    if (motors) gauges.kw = motors.kw;
    gauges.abs = gauges.tc = gauges.stability = false;
    shift = 0;
    if (held) {
      if (bull && bull.turn) { yaw += bull.turn*dt; axes(); suspension(true); publish(); }
      car.handwheel = steer*steering.ratio; return;
    }
    splash -= dt; scrape -= dt;
    const forward = -vel[0]*sy-vel[2]*dy;
    const magnitude = Math.sqrt(forward*forward+side*side);
    /** In such a slide the drive pulls the car round to its nose, and wheels that hardly slip cannot. A stick held over asks for something else: a tighter line, or the way back. */
    const pull = slid ? 1-Math.min(1,Math.abs(stick)) : 0;
    const drag = aero ? b.drag+aero.drag : b.drag, press = b.downforce*magnitude*magnitude;
    let longitudinal = -drag*forward*magnitude, lateral = -drag*side*magnitude;
    let vertical = -b.mass*b.gravity-press;
    let turn = 0, nose = -b.wheelbase*b.balance*press, lean = 0, grounded = false, cut = 0;
    if (aero) { vertical -= aero.press; nose -= lift*aero.press; }
    const sn = dsin(steer), cs = dcos(steer);
    const cp = dcos(pitch), cr = dcos(roll), sr = dsin(roll);

    for (let i=0; i<4; i++) {
      const w = wheels[i], x = leftRight[i], f = lever[i], load = w.load;
      const sin = i<2 ? sn : w.steer ? dsin(w.steer) : 0, cos = i<2 ? cs : w.steer ? dcos(w.steer) : 1;
      const vx = side-yawRate*f, vf = forward+yawRate*x;
      const along = vf*cos-vx*sin, across = vx*cos+vf*sin;
      const surface = surfaces[w.surface], mu = surface[0], lat = surface[1], lng = surface[2];
      const falloff = surface[3], rollLoss = surface[4], drag = surface[5], roughness = surface[6];
      const peak = load*mu*(i<2 ? tyres.frontGrip : tyres.rearGrip)*(1-tyres.wetLoss*w.wet)*Math.max(tyres.gripFloor,1-tyres.loadSensitivity*(load/made[i]-1))*(1+tyres.rough*roughness);
      const denom = Math.max(tyres.lowSpeed,Math.abs(along));
      const longSlip = w.spinRate*b.radius-along;
      let push = 0, grip = 0;
      if (w.contact) {
        grounded = true;
        const u = longSlip/(lng*denom), v = across/(lat*denom);
        const slipRatio = Math.sqrt(u*u+v*v);
        // Shared friction budget. Cap numerical stiffness at parking speed
        // so wheel inertia can't reverse the slip in a single tick.
        const loss = falloff*(1-1/(1+tyres.slideRate*Math.max(0,slipRatio-1)));
        // tanh(bite*slip) using the same deterministic maths as the road.
        const decay = dexp(-2*slipRatio*tyres.bite);
        const scale = peak*(1-loss)*(1-decay)/((1+decay)*Math.max(.00001,slipRatio));
        const traction = along*longSlip>0 ? tyres.traction : 1;
        push = u*Math.min(scale*traction, drive.inertia*lng*denom/(dt*b.radius*b.radius));
        grip = -v*scale*(i<2 ? 1 : 1-car.handbrake*(1-tyres.rearHandGrip));
        if ((w.surface === Surface.Water || w.surface === Surface.DeepWater || arena && w.surface === Surface.Mud && w.wet > .82) && splash<=0 && magnitude>tyres.splashSpeed) {
          events.push({type:'splash', pos:[w.px,w.py,w.pz],size:saturate(magnitude/tyres.splashFull)});
          splash = tyres.splashDelay;
        }
      }
      let torque = engine.torque(i,car.handbrake);
      if (feel.tc < Infinity && w.contact && torque*longSlip>0 && car.throttle>0) {
        const spin = Math.abs(longSlip)/(denom*lng);
        const allowed = feel.tc+pull*Math.min(8,Math.abs(across)/(lat*denom))+(feel.crawl ? saturate((steering.crawlEnd-speed)/steering.crawlFade)*Math.min(8,3*Math.abs(across)/(lat*denom)) : 0);
        cut = Math.max(cut, saturate((spin-allowed)/drive.tcCut));
        const limit = allowed*peak*tyres.traction*b.radius;
        if (cut > .01 || Math.abs(torque) > limit) gauges.tc = true;
        torque = clamp(torque,-limit,limit);
      }
      const brakes = car.brake*drive.brake*(i<2 ? drive.frontBias : 1-drive.frontBias)*.5;
      const spin = w.spinRate+(torque-push*b.radius)*dt/drive.inertia;
      // ABS can release the brakes but cannot add wheel speed.
      const lockMargin = Math.max(0,spin*Math.sign(along)-(Math.abs(along)-feel.abs*lng*denom)/b.radius);
      const abs = feel.abs && w.contact ? Math.min(brakes,lockMargin*drive.inertia/(dt*b.radius)) : brakes;
      if (abs < brakes && speed > 1) gauges.abs = true;
      const stop = (abs+(i<2 ? 0 : car.handbrake*drive.handbrake*.5))*b.radius*dt/drive.inertia;
      w.spinRate = clamp(spin-clamp(spin,-stop,stop),-tyres.maxSpin,tyres.maxSpin);
      w.spin += w.spinRate*dt;
      const digging = roughness*tyres.digging*Math.abs(across);
      const resistance = load*(rollLoss + drag*magnitude + digging)*tyres.rolling;
      const forceF = push*cos+grip*sin - load*(sy*slopeX[i]+dy*slopeZ[i]) - resistance*vf/Math.max(tyres.rollingSpeed,magnitude);
      const forceR = grip*cos-push*sin + load*(dy*slopeX[i]-sy*slopeZ[i]) - resistance*vx/Math.max(tyres.rollingSpeed,magnitude);
      longitudinal += forceF; lateral += forceR; vertical += load;
      turn += pullAt[i]*forceF-f*forceR;
      nose += (f*cp+b.cg*fy)*load+high*forceF;
      lean += (x*cr+b.cg*sr)*load+high*forceR;
    }

    throttleCut += (cut-throttleCut)*dt*drive.dump;
    if (grounded) {
      // the further the driver steers out of such a slide, the more firmly the help takes the nose back
      const wide = Math.max(feel.slip,slid*(1-saturate(stick*Math.sign(slip)))), excess = slip-clamp(slip,-wide,wide);
      const beforeHelp = turn;
      turn -= b.yawInertia*firm*feel.yaw*(excess*steering.spinGain+yawRate*steering.yawDamping);
      if ((feel.hold || slid) && !antics?.bars) { // what leans turns as far as it leans
        // The stick asks for a turn, from none to all that the tyres can hold.
        let grip = surfaces[wheels[0].surface][0]*b.gravity; if (aero) grip *= 1+(press+aero.press)/(b.mass*b.gravity);
        const most = Math.min(steering.holdGrip*grip/Math.max(steering.helpSpeed,speed),speed*steering.lock/b.wheelbase);
        const miss = yawRate+stick*most;
        turn -= b.yawInertia*firm*feel.hold*miss;
        // steering out of the slide turns the car as far as the stick asks, steering into it winds the nose no further
        if (slid) turn -= b.yawInertia*firm*feel.yaw*HOLD*(stick*slip > 0 ? miss : yawRate);
      }
      gauges.stability = Math.abs(turn-beforeHelp) > .1*b.yawInertia;
    } else {
      if (uy > 0) {
        if (bank?.steady) {
          nose -= b.pitchInertia*(18*pitch+5.7*pitchRate);
          lean -= b.rollInertia*(11*roll+3*rollRate);
        }
        nose -= b.pitchInertia*(pitch*feel.air+pitchRate*b.airDamping);
        lean -= b.rollInertia*(roll*feel.air+rollRate*b.airDamping);
      } else {
        rollRate *= 1-dt*b.airDamping;
        pitchRate *= 1-dt*b.airDamping;
      }
    }
    if (antics?.push) {
      lend(); frame.grounded = grounded; frame.ahead = forward; frame.aside = side; frame.push = longitudinal; frame.shove = lateral; frame.lift = vertical; frame.turn = turn; frame.nose = nose; frame.lean = lean;
      antics.push(frame,events); take(); ({ push:longitudinal, shove:lateral, lift:vertical, turn, nose, lean } = frame);
    }
    // The rear wheels can swing the truck round on the loose sand. No change of line in the air.
    if (bull && grounded) turn += b.yawInertia*clamp(16*(bull.turn-yawRate),-16,16);
    yawRate = clamp(yawRate+turn*dt/b.yawInertia,-b.maxYawRate,b.maxYawRate);
    pitchRate = clamp(pitchRate+nose*dt/b.pitchInertia,-b.maxTiltRate,b.maxTiltRate);
    rollRate = clamp(rollRate+lean*dt/b.rollInertia,-b.maxTiltRate,b.maxTiltRate);
    vel[0] += (lateral*dy-longitudinal*sy)*dt/b.mass;
    vel[1] += vertical*dt/b.mass;
    vel[2] -= (lateral*sy+longitudinal*dy)*dt/b.mass;
    const cap = b.maxSpeed / Math.sqrt(vel[0]*vel[0]+vel[1]*vel[1]+vel[2]*vel[2]);
    if (cap < 1) { vel[0] *= cap; vel[1] *= cap; vel[2] *= cap; }
    cx += vel[0]*dt; cy += vel[1]*dt; cz += vel[2]*dt;
    yaw += yawRate*dt; pitch = clamp(pitch+pitchRate*dt,-b.maxPitch,b.maxPitch); roll = wrapPi(roll+rollRate*dt);
    axes();
    contacts.solve(pos,vel,sy,dy,yawRate,events);
    if (bank) yawRate = bank.turn(pos,vel,sy,dy,yawRate,car.gear < 0,dt);
    cx = pos[0]+b.cg*ux+ahead*fx; cz = pos[2]+b.cg*uz+ahead*fz;
    yawRate = clamp(yawRate+contacts.yawImpulse,-b.maxYawRate,b.maxYawRate);
    rollRate = clamp(rollRate+contacts.rollImpulse,-b.maxTiltRate,b.maxTiltRate);
    // Sample at the new pose for the renderer and the next force solve.
    suspension(false);
    if (wheels[0].contact || wheels[1].contact || wheels[2].contact || wheels[3].contact) {
      if (car.airTime>0) {
        let closing = 0;
        for (let i=0; i<4; i++) if (wheels[i].contact) {
          const h = groundHits[i];
          closing = Math.max(closing,-vel[0]*h.nx-vel[1]*h.ny-vel[2]*h.nz);
        }
        if (closing>b.landingSpeed) events.push({type:'land',speed:closing});
      }
      car.airTime = 0;
    } else car.airTime += dt;
    body(events);
    if (antics?.after) {
      lend(); antics.after(frame,events); take();
      if (frame.remount) {
        const left = accumulator;
        if (arena) place(pos[0]+START,pos[2],false,frame.remount,yaw);
        else place(car.s,0,false,frame.remount);
        accumulator = left; frame.remount = 0;
        return;
      }
      axes();
    }
    publish();
  }

  const seats: Moving[] = [];
  place(0);
  return {
    state:car, place, gauges,
    setAids(aids) { bank?.setAids(aids); if (arena && aids) aids = { ...aids, lane:0, bends:0 }; frame.aids = aids; feel = feelOf(tuning,aids); spare = aids && lean ? LATE[Math.max(aids.turning,Math.min(1,aids.slides))]*Math.min(1,.9/lean.whole) : 1; watch = aids && eases[Math.min(aids.bends,3)]; },
    turnOff(on) { turning = on; },
    setAutoGears(on) { engine.automatic = on || id === 'secondwind'; },
    mass: b.mass,
    meet(other, kind = id, lag = 0, seat = 0, weighs, shape) {
      if (!other) { contacts.others[seat] = null; return; }
      const [x, y, z, w] = other.quat, sin = 2*(x*z+w*y), cos = 1-2*(x*x+y*y), flat = 1/(Math.sqrt(sin*sin+cos*cos) || 1);
      const { end, radius, mass, belly } = bodyOf(kind), theirs = weighs ?? mass;
      const o = contacts.others[seat] = seats[seat] ??= { x: 0, y: 0, z: 0, sin: 0, cos: 1, vx: 0, vz: 0, end, radius, lag, share: 0 }; // the same one every time: this runs at every step for every car
      if (stage.spec.place === 'medina') o.belly = belly; // low goods can pass under a truck
      if (id === 'potato') o.ramp = kind === 'fishtank';
      if (kind === 'fishtank' && other.shed) {
        const n = Math.floor(other.shed[2] + .001);
        if (n > (o.fish ?? 0) && other.shed[0] < .08) contacts.blownBy(other);
        o.fish = n;
      }
      o.x = other.pos[0]; o.y = other.pos[1]; o.z = other.pos[2]; o.sin = sin*flat; o.cos = cos*flat; o.vx = other.vel[0]; o.vz = other.vel[2]; o.end = shape?.end ?? end; o.radius = shape?.radius ?? radius; o.lag = lag; o.share = 2*tuning.crash.carShare*theirs/(theirs+b.mass);
    },
    setHeld(on) {
      held = on;
      if (on) {
        aero?.clear();
        yawRate = pitchRate = rollRate = 0;
        vel.fill(0);
        for (let i=0; i<4; i++) wheels[i].spinRate = wheels[i].slipLat = wheels[i].slipLong = 0;
        publish();
      }
    },
    step(seconds, controls, events) {
      if (controls.shiftUp || controls.shiftDown) shift = Number(controls.shiftUp)-Number(controls.shiftDown);
      accumulator += seconds*b.hz;
      while (accumulator >= 1-1e-10) { tick(controls,events); accumulator--; }
      // Report patch velocities after wheel integration and impacts.
      const vf = -vel[0]*sy-vel[2]*dy, vx = vel[0]*dy-vel[2]*sy;
      for (let i=0; i<4; i++) {
        const w = wheels[i], sn = dsin(w.steer), cs = dcos(w.steer);
        const forward = vf+yawRate*leftRight[i], side = vx-yawRate*lever[i];
        w.slipLong = w.contact ? w.spinRate*b.radius-forward*cs+side*sn : 0;
        w.slipLat = w.contact ? side*cs+forward*sn : 0;
      }
    },
  };
}
