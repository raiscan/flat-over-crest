/** The four machines of the top fuel evening at the drag strip: what the picture and the race both have to know. How they drive: src/sim/shed/dragsters.ts */
import { CAR_SPEC, DRAGSTERS, type Dragster, type Livery, type Vec3 } from '../contracts.ts';

/** where the rope of the parachute is tied on, in the frame of the machine: right, up, back */
export const CORDS: Record<Dragster, Vec3> = {
  longstory: [0, .741, 4.05],
  flipflop: [0, .57, 2.5],
  shedload: [0, .75, 1.6],
  earlyriser: [0, .8, 1.95],
};
/** Nobody repaints them. */
export const coat = (id: Dragster, number: number): Livery => ({ ...CAR_SPEC[id].works, number, wrap: 'none' });
/** Each of them belongs to one of the seven from the rallies (foes.ts). */
export const OWNERS: Record<Dragster, string> = { longstory: 'Lotta Speed', flipflop: 'Sid Ways', shedload: 'Gran Torque', earlyriser: 'Dusty Road' };
/** An evening is three races, each over the next longer distance and against another of the other three. */
export const ROUNDS = 3;
export const against = (mine: Dragster, round: number): Dragster => DRAGSTERS[(DRAGSTERS.indexOf(mine) + 1 + round) % DRAGSTERS.length]!;
