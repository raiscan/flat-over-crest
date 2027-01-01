import { BOX, GATE, LINES, MID, RUN_OFF, SLABS, WALL } from '../../shared/strip.ts';
import { COMMON_HEAD, OFF_ROAD, grade, ground } from '../roads.ts';
import { Strip } from '../strip.ts';
import { SEEN, layCircuit } from './circuit.ts';
import type { LaterLook } from './index.ts';
import { island } from './island.ts';
import { lava } from './lava.ts';

const n = (x: number) => x.toFixed(3), END = LINES[2] + RUN_OFF - 60;
/** metres between the wet patch and the end of the pale concrete the cars leave from */
const PAD = 104;

/** An airfield seen from above: everything here goes by metres right of the centre line (x) and metres past the start (s).
 * Layers: 0 the lanes, 1 old runway, 2 gravel to stop in, 3 mown grass, 4 and 5 what lies under the trees, 6 rock, 7 long grass */
const FIELD = `${COMMON_HEAD}
float slabAt(vec2 p) { float m = -1e9; ${SLABS.map(b => `m = max(m, min(min(p.x - ${n(b[0])}, ${n(b[1])} - p.x), min(p.y - ${n(b[2])}, ${n(b[3])} - p.y)));`).join(' ')} return m; }
/** how much of a pixel w metres wide lies on a line of half width h, v metres away */
float stripe(float v, float h, float w) { return clamp((h - abs(v)) / w + 0.5, 0.0, 1.0) * min(1.0, 2.0 * h / w); }
float lanesAt(vec2 p) { return step(abs(p.x - ${n(MID)}), ${n(WALL + .28)}) * step(${n(GATE - 16)}, p.y) * step(p.y, ${n(END)}); }

/** somebody has emptied a bucket or two here: warm tyres need water first. 0 dry, half: damp, 1: it stands there */
float wetAt(vec2 p, float n1, float n2) {
  return smoothstep(${n(BOX[0] - 3)}, ${n(BOX[0] + 1.6)}, p.y + (n2 - 0.5) * 2.4) * smoothstep(${n(BOX[1] + 3.4)}, ${n(BOX[1] - 1.2)}, p.y + (n1 - 0.5) * 3.0) * smoothstep(3.1, 1.3, abs(abs(p.x - ${n(MID)}) - ${n(MID)}) + (n2 - 0.5) * 1.1);
}
void groundWeights(inout float w[LAYERS], inout float puddle, float d, float e, float wetMask, float canopy, float rocky, float growth, vec3 N, vec2 xz, float n1, float n2, float n3) {
  vec2 p = vec2(xz.x, -xz.y); float grain = vnoise(xz * 6.3) - 0.5, lanes = lanesAt(p);
  // the grass eats its way in from the edges
  e = -slabAt(p) + (n2 - 0.5) * 1.5 + (n1 - 0.5) * 1.9 + grain * 0.6;
  float bed = smoothstep(0.4, -0.2, max(abs(p.x - ${n(MID)}) - 11.0, max(${n(END)} - p.y, p.y - ${n(END + 96)})) + (n2 - 0.5) * 0.7) * (1.0 - lanes), road = max(max(lanes, bed), smoothstep(0.35, -0.25, e));
  w[0] = lanes; w[2] = bed; w[1] = road * (1.0 - lanes) * (1.0 - bed); if (road > 0.5) e = min(e, 0.0);
${OFF_ROAD}
  puddle = mix(-4.0, 0.34, smoothstep(0.58, 0.66, lanes * wetAt(p, n1, n2)));
}
#define PAINT
/** fields on the hills behind, each with its own green, and the hedges between them */
vec4 fields(vec2 p) {
  vec2 c = floor(p), f = p - c, best = vec2(0.0); float a = 9.0, b = 9.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), o = g + 0.12 + 0.76 * hash22(c + g) - f; float l = max(abs(o.x), abs(o.y) * 1.3) + 0.22 * length(o); if (l < a) { b = a; a = l; best = c + g; } else if (l < b) b = l; }
  float h = hash21(best + 7.0); vec3 tone = h < 0.42 ? vec3(0.80, 0.98, 0.72) : h < 0.66 ? vec3(1.32, 1.14, 0.70) : h < 0.84 ? vec3(0.60, 0.80, 0.56) : vec3(1.12, 0.84, 0.66);
  return vec4(tone, b - a);
}
void groundPaint(inout vec3 c, inout float r, float d, float e, vec3 world, vec3 N, float n1, float n2, float n3, float dist) {
  vec2 p = vec2(world.x, -world.z); float slab = slabAt(p), x = p.x - ${n(MID)}, s = p.y, wx = fwidth(x) + 0.003, ws = fwidth(s) + 0.003;
  if (slab < -1.7 && lanesAt(p) < 0.5) {
    if (s > ${n(END - 2)} && s < ${n(END + 98)} && abs(x) < 11.6) { c *= 0.9 + 0.22 * sin(s * 5.2 + n2 * 2.6) * (1.0 - smoothstep(0.1, 0.5, ws)); return; } // raked
    float far = smoothstep(12.0, 90.0, dist), swell = vnoise(world.xz * 0.017 + 4.0) * 0.45 + fbm2(world.xz * 0.11) * 0.55, out_ = max(abs(x) - 330.0, max(-s - 420.0, s - ${n(END + 330)}));
    c *= mix(vec3(1.0), mix(vec3(0.74, 0.86, 0.70), vec3(1.18, 1.08, 0.88), smoothstep(0.28, 0.72, swell)), mix(0.4, 1.0, far));
    if (out_ > 0.0) { vec4 f = fields(world.xz * 0.0062 + (n3 - 0.5) * 0.05); float hedge = smoothstep(0.052, 0.026, f.w + (n1 - 0.5) * 0.02); c *= mix(vec3(1.0), f.rgb, 0.85 * smoothstep(0.0, 60.0, out_)); c = mix(c, vec3(0.020, 0.030, 0.012) * (0.7 + 0.6 * n2), hedge * smoothstep(0.0, 60.0, out_)); }
    return;
  }
  float worn = vnoise(world.xz * 11.0) * 0.55 + n2 * 0.45;
  if (lanesAt(p) < 0.5) { // sixty years old: bays of six metres, tar in the joints, weeds in the tar, oil, and the last of the white paint
    vec2 bay = vec2(x - 23.0, s) / 6.0, j = (0.5 - abs(fract(bay) - 0.5)) * 6.0, wj = vec2(wx, ws); float tone = hash21(floor(bay) + 3.0);
    vec2 g = clamp((0.022 + 0.014 * n2 - j) / wj + 0.5, 0.0, 1.0) * min(vec2(1.0), 0.06 / wj); float joint = max(g.x, g.y), weeds = smoothstep(0.44, 0.62, n2 * 0.6 + n1 * 0.4) * smoothstep(0.16, 0.03, min(j.x, j.y) + (n2 - 0.5) * 0.12) * smoothstep(9.0, 0.0, slab) * (1.0 - smoothstep(0.05, 0.4, max(wx, ws)));
    c *= vec3(1.62, 1.56, 1.42) * (0.84 + 0.24 * tone) * (0.80 + 0.42 * vnoise(world.xz * 0.36 + 21.0)); c = mix(c, vec3(0.022, 0.021, 0.021), 0.86 * joint); c = mix(c, vec3(0.055, 0.072, 0.026) * (0.6 + n2), weeds);
    float oil = smoothstep(0.66, 0.80, vnoise(world.xz * 0.19 + 40.0) * 0.6 + n2 * 0.4); c *= 1.0 - 0.45 * oil; r = mix(r, 0.55, 0.5 * oil);
    float skid = smoothstep(0.62, 0.86, vnoise(vec2(x * 1.7 + 5.0, s * 0.014)) * 0.75 + 0.25 * vnoise(vec2(x * 9.0, s * 0.05))) * step(abs(x), 21.0); c *= 1.0 - 0.38 * skid;
    float side = stripe(abs(x) - 21.6, 0.45, wx) * step(-${n(150 + 120)}, s) * smoothstep(0.34, 0.60, worn); c = mix(c, vec3(0.56, 0.55, 0.51), side * 0.80); r = mix(r, 0.6, side);
    c *= 1.0 - 0.4 * smoothstep(1.0, 0.0, abs(x) - ${n(WALL)}) * step(${n(GATE)}, s); return; // what the wall sheds
  }
  // ---- the lanes. They have been resurfaced; the first hundred metres are concrete, so that the tyres find something to hold on to
  float ax = abs(x), lane = ax - ${n(MID)}, al = abs(lane), pad = smoothstep(${n(PAD + .02)}, ${n(PAD - .02)}, s) * smoothstep(${n(GATE - 14)}, ${n(GATE - 13.96)}, s);
  float cross_ = (0.5 - abs(fract(s / 5.2) - 0.5)) * 5.2, seam = max(stripe(cross_, 0.012, ws) * pad, stripe(al - 0.02 + (vnoise(vec2(s * 0.31, 3.0)) - 0.5) * 0.03, 0.010, wx) * (1.0 - pad) * 0.7);
  c = mix(c * vec3(0.66, 0.66, 0.69), c * vec3(1.86, 1.80, 1.66) * (0.9 + 0.2 * hash21(vec2(floor(s / 5.2), sign(x)))), pad); c *= 1.0 - 0.75 * seam;
  // rubber: two dark tracks in each lane, thick and shining where everybody spins their wheels, thinner the faster they go
  float laid = s < 0.0 ? 1.0 : 1.0 / (1.0 + s / 150.0), begins = smoothstep(${n(BOX[0] - 9)}, ${n(BOX[0] + 1)}, s + (n1 - 0.5) * 7.0), fine = vnoise(vec2(x * 34.0, s * 0.8)), streak = vnoise(vec2(x * 8.0 + 3.0, s * 0.10)) * 0.62 + mix(0.5, fine, 1.0 - smoothstep(0.01, 0.05, wx)) * 0.38;
  float tyre = exp(-sq((al - 0.78) / 0.30)), band = smoothstep(2.35, 1.05, al), rubber = saturate(begins * laid * (0.34 * band + 0.95 * tyre) + begins * (streak - 0.52) * (0.9 * laid + 0.22) * smoothstep(2.7, 1.3, al)) * smoothstep(0.02, 0.10, begins);
  c = mix(c, vec3(0.0135, 0.0135, 0.0150) * (0.75 + 0.6 * streak), rubber * 0.95); r = mix(r, 0.17 + 0.20 * (1.0 - streak) + 0.12 * (1.0 - laid), saturate(rubber * 1.25));
  float damp = smoothstep(0.16, 0.34, wetAt(p, n1, n2)); c *= 1.0 - 0.52 * damp; r = mix(r, r * 0.45, damp);
  // paint
  float white = max(stripe(x, 0.075, wx), stripe(ax - 7.42, 0.06, wx)) * step(${n(GATE - 14)}, s) * (0.55 + 0.45 * smoothstep(0.22, 0.44, worn));
  white = max(white, stripe(s - 0.16, 0.16, ws) * step(ax, 7.36) * (0.80 + 0.20 * worn));
  float tick = 0.0; ${[18.288, 100.584, 201.168, 304.8, 603.504, 1005.84, 1207.008].map(m => `tick = max(tick, stripe(s - ${n(m)}, 0.07, ws));`).join(' ')} white = max(white, tick * (step(ax, 0.62) + step(6.5, ax) * step(ax, 7.36)));
  c = mix(c, vec3(0.70, 0.69, 0.65) * (1.0 - 0.60 * rubber), white); r = mix(r, 0.42, white * 0.8);
  // the lines one races to
  float over = 1e9; ${LINES.map(m => `if (abs(s - ${n(m + 1.2)}) < 3.0) over = s - ${n(m)};`).join(' ')}
  if (over < 1e8 && ax < 7.36) { vec2 q = vec2(x, over) / 0.6; float on = stripe(over - 1.2, 1.2, ws), check = mod(floor(q.x) + floor(q.y), 2.0), blur = smoothstep(0.35, 1.1, max(wx, ws) / 0.6); vec3 tile = mix(mix(vec3(0.016), vec3(0.74, 0.73, 0.70), check), vec3(0.36), blur); c = mix(c, tile * (0.86 + 0.24 * worn), on * 0.96); r = mix(r, 0.40, on); }
}
`;

const day = island.ground.layers, dusk = lava.airs.lava_dusk!;
/** Straight Face: an old airfield just after sunset, and every lamp there is has been switched on */
export const strip: LaterLook = {
  ...island,
  ground: { ...ground([0.09, 0.10, 0.06], 0.95, [
    { name: 'coast_tarmac', size: 4, bump: 1, road: true }, { name: 'asphalt_edge', size: 3.4, bump: 1.1, road: true }, { name: 'gravel_pale', size: 1.9, bump: 1.4, road: true }, { ...day[3]!, tint: [0.78, 1.02, 0.58] },
    day[4]!, day[5]!, day[6]!, { name: 'grass_dry', size: 2.6, bump: 1, tint: [0.70, 0.86, 0.46] }], FIELD, { TARMAC: 1, SMOOTH: 1 }) },
  airs: { strip_dusk: { ...dusk, sunSide: 0.55, exposure: 1.5, tint: [1.06, 0.98, 1.0], fog: { ...dusk.fog, density: 0.00045, haze: 0.00009, banks: 0.35 }, wet: 0, grade: grade(1.5, 1.2, 0.02), motes: 0, masts: [1.74, 1.58, 1.32] } },
  herds: [], birds: { loop: ['crow', 1.4, 5] }, extras: r => [new Strip(r)], sight: undefined,
  things: { models: 'island', also: 'rallycross', reach: { ...SEEN, stand: 1600 } },
  lay: layCircuit,
};
