import { Noel, chimneys } from '../noel/index.ts';
import { LOOSE_ROAD, grade, ground } from '../roads.ts';
import type { LaterLook } from './index.ts';

/** Christmas night in a deep northern forest: how it looks */
export const noel: LaterLook = {
  ground: ground([0.56, 0.60, 0.66], 0.6, [
    { name: 'noel_road', size: 2.4, bump: 1 }, { name: 'noel_rubble', size: 2, bump: 1 }, { name: 'ice', size: 2.5, bump: 1 }, { name: 'noel_fresh', size: 2, bump: 1 },
    { name: 'noel_litter', size: 2.2, bump: 1 }, { name: 'snow_fresh', size: 1.7, bump: 1 }, { name: 'rock_grey', size: 4, bump: 1 }, { name: 'noel_fresh', size: 3.1, bump: 1.2 }], LOOSE_ROAD, { SNOWY: 1, FROZEN: 1, TRACK: '0.14', GROOVE: '0.045' }),
  airs: {
    // a moon that has just come over the trees: cold and weak, so that every warm light counts
    noel_eve: { sky: 'noel_eve', sunSide: 0.55, skyGain: 1, sunGain: 0.7, sun: [0.80, 0.95, 1.20], sunSize: 1.62, fog: { density: 0.0011, falloff: 0.02, haze: 0.0004, tint: [0.92, 1, 1.1], extinction: [1, 1, 1], g: 0.6, sun: 0.4, banks: 0.25 }, wet: 0, rain: 0, snow: 0.3, wind: 0.18, exposure: 1.36, adapt: 0.45, grade: grade(1.5, 1.16, 0), lamps: 1, lampPower: 7, aurora: 1, local: [0.55, 0.78], windows: 5 },
    noel_night: { sky: 'noel_night', sunSide: 0.4, skyGain: 1.7, sunGain: 4.4, sun: [0.78, 0.95, 1.24], sunSize: 1.2, fog: { density: 0.0007, falloff: 0.02, haze: 0.0004, tint: [0.9, 1, 1.1], extinction: [1, 1, 1], g: 0.6, sun: 0.4, banks: 0.12 }, wet: 0, rain: 0, snow: 0.12, wind: 0.12, exposure: 2.15, adapt: 0.35, grade: grade(1.45, 1.08, -0.01), lamps: 1, lampPower: 6, aurora: 1.5, auroraTurn: 2.6, glow: [0.22, 0.60, 0.50], local: [0.55, 0.82], windows: 7 },
  },
  palette: { clodMist: [0.93, 0.95, 0.98], dust: [0.95, 0.96, 0.98], mist: [0.88, 0.90, 0.95], clod: [0.85, 0.88, 0.93], water: [0.85, 0.88, 0.92], tuft: [0.80, 0.84, 0.90], leaf: [0.85, 0.88, 0.93], stone: [0.85, 0.88, 0.93] },
  dirt: [0.80, 0.84, 0.90],
  herds: [{ who: [['reindeer', 4, 8]], off: [11.5, 30], room: 2.8, kind: 'open', want: 6 }],
  birds: {},
  crowd: 'snow', homes: 'fjell',
  lay() { /* gfx/noel/things.ts draws everything that stands here */ },
  chimneys: (props, usual) => [...usual, ...chimneys(props)], extras: r => [new Noel(r)],
};
