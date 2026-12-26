import { Seaside } from '../sea/place.ts';
import { grade, ground } from '../roads.ts';
import { BIG, LANE, coast } from './coast.ts';
import type { LaterLook } from './index.ts';

const far = { ...Object.fromEntries(Object.keys(BIG).map(k => [k, 3200])), lighthouse: 9000, telegraph: 1800, wire: 420, pillar: 900, fieldgate: 900, terrace0: 3200, terrace1: 3200, pub: 3200, church: 6000, stand: 1200, bunting: 700, people: 420, rest: 700 };
const old = coast.ground, sun = coast.airs.coast_sun!;

const SEA = { sea: { swell: 0.7, length: 95, steep: [0.006, 0.014, 0.012, 0.004], caps: 0.012, streaks: 0, deep: [0.012, 0.045, 0.060], shallow: [0.04, 0.16, 0.15], clear: [1.1, 0.35, 0.3] }, spray: { high: 5, over: 0 }, beacon: { arms: 2, turn: 14, power: 0 } } satisfies NonNullable<ConstructorParameters<typeof Seaside>[1]['island_day']>;

/** One lap of a green island: how it looks. Stones, houses and water are those of the coast (./coast.ts); the road is mended, the grass is June's, and one sees farther */
export const island: LaterLook = {
  ...coast,
  ground: { ...ground([0.10, 0.14, 0.05], 0.95, old.layers.map((l, i) => i === 0 ? { ...l, tint: [0.66, 0.66, 0.68] } : i === 4 ? { ...l, tint: [0.62, 1.02, 0.44] } : i === 7 ? { name: 'gravel_pale', size: 1.7, bump: 1.1, tint: [0.92, 0.88, 0.82] } : l), LANE, { TARMAC: 1, SMOOTH: 1 }), walls: old.walls },
  airs: {
    island_day: { ...sun, sunSide: -1.2, wet: 0, fog: { ...sun.fog, density: 0.00020, haze: 0.00006 }, clouds: [0.30, 0.72, 1 / 620, 9] },
    // the same road an hour before the sun goes down: long shadows across it, and the walls glow
    island_gold: { ...sun, sky: 'savanna_gold', sunSide: -1.2, skyGain: 1, sunGain: 3.6, sun: [1.34, 0.98, 0.62], sunSize: 0.8, wet: 0, fog: { density: 0.00026, falloff: 0.02, haze: 0.00008, tint: [1, 1, 1], extinction: [0.90, 1, 1.12], g: 0.80, sun: 0.8, banks: 0.35 }, exposure: 1.28, grade: grade(1.60, 1.18, 0.0), motes: 0.5, clouds: undefined },
  },
  herds: [{ ...coast.herds[0], want: 9 }, { ...coast.herds[1], want: 4 }],
  cover: { as: 'col' }, fresh: 0.7,
  // at 200 km/h a wall that appears at 220 m is there in four seconds
  sight: { wall: 4, ash: 1.5, elm: 1.5, gorse: 6, bracken: 4, fern: 2, heather: 4, boulder: 2.5, rock: 2.5 },
  things: { models: 'coast', also: 'island', reach: far },
  extras: r => [new Seaside(r, { island_day: SEA, island_gold: { ...SEA, sea: { ...SEA.sea, deep: [0.020, 0.040, 0.050], shallow: [0.07, 0.15, 0.13] }, beacon: { arms: 2, turn: 14, power: 0.5 } } })],
};
