import type { SimEvent, VehicleState } from '../contracts';
import { clamp, lerp, saturate } from '../shared/mathx';
import { Powertrain } from './powertrain';
import type { Drive } from './induction';
import type { Tuning } from './tuning';

const rpmPerRad = 30/Math.PI;

/**
 * An electric car: a motor for each axle and one reduction, nothing to shift, nothing that idles. All the push is there from
 * standstill; the torque table says how much is left at speed. With the foot off the motors slow the car down and charge the battery.
 * Its gear is 1 or -1 and changes without a word; asking for another by hand does nothing.
 */
export class Motors extends Powertrain {
  /** Mechanical power at the driven wheels. The other power figure is pedal feel, including at rest. */
  kw = 0;
  private torqueNow = 0;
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

  override reset() { super.reset(); this.reserve = 1; this.step = this.notch = 0; this.kw = this.torqueNow = this.back = 0; }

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
    pedal *= 1-throttleCut;
    car.brake = brake; car.throttle = pedal; car.shifting = car.limiter = false; car.boost = 0;

    const front = .5*(wheels[0].spinRate+wheels[1].spinRate), rear = .5*(wheels[2].spinRate+wheels[3].spinRate);
    const centre = d.centreLock*(rear-front)*(1-car.handbrake);
    this.split(car,centre,pedal,brake);

    const turning = lerp(front,rear,d.rearShare*(1-car.handbrake)), rpm = Math.abs(turning)*this.ratio*rpmPerRad;
    car.rpm = held ? 0 : Math.min(rpm,d.limit);
    const at = Math.min(rpm/1000,d.torque.length-1.001), i = Math.floor(at); let there = lerp(d.torque[i],d.torque[i+1],at-i);
    if (m.surge) {
      // The plate quotes peak output. After the short boost both the current and the power are lower.
      const s = m.surge;
      const high = !held && way > 0 && pedal > .95 && this.reserve > 0;
      if (high) this.reserve = Math.max(0,this.reserve-dt/s.seconds);
      else if (pedal < .6) this.reserve = Math.min(1,this.reserve+dt/s.recovery);
      if (!high) there = Math.min(there*s.torque,this.most*s.power/Math.max(1,rpm));
    }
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
    this.kw = held ? 0 : Math.max(-m.chargePower,this.torqueNow*turning)/1000;
    car.power = held ? pedal*m.eager : pedal*lerp(m.eager,1,Math.min(1,there*rpm/this.most*1.05))-take/(m.charge*b.radius);
  }
}
