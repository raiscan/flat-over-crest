import { Motion } from '../props/layout.ts';
import { COMMON_HEAD, grade, ground } from '../roads.ts';
import { Seaside } from '../sea/place.ts';
import type { LaterLook } from './index.ts';

/**
 * An old lane that nobody has mended for long, turf cropped short by sheep, black rock at the tide line, wet sand. Layers: 0 tar, 1 its broken edge, 2 sand, 3 short turf,
 * 4 rough grass, 5 heath, 6 rock, 7 pasture. The height above the sea is wanted here, so the call that all grounds share is led to a function of this place's own.
 */
export const LANE = `${COMMON_HEAD}
float bareRock = 0.0, bareSand = 0.0;
#ifdef SMOOTH
float bareYard = 0.0, barePath = 0.0;
#define KERBED (1.0 - smoothstep(0.42, 0.58, canopy)) /* at a footpath the tar ends in a straight line */
#ifdef MIXED
float bareEarth = 0.0; // a circuit: here the road itself is earth
#endif
#else
#define KERBED 1.0
#endif
void coastWeights(inout float w[LAYERS], inout float puddle, float d, float e, float wetMask, float canopy, float rocky, float growth, vec3 N, vec3 world, float n1, float n2, float n3) {
  vec2 xz = world.xz; float up = world.y, grain = vnoise(xz * 6.3) - 0.5, edge = e + ((n2 - 0.5) * 0.60 + (n1 - 0.5) * 0.35 + grain * 0.22) * KERBED + 0.03 * (1.0 - KERBED), road = d > 99.0 || d < -99.0 ? 0.0 : 1.0 - smoothstep(-0.12, 0.05, edge);
  // tar crumbles towards the sides; turf creeps in from there and stands between the wheel tracks
  float turf = smoothstep(0.20, 0.58, growth + (n2 - 0.5) * 0.45 + grain * 0.5), side = smoothstep(-0.85, 0.0, e + (n1 - 0.5) * 1.4 + (n2 - 0.5) * 0.9 + grain * 0.4), worn = max(max(side * 0.95, smoothstep(0.62, 0.80, n2 * 0.7 + n1 * 0.3) * 0.35), 0.8 * smoothstep(0.02, 0.24, growth));
#ifdef SMOOTH
  turf = 0.0; worn = 0.5 * smoothstep(-0.30, 0.0, e + grain * 0.2); // a road that is looked after
#endif
  w[3] = road * turf; w[1] = road * (1.0 - turf) * worn; w[0] = road * (1.0 - turf) * (1.0 - worn);
  float off = 1.0 - road, sand = (1.0 - smoothstep(0.02, 0.15, growth + (n2 - 0.5) * 0.07)) * (1.0 - smoothstep(0.10, 0.45, rocky)) * smoothstep(9.0, 6.0, up), steep = smoothstep(0.80, 0.52, N.y + (n2 - 0.5) * 0.2), bone = rocky * 1.15 + steep * 0.9;
  float ragged = (n2 - 0.5) * 0.85 + (vnoise(xz * 0.83 + 5.0) - 0.5) * 0.55, rk = smoothstep(0.34, 0.88, bone + ragged * smoothstep(0.02, 0.35, bone)) * (1.0 - sand); bareRock = off * rk; bareSand = off * sand; w[6] = off * rk; w[2] = off * sand;
  float rest = off * (1.0 - rk) * (1.0 - sand), shoulder = rest * (1.0 - smoothstep(0.0, 0.9, e + (n2 - 0.5) * 1.3)); w[1] += shoulder * 0.55; rest -= shoulder * 0.55;
  float near = 1.0 - smoothstep(5.0, 22.0, e + n3 * 10.0), bare = 1.0 - smoothstep(0.10, 0.45, growth + (n2 - 0.5) * 0.4), rough = smoothstep(0.50, 0.68, n3 * 0.6 + n1 * 0.4) * (1.0 - 0.7 * near), moor = smoothstep(0.52, 0.66, vnoise(xz * 0.0087 + 3.0) * 0.6 + n3 * 0.25 + n1 * 0.15) * (1.0 - near);
  w[5] = rest * moor * 0.9; rest *= 1.0 - moor * 0.8; w[4] = rest * max(rough * 0.85, bare * 0.5); rest *= 1.0 - rough * 0.7; w[3] += rest * mix(0.35, 1.0, near); w[7] = rest * (1.0 - near * 0.8);
#ifdef SMOOTH
  // gravel round the houses and a footpath of tar along the streets (src/stage/yard.ts). The pasture of the coast looks like its short turf from a car; the gravel has its layer
  w[3] += w[7]; w[7] = 0.0;
  bareYard = off * (1.0 - smoothstep(0.10, 0.36, growth + (n2 - 0.5) * 0.10)) * smoothstep(0.11, 0.25, rocky + (n2 - 0.5) * 0.10 + grain * 0.05) * (1.0 - smoothstep(0.44, 0.58, rocky)); barePath = bareYard * smoothstep(0.42, 0.58, canopy);
  for (int i = 0; i < 7; i++) w[i] *= 1.0 - bareYard; w[7] = bareYard - barePath; w[0] += barePath; bareRock *= 1.0 - bareYard; bareSand *= 1.0 - bareYard;
#ifdef MIXED
  bareEarth = road * smoothstep(0.11, 0.25, rocky + (n2 - 0.5) * 0.10 + grain * 0.05); w[0] *= 1.0 - bareEarth; w[1] *= 1.0 - bareEarth; w[3] *= 1.0 - bareEarth; w[7] += bareEarth;
#endif
#endif
  puddle = (wetMask - 0.75) * 4.0 - 4.0 * smoothstep(1.2, 0.5, up); // what lies under the sea is its bed: the water has a surface of its own
}
#define groundWeights(a, b, c, f, g, h, i, j, k, l, m, n, o) coastWeights(a, b, c, f, g, h, i, j, k, world, m, n, o)
#define PAINT
void groundPaint(inout vec3 c, inout float r, float d, float e, vec3 world, vec3 N, float n1, float n2, float n3, float dist) {
  vec2 xz = world.xz;
  if (abs(d) < 99.0 && e < 0.1) {
#ifdef MIXED
    vec3 earth = c; float dull = r;
#endif
    // polished where the wheels run; mended here and there with darker tar; crazed where the ground has given way
    float off = (abs(d) - 0.85) / 0.40, track = exp(-off * off); c *= 1.0 - 0.14 * track; r *= 1.0 - 0.08 * track;
    float mend = vnoise(xz * 0.23 + 17.0) + (n2 - 0.5) * 0.10, patched = smoothstep(0.700, 0.712, mend) * smoothstep(-0.4, -0.7, e), seam = smoothstep(0.018, 0.004, abs(mend - 0.706)) * smoothstep(-0.4, -0.7, e); c *= 1.0 - 0.34 * patched - 0.30 * seam; r = mix(r, 0.62, 0.6 * patched);
    float tired = smoothstep(0.52, 0.70, n1 * 0.55 + n2 * 0.45) * (1.0 - smoothstep(8.0, 26.0, dist)) * (1.0 - patched); if (tired > 0.01) tired *= 1.0 - smoothstep(0.010, 0.050 + dist * 0.003, crazed(xz * 2.7 + (vec2(n2, vnoise(xz * 11.0)) - 0.5) * 0.7)); c *= 1.0 - 0.40 * tired;
#ifdef SMOOTH
    float px = max(0.02, dist * 0.0012), mid = (1.0 - smoothstep(0.05 - px * 0.5, 0.05 + px, abs(d))) * min(1.0, 0.10 / (px * 1.5)) * smoothstep(0.22, 0.42, n1 * 0.5 + n2 * 0.5); c = mix(c, vec3(0.62, 0.61, 0.57), mid * 0.85); r = mix(r, 0.45, mid);
#endif
#ifdef MIXED
    c = mix(c, earth * mix(0.82, 1.10, vnoise(xz * 0.45 + 9.0)), bareEarth); r = mix(r, dull, bareEarth);
#endif
    return;
  }
  float far = smoothstep(10.0, 70.0, dist), up = world.y, live = 1.0 - max(bareRock, bareSand);
#ifdef SMOOTH
  if (bareYard > 0.01) { // raked, driven on, with a little earth in it; and the path: worn slabs of pale stone behind a kerb
    live *= 1.0 - bareYard; float patches = vnoise(xz * 0.45 + 9.0) * 0.6 + n2 * 0.4, stones = 1.0 - smoothstep(0.03, 0.12, abs(e - 0.13) - dist * 0.0006), joint = 1.0 - 0.35 * smoothstep(0.47, 0.5, abs(fract(dot(xz, vec2(0.71, 0.83)) * 1.05) - 0.5)) * (1.0 - far);
    c *= mix(1.0, mix(0.80, 1.14, patches), bareYard - barePath); r = mix(r, 0.96, bareYard * 0.7);
    vec3 slab = vec3(0.275, 0.262, 0.232) * (0.80 + 0.40 * n2) * mix(0.90, 1.08, hash21(floor(xz * 1.45 + 0.13 * n1))) * (1.0 - 0.30 * smoothstep(0.035, 0.0, abs(e - 0.78)) * (1.0 - far)), path = mix(c, slab, 0.86); path = mix(path, vec3(0.360, 0.352, 0.325) * joint * (0.88 + 0.24 * n1), stones); path *= 1.0 - 0.45 * smoothstep(0.05, 0.0, abs(e - 0.015)) * (1.0 - far); c = mix(c, path, barePath);
  }
#endif
  if (live > 0.02) { // grass: greener in the hollows, bleached on the ribs; and on the hills the old fields, each a little different, with a grey line of stones between them
    float swell = vnoise(xz * 0.017 + 4.0), fold = fbm2(xz * 0.11), tuft = fbm2(xz * 0.57 + 3.0); vec3 g = c * mix(vec3(0.74, 0.90, 0.62), vec3(1.20, 1.10, 0.84), smoothstep(0.28, 0.72, swell * 0.45 + fold * 0.55));
    vec2 q = vec2(xz.x * 0.86 + xz.y * 0.51, xz.y * 0.86 - xz.x * 0.51) + (vec2(vnoise(xz * 0.0041), vnoise(xz * 0.0041 + 20.0)) - 0.5) * 150.0; q.y /= 74.0; float row = floor(q.y); q.x = q.x / 104.0 + hash21(vec2(row, 5.0)); vec2 id = vec2(floor(q.x), row), f = q - id; float wide = max(0.45, dist * 0.0011);
    float farmed = smoothstep(26.0, 60.0, e) * smoothstep(0.42, 0.52, vnoise(xz * 0.0023 + 8.0)) * smoothstep(0.90, 0.95, N.y), h = hash21(id + 11.0), gap = min(min(f.x, 1.0 - f.x) * 104.0, min(f.y, 1.0 - f.y) * 74.0), stones = (1.0 - smoothstep(wide * 0.6, wide * 1.4, gap)) * min(1.0, 0.45 / wide + 0.25);
    g *= mix(vec3(1.0), mix(vec3(0.72, 0.92, 0.58), vec3(1.26, 1.16, 0.78), h), farmed * 0.75); g = mix(g, vec3(0.20, 0.195, 0.18), farmed * stones * 0.8); g = mix(g, g * vec3(0.46, 0.54, 0.38), 0.6 * far * smoothstep(0.52, 0.66, tuft * 0.55 + fold * 0.45) * (1.0 - farmed));
    c = mix(c, g, live);
#ifdef SMOOTH
    r = mix(r, 1.0, 0.8 * live); // dry turf: against the sun it stays green
#endif
  }
  if (bareRock > 0.02) { // the sea has painted the rock: green weed as far as the tide comes, a black band above it, then yellow and grey crusts, and white under the ledges where birds sit
    float line = up + (n1 - 0.5) * 2.4 + (vnoise(xz * 0.05) - 0.5) * 2.0, weed = smoothstep(1.5, 0.5, line), black = smoothstep(5.6, 2.6, line) * (1.0 - weed), gold = smoothstep(4.0, 6.5, line) * smoothstep(15.0, 7.5, line) * smoothstep(0.52, 0.68, n2 * 0.6 + n1 * 0.4), white = smoothstep(9.0, 14.0, up) * smoothstep(0.66, 0.80, n2 * 0.55 + vnoise(vec2(dot(xz, vec2(0.7)), up * 0.18)) * 0.45) * smoothstep(0.7, 0.4, N.y);
    vec3 k = c * mix(vec3(0.86, 0.84, 0.80), vec3(1.16, 1.10, 1.0), vnoise(vec2(up * 0.55 + n1, 7.0))); k = mix(k, k * 0.30, black); k = mix(k, vec3(0.055, 0.066, 0.020) * (0.6 + 0.8 * n2), weed * 0.85); k = mix(k, vec3(0.34, 0.24, 0.055), gold * 0.55); k = mix(k, vec3(0.50, 0.49, 0.45), white * 0.6); c = mix(c, k, bareRock); r = mix(r, r * 0.62, bareRock * max(weed, black * 0.5));
  }
  if (bareSand > 0.02) { // what the last high tide has left: a crooked line of weed; and the ripples of the ebb
    float line = up - 1.45 - (n1 - 0.5) * 0.45 - (n3 - 0.5) * 0.5, wrack = smoothstep(0.14, 0.02, abs(line)) * smoothstep(0.42, 0.62, n2); c = mix(c, vec3(0.045, 0.034, 0.018), wrack * bareSand * 0.85); c *= 1.0 + bareSand * 0.10 * sin((dot(xz, vec2(0.74, 0.67)) + n1 * 1.3) * 21.0) * smoothstep(1.0, 0.4, up) * (1.0 - far);
  }
}
`;

export const BIG = { lighthouse: 6000, keeper: 2600, whitewall: 900, pier: 2000, wreck: 1800, barn: 1500, cabin: 1500, cottage1: 1700, cottage2: 1700, quayhouse0: 1700, quayhouse1: 1700, quayhouse2: 1700, fisher0: 1300, fisher1: 1300, fisher2: 1300 };

/** top of a chimney in each kind of house, in metres of its model (art/place_coast/props.py) */
export const CHIMNEY: Record<string, [number, number, number]> = { cabin: [4.96, 6.2, 0.22], cottage1: [5.5, 6.5, 0.22], cottage2: [-4.46, 6.4, 0.22], quayhouse0: [3.36, 8.9, 0.22], quayhouse1: [-2.76, 9.2, 0.22], quayhouse2: [3.96, 8.8, 0.22], terrace0: [6.71, 9.15, 0.22], terrace1: [-2.35, 9.15, 0.22], pub: [-5.8, 9.65, 0.22], keeper: [4.1, 5.6, 0] };

/** High cliffs over the Atlantic: how it looks */
export const coast: LaterLook = {
  ground: { ...ground([0.11, 0.13, 0.06], 0.95, [
    { name: 'coast_tarmac', size: 4, bump: 1, tint: [0.78, 0.78, 0.79] }, { name: 'asphalt_edge', size: 2.6, bump: 1.1, tint: [0.80, 0.78, 0.74] }, { name: 'strand', size: 2, bump: 1 }, { name: 'grass_short_wet', size: 2.2, bump: 1, tint: [0.72, 1.12, 0.62], road: true },
    { name: 'grass_dry', size: 2.4, bump: 1, tint: [0.66, 0.94, 0.50] }, { name: 'heath', size: 3, bump: 1.1, tint: [0.88, 0.84, 0.60] }, { name: 'coast_rock', size: 7, bump: 1.2 }, { name: 'grass_short_wet', size: 3.4, bump: 0.9, tint: [0.80, 1.24, 0.62] }], LANE, { TARMAC: 1 }), walls: [0.225, 0.222, 0.205, 0.72] },
  airs: {
    coast_sun: { sky: 'coast_sun', sunSide: -0.9, skyGain: 1.0, sunGain: 4.6, sun: [1.12, 1, 0.84], sunSize: 0.6, fog: { density: 0.00042, falloff: 0.012, haze: 0.00010, tint: [0.90, 1, 1.10], extinction: [0.86, 1, 1.18], g: 0.74, sun: 1, banks: 0.1 }, wet: 0.08, rain: 0, snow: 0, wind: 0.62, exposure: 1.40, adapt: 0.4, grade: grade(1.48, 1.24, 0.01), lamps: 0, motes: 0.12, clouds: [0.36, 0.72, 1 / 460, 13] },
    coast_gale: { sky: 'coast_gale', sunSide: -2.3, skyGain: 0.95, sunGain: 0, sun: [1, 1, 1], sunSize: 10, tint: [0.90, 1.0, 0.97], fog: { density: 0.0011, falloff: 0.012, haze: 0.00030, tint: [0.90, 1, 0.98], extinction: [0.96, 1, 1.04], g: 0.6, sun: 0.4, banks: 0.5 }, wet: 1, rain: 0.75, snow: 0, wind: 1.15, exposure: 1.12, adapt: 0.4, grade: grade(1.62, 0.98, -0.02), lamps: 1, windows: 3.6, local: [0.78, 0.66] },
  },
  palette: { clodMist: [0.30, 0.27, 0.21], dust: [0.42, 0.40, 0.35], mist: [0.46, 0.48, 0.49], clod: [0.095, 0.075, 0.050], water: [0.48, 0.50, 0.49], tuft: [0.15, 0.23, 0.06], leaf: [0.22, 0.26, 0.08], stone: [0.29, 0.28, 0.26] },
  dirt: [0.105, 0.082, 0.055], 
  herds: [
    { who: [['sheep', 5, 11]], off: [11.5, 40], room: 2.4, kind: 'open', want: 6 },
    { who: [['cow', 3, 5]], off: [16, 44], room: 3.4, kind: 'open', want: 1.4 },
  ],
  birds: { rest: ['gull', 3, 9], sea: { hang: ['gull', 4.5, 6], dive: ['gannet', 1.6, 9] } },
  crowd: 'wet', homes: 'coast', cover: { as: 'col', lane: true },
  chimneys: props => props.filter(p => CHIMNEY[p.type] && (p.seed ?? 0) % 3).map(p => { const [x, y, z] = CHIMNEY[p.type], c = Math.cos(p.yaw), s = Math.sin(p.yaw); return [p.x + c * x + s * z, p.y + y, p.z - s * x + c * z]; }), // two houses out of three have the stove on
  things: { models: 'coast', reach: BIG },
  lay(p, add, _, rng) {
    if (p.type === 'sailer' || p.type === 'trawler' || p.type === 'whale') return; // sea/afloat.ts
    if (p.path) { // a low white wall, in pieces from point to point
      for (let j = 0; j + 5 < p.path.length; j += 3) { const [x, y, z, u, v, w] = p.path.slice(j, j + 6); add(p.type, (x + u) / 2, (y + v) / 2, (z + w) / 2, Math.atan2(z - w, u - x), rng.next(), Math.hypot(u - x, w - z) + 0.03, 1, 1, v - y); } return;
    }
    if (p.type === 'bunting') { add(p.type, p.x, p.y, p.z, p.yaw, rng.next(), p.n! / 13); return; } // the model spans thirteen metres
    add(p.type, p.x, p.y, p.z, p.yaw, rng.next(), 1, 1, 1, 0, p.n === 1 ? Motion.Afloat : Motion.Still);
  },
  extras: r => [new Seaside(r, {
    coast_sun: { sea: { swell: 0.9, length: 105, steep: [0.006, 0.014, 0.012, 0.004], caps: 0.015, streaks: 0, deep: [0.012, 0.045, 0.055], shallow: [0.04, 0.16, 0.15], clear: [1.1, 0.35, 0.3] }, spray: { high: 7, over: 0 }, beacon: { arms: 2, turn: 14, power: 0 } },
    coast_gale: { sea: { swell: 2.5, length: 135, steep: [0.024, 0.024, 0.018, 0.02], caps: 0.12, streaks: 0.85, deep: [0.03, 0.06, 0.055], shallow: [0.07, 0.13, 0.11], clear: [0.9, 0.42, 0.45] }, spray: { high: 19, over: 15 }, beacon: { arms: 2, turn: 11, power: 2.2 } },
  })],
};
