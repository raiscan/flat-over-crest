import { COMMON_HEAD, grade, ground } from '../roads.ts';
import type { LaterLook } from './index.ts';
import { SAKURA_ROAD } from './sakura-ground.ts';
import { Spring } from './sakura-spring.ts';

/** Early spring in Japanese mountains: how it looks */
export const sakura: LaterLook = {
  ground: ground([0.14, 0.145, 0.085], 0.6, [
    { name: 'sakura_tar', size: 2.6, bump: 0.8 }, { name: 'sakura_drain', size: 3, bump: 0.8 }, { name: 'soil_dark', size: 2.4, bump: 1 }, { name: 'sakura_grass', size: 2, bump: 1, tint: [0.62, 1.12, 0.74] },
    { name: 'forest_floor_needles', size: 2.4, bump: 1.1, tint: [0.86, 0.80, 0.78] }, { name: 'moss', size: 1.8, bump: 1.2, tint: [0.66, 1.06, 1] }, { name: 'rock_moss', size: 3, bump: 1, tint: [0.72, 0.72, 0.68] }, { name: 'grass_short_wet', size: 2.2, bump: 1, tint: [0.66, 1.18, 0.78] }], COMMON_HEAD + SAKURA_ROAD, { TARMAC: 1 }),
  airs: {
    // the sun stands ahead and to one side: blossom is at its best with the light behind it
    sakura_morning: { sky: 'sakura_morning', sunSide: -0.72, skyGain: 1.05, sunGain: 3.1, sun: [1.12, 1, 0.84], tint: [1.12, 1, 0.84], sunElevation: 0.62, sunSize: 0.7, fog: { density: 0.0006, falloff: 0.012, haze: 0.0001, tint: [0.96, 1, 1.06], extinction: [0.88, 1, 1.15], g: 0.76, sun: 0.9, banks: 0.25 }, wet: 0.05, rain: 0, snow: 0, wind: 0.3, exposure: 1.32, adapt: 0.4, grade: grade(1.42, 1.12, 0.012), lamps: 0, motes: 0.2, petal: [1.16, 0.86, 0.93, 1] },
    sakura_lantern: { sky: 'sakura_lantern', sunSide: 0.5, skyGain: 0.95, sunGain: 0, sun: [1, 1, 1], sunSize: 6, fog: { density: 0.0011, falloff: 0.016, haze: 0.0002, tint: [0.92, 0.97, 1.08], extinction: [0.94, 1, 1.08], g: 0.6, sun: 0, banks: 0.35 }, wet: 0.2, rain: 0, snow: 0, wind: 0.22, exposure: 0.74, adapt: 0.35, grade: grade(1.42, 1.14, -0.02), lamps: 1, lampPower: 9, tint: [0.80, 0.90, 1.16], local: [0.55, 0.8], windows: 9, petal: [1.1, 0.9, 0.95, 1] },
  },
  palette: { clodMist: [0.40, 0.38, 0.33], dust: [0.46, 0.44, 0.40], mist: [0.52, 0.53, 0.55], clod: [0.13, 0.11, 0.08], water: [0.78, 0.80, 0.82], tuft: [0.17, 0.25, 0.07], leaf: [0.86, 0.62, 0.68], stone: [0.30, 0.30, 0.28] },
  dirt: [0.115, 0.098, 0.07],
  herds: [{ who: [['hind', 2, 4], ['stag', 0, 1]], off: [12.5, 42], room: 3.2, kind: 'open', want: 3.4 }],
  birds: { pass: ['crane', 1.6, 9], loop: ['crow', 1.2, 7], rest: ['egret', 2.2, 5] },
  crowd: 'wet', homes: 'col', fresh: 1,
  lay: () => {}, // its things are drawn by Spring
  /** somebody cooks breakfast, or supper: smoke comes out under the end of every other roof */
  chimneys: props => props.filter((p, i) => /^own:house_[ab]$/.test(p.type) && (p.seed ?? i) % 2 === 0).map(p => { const x = (p.seed ?? 0) % 4 < 2 ? 2.7 : -2.7; return [p.x + Math.cos(p.yaw) * x, p.y + (p.type === 'own:house_a' ? 5 : 6.4), p.z - Math.sin(p.yaw) * x]; }),
  extras: r => [new Spring(r)],
};
