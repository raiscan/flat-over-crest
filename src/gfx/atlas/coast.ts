/** The waterline, traced in pencil before the plaster went on. West to east in the long direction.
 * An enclosed outline within another cuts a lake. Everything else meets without a seam. */
import type { Point } from '../../shared/privateer/world.ts';

export const MAIN: Point[] = [
  [-5.35,-2.74], [-5.75,-3.43], [-5.13,-4.46], [-4.51,-4.16], [-4.5,-4.91], [-3.6,-4.44],
  [-2.62,-3.97], [-2.16,-3.44], [-2.33,-4.12], [-3.78,-5.19], [-3.32,-5.25], [-3.93,-5.77],
  [-3.34,-6.09], [-2.28,-5.86], [-1.67,-6.35], [-1.55,-5.36], [-0.84,-4.71], [-1.13,-5.31],
  [-0.87,-6.26], [0.32,-6.53], [0.19,-5.75], [1.32,-4.74], [0.96,-5.69], [1.78,-5.3],
  [2.55,-5.92], [3.19,-5.33], [4.29,-5.07], [4.58,-5.74], [5.7,-6.15], [7.52,-6.29],
  [6.2,-5.68], [6.7,-5.52], [5.61,-4.81], [5.79,-4.29], [6.71,-3.84], [6.38,-2.52],
  [5.86,-1.8], [4.6,-1.58], [4.22,-0.98], [4.72,-0.57], [5.58,-0.73], [5.27,0.38],
  [5.39,1.35], [4.59,1.92], [4.1,1.53], [4.14,0.87], [3.35,0.37], [3.89,1.99],
  [3.21,2.12], [3.82,2.88], [4.46,3.21], [3.93,3.77], [3.81,4.31], [3.26,4.46],
  [2.46,4.5], [2.63,5.48], [3.16,5.62], [3.68,6.19], [2.7,6.1], [2.18,5.74],
  [1.83,5.34], [1.76,4.68], [1.09,3.71], [1.56,3.1], [0.85,2.26], [0.21,2.66],
  [0.23,3.24], [-0.77,3.11], [-0.11,3.89], [-0.86,4.56], [-1.45,4.34], [-2.03,4.89],
  [-2.18,5.83], [-3.76,6.35], [-4.21,5.91], [-4.02,4.73], [-4.39,4.64], [-3.81,3.99],
  [-4.13,3.31], [-3.56,3.16], [-4.04,2.11], [-3.46,1.93], [-2.49,2.44], [-2.3,1.96],
  [-2.92,1.44], [-4.09,1.12], [-4.76,1.13], [-4.42,0.46], [-4.27,-0.29], [-4.53,-0.99],
  [-3.46,-1.65], [-4.75,-1.28], [-5.48,-1.79], [-4.6,-1.91], [-4.39,-2.44], [-4.92,-2.46],
];
export const OUTLINES: Point[][] = [
  // Eldvik and the broken headlands of Carrick
  [[-8.76,-4.35],[-8.39,-4.97],[-8.6,-5.64],[-7.67,-5.95],[-7.23,-5.7],[-6.79,-6.1],[-6.41,-5.55],[-6,-5.32],[-6.23,-4.45],[-6.02,-4.12],[-6.57,-3.63],[-7.59,-3.4],[-7.32,-3.93],[-8.23,-3.69],[-7.93,-4.27]],
  [[-8.81,-.64],[-8.26,-1.53],[-8.5,-2.24],[-7.78,-1.88],[-7.56,-2.71],[-6.84,-2.29],[-7.33,-1.47],[-6.61,-1.84],[-6.03,-1.62],[-6.21,-1],[-5.46,-.73],[-5.86,-.16],[-6.72,-.08],[-6.02,.56],[-6.73,.9],[-7.29,.58],[-7.94,1.21],[-7.93,.38],[-8.53,.24],[-8.07,-.58]],
  // Tarrick in the narrows
  [[-7.29,2.45],[-6.99,1.47],[-6.09,1.16],[-5.68,.57],[-5.21,1.23],[-5.04,2.08],[-5.35,2.55],[-5.1,3.2],[-5.7,3.78],[-6.34,3.67],[-7,4.28],[-6.85,3.46],[-7.53,3.03]],
  // The long curve of Hanamori
  [[5.68,1.66],[5.97,.89],[6.52,.12],[6.05,-.32],[6.29,-1.23],[6.89,-1.4],[7.28,-2.04],[7.73,-2.5],[7.67,-1.84],[8.04,-1.35],[8.13,-.36],[7.88,.37],[7.4,1.09],[6.94,1.06],[6.24,1.65]],
  [[7.54,-2.91],[7.85,-3.59],[7.69,-4.01],[8.11,-4.66],[8.36,-3.89],[8.61,-3.73],[8.35,-3.16],[8.01,-3.32]],
  [[7.19,-5.75],[7.63,-5.4],[7.96,-4.86],[7.45,-4.87],[7.01,-5.18]],
  [[8.54,-2.98],[8.96,-2.62],[8.69,-1.95],[8.31,-2.37]],
  [[4.89,2.48],[5.26,1.81],[5.66,2.01],[6.13,1.91],[5.69,2.42],[5.13,2.74]],
  [[4.16,2.7],[4.64,2.5],[4.5,2.93],[4.17,3.15],[3.99,2.97]],
  // Thirsty Downs, from the red cliffs to the hook of land east of the salt pan
  [[4.39,4.12],[5.32,3.76],[5.59,3.03],[6.11,3.25],[6.87,2.27],[7.37,2.02],[8.17,1.55],[8.77,1.71],[8.02,2.21],[7.95,2.9],[8.51,3.04],[8.84,3.68],[8.18,3.74],[8.53,4.35],[7.48,4.17],[7.82,4.92],[7.35,5.38],[6.69,5.3],[6.17,5.75],[6.37,6.29],[5.6,6.13],[5.05,5.36],[5.29,4.77],[4.79,4.83]],
  // The loch and the finger lakes
  [[-4.03,-3.95],[-3.27,-3.52],[-3.14,-2.78],[-3.4,-2.3],[-3.64,-2.58],[-3.93,-3.42],[-4.38,-3.67]],
  [[4.72,-4.55],[5.44,-4.01],[5.23,-3.56],[5.57,-2.99],[4.9,-2.4],[4.66,-3.22],[4.94,-3.71]],
  [[3.97,-4.39],[4.38,-3.76],[4.23,-3.36],[3.87,-3.84]],
  [[5.36,-2.24],[5.78,-2.97],[6,-2.92],[5.92,-2.58]],
  [[-.03,-3.56],[.41,-3.81],[1.19,-3.49],[1.64,-3.51],[1.31,-3.21],[.66,-3.2]],
  // Skerries, and a very small holding
  [[-5.66,-5.93],[-5.37,-6.34],[-4.82,-6.02],[-5.15,-5.58]],
  [[-4.91,-5.36],[-4.51,-5.52],[-4.49,-5.05]],
  [[-5.26,.14],[-5.21,-.28],[-4.93,.02]],
  [[-5.04,1.59],[-4.84,1.32],[-4.52,1.66],[-4.89,1.98]],
  [[-8.18,2.44],[-8.06,1.89],[-7.67,2.13],[-7.89,2.55]],
  [[-5.65,4.41],[-5.19,4.18],[-5.04,4.58],[-5.58,4.85]],
  [[-.03,4.81],[.3,4.54],[.76,4.76],[.52,5.15],[.12,5.16]],
];

const { sin, cos, abs, floor, min, max, sqrt } = Math;
const sat = (v: number) => max(0, min(1, v));
const blend = (v: number) => { const t = sat(v); return t * t * (3 - 2 * t); };
function grain(x: number, y: number) {
  let n = Math.imul(x, 0x93262f) ^ Math.imul(y, 0x63d83595);
  n = Math.imul(n ^ n >>> 14, 0x45d9f3b);
  return (n ^ n >>> 13) / 2147483648;
}
function noise(x: number, y: number) {
  const a = floor(x), b = floor(y), f = blend(x - a), g = blend(y - b);
  return (grain(a, b) * (1 - f) + grain(a + 1, b) * f) * (1 - g) + (grain(a, b + 1) * (1 - f) + grain(a + 1, b + 1) * f) * g;
}

/** One strip at a time. Nothing in a strip need look at a faraway coast, even to count crossings. */
export function trace(main = MAIN) {
  const strips = Array.from({ length: 65 }, (_, i) => {
    const z = i / 4 - 8, edges = [];
    for (const shore of [main, ...OUTLINES]) for (let j = 0; j < shore.length; j++) {
      const [x, y] = shore[j]!, [u, v] = shore[(j + 1) % shore.length]!;
      if (max(y, v) < z - 1.2 || min(y, v) > z + 1.45) continue;
      const a = u - x, b = v - y;
      edges.push({ x, y, a, b, bottom: min(y, v), top: max(y, v), k: 1 / (a * a + b * b) });
    }
    return edges;
  });
  return (x: number, z: number) => {
    const wild = .048 + .161 * blend(.19 - z * .34) + .115 * blend(-x - 5.6) * blend(1.5 - abs(z + .58));
    const a = x + wild * (noise(x * 3.6, z * 3.6) + .41 * noise(7 * x + 6 * z, 6 * x - 7 * z) + .2 * noise(x * 18, z * 18));
    const b = z + wild * (noise(x * 3.6 + 82, z * 3.6) + .41 * noise(7 * z - 6 * x, 6 * z + 7 * x) + .2 * noise(x * 18, z * 18 - 72));
    let nearest = 1.44, inside = false;
    const row = strips[floor((b + 8) * 4)];
    if (!row) return -1.2;
    for (let i = 0; i < row.length; i++) {
      const e = row[i]!, u = a - e.x, v = b - e.y;
      if (b >= e.bottom && b < e.top && u < e.a * v / e.b) inside = !inside;
      if (abs(u) > abs(e.a) + 1.2) continue;
      const t = sat((u * e.a + v * e.b) * e.k), p = u - t * e.a, q = v - t * e.b;
      nearest = min(nearest, p * p + q * q);
    }
    return inside ? sqrt(nearest) : -sqrt(nearest);
  };
}

export const pass = (x: number) => -2.53 + .22 * sin(x * 1.17 - 2.21) + .09 * sin(4.3 * x) + .87 * blend((x - 1.7) * .39);
/** River bends at a given northing. From the high springs to the two mouths. */
export const burn = (z: number) => -2.53 + .16 * sin(z * 3.8 + 1.4) - .35 * blend((z - .6) * 1.25) + .04 * sin(z * 12);
export const beck = (z: number) => 2.62 + .18 * sin(z * 4.5) + .84 * blend(-z * .83) - 2.18 * blend((z - .83) * .62);

export function rise(x: number, z: number, edge: number) {
  if (edge <= 0) return edge;
  const folds = noise(x * 2.2, z * 2.2), stone = noise(x * 5.7, z * 5.7) + .42 * noise(x * 11, z * 11);
  const side = pass(x) - z + folds * .19, notch = 1 - .68 * blend(1 - abs(x - 2.68) * 1.4);
  const ridge = sat(1 - abs(side) * .82) * blend((x + 3.74) * 1.38) * blend(5.63 - x) * notch;
  const north = sat(1 - abs(z + 5.07 + .33 * cos(3.4 * x) + .26 * x) * 1.39) * blend(2.62 - abs(x));
  const hills = .142 + .14 * folds + .12 * noise(x * .93, z * .93) + .044 * stone;
  const cliff = blend((-x - 5.39) * 3) * blend(1.52 - abs(z + .74)) * .21;
  const high = max(ridge * (1.1 + .29 * folds + .206 * stone), north * (1 + .35 * folds));
  const plain = blend(max((abs(x) - 2.1) * .78, (-z - 1.69) * 1.35, (z - 1.52) * .96) + folds * .32 + stone * .12);
  // A shallow cutting carries the railway through the two shoulders of the plain.
  const cutting = blend((max(abs(x) - 2.38, abs(z) - 2.02) + .08 * folds + .04 * stone) * 2.41);
  let peak = min(.195, edge * 1.6) + sat(edge * 4) * plain * cutting * max(0, hills + cliff + high);
  if (x < -5.8 && z < -3) {
    const cone = sqrt((x + 7.24) ** 2 + (z + 5.09) ** 2);
    peak += sat(edge * 4) * max(0, min(.818, 1.12 - cone * .93) - .35 * sat((.24 - cone) * 5));
  }
  if (z > -2.72 && z < 2.83) {
    const west = x < 0, along = west ? z + 2.52 : z + 1.78, delta = abs(x - (west ? burn(z) : beck(z)));
    const bed = .017 + .109 * sat(1 - along / 4.15) + .76 * blend(1 - along * .77);
    const channel = blend((along + .16) * 4.3) * (1 - blend((delta - .053) * 4.7));
    peak -= channel * max(0, peak - bed);
  }
  return peak;
}

function mix(a: number, b: number, t: number) {
  t = sat(t);
  const c = (shift: number) => Math.round((a >> shift & 255) * (1 - t) + (b >> shift & 255) * t);
  return c(16) * 65536 + c(8) * 256 + c(0);
}
export function tint(x: number, z: number, y: number) {
  const seam = .32 * noise(x * 1.7, z * 1.7) + .18 * noise(x * 3.1, z * 3.1);
  if (y < 0) return mix(0x78ddd1, 0x11506b, min(1, sqrt(-y * 1.37)));
  const moor = mix(0x54844f, 0xadc053, .49 + .35 * noise(x * .67, z * .67) + seam);
  const dry = mix(0xe4be64, 0xc64e27, .64 * x - .45 + seam);
  const colour = x < -5.78 && z < -3.03 ? 0x4e4541 : mix(moor, dry, z * .88 - 1.57 + seam - .1 * x - max(0, -x - 4.6) * 3.1);
  const rock = mix(colour, 0x918374, (y - .58) * 2.34 + seam);
  return mix(rock, 0xe8f5ff, x < -5.78 ? 0 : max((y - .975) * 4, -z - 3.18 + (x - .65) * .12 - .72 * max(0, x - 3)) + seam);
}
