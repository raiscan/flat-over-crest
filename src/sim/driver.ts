import type { CarId, Controls, Fit, StageData, VehicleState } from '../contracts';
import { datan, datan2, dlog } from '../stage/dmath';
import { clamp, lerp, saturate, wrapPi } from '../shared/mathx';
import { tuningOf, type Tuning } from './tuning';

export function steerLock(speed: number, steering: Tuning["steering"]) {
  return steering.lock / (1 + steering.speedScale*speed*speed);
}

/** Behind the finish the robot holds the wheel: past the people and to a stop on the road, whatever bend comes next.
 *  With nobody at the wheel two cars in three left the road there, some down the mountain. */
export function homeward({ steer, brake }: Controls): Controls {
  return { steer, throttle: 0, brake: Math.max(.5, brake), handbrake: 0, shiftUp: false, shiftDown: false };
}

export function createBot(stage: StageData, skill: number, id: CarId = 'vesper', fit?: Fit | Tuning) {
  const { chassis, driver: cfg, steering, tyres, surfaces } = tuningOf(id,fit);
  skill = saturate(skill);
  const road = stage.road;
  const plan = new Float64Array(road.count);
  const pace = cfg.minPace + cfg.paceRange*skill;
  // Backward pass in squared speed: retain a share of the friction circle
  // for steering under braking, and unload the tyres over convex crests.
  for (let i = road.count-1; i >= 0; i--) {
    const grip = surfaces[road.surface[i]][0]*chassis.gravity;
    const crest = Math.max(0, (road.grade[Math.max(0,i-3)]-road.grade[Math.min(road.count-1,i+3)])/6);
    const k = Math.abs(road.k[i]);
    const lateral = Math.max(1, grip*pace + chassis.gravity*road.bank[i]*Math.sign(road.k[i]));
    const limit = Math.min(cfg.cruise+cfg.sprint*skill, Math.sqrt(lateral/Math.max(.0001, k + crest*pace*surfaces[road.surface[i]][0])),
      Math.sqrt(chassis.gravity*cfg.crestAllowance/crest));
    const straightJump = k < cfg.jumpBend && crest > cfg.jumpCrest;
    const cap = straightJump ? Math.max(limit, cfg.jumpSpeed+cfg.jumpSprint*skill) : limit;
    const decel = Math.max(1, grip*cfg.braking*pace + chassis.gravity*road.grade[i]);
    plan[i] = Math.max(cfg.minSpeed, Math.min(cap, Math.sqrt((plan[i+1] ?? Infinity)**2 + 2*decel)));
  }

  const controls: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false };
  return {
    /** the speed at which this driver would come along here */
    pace(car: VehicleState): number {
      return plan[clamp(Math.round(car.s-road.s0+Math.max(0,car.speed)*cfg.brakePreview),0,road.count-1)];
    },
    /** `haste`: the share of that speed it drives today */
    control(car: VehicleState, _dt: number, haste = 1): Controls {
      const q = car.quat, x = q[0], y = q[1], z = q[2], w = q[3];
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
      const demand = clamp(v*v*k/(chassis.gravity*mu),-cfg.maxDemand,cfg.maxDemand);
      const slip = (.5*dlog((1+demand)/(1-demand)))*lat/tyres.bite;
      const feed = Math.sign(k)*Math.max(0,Math.abs(slip)-Math.abs(k)*chassis.wheelbase*.5);
      const error = wrapPi(psi-heading) + datan2(car.d,l) + feed;
      const steer = datan(chassis.wheelbase*k) + steering.counter[1]*feed + cfg.response*error + cfg.yawDamping*(v*k-car.angVel[1]);
      const target = haste * plan[Math.min(road.count-1, Math.round(s+v*cfg.brakePreview))] /
        (1 + cfg.lineLoss*Math.max(0,Math.abs(car.d)-cfg.lineTolerance) + cfg.angleLoss*Math.abs(error));
      controls.steer = clamp(-steer/steerLock(v,steering), -1, 1);
      controls.throttle = saturate(cfg.maintenance + cfg.throttleGain*(target-v));
      controls.brake = saturate(cfg.brakeGain*(v-target-cfg.maintenance/cfg.throttleGain));
      return controls;
    },
  };
}
