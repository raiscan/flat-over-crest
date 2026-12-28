import type { GroundLayer } from '../roads.ts';

/** 0 the track, pressed by others before us; 1 firm sand that the wind has combed; 2 bare flats between the dunes, small grey stones pressed into hard earth; 3 soft sand, pale and smooth, and what has slid down a steep side; 4 bare rock.
 *  All of it is there already for the outback and the plain: only the colours are this place's own */
export const SAND_LAYERS: GroundLayer[] = [
  { name: 'track_ochre_loose', size: 2.6, bump: 0.8, tint: [1.12, 1.42, 1.76] }, { name: 'sand_red', size: 3.1, bump: 1.15, tint: [1.50, 2.28, 2.10] }, { name: 'track_ochre_loose', size: 3.4, bump: 1, tint: [0.98, 1.40, 2.10] },
  { name: 'sand_red', size: 4.4, bump: 0.22, tint: [1.80, 2.72, 2.52], road: true }, { name: 'rock_red', size: 6, bump: 1, tint: [1.00, 1.22, 1.40] }];

/** Goes behind COMMON_HEAD: sand to the horizon, and a faint track through it */
export const SAND_GROUND = `
float deep = 0.0, pale = 0.0, trodden = 0.0, pan = 0.0;
void groundWeights(inout float w[LAYERS], inout float puddle, float d, float e, float wetMask, float canopy, float rocky, float growth, vec3 N, vec2 xz, float n1, float n2, float n3) {
  float grain = vnoise(xz * 6.3) - 0.5, near = rocky + (n2 - 0.5) * 0.10 + grain * 0.05, lane = smoothstep(0.11, 0.25, near) * (1.0 - smoothstep(0.44, 0.58, near)), on = d > 99.0 || d < -99.0 ? 0.0 : 1.0 - smoothstep(-1.3, 0.9, e + (n2 - 0.5) * 1.8 + (n1 - 0.5) * 1.2);
  // the wind takes the track back: here and there sand has blown right across it
  trodden = max(on, lane) * mix(0.45, 1.0, smoothstep(0.24, 0.52, n1 * 0.6 + n3 * 0.4 + grain * 0.2)); deep = smoothstep(0.16, 0.84, canopy + (vnoise(xz * vec2(0.62, 0.13) + 3.0) - 0.5) * 0.55 * step(0.01, canopy) + (n2 - 0.5) * 0.24 + grain * 0.10) * step(0.004, canopy);
  pale = smoothstep(0.02, 0.96, canopy + (vnoise(xz * vec2(0.34, 0.09) + 8.0) - 0.5) * 0.7 * smoothstep(0.0, 0.2, canopy) * smoothstep(1.0, 0.7, canopy));
  float steep = smoothstep(0.80, 0.68, N.y + (n2 - 0.5) * 0.10), slid = smoothstep(0.965, 0.915, N.y + (n1 - 0.5) * 0.02); float rest = 1.0 - steep; w[4] = steep;
  w[3] = rest * deep; rest *= 1.0 - deep; w[0] = rest * trodden; rest *= 1.0 - trodden; w[3] += rest * slid; rest *= 1.0 - slid;
  // where it is level and the wind sweeps, the sand is gone: hard grey flats with small stones on them, the floor on which the dunes stand
  float flat_ = smoothstep(0.9965, 0.9994, N.y), swept = flat_ * smoothstep(0.50, 0.63, vnoise(xz * vec2(0.021, 0.0105) + 11.0) * 0.62 + n3 * 0.20 + n1 * 0.12 + n2 * 0.06 + grain * 0.05) * 0.85; w[2] = rest * swept; w[1] = rest * (1.0 - swept); pan = swept;
  puddle = -4.0;
}
#define PAINT
/** the light on the ribs the wind has combed into the sand: x along them, f ribs to the metre */
float ribs(vec2 xz, vec2 way, float f, float warp, float px) { float p = (dot(xz, way) + warp) * f, k = 1.0 - smoothstep(0.22, 0.60, px * f); return k <= 0.0 ? 0.0 : k * (cos(p * 6.2832) + 0.35 * cos(p * 12.566 + 0.9)); }
void groundPaint(inout vec3 c, inout float r, float d, float e, vec3 world, vec3 N, float n1, float n2, float n3, float dist) {
  vec2 xz = world.xz, way = normalize(vec2(0.30, 1.0)); float px = max(length(dFdx(xz)), length(dFdy(xz))), light = dot(way, uSun.xz), bare = 1.0 - 0.75 * max(max(deep, trodden), pan), steep = smoothstep(0.80, 0.68, N.y);
  c *= mix(vec3(0.90, 0.86, 0.82), vec3(1.08, 1.06, 1.03), smoothstep(0.28, 0.72, vnoise(xz * 0.011 + 4.0) * 0.6 + n3 * 0.4));
  // on the side that looks away from the sun lie the coarse dark grains, on the other the fine pale ones: so one reads a dune from afar, also through the haze
  float faces = dot(N.xz, normalize(uSun.xz)); c *= clamp(1.0 + 2.1 * faces, 0.62, 1.30);
  // small ribs a hand apart, and long low ones a stride apart that one can still see from a hundred metres
  float comb = smoothstep(0.30, 0.62, vnoise(xz * 0.045 + 21.0)), warp = (vnoise(xz * 0.21) - 0.5) * 2.4 + (vnoise(xz * 0.9 + 5.0) - 0.5) * 0.35;
  c *= 1.0 - light * bare * (1.0 - steep) * (0.20 * ribs(xz, way, 4.6, warp * 0.5, px) * mix(0.35, 1.0, comb) + 0.13 * ribs(xz, way, 0.62, warp * 1.6, px) * mix(1.0, 0.45, comb));
  // soft sand is paler, and there is no line where it begins: the ground around it is dusted with it already
  // it lies in long billows along the wind, so that also from far away it is a drift of sand and no lake of salt
  float billow = vnoise(vec2(dot(xz, vec2(way.y, -way.x)) * 0.115, dot(xz, way) * 0.030) + 3.0) * 0.62 + vnoise(vec2(dot(xz, vec2(way.y, -way.x)) * 0.31, dot(xz, way) * 0.075) + 9.0) * 0.38;
  c = mix(c, vec3(0.570, 0.408, 0.232) * mix(0.80, 1.16, smoothstep(0.28, 0.72, billow)) * (0.94 + 0.12 * n1) * clamp(1.0 + 1.8 * faces, 0.70, 1.25), pale * 0.72); r = mix(r, 1.0, 0.8);
  if (steep > 0.0) { float y = world.y + (vnoise(xz * 0.013) - 0.5) * 9.0 + (n1 - 0.5) * 1.4, bed = vnoise(vec2(y * 0.16, 3.0)) * 0.6 + vnoise(vec2(y * 0.7, 8.0)) * 0.4; float crack = vnoise(vec2(dot(xz, vec2(0.71, 0.70)) * 0.055, y * 0.012)) * 0.6 + vnoise(vec2(dot(xz, vec2(0.71, -0.70)) * 0.12, y * 0.02 + 5.0)) * 0.4; c *= mix(1.0, 0.44 + 0.86 * smoothstep(0.30, 0.70, crack), steep) * mix(vec3(1.0), mix(vec3(0.80, 0.74, 0.70), vec3(1.10, 1.08, 1.06), smoothstep(0.32, 0.70, bed)), steep); }
  if (trodden > 0.3 && abs(d) < 99.0 && e < 0.6) { float a = abs(d - (n3 - 0.5) * 1.1), rut = exp(-pow((a - 0.80 + (n2 - 0.5) * 0.12) / 0.30, 2.0)); c *= 1.0 - 0.20 * rut * smoothstep(0.30, 0.55, n1 * 0.5 + n3 * 0.5); }
}
`;
