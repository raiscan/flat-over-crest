/** The voices of the four from the top fuel evening: what burns more petrol before the lights than others do in a season. */
import type { Dragster } from '../contracts';
import type { EngineVoice } from './engine-model';
import type { HornSpec } from './horn';
import type { CarSound } from './mixer';

// Eight pots of nitro, each with a pipe no longer than an arm. At idle every one of them can be heard falling over the next.
const nitro: EngineVoice = {
  cylinders: 8, runners: [.42, .55, .61, .4, .58, .44, .47, .6], transmission: [1.62, .88, .82, 1.66, .94, 1.5, 1.45, .8],
  pulseMs: 9.4, pressureScale: 1.86, riseMs: .08, decayMs: .9, reboundMs: 3.4, pipeMs: 1.9, shellMs: 2.2, pipeReflect: .12,
  collectorDamping: .24, intake: 1.3, jitter: 330, roughness: .52, loadMs: 4, spoolMs: 12, turbos: 0, mesh: .7, bass: .72,
  blower: true, cough: true, pops: [[1.1, .02], [1, .08], [.8, .17], [.55, .31]], crack: 1.1, shrink: .22, howl: [62, 11, .5, .7],
  edge: .92, rattle: 1.6, rasp: 1.75, level: .46,
};

export const DRAGSTER_VOICES: Record<Dragster, EngineVoice> = {
  longstory: nitro,
  // the same engine under a lid of foam: a little less crackle, a little more drum
  flipflop: { ...nitro, runners: [.6, .77, .8, .58, .82, .6, .66, .79], pipeMs: 2.6, shellMs: 3.4, pipeReflect: .26, bass: .84, howl: [88, 13, .46, .8], rasp: 1.4, level: .45 },
  // No bangs. The blades sing, the air tears, and the planks hum along.
  shedload: {
    cylinders: 4, twoStroke: true, runners: [1.3, 1.9, 1.5, 2.1], transmission: [1.05, .96, 1.02, .94],
    pulseMs: 3.1, pressureScale: 1.1, riseMs: .8, decayMs: 2.6, reboundMs: 3.2, pipeMs: 5.2, shellMs: 4.6, pipeReflect: .34, collectorDamping: .5,
    intake: 2.7, jitter: 190, roughness: .95, loadMs: 60, spoolMs: 260, turbos: 1, mesh: .1, bass: .9,
    lean: .1, rasp: 2.3, rattle: 1.1, tear: [2600, 1.1], whistle: [1450, 5200, .3, 420, 900], level: .7,
  },
  // Two V-twins that somebody found behind the dairy. Every bottle in the crates joins in.
  earlyriser: {
    cylinders: 4, burbles: .45, gaps: [.55, 1.45, .55, 1.45], runners: [.8, 1.1, .86, 1.2], transmission: [1.4, .9, 1.34, .94],
    pulseMs: 8.2, pressureScale: 1.6, riseMs: .1, decayMs: 1.1, reboundMs: 2.8, pipeMs: 3.4, shellMs: 2.6, pipeReflect: .3, collectorDamping: .36,
    intake: 1.15, jitter: 210, roughness: .34, loadMs: 5, spoolMs: 20, turbos: 0, mesh: .9, bass: .5,
    edge: .75, shrink: .24, howl: [120, 21, .5, .6], pops: [[.9, .03], [.7, .12], [.4, .27]], crack: .8, rattle: 2.3, rasp: 1.1, level: .55,
  },
};

export const DRAGSTER_HORNS: Record<Dragster, HornSpec> = {
  longstory: { tune: [], chord: [233, 294, 349], flare: 1900, ring: 3.2, soft: .95, attack: .012, scoop: .97, least: .2, level: .115 },
  flipflop: { tune: [[0, 587, .1], [.13, 440, .16]], chord: [], flare: 2300, ring: 3, soft: 1.3, attack: .006, scoop: 1, least: .03, level: .12 },
  shedload: { tune: [], chord: [196, 247], flare: 1300, ring: 2.6, soft: .9, attack: .02, scoop: .92, least: .2, level: .125 },
  earlyriser: { tune: [[0, 1568, .22], [.18, 1319, .34]], chord: [], flare: 4100, ring: 3, soft: 1.9, attack: .003, scoop: 1, least: .03, level: .1 },
};

export const DRAGSTER_SOUNDS: Record<Dragster, CarSound> = {
  longstory: { cabinHz: 6400, cabinTail: .92, tail: 1.3, body: 1.2, outsideHz: 9200, free: true, lever: .7 },
  flipflop: { cabinHz: 3300, cabinTail: .88, tail: 1.26, body: 1.22, outsideHz: 8300, free: true, lever: .74 },
  shedload: { cabinHz: 2900, cabinTail: .84, tail: 1.2, body: 1.2, outsideHz: 7600, lever: .6 },
  earlyriser: { cabinHz: 5200, cabinTail: .8, tail: 1.1, body: 1.05, outsideHz: 8200, free: true, lever: 1.1 },
};
