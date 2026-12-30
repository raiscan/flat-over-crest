import type { CarId, Controls, Fit, StageData, VehicleState } from '../contracts';
import { datan, datan2, dcos, dlog, dsin } from '../stage/dmath';
import { clamp, lerp, saturate, wrapPi } from '../shared/mathx';
import { smooth } from './aero';
import { MACHINES } from './shed';
import type { Lean } from './shed/lean';
import { tuningOf, type Tuning } from './tuning';

export function steerLock(speed: number, steering: Tuning["steering"]) {
  return steering.lock / (1 + steering.speedScale*speed*speed);
}

/** Behind the finish the robot holds the wheel: past the people and to a stop on the road, whatever bend comes next.
 *  With nobody at the wheel two cars in three left the road there, some down the mountain. */
export function homeward({ steer, brake, handbrake }: Controls, bicycle = false): Controls {
  if (bicycle) return { steer, throttle: 0, brake: 0, handbrake: Math.max(.5, handbrake), shiftUp: false, shiftDown: false };
  return { steer, throttle: 0, brake: Math.max(.5, brake), handbrake: 0, shiftUp: false, shiftDown: false };
}

export function createBot(stage: StageData, skill: number, id: CarId = 'vesper', fit?: Fit | Tuning) {
  const tuning = tuningOf(id,fit,stage.spec), { chassis, driver: cfg, steering, tyres, surfaces, aero } = tuning;
  /** a motorcycle leans before it turns: whoever rides it has to begin that much earlier, and cannot throw it from one side to the other at any speed */
  const lean = MACHINES[id as keyof typeof MACHINES]?.lean?.(tuning);
  /** what the help keeps back on a bike that can hardly lean: whoever comes too fast on it has nothing left */ const reserve = lean ? Math.min(1,Math.sqrt(lean.top(99,9)/chassis.gravity/.75)) : 1;
  skill = saturate(skill);
  const road = stage.road;
  const pace = cfg.minPace + cfg.paceRange*skill;
  /** how many times the grip of its own weight it has, at this speed squared and with the fans at so much. A wing is up in every bend: whoever is in one has braked for it */
  const heavy = (surface: number, v2: number, fan = 1) => {
    if (!aero || !cfg.air) return 1;
    const suck = fan*(smooth(surfaces,surface) ? 1 : aero.leak), more = (Math.min(v2*(chassis.downforce+aero.down+aero.fanAir*suck),aero.most)+aero.fan*suck)/(chassis.mass*chassis.gravity);
    return 1+cfg.air*((1+more)*Math.max(tyres.gripFloor,1-tyres.loadSensitivity*more)-1); // twice the load is not quite twice the grip
  };
  // Backward pass in squared speed: retain a share of the friction circle
  // for steering under braking, and unload the tyres over convex crests.
  function plot(fan: number) {
    const plan = new Float64Array(road.count);
    for (let i = road.count-1; i >= 0; i--) {
      const ground = road.surface[i], grip = surfaces[ground][0]*chassis.gravity;
      const crest = Math.max(0, (road.grade[Math.max(0,i-3)]-road.grade[Math.min(road.count-1,i+3)])/6);
      const k = Math.abs(road.k[i]);
      const reach = (press: number) => Math.min(cfg.cruise+cfg.sprint*skill,
        Math.sqrt(Math.max(1, (lean ? Math.min(grip*pace,.9*lean.top(99,surfaces[ground][0]*tyres.frontGrip)) : grip*pace)*press + chassis.gravity*road.bank[i]*Math.sign(road.k[i]))/Math.max(.0001, k + crest*pace*surfaces[ground][0])),
        Math.sqrt(chassis.gravity*cfg.crestAllowance*press/crest));
      let limit = reach(heavy(ground,0,fan));
      if (cfg.air) for (let n = 0; n < 8; n++) limit = reach(heavy(ground,limit*limit,fan)); // the faster, the more the wind holds it
      if (lean) { // the time it has from one side to the other shrinks with the cube of the speed
        const a = Math.max(0,i-4), b = Math.min(road.count-1,i+4), sway = Math.abs(road.k[b]-road.k[a])/(b-a)/chassis.gravity;
        if (sway > 1e-6) for (let n = 0; n < 6; n++) limit = Math.min(limit,Math.sqrt(Math.sqrt(.75*lean.rate(limit,surfaces[ground][0])/sway*limit)));
      }
      const straightJump = k < cfg.jumpBend && crest > cfg.jumpCrest;
      let cap = straightJump ? Math.max(limit, cfg.jumpSpeed+cfg.jumpSprint*skill) : limit;
      // Coming down from the lighthouse, the road drops away under the landing. At full tilt the second bounce is over the cliff.
      if (straightJump && stage.spec.back && stage.spec.place === 'coast' && road.grade[Math.min(i+30,road.count-1)] < -.12) cap = Math.min(cap,25);
      const next = plan[i+1] ?? Infinity;
      const decel = Math.max(1, grip*cfg.braking*pace*heavy(ground,Math.min(next,cap)**2,fan) + chassis.gravity*road.grade[i]);
      plan[i] = Math.max(cfg.minSpeed, Math.min(cap, Math.sqrt(next**2 + 2*decel)));
    }
    return plan;
  }
  const plan = plot(1), calm = aero && (aero.fan || aero.fanAir) && aero.mode === 'fan' ? plot(0) : null;
  /** with the fans turned down it has to go slower */
  const planned = (i: number, fan = 1) => calm && fan < 1 ? Math.sqrt(lerp(calm[i]**2,plan[i]**2,fan)) : plan[i];

  /** and so it has to be slow enough for the bend a moment sooner: by this share of the time it takes to lean */
  const goal = (car: VehicleState, s: number, v: number, share: number) => { const at = Math.min(road.count-1,Math.round(s+v*cfg.brakePreview)), speed = planned(at,car.fan); return lean ? Math.min(speed,planned(Math.min(road.count-1,Math.round(at+v*share*lean.whole)))) : speed; };

  const controls: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false };
  function pedals(car: VehicleState, s: number, v: number, error: number, haste: number) {
    const target = haste * goal(car,s,v,.05) /
      (1 + cfg.lineLoss*Math.max(0,Math.abs(car.d)-cfg.lineTolerance) + cfg.angleLoss*Math.abs(error));
    controls.throttle = saturate(cfg.maintenance + cfg.throttleGain*(target-v));
    controls.brake = saturate(cfg.brakeGain*(v-target-cfg.maintenance/cfg.throttleGain));
    return controls;
  }
  /** which way it went a moment ago, and how quickly that changes, rad/s */ let was = 0, swing = 0;
  /** On a motorcycle the stick says how far to lean, and the lean comes late. So: where will it be by then, which way will it go, and what does the road ask for there? */
  function ride(car: VehicleState, lean: Lean, dt: number, haste: number) {
    const v = Math.max(0,car.speed), pace = Math.max(3,v), s = clamp(car.s-road.s0,0,road.count-1.001), i = Math.floor(s), psi = lerp(road.psi[i],road.psi[i+1],s-i);
    const q = car.quat, course = v > 3 ? datan2(-car.vel[0],-car.vel[2]) : datan2(2*(q[3]*q[1]+q[0]*q[2]),1-2*(q[0]*q[0]+q[1]*q[1]));
    const grip = surfaces[road.surface[i]][0]*tyres.frontGrip, most = lean.top(pace,grip), rate = lean.rate(pace,grip);
    const tilt = datan(2*(q[0]*q[1]+q[2]*q[3])/Math.max(.3,1-2*(q[0]*q[0]+q[2]*q[2])));
    const swung = wrapPi(course-was); if (Math.abs(swung) < .2) swing += (clamp(swung/dt,-3,3)-swing)*Math.min(1,10*dt); else swing = 0; was = course;
    const round = lerp(swing,dsin(tilt)/dcos(tilt)*chassis.gravity/pace,.6); // where it goes, not where the nose points: that shakes with every hole and swings with the gas
    const rest = lean.lag+.8/lean.pull; let late = rest, error = 0, push = 0;
    for (let n = 0; n < 2; n++) { // the further it has to be rolled, the longer that takes
      const there = Math.min(road.count-2,Math.round(s+v*late)), on = Math.min(road.count-1,Math.ceil(there+cfg.near+.25*v)), bend = (road.psi[on]-road.psi[there])/(on-there), firm = 1/(late+.2);
      error = wrapPi(road.psi[there]-course-round*late);
      const aside = clamp(car.d+.5*v*late*(wrapPi(psi-course)+error),-.8/late,.8/late);
      push = clamp(pace*pace*bend + 1.8*firm*pace*error + firm*firm*aside,-most,most);
      late = rest+.3*Math.max(0,Math.abs(datan(push/chassis.gravity)-tilt)/rate-1/lean.pull);
    }
    controls.steer = -push/most;
    return pedals(car,s,v,error,haste);
  }
  return {
    /** the speed at which this driver would come along here */
    pace(car: VehicleState): number {
      const v = Math.max(0,car.speed);
      return lean ? goal(car,clamp(car.s-road.s0,0,road.count-1),v,.6)*reserve : planned(clamp(Math.round(car.s-road.s0+v*cfg.brakePreview),0,road.count-1),car.fan);
    },
    /** `haste`: the share of that speed it drives today */
    control(car: VehicleState, dt: number, haste = 1, guide = false): Controls {
      const q = car.quat, x = q[0], y = q[1], z = q[2], w = q[3];
      if (lean) {
        const riding = id === 'secondwind' && !guide;
        const hands = ride(car,lean,dt,riding ? haste * .95 : haste);
        if (riding) { // the coach asks for speed and braking; a rider has to find the pedals
          const [air, , crank, blowing] = car.shed!, power = hands.throttle, left = !(Math.floor(crank) % 2);
          // Keep a toot going until the bend. Then freewheel, saving the next one until the speed has fallen.
          hands.aero = blowing ? car.speed < 27 && power > .05 && Math.abs(hands.steer) < .84 :
            car.speed < 22 && power > .8 && air >= .84 && Math.abs(hands.steer) < .32;
          const push = air > .92 && !hands.aero && car.speed > 14 ? 0 : power;
          hands.handbrake = hands.brake;
          hands.throttle = left ? 0 : push; hands.brake = left ? push : 0;
        }
        return hands;
      }
      const heading = datan2(2*(w*y+x*z), 1-2*(x*x+y*y));
      const v = Math.max(0,car.speed);
      const s = clamp(car.s-road.s0, 0, road.count-1.001);
      const i = Math.floor(s), t = s-i;
      const psi = lerp(road.psi[i], road.psi[i+1], t);
      const l = cfg.near+v*cfg.preview;
      const j = Math.min(road.count-1,Math.ceil(s+l));
      const k = j === i ? road.k[i] : (road.psi[j]-psi)/(j-s);
      // The nose points inside the tangent on loose roads. Estimate the
      // sideslip needed for the bend so tracking it doesn't require a
      // sustained error at the outside edge.
      const surface = surfaces[road.surface[i]], mu = surface[0], lat = surface[1];
      const demand = clamp(v*v*k/(chassis.gravity*mu*heavy(road.surface[i],v*v,car.fan)),-cfg.maxDemand,cfg.maxDemand);
      const slip = (.5*dlog((1+demand)/(1-demand)))*lat/tyres.bite;
      const feed = Math.sign(k)*Math.max(0,Math.abs(slip)-Math.abs(k)*chassis.wheelbase*.5);
      const error = wrapPi(psi-heading) + datan2(car.d,l) + feed;
      const steer = datan(chassis.wheelbase*k) + steering.counter[1]*feed + cfg.response*error + cfg.yawDamping*(v*k-car.angVel[1]);
      controls.steer = clamp(-steer/steerLock(v,steering), -1, 1);
      return pedals(car,s,v,error,haste);
    },
  };
}
