import { Seaside } from '../sea/place.ts';
import { ground } from '../roads.ts';
import { BIG, LANE, coast } from './coast.ts';
import type { LaterLook } from './index.ts';

const far = { ...Object.fromEntries(Object.keys(BIG).map(k => [k, 3200])), lighthouse: 9000, telegraph: 1800, wire: 420, pillar: 900, fieldgate: 900, people: 420, rest: 700 };
const old = coast.ground, sun = coast.airs.coast_sun!;

/** One lap of a green island: how it looks. Stones, houses and water are those of the coast (./coast.ts); the road is mended, the grass is June's, and one sees farther */
export const island: LaterLook = {
  ...coast,
  ground: { ...ground([0.10, 0.14, 0.05], 0.95, old.layers.map((l, i) => i === 0 ? { ...l, tint: [0.66, 0.66, 0.68] } : i === 4 ? { ...l, tint: [0.62, 1.02, 0.44] } : i === 7 ? { name: 'gravel_pale', size: 1.7, bump: 1.1, tint: [0.92, 0.88, 0.82] } : l), LANE, { TARMAC: 1, SMOOTH: 1 }), walls: old.walls },
  airs: { island_day: { ...sun, sunSide: -1.2, wet: 0, fog: { ...sun.fog, density: 0.00020, haze: 0.00006 }, clouds: [0.30, 0.72, 1 / 620, 9] } },
  herds: [{ ...coast.herds[0], want: 9 }, { ...coast.herds[1], want: 4 }],
  cover: { as: 'col' }, fresh: 0.7,
  // at 200 km/h a wall that appears at 220 m is there in four seconds
  sight: { wall: 4, ash: 1.5, elm: 1.5, gorse: 6, bracken: 4, fern: 2, heather: 4, boulder: 2.5, rock: 2.5 },
  things: { models: 'coast', also: 'island', reach: far },
  extras: r => [new Seaside(r, { island_day: { sea: { swell: 0.7, length: 95, steep: [0.006, 0.014, 0.012, 0.004], caps: 0.012, streaks: 0, deep: [0.012, 0.045, 0.060], shallow: [0.04, 0.16, 0.15], clear: [1.1, 0.35, 0.3] }, spray: { high: 5, over: 0 }, beacon: { arms: 2, turn: 14, power: 0 } } })],
};
