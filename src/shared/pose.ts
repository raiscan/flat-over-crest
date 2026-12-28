/** An empty frame for the replay, its loose scenery and a ghost's rider. */
import type { CarPose, VehicleState, WheelState } from '../contracts.ts';

const wheel = (): WheelState => ({ steer: 0, spin: 0, spinRate: 0, travel: 0, contact: false, surface: 0, wet: 0, load: 0, slipLong: 0, slipLat: 0, px: 0, py: 0, pz: 0 });
export function vehicleState(): VehicleState {
  return {
    pos: [0, 0, 0], quat: [0, 0, 0, 1], vel: [0, 0, 0], angVel: [0, 0, 0],
    wheels: [wheel(), wheel(), wheel(), wheel()], speed: 0, rpm: 0, throttle: 0, brake: 0, handbrake: 0,
    boost: 0, limiter: false, gear: 1, shifting: false, airTime: 0, upsideDown: false, handwheel: 0, s: 0, d: 0,
  };
}

export function carPose(): CarPose {
  return { pos: [0, 0, 0], quat: [0, 0, 0, 1], wheels: [wheel(), wheel(), wheel(), wheel()] };
}
