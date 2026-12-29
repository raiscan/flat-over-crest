/** The ground of the Mud City: outside the wall it is the sand of the dunes, inside it earth that feet and wheels have trodden for a thousand years */
import type { GroundLayer } from '../roads.ts';
import { SAND_GROUND, SAND_LAYERS } from './sand.ts';

/** those of the dunes, and 5 clay that has dried in plates, 6 loose earth with small stones */
export const TOWN_LAYERS: GroundLayer[] = [...SAND_LAYERS, { name: 'clay_cracked', size: 2.3, bump: 0.75, tint: [1.02, 0.98, 0.94], road: true }, { name: 'dirt_red_loose', size: 2.1, bump: 1, tint: [0.94, 1.02, 1.12], road: true }];

/** Goes behind COMMON_HEAD. Inside the town the masks say something else (tread() in src/stage/yard.ts): rocky = 0.15 everywhere, canopy = how near the next wall is, wetMask = water */
export const TOWN_GROUND = `${SAND_GROUND.replace('void groundWeights(', 'void sandWeights(').replace('void groundPaint(', 'void sandPaint(')}
float town_ = 0.0, wall_ = 0.0, moist_ = 0.0, plates_ = 0.0;
/** how far inside one of the paved places one is: the well, the great square */
float paved(vec2 xz) { vec2 a = (xz - vec2(6.0, -616.0)) / vec2(27.0, 25.0), b = vec2(dot(xz - vec2(642.0, -1783.0), vec2(0.985, -0.174)), dot(xz - vec2(642.0, -1783.0), vec2(0.174, 0.985))) / vec2(156.0, 61.0); return max(1.0 - smoothstep(0.82, 1.05, length(a)), 1.0 - smoothstep(0.86, 1.02, max(abs(b.x), abs(b.y)))); }
void groundWeights(inout float w[LAYERS], inout float puddle, float d, float e, float wetMask, float canopy, float rocky, float growth, vec3 N, vec2 xz, float n1, float n2, float n3) {
  town_ = smoothstep(0.04, 0.12, rocky); sandWeights(w, puddle, d, e, wetMask, canopy * (1.0 - town_), rocky * (1.0 - town_), growth, N, xz, n1, n2, n3); if (town_ <= 0.0) return;
  wall_ = canopy; moist_ = smoothstep(0.10, 0.40, wetMask + (n2 - 0.5) * 0.10); float grain = vnoise(xz * 6.3) - 0.5, blown = vnoise(xz * 0.13 + 5.0) * 0.6 + n1 * 0.4;
  // sand gathers at the foot of the walls and in the corners, loose earth lies where nobody drives, and in the middle the clay is bare and smooth
  float drift = smoothstep(0.30, 0.62, canopy * 0.75 + (blown - 0.5) * 1.3 + grain * 0.16) * smoothstep(0.02, 0.3, canopy), loose = smoothstep(0.42, 0.62, n1 * 0.5 + n3 * 0.5 + canopy * 0.30 + grain * 0.2); plates_ = (1.0 - loose) * smoothstep(0.56, 0.74, vnoise(xz * 0.13 + 13.0) * 0.75 + n2 * 0.25 + grain * 0.1) * 0.8;
  float t0 = (1.0 - drift) * (1.0 - loose) * (1.0 - plates_), t5 = (1.0 - drift) * plates_, t6 = (1.0 - drift) * loose; for (int i = 0; i < LAYERS; i++) w[i] *= 1.0 - town_; w[0] += town_ * t0; w[3] += town_ * drift; w[5] += town_ * t5; w[6] += town_ * t6;
  puddle = mix(puddle, (wetMask - 0.75) * 4.0, town_);
}
/** chopped straw that fell from a cart: short light strokes, each in a square of its own */
float straws(vec2 p, float much) { vec2 id = floor(p), f = fract(p) - 0.5; float h = hash21(id + 5.0); if (h > much) return 0.0; float a = hash21(id + 17.0) * 6.2832; vec2 o = (hash22(id + 3.0) - 0.5) * 0.5, q = f - o; q = vec2(q.x * cos(a) + q.y * sin(a), q.y * cos(a) - q.x * sin(a)); return (1.0 - smoothstep(0.30, 0.34, abs(q.x))) * (1.0 - smoothstep(0.020, 0.036, abs(q.y))); }
void groundPaint(inout vec3 c, inout float r, float d, float e, vec3 world, vec3 N, float n1, float n2, float n3, float dist) {
  vec3 raw = c; if (town_ < 1.0) sandPaint(c, r, d, e, world, N, n1, n2, n3, dist); if (town_ <= 0.0) return;
  vec2 xz = world.xz; float px = max(length(dFdx(xz)), length(dFdy(xz))), g = dot(raw, vec3(0.30, 0.45, 0.25)), near = 1.0 - smoothstep(0.008, 0.045, px), fine = vnoise(xz * 23.0), big = vnoise(xz * 0.045 + 2.0);
  // one earth, pale where the sun has dried it and wheels have polished it
  vec3 k = mix(vec3(0.335, 0.215, 0.124), vec3(0.515, 0.360, 0.220), smoothstep(0.22, 0.78, n1 * 0.30 + n3 * 0.40 + big * 0.30)) * clamp(0.36 + g / 0.30 * 0.64, 0.45, 1.75) * (0.90 + 0.20 * fine);
  if (abs(d) < 99.0) { // the tracks of carts and cars, one beside the other, none quite straight
    float way = 1.0 - smoothstep(-0.3, 2.2, e), sway = (vnoise(xz * 0.047) - 0.5) * 2.6, rut = 0.0, rim = 0.0; for (int i = 0; i < 3; i++) { float o = float(i) * 1.55 - 1.55 + sway * (0.6 + 0.4 * float(i)) + (vnoise(xz * 0.21 + float(i) * 9.0) - 0.5) * 0.5, a = abs(abs(d - o) - 0.74) - 0.02 * n2; rut = max(rut, (1.0 - smoothstep(0.07, 0.16, a)) * (0.55 + 0.45 * vnoise(xz * 0.33 + float(i) * 5.0))); rim = max(rim, (1.0 - smoothstep(0.0, 0.07, abs(a - 0.17))) * 0.7); }
    k *= 1.0 + way * (0.17 * rut - 0.20 * rim * near) * (0.6 + 0.8 * n1) + 0.10 * way; }
  // old slabs, the joints full of sand, half of them gone under
  float slab = paved(xz); if (slab > 0.0) { vec2 p = xz * mat2(0.966, 0.259, -0.259, 0.966), size = vec2(0.86, 0.52); p.y /= size.y; float row = floor(p.y); p.x = p.x / size.x + 0.5 * mod(row, 2.0) + 0.31 * hash21(vec2(row, 3.0)); vec2 f = fract(p), id = vec2(floor(p.x), row); float own = hash21(id + 0.5), joint = min(min(f.x, 1.0 - f.x) * size.x, min(f.y, 1.0 - f.y) * size.y) + (fine - 0.5) * 0.018, there = slab * smoothstep(0.62, 0.50, vnoise(xz * 0.11 + 40.0) * 0.6 + n1 * 0.3 + own * 0.16);
    vec3 stone = mix(vec3(0.36, 0.265, 0.175), vec3(0.52, 0.43, 0.315), own * 0.7 + fine * 0.3) * (0.82 + 0.36 * n2) * (0.55 + 0.45 * clamp(g / 0.30, 0.6, 1.5)); float on = there * mix(0.72, smoothstep(0.004, 0.030 + px, joint), 1.0 - smoothstep(0.05, 0.22, px)); k = mix(k, stone, on * 0.92); k *= 1.0 - 0.45 * there * (1.0 - smoothstep(0.0, 0.020 + px, abs(joint - 0.012))) * (1.0 - smoothstep(0.03, 0.12, px)); r = mix(r, 0.78, on); }
  // what people spill: water before the doors, and colour in the yard of the dyers
  float wet = smoothstep(0.70, 0.78, vnoise(xz * 0.41 + 60.0) * 0.65 + n2 * 0.35) * smoothstep(0.25, 0.7, wall_); k *= 1.0 - 0.38 * wet; r = mix(r, 0.62, wet * 0.7);
  float dye = 1.0 - smoothstep(0.75, 1.05, length((xz - vec2(203.0, -1306.0)) / vec2(40.0, 78.0))); if (dye > 0.0) for (int i = 0; i < 4; i++) { vec3 hue = i == 0 ? vec3(0.34, 0.040, 0.035) : i == 1 ? vec3(0.050, 0.095, 0.33) : i == 2 ? vec3(0.48, 0.27, 0.035) : vec3(0.050, 0.19, 0.105); float m = vnoise(xz * (0.21 + 0.05 * float(i)) + float(i) * 31.0) * 0.72 + vnoise(xz * 1.7 + float(i) * 7.0) * 0.28; k = mix(k, hue * (0.7 + 0.6 * fine) + k * 0.25, dye * (0.16 + 0.36 * wall_) * smoothstep(0.60, 0.72, m) * smoothstep(0.30, 0.62, vnoise(xz * 2.3 + float(i) * 3.0))); }
  // garden soil, black with water and green with young clover
  if (moist_ > 0.0) { float green = smoothstep(0.35, 0.60, vnoise(xz * 2.9) * 0.5 + vnoise(xz * 9.0) * 0.5); k = mix(k, mix(vec3(0.105, 0.070, 0.042), vec3(0.080, 0.135, 0.030) * (0.6 + 0.9 * fine), green * 0.85), moist_); r = mix(r, 0.8, moist_); }
  if (near > 0.0) { float s_ = max(straws(xz * 4.1, 0.10 + 0.35 * wall_), straws(xz * 6.3 + 0.5, 0.07 + 0.30 * wall_)); k = mix(k, vec3(0.62, 0.49, 0.27), s_ * near * 0.8 * (1.0 - moist_)); }
  // the wall stands on it: hardly any sky down there
  k *= mix(1.0, 0.50, smoothstep(0.80, 1.0, wall_)) * mix(1.0, 0.82, smoothstep(0.35, 0.95, wall_)); c = mix(c, k, town_); r = mix(r, clamp(r, 0.6, 0.96), town_);
}
`;
