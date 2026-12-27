import { fireExtras } from '../lava/index.ts';
import { COMMON_HEAD, grade, ground } from '../roads.ts';
import type { LaterLook } from './index.ts';

/** Layers: 0 packed black gravel, 1 loose black gravel, 2 wet black sand, 3 thin grass, 4 black sand, 5 deep moss, 6 basalt, 7 old lava that the moss has nearly won */
export const BLACK_ROAD = `${COMMON_HEAD}
void groundWeights(inout float w[LAYERS], inout float puddle, float d, float e, float wetMask, float canopy, float rocky, float growth, vec3 N, vec2 xz, float n1, float n2, float n3) {
  float grain = vnoise(xz * 6.3) - 0.5, a = abs(d), edge = e + (n2 - 0.5) * 1.1 + (n1 - 0.5) * 0.7 + grain * 0.6, road = d > 99.0 || d < -99.0 ? 0.0 : 1.0 - smoothstep(-0.55, 0.60, edge);
  // wheels have swept two tracks; between them and at the sides the black stones lie loose
  float wander = (n3 - 0.5) * 1.5, swept = exp(-pow((abs(d - wander) - 0.80 + (n2 - 0.5) * 0.35 + grain * 0.22) / 0.42, 2.0)), side = smoothstep(-2.4, -0.3, edge + (n1 - 0.5) + grain * 0.6), worn = smoothstep(0.42, 0.80, n1 * 0.6 + n2 * 0.4 + grain * 0.3);
  float loose = saturate(0.92 - swept * 0.80 - worn * 0.42 * (1.0 - side) + side * 0.3 + grain * 0.5), mud = smoothstep(0.30, 0.80, wetMask + (n2 - 0.5) * 0.35 + grain * 0.2);
  w[2] = road * mud; w[1] = road * loose * (1.0 - mud * 0.75); w[0] = road * (1.0 - loose) * (1.0 - mud * 0.85);
  float off = 1.0 - road, steep = smoothstep(0.80, 0.52, N.y + (n2 - 0.5) * 0.2), bone = rocky * 1.15 + steep * 0.9, ragged = (n2 - 0.5) * 0.85 + (vnoise(xz * 0.83 + 5.0) - 0.5) * 0.55, rk = smoothstep(0.34, 0.88, bone + ragged * smoothstep(0.02, 0.35, bone));
  // beside the lava, on the vents and round the pools nothing grows: there the ground is bare and black
  float alive = smoothstep(0.03, 0.16, growth + (n2 - 0.5) * 0.10), broad = n3 * 0.62 + n1 * 0.38;
  // black sand blows about in the open and lies in the hollows; the moss has the old lava, thickest where it is oldest
  float sand = max(1.0 - alive, smoothstep(0.55, 0.64, vnoise(xz * 0.027 + 3.0) * 0.56 + n1 * 0.20 + n2 * 0.24 + grain * 0.10) * smoothstep(0.90, 0.985, N.y)), rest = off * (1.0 - rk), shoulder = off * (1.0 - smoothstep(0.2, 2.2, e + (n2 - 0.5) * 2.0));
  w[6] = off * rk; w[1] += shoulder * (1.0 - rk) * 0.75; rest *= 1.0 - shoulder * 0.75; w[4] = rest * sand; rest *= 1.0 - sand;
  float deep = smoothstep(0.40, 0.62, broad + (n2 - 0.5) * 0.85 + grain * 0.35), thin = smoothstep(0.60, 0.74, vnoise(xz * 0.019 + 17.0) * 0.7 + n2 * 0.3); w[3] = rest * thin; rest *= 1.0 - thin; deep = max(deep, 0.75 * smoothstep(0.50, 0.66, vnoise(xz * 1.35 + 9.0) * 0.6 + n2 * 0.4)); w[5] = rest * deep; w[7] = rest * (1.0 - deep);
  puddle = (wetMask - 0.75) * 4.0 - 4.0 * smoothstep(0.80, 0.95, rocky) * step(0.75, wetMask); /* a bed of lava counts as water in the car's world; here the lava itself is drawn */
}
#define PAINT
void groundPaint(inout vec3 c, inout float r, float d, float e, vec3 world, vec3 N, float n1, float n2, float n3, float dist) {
  if (abs(d) > 99.0 || e > 0.3) { // the green is never one green: yellow on the backs, dark in the folds, grey where it is dry; from afar the black ribs of the old flows show through
    float far = smoothstep(10.0, 90.0, dist), swell = vnoise(world.xz * 0.021 + 4.0) * 0.5 + fbm2(world.xz * 0.13) * 0.5, green = saturate((c.g - c.r) / max(c.g, 0.01) * 2.4), rib = fbm2(world.xz * vec2(0.055, 0.048) + 11.0), y = world.y + (n1 - 0.5) * 1.6;
    c *= mix(vec3(1.0), mix(vec3(0.62, 0.74, 0.60), vec3(1.30, 1.16, 0.86), smoothstep(0.26, 0.74, swell)), green * mix(0.45, 1.0, far));
    c = mix(c, vec3(0.030, 0.029, 0.030), 0.85 * far * green * smoothstep(0.52, 0.66, rib * 0.7 + fbm2(world.xz * 0.37) * 0.3)); c *= mix(1.0, 0.72 + 0.56 * vnoise(vec2(y * 0.55, 3.0)), (1.0 - green) * (1.0 - far) * smoothstep(0.985, 0.85, N.y)); // beds of ash, one on the other
    return;
  }
  float wander = (n3 - 0.5) * 1.5, grain = vnoise(world.xz * 4.1) - 0.5, a = abs(d - wander), track = exp(-pow((a - 0.80 + grain * 0.10) / 0.27, 2.0)) * smoothstep(0.30, 0.52, n2 * 0.4 + n3 * 0.6 + 0.12);
  c *= 1.0 - TRACK * track; r = min(r * (1.22 - 0.16 * track), 1.0); // dry gravel does not shine
}
`;

/** A young volcanic island: how it looks at dusk, and under ash */
export const lava: LaterLook = {
  ground: ground([0.07, 0.085, 0.035], 0.85, [
    { name: 'gravel_black', size: 2.1, bump: 1.5, tint: [1.75, 1.62, 1.50] }, { name: 'gravel_loose', size: 2.3, bump: 1.8, tint: [0.30, 0.285, 0.27] }, { name: 'sand_red', size: 2.4, bump: 0.6, tint: [0.10, 0.21, 0.36] }, { name: 'grass_dry', size: 2.4, bump: 1, tint: [0.72, 0.84, 0.44] },
    { name: 'sand_red', size: 2.6, bump: 1, tint: [0.136, 0.285, 0.48] }, { name: 'moss_deep', size: 2.6, bump: 1 }, { name: 'rock_basalt', size: 4, bump: 1 }, { name: 'moss_lava', size: 3.6, bump: 1 }], BLACK_ROAD, { TRACK: '0.10' }),
  airs: {
    // the sun has just gone down behind the mountain: a cold blue sky with a last warm strip, so that everything that glows is the warmest thing in the picture
    lava_dusk: { sky: 'lava_dusk', sunSide: 0.35, skyGain: 1, sunGain: 0, sun: [1, 1, 1], sunSize: 8, fog: { density: 0.0007, falloff: 0.020, haze: 0.00014, tint: [0.62, 0.60, 0.68], extinction: [0.92, 1, 1.10], g: 0.65, sun: 0.4, banks: 0.5 }, wet: 0.24, rain: 0, snow: 0, wind: 0.3, exposure: 1.62, adapt: 0.45, grade: grade(1.54, 1.22, 0.0), lamps: 1, lampPower: 7, local: [0.6, 0.78], windows: 5 },
// the cloud of the volcano hangs over the island: it is nearly night in the middle of the day, and the light comes from below
    lava_ash: { sky: 'lava_ash', sunSide: -0.9, skyGain: 1, sunGain: 0, sun: [1, 1, 1], sunSize: 10, tint: [0.80, 0.88, 1.14], fog: { density: 0.0010, falloff: 0.018, haze: 0.00022, tint: [0.62, 0.62, 0.70], extinction: [0.90, 1, 1.12], g: 0.65, sun: 0.4, banks: 0.8 }, wet: 0.45, rain: 0, snow: 0, wind: 0.45, exposure: 0.68, adapt: 0.4, grade: grade(1.52, 1.2, 0.0), lamps: 1, lampPower: 15, local: [0.6, 0.8], windows: 5 },
  },
  palette: { clodMist: [0.20, 0.20, 0.21], dust: [0.33, 0.285, 0.235], mist: [0.46, 0.48, 0.50], clod: [0.045, 0.043, 0.043], water: [0.50, 0.54, 0.58], tuft: [0.20, 0.27, 0.05], leaf: [0.22, 0.26, 0.08], stone: [0.07, 0.068, 0.068] },
  dirt: [0.040, 0.038, 0.037],
  herds: [{ who: [['sheep', 3, 7]], off: [13, 44], room: 2.4, kind: 'open', want: 2 }],
  birds: { loop: ['crow', 1.4, 5] }, // ravens, two or three together
  crowd: 'wet', homes: 'glen',
  chimneys: props => props.filter(p => p.type === 'turf' && p.n === 1).map(p => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw); return [p.x + c * 0.6 - s * 5.2, p.y + 4.8, p.z - s * 0.6 - c * 5.2]; }),
  things: { models: 'lava' },
  lay(p, add, _ground, rng) { if (p.type === 'stika') add('stika', p.x, p.y, p.z, p.yaw, rng.next()); else if (p.type === 'geyser') add('rope', p.x, p.y, p.z, p.yaw, rng.next()); }, // what flows, falls and glows is drawn by the extras
  extras: fireExtras,
};
