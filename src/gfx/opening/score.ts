import type { Vec3 } from '../../contracts.ts';
import { GREEN, SURVEY, offset } from '../../shared/privateer/world.ts';
import { height } from '../atlas/relief.ts';
import type { Land } from './work.ts';

export const SCALE = 12, BEAT = .75, BAR = 2 * BEAT, END = 64 * BAR;
export const start = (bar: number) => (bar - 1) * BAR;
export const LAMP: Vec3 = [-.25, 5.65, -.2], CORD: Vec3 = [1.25, 3.58, .42];
export const MUG: Vec3 = [-7.22,.77,5.45];
export const HEAD = offset('coast', -.39, -.27);
export const PAPER = GREEN.paper;

/** First bar, how many bars, and where to put a fixed camera for the clockmaker. */
export interface Place { bar: number; bars: number; centre: Vec3; span: number; angle: number }
function place(land: Exclude<Land, 'lamp' | 'mug'>, bar: number, bars: number, span = 2.65, angle = .34): Place {
  const [x, z] = land === 'coast' ? HEAD : SURVEY[land];
  return { bar, bars, centre: [x, height(land, x, z) + (land === 'coast' ? .812 : .5), z], span, angle };
}
export const score: Record<Land, Place> = {
  lamp: { bar: 1, bars: 64, centre: LAMP, span: 3.9, angle: .1 },
  mug: { bar: 1, bars: 64, centre: MUG, span: 2.21, angle: 1.02 },
  village: place('village', 9, 8, 3.55, .08), mainland: { bar: 17, bars: 4, centre: [-3.61,1.04,1.53], span: 2.45, angle: .13 },
  coast: place('coast', 21, 2, 2.13, .43), glen: place('glen', 23, 2, 2.65, -.41),
  fjell: place('fjell', 25, 4, 3.15), noel: place('noel', 29, 4, 3.05),
  jarvi: place('jarvi', 37, 4, 2.65, .58), col: place('col', 41, 2, 2.8), sakura: place('sakura', 43, 2),
  outback: place('outback', 45, 2), terra: place('terra', 47, 2), savanna: place('savanna', 49, 2),
  island: place('island', 51, 2), lava: place('lava', 53, 4, 3.15),
};
export const lands = Object.keys(score) as Land[];
export const cue = (land: Land) => start(score[land].bar);
