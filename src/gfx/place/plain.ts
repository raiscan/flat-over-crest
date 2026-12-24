import type { GroundLayer } from '../roads.ts';

/** 0 the packed track, 1 loose earth beside it, 2 mud at the water, 3 lying straw, 4 what grows under the acacias, 5 cracked clay, 6 granite, 7 standing straw in tussocks */
export const PLAIN_LAYERS: GroundLayer[] = [
  { name: 'track_ochre', size: 3.4, bump: 1 }, { name: 'track_ochre_loose', size: 2.3, bump: 0.8, tint: [1.24, 1.26, 1.24] }, { name: 'mud_track', size: 2.6, bump: 1, tint: [1.25, 0.95, 0.72] }, { name: 'straw_lying', size: 2.4, bump: 1, tint: [1.28, 1.40, 1.10] },
  { name: 'grass_dry', size: 2.6, bump: 1, tint: [0.86, 0.90, 0.62] }, { name: 'clay_cracked', size: 2.8, bump: 1 }, { name: 'granite_plain', size: 4, bump: 1 }, { name: 'straw_tussock', size: 3.6, bump: 1, tint: [1.28, 1.44, 1.15] }];

/** needs vnoise */
export const STRAW_TONE = `/* the pattern of the plain, the same for the ground and for the blades on it: broad drifts of pale gold, honey and rust, and the wave the wind sends through them */
vec3 strawTone(vec2 xz, float n1) {
  float drift = vnoise(xz * 0.0061 + 4.0) * 0.55 + vnoise(xz * 0.021 + 11.0) * 0.30 + n1 * 0.15, rust = smoothstep(0.56, 0.74, vnoise(xz * 0.0094 + 31.0) * 0.6 + vnoise(xz * 0.047 + 5.0) * 0.4), pale = smoothstep(0.52, 0.70, vnoise(xz * vec2(0.013, 0.0076) + 57.0) * 0.65 + vnoise(xz * 0.061) * 0.35);
  return mix(vec3(0.86, 0.80, 0.70), vec3(1.10, 1.06, 0.98), smoothstep(0.30, 0.68, drift)) * mix(vec3(1.0), vec3(1.03, 0.84, 0.66), 0.42 * rust) * mix(vec3(1.0), vec3(1.16, 1.18, 1.20), 0.6 * pale);
}
`;

/** Goes behind COMMON_HEAD: a wide track of red earth through an endless field of straw */
export const PLAIN_GROUND = `
void groundWeights(inout float w[LAYERS], inout float puddle, float d, float e, float wetMask, float canopy, float rocky, float growth, vec3 N, vec2 xz, float n1, float n2, float n3) {
  float grain = vnoise(xz * 6.3) - 0.5, a = abs(d), edge = e + (n2 - 0.5) * 0.9 + (n1 - 0.5) * 0.7 + grain * 0.35, road = d > 99.0 || d < -99.0 ? 0.0 : 1.0 - smoothstep(-0.55, 0.55, edge);
  // two broad lanes swept clean and pressed hard, loose earth thrown up between them and to the sides
  float ridge = 1.0 - smoothstep(0.0, 0.70, a + (n2 - 0.5) * 0.5 + grain * 0.35), side = smoothstep(-1.7, 0.2, edge + (n1 - 0.5) + grain * 0.6), patchy = smoothstep(0.50, 0.86, n1 * 0.55 + n2 * 0.45 + grain * 0.12);
  float loose = saturate(ridge * mix(0.05, 0.55, smoothstep(0.34, 0.68, n3)) + side * 0.95 + patchy * 0.22 + 0.05 + grain * 0.25), mud = smoothstep(0.35, 0.72, wetMask + (n2 - 0.5) * 0.25 + grain * 0.15);
  w[2] = road * mud; w[1] = road * loose * (1.0 - mud * 0.85); w[0] = road * (1.0 - loose) * (1.0 - mud);
  float off = 1.0 - road, steep = smoothstep(0.80, 0.55, N.y + (n2 - 0.5) * 0.2), rk = smoothstep(0.40, 0.85, rocky + steep * 0.8 + (n2 - 0.5) * 0.6);
  w[6] = off * rk; float rest = off * (1.0 - rk);
  // the graded strip beside the road is bare red earth that the grass takes back in tongues
  float tongue = vnoise(xz * 0.62 + 17.0) * 0.6 + n1 * 0.4, bare = 1.0 - smoothstep(0.25, 1.9, e + (0.42 - tongue) * 3.4 + grain * 0.7);
  // near water everything is trodden: wet mud, then pale clay that has dried and cracked, then the first tufts
  float shore = smoothstep(0.40, 0.66, wetMask + (n2 - 0.5) * 0.12), pan = smoothstep(0.03, 0.30, wetMask + (n1 - 0.5) * 0.10) * (1.0 - shore);
  w[2] += rest * shore; w[5] += rest * pan; rest *= 1.0 - max(shore, pan);
  // paths of animals and places where they have rolled in the dust
  float worn = smoothstep(0.69, 0.78, n3 * 0.45 + n1 * 0.35 + n2 * 0.20); bare = max(bare, worn * 0.85);
  // round the water hooves have taken most of the straw away
  float trod = smoothstep(0.34, 0.10, growth) * smoothstep(0.40, 0.58, n1 * 0.45 + n2 * 0.35 + n3 * 0.20 + grain * 0.18) * smoothstep(2.0, 6.0, e); bare = max(bare, trod * 0.80);
  w[1] += rest * bare; rest *= 1.0 - bare;
  float wood = smoothstep(0.16, 0.55, canopy + (n1 - 0.5) * 0.35); w[4] += rest * wood * 0.85; rest *= 1.0 - wood * 0.85;
  float lying = smoothstep(0.42, 0.62, vnoise(xz * 0.11 + 3.0) * 0.5 + n1 * 0.3 + n2 * 0.2); w[3] += rest * lying; w[7] += rest * (1.0 - lying);
  puddle = (wetMask - 0.75) * 4.0;
}
#define PAINT
${STRAW_TONE}float windWave(vec2 xz) {
  float along = dot(xz, uWind.xy), across = dot(xz, vec2(-uWind.y, uWind.x)), t = uTime.x; vec2 q = vec2(along - t * 7.5, across * 0.36);
  float gust = vnoise(q * 0.033 + 3.0) * 0.6 + vnoise(q * 0.088 + 21.0) * 0.4; return smoothstep(0.50, 0.72, gust);
}
void groundPaint(inout vec3 c, inout float r, float d, float e, vec3 world, vec3 N, float n1, float n2, float n3, float dist) {
  vec2 xz = world.xz;
  if (abs(d) > 99.0 || e > 0.3) {
    float far = smoothstep(14.0, 95.0, dist), gold = smoothstep(0.02, 0.10, c.r - c.b) * smoothstep(0.62, 0.80, c.g / max(c.r, 1e-3) + 0.12); // only what is straw: neither red earth nor grey rock
    c = mix(c, c * strawTone(xz, n1), gold);
    // blades bend over in the wind and turn their pale sides up: a brighter wave that runs across the plain, strongest where one looks along the ground
    vec3 v = normalize(uCam.xyz - world); float flatly = 1.0 - smoothstep(0.02, 0.45, v.y); c *= 1.0 + gold * windWave(xz) * mix(0.10, 0.34, flatly) * smoothstep(9.0, 40.0, dist) * (1.0 - smoothstep(700.0, 2200.0, dist));
    // seen from afar the straw covers the earth between its tufts, and bushes are no more than dark points
    float scrub = fbm2(xz * vec2(0.19, 0.23) + 3.0) * 0.6 + n3 * 0.4; c = mix(c, vec3(0.105, 0.088, 0.034), 0.62 * far * smoothstep(0.58, 0.68, scrub) * smoothstep(0.80, 0.93, N.y));
    // beyond the last trees that are really there groves go on as dark grains, in lines along the hollows
    float beyond = smoothstep(900.0, 2100.0, dist); if (beyond > 0.0) { float grove = smoothstep(0.52, 0.66, vnoise(xz * 0.0031 + 13.0) * 0.6 + vnoise(xz * 0.0088) * 0.4), crown = smoothstep(0.60, 0.74, vnoise(xz * 0.047 + 7.0) * 0.55 + vnoise(xz * 0.019) * 0.45 + 0.10 * grove); c = mix(c, vec3(0.060, 0.058, 0.026), beyond * crown * mix(0.18, 0.80, grove) * smoothstep(0.75, 0.93, N.y)); }
    // the far mountain: dark forest at its foot, bare rock above, the first snow of the night on its head
    float high = world.y; if (high > 90.0) { float ribs = fbm2(xz * 0.0047 + high * 0.003), wood = smoothstep(110.0, 230.0, high + (ribs - 0.5) * 160.0); c = mix(c, mix(vec3(0.052, 0.056, 0.030), vec3(0.155, 0.125, 0.100), smoothstep(330.0, 470.0, high + (ribs - 0.5) * 220.0)), wood); c = mix(c, vec3(0.86, 0.87, 0.90), smoothstep(640.0, 780.0, high + (ribs - 0.5) * 420.0 + (fbm2(xz * 0.013) - 0.5) * 260.0)); }
    return;
  }
  // the lines where everybody drives: pressed smooth, paler from the dust that settles, darker where earth of last week's rain has been turned up
  float wander = (n3 - 0.5) * 1.3, grain = vnoise(xz * 4.1) - 0.5, a = abs(d - wander), track = exp(-pow((a - 0.82 + grain * 0.10) / 0.30, 2.0)); c *= 1.0 - 0.17 * track * smoothstep(0.30, 0.52, n2 * 0.4 + n3 * 0.6 + 0.12); r *= 1.0 - 0.20 * track;
  c *= mix(vec3(0.90, 0.86, 0.82), vec3(1.10, 1.09, 1.06), smoothstep(0.30, 0.70, vnoise(xz * 0.071 + 40.0) * 0.6 + n3 * 0.4));
}
`;
