/** A sound is a handful of sweeps. Start and length in seconds, start and finish frequency in Hz, amount 0..1. */
import type { VehicleState } from '../contracts.ts';

export type Step = readonly [at: number, length: number, from: number, to: number, amount: number, voice: 'horn' | 'sine' | 'whine' | 'noise' | 'clack' | 'ring' | 'thump'];
export type Steps = readonly Step[];
export interface BodySound {
  horn?: Steps; engine?: 'hum'; jet?: true;
  /** Pick an existing sound. Speed along the road and down onto it, in m/s. */
  bend?(speed: number): Steps | undefined;
  landing?(speed: number): Steps | undefined;
}

// The picture can find several stops before the ear gets a turn. A pair of identical stops rings once.
const knocks = new WeakMap<VehicleState, Steps[]>();
export function knock(car: VehicleState, steps: Steps) {
  let queue = knocks.get(car);
  if (!queue) knocks.set(car, queue = []);
  if (queue.includes(steps)) return;
  if (queue.length === 4) queue.shift();
  queue.push(steps);
}
export function listen(car: VehicleState) { return knocks.get(car)?.shift(); }

/** Chime once as a loaded wheel enters a clean bend. The picture and sound can run on separate clocks. */
export class Bend {
  private side = 0;
  when = -Infinity; speed = 0;
  reset() { this.side = this.speed = 0; this.when = -Infinity; }
  start(car: VehicleState, time: number, steady: boolean) {
    const speed = Math.abs(car.speed), pull = car.angVel[1] * speed, side = Math.sign(pull);
    if (Math.abs(pull) < 1.6) this.side = 0;
    if (steady && speed > 4 && !car.airTime && Math.abs(pull) >= 3 && Math.abs(car.wheels[2].slipLat) < .36 && this.side !== side && time >= this.when + .6) {
      this.side = side; this.when = time; this.speed = speed; return true;
    }
    return false;
  }
}
