import { grade, ground, COMMON_HEAD } from '../roads.ts';
import { Desert } from '../desert/index.ts';
import type { LaterLook } from './index.ts';
import { SAND_GROUND, SAND_LAYERS } from './sand.ts';

/** Where the dunes end lies the lake of the next stage (src/stage/place/dunes.ts, LAKE): white plates of salt to the end of the world */
const SHORE = SAND_GROUND.replace('void groundPaint(', 'void plainPaint(') + `
void groundPaint(inout vec3 c, inout float r, float d, float e, vec3 world, vec3 N, float n1, float n2, float n3, float dist) {
  plainPaint(c, r, d, e, world, N, n1, n2, n3, dist); float white = smoothstep(4845.0, 4900.0, -world.z + (n1 - 0.5) * 50.0 + (n3 - 0.5) * 40.0); if (white <= 0.0) return;
  vec2 q = world.xz + (vec2(vnoise(world.xz * 0.35), vnoise(world.xz * 0.35 + 9.0)) - 0.5) * 2.6; c = mix(c, vec3(0.70, 0.69, 0.66) * (0.90 + 0.14 * n3) * (1.0 - 0.18 * (1.0 - smoothstep(0.0, 0.4, crazed(q / 6.5) * 6.5)) * (1.0 - smoothstep(0.35, 1.8, length(fwidth(world.xz))))), white);
}
`;
/** Open desert in the afternoon (src/stage/place/dunes.ts). The sun stands to the left and a little ahead: every dune has a bright side and a dark one, so that one reads it from afar */
export const dunes: LaterLook = {
  ground: ground([0.40, 0.29, 0.17], 1, SAND_LAYERS, COMMON_HEAD + SHORE, { SINK: '0.05', GROOVE: '0.035' }),
  airs: {
    dunes_low: { sky: 'terra_low', sunSide: -0.72, skyGain: 1.0, sunGain: 4.6, sun: [1.36, 0.99, 0.62], sunElevation: 0.29, sunSize: 0.6, fog: { density: 0.00016, falloff: 0.016, haze: 0.00006, tint: [1.00, 0.97, 0.93], extinction: [0.90, 1, 1.12], g: 0.72, sun: 0.4, banks: 0 }, wet: 0, rain: 0, snow: 0, wind: 0.5, exposure: 1.04, adapt: 0.4, grade: grade(1.60, 1.08, 0.0), lamps: 0, motes: 0.5 },
  },
  palette: { clodMist: [0.80, 0.66, 0.46], dust: [0.80, 0.62, 0.40], mist: [0.84, 0.72, 0.54], clod: [0.55, 0.40, 0.23], water: [0.80, 0.72, 0.60], tuft: [0.46, 0.40, 0.20], leaf: [0.42, 0.38, 0.20], stone: [0.36, 0.28, 0.20] },
  dirt: [0.42, 0.30, 0.17],
  herds: [], birds: { soar: ['eagle', 1.4, 1] },
  crowd: 'warm', homes: 'terra', veils: 0.4,
  verge: [0.20, 0.30, 0.8, 0.05],
  lay(p, add, _, rng) { if (p.type === 'post') { const v = add('flags', p.x, p.y - 0.2, p.z, p.yaw, rng.next(), 1.7, 1.9, 1.7); v.mode = 3; } }, // the lorry is drawn by src/gfx/desert
  extras: r => [new Desert(r, [0.80, 0.62, 0.40])],
};
