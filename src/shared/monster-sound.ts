/** A sound is a handful of sweeps. Start and length in seconds, start and finish frequency in Hz, amount 0..1. */
import type { VehicleState } from '../contracts.ts';

export type Step = readonly [at: number, length: number, from: number, to: number, amount: number, voice: 'horn' | 'sine' | 'whine' | 'noise' | 'clack' | 'ring' | 'thump'];
export type Steps = readonly Step[];
export interface BodySound { horn?: Steps; engine?: 'hum' }

// A hinge can hit a stop between two audio pictures. Keep the last knock with the car it belongs to, for one picture.
const knocks = new WeakMap<VehicleState, Steps>();
export function knock(car: VehicleState, steps: Steps) { knocks.set(car, steps); }
export function listen(car: VehicleState) {
  const steps = knocks.get(car);
  if (steps) knocks.delete(car);
  return steps;
}
