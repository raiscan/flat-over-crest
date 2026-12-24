import type { LookId, PlaceId } from '../contracts.ts';

export interface GroundLayer { name: string; /** metres per repeat */ size: number; /** strength of the bumps */ bump: number; /** brightness and colour trim */ tint?: [number, number, number] }
export interface GroundLook { layers: GroundLayer[]; tileSizes: Float32Array; head: string; defines: Record<string, string | number>; /** the ground's average colour times the share of it that lies in the open: this much light comes back up */ back: [number, number, number]; open: number }

/** Light and air for one look. Colours are relative to the sky picture's own brightness. */
export interface AirLook {
  sky: string; /** where the sun stands seen along the first part of the road, radians (0 = straight ahead, positive = right); null = leave the sky picture as it is */ sunSide: number | null;
  skyGain: number; /** direct sunlight compared with the sky's own light on level ground */ sunGain: number; sun: [number, number, number]; sunElevation?: number; /** degrees; bigger = softer shadows */ sunSize: number;
  /** thickness at the reference height (per metre), how fast it thins with height, haze everywhere */
  fog: { density: number; falloff: number; haze: number; tint: [number, number, number]; extinction: [number, number, number]; g: number; sun: number; /** drifting banks 0..1 */ banks: number };
  wet: number; rain: number; snow: number; wind: number;
  exposure: number; /** how strongly the picture's brightness is evened out */ adapt: number;
  grade: { contrast: number; saturation: number; lift: [number, number, number]; gain: [number, number, number]; warmth: number };
  lamps: number;
  /** colour laid over the sky's picture */ tint?: [number, number, number]; /** how much of the distance from middle grey bright and dark surroundings keep (see Renderer.local) */ local?: [number, number];
  /** how bright the car's lamps are next to this sky */ lampPower?: number;
  /** northern lights: how strong */ aurora?: number; /** light from the sky that its picture does not hold (that of the northern lights), next to the light it does give */ glow?: [number, number, number];
}

const COMMON_HEAD = `
/** 0 on the lines of a crazed surface, growing towards the middle of each piece */
float crazed(vec2 p) { vec2 c = floor(p), f = p - c; float a = 9.0, b = 9.0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), o = g + hash22(c + g) - f; float l = dot(o, o); if (l < a) { b = a; a = l; } else if (l < b) b = l; } return sqrt(b) - sqrt(a); }
void groundRipples(inout vec2 rip, vec2 xz, float dist) {
  float t = uTime.x, k = 1.0 / (1.0 + dist * 0.06);
  rip += (vec2(vnoise(xz * 7.0 + vec2(t * 1.1, -t * 0.7)), vnoise(xz * 7.0 + vec2(-t * 0.8, t * 0.9) + 9.0)) - 0.5) * 0.030 * k * (0.4 + uWind.z);
  if (uWeather.y > 0.0) for (int i = 0; i < 3; i++) { // rings from raindrops
    vec2 p = xz * (3.1 + float(i) * 0.9) + float(i) * 3.7, c = floor(p); float h = hash21(c + float(i) * 13.0), life = fract(t * 1.35 + h * 7.0); vec2 o = c + 0.2 + 0.6 * hash22(c + floor(t * 1.35 + h * 7.0));
    vec2 q = p - o; float r = length(q), ring = r - life * 0.55; float a = exp(-ring * ring * 900.0) * (1.0 - life) * step(1.0 - uWeather.y, fract(h * 17.0)); rip += normalize(q + 1e-4) * a * sin(ring * 55.0) * 0.30 * k;
  }
}
`;

/** the land beside the road, the same for every kind of road */
const OFF_ROAD = `  float off = 1.0 - road, steep = smoothstep(0.80, 0.58, N.y + (n2 - 0.5) * 0.2), bone = rocky * 1.15 + steep * 0.9, ragged = (n2 - 0.5) * 0.85 + (vnoise(xz * 0.83 + 5.0) - 0.5) * 0.55, rk = smoothstep(0.34, 0.88, bone + ragged * smoothstep(0.02, 0.35, bone)); // turf hangs over the edges and sits on the ledges
  #ifdef SNOWY
  rk *= smoothstep(3.5, 9.0, e + (n1 - 0.5) * 3.0); // what the plough threw up beside the road is snow through and through
  #endif
  w[6] = off * rk; float rest = off * (1.0 - rk), wood = smoothstep(0.20, 0.60, canopy + (n1 - 0.5) * 0.5), bare = 1.0 - smoothstep(0.10, 0.45, growth + (n2 - 0.5) * 0.4);
  float shoulder = off * (1.0 - smoothstep(0.1, 1.5, e + (n2 - 0.5) * 1.6)); w[1] += shoulder * 0.55; rest *= 1.0 - shoulder * 0.5;
  float moss = smoothstep(0.42, 0.62, n1 * 0.55 + n3 * 0.45);
  w[4] = rest * wood * (1.0 - moss * 0.8); w[5] = rest * wood * moss * 0.9 + rest * (1.0 - wood) * 0.12; float open = rest * (1.0 - wood);
  float near = 1.0 - smoothstep(5.0, 22.0, e + n3 * 10.0); w[3] = open * mix(0.35, 1.0, near) * (1.0 - bare * 0.7); w[7] = open * (1.0 - near * 0.8); w[4] += open * bare * 0.5;
  #ifdef DRY
  float earth = smoothstep(0.50, 0.66, n1 * 0.45 + n3 * 0.35 + n2 * 0.20); w[5] += open * earth * 0.9; w[4] += open * smoothstep(0.56, 0.72, n3 * 0.5 + n2 * 0.5) * 0.7; w[7] *= 1.0 - earth * 0.8; w[3] *= 1.0 - earth * 0.6;
  #endif
  puddle = (wetMask - 0.75) * 4.0; // the generator puts the shoreline at 0.75; 1 = six centimetres deep or more
`;

/** gravel or dirt road through woods or open land. Layers: 0 road, 1 loose stones, 2 wet mud, 3 grass, 4 forest floor, 5 moss or leaves, 6 rock, 7 open land */
const LOOSE_ROAD = `${COMMON_HEAD}
void groundWeights(inout float w[LAYERS], inout float puddle, float d, float e, float wetMask, float canopy, float rocky, float growth, vec3 N, vec2 xz, float n1, float n2, float n3) {
  float a = abs(d), edge = e + (n2 - 0.5) * 1.1 + (n1 - 0.5) * 0.5, road = d > 99.0 || d < -99.0 ? 0.0 : 1.0 - smoothstep(-0.30, 0.45, edge);
  // stones gather along the edges and here and there on the crown, never with a clean border: the wheel tracks between them are packed hard
  float grain = vnoise(xz * 6.3) - 0.5, ridge = 1.0 - smoothstep(0.0, 0.75, a + (n2 - 0.5) * 0.5 + grain * 0.35), side = smoothstep(-1.9, 0.1, edge + (n1 - 0.5) + grain * 0.6), patchy = smoothstep(0.48, 0.86, n1 * 0.55 + n2 * 0.45 + grain * 0.12);
  float loose = saturate(ridge * mix(0.06, 0.5, smoothstep(0.34, 0.68, n3)) + side * 0.9 + patchy * 0.55 + 0.10 + grain * 0.25), mud = smoothstep(0.25, 0.80, wetMask + (n2 - 0.5) * 0.35 + grain * 0.2);
  w[2] = road * mud; w[1] = road * loose * (1.0 - mud * 0.75); w[0] = road * (1.0 - loose) * (1.0 - mud * 0.85);
${OFF_ROAD}}
#define PAINT
void groundPaint(inout vec3 c, inout float r, float d, float e, vec3 world, vec3 N, float n1, float n2, float n3, float dist) {
  if (abs(d) > 99.0 || e > 0.3) {
    float far = smoothstep(12.0, 90.0, dist), swell = vnoise(world.xz * 0.017 + 4.0) * 0.45 + fbm2(world.xz * 0.11) * 0.55;
    #ifdef DRY
    // bare hills: beds of pale and dark earth lie one on the other and show wherever the slope cuts them; rills run down; dark scrub keeps to the hollows
    float slope = smoothstep(0.985, 0.86, N.y), y = world.y + (vnoise(world.xz * 0.013) - 0.5) * 18.0 + (n1 - 0.5) * 1.6, bed = vnoise(vec2(y * 0.42, 3.0)) * 0.6 + vnoise(vec2(y * 1.5, 8.0)) * 0.4;
    c = mix(c, c * mix(vec3(0.60, 0.52, 0.47), vec3(1.34, 1.24, 1.10), smoothstep(0.30, 0.70, bed)), slope * mix(0.35, 0.85, far)); c *= mix(vec3(0.84, 0.80, 0.76), vec3(1.10, 1.08, 1.04), smoothstep(0.28, 0.72, swell));
    vec2 down = normalize(N.xz + 1e-4), q = vec2(dot(world.xz, vec2(-down.y, down.x)) * 0.13, dot(world.xz, down) * 0.022); c *= 1.0 - 0.34 * far * slope * smoothstep(0.52, 0.80, fbm2(q + 7.0));
    float scrub = fbm2(world.xz * 0.29 + 3.0) * 0.55 + swell * 0.45; c = mix(c, vec3(0.088, 0.078, 0.036), 0.72 * far * smoothstep(0.50, 0.62, scrub) * smoothstep(0.62, 0.85, N.y));
    #elif !defined(SNOWY)
    c *= mix(vec3(1.0), mix(vec3(0.76, 0.84, 0.72), vec3(1.16, 1.06, 0.92), smoothstep(0.28, 0.72, swell)), mix(0.4, 1.0, far));
    // from afar the taller tufts and low bushes are no more than darker spots
    c = mix(c, c * vec3(0.44, 0.47, 0.36), 0.70 * far * smoothstep(0.50, 0.66, fbm2(world.xz * vec2(0.47, 0.61) + 3.0) * 0.6 + swell * 0.4) * smoothstep(0.60, 0.80, N.y));
    #endif
    return;
  }
  // the lines where everybody drives: pressed flat, darker, damper
  float wander = (n3 - 0.5) * 1.5, grain = vnoise(world.xz * 4.1) - 0.5, a = abs(d - wander), track = exp(-pow((a - 0.80 + grain * 0.10) / 0.27, 2.0)) * smoothstep(0.30, 0.52, n2 * 0.4 + n3 * 0.6 + 0.12);
  c *= 1.0 - TRACK * track; r *= 1.0 - 0.22 * track;
}
`;

/** old mountain tarmac: broken edges, leaves and grit blown to the sides, tar seams, worn white lines; snow on the peaks behind (uMisc3.y = where it starts) */
const TARMAC_ROAD = `${COMMON_HEAD}
void groundWeights(inout float w[LAYERS], inout float puddle, float d, float e, float wetMask, float canopy, float rocky, float growth, vec3 N, vec2 xz, float n1, float n2, float n3) {
  float grain = vnoise(xz * 6.3) - 0.5, edge = e + (n2 - 0.5) * 0.30 + grain * 0.12, road = d > 99.0 || d < -99.0 ? 0.0 : 1.0 - smoothstep(-0.10, 0.06, edge);
  float side = smoothstep(-0.95, 0.05, e + (n1 - 0.5) * 1.5 + (n2 - 0.5) * 0.9 + grain * 0.4), litter = smoothstep(0.60, 0.78, n2 * 0.7 + n1 * 0.3) * 0.35;
  w[1] = road * max(side * 0.95, litter); w[0] = road * (1.0 - w[1]);
${OFF_ROAD}}
#define PAINT
void groundPaint(inout vec3 c, inout float r, float d, float e, vec3 world, vec3 N, float n1, float n2, float n3, float dist) {
  if (abs(d) < 99.0 && e < 0.2) {
    vec2 xz = world.xz; float px = fwidth(e) + 0.004, worn = vnoise(xz * 11.0) * 0.55 + n2 * 0.45;
    float track = exp(-pow((abs(d) - 0.95) / 0.42, 2.0)); c *= 1.0 - 0.16 * track; r *= 1.0 - 0.10 * track; // polished where the wheels run
    // where the two halves were laid: a joint that wanders a little, sealed with tar here and there; fine crazing where the ground below has given way
    float mid = abs(d - 0.05 + (vnoise(xz * 0.33) - 0.5) * 0.16 + (vnoise(xz * 2.3) - 0.5) * 0.03), wm = fwidth(mid), joint = (1.0 - smoothstep(0.012, 0.016 + wm, mid)) * min(1.0, 0.018 / max(wm, 0.003)) * smoothstep(0.36, 0.60, n3 * 0.55 + n1 * 0.45);
    float tired = smoothstep(0.55, 0.72, n1 * 0.55 + n2 * 0.45) * (1.0 - smoothstep(8.0, 26.0, dist)); if (tired > 0.01) tired *= 1.0 - smoothstep(0.010, 0.050 + dist * 0.003, crazed(xz * 2.9 + (vec2(n2, worn) - 0.5) * 0.7));
    c *= 1.0 - 0.5 * max(joint, 0.7 * tired); r = mix(r, 0.34, joint * 0.7);
    float line = (1.0 - smoothstep(0.055 - px * 0.5, 0.055 + px, abs(e + 0.42))) * min(1.0, 0.11 / (px * 1.5)); line *= smoothstep(0.30, 0.56, worn); c = mix(c, vec3(0.62, 0.61, 0.57), line * 0.86); r = mix(r, 0.45, line);
  }
  else { // mountain pasture: hollows darker and greener, ribs bleached, low juniper and heather in patches
    vec2 xz = world.xz; float far = smoothstep(6.0, 40.0, dist), swell = vnoise(xz * 0.017 + 4.0), fold = fbm2(xz * 0.11), tuft = fbm2(xz * 0.57 + 3.0), flat_ = smoothstep(0.62, 0.80, N.y); c *= mix(vec3(0.70, 0.86, 0.60), vec3(1.24, 1.12, 0.92), smoothstep(0.28, 0.72, swell * 0.45 + fold * 0.55));
    c = mix(c, c * vec3(0.42, 0.50, 0.36), 0.75 * far * smoothstep(0.52, 0.66, tuft * 0.55 + fold * 0.45) * smoothstep(0.55, 0.75, N.y));
    // paths trodden along the slope by cattle, one above the other: a worn edge, and shade under it
    float tilt = smoothstep(0.988, 0.94, N.y) * flat_, y = (world.y + (vnoise(xz * 0.16) - 0.5) * 0.9 + (n2 - 0.5) * 0.18) / 0.66, k = fract(y), path = tilt * (1.0 - smoothstep(0.25, 0.8, fwidth(world.y) / 0.66)) * smoothstep(0.36, 0.60, vnoise(xz * 0.07 + 11.0));
    c *= 1.0 + path * (0.28 * smoothstep(0.55, 0.80, k) * smoothstep(1.0, 0.92, k) - 0.42 * smoothstep(0.28, 0.05, k));
    // pale stones lying in the grass
    for (int i = 0; i < 2; i++) { float cell = i == 0 ? 2.3 : 0.9; vec2 q = xz / cell + float(i) * 5.3, id = floor(q), h = hash22(id + 17.0), v = fract(q) - 0.5 - (h - 0.5) * 0.62; if (hash21(id + 3.0) > (i == 0 ? 0.20 : 0.13)) continue;
      float size = 0.045 + 0.105 * h.y * h.y, px = length(fwidth(xz)) / cell, st = length(v * (0.8 + 0.5 * h.yx)) + (n2 - 0.5) * 0.05, on = (1.0 - smoothstep(size - px, size + px, st)) * (1.0 - smoothstep(0.7, 2.0, px / size)) * flat_;
      c = mix(c, vec3(0.34, 0.335, 0.31) * (0.70 + 0.55 * saturate(0.5 + dot(v, uSun.xz) / size * 0.5)) * (0.75 + 0.5 * tuft), on * 0.92); r = mix(r, 0.85, on); } }
  // on the peaks: snow in the hollows and on the shelves, dark rock on the ribs
  float crag = fbm2(world.xz * 0.019 + world.y * 0.011), high = smoothstep(uMisc3.y, uMisc3.y + 170.0, world.y + (n3 - 0.5) * 60.0 + (vnoise(world.xz * 0.0057) - 0.5) * 240.0), lies = smoothstep(0.50, 0.78, N.y + (crag - 0.5) * 0.60 + (n1 - 0.5) * 0.12), snow = high * lies; c *= 1.0 - 0.35 * high * (1.0 - lies); c = mix(c, vec3(0.80, 0.84, 0.90), snow); r = mix(r, 0.8, snow);
}
`;

const ground = (back: [number, number, number], open: number, layers: GroundLayer[], head: string, defines: Record<string, string | number> = {}): GroundLook => ({ layers, head, defines, back, open, tileSizes: new Float32Array(layers.flatMap(l => [1 / l.size, l.bump])) });

export const GROUNDS: Record<PlaceId, GroundLook> = {
  glen: ground([0.12, 0.115, 0.07], 0.45, [
    { name: 'gravel_wet_grey', size: 1.9, bump: 1.25, tint: [0.72, 0.80, 0.78] }, { name: 'gravel_loose', size: 1.7, bump: 1.2, tint: [0.92, 0.86, 0.74] }, { name: 'mud_track', size: 2.2, bump: 1, tint: [1.05, 1.0, 0.95] }, { name: 'grass_short_wet', size: 2.2, bump: 1.2, tint: [0.60, 0.66, 0.36] },
    { name: 'forest_floor_needles', size: 2.4, bump: 1.2 }, { name: 'moss', size: 1.8, bump: 1.2 }, { name: 'rock_moss', size: 3, bump: 1 }, { name: 'heath', size: 3, bump: 1.2, tint: [0.86, 0.70, 0.44] }], LOOSE_ROAD, { TRACK: '0.26' }),
  jarvi: ground([0.20, 0.165, 0.10], 0.5, [
    { name: 'gravel_pale', size: 2, bump: 1 }, { name: 'gravel_loose', size: 2.0, bump: 1, tint: [1.50, 1.30, 0.99] }, { name: 'mud_track', size: 2.2, bump: 1 }, { name: 'grass_short_wet', size: 2.2, bump: 1 },
    { name: 'forest_floor_needles', size: 2.4, bump: 1 }, { name: 'forest_floor_leaves', size: 2, bump: 1 }, { name: 'rock_grey', size: 4, bump: 1 }, { name: 'grass_dry', size: 2.4, bump: 1, tint: [0.90, 0.94, 0.60] }], LOOSE_ROAD, { TRACK: '0.30' }),
  fjell: ground([0.60, 0.64, 0.70], 0.6, [
    { name: 'snow_packed', size: 2.5, bump: 1 }, { name: 'snow_fresh', size: 2, bump: 1 }, { name: 'ice', size: 2.5, bump: 1 }, { name: 'snow_fresh', size: 2, bump: 1 },
    { name: 'snow_fresh', size: 2.3, bump: 1 }, { name: 'snow_fresh', size: 1.7, bump: 1 }, { name: 'rock_grey', size: 4, bump: 1 }, { name: 'snow_fresh', size: 2.6, bump: 1 }], LOOSE_ROAD, { SNOWY: 1, TRACK: '0.12', GROOVE: '0.045' }),
  col: ground([0.18, 0.175, 0.13], 0.7, [
    { name: 'asphalt_edge', size: 2.6, bump: 1.1, tint: [0.88, 0.88, 0.92] }, { name: 'asphalt_worn', size: 2.4, bump: 0.62, tint: [0.92, 1.0, 1.0] }, { name: 'asphalt_edge', size: 3, bump: 0.6 }, { name: 'grass_short_wet', size: 2.2, bump: 1, tint: [0.96, 1.08, 0.86] },
    { name: 'forest_floor_needles', size: 2.4, bump: 1 }, { name: 'scree', size: 3, bump: 1 }, { name: 'rock_grey', size: 4, bump: 1 }, { name: 'grass_dry', size: 2.4, bump: 1, tint: [0.80, 1.02, 0.62] }], TARMAC_ROAD, { TARMAC: 1 }),
  terra: ground([0.30, 0.17, 0.085], 0.85, [ // film turns bright red into salmon, so the earth is mixed a little towards orange
    { name: 'dirt_red', size: 2.4, bump: 1, tint: [0.80, 1.04, 0.72] }, { name: 'dirt_red_loose', size: 2.2, bump: 1, tint: [0.84, 1.06, 0.66] }, { name: 'dirt_red', size: 2.4, bump: 0.7, tint: [0.74, 0.96, 0.66] }, { name: 'grass_dry', size: 2.4, bump: 1, tint: [1.0, 0.92, 0.72] },
    { name: 'sand_red', size: 2.6, bump: 1, tint: [0.70, 0.90, 0.68] }, { name: 'dirt_red_loose', size: 2.0, bump: 1, tint: [0.68, 0.92, 0.64] }, { name: 'rock_red', size: 4, bump: 1, tint: [0.78, 0.95, 0.84] }, { name: 'grass_dry', size: 3.1, bump: 1, tint: [0.92, 0.82, 0.58] }], LOOSE_ROAD, { DRY: 1, TRACK: '0.20', SINK: '0.34' /* far trees sit lower: their thin stems cannot be seen from there, and the crowns would float like balloons */ }),
};

const grade = (contrast: number, saturation: number, warmth = 0, lift: [number, number, number] = [0, 0, 0], gain: [number, number, number] = [1, 1, 1]) => ({ contrast, saturation, warmth, lift, gain });
export const AIRS: Record<LookId, AirLook> = {
  glen_mist: { sky: 'glen_mist', sunSide: -0.9, skyGain: 1, sunGain: 0.55, sun: [1.05, 1, 0.9], sunSize: 9, fog: { density: 0.003, falloff: 0.022, haze: 0.0007, tint: [1, 1, 1], extinction: [0.96, 1, 1.05], g: 0.7, sun: 1, banks: 0.7 }, wet: 0.75, rain: 0, snow: 0, wind: 0.25, exposure: 1.65, adapt: 0.45, grade: grade(1.65, 1.06, 0.015), lamps: 0.4 },
  glen_rain: { sky: 'glen_mist', sunSide: 0.6, skyGain: 0.75, sunGain: 0, sun: [1, 1, 1], sunSize: 12, fog: { density: 0.004, falloff: 0.018, haze: 0.0012, tint: [1, 1, 1], extinction: [0.96, 1, 1.05], g: 0.6, sun: 0.5, banks: 0.6 }, wet: 1, rain: 0.8, snow: 0, wind: 0.55, exposure: 1.45, adapt: 0.45, grade: grade(1.6, 0.98, -0.01), lamps: 1 },
  glen_break: { sky: 'glen_break', sunSide: -1.25, skyGain: 0.85, sunGain: 4, sun: [1.32, 1, 0.6], sunElevation: 0.24, sunSize: 1.2, fog: { density: 0.0016, falloff: 0.02, haze: 0.0004, tint: [1, 1, 1], extinction: [0.93, 1, 1.08], g: 0.8, sun: 1.05, banks: 0.5 }, wet: 0.7, rain: 0, snow: 0, wind: 0.3, exposure: 1.15, adapt: 0.45, grade: grade(1.55, 1.2, 0.03), lamps: 0 },
  jarvi_evening: { sky: 'jarvi_evening', sunSide: 0.95, skyGain: 0.95, sunGain: 4, sun: [1.5, 0.98, 0.5], sunElevation: 0.19, sunSize: 0.8, fog: { density: 0.0012, falloff: 0.02, haze: 0.0003, tint: [1.08, 1, 0.86], extinction: [0.9, 1, 1.12], g: 0.78, sun: 1.25, banks: 0.25 }, wet: 0.05, rain: 0, snow: 0, wind: 0.2, exposure: 1.3, adapt: 0.4, grade: grade(1.42, 1.1, 0.05), lamps: 0 },
  jarvi_day: { sky: 'jarvi_day', sunSide: -1.3, skyGain: 1.1, sunGain: 3.2, sun: [1.08, 1, 0.88], sunSize: 0.6, fog: { density: 0.0009, falloff: 0.015, haze: 0.0002, tint: [1, 1, 1], extinction: [0.88, 1, 1.15], g: 0.72, sun: 1, banks: 0.1 }, wet: 0.05, rain: 0, snow: 0, wind: 0.35, exposure: 1.42, adapt: 0.4, grade: grade(1.38, 1.22, 0.01), lamps: 0 },
  fjell_dusk: { sky: 'fjell_dusk', sunSide: 0.4, skyGain: 1, sunGain: 0, sun: [1, 1, 1], sunSize: 6, fog: { density: 0.0012, falloff: 0.02, haze: 0.0004, tint: [1, 1, 1], extinction: [1, 1, 1], g: 0.6, sun: 0, banks: 0.2 }, wet: 0, rain: 0, snow: 0.35, wind: 0.25, exposure: 1.4, adapt: 0.5, grade: grade(1.45, 1.06, -0.02), lamps: 1, lampPower: 8, aurora: 0.22, tint: [0.90, 0.98, 1.12], local: [0.55, 0.75] },
  fjell_night: { sky: 'fjell_night', sunSide: 0.4, skyGain: 1, sunGain: 0, sun: [1, 1, 1], sunSize: 6, fog: { density: 0.0018, falloff: 0.02, haze: 0.0005, tint: [1, 1, 1], extinction: [1, 1, 1], g: 0.6, sun: 0, banks: 0.2 }, wet: 0, rain: 0, snow: 0.6, wind: 0.3, exposure: 1.5, adapt: 0.5, grade: grade(1.5, 1.04, -0.02), lamps: 1, lampPower: 6, aurora: 1, glow: [0.30, 0.85, 0.70], tint: [0.50, 0.80, 1.45], local: [0.55, 0.85] },
  col_storm: { sky: 'col_storm', sunSide: 0.6, skyGain: 1, sunGain: 0, sun: [1, 1, 1], sunSize: 10, fog: { density: 0.0022, falloff: 0.006, haze: 0.0006, tint: [1, 1, 1], extinction: [0.97, 1, 1.04], g: 0.6, sun: 0.3, banks: 0.5 }, wet: 1, rain: 1, snow: 0, wind: 0.7, exposure: 1.4, adapt: 0.45, grade: grade(1.6, 0.95, -0.02), lamps: 1 },
  col_clear: { sky: 'col_clear', sunSide: -0.9, skyGain: 1, sunGain: 2.6, sun: [1.1, 1, 0.85], sunSize: 0.8, fog: { density: 0.0009, falloff: 0.01, haze: 0.00013, tint: [0.92, 1, 1.1], extinction: [0.86, 1, 1.18], g: 0.75, sun: 0.7, banks: 0.4 }, wet: 0.85, rain: 0, snow: 0, wind: 0.3, exposure: 1.3, adapt: 0.4, grade: grade(1.48, 1.06, 0.01), lamps: 0 },
  terra_low: { sky: 'terra_low', sunSide: -0.95, skyGain: 1, sunGain: 3.4, sun: [1.36, 0.96, 0.58], sunSize: 0.7, tint: [1.24, 0.97, 0.93], fog: { density: 0.0011, falloff: 0.015, haze: 0.0004, tint: [1, 0.97, 0.92], extinction: [0.9, 1, 1.12], g: 0.76, sun: 1.1, banks: 0 }, wet: 0, rain: 0, snow: 0, wind: 0.35, exposure: 1.25, adapt: 0.4, grade: grade(1.45, 1.06, 0.04), lamps: 0 },
  terra_noon: { sky: 'terra_noon', sunSide: 1.3, skyGain: 1.35, sunGain: 3.6, sun: [1.08, 1, 0.86], sunSize: 0.55, fog: { density: 0.0004, falloff: 0.012, haze: 0.00018, tint: [0.94, 0.98, 1.02], extinction: [0.9, 1, 1.12], g: 0.7, sun: 0.75, banks: 0 }, wet: 0, rain: 0, snow: 0, wind: 0.3, exposure: 1.3, adapt: 0.4, grade: grade(1.42, 1.04, 0.02), lamps: 0 },
};
