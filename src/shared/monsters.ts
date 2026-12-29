/** The driver stays in the cage. Only the tin or glass fibre above it changes. */
import type { CarSpec, Vec3 } from '../contracts.ts';

export const MONSTERS = ['stilts', 'pogo', 'sixpence'] as const;
export type Monster = (typeof MONSTERS)[number];
export const monster = (id: string): id is Monster => (MONSTERS as readonly string[]).includes(id);
export const bodyKey = (id: unknown): id is string => typeof id === 'string' && /^[a-z][a-z0-9]{1,23}$/.test(id);
export const MONSTER_SPEC: Record<Monster, CarSpec> = {
  stilts: {
    maker: 'Wade', name: 'Stilts', line: 'There is a ladder in the back. To get to it you need a ladder.',
    wheelbase: 3.72, track: 2.38, radius: .79, tyre: .46, size: [3.3, 3.46, 5.56], top: 3.92, eye: [0, 3.01, .08], gaze: 3.6, lid: [2.83, 1.8], behind: [9.2, 5.1],
    pipes: [[-.73, 1.72, -.38], [.73, 1.72, -.38]], up: true, brawn: .76, lamps: 2.34, paint: 'colours', limit: 6300, works: { primary: '#842920', secondary: '#f2d7a0', accent: '#e89427' }, shed: true, radio: true,
  },
  pogo: {
    maker: 'Plinth', name: 'Pogo', line: 'Mind the first step. And the landing.',
    wheelbase: 3.58, track: 2.5, radius: .8, tyre: .47, size: [3.44, 3.26, 5.34], top: 3.92, eye: [0, 2.81, -.12], gaze: 3.4, lid: [2.63, 1.7], behind: [8.8, 4.95],
    pipes: [[-.73, 1.52, .35], [.73, 1.52, .35]], up: true, brawn: 1, lamps: 2.29, paint: 'colours', limit: 7800, works: { primary: '#146779', secondary: '#e8f1de', accent: '#ee5423' }, shed: true, radio: true,
  },
  sixpence: {
    maker: 'Dependable', name: 'Sixpence', line: 'Four at the back. Two for pointing.',
    wheelbase: 4.04, track: 2.4, radius: .74, tyre: .43, size: [3.26, 3.32, 7.32], top: 3.92, eye: [0, 2.87, -.65], gaze: 3.5, lid: [2.69, 1.86], behind: [10.4, 5.5],
    pipes: [[-.73, 1.58, .06], [.73, 1.58, .06]], up: true, brawn: .87, lamps: 2.19, paint: 'colours', limit: 6800, works: { primary: '#e4a224', secondary: '#263944', accent: '#f2edd6' }, shed: true, radio: true,
  },
};
/** Distances from rest. The walking beam on Sixpence reaches this far ahead of and behind its pivot. */
export const TRAVEL = {
  stilts: { droop: .18, bump: .218, lock: .54, rear: 11 * Math.PI / 180, automatic: 1 / 9, beam: 0 },
  pogo: { droop: .36, bump: .39, lock: .63, rear: 11 * Math.PI / 180, automatic: 1 / 9, beam: 0 },
  sixpence: { droop: .25, bump: .31, lock: .55, rear: 11 * Math.PI / 180, automatic: 1 / 9, beam: .87 },
};

/** Keep the prize truck on the same four contact patches as its old ghosts. The tin and its pins
 * come from Stilts, scaled by the wheelbase. Only the running gear has different proportions. */
const donor = MONSTER_SPEC.stilts, wheelbase = 3;
export const prizeScale = wheelbase / donor.wheelbase;
export const onPrize = ([x, y, z]: Vec3): Vec3 => [x * prizeScale, y * prizeScale, z * prizeScale];
export const MATADOR: CarSpec = {
  maker: 'Lambkin', name: 'Matador', line: 'The handbook says to leave the garage before lighting the jet.',
  wheelbase, track: 2.28, radius: .725, tyre: .3, size: [2.89, 2.57, 4.57], limit: 6000, cross: true, paint: 'colours',
  eye: onPrize([.278, donor.eye[1] + .05, donor.eye[2]]), lid: [2.28, 1.46], gaze: 2.9, top: 3.17, behind: [7.42, 4.11], lamps: 1.89,
  pipes: donor.pipes.map(onPrize), up: true, works: { primary: '#fff9ed', secondary: '#19181e', accent: '#f3292c' },
};
/** Furthest reach over all three suspension settings, used on the drawing bench. */
export const prizeTravel = { ...TRAVEL.stilts, droop: .143, bump: .16, lock: .62 };
/** A monster frame with a live rig. Only the three in MONSTERS have a rack in the shed. */
export const monsterFrame = (id: string): id is Monster | 'moonster' => id === 'moonster' || monster(id);
