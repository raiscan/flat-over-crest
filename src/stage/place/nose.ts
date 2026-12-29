/** One road from the lake to the observatory. Coordinates here are east and north, the third number the radius of the bend. */
import { Surface, type StageSpec } from '../../contracts.ts';
import { lerp, saturate, smoothstep } from '../../shared/mathx.ts';
import type { Noise2 } from '../../shared/noise.ts';
import { dsin } from '../dmath.ts';
import type { Later } from '../places.ts';
import type { Kit } from '../props.ts';
import { carpet, course, slope } from './carpet.ts';
import { Mason } from './masonry.ts';
import { gorge, wall } from './nose-gorge.ts';
import { gardens, orchard } from './nose-lake.ts';
import { high } from './nose-high.ts';
import { pass } from './pass.ts';

const LONG = 6727, DAM = 264, TARN = 587;
const ice = (x: number, z: number) => ((x - 949) / 60) ** 2 + ((z + 3084) / 37) ** 2;
/** The flooded valley behind the dam. Its straight edge is the only straight shore in the hills. */
const reservoir = [
  [-365, 2196, 15], [-293, 2146, 39], [-256, 2056, 51], [-165, 2008, 86], [-72, 1930, 105],
  [43, 1957, 127], [128, 1927, 107], [209, 1951, 99], [272, 1888, 73], [349, 1903, 43], [418, 1970, 16],
  [314, 1889, 53], [250, 1849, 40], [-81, 1849, 40],
];
const level = slope([[-90, 3.7], [194, 3.7], [295, 9.5], [360, 11], [570, 37], [760, 54], [1040, 87], [1250, 105],
  [1420, 130], [1520, 137], [1568, 134], [1670, 149], [1830, 162], [1960, 179], [2240, 216], [2420, 242], [2575, DAM],
  [3070, DAM], [3210, 283], [3430, 321], [3520, 333], [3670, 358], [3770, 359], [3900, 368], [4100, 389], [4360, 421], [4600, 453], [4790, 486], [4940, 512],
  [5150, 540], [5220, 536], [5360, 557], [5440, 550], [5630, 579], [5800, 602], [5940, 607], [6140, 631], [6290, 648],
  [6440, 664], [6475, 666], [6685, 708], [LONG, 710], [LONG + 200, 711]]);
const road = carpet([
  // The quay
  [0, 0, 0], [0, 103, 23], [-89, 103, 18], [-89, 194, 24], [-20, 247, 39], [-53, 327, 42],
  // The vines
  [-242, 343, 26], [-237, 451, 30], [-372, 481, 48], [-427, 611, 70], [-370, 690, 52], [-277, 688, 36], [-245, 649, 23], [-186, 674, 27],
  // Beech Wood
  [-182, 817, 124], [-246, 953, 101], [-213, 1072, 100], [-280, 1199, 115],
  // The gallery
  [-257, 1304, 51], [-143, 1360, 54], [-155, 1438, 39], [-219, 1500, 34], [-195, 1557, 32], [-99, 1569, 28], [-105, 1641, 28], [-177, 1692, 39],
  // The dam
  [-158, 1800, 43], [325, 1800, 25],
  // High Pasture
  [333, 1692, 59], [450, 1644, 72], [602, 1708, 91], [653, 1842, 102], [565, 1974, 76], [622, 2112, 43],
  // The ladder
  [332, 2174, 22], [621, 2260, 17], [341, 2314, 15], [611, 2397, 24], [358, 2481, 18],
  // Knife Edge
  [590, 2515, 116], [726, 2588, 156], [806, 2719, 141], [936, 2761, 97], [1026, 2861, 87],
  // The tarn
  [986, 2980, 70], [863, 3049, 51], [880, 3141, 45], [1039, 3175, 52], [1063, 3278, 42], [998, 3355, 46],
  // Last pitch
  [768, 3362, 19], [978, 3465, 65], [1039, 3552, 0],
], LONG, level, [s => s, (_, _x, n) => n]);

const width = course([[0, 4.4], [320, 3.8], [1400, 4.2], [1950, 3.7], [2480, 3.7], [2600, 4.55], [3040, 4.55], [3180, 4.1],
  [3880, 3.85], [4130, 4.25], [4470, 4.05], [4670, 4.35], [4930, 3.8], [5300, 3.65], [5650, 4.1], [6130, 3.75], [6420, 4.35], [6600, 4], [LONG, 5]]);
function surface(s: number) {
  if (s < 1280) return Surface.Tarmac;
  if (s < 2520) return Surface.WetTarmac;
  if (s < 3120 || s >= 4420 && s <= 4510) return Surface.Tarmac;
  if (s >= 5580 && s < 6430) return s > 5970 && s < 6015 ? Surface.Ice : Surface.Snow;
  return Surface.Gravel;
}
const parts: [number, string][] = [[0, 'The quay'], [470, 'The vines'], [1300, 'Beech Wood'], [1880, 'The gallery'], [2625, 'The dam'],
  [3100, 'High Pasture'], [3910, 'The ladder'], [4940, 'Knife Edge'], [5640, 'The tarn'], [6350, 'Last pitch']];

/** Beyond the far bank the rock stands up in broken teeth. Leave a clear view down the valley to the quay. */
function land(_: StageSpec, N: Noise2, M: Noise2) {
  return (x: number, z: number) => {
    const n = -z, q = road().read(x, z), { far, side, high } = q, s = q.more[0]!;
    const rough = M.at(x / 74, n / 74) + .42 * N.at(x / 21, n / 21), ravine = smoothstep(340, 1650, n);
    // The lake and the stream at the foot of the dam. The gallery runs high on its left bank.
    const gorge = smoothstep(1110, 1430, n), centre = 105 + 43 * dsin(.005 * n);
    const across = Math.abs(x - centre + 14 * rough * ravine), edge = Math.max(0, across - 32 - 96 * (1 - ravine));
    const floor = -.42 + 97 * ravine + Math.min(326, (.4 + .84 * gorge) * edge) + (9 + 22 * gorge) * rough * smoothstep(8, 96, edge);
    const beyond = Math.max(0, Math.abs(x - 180) - 470, -780 - n, n - 4080);
    let h = floor;
    if (n > 1780) {
      // A flat sheet of water behind the wall. Above it a steep open face, the five bends and a spur over empty air.
      const wall = smoothstep(1790, 1802, n), basin = Math.max(0, n - 1980, (x - 280) * .8, (-x - 180) * .7);
      const back = 259 + Math.min(190, .43 * basin) + 36 * rough * smoothstep(40, 240, basin);
      const island = 182 + 78 * N.at(x / 390, n / 390) + 50 * rough;
      h = lerp(h, lerp(back, island, smoothstep(2140, 2530, n)), wall);
    }
    if (beyond > 0) {
      const ridge = 1 - saturate(2.5 * Math.abs(N.fbm(x / 620, n / 530, 4)));
      const peak = 190 + 480 * smoothstep(520, 2500, n) + 750 * ridge * (.58 + .47 * M.at(x / 1320, n / 1410)) + rough * 85;
      h = lerp(h, peak, smoothstep(0, 770, beyond));
    }
    // An open bowl of cloud surrounds the spur. The nearest peaks stand on their own, a long way back.
    const bay = smoothstep(2280, 2630, n + Math.max(0, Math.abs(x) - 480)) * smoothstep(920, 1750, n) * smoothstep(5600, 4700, n) * smoothstep(3010, 1970, Math.abs(x - 430));
    if (bay > 0) {
      const east = Math.abs(x - 2120) * .57 + Math.abs(n - 3570 + .26 * (x - 2120)) * .84;
      const west = Math.abs(x + 486) * .72 + Math.abs(n - 3090 - .44 * (x + 486)) * 1.09;
      const south = Math.abs(x - 1406) * 1.06 + Math.abs(n - 1740 + .29 * (x - 1406)) * .88;
      const ridge = Math.max(0, 620 - east, 720 - west, 515 - south) + 3 * rough;
      const scarp = M.at(x / 188, n / 178) * 61 + 79 * rough;
      const islands = 127 + 132 * N.at(x / 780, n / 620) + ridge + scarp * smoothstep(63, 147, ridge);
      h = lerp(h, islands, bay);
    }
    if (far < 305) {
      const foot = Math.max(0, far - 6), hill = smoothstep(0, 20, foot), gallery = smoothstep(1830, 1960, s) * smoothstep(2580, 2480, s);
      let near = high + hill * (1.8 * rough - .14 * side * far);
      if (s > 420 && s < 1190 && far > 7 && far < 78 && side < 0) {
        const d = (far - 7.38) / 9.9, edge = d - Math.floor(d);
        near += (smoothstep(.78, .99, edge) - edge + .39) * 1.25 * smoothstep(7, 12, far) * smoothstep(78, 42, far);
      }
      // The wet wall of the gorge to the left. A drop of more than a hundred metres on the other side.
      if (gallery > 0) near = lerp(near, high - side * (Math.min(180, 2.1 * foot) + 8 * hill * rough), gallery);
      const opening = smoothstep(2540, 2670, s) * smoothstep(3090, 2980, s);
      if (opening > 0) near = lerp(near, n < 1800 ? Math.max(floor, DAM - Math.max(0, 1795 - n) * 16) : Math.max(259, DAM - Math.max(0, n - 1805)), opening);
      const ladder = smoothstep(3670, 3850, s) * smoothstep(5020, 4910, s);
      if (ladder > 0) {
        const verge = smoothstep(4170, 4230, s) * smoothstep(4420, 4370, s); // room to cut the tight left
        const fall = Math.min(0, n - q.more[1]! + 5.6 * verge);
        near = lerp(near, high + 1.8 * rough * hill + .58 * fall, ladder);
      }
      const blade = smoothstep(4830, 5010, s) * smoothstep(5670, 5540, s);
      if (blade > 0) {
        // The knife edge has ribs of harder rock standing out of the face, on two different slants.
        const rib = 1 - Math.min(1, 4.3 * Math.abs(N.at((x - n * .42) / 34, n / 64)));
        const cleft = Math.max(0, 1 - 5.6 * Math.abs(M.at((x + n * .51) / 29, n / 42)));
        const flank = smoothstep(2, 22, foot), bank = Math.max(0, far - 4.62 + rough * .94);
        const buttress = (rib * 18 - cleft * 9 + rough * 22 + 4 * N.at(x / 5, n / 6)) * flank * Math.min(2.6, 1 + foot / 46);
        const depth = Math.max(bank * 1.52, Math.min(360, 2.26 * bank) - buttress);
        near = lerp(near, high - depth, blade);
      }
      if (s > 5580) near += smoothstep(5580, 5780, s) * hill * (10 * rough + Math.min(100, .54 * foot) * lerp(-side, .4, smoothstep(6280, 6420, s)));
      // The shelf narrows on the run to the flag. Leave room only where the telescopes stand.
      if (s > 6320) {
        const finish = smoothstep(6650, 6708, s), ledge = Math.max(0, far - 6 - finish * 64);
        near = lerp(near, high + rough * hill * 1.8 - .96 * ledge, smoothstep(6320, 6500, s));
      }
      const span = 118 + 94 * Math.max(gallery, ladder, blade, smoothstep(5540, 6040, s));
      const ragged = smoothstep(4800, 5000, s) * smoothstep(8, 54, foot);
      const shelf = ragged > 0 ? far + ragged * (34 * rough - 22 * Math.abs(N.at(x / 82 + 7, n / 123))) : far;
      h = lerp(near, h, smoothstep(12 + 44 * Math.max(gallery, ladder), span, shelf));
    }
    if (n < 550 && n > -970 && x > -160 && x < 540) {
      const beach = Math.min(x - 8 + .078 * Math.max(0, n - 135) + 20 * smoothstep(108, 265, n) * rough,
        407 - x + 105 * rough, 448 - n + 55 * rough, n + 832 + 90 * rough);
      h = lerp(h, -.4, smoothstep(-4, 2, beach));
    }
    // The flat stones in front of the church. The mill race runs under the humped bridge and into the lake.
    if (n > 88 && n < 268 && x > -112 && x < 28) {
      const court = Math.min(x + 84, -x - 3, n - 99, 182 - n);
      h = lerp(h, 3.7, smoothstep(0, 9, court));
      const river = Math.max(Math.abs(n - 193 - 1.3 * Math.max(0, -47 - x)), -x - 77);
      h = lerp(h, -.38, smoothstep(13, 6, river) * smoothstep(5, 10, far));
    }
    if (x > 328 && n > 1730 && n < 1870) h += (74 + rough * 45) * smoothstep(329, 348, x) * smoothstep(1730, 1780, n) * smoothstep(1870, 1820, n);
    if (n > 3010 && n < 3160 && x > 834 && x < 1065) {
      const d = ice(x, z);
      h = lerp(h, TARN + smoothstep(.99, 1.35, d) * (3 + 2.4 * rough), smoothstep(2.75, 1.39, d) * smoothstep(6, 15, far));
    }
    return h;
  };
}

/** These silhouettes show where you have come from, even from a kilometre away. */
function dress(k: Kit, when: 'first' | 'last') {
  if (when === 'last') return;
  const m = new Mason(k);
  gardens(k, m);
  gorge(k, m); wall(k, m, DAM);
  high(k, m);
  m.done(true);
}

export const nose: Later = {
  params: { ...pass.params, half: [4.4, 3.65], maxGrade: .218, topSpeed: 58, grip: 7.1, cutSlope: 2.1, fillSlope: 3.15, ditch: .05,
    treeline: () => 335, density: .026, homes: 0, bluff: 0, stones: .28, skirts: .26, onward: .62 },
  species: { ...pass.species, ...orchard },
  roads: [{ id: 'nose-1', name: 'The Nosebleed', look: 'nose_cloud', seed: 923, length: LONG, difficulty: .76 }],
  looks: ['nose_cloud'], names: [['The'], ['Nosebleed']], gap: ' ', sheer: 'exact', sea: 0, land,
  wood: (N, x, z) => smoothstep(-540, -600, z) * smoothstep(-1510, -1210, z) * smoothstep(30, -180, x) * saturate(.72 + N.at(x / 124, z / 111)),
  water: () => [{ s: 2820, side: -1, ford: false, y: DAM - 3.5, count: reservoir.length,
    x: Float32Array.from(reservoir, q => q[0]!), z: Float32Array.from(reservoir, q => -q[1]!), half: Float32Array.from(reservoir, q => q[2]!), box: [-440, -2230, 440, -1809] }],
  drawn: { verge: (x, y, z, usual) => y > 570 ? ice(x, z) < .98 ? Surface.Ice : Surface.DeepSnow : y > 390 ? Surface.Rock : usual, leads: true, route: () => road().route, half: width, height: level, surface, bank: (s, b) => b * (1 + .84 * smoothstep(4580, 4630, s) * smoothstep(4750, 4700, s)),
    bridge: () => 295, crests: () => [[295, 18, .58], [1670, 36, .8], [4829, 1.7, -.027], [5112, 48, 1.08], [5345, 56, 1.26], [5504, 42, .72]],
    splits: () => parts.slice(1).map(([s]) => s), names: () => parts, track: () => false, park: () => false },
  dress,
  // Otherwise all the cameras stand in the village and in the vines. Measure their height from the road, even on the drop side.
  film: ({ at }) => [
    [6650, -9, 3, 6560], [5158, -14, 5, 5075], [4470, -14, 7, 4420], [3705, 9, 3, 3660], [2775, 7, 4, 2635],
    [2220, 11, 6, 2180], [5860, -10, 6, 5810], [4652, 16, 8, 4600], [3390, -8, 1.2, 3350], [1560, 9, 1.4, 1504],
    [1082, -9, 5.2, 1015], [5404, 14, 4, 5358], [3020, 7, 4, 2910], [2470, 9, 7, 2420], [4090, -11, 6, 4030],
  ].map(([s, d, h, look]) => ({ s, d, up: Math.max(1.3, at(s, 0).y - at(s, d).y + h), look })),
};
