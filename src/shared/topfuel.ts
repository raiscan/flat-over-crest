/** The four machines of the top fuel evening at the drag strip: what the picture and the race both have to know. How they drive: src/sim/shed/dragsters.ts */
import { CAR_SPEC, type Dragster, type Livery, type Vec3 } from '../contracts.ts';

/** where the rope of the parachute is tied on, in the frame of the machine: right, up, back */
export const CORDS: Record<Dragster, Vec3> = {
  longstory: [0, .95, 4.05],
  flipflop: [0, .7, 2.5],
  shedload: [-.365, 1.833, 1.67],
  earlyriser: [0, .904, 1.95],
};
/** Nobody repaints them. */
export const coat = (id: Dragster, number: number): Livery => ({ ...CAR_SPEC[id].works, number, wrap: 'none' });
