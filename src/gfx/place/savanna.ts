import { COMMON_HEAD, grade, ground } from '../roads.ts';
import type { LaterLook } from './index.ts';
import { PLAIN_GROUND, PLAIN_LAYERS } from './plain.ts';

/** A golden plain in East Africa: how it looks */
export const savanna: LaterLook = {
  ground: ground([0.32, 0.205, 0.088], 0.95, PLAIN_LAYERS, COMMON_HEAD + PLAIN_GROUND, { SINK: '0.10', SILT: 'vec3(0.046, 0.033, 0.018)' }),
  airs: {
    // the sun has just come up, low and a little to one side of the way we go: grass and dust glow against it
    savanna_gold: { sky: 'savanna_gold', sunSide: 0.46, skyGain: 1, sunGain: 3.4, sun: [1.34, 0.98, 0.60], sunSize: 0.8, fog: { density: 0.00036, falloff: 0.030, haze: 0.00008, tint: [1, 1, 1], extinction: [0.90, 1, 1.12], g: 0.80, sun: 0.75, banks: 0.28 }, wet: 0, rain: 0, snow: 0, wind: 0.42, exposure: 1.25, adapt: 0.4, grade: grade(1.66, 1.17, 0.0), lamps: 0, motes: 0.7 },
    // the sun behind us lights every blade; ahead of us stands a wall of black cloud
    savanna_storm: { sky: 'savanna_storm', sunSide: 2.4, skyGain: 0.90, sunGain: 5.2, sun: [1.26, 1, 0.66], sunSize: 0.7, fog: { density: 0.0003, falloff: 0.014, haze: 0.00010, tint: [0.90, 0.96, 1.06], extinction: [0.92, 1, 1.09], g: 0.72, sun: 0.8, banks: 0 }, wet: 0, rain: 0, snow: 0, wind: 0.8, exposure: 1.22, adapt: 0.4, grade: grade(1.68, 1.15, 0.0), lamps: 0, motes: 0.35 },
  },
  /* mist and clodMist only rise where it is wet, and here that is the ford: pale spray */
  palette: { clodMist: [0.74, 0.65, 0.53], dust: [0.70, 0.45, 0.25], mist: [0.80, 0.74, 0.65], clod: [0.34, 0.18, 0.085], water: [0.88, 0.84, 0.76], tuft: [0.52, 0.40, 0.17], leaf: [0.50, 0.40, 0.19], stone: [0.38, 0.27, 0.17] },
  dirt: [0.34, 0.165, 0.070],
  herds: [
    { who: [['giraffe', 3, 5]], off: [17, 70], room: 6.5, kind: 'tree', want: 3.2 },
    { who: [['elephant', 3, 6], ['calf', 1, 2]], off: [18, 75], room: 6.5, kind: 'open', want: 3.4, opens: [40, 105] },
    { who: [['zebra', 8, 15]], off: [16.5, 40], room: 3.2, kind: 'open', want: 3 },
  ],
  birds: { soar: ['vulture', 3, 7], rest: ['egret', 3.4, 13] },
  crowd: 'warm', homes: 'savanna', veils: 0.3,
  verge: [0.32, 0.38, 0.97, 0.13],
  things: { models: 'savanna', reach: { balloon0: 3500, balloon1: 3500, lookout: 1200 } },
  lay(p, add, ground, rng) {
    if (p.type === 'kopje' || p.type.startsWith('beast:')) return; // stones and animals: src/gfx/flora.ts and src/gfx/animals draw them
    if (p.type === 'truck') { // stands on its four wheels
      const c = Math.cos(p.yaw), s = Math.sin(p.yaw), at = (a: number, b: number) => ground.height(p.x + a * c + b * s, p.z - a * s + b * c), lf = at(-0.8, -1.5), rf = at(0.8, -1.5), lr = at(-0.8, 1.5), rr = at(0.8, 1.5);
      const v = add('truck', p.x, (lf + rf + lr + rr) / 4 - 0.03, p.z, p.yaw, rng.next(), 1, 1, 1, (rf + rr - lf - lr) / 3.2); v.leftFoot = (lr + rr - lf - rf) / 6; return;
    }
    add(p.type, p.x, p.y, p.z, p.yaw, rng.next());
  },
};
