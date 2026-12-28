import type { GroundLayer } from '../roads.ts';

/** 0 the track, pressed hard; 1 loose red earth beside it; 2 the pale sand of a dry creek; 3 red sand; 4 bark and leaves under the gums; 5 a clay pan, cracked; 6 red rock; 7 hard ground with small stones on it.
 *  All of it is there already for other places: only the colours are this one's own */
export const RED_LAYERS: GroundLayer[] = [
  { name: 'dirt_red', size: 2.9, bump: 1, tint: [0.80, 0.62, 0.66] }, { name: 'dirt_red_loose', size: 2.4, bump: 1, tint: [0.80, 0.60, 0.44] }, { name: 'sand_red', size: 2.2, bump: 0.9, tint: [1.38, 1.62, 1.55] }, { name: 'sand_red', size: 3.3, bump: 1.3, tint: [0.86, 0.54, 0.38], road: true },
  { name: 'forest_floor_leaves', size: 2.2, bump: 1, tint: [1.55, 1.35, 1.40] }, { name: 'clay_cracked', size: 2.8, bump: 1, tint: [0.92, 0.62, 0.46] }, { name: 'rock_red', size: 4.5, bump: 1, tint: [0.84, 0.52, 0.40] }, { name: 'dirt_red', size: 3.7, bump: 0.9, tint: [0.72, 0.56, 0.54] }];

/** needs vnoise, hash21 and hash22 */
export const SPINIFEX = `/* Spinifex grows in round cushions of needles with bare sand between them; old ones die in the middle. The same pattern for the ground and for the blades on it.
   x: 1 on top of a cushion .. 0 at its edge and outside; y: its radius in metres; z: a number of its own */
vec3 cushion(vec2 xz) {
  vec2 p = xz / 1.5, c = floor(p); vec3 best = vec3(0.0); float town = smoothstep(0.34, 0.60, vnoise(xz * 0.021 + 7.0) * 0.65 + vnoise(xz * 0.09) * 0.35);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 id = c + vec2(i, j); float own = hash21(id + 19.0); if (fract(own * 17.0) > 0.30 + 0.66 * town) continue;
    vec2 d = (p - id - 0.2 - 0.6 * hash22(id + 3.0)) * 1.5; float r = mix(0.26, 0.86, own), up = 1.0 - dot(d, d) / (r * r); if (up > best.x) best = vec3(up, r, own);
  }
  return best;
}
`;

/** Goes behind COMMON_HEAD: a wide red road, straight as a ruler, through red sand with golden dots on it */
export const RED_GROUND = `
float powder = 0.0, alive = 0.0;
void groundWeights(inout float w[LAYERS], inout float puddle, float d, float e, float wetMask, float canopy, float rocky, float growth, vec3 N, vec2 xz, float n1, float n2, float n3) {
  float grain = vnoise(xz * 6.3) - 0.5, a = abs(d), edge = e + (n2 - 0.5) * 1.0 + (n1 - 0.5) * 0.8 + grain * 0.35, road = d > 99.0 || d < -99.0 ? 0.0 : 1.0 - smoothstep(-0.6, 0.6, edge);
  // two lanes swept clean, a low bank of loose earth between them and a higher one on each side, where the grader has left it
  float ridge = 1.0 - smoothstep(0.0, 0.8, a + (n2 - 0.5) * 0.6 + grain * 0.35), side = smoothstep(-1.5, 0.1, edge + (n1 - 0.5) + grain * 0.6), patchy = smoothstep(0.50, 0.84, n1 * 0.55 + n2 * 0.45 + grain * 0.12);
  float loose = saturate(ridge * mix(0.10, 0.65, smoothstep(0.34, 0.68, n3)) + side * 0.95 + patchy * 0.30 + 0.05 + grain * 0.25), damp = smoothstep(0.35, 0.72, wetMask + (n2 - 0.5) * 0.25 + grain * 0.15);
  powder = road * smoothstep(0.18, 0.62, growth + (n2 - 0.5) * 0.45 + grain * 0.25);
  w[3] = road * powder; w[2] = road * damp * (1.0 - powder); w[1] = road * loose * (1.0 - damp) * (1.0 - powder); w[0] = road * (1.0 - loose) * (1.0 - damp) * (1.0 - powder);
  float off = 1.0 - road, steep = smoothstep(0.82, 0.55, N.y + (n2 - 0.5) * 0.2), rk = smoothstep(0.36, 0.84, rocky * 1.1 + steep * 0.8 + (n2 - 0.5) * 0.6); w[6] += off * rk; float rest = off * (1.0 - rk);
  // where nothing grows water has been: white sand in the creek, mud at the billabong, and clay that has cracked as it dried
  float shore = smoothstep(0.40, 0.66, wetMask + (n2 - 0.5) * 0.12), pan = smoothstep(0.03, 0.30, wetMask + (n1 - 0.5) * 0.10) * (1.0 - shore), bed = (1.0 - smoothstep(0.03, 0.17, growth + (n2 - 0.5) * 0.08)) * (1.0 - pan) * (1.0 - shore) * smoothstep(0.2, 1.4, e);
  w[2] += rest * max(bed, shore * 0.75); w[5] += rest * (pan + shore * 0.25); rest *= 1.0 - saturate(bed + shore + pan);
  float shoulder = 1.0 - smoothstep(0.3, 2.2, e + (n2 - 0.5) * 2.2); w[1] += rest * shoulder * 0.8; rest *= 1.0 - shoulder * 0.8;
  float wood = smoothstep(0.22, 0.60, canopy + (n1 - 0.5) * 0.35); w[4] += rest * wood * 0.85; rest *= 1.0 - wood * 0.85;
  float hard = smoothstep(0.50, 0.66, vnoise(xz * 0.013 + 31.0) * 0.6 + n1 * 0.25 + n3 * 0.15); w[7] += rest * hard; w[3] += rest * (1.0 - hard);
  alive = (1.0 - rk) * (1.0 - saturate(bed + shore + pan)) * smoothstep(0.12, 0.34, growth) * smoothstep(0.4, 1.8, e + (n2 - 0.5)) * (1.0 - 0.55 * hard);
  puddle = (wetMask - 0.75) * 4.0;
}
#define PAINT
${SPINIFEX}void groundPaint(inout vec3 c, inout float r, float d, float e, vec3 world, vec3 N, float n1, float n2, float n3, float dist) {
  vec2 xz = world.xz; float px = max(length(dFdx(xz)), length(dFdy(xz))); vec3 v = normalize(uCam.xyz - world);
  // over hot ground far ahead lies a sheet of light that looks like water, and is gone when one gets there
  float hot = smoothstep(130.0, 320.0, dist) * smoothstep(0.024, 0.008, v.y) * smoothstep(0.965, 0.995, N.y) * smoothstep(0.38, 0.60, vnoise(vec2(dot(xz, vec2(0.031, 0.017)) + uTime.x * 0.05, dist * 0.02 - uTime.x * 0.4)));
  if (abs(d) > 99.0 || e > 0.3) {
    float far = smoothstep(14.0, 90.0, dist), slope = smoothstep(0.985, 0.84, N.y), flatly = 1.0 - smoothstep(0.02, 0.36, v.y);
    c *= mix(vec3(0.86, 0.80, 0.76), vec3(1.10, 1.07, 1.02), smoothstep(0.30, 0.70, vnoise(xz * 0.0085 + 4.0) * 0.6 + n1 * 0.4));
    // hills with flat tops: beds of dark red, orange and nearly white lie one on the other, and scrub keeps to the ledges
    float y = world.y + (vnoise(xz * 0.013) - 0.5) * 7.0 + (n1 - 0.5) * 1.4, bedding = vnoise(vec2(y * 0.34, 3.0)) * 0.6 + vnoise(vec2(y * 1.3, 8.0)) * 0.4; c = mix(c, c * mix(vec3(0.58, 0.46, 0.42), vec3(1.34, 1.42, 1.50), smoothstep(0.32, 0.72, bedding)), slope * mix(0.35, 0.9, far));
    vec3 k = cushion(xz); float on = smoothstep(0.0, 0.32, k.x), seen = 1.0 - smoothstep(0.22, 0.85, px), town = smoothstep(0.34, 0.60, vnoise(xz * 0.021 + 7.0) * 0.65 + vnoise(xz * 0.09) * 0.35);
    vec3 needles = mix(vec3(0.270, 0.235, 0.085), vec3(0.500, 0.385, 0.150), k.z) * (0.55 + 0.65 * k.x);
    c = mix(c, vec3(0.105, 0.068, 0.030), on * alive * (1.0 - far) * 0.75); c = mix(c, needles, on * alive * seen * far);
    c = mix(c, vec3(0.290, 0.215, 0.082), alive * (1.0 - seen) * mix(0.10, 0.62, flatly) * (0.25 + 0.75 * town)); // too small to be seen one by one: seen along the ground they close up, seen from above there is red sand between them
    // beyond the last trees that are really there, scrub goes on as dark grains, thickest in the hollows between the dunes
    float beyond = smoothstep(900.0, 2100.0, dist); if (beyond > 0.0) { float grove = smoothstep(0.50, 0.66, vnoise(xz * 0.0031 + 13.0) * 0.6 + vnoise(xz * 0.0088) * 0.4), crown = smoothstep(0.60, 0.74, vnoise(xz * 0.047 + 7.0) * 0.55 + vnoise(xz * 0.019) * 0.45 + 0.10 * grove); c = mix(c, vec3(0.052, 0.056, 0.026), beyond * crown * mix(0.14, 0.70, grove) * smoothstep(0.75, 0.93, N.y)); }
    c *= 1.0 - 0.45 * hot; r = mix(r, 0.05, hot); return;
  }
  float wander = (n3 - 0.5) * 1.2, grain = vnoise(xz * 4.1) - 0.5, a = abs(d - wander), track = exp(-pow((a - 0.84 + grain * 0.10) / 0.32, 2.0)); c *= 1.0 - 0.16 * track * smoothstep(0.30, 0.52, n2 * 0.4 + n3 * 0.6 + 0.12); r = mix(r, 1.0, 0.75 * track); // no shine: a blue sky in red earth looks violet
  // dust as fine as flour: smooth, pale, and nobody knows how deep the hole under it is
  c = mix(c, vec3(0.450, 0.215, 0.110) * (0.92 + 0.16 * n1), powder * 0.88); r = mix(r, 1.0, powder);
  c *= 1.0 - 0.5 * hot; r = mix(r, 0.05, hot);
}
`;
