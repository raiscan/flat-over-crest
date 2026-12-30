import { CAR_SPEC, type CarId, type VehicleState } from '../contracts.ts';
import { saturate } from '../shared/mathx.ts';
import { tuningFor, type Tuning } from '../sim/tuning.ts';

/** the starter turns it this long, seconds */ const CRANK = 0.42;
/** nobody has touched the pedal for so long: it is switched off */ const PATIENCE = 4.5;
/** and is silent after so long */ const DYING = 0.45;
/** less than this is no foot on the pedal */ export const TOUCH = 0.04;

/**
 * The engine of the car in the garage, running on the spot. The first touch of the pedal starts it, it follows the pedal with
 * its own weight, barks at the limit, and some seconds after the last touch somebody switches it off. Electric motors need no starter
 * and do not idle: they whirr up, and down again.
 */
export class Revving {
  /** 0 while it is off or the starter turns, 1 while it runs */ loud = 0;
  /** how hard it pulls the car over to one side, about -1..1 */ twist = 0;
  private drive: Tuning['drive'] = tuningFor('vesper').drive;
  private id: CarId | null = null; private since = -1; private rest = 0; private wait = false;

  get running() { return this.since >= 0; }
  stop() { this.since = -1; this.loud = this.twist = 0; }

  /** `foot`: 0..1. `id`: the car that stands there, null if none may be heard. `real`: with "Real cars" on. True at the moment when the starter has to be heard */
  update(dt: number, foot: number, id: CarId | null, car: VehicleState, real = false): boolean {
    if (id !== this.id) {
      if (this.id === 'soletrader') car.shed = undefined;
      if (id === 'soletrader') car.shed = [1, 0, 1, 0];
      this.id = id; this.stop(); this.wait = true; // whoever still holds the pedal lets go first: another car, another start
      if (id) this.drive = tuningFor(id, undefined, real).drive;
      car.power = id && CAR_SPEC[id].electric ? 0 : undefined;
    }
    const down = foot > TOUCH, d = this.drive; let starts = false;
    if (!down) this.wait = false;
    if (!id || this.wait) foot = 0;
    else if (down) this.rest = 0;
    if (id === 'soletrader') {
      const s = car.shed!;
      car.rpm = car.speed = car.boost = car.gear = 0; car.throttle = foot; car.shifting = car.limiter = false;
      this.loud = s[3] = Math.max(s[3] - 2.4 * dt, Math.min(s[3] + 1.8 * dt, foot));
      s[1] += dt * 13 * this.loud; this.since = this.loud ? 0 : -1;
      return false;
    }
    if (!this.running) {
      car.rpm = car.throttle = car.boost = 0; car.limiter = car.shifting = false; car.gear = 0; car.speed = 0;
      if (!id || !down || this.wait) return false;
      this.since = this.rest = 0; starts = !CAR_SPEC[id].electric;
    }
    this.since += dt; this.rest += dt;
    if (id && CAR_SPEC[id].electric) return this.spin(dt, foot, d.limit, car);
    if (this.since < CRANK) { car.rpm = 240; car.throttle = 0; return starts; }
    if (!this.loud) { car.rpm = d.idle * 0.75; }
    const off = this.rest - PATIENCE, before = car.rpm;
    if (off > DYING) { this.stop(); car.rpm = 0; return false; }
    this.loud = off > 0 ? 1 - off / DYING : 1;
    // it catches with a little flare of its own
    const pedal = off > 0 ? 0 : Math.max(foot, this.since < CRANK + 0.2 ? 0.28 : 0), idle = off > 0 ? 300 : d.idle;
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 240) {
      const h = Math.min(left, 1 / 240), gas = car.limiter ? 0 : pedal;
      const puff = d.turboShare ? 0.85 * (car.limiter ? 0.8 : 1) * pedal * saturate((car.rpm - d.boostStart) / (d.boostFull - d.boostStart)) : 0;
      car.boost += (puff - car.boost) * h * (puff > car.boost ? d.spool : d.dump);
      const goal = idle + (d.limit * 1.06 - idle) * gas ** 0.85, up = 0.58 * d.revRise * (d.turboShare ? 0.65 + 0.5 * car.boost : 1), fall = 0.5 * d.revFall;
      car.rpm += h * (goal > car.rpm ? up * Math.min(1, (goal - car.rpm) / 700) : -fall * Math.min(1, (car.rpm - goal) / 500));
      if (car.rpm >= d.limit) { car.rpm = d.limit; car.limiter = true; } else if (car.rpm < d.limit - 280) car.limiter = false;
      car.throttle = car.limiter ? 0 : pedal; // both at once, or it sounds as if the foot had come off
    }
    this.twist = dt > 0 ? Math.max(-1, Math.min(1, (car.rpm - before) / dt / 9000)) : 0;
    return starts;
  }

  /** two motors with nothing to push */
  private spin(dt: number, foot: number, limit: number, car: VehicleState): boolean {
    const off = this.rest - PATIENCE, before = car.rpm, goal = off > 0 ? 0 : limit * foot;
    if (off > DYING) { this.stop(); car.rpm = car.throttle = car.power = 0; return false; }
    this.loud = off > 0 ? 1 - off / DYING : 1;
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 240) {
      const h = Math.min(left, 1 / 240);
      car.rpm = goal > car.rpm ? Math.min(goal, car.rpm + h * limit * (0.22 + 1.12 * foot)) : Math.max(goal, car.rpm - h * (limit * 0.06 + car.rpm * 0.75));
    }
    car.throttle = foot && car.rpm < goal - 1 ? foot : foot * 0.35; // up there it only has to keep them going
    car.power = car.throttle || -0.5 * saturate(car.rpm / limit * 2); // letting go, they feed a little of it back
    this.twist = dt > 0 ? Math.max(-1, Math.min(1, (car.rpm - before) / dt / limit / 3)) : 0;
    return false;
  }
}
