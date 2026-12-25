import { COMMON_HEAD, grade, ground } from '../roads.ts';
import { Outback } from '../outback/index.ts';
import type { LaterLook } from './index.ts';
import { RED_GROUND, RED_LAYERS } from './red.ts';

/** assets/props/outback.glb is made by art/place_outback/props.py. As long as it is not there its things are left out, and everything else can be driven */
const BUILT: boolean = false;

/** Red sand, golden cushions of spinifex, white gums: how it looks */
export const outback: LaterLook = {
  ground: ground([0.30, 0.105, 0.042], 0.95, RED_LAYERS, COMMON_HEAD + RED_GROUND, { SINK: '0.12', SILT: 'vec3(0.060, 0.030, 0.014)' }),
  airs: {
    // The last light comes from behind: red earth glows under a deep blue sky, and the car chases its own long shadow. STAND-IN sky (see art/place_outback/skies.py)
    outback_low: { sky: 'terra_low', sunSide: 2.55, skyGain: 0.9, sunGain: 4.4, sun: [1.42, 0.94, 0.52], sunElevation: 0.17, sunSize: 0.6, fog: { density: 0.00032, falloff: 0.020, haze: 0.00009, tint: [1.05, 0.96, 0.90], extinction: [0.88, 1, 1.16], g: 0.72, sun: 0.7, banks: 0.05 }, wet: 0, rain: 0, snow: 0, wind: 0.3, exposure: 1.28, adapt: 0.4, grade: grade(1.56, 1.24, 0.02), lamps: 0, motes: 0.55 },
    // A wall of red dust stands across the way we go; the sun is a pale coin in it, and everybody has the lights on. STAND-IN sky
    outback_dust: { sky: 'savanna_storm', sunSide: 0.55, skyGain: 0.8, sunGain: 1.1, sun: [1.50, 0.80, 0.36], sunSize: 5, tint: [1.34, 0.80, 0.50], fog: { density: 0.0021, falloff: 0.0075, haze: 0.00050, tint: [1.22, 0.76, 0.48], extinction: [0.82, 1, 1.28], g: 0.62, sun: 0.9, banks: 0.95 }, wet: 0, rain: 0, snow: 0, wind: 1.05, exposure: 1.30, adapt: 0.42, grade: grade(1.50, 1.12, 0.02), lamps: 0.7, lampPower: 11, motes: 1, windows: 2.6 },
  },
  palette: { clodMist: [0.66, 0.36, 0.20], dust: [0.68, 0.31, 0.145], mist: [0.74, 0.52, 0.36], clod: [0.34, 0.125, 0.050], water: [0.80, 0.64, 0.50], tuft: [0.42, 0.34, 0.13], leaf: [0.36, 0.33, 0.15], stone: [0.38, 0.17, 0.09] },
  dirt: [0.34, 0.120, 0.045],
  herds: [
    { who: [['kangaroo', 1, 2], ['roo_mum', 2, 4]], off: [10, 34], room: 2.6, kind: 'open', want: 4.6, opens: [70, 150] },
    { who: [['roo_mum', 3, 6]], off: [10, 30], room: 2.4, kind: 'tree', want: 1.6 },
  ],
  birds: { soar: ['eagle', 1.4, 1], rest: ['cockatoo', 3.6, 15] },
  crowd: 'warm', homes: 'terra', veils: 0.7, clumps: true,
  ...BUILT && { things: { models: 'outback', reach: { windmill: 1800, roadhouse: 1600, tank: 1300 } } },
  lay(p, add, _, rng) { if (BUILT && p.type !== 'kopje' && p.type !== 'boomerang' && !p.type.startsWith('beast:')) add(p.type === 'mailbox' ? 'mailbox' + (p.n ?? 0) % 4 : p.type, p.x, p.y - (p.type.startsWith('sign_') ? 0.05 : 0), p.z, p.yaw, rng.next()); }, // stones are drawn by src/gfx/flora.ts, animals by src/gfx/animals, what turns and flies by src/gfx/outback
  extras: r => [new Outback(r, BUILT)],
};
