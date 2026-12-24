import { Surface, type Controls, type Ground, type GroundHit, type RoadData, type VehicleState } from '../contracts.ts';

/** seconds until the car is put back, and in a lake */
const WAIT = 3, SINK = 1.7;
/** a car that is pushed and still within this many metres after WAIT is wedged */
const NOWHERE = 3;

/**
 * Decides when somebody needs help: car on its roof, far off the road, in a lake, or pushed without getting anywhere.
 * The last one goes by distance: a wedged car rocks to and fro and is never quite still. Spinning on the spot is fun and is left alone.
 */
export class Rescue {
  private roof = 0;
  private wedged = 0;
  private lost = 0;
  private lake = 0;
  private x = 0;
  private z = 0;
  private readonly hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: Surface.Gravel, wet: 0, s: 0, d: 0 };

  clear(): void { this.roof = this.wedged = this.lost = this.lake = 0; }

  /** time to show how to get back */
  get hint(): boolean { return Math.max(this.roof, this.wedged, this.lost) >= 1.15; }

  step(car: VehicleState, controls: Controls, road: RoadData, ground: Ground, dt: number): 'no' | 'road' | 'water' {
    const at = Math.min(road.count - 1, Math.max(0, Math.round(car.s - road.s0)));
    const near = car.d >= -road.halfL[at] && car.d <= road.halfR[at], far = Math.abs(car.d) > 20 || car.s < -95;
    this.roof = car.upsideDown ? this.roof + dt : 0;
    this.lost = far ? this.lost + dt : 0;

    const push = controls.throttle > 0.3 || (car.gear < 0 && controls.brake > 0.3), speed = Math.hypot(car.vel[0], car.vel[2]);
    if (this.wedged === 0 || Math.hypot(car.pos[0] - this.x, car.pos[2] - this.z) > NOWHERE) {
      this.wedged = 0; this.x = car.pos[0]; this.z = car.pos[2];
    }
    this.wedged = push && speed < 2 ? this.wedged + dt : Math.max(0, this.wedged - dt * (push ? 2 : 0.5));

    if (!near && !far && ground.sample(car.pos[0], car.pos[2], this.hit).surface === Surface.DeepWater) {
      this.lake += dt;
      if (this.lake >= SINK) return 'water';
    } else this.lake = 0;
    return Math.max(this.roof, this.wedged, this.lost) >= WAIT ? 'road' : 'no';
  }
}
