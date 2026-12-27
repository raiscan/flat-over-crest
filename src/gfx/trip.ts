import { CAR_SPEC, type CarId } from '../contracts.ts';

type Rgb = readonly [number, number, number];
/** kilometres since the start, kilometres to the finish, minutes and seconds on the road, kilometres since breakfast, kilometres since the car was new */
type Says = 'way' | 'left' | 'time' | 'day' | 'life';
interface Row { says: Says; /** left, top, width, height on the picture of 1024 x 1024 */ at: readonly [number, number, number, number]; ink: Rgb }
export interface Trip { figures: 4 | 5; rows: readonly [Row, Row]; /** bars that are not lit, and what lies behind them */ off: Rgb; back: Rgb;
  /** no bars but drums, the last one for tenths: where on the picture their ten figures lie in two rows of five, white on black, each in a field of 50 x 62 */ drums?: readonly [number, number] }

const RED: Rgb = [255, 66, 34], AMBER: Rgb = [255, 176, 58], LCD: Rgb = [22, 30, 20], TIME: Rgb = [250, 96, 44];
const RALLY: Trip = { figures: 5, rows: [{ says: 'way', at: [538, 548, 330, 66], ink: RED }, { says: 'left', at: [538, 656, 330, 66], ink: RED }], off: [44, 13, 11], back: [16, 6, 7] };
const CLOCK: Trip = { figures: 4, rows: [{ says: 'way', at: [652, 532, 346.67, 96.67], ink: [250, 190, 60] }, { says: 'time', at: [652, 658.67, 346.67, 90], ink: TIME }], off: [38, 28, 16], back: [12, 12, 12] };
const corner = (way: Rgb, time: Rgb, off: Rgb, back: Rgb): Trip => ({ figures: 4, rows: [{ says: 'way', at: [843, 15, 167.5, 52.5], ink: way }, { says: 'time', at: [843, 92.5, 167.5, 52.5], ink: time }], off, back });
// The new cards leave the centre of the sheet for the maker's enamel.
const drums: Trip = { ...RALLY, drums: [512, 388], rows: [
  { says: 'life', at: [23, 676, 284, 86], ink: [238, 232, 214] },
  { says: 'way', at: [23, 788, 284, 86], ink: [238, 232, 214] },
] };
const counters = (ink: Rgb): Trip => ({ ...RALLY, off: [22, 42, 45], back: [8, 20, 27],
  rows: [{ says: 'way', at: [23, 676, 284, 78], ink }, { says: 'left', at: [23, 788, 284, 78], ink }] });
/**
 * The small displays beside the steering wheel count along. A car's picture of its dials (tex/dash_col) has painted figures there; the shader draws the right ones over them, bar by bar, where
 * `segments` in art/cockpit/paint.py put them. The Trophée has drums, and they roll. A car without an entry has nothing of the kind.
 */
export const TRIPS: Partial<Record<CarId, Trip>> = {
  snowbun: drums, bousculade: drums, tentpeg: counters([255, 200, 91]), quickmarch: counters([108, 245, 227]),
  knucklebone: drums,
  brolly: drums,
  hedgefund: counters([255, 195, 91]),
  halfstep: counters([126, 251, 210]),
  dressrehearsal: counters([165, 218, 255]),
  chaperone: drums,
  blur: counters([255, 188, 39]),
  passe: counters([255, 90, 67]),
  curvy: counters([195, 246, 201]),
  treeline: counters([255, 186, 70]),
  boxroom: drums,
  luggage: drums,
  shortcrust: counters([255, 173, 99]),
  rattlebag: counters([200, 247, 255]),
  givre: drums,
  sbuffo: counters([255, 205, 84]),
  highc: counters([255, 145, 43]),
  pietrisco: counters([193, 255, 105]),
  soprabito: drums,
  cattlegrid: counters([209, 245, 116]),
  foldaway: counters([255, 112, 69]),
  feedbag: drums,
  vesper: RALLY, fubuki: RALLY, oni: RALLY, bock: RALLY, dado: RALLY, citizen: CLOCK, teatime: CLOCK,
  tarn: { figures: 5, rows: [{ says: 'way', at: [662, 542, 270, 78], ink: LCD }, { says: 'left', at: [726, 634, 206, 54], ink: LCD }], off: [118, 136, 92], back: [126, 145, 99] },
  dorata: { figures: 5, rows: [{ says: 'day', at: [398, 536, 340, 80], ink: AMBER }, { says: 'way', at: [398, 634, 340, 80], ink: AMBER }], off: [43, 32, 14], back: [27, 20, 9] },
  trophee: { figures: 5, rows: [{ says: 'life', at: [661, 538, 284, 86], ink: [238, 232, 214] }, { says: 'way', at: [661, 654, 284, 86], ink: [238, 232, 214] }], off: [0, 0, 0], back: [0, 0, 0], drums: [515, 386] },
  baram: corner([150, 208, 238], TIME, [18, 26, 36], [8, 12, 20]), twostep: corner([41, 199, 184], [255, 138, 60], [20, 25, 33], [7, 11, 19]),
};

/** what a row shows, as a whole number without its point: hundredths of a kilometre, or minutes and seconds. `s` since the start line and `long` to the finish in metres, `clock` in seconds */
export function tripSays(says: Says, figures: number, s: number, long: number, clock: number): number {
  const way = Math.max(0, s || 0), n = says === 'time' ? Math.floor(clock / 60) * 100 + Math.floor(clock % 60) : (says === 'left' ? Math.max(0, long - way) : says === 'day' ? way + 9280 : way) / 10;
  return Math.min(10 ** figures - 1, Math.floor(n));
}

/** how far the drums have turned: tenths of a kilometre and what lies between them, for a drum never clicks from one figure to the next */
export const tripRolls = (says: Says, figures: number, s: number, odometer?: number): number =>
  says === 'life' && odometer !== undefined ? odometer / 100 % 10 ** figures : Math.min(10 ** figures - 0.01, (Math.max(0, s || 0) + (says === 'life' ? 124800 : 0)) / 100);

const linear = (c: number) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** everything the shader needs that never changes: uTripAt and uTripInk, 2 and 4 times four numbers. `layer`: where the picture of the dials lies in the pile of the car's pictures */
export function tripPlaces(trip: Trip | undefined, layer: number): { at: Float32Array; ink: Float32Array } {
  const at = new Float32Array(8), ink = new Float32Array(16); if (!trip || layer < 0) return { at, ink };
  trip.rows.forEach((r, k) => { at.set([r.at[0] / 1024, r.at[1] / 1024, r.at[3] / 1024], k * 4); ink.set([...r.ink.map(linear), r.at[2] / trip.figures / r.at[3]], k * 4); });
  ink.set([...trip.off.map(linear), trip.figures], 8); ink.set([...trip.back.map(linear), layer], 12); if (trip.drums) ink.set([...trip.drums, 0, -trip.figures], 8); return { at, ink };
}

/** where the red of the rev counter begins on the picture, when that is not the car's limit */
const PAINTED: Partial<Record<CarId, number>> = { trophee: 7000, dorata: 8500, baram: 8000 };
/** middle of the rev counter on the picture, how large it is, and how far round it goes: `face` in art/cockpit/paint.py, upper left, three quarters round. The Baram has a screen */
const FACE = [192, 192, 192, 4.712389] as const, SCREEN = [254, 310, 236.6, 3.839724] as const;
/**
 * Some engines stop earlier than their rev counter says: real ones, and those of the career for grown-ups. From `limit` on the shader paints it red as well: the band and its marks are the painted ones,
 * turned back by whole thousands, and the figures change their colour. In thousands: from where, to where, end of the scale, with the layer of the picture; then the face. Nought: all is as it is painted.
 */
export function redPlaces(id: CarId, limit: number, top: number, layer: number): Float32Array<ArrayBuffer> {
  const to = PAINTED[id] ?? CAR_SPEC[id].limit, out = new Float32Array(8); if (layer < 0 || limit >= Math.min(to, CAR_SPEC[id].limit) || CAR_SPEC[id].electric) return out;
  out.set([limit / 1000, to / 1000, top / 1000, layer, ...(id === 'baram' ? SCREEN : FACE)]); return out;
}

export const TRIP_GLSL = `
uniform vec4 uRed[2]; /* redPlaces */
vec2 redAt(float v, float r) { float a = (v / uRed[0].z - 0.5) * uRed[1].w; return (uRed[1].xy + uRed[1].z * r * vec2(sin(a), -cos(a))) / 1024.0; }
vec3 reddened(vec2 uv, vec3 was, vec2 gx, vec2 gy) {
  vec4 R = uRed[0]; vec2 p = (uv * 1024.0 - uRed[1].xy) / uRed[1].z; float r = length(p); if (r < 0.5 || r > 0.99) return was;
  float v = (atan(p.x, -p.y) / uRed[1].w + 0.5) * R.z, from = R.x, L = R.w; if (abs(from - floor(from + 0.5)) < 0.01) from -= 0.03; /* the long mark there is red to both sides */
  if (r > 0.79) { if (v < from || v >= R.y) return was; float on = R.y + 1.0 > R.z ? 0.25 : 1.0, a = ceil((R.y - v) / on) * on / R.z * uRed[1].w, c = cos(a), s = sin(a); mat2 turn = mat2(c, s, -s, c); return textureGrad(uCols, vec3((uRed[1].xy + uRed[1].z * (turn * p)) / 1024.0, L), turn * gx, turn * gy).rgb; }
  float n = floor(v + 0.5); if (n < from || n >= R.y) return was;
  vec3 ink = textureLod(uCols, vec3(redAt(0.0, 0.88), L), 0.0).rgb, red = textureLod(uCols, vec3(redAt((R.y + R.z) * 0.5, 0.92), L), 0.0).rgb, ground = textureLod(uCols, vec3(redAt(0.5, 0.64), L), 0.0).rgb;
  float much = ground.r > 0.3 ? (ground.r - was.r) / (ground.r - ink.r) : (was.g - ground.g) / (ink.g - ground.g); return max(vec3(0.0), was + saturate(much) * (red - ink)); }
uniform vec4 uTripAt[2], uTripInk[4]; /* trip.ts. Two rows: left, top, height of their figures, what they say. Then their ink, with the width of a place in heights; bars that are off, with the number of figures; the ground, with the layer of the picture */
/** a bar with pointed ends from a to b at y; everything in heights of a figure */
float tripBar(vec2 q, float a, float b, float y, float px) { float v = abs(q.y - y), e = (b - a) * 0.5 - abs(q.x - (a + b) * 0.5); return saturate(min(0.0644 - v, (e - 0.0115 - v * 0.93) * 0.73) / px + 0.5); }
/** \`grain\` = how much of the picture one pixel covers */
vec3 tripped(vec2 uv, vec3 was, float grain) {
  for (int k = 0; k < 2; k++) {
    vec4 at = uTripAt[k], ink = uTripInk[k]; float n = uTripInk[2].w, g = ink.w, px = max(grain / at.z, 1e-4); vec2 P = (uv - at.xy) / at.z, p = vec2(P.x - 0.10 * (1.0 - P.y), P.y); if (P.y < -0.05 || P.y > 1.05 || P.x < 0.0 || P.x > g * n + 0.10) continue;
    float place = clamp(floor(p.x / g), 0.0, n - 1.0), X = g * 0.66 - 0.0575; vec2 q = vec2(p.x - g * (place + 0.10), p.y); int v = int(at.w + 0.5); for (int i = 1; i < 5; i++) if (float(i) <= n - 1.0 - place) v /= 10; v %= 10;
    int lit = v == 0 ? 63 : v == 1 ? 6 : v == 2 ? 91 : v == 3 ? 79 : v == 4 ? 102 : v == 5 ? 109 : v == 6 ? 125 : v == 7 ? 7 : v == 8 ? 127 : 111; /* top, upper right, lower right, bottom, lower left, upper left, middle */
    vec4 A = vec4(tripBar(q, 0.0575, X, 0.0575, px), tripBar(q.yx, 0.0575, 0.5, X, px), tripBar(q.yx, 0.5, 0.9425, X, px), tripBar(q, 0.0575, X, 0.9425, px)); vec3 B = vec3(tripBar(q.yx, 0.5, 0.9425, 0.0575, px), tripBar(q.yx, 0.0575, 0.5, 0.0575, px), tripBar(q, 0.0575, X, 0.5, px));
    vec4 onA = vec4(float(lit & 1), float((lit >> 1) & 1), float((lit >> 2) & 1), float((lit >> 3) & 1)); vec3 onB = vec3(float((lit >> 4) & 1), float((lit >> 5) & 1), float((lit >> 6) & 1));
    float thin = min(1.0, 0.129 / px), point = saturate((0.0713 - length(P - vec2(g * (n - 2.08), 0.9333))) / px + 0.5), on = max(dot(A, onA) + dot(B, onB), point), off = dot(A, 1.0 - onA) + dot(B, 1.0 - onB);
    was = mix(mix(uTripInk[3].rgb, uTripInk[2].rgb, min(1.0, off) * thin), ink.rgb, min(1.0, on) * thin); }
  return was; }
/** the same for drums: where one of them is, its ground shows (taken from beside the figure, so its round shade stays), and over it the figure that goes and the one that comes from below */
vec3 rolled(vec2 uv, vec3 was, float layer, vec2 gx, vec2 gy) {
  for (int k = 0; k < 2; k++) {
    vec4 at = uTripAt[k], ink = uTripInk[k]; vec2 p = (uv - at.xy) * 1024.0; float n = -uTripInk[2].w, h = at.z * 1024.0, g = ink.w * h, i = floor(p.x / g); vec2 q = vec2(p.x - (i + 0.5) * g, p.y - 0.5 * h); if (i < 0.0 || i >= n || abs(q.y) > 0.5 * h || abs(q.x) > 24.5) continue;
    float turn = pow(10.0, n - 1.0 - i), one = floor(at.w / turn + 1e-4), roll = saturate(at.w - one * turn - turn + 1.0), lit = 0.0; /* a drum moves with the last tenth of the one to its right */
    for (int j = 0; j < 2; j++) { float v = mod(one + float(j), 10.0), y = q.y + (roll - float(j)) * 66.0; /* at rest the next one is just out of sight */ if (abs(y) < 30.0) lit += textureGrad(uCols, vec3((uTripInk[2].xy + vec2(25.0 + 50.0 * mod(v, 5.0) + q.x, 31.0 + 62.0 * floor(v * 0.2 + 0.01) + y)) / 1024.0, layer), gx, gy).r; }
    was = mix(textureGrad(uCols, vec3(at.x + (i * g + 3.0) / 1024.0, uv.y, layer), gx, gy).rgb, ink.rgb * (1.0 - 0.75 * pow(abs(q.y) * 2.0 / h, 2.4)), min(1.0, lit)); }
  return was; }`;
