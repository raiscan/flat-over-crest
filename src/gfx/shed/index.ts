/**
 * What moves on the things from the shed (SHED in src/contracts.ts) and on no car: tracks, a turret, a lamp, somebody who falls off. Each machine has a file of
 * its own. `Car` (src/gfx/car.ts) asks for every part of the model first here, and does with it what it always does when the answer is undefined.
 *
 * Nothing in here knows more than the picture gets: what the physics wants to be seen has to be in `car.shed`, or a replay and the other player's screen
 * would show something else.
 */
import type { CarId, CoDriverId, Dragster, Ground, Quat, Reel, SceneFrame, GarageBike, ShedCar, SimEvent, Vec3, VehicleState } from '../../contracts.ts';
import type { Tow } from '../tow.ts';
import type { Hinge } from '../monsters/body.ts';
import * as monsters from '../monsters/rig.ts';
import * as bikes from './bikes.ts';
import * as earlyriser from './earlyriser.ts';
import * as fishtank from './fishtank.ts';
import * as flipflop from './flipflop.ts';
import * as longstory from './longstory.ts';
import * as piggyback from './piggyback.ts';
import * as potato from './potato.ts';
import * as quads from './quads.ts';
import * as royal from './royal.ts';
import * as runnerbean from './runnerbean.ts';
import * as shedload from './shedload.ts';
import * as sidekick from './sidekick.ts';
import * as soletrader from './soletrader.ts';
import * as trucks from './trucks.ts';

export type Place = { q: Quat; at: Vec3; stretch?: number };
/** the same object for every picture */
export interface Moment {
  mate?: CoDriverId; standing?: boolean; hill?: SceneFrame['hill'];
  /** Who is passing. A guest sees its host as well. */ race?: SceneFrame; host?: VehicleState | null;
  car: VehicleState; events: readonly SimEvent[];
  /** seconds since the last picture, 0 while time stands still; seconds since the page was opened */ dt: number; time: number;
  /** what the driver feels, m/s^2 in the frame of the machine and a little late: to the right, up, backwards */ push: readonly number[];
  /** it stands in the garage: nobody on it, everything where it was drawn */ parked: boolean;
  /** the tape on which things leave the machine, so that they lie where they fell after a jump through it, and the ground they come to rest on. Only what the player throws can land on the camera */
  reel?: Reel | null; ground?: Ground | null; camera?: SceneFrame['camera']; aspect?: number;
  /** seen with the driver's own eyes */ inside: boolean;
  /** the co-driver has come along: on a motorbike somebody sits behind */ pillion?: boolean;
}
export interface Act {
  /** A headlamp that turns with the bars. */ readonly headlamp?: { at: Vec3; turn: number };
  /** What it drags over the ground besides its wheels, for dust and marks. */ readonly marks?: Tow['marks'];
  /** Colours particular to this crew, even on a shared model. */
  materials?(names: readonly string[], shared: Float32Array): Float32Array;
  /** Put away anything left on the road on the previous run. */ reset?(): void;
  /** once per picture, before anybody asks for a part */ update(m: Moment): void;
  /** where the part of this name is, in the frame of the machine. `turn` and `at` are as drawn. null: it is not there; undefined: as on any car */
  pose(name: string, turn: Quat, at: Vec3): Place | null | undefined;
}

const ACTS: Record<ShedCar | GarageBike | Dragster, (id: ShedCar | GarageBike, hinges?: Hinge[]) => Act | null> = { runnerbean: runnerbean.act, royal: royal.act, potato: potato.act, fishtank: fishtank.act, puddle: bikes.act, margherita: bikes.act, billycan: bikes.act, conker: bikes.act, mousetrap: bikes.act, lighthouse: bikes.act, elbows: bikes.act, carryon: bikes.act, organetto: bikes.act, teaspoon: bikes.act, toaster: bikes.act, settee: bikes.act, longweekend: bikes.act, fullenglish: bikes.act, boilwash: bikes.act, kettle: bikes.act, secondwind: bikes.act, sidekick: sidekick.act, tembo: bikes.act, tabby: bikes.act, carousel: bikes.act, piggyback: piggyback.act, dafter: trucks.act, marketday: trucks.act, greatgrandad: trucks.act, centopiedi: trucks.act, soupkitchen: trucks.act,
  soletrader: soletrader.act, candles: quads.act, six: quads.act, bog: quads.act, collie: quads.act, buspass: quads.act,
  stilts: monsters.act, pogo: monsters.act, sixpence: monsters.act,
  longstory: longstory.act, flipflop: flipflop.act, shedload: shedload.act, earlyriser: earlyriser.act };
export const actOf = (id: CarId, hinges?: Hinge[]): Act | null => id === 'moonster' ? monsters.act(id, hinges) : ACTS[id as ShedCar]?.(id as ShedCar, hinges) ?? null;
