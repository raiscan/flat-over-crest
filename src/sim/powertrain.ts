import type { SimEvent, VehicleState } from '../contracts';
import { clamp, lerp, saturate } from '../shared/mathx';
import { Pressure, type Drive } from './induction';
import type { Tuning } from './tuning';

const rpmPerRad = 30/Math.PI;
const TURN = .15; // rad/s: slower than this counts as straight on

export class Powertrain {
  automatic = true;
  /** The limiter may ask for the next gear too, see `ahead`. For the player's own car: rivals and the drivers who set the medal times do without it. */
  eager = false;
  /** 1: the limiter asked for the gear that is in, and the road hasn't caught up with it yet. 2: such a gear had to come out again, as in deep sand. The next one waits for the road. */
  private early = 0;
  private shift = 0;
  private reverse = 0;
  private blip = 0;
  protected driveTorque = 0;
  private slipping = 0; // the clutch: how much more the engine gives than it holds
  protected transfer = new Float64Array(4);

  private readonly pressure?: Pressure;
  private readonly ratios: number[];
  /** watts that something else takes from the motors, as fans do */ drain = 0;
  constructor(private readonly tuning: Tuning) {
    const { chassis: b, drive: d } = tuning;
    if ((d as Drive).charge) this.pressure = new Pressure();
    this.ratios = d.speeds.map(kmh => d.limit*b.radius*3.6/(rpmPerRad*kmh));
  }

  reset() {
    this.shift = this.reverse = this.blip = this.driveTorque = this.slipping = this.early = 0;
    this.transfer.fill(0); this.pressure?.reset();
  }

  update(car: VehicleState, held: boolean, pedal: number, brake: number,
         request: number, throttleCut: number, events: SimEvent[]) {
    const { chassis: b, drive: d } = this.tuning;
    const kit: Drive = d;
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
        if (this.reverse > d.reverseDelay) { next = -1; this.early = 0; }
      } else {
        this.reverse = 0;
        const roadRPM = speed*ratios[gear]*rpmPerRad/b.radius;
        if (!gear) next = 1;
        else if (gear < last && roadRPM > d.shiftUp) { next++; this.early = 0; }
        else if (gear < last && this.eager && this.early < 2 && this.ahead(car, roadRPM, roadRPM*ratios[gear+1]/ratios[gear])) { next++; this.early = 1; }
        else if (gear > 1 && roadRPM < d.shiftDown) { next--; this.early = this.early && pedal > brake+car.handbrake ? 2 : 0; }
        else if (this.early === 1 && roadRPM*ratios[gear-1] > d.shiftUp*ratios[gear]) this.early = 0;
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
    if (kit.response) pedal += kit.response*pedal*(1-pedal);
    if (kit.launchCut && !held && gear === 1 && speed < 9) {
      const spin = Math.max(car.wheels[0].spinRate,car.wheels[1].spinRate,car.wheels[2].spinRate,car.wheels[3].spinRate);
      pedal *= 1-.42*saturate((spin*b.radius-speed-2)*.18);
    }
    car.brake = brake;
    car.shifting = this.shift > 0;
    const wheels = car.wheels;
    const front = .5*(wheels[0].spinRate+wheels[1].spinRate);
    const rear = d.chain ? wheels[3].spinRate : .5*(wheels[2].spinRate+wheels[3].spinRate);
    const centre = d.centreLock*(rear-front)*(1-car.handbrake);
    this.split(car, centre, pedal, brake);

    const ratio = (next < 0 ? -1 : 1)*ratios[Math.max(0,next)];
    const coupled = ratio*rpmPerRad*lerp(front, rear, d.solidRear ? 1 : d.rearShare*(1-car.handbrake));
    if (car.rpm >= d.limit) car.limiter = true;
    else if (car.rpm < d.resume) car.limiter = false;
    // A gearbox that changes up under load lets this much of the pull through: the foot stays down, and the turbochargers with it.
    const through = this.shift > 0 && !this.blip && next > 0 && kit.through || 0;
    const cut = this.shift > 0 && !through || car.limiter;
    car.throttle = cut ? (this.shift && this.blip ? d.blipThrottle : 0) : pedal;
    const free = held || !next;
    const target = this.shift && !through ? Math.max(d.idle, this.blip) :
      free ? lerp(d.idle, held && kit.launchCut ? d.launch : d.limit, car.throttle) : Math.max(coupled, lerp(d.idle,d.launch,d.bite ? saturate(car.throttle/d.bite) : car.throttle))*(1+this.slipping);
    const spun = clamp(Math.min(target, d.limit)-car.rpm,-d.revFall*dt,d.revRise*dt);
    car.rpm += spun;
    // A fuel cut with the throttle plate open retains some turbine speed.
    const demand = car.limiter ? d.limiterSpool*pedal : car.throttle;
    let boostFactor: number;
    if (this.pressure) {
      boostFactor = this.pressure.tick(kit,car.rpm,demand,car.shifting,dt,speed);
      car.boost = this.pressure.boost;
    } else {
      const boost = d.turboShare ? demand*saturate((car.rpm-d.boostStart)/(d.boostFull-d.boostStart)) : 0;
      car.boost += (boost-car.boost)*dt*(boost > car.boost ? d.spool : d.dump);
      boostFactor = 1 - d.turboShare*(1-car.boost);
    }
    const at = car.rpm/(kit.step ?? 1000), index = Math.floor(at);
    const torque = lerp(d.torque[index], d.torque[index+1], at-index);
    const drag = d.engineBrake*(1-car.throttle)*saturate((coupled-d.idle)/d.idle);
    // Revs held before the start are worth something: while the clutch bites, the flywheel gives back what it has.
    const there = kit.restrict ? Math.min(torque*boostFactor,kit.restrict*rpmPerRad/Math.max(1,car.rpm)) : torque*boostFactor;
    const push = there*car.throttle + (free || this.shift || coupled > d.launch ? 0 : Math.max(0,-spun)*car.throttle*d.flywheel/(rpmPerRad*dt));
    this.slipping = push > d.clutch ? Math.min(.5,(push/d.clutch-1)*1.5) : 0;
    this.driveTorque = free || this.shift && !through ? 0 : ratio*d.efficiency*(Math.min(push,d.clutch)-drag);
    if (through) this.driveTorque *= through;
    this.driveTorque *= lerp(d.pull[0], d.pull[1], saturate((speed-d.pull[2])/d.pull[3]));
  }

  /**
   * On loose ground the wheels run ahead of the road and hold the engine at its limit long before the road asks for the next gear. It may go in then, if it
   * would not come straight back out. Not in a bend and not in the air: there one wants the gear one had.
   */
  private ahead(car: VehicleState, now: number, then: number) {
    const { limit, shiftDown, rearShare: rear, chain } = this.tuning.drive, w = car.wheels, turn = car.angVel[1];
    return car.limiter && now*1.2 > limit && then > shiftDown*1.04 && turn*turn < TURN*TURN
      && (rear > 0 && (w[2].contact && !chain || w[3].contact) || rear < 1 && (w[0].contact || w[1].contact));
  }

  protected split(car: VehicleState, centre: number, pedal: number, brake: number) {
    const d: Drive = this.tuning.drive, wheels = car.wheels;
    for (let i=0; i<4; i++) {
      const slip = wheels[i^1].spinRate-wheels[i].spinRate;
      let lock = d.axleLock;
      if (d.lock === 'plate') lock *= .4+.85*pedal;
      else if (d.lock === 'helical') lock *= wheels[i].contact && wheels[i^1].contact ? .25+.75*pedal : .02;
      else if (d.lock === 'active') lock *= (.28+.85*saturate(Math.abs(slip)/7))*(1-.87*brake);
      this.transfer[i] = (i<2 ? centre : -centre) + lock*slip;
    }
  }

  torque(i: number, hand: number) {
    if (this.tuning.drive.chain) return i === 3 ? this.driveTorque*(1-hand) : 0;
    if (this.tuning.drive.solidRear) return i < 2 ? 0 : .5*this.driveTorque*(1-hand);
    // Release the centre lock and send drive forwards during a handbrake turn.
    const rear = this.tuning.drive.rearShare*(1-hand);
    return .5*(i<2 ? 1-rear : rear)*this.driveTorque + this.transfer[i];
  }
}
