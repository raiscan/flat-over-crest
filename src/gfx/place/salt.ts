import { COMMON_HEAD, grade, ground, type GroundLayer } from '../roads.ts';
import { Desert } from '../desert/index.ts';
import type { LaterLook } from './index.ts';

/** 0 the track, where others have pressed the crust grey; 1 the crust, dried into plates; 2 sand at both shores; 3 broken crust with brown earth in it; 4 bare rock. All of it is there already, only the colours are this place's own */
const LAYERS: GroundLayer[] = [
  { name: 'clay_cracked', size: 4.2, bump: 0.5, tint: [1.62, 2.40, 4.00] }, { name: 'clay_cracked', size: 5.6, bump: 0.8, tint: [2.15, 3.25, 5.60] }, { name: 'sand_red', size: 3.1, bump: 1.15, tint: [1.60, 2.44, 2.34] },
  { name: 'dirt_red_loose', size: 3.0, bump: 1.4, tint: [1.45, 3.10, 4.30], road: true }, { name: 'rock_red', size: 6, bump: 1, tint: [0.92, 1.22, 1.50] }];

/** Goes behind COMMON_HEAD: a floor of salt to the horizon, in plates as wide as a room, with a rim round each */
const SALT_GROUND = `
float torn = 0.0, trodden = 0.0, sandy = 0.0;
void groundWeights(inout float w[LAYERS], inout float puddle, float d, float e, float wetMask, float canopy, float rocky, float growth, vec3 N, vec2 xz, float n1, float n2, float n3) {
  float grain = vnoise(xz * 6.3) - 0.5, steep = smoothstep(0.80, 0.66, N.y + (n2 - 0.5) * 0.10); trodden = (d > 99.0 || d < -99.0 ? 0.0 : 1.0 - smoothstep(-1.4, 0.8, e + (n2 - 0.5) * 1.8 + (n1 - 0.5) * 1.2)) * mix(0.55, 1.0, smoothstep(0.24, 0.52, n1 * 0.6 + n3 * 0.4)) * mix(0.38, 1.0, smoothstep(1.25, 0.35, abs(abs(d - (n3 - 0.5) * 1.6) - 1.35))); // two lanes where the wheels went
  sandy = smoothstep(0.20, 0.75, uShore(xz) + (n1 - 0.5) * 0.35 + (n2 - 0.5) * 0.25); torn = smoothstep(0.22, 0.74, canopy + (n2 - 0.5) * 0.45 + grain * 0.2) * step(0.004, canopy) * (1.0 - sandy);
  float rest = 1.0 - steep; w[4] = steep; w[2] = rest * sandy * (1.0 - 0.10 * trodden); w[0] = rest * trodden * (1.0 - 0.9 * sandy); rest *= (1.0 - sandy) * (1.0 - trodden); w[3] = rest * torn; w[1] = rest * (1.0 - torn);
  puddle = max((wetMask - 0.75) * 4.0, mix(-1.4, 0.52, uMirror(xz) * smoothstep(0.16, 0.34, n1 * 0.5 + n3 * 0.5))); // a film of water as thin as paper: here one drives through the sky
}
#define PAINT
void groundPaint(inout vec3 c, inout float r, float d, float e, vec3 world, vec3 N, float n1, float n2, float n3, float dist) {
  vec2 xz = world.xz; float px = max(length(dFdx(xz)), length(dFdy(xz))), steep = smoothstep(0.80, 0.66, N.y), white = (1.0 - sandy) * (1.0 - steep); vec3 v = normalize(uCam.xyz - world);
  if (white > 0.01) { // two sizes of plates; where they meet the salt has grown up into a rim that catches the light, and the brown floor shows in the cracks beside it
    vec2 q = xz + (vec2(vnoise(xz * 0.35), vnoise(xz * 0.35 + 9.0)) - 0.5) * 2.6; float big = crazed(q / 6.5) * 6.5, small = crazed(q / 1.9 + 3.0) * 1.9, near = 1.0 - smoothstep(0.10, 0.55, px), wide = 1.0 - smoothstep(0.35, 1.8, px);
    float rim = (1.0 - smoothstep(0.10, 0.42 + px, big)) * wide, line = (1.0 - smoothstep(0.02, 0.12 + px, small)) * near; c *= 1.0 + white * (0.10 * rim * (1.0 - trodden) - 0.24 * (1.0 - smoothstep(0.0, 0.09 + px, abs(big - 0.46))) * wide - 0.14 * line * (1.0 - torn));
    c *= mix(vec3(1.0), mix(vec3(0.86, 0.87, 0.90), vec3(1.04, 1.03, 1.00), smoothstep(0.30, 0.70, vnoise(xz * vec2(0.013, 0.007) + 4.0) * 0.6 + n3 * 0.4)), white); c *= (1.0 - 0.10 * white * trodden) * (1.0 + 0.6 * uMirror(xz));
  }
  if (sandy > 0.01) { float faces = dot(N.xz, normalize(uSun.xz)); c *= mix(1.0, clamp(1.0 + 1.8 * faces, 0.70, 1.25), sandy) * (1.0 - 0.17 * trodden * sandy); }
  if (steep > 0.0) { float y = world.y + (n1 - 0.5) * 1.4, bed = vnoise(vec2(y * 0.16, 3.0)) * 0.6 + vnoise(vec2(y * 0.7, 8.0)) * 0.4; c *= mix(vec3(1.0), mix(vec3(0.70, 0.62, 0.56), vec3(1.14, 1.12, 1.08), smoothstep(0.32, 0.70, bed)), steep); }
  // far ahead the hot air mirrors the sky: a lake that is gone when one gets there
  float hot = smoothstep(220.0, 620.0, dist) * smoothstep(0.022, 0.006, v.y) * smoothstep(0.97, 0.998, N.y) * smoothstep(0.34, 0.58, vnoise(vec2(dot(xz, vec2(0.011, 0.006)) + uTime.x * 0.05, dist * 0.007 - uTime.x * 0.3))); c *= 1.0 - 0.35 * hot; r = mix(r, 0.05, hot * 0.9);
}
`;
/** The Big Nothing at noon (a trial piece, src/stage/place/salt.ts): white below, deep blue above, and the light from high on the right */
export const salt: LaterLook = {
  ground: ground([0.62, 0.60, 0.57], 1, LAYERS, COMMON_HEAD + SALT_GROUND.replace('void groundWeights', '/** 1 on the sand of both shores, 0 on the lake (src/stage/place/salt.ts) */\nfloat uMirror(vec2 xz) { float n = -xz.y + (vnoise(xz * 0.03) - 0.5) * 70.0; return smoothstep(200.0, 300.0, n) * smoothstep(985.0, 880.0, n); }\nfloat uShore(vec2 xz) { float n = -xz.y; return max(smoothstep(2150.0, 2420.0, length(vec2(xz.x, n * 0.62)) + (vnoise(xz * 0.009) - 0.5) * 260.0), max(smoothstep(-3262.0, -3300.0, n + (vnoise(xz * 0.021) - 0.5) * 40.0), smoothstep(2820.0, 3120.0, n + (vnoise(xz * 0.021) - 0.5) * 190.0))); }\nvoid groundWeights'), { SINK: '0.05', GROOVE: '0.012', SILT: 'vec3(0.30, 0.33, 0.34)' }),
  airs: {
    salt_noon: { sky: 'terra_noon', sunSide: 1.95, skyGain: 1.0, sunGain: 3.6, sun: [1.08, 1.0, 0.88], sunElevation: 0.74, sunSize: 0.55, fog: { density: 0.00005, falloff: 0.010, haze: 0.00005, tint: [0.96, 0.99, 1.03], extinction: [0.90, 1, 1.12], g: 0.7, sun: 0.4, banks: 0 }, wet: 0, rain: 0, snow: 0, wind: 0.4, exposure: 0.82, adapt: 0.45, grade: grade(1.46, 1.06, 0.0), lamps: 0, motes: 0.2 },
  },
  palette: { clodMist: [0.90, 0.90, 0.88], dust: [0.92, 0.90, 0.86], mist: [0.93, 0.94, 0.95], clod: [0.72, 0.68, 0.60], water: [0.90, 0.93, 0.95], tuft: [0.46, 0.40, 0.20], leaf: [0.42, 0.38, 0.20], stone: [0.40, 0.36, 0.32] },
  dirt: [0.72, 0.69, 0.63],
  herds: [], birds: {}, crowd: 'warm', homes: 'terra', veils: 0,
  verge: [0.20, 0.30, 0.8, 0.05],
  lay(p, add, _, rng) { if (p.type === 'post') { const v = add('flags', p.x, p.y - 0.2, p.z, p.yaw, rng.next(), 2.1, 2.4, 2.1); v.mode = 3; } else if (p.type === 'pole') add('steel_post', p.x, p.y - 0.4, p.z, p.yaw, rng.next(), 2.2, 6.2, 2.2, p.n ?? 0); }, // ship, van and wall are drawn by src/gfx/desert
  extras: r => [new Desert(r, [0.92, 0.90, 0.86])],
};
