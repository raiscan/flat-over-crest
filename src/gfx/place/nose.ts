import { grade } from '../roads.ts';
import type { LaterLook } from './index.ts';
import { pass } from './journey.ts';

const sky = pass.airs.pass_dusk!;
export const nose: LaterLook = {
  ...pass, ground: { ...pass.ground, snow: -146 },
  airs: { nose_cloud: { ...sky, inversion: [301, 348, 19, .2], sky: 'col_clear', sunSide: -.78, skyGain: 1.08, sunGain: 3.1, sun: [1.13, 1.03, .92], sunElevation: .67,
    fog: { ...sky.fog, density: .00035, falloff: .005, haze: .00008, tint: [.88, .96, 1.08], banks: .08 }, grade: grade(1.35, 1.1, .01), lamps: 0, windows: 0 } },
};
