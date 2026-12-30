import { Surface, type Controls, type Ground, type GroundHit, type PropPlacement, type RoadData, type StageData, type VehicleState } from '../contracts.ts';
import { ICE } from '../shared/nose.ts';
import { isShut } from '../stage/circuit.ts';

/** how far from the middle of the road one may be, on the side on which `d` lies: to its edge, or in open country to the end of the band beside the track */
export const room = (road: RoadData, at: number, d: number): number => (road.wide ? road.wide[d < 0 ? 0 : 1] : d < 0 ? road.halfL : road.halfR)[at]!;
/** over the finishing line, and not somewhere behind the trees: within fifteen metres of the road, in open country anywhere in the band */
export const arrived = (road: RoadData, { s, d }: Pick<VehicleState, 's' | 'd'>): boolean => s >= road.length && Math.abs(d) < Math.max(15, road.wide ? room(road, Math.min(road.count - 1, Math.round(s - road.s0)), d) : 0);

/** in a heat: whoever has got through the barriers is on a way that leads nowhere today. So many metres from the middle of the road, where it runs, one is on it and no longer beside the road */
const ASIDE = 9;
export const offLimits = (stage: StageData, { s, d }: Pick<VehicleState, 's' | 'd'>): boolean => { const { shut } = stage, q = s % stage.road.lap!; return isShut(stage) && (shut!.side ? d * shut!.side : Math.abs(d)) > ASIDE && q > shut!.from && q < shut!.to; };

/** A car can come to rest on the face of the ridge well inside the usual twenty metres. */
export const overEdge = (stage: StageData, car: VehicleState, at: number): boolean => stage.spec.place === 'nose' && car.pos[1] < stage.road.y[at]! - 4 && Math.abs(car.d) > room(stage.road, at, car.d);

/** Half the garage can't move off on the blue ice, and the back wheels leave it last. Whoever has come to a stop there gets a run-up from the snow below. */
export const stranded = ({ spec }: Pick<StageData, 'spec'>, s: number, { vel }: Pick<VehicleState, 'vel'>): boolean => spec.place === 'nose' && s > ICE[0] - 40 && s < ICE[1] + 2 && Math.hypot(vel[0], vel[2]) < 2;
export const RUN_UP = ICE[0] - 10;

/** seconds until the car is put back, and in a lake */
const WAIT = 3, SINK = 1.7;
/** by the sea: so many metres under the road and over the water, and somebody is caught in the air; so many seconds later he stands on the road again */
const UNDER = 2.5, CATCH = 0.4;
/** a car that is pushed and still within this many metres after WAIT is wedged */
const NOWHERE = 3;

/**
 * Decides when somebody needs help: car on its roof, far off the road, in a lake, over the edge of a sea cliff, or pushed without getting anywhere.
 * The last one goes by distance: a wedged car rocks to and fro and is never quite still. Spinning on the spot is fun and is left alone.
 */
export class Rescue {
  private roof = 0;
  private wedged = 0;
  private lost = 0;
  private lake = 0;
  private fall = 0;
  private settling = 0;
  private along = 0;
  private x = 0;
  private z = 0;
  private readonly hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: Surface.Gravel, wet: 0, s: 0, d: 0 };

  clear(): void { this.settling = this.roof = this.wedged = this.lost = this.lake = this.fall = 0; }

  /** time to show how to get back */
  get hint(): boolean { return Math.max(this.roof, this.wedged, this.lost) >= 1.15; }

  step(car: VehicleState, controls: Controls, road: RoadData, ground: Ground, dt: number, /** it is where nobody may be, though not far away */ astray = false, bicycle = false): 'no' | 'road' | 'water' | 'edge' {
    const at = Math.min(road.count - 1, Math.max(0, Math.round(car.s - road.s0)));
    const edge = room(road, at, car.d), near = Math.abs(car.d) <= edge, far = Math.abs(car.d) > (road.wide ? edge : 20) || car.s < -95 || astray;
    this.roof = car.upsideDown ? this.roof + dt : 0;
    this.lost = far ? this.lost + dt : 0;

    // On the push bike both feet together are the brake, however lightly the second one rests on its pedal, and so is the lever: whoever stands like that wants to stand.
    const stands = bicycle && (controls.handbrake > 0 || controls.brake > 0.08);
    const push = !stands && controls.throttle > 0.3 || (car.gear < 0 && controls.brake > 0.3), speed = Math.hypot(car.vel[0], car.vel[2]);
    // A rider can be making headway up a hill at well under walking pace. Give the first push time too.
    if (bicycle && ((this.settling += dt) < 1.5 || car.s > this.along + .12)) this.wedged = 0;
    if (this.wedged === 0 || Math.hypot(car.pos[0] - this.x, car.pos[2] - this.z) > NOWHERE) {
      this.wedged = 0; this.along = car.s; this.x = car.pos[0]; this.z = car.pos[2];
    }
    this.wedged = push && speed < 2 ? this.wedged + dt : Math.max(0, this.wedged - dt * (push ? 2 : 0.5));

    // nobody has to watch himself fall all the way down to the sea; a splash on the beach may last a little longer
    this.fall = !near && ground.over && car.pos[1] < road.y[at] - UNDER && ground.over(car.pos[0], car.pos[2]) ? this.fall + (car.airTime > 0 ? dt : dt * 0.35) : 0;
    if (this.fall >= CATCH) return 'edge';

    if (!near && !far && ground.sample(car.pos[0], car.pos[2], this.hit).surface === Surface.DeepWater) {
      this.lake += dt;
      if (this.lake >= SINK) return 'water';
    } else this.lake = 0;
    return Math.max(this.roof, this.wedged, this.lost) >= WAIT ? 'road' : 'no';
  }
}

/** what it was that the car drove into: a river of lava counts as water, but nobody is fished out of it */
export const tooHot = (props: readonly PropPlacement[], x: number, z: number): boolean =>
  props.some(p => p.type === 'lava' && p.path && p.path.some((v, i) => i % 3 === 0 && (v - x) ** 2 + (p.path![i + 2] - z) ** 2 < (p.wide![(i / 3) * 2] + 2) ** 2));
