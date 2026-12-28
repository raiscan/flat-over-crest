import { COMMON_HEAD, grade, ground } from '../roads.ts';
import { Desert } from '../desert/index.ts';
import type { LaterLook } from './index.ts';
import { SAND_GROUND, SAND_LAYERS } from './sand.ts';

/** sand that runs over the ground in long snakes, with the wind */
const RUNNING = `  float along = dot(xz, uWind.xy), off = dot(xz, vec2(-uWind.y, uWind.x)), t = uTime.x, snake = vnoise(vec2(along * 0.035 - t * 0.55, off * 0.42 + 0.9 * sin(along * 0.05 + t * 0.3))) * 0.62 + vnoise(vec2(along * 0.11 - t * 1.6, off * 1.05 + 3.0)) * 0.38;
  c = mix(c, vec3(0.640, 0.470, 0.290), 0.55 * smoothstep(0.50, 0.74, snake) * smoothstep(90.0, 20.0, dist)); r = mix(r, 1.0, 0.5);
}
`;
/** The Storm (a trial piece, src/stage/place/storm.ts): an ochre dusk in the middle of the day. How thick the air is changes along the way (\`murk\` in src/gfx/desert/index.ts) */
export const storm: LaterLook = {
  ground: ground([0.38, 0.27, 0.15], 1, SAND_LAYERS, COMMON_HEAD + SAND_GROUND.trimEnd().replace(/\}$/, RUNNING), { SINK: '0.05', GROOVE: '0.035' }),
  airs: {
    storm_dust: { sky: 'terra_low', sunSide: -0.72, skyGain: 0.85, sunGain: 2.6, sun: [1.42, 0.92, 0.50], sunElevation: 0.34, sunSize: 2.5, tint: [1.12, 0.94, 0.78], fog: { density: 0.037, falloff: 0.004, haze: 0.00005, tint: [1.12, 0.86, 0.60], extinction: [0.88, 1, 1.18], g: 0.62, sun: 0.55, banks: 0.42 }, wet: 0, rain: 0, snow: 0, wind: 1.25, exposure: 1.12, adapt: 0.42, grade: grade(1.50, 1.02, 0.0), lamps: 0.8, lampPower: 11, motes: 1 },
  },
  palette: { clodMist: [0.80, 0.66, 0.46], dust: [0.78, 0.58, 0.36], mist: [0.84, 0.72, 0.54], clod: [0.55, 0.40, 0.23], water: [0.80, 0.72, 0.60], tuft: [0.46, 0.40, 0.20], leaf: [0.42, 0.38, 0.20], stone: [0.36, 0.28, 0.20] },
  dirt: [0.42, 0.30, 0.17],
  herds: [], birds: {}, crowd: 'warm', homes: 'terra', veils: 0,
  lay(p, add, _, rng) { if (p.type === 'lamppost') { const v = add('flags', p.x, p.y - 0.2, p.z, p.yaw, rng.next(), 1.7, 1.9, 1.7); v.mode = 3; } }, // the lamp, the van, the wall and the towers: src/gfx/desert
  extras: r => [new Desert(r, [0.78, 0.58, 0.36])],
};
