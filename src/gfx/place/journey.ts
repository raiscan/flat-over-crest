/** How the stages of Dust Run look that are neither dunes nor salt nor storm: château, pass, harbour, gorge and city. Their ground is that of other places in other colours; what stands on it is built by src/stage/place/masonry.ts */
import { Desert } from '../desert/index.ts';
import { COMMON_HEAD, LOOSE_ROAD, TARMAC_ROAD, grade, ground, type AirLook, type GroundLayer } from '../roads.ts';
import type { AddProp } from '../props/layout.ts';
import type { PropPlacement } from '../../contracts.ts';
import type { Rng } from '../../shared/rng.ts';
import type { LaterLook } from './index.ts';
import { RED_GROUND, RED_LAYERS } from './red.ts';
import { SAND_GROUND, SAND_LAYERS } from './sand.ts';

const PAINT = '(inout vec3 c, inout float r, float d, float e, vec3 world, vec3 N, float n1, float n2, float n3, float dist)';
/** `more` is painted over what the road's own shader has painted */
const over = (road: string, more: string): string => `${road.replace('void groundPaint(', 'void plainPaint(')}
void groundPaint${PAINT} { plainPaint(c, r, d, e, world, N, n1, n2, n3, dist);
${more}
}
`;
/** what several of them put down: a tall post with a flag */
const post = (p: PropPlacement, add: AddProp, rng: Rng): void => { if (p.type === 'post') { const v = add('flags', p.x, p.y - 0.2, p.z, p.yaw, rng.next(), 1.7, 1.9, 1.7); v.mode = 3; } };

/** the ground of the glen under hoar frost, and far behind it mountains with snow on them */
const FROST = over(LOOSE_ROAD, `  float on = abs(d) < 99.0 ? smoothstep(-0.6, 0.9, e + (n2 - 0.5)) : 1.0, tuft = vnoise(world.xz * 5.3) * 0.5 + n1 * 0.5, hill = smoothstep(150.0, 330.0, world.y + (n3 - 0.5) * 60.0);
  c = mix(c, vec3(0.50, 0.56, 0.62), (1.0 - hill) * (0.16 + 0.34 * on) * smoothstep(0.30, 0.72, tuft) * smoothstep(0.6, 0.85, N.y));
  float rib = fbm2(world.xz * 0.011 + world.y * 0.006), lies = smoothstep(0.42, 0.74, N.y + (rib - 0.5) * 0.7); c = mix(c, mix(vec3(0.16, 0.17, 0.20), vec3(0.78, 0.83, 0.91), lies), hill); r = mix(r, 0.8, hill);`);
/** mountain tar, swept clean between walls of snow: it lies from a certain height on, but never on the road */
const SNOWED = TARMAC_ROAD.replace('snow = high * lies;', 'snow = high * lies * (abs(d) < 99.0 ? smoothstep(-0.05, 0.55, e + (n2 - 0.5) * 0.5) : 1.0);').replace('smoothstep(uMisc3.y, uMisc3.y + 170.0, world.y + (n3 - 0.5) * 60.0 + (vnoise(world.xz * 0.0057) - 0.5) * 240.0)', 'smoothstep(uMisc3.y, uMisc3.y + 46.0, world.y + (n3 - 0.5) * 22.0 + (vnoise(world.xz * 0.0057) - 0.5) * 60.0)');
/** down in the harbour (behind n = 2150 of src/stage/place/ferry.ts) the streets are cobbled, and between them lie slabs */
const COBBLES = over(TARMAC_ROAD, `  float port = smoothstep(-2130.0, -2165.0, world.z) * smoothstep(26.0, 20.0, world.y); if (port > 0.01) {
    vec2 p = world.xz * mat2(0.94, 0.342, -0.342, 0.94), size = vec2(0.24, 0.15); float px = max(length(dFdx(p)), length(dFdy(p))), near = 1.0 - smoothstep(0.03, 0.10, px); p.y /= size.y; float row = floor(p.y); p.x = p.x / size.x + 0.5 * mod(row, 2.0); vec2 f = fract(p), j = min(f, 1.0 - f) * size; float stone = hash21(vec2(floor(p.x), row));
    vec3 k = mix(vec3(0.115, 0.115, 0.120), vec3(0.200, 0.190, 0.175), mix(0.5, stone, near)) * (0.85 + 0.3 * n3); k *= 1.0 - 0.6 * near * (1.0 - smoothstep(0.006, 0.024 + px, min(j.x, j.y))); c = mix(c, k, port * smoothstep(0.80, 0.92, N.y)); r = mix(r, mix(0.42, 0.72, n2), port); }`);

const TURF: GroundLayer[] = [
  { name: 'gravel_pale', size: 1.9, bump: 1.1, tint: [0.82, 0.86, 0.94] }, { name: 'gravel_loose', size: 1.7, bump: 1.1, tint: [1.0, 0.98, 0.95] }, { name: 'mud_track', size: 2.2, bump: 1, tint: [0.95, 0.95, 0.98] }, { name: 'grass_short_wet', size: 2.2, bump: 1.2, tint: [0.74, 0.84, 0.62] },
  { name: 'forest_floor_leaves', size: 2.2, bump: 1 }, { name: 'forest_floor_needles', size: 2.0, bump: 1 }, { name: 'rock_grey', size: 4, bump: 1 }, { name: 'grass_dry', size: 2.6, bump: 1, tint: [0.80, 0.90, 0.72] }];
const HILL: GroundLayer[] = [
  { name: 'asphalt_edge', size: 2.6, bump: 1.1, tint: [0.88, 0.88, 0.92] }, { name: 'asphalt_worn', size: 2.4, bump: 0.62, tint: [0.92, 1.0, 1.0] }, { name: 'asphalt_edge', size: 3, bump: 0.6 }, { name: 'grass_short_wet', size: 2.2, bump: 1, tint: [0.96, 1.08, 0.86] },
  { name: 'forest_floor_needles', size: 2.4, bump: 1 }, { name: 'scree', size: 3, bump: 1 }, { name: 'rock_grey', size: 4, bump: 1 }, { name: 'grass_dry', size: 2.4, bump: 1, tint: [0.80, 1.02, 0.62] }];
const GREY = { clodMist: [0.50, 0.51, 0.53], dust: [0.48, 0.47, 0.45], mist: [0.50, 0.52, 0.55], clod: [0.16, 0.15, 0.14], water: [0.80, 0.82, 0.85], tuft: [0.18, 0.24, 0.08], leaf: [0.40, 0.30, 0.10], stone: [0.30, 0.30, 0.30] } satisfies LaterLook['palette'];

const air = (a: AirLook): AirLook => a;
/** The Château: the sun is just up on the right, and every blade of grass is white */
export const chateau: LaterLook = {
  ground: { ...ground([0.20, 0.21, 0.19], 0.7, TURF, FROST, { TRACK: '0.22' }) },
  airs: { chateau_frost: air({ sky: 'glen_break', sunSide: 0.85, skyGain: 1.15, sunGain: 4.2, sun: [1.42, 1.0, 0.66], sunElevation: 0.17, sunSize: 0.9, fog: { density: 0.0022, falloff: 0.055, haze: 0.00007, tint: [1.02, 0.98, 1.0], extinction: [0.92, 1, 1.10], g: 0.78, sun: 1.1, banks: 0.5 }, wet: 0.12, rain: 0, snow: 0, wind: 0.12, exposure: 1.24, adapt: 0.42, grade: grade(1.46, 1.08, 0.015), lamps: 0, windows: 1.4 }) },
  palette: { ...GREY, clod: [0.20, 0.17, 0.13], dust: [0.52, 0.50, 0.47] }, dirt: [0.20, 0.17, 0.13],
  herds: [], birds: { loop: ['crow', 1.6, 9], rest: ['crow', 3, 10] }, crowd: 'wet', homes: 'glen', fresh: 0, cover: { as: 'glen' },
  lay: (p, add, _, rng) => post(p, add, rng), extras: r => [new Desert(r, [0.60, 0.58, 0.55])],
};
/** The Pass: the sun is going down straight ahead on the far side */
export const pass: LaterLook = {
  ground: { ...ground([0.26, 0.26, 0.24], 0.75, HILL, SNOWED, { TARMAC: 1 }), snow: -78 },
  airs: { pass_dusk: air({ sky: 'terra_low', sunSide: -0.55, skyGain: 1.0, sunGain: 3.6, sun: [1.46, 0.94, 0.52], sunElevation: 0.155, sunSize: 0.8, tint: [1.06, 0.98, 1.04], fog: { density: 0.0004, falloff: 0.010, haze: 0.00005, tint: [1.04, 0.97, 1.02], extinction: [0.90, 1, 1.14], g: 0.76, sun: 0.9, banks: 0.15 }, wet: 0.15, rain: 0, snow: 0, wind: 0.3, exposure: 1.16, adapt: 0.42, grade: grade(1.50, 1.08, 0.01), lamps: 0.5, lampPower: 10, windows: 2.2 }) },
  palette: GREY, dirt: [0.24, 0.23, 0.21], herds: [], birds: { soar: ['eagle', 1.2, 1], loop: ['chough', 1.8, 9] }, crowd: 'snow', homes: 'col', cover: { as: 'col' },
  lay: (p, add, _, rng) => { if (p.type === 'snowpole') add('snowpole', p.x, p.y, p.z, p.yaw, rng.next()); else post(p, add, rng); }, extras: r => [new Desert(r, [0.6, 0.6, 0.6])],
};
/** The Night Ferry: a clear night, and all the light there is comes from people */
export const ferry: LaterLook = {
  ground: ground([0.10, 0.10, 0.09], 0.7, HILL, COBBLES, { TARMAC: 1, SILT: 'vec3(0.006, 0.010, 0.016)' }),
  airs: { ferry_night: air({ sky: 'fjell_night', sunSide: 0.4, skyGain: 1, sunGain: 0, sun: [1, 1, 1], sunSize: 6, fog: { density: 0.0011, falloff: 0.02, haze: 0.00012, tint: [1, 1, 1], extinction: [1, 1, 1], g: 0.6, sun: 0, banks: 0.35 }, wet: 0.35, rain: 0, snow: 0, wind: 0.2, exposure: 1.55, adapt: 0.5, grade: grade(1.5, 1.06, -0.01), lamps: 1, lampPower: 6, stars: 0.8, glow: [0.55, 0.62, 0.90], tint: [0.55, 0.72, 1.35], local: [0.55, 0.8], windows: 2.6 }) },
  palette: GREY, dirt: [0.16, 0.15, 0.14], herds: [], birds: {}, crowd: 'wet', homes: 'coast', cover: { as: 'col' },
  lay: (p, add, _, rng) => post(p, add, rng), extras: r => [new Desert(r, [0.5, 0.5, 0.5])],
};
/** The red ground again, but the road is no ruler: sand has blown onto it in tongues, and it has been carried out into the sand; and nothing grows on a wall. The low scrub is ragged and dry, not a pattern of rounds */
const RAGGED = ([
  ['edge = e + (n2 - 0.5) * 1.0 + (n1 - 0.5) * 0.8 + grain * 0.35', 'edge = e + 0.45 + (vnoise(xz * 0.055) - 0.5) * 3.4 + (vnoise(xz * 0.19) - 0.5) * 3.6 + (vnoise(xz * 0.83) - 0.5) * 1.7 + (n2 - 0.5) * 1.1 + grain * 0.6'], ['1.0 - smoothstep(-0.6, 0.6, edge)', '1.0 - smoothstep(-1.0, 0.8, edge)'],
  ['1.0 - smoothstep(0.3, 2.2, e + (n2 - 0.5) * 2.2)', '1.0 - smoothstep(0.2, 6.0, e + (vnoise(xz * 0.31) - 0.5) * 5.0 + (n2 - 0.5) * 2.4)'], ['alive = (1.0 - rk)', 'alive = smoothstep(0.90, 0.97, N.y) * (0.30 + 0.70 * smoothstep(0.25, 0.75, vnoise(xz * 0.47))) * (1.0 - rk)'],
  ['smoothstep(0.03, 0.17, growth + (n2 - 0.5) * 0.08)', 'smoothstep(0.10, 0.80, growth + (n2 - 0.5) * 0.55 + grain * 0.30)'], ['needles, on * alive * seen * far)', 'needles, on * alive * seen * far * 0.35)'],
  ['on = smoothstep(0.0, 0.32, k.x)', 'on = smoothstep(0.0, 0.45, k.x + (vnoise(xz * 3.7) - 0.62) * 0.9)'], ['mix(vec3(0.270, 0.235, 0.085), vec3(0.500, 0.385, 0.150), k.z)', 'mix(vec3(0.215, 0.170, 0.075), vec3(0.390, 0.290, 0.130), k.z)'],
] as const).reduce((text, [from, to]) => { if (!text.includes(from)) throw new Error('red.ts has changed: ' + from); return text.replace(from, to); }, RED_GROUND);
/** where the walls fall back the red earth turns into pale sand: from there it is dunes to the horizon */
const PALING = over(RAGGED, `  float sand = smoothstep(4500.0, 4900.0, -world.z + (n3 - 0.5) * 160.0 + (n1 - 0.5) * 60.0); if (sand > 0.0) { float grain = dot(c, vec3(0.33)); c = mix(c, vec3(0.50, 0.355, 0.205) * (0.55 + 2.2 * grain) * clamp(1.0 + 1.6 * dot(N.xz, normalize(uSun.xz)), 0.65, 1.3), sand * 0.9); r = mix(r, 0.95, sand); }`);
/** The Gorge: the sun has just come over the edge, and half of every wall lies in shadow */
export const gorge: LaterLook = {
  ground: ground([0.30, 0.135, 0.070], 0.9, RED_LAYERS, COMMON_HEAD + PALING, { SINK: '0.06', SILT: 'vec3(0.012, 0.042, 0.050)' /* the sea, and pools in the river: green and clear */ }),
  airs: { gorge_morning: air({ sky: 'terra_noon', sunSide: 0.95, skyGain: 1.15, sunGain: 4.2, sun: [1.24, 1.0, 0.76], sunElevation: 0.62, sunSize: 0.6, fog: { density: 0.0003, falloff: 0.014, haze: 0.00007, tint: [1.0, 0.98, 0.98], extinction: [0.89, 1, 1.13], g: 0.72, sun: 0.6, banks: 0.05 }, wet: 0, rain: 0, snow: 0, wind: 0.3, exposure: 1.18, adapt: 0.42, grade: grade(1.48, 1.08, 0.01), lamps: 0, motes: 0.4, windows: 0.2 }) },
  palette: { clodMist: [0.66, 0.42, 0.27], dust: [0.70, 0.42, 0.25], mist: [0.74, 0.56, 0.42], clod: [0.36, 0.17, 0.085], water: [0.80, 0.70, 0.58], tuft: [0.42, 0.36, 0.16], leaf: [0.36, 0.33, 0.15], stone: [0.38, 0.20, 0.12] }, dirt: [0.36, 0.17, 0.085],
  herds: [], birds: { soar: ['eagle', 1.4, 2] }, crowd: 'warm', homes: 'terra', veils: 0.3, clumps: true,
  lay: (p, add, _, rng) => post(p, add, rng), extras: r => [new Desert(r, [0.74, 0.50, 0.32])],
};
/** in the alleys the ground is clay that feet and wheels have pressed for a thousand years, and no wind combs ribs into it */
const TRODDEN = over(SAND_GROUND, `  float town = smoothstep(40.0, 90.0, -world.z) * smoothstep(2700.0, 2640.0, -world.z); if (town > 0.0) { float grit = vnoise(world.xz * 14.0), dry = crazed(world.xz * 0.9) / 0.9; vec3 k = mix(vec3(0.300, 0.190, 0.105), vec3(0.440, 0.295, 0.170), smoothstep(0.25, 0.75, n2 * 0.5 + n3 * 0.5)) * (0.86 + 0.28 * grit) * (1.0 - 0.22 * (1.0 - smoothstep(0.0, 0.05, dry)) * (1.0 - smoothstep(12.0, 40.0, dist))); c = mix(c, k, 0.86 * town); r = mix(r, 0.92, town); }`);
/** The Mud City: the last sun lies on the walls, and in the alleys it is nearly dark */
export const medina: LaterLook = {
  ground: ground([0.40, 0.27, 0.15], 0.8, SAND_LAYERS, COMMON_HEAD + TRODDEN, { SINK: '0.05', GROOVE: '0.02' }),
  airs: { medina_gold: air({ sky: 'terra_low', sunSide: -0.62, tint: [1.12, 1.0, 0.90], skyGain: 1.05, sunGain: 4.6, sun: [1.44, 0.96, 0.54], sunElevation: 0.40, sunSize: 0.7, fog: { density: 0.0007, falloff: 0.020, haze: 0.00010, tint: [1.08, 0.96, 0.84], extinction: [0.90, 1, 1.14], g: 0.74, sun: 0.9, banks: 0.1 }, wet: 0, rain: 0, snow: 0, wind: 0.2, exposure: 1.30, adapt: 0.48, grade: grade(1.46, 1.08, 0.02), lamps: 0, motes: 0.7, windows: 0.45 }) },
  palette: { clodMist: [0.72, 0.56, 0.38], dust: [0.76, 0.56, 0.36], mist: [0.80, 0.66, 0.48], clod: [0.48, 0.32, 0.18], water: [0.80, 0.72, 0.60], tuft: [0.46, 0.40, 0.20], leaf: [0.42, 0.38, 0.20], stone: [0.36, 0.28, 0.20] }, dirt: [0.42, 0.29, 0.17],
  herds: [], birds: {}, crowd: 'warm', homes: 'terra', veils: 0.3,
  lay: (p, add, _, rng) => post(p, add, rng), extras: r => [new Desert(r, [0.76, 0.56, 0.36])],
};
