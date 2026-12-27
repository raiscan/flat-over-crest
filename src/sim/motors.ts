import type { SimEvent, VehicleState } from '../contracts';
import { clamp, lerp, saturate } from '../shared/mathx';
import { Powertrain } from './powertrain';
import type { Drive } from './induction';
import type { Tuning } from './tuning';

const rpmPerRad = 30/Math.PI;

/**
 * One reduction on each driven axle unless the rear motor has a short first gear.
 * Drive from standstill and charging on the overrun. The lever only selects forward or reverse.
 */
export class Motors extends Powertrain {
  /** Mechanical power at the driven wheels. The other power figure is pedal feel, including at rest. */
  kw = 0;
  private torqueNow = 0;
  private tall = false;
  private changing = 0;
  private balance = 0;
  private launched = false;
  private reserve = 1;
  private step = 0;
  private notch = 0;
  private back = 0; // how long somebody has been asking for reverse
  private readonly ratio: number;
  private readonly most: number; // the greatest power in the table, Nm x rpm
  constructor(private readonly t: Tuning, private readonly m: NonNullable<Tuning['electric']>) {
    super(t);
    const { chassis: b, drive: d } = t;
    this.ratio = d.limit*b.radius*3.6/(rpmPerRad*d.speeds[6]);
    let most = 0; for (let i=1; i<d.torque.length; i++) if (i*1000 <= d.limit) most = Math.max(most,d.torque[i]*i*1000);
    this.most = most;
  }

  override reset() {
    super.reset();
    this.tall = this.launched = false;
    this.reserve = 1;
    this.step = this.notch = this.changing = this.balance = this.kw = this.torqueNow = this.back = 0;
  }

  private available(rpm: number, peak: boolean) {
    const { torque } = this.t.drive, s = this.m.surge;
    const at = Math.min(rpm/1000,torque.length-1.001), i = Math.floor(at), nm = lerp(torque[i],torque[i+1],at-i);
    return s && !peak ? Math.min(nm*s.torque,this.most*s.power/Math.max(1,rpm)) : nm;
  }

  private launchPull(turns: number, speed: number) {
    // The two inverters can hold their own tyres near the peak of the slip curve on a standing start.
    const slip = (turns*this.t.chassis.radius-speed)/Math.max(4,speed);
    return saturate(1-4.8*(slip-.115));
  }

  override update(car: VehicleState, held: boolean, pedal: number, brake: number,
                  _request: number, throttleCut: number, _events: SimEvent[]) {
    const { chassis: b, drive: d } = this.t, m = this.m;
    const dt = 1/b.hz, speed = Math.abs(car.speed), wheels = car.wheels;
    // standing still with a foot on the brake: a moment later that foot drives backwards, and the other one forwards again
    if (held) this.back = 0;
    else if (car.gear < 0) { if (pedal > 0 && speed < d.reverseThreshold) { car.gear = 1; this.back = 0; } }
    else if (speed < d.reverseThreshold && brake > 0 && !pedal) { this.back += dt; if (this.back > d.reverseDelay) { car.gear = -1; this.back = 0; } }
    else { car.gear = 1; this.back = 0; }
    const way = car.gear < 0 ? -1 : 1;
    if (way < 0) { const foot = pedal; pedal = brake; brake = foot; }
    const demand = !held && way > 0 && pedal > .95;
    pedal *= 1-throttleCut;
    car.brake = brake; car.throttle = pedal; car.shifting = car.limiter = false; car.boost = 0;

    const front = .5*(wheels[0].spinRate+wheels[1].spinRate), rear = .5*(wheels[2].spinRate+wheels[3].spinRate);
    const centre = d.centreLock*(rear-front)*(1-car.handbrake);
    this.split(car,centre,pedal,brake);

    const share = d.rearShare*(1-car.handbrake), turning = lerp(front,rear,share), rpm = Math.abs(turning)*this.ratio*rpmPerRad;
    car.rpm = held ? 0 : Math.min(rpm,d.limit);
    let peak = false;
    if (m.surge) {
      // A launch must start from rest. Traction control may interrupt it without restarting the clock.
      const s = m.surge;
      if (s.launch && demand && speed < .5 && this.reserve === 1) this.launched = true;
      peak = (s.launch ? demand && this.launched : !held && way > 0 && pedal > .95) && this.reserve > 0;
      if (peak) this.reserve = Math.max(0,this.reserve-dt/s.seconds);
      else if (pedal < .6) this.reserve = Math.min(1,this.reserve+dt/s.recovery);
      if (!peak) this.launched = false;
    }
    let there = 0, extra = 0;
    if (m.rearBox) {
      // Both axles have their own speed. Only the back loses drive during the change.
      const box = m.rearBox, road = 3.6*speed/d.speeds[6];
      const tall = way > 0 && road > (this.tall ? box.down : box.up);
      if (this.tall !== tall) { this.tall = tall; this.changing = d.shiftTime; }
      if (way > 0) car.gear = this.tall ? 2 : 1;
      car.shifting = this.changing > 0;
      this.changing = Math.max(0,this.changing-dt);
      const low = this.tall ? 1 : box.low;
      const rearRpm = Math.abs(rear)*this.ratio*rpmPerRad*low;
      let back = car.shifting ? 0 : this.available(rearRpm,peak)*low*saturate((1.04*d.limit-rearRpm)/(.04*d.limit));
      let ahead = this.available(Math.abs(front)*this.ratio*rpmPerRad,peak);
      if (peak) {
        ahead *= this.launchPull(front,speed);
        back *= this.launchPull(rear,speed);
      }
      car.rpm = held ? 0 : Math.min(d.limit,rearRpm);
      there = lerp(ahead,back,share);
      extra = there > 0 ? share*(back/there-1) : 0;
    } else there = this.available(rpm,peak);
    if (m.steps && way > 0 && !held) {
      // Seven short torque cuts with hysteresis. Never change the reduction or the motor speed.
      const interval = m.steps < 0 ? 7 : 8.5;
      if (this.step < 7 && speed > (this.step+1)*interval) {
        this.step++;
        if (pedal > .26) this.notch = .104;
      }
      if (this.step && speed < this.step*interval-2.4) this.step--;
      if (this.notch > 0) {
        car.shifting = true;
        there *= 1-.81*saturate(Math.min(.104-this.notch,this.notch)/.026);
        this.notch -= dt;
      }
    }
    if (m.governed && way > 0) there *= saturate((d.speeds[6]-3.6*speed)/.9);
    const restrict = (d as Drive).restrict;
    if (restrict) there = Math.min(there,restrict*rpmPerRad/Math.max(1,rpm));
    if (this.drain) there = Math.min(there,Math.max(0,this.most/rpmPerRad-this.drain)*rpmPerRad/Math.max(1,rpm));
    // charging fades out before the car stands, never takes more than the battery does, and lets go of wheels that begin to slide
    const slowest = Math.min(Math.abs(wheels[0].spinRate),Math.abs(wheels[1].spinRate),Math.abs(wheels[2].spinRate),Math.abs(wheels[3].spinRate))*b.radius;
    const most = lerp(m.slip,m.grip,saturate(brake*2)), hold = 1-saturate(((speed-slowest)/Math.max(speed,4)-most)/most); // on the brake the anti-lock makes room for them
    const foot = saturate(1-pedal/m.ease), wish = foot*lerp(m.coast,m.charge,saturate(brake*2))*saturate((speed-m.fade)/(4*m.fade))*(1-car.handbrake)*hold;
    const take = Math.min(wish,m.chargePower/Math.max(speed,1))*b.radius;
    const push = pedal*there*this.ratio*d.efficiency*lerp(d.pull[0],d.pull[1],saturate((speed-d.pull[2])/d.pull[3]))
      * (way < 0 ? .5*saturate((d.speeds[0]/3.6-speed)/2) : saturate((1.04*d.limit-rpm)/(.04*d.limit)));
    const want = held ? 0 : way*push-clamp(turning*4,-1,1)*take;
    this.torqueNow += (want-this.torqueNow)*Math.min(1,dt*m.quick);
    this.driveTorque = this.torqueNow;
    if (m.rearBox) {
      // Send the extra torque from the short ratio to the back, with the same response time as the motors.
      this.balance += ((held ? 0 : .5*way*push*extra)-this.balance)*Math.min(1,dt*m.quick);
      this.transfer[0] -= this.balance; this.transfer[1] -= this.balance;
      this.transfer[2] += this.balance; this.transfer[3] += this.balance;
    }
    const watts = this.torqueNow*turning;
    this.kw = held ? 0 : Math.max(-m.chargePower,m.rearBox ? watts+2*this.balance*(rear-front) : watts)/1000;
    car.power = held ? pedal*m.eager : pedal*lerp(m.eager,1,Math.min(1,there*rpm/this.most*1.05))-take/(m.charge*b.radius);
  }
}
