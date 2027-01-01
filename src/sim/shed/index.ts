/**
 * What the things from the shed (SHED in src/contracts.ts) do that no car does: a gun that kicks, a sofa that bounces, a wheel too few, two wheels too few.
 *
 * The physics (src/sim/vehicle.ts) asks here once, when a vehicle is made. A car gets nothing back, and then not one of its numbers is different: all medal
 * times depend on that. Each machine has a file of its own with its figures (`changes`, as in src/sim/tuning.ts) and its antics.
 *
 * All of this is part of the simulation: no clock, no Math.random, no Math.pow, sines from src/stage/dmath.ts, and nothing allocated in a step.
 */
import type { Aids, Controls, Dragster, GarageBike, Ground, ShedCar, SimEvent, StageData, VehicleState } from '../../contracts';
import type { Contacts } from '../collisions';
import type { Changes, Tuning } from '../tuning';
import { DRAGSTER_MACHINES } from './dragsters';
import { MONSTER_MACHINES } from './monsters';
import * as bikes from './bikes';
import * as fishtank from './fishtank';
import type { Lean } from './lean';
import * as soletrader from './soletrader';
import * as piggyback from './piggyback';
import * as potato from './potato';
import { quads } from './quads';
import * as royal from './royal';
import * as runnerbean from './runnerbean';
import * as secondwind from './secondwind';
import * as sidekick from './sidekick';
import { TRUCKS_DRESSED } from './trucks';

/** What a machine may see and touch, always the same object. Angles in radians: to the left, nose up, right side up. Forces in newtons and newton metres */
export interface Body {
  readonly car: VehicleState; readonly tuning: Tuning; readonly ground: Ground; readonly stage: StageData;
  readonly aids: Aids | null; readonly contacts: Pick<Contacts, 'near' | 'blast'>;
  /** In after, ask to be back on the road at this speed in m/s, without losing the step or starting another run. */ remount: number;
  /** seconds in one step */ readonly dt: number;
  /** it waits at the start: engine and tricks may move, the machine may not */ held: boolean;
  yaw: number; pitch: number; roll: number; yawRate: number; pitchRate: number; rollRate: number;
  /** only in `push`: at least one wheel touches the ground */ grounded: boolean;
  /** only in `push`: m/s over the ground, ahead and to the right */ readonly ahead: number; readonly aside: number;
  /** only in `push`: what springs, tyres, wind and weight have come to in this step. Ahead, to the right, up; turning to the left, nose up, right side up */
  push: number; shove: number; lift: number; turn: number; nose: number; lean: number;
}

/** `car.shed` belongs to the machine: [0] is how far its trick is ready again, 0..1, for the sign on the screen; [1] to [3] are whatever its picture wants to know */
export interface Antics {
  /** a new run, or put back on the road */ reset(car: VehicleState): void;
  /** the first thing in every step, at the start line too: `hands` is what the driver does, and may be changed. `hands.aero` is the button for the trick */
  hands?(b: Body, hands: Controls, events: SimEvent[]): void;
  /** where the front wheel goes, radians to the left, when the driver (and whoever steers along) holds the stick there, -1 to 1: for whatever has to lean before it turns. `slip` is how far it slides sideways, as an angle, `counter` what the help would steer against that */
  bars?(b: Body, stick: number, slip: number, counter: number): number;
  /** Once the front wheels have turned, move the other end of the machine. */
  rear?(b: Body, stick: number | undefined): void;
  /** just before the forces move it. A kick of so many newton seconds is that much divided by `dt`, once */
  push?(b: Body, events: SimEvent[]): void;
  /** it has moved: angles, their speeds and `car.vel` may be put right once more */
  after?(b: Body, events: SimEvent[]): void;
}

export interface Machine { changes: Changes; antics?(tuning: Tuning, stage: StageData, jet?: boolean): Antics; /** two wheels: how long it takes to lean, for the computer driver and the helps */ lean?(tuning: Tuning): Lean }
export const MACHINES: Record<ShedCar | GarageBike | Dragster, Machine> = {
  secondwind, runnerbean, royal, potato, fishtank, sidekick, piggyback, puddle: bikes.puddle, margherita: bikes.margherita, billycan: bikes.billycan, conker: bikes.conker, mousetrap: bikes.mousetrap, lighthouse: bikes.lighthouse, elbows: bikes.elbows, carryon: bikes.carryon, organetto: bikes.organetto, teaspoon: bikes.teaspoon, toaster: bikes.toaster, settee: bikes.settee, longweekend: bikes.longweekend, fullenglish: bikes.fullenglish, boilwash: bikes.boilwash, tembo: bikes.tembo, tabby: bikes.tabby, carousel: bikes.carousel, kettle: bikes.kettle,
  ...quads,
  ...TRUCKS_DRESSED,
  soletrader,
  ...MONSTER_MACHINES,
  ...DRAGSTER_MACHINES,
};
/** the figures of every machine, for src/sim/tuning.ts */
export const SHED_CHANGES = Object.fromEntries(Object.entries(MACHINES).map(([id, m]) => [id, m.changes])) as Record<ShedCar | GarageBike | Dragster, Changes>;
