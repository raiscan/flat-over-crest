/** What the grounds and lights of all places are made of. */
import type { CloudShade } from './sea/clouds.ts';

/** A ground has so many points along a side, on the graphics card (ground.ts) and on its way there (tools/lighter.ts): with a repeat of 1.7 to 4 m a finer one would be lost between the points of the screen, and it would weigh four times as much in both places. */
export const GROUND_POINTS = 1024;
/**
 * But not these: they lie right under the wheels, and with so few points photographs of a 4K screen would lose a twentieth to a quarter of their finest detail, most of it from the bumper. With as many as
 * stand here they lose nothing, or no more than a fiftieth from the bumper and less from the seat. The last two are wet and black gravel: between their stones it shows less.
 */
const FINER: Readonly<Record<string, number>> = { snow_packed: 2048, track_ochre: 2048, coast_tarmac: 2048, dirt_red: 2048, gravel_pale: 2048, gravel_loose: 2048, gravel_wet_grey: 1536, gravel_black: 1536 };
/** how many points along its side this ground may have */
export const pointsOf = (name: string): number => FINER[name] ?? GROUND_POINTS;
/** does a wheel run on this layer of a place? The first three are its road; others say so themselves */
export const underWheels = (l: GroundLayer, i: number): boolean => i < 3 || !!l.road;
export interface GroundLayer { name: string; /** metres per repeat */ size: number; /** strength of the bumps */ bump: number; /** brightness and colour trim */ tint?: [number, number, number]; /** it is not one of the first three, but the wheels run on it as well: what the build keeps of its picture depends on it (tools/fineness.ts) */ road?: true }
export interface GroundLook { /** snow begins so many metres above the highest piece of road; without it 120 */ snow?: number; /** the stone of the field walls, and how much of the common colour it covers */ walls?: readonly [number, number, number, number]; layers: GroundLayer[]; tileSizes: Float32Array; head: string; defines: Record<string, string | number>; /** the ground's average colour times the share of it that lies in the open: this much light comes back up */ back: [number, number, number]; open: number }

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
  /** northern lights: how strong, and how far they are turned round the sky, radians */ aurora?: number; auroraTurn?: number; /** a clear night without them: how bright its stars are */ stars?: number; /** light from the sky that its picture does not hold (that of the northern lights), next to the light it does give */ glow?: [number, number, number];
  /** a layer of cloud you can drive through, bottom and top in metres, the size of its billows and how much of it is broken */
  inversion?: [number, number, number, number];
  /** shadows of clouds that race over the land (see sea/clouds.ts) */ clouds?: CloudShade;
  /** what sunlight looks like after it has come through a blossom; the last number is 1 where trees bloom */ petal?: [number, number, number, number];
  /** motes of dust or pollen shining in the sun, 0..1 */ motes?: number; /** somebody has the lights on: how bright the windows of the houses are, against middle grey */ windows?: number;
  /** lamps on masts, the same everywhere: what falls on a square metre that faces them. The place lights what is solid itself (see strip.ts); this is for smoke and dust */ masts?: [number, number, number];
}

/** 0 on the lines of a crazed surface, growing towards the middle of each piece */
export const CRAZED = `float crazed(vec2 p) { vec2 c = floor(p), f = p - c; float a = 9.0, b = 9.0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), o = g + hash22(c + g) - f; float l = dot(o, o); if (l < a) { b = a; a = l; } else if (l < b) b = l; } return sqrt(b) - sqrt(a); }`;
export const COMMON_HEAD = `
${CRAZED}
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
export const OFF_ROAD = `  float off = 1.0 - road, steep = smoothstep(0.84, 0.54, N.y + (n2 - 0.5) * 0.2), bone = rocky * 1.15 + steep * 0.9, ragged = (n2 - 0.5) * 0.85 + (vnoise(xz * 0.83 + 5.0) - 0.5) * 0.55, rk = smoothstep(0.34, 0.88, bone + ragged * smoothstep(0.02, 0.35, bone)); // turf hangs over the edges and sits on the ledges
  #ifdef SNOWY
  rk *= smoothstep(3.5, 9.0, e + (n1 - 0.5) * 3.0); // what the plough threw up beside the road is snow through and through
  #endif
  float slid = 0.0;
  #ifdef DRY
  slid = rk * 0.8 * smoothstep(0.36, 0.60, n3 * 0.55 + n1 * 0.45); rk -= slid; w[5] += off * slid; // loose earth has slid over half of it
  #endif
  w[6] = off * rk; float rest = off * (1.0 - rk - slid), wood = smoothstep(0.20, 0.60, canopy + (n1 - 0.5) * 0.5), bare = 1.0 - smoothstep(0.10, 0.45, growth + (n2 - 0.5) * 0.4);
  float shoulder = off * (1.0 - smoothstep(0.1, 1.5, e + (n2 - 0.5) * 1.6)); w[1] += shoulder * 0.55; rest *= 1.0 - shoulder * 0.5;
  float moss = smoothstep(0.42, 0.62, n1 * 0.55 + n3 * 0.45);
  w[4] = rest * wood * (1.0 - moss * 0.8); w[5] = rest * wood * moss * 0.9 + rest * (1.0 - wood) * 0.12; float open = rest * (1.0 - wood);
  float near = 1.0 - smoothstep(5.0, 22.0, e + n3 * 10.0); w[3] = open * mix(0.35, 1.0, near) * (1.0 - bare * 0.7); w[7] = open * (1.0 - near * 0.8); w[4] += open * bare * 0.5;
  #ifdef DRY
  float earth = smoothstep(0.50, 0.66, n1 * 0.45 + n3 * 0.35 + n2 * 0.20); w[5] += open * earth * 0.9; w[4] += open * smoothstep(0.56, 0.72, n3 * 0.5 + n2 * 0.5) * 0.7; w[7] *= 1.0 - earth * 0.8; w[3] *= 1.0 - earth * 0.6;
  #endif
  #ifdef FROZEN
  float ice = smoothstep(0.93, 0.995, wetMask) * off, swept = smoothstep(0.35, 0.49, n1 * 0.45 + n3 * 0.40 + n2 * 0.15); for (int i = 0; i < LAYERS; i++) w[i] *= 1.0 - ice; w[2] += ice * swept; w[7] += ice * (1.0 - swept); puddle = -4.0; // the wind has swept it here and there, the rest lies under snow
  #else
  puddle = (wetMask - 0.75) * 4.0; // the generator puts the shoreline at 0.75; 1 = six centimetres deep or more
  #endif
`;

/** gravel or dirt road through woods or open land. Layers: 0 road, 1 loose stones, 2 wet mud, 3 grass, 4 forest floor, 5 moss or leaves, 6 rock, 7 open land */
export const LOOSE_ROAD = `${COMMON_HEAD}
void groundWeights(inout float w[LAYERS], inout float puddle, float d, float e, float wetMask, float canopy, float rocky, float growth, vec3 N, vec2 xz, float n1, float n2, float n3) {
  float grain = vnoise(xz * 6.3) - 0.5, a = abs(d), edge = e + (n2 - 0.5) * 0.55 + (n1 - 0.5) * 0.5 + grain * 0.35, road = d > 99.0 || d < -99.0 ? 0.0 : 1.0 - smoothstep(-0.55, 0.60, edge);
  // stones gather along the edges and here and there on the crown, never with a clean border: the wheel tracks between them are packed hard
  float ridge = 1.0 - smoothstep(0.0, 0.75, a + (n2 - 0.5) * 0.5 + grain * 0.35), side = smoothstep(-1.9, 0.1, edge + (n1 - 0.5) + grain * 0.6), patchy = smoothstep(0.48, 0.86, n1 * 0.55 + n2 * 0.45 + grain * 0.12);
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
export const TARMAC_ROAD = `${COMMON_HEAD}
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
      c = mix(c, vec3(0.34, 0.335, 0.31) * (1.0 - 0.55 * uWeather.x) * (0.70 + 0.55 * saturate(0.5 + dot(v, uSun.xz) / size * 0.5)) * (0.75 + 0.5 * tuft), on * 0.92); r = mix(r, 0.85, on); } }
  // on the peaks: snow in the hollows and on the shelves, dark rock on the ribs
  float crag = fbm2(world.xz * 0.019 + world.y * 0.011), high = smoothstep(uMisc3.y, uMisc3.y + 170.0, world.y + (n3 - 0.5) * 60.0 + (vnoise(world.xz * 0.0057) - 0.5) * 240.0), lies = smoothstep(0.50, 0.78, N.y + (crag - 0.5) * 0.60 + (n1 - 0.5) * 0.12), snow = high * lies; c *= 1.0 - 0.35 * high * (1.0 - lies); c = mix(c, vec3(0.80, 0.84, 0.90), snow); r = mix(r, 0.8, snow);
}
`;

export const ground = (back: [number, number, number], open: number, layers: GroundLayer[], head: string, defines: Record<string, string | number> = {}): GroundLook => ({ layers, head, defines, back, open, tileSizes: new Float32Array(layers.flatMap(l => [1 / l.size, l.bump])) });

export const grade = (contrast: number, saturation: number, warmth = 0, lift: [number, number, number] = [0, 0, 0], gain: [number, number, number] = [1, 1, 1]) => ({ contrast, saturation, warmth, lift, gain });
