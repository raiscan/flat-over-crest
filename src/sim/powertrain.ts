import type { SimEvent, VehicleState } from '../contracts';
import { clamp, lerp, saturate } from '../shared/mathx';
import type { Tuning } from './tuning';

const rpmPerRad = 30/Math.PI;

export class Powertrain {
  automatic = true;
  private shift = 0;
  private reverse = 0;
  private blip = 0;
  protected driveTorque = 0;
  private slipping = 0; // the clutch: how much more the engine gives than it holds
  protected transfer = new Float64Array(4);

  private readonly ratios: number[];
  /** watts that something else takes from the motors, as fans do */ drain = 0;
  constructor(private readonly tuning: Tuning) {
    const { chassis: b, drive: d } = tuning;
    this.ratios = d.speeds.map(kmh => d.limit*b.radius*3.6/(rpmPerRad*kmh));
  }

  reset() {
    this.shift = this.reverse = this.blip = this.driveTorque = this.slipping = 0;
    this.transfer.fill(0);
  }

  update(car: VehicleState, held: boolean, pedal: number, brake: number,
         request: number, throttleCut: number, events: SimEvent[]) {
    const { chassis: b, drive: d } = this.tuning;
    const dt = 1/b.hz, ratios = this.ratios, last = ratios.length-1;
    const speed = Math.abs(car.speed);
    const gear = car.gear;
    this.shift = Math.max(0, this.shift-dt);
    let next = gear;
    if (!this.automatic) {
      if (!this.shift) next = clamp(gear+request, -1, last);
      if ((next < 0 && car.speed > d.reverseThreshold) || (next > 0 && car.speed < -d.reverseThreshold)) next = gear;
    } else if (!this.shift && !held) {
      if (gear < 0) {
        if (pedal > 0 && speed < d.reverseThreshold) next = 1;
      } else if (speed < d.reverseThreshold && brake > 0 && !pedal) {
        this.reverse += dt;
        if (this.reverse > d.reverseDelay) next = -1;
      } else {
        this.reverse = 0;
        const roadRPM = speed*ratios[gear]*rpmPerRad/b.radius;
        if (!gear) next = 1;
        else if (gear < last && roadRPM > d.shiftUp) next++;
        else if (gear > 1 && roadRPM < d.shiftDown) next--;
      }
    }
    if (next !== gear) {
      events.push({type:'shift', from:gear, to:next});
      if ((car.boost > .6 || d.bangs && pedal > .5) && next > gear && !d.diesel) events.push({type:'backfire'});
      car.gear = next;
      this.shift = d.shiftTime;
      this.blip = gear > next && next > 0 ? d.blip : 0;
      this.reverse = 0;
    }
    if (this.automatic && next === -1) {
      const tmp = pedal; pedal = brake; brake = tmp;
    }
    // In automatic reverse, the brake trigger is the accelerator. Cut
    // torque only after that swap, leaving the real brakes untouched.
    pedal *= 1-throttleCut;
    car.brake = brake;
    car.shifting = this.shift > 0;
    const wheels = car.wheels;
    const front = .5*(wheels[0].spinRate+wheels[1].spinRate);
    const rear = .5*(wheels[2].spinRate+wheels[3].spinRate);
    const centre = d.centreLock*(rear-front)*(1-car.handbrake);
    for (let i=0; i<4; i++) {
      this.transfer[i] = (i<2 ? centre : -centre) + d.axleLock*(wheels[i^1].spinRate-wheels[i].spinRate);
    }

    const ratio = (next < 0 ? -1 : 1)*ratios[Math.max(0,next)];
    const coupled = ratio*rpmPerRad*lerp(front, rear, d.rearShare*(1-car.handbrake));
    if (car.rpm >= d.limit) car.limiter = true;
    else if (car.rpm < d.resume) car.limiter = false;
    const cut = this.shift > 0 || car.limiter;
    car.throttle = cut ? (this.shift && this.blip ? d.blipThrottle : 0) : pedal;
    const free = held || !next;
    const target = this.shift ? Math.max(d.idle, this.blip) :
      free ? lerp(d.idle, d.limit, car.throttle) : Math.max(coupled, lerp(d.idle,d.launch,car.throttle))*(1+this.slipping);
    const spun = clamp(Math.min(target, d.limit)-car.rpm,-d.revFall*dt,d.revRise*dt);
    car.rpm += spun;
    // A fuel cut with the throttle plate open retains some turbine speed.
    const demand = car.limiter ? d.limiterSpool*pedal : car.throttle;
    const boost = d.turboShare ? demand*saturate((car.rpm-d.boostStart)/(d.boostFull-d.boostStart)) : 0;
    car.boost += (boost-car.boost)*dt*(boost > car.boost ? d.spool : d.dump);
    const index = Math.floor(car.rpm/1000);
    const torque = lerp(d.torque[index], d.torque[index+1], car.rpm/1000-index);
    const boostFactor = 1 - d.turboShare*(1-car.boost);
    const drag = d.engineBrake*(1-car.throttle)*saturate((coupled-d.idle)/d.idle);
    // Revs held before the start are worth something: while the clutch bites, the flywheel gives back what it has.
    const push = torque*boostFactor*car.throttle + (free || this.shift || coupled > d.launch ? 0 : Math.max(0,-spun)*car.throttle*d.flywheel/(rpmPerRad*dt));
    this.slipping = push > d.clutch ? Math.min(.5,(push/d.clutch-1)*1.5) : 0;
    this.driveTorque = free || this.shift ? 0 : ratio*d.efficiency*(Math.min(push,d.clutch)-drag);
    this.driveTorque *= lerp(d.pull[0], d.pull[1], saturate((speed-d.pull[2])/d.pull[3]));
  }

  torque(i: number, hand: number) {
    // Release the centre lock and send drive forwards during a handbrake turn.
    const rear = this.tuning.drive.rearShare*(1-hand);
    return .5*(i<2 ? 1-rear : rear)*this.driveTorque + this.transfer[i];
  }
}
