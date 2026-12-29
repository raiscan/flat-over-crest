import type { StageSpec, VehicleState } from '../contracts.ts';

/** On a hill the last two numbers become a place at the first tick of a fall or a win.
 * On the road the fall counter shares the tape with the pedals all the way home. */
export const pedalState = (state: VehicleState['shed'], hill?: StageSpec['hill']) => hill && state?.[1] ? undefined : state;

/** Metres, measured to the middle of a pedal. The ball of the foot is ahead of the ankle. */
export const PEDAL = { radius: .16, y: .32, z: .09, x: .155, heel: .068 };
/** The two halves of the rubber bag are joined along this seam. */
export const FOLDS = 14;
export const seam = (fill: number) => .862 + .22 * fill;
export const width = (fill: number) => .264 + .087 * fill;
export const EMPTY = 2.8;
/** The lips open and meet faster as the air runs out. Cycles since the valve opened. */
export const flaps = (age: number, air: number) => age * (48 + 109 * (1 - air - .5 * age / EMPTY));
