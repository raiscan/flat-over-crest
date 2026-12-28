/** The voices of the things from the shed and of the motorbikes: their engines, their horns and how loud the world is around them. */
import type { GarageBike, ShedCar } from '../contracts';
import type { EngineVoice } from './engine-model';
import type { HornSpec } from './horn';
import type { CarSound } from './mixer';

/** A single fires once in two turns, except on the scooter. The twin fires left then right a full turn apart. */
export const SHED_VOICES: Record<ShedCar | GarageBike, EngineVoice> = {
  piggyback: {
    cylinders: 1, runners: [1], transmission: [1], pulseMs: 1, pressureScale: 1, riseMs: .1, decayMs: 1, reboundMs: 1, pipeMs: 1,
    shellMs: 1, pipeReflect: 0, collectorDamping: 0, intake: 0, jitter: 0, roughness: 0, loadMs: 8, spoolMs: 60, turbos: 0, mesh: 0, bass: 0,
    electric: { growl: [1, 2, 4, .28], mesh: [4, .16], whine: [8, .014], sing: [3, 5, .18], rush: .29, shove: .61, hum: [128 / .972, 188 / .972, .032], front: .5, level: .84 },
  },
  runnerbean: {
    cylinders: 4, runners: [1.1, 1.72, 1.64, 1.03], transmission: [1.08, .93, .96, 1.04],
    pulseMs: 4.2, pressureScale: 1.08, riseMs: .15, decayMs: .76, reboundMs: 1.4, pipeMs: 3.5, shellMs: 1.8, pipeReflect: .43, collectorDamping: .43,
    intake: .8, jitter: 128, roughness: .16, loadMs: 9, spoolMs: 65, turbos: 0, mesh: 2.8, motor: .062, bass: 0,
    lean: .38, edge: .46, shrink: .16, howl: [370, 82, .49, .36], rattle: 1.35, level: .93,
  },
  // One exhaust valve never quite shuts.
  royal: {
    cylinders: 4, runners: [.94, 1.62, 1.48, 1.01], transmission: [1.23, .94, .34, 1.09],
    pulseMs: 5.7, pressureScale: 1.12, riseMs: .23, decayMs: 1.15, reboundMs: 1.6, pipeMs: 4.5, shellMs: 2.1, pipeReflect: .31, collectorDamping: .49,
    intake: .88, jitter: 210, roughness: .29, loadMs: 11, spoolMs: 65, turbos: 0, mesh: 1.68, bass: .1,
    rattle: 3.4, rasp: 1.52, tear: [3100, .41], pops: [[.32, .13]], level: .9,
  },
  potato: {
    cylinders: 1, runners: [.81], transmission: [1],
    pulseMs: 10.4, pressureScale: 1.52, riseMs: .18, decayMs: 1.9, reboundMs: 3.4, pipeMs: 5.9, shellMs: 1.25, pipeReflect: .69, collectorDamping: .4,
    intake: 1.21, jitter: 195, roughness: .24, loadMs: 9, spoolMs: 65, turbos: 0, mesh: .64, bass: .59,
    howl: [558, 0, .15, .31], rattle: 1.54, edge: .22, level: 1.01,
  },
  fishtank: {
    cylinders: 6, runners: [1.69, 1.82, 1.92, 1.67, 1.88, 1.73], transmission: [1.06, .94, 1.04, .96, 1.07, .93],
    pulseMs: 8.4, pressureScale: 1, riseMs: .34, decayMs: 1.64, reboundMs: 2.5, pipeMs: 7.2, shellMs: 3.2, pipeReflect: .58, collectorDamping: .62,
    intake: .55, jitter: 112, roughness: .15, loadMs: 18, spoolMs: 65, turbos: 0, mesh: 3.2, motor: .092, bass: .68,
    rattle: 2.42, rasp: .7, level: .63,
  },
  puddle: {
    cylinders: 1, runners: [.73], transmission: [1],
    pulseMs: 5.4, pressureScale: 1.78, riseMs: .054, decayMs: .96, reboundMs: 1.3, pipeMs: 3.4, shellMs: 1.3, pipeReflect: .47, collectorDamping: .39,
    intake: 1.27, jitter: 90, roughness: .12, loadMs: 4, spoolMs: 65, turbos: 0, mesh: .77, bass: .36,
    rattle: 1.08, edge: .92, shrink: .16, tear: [6200, .44], howl: [248, 44, .54, .46], pops: [[.76, .024], [.36, .118], [.23, .27]], level: 1.16,
  },
  // Half a litre in one lump. Slow, round beats with air between them, and the valve gear ticking on top.
  billycan: {
    cylinders: 1, burbles: .3, runners: [.94], transmission: [1],
    pulseMs: 11.2, pressureScale: 1.66, riseMs: .16, decayMs: 2.05, reboundMs: 3.1, pipeMs: 7.4, shellMs: 2.75, pipeReflect: .61, collectorDamping: .52,
    intake: 1.02, jitter: 142, roughness: .15, loadMs: 7, spoolMs: 65, turbos: 0, mesh: .66, bass: .74,
    rattle: 1.62, edge: .34, shrink: .24, howl: [121, 27, .56, .35], pops: [[.46, .052], [.29, .214]], level: 1.0,
  },
  // Ring-a-ding: beats go missing at tickover, then it clears its throat and buzzes. Twice the scooter's cylinder.
  conker: {
    cylinders: 1, twoStroke: true, dings: .9, runners: [.62], transmission: [1],
    pulseMs: 5.1, pressureScale: 1.52, riseMs: .13, decayMs: 1.12, reboundMs: 1.5, pipeMs: 3.7, shellMs: 1.9, pipeReflect: .7, collectorDamping: .4,
    intake: .9, jitter: 190, roughness: .21, loadMs: 6, spoolMs: 65, turbos: 0, mesh: .9, bass: .24,
    lean: .4, howl: [398, 40, .36, .48], edge: .4, tear: [3900, .5], rasp: .92, rattle: 1.15, level: .8,
  },
  // Flat and hollow below four thousand, as if it were not trying. Then the pipe comes in all at once.
  mousetrap: {
    cylinders: 1, twoStroke: true, dings: 1, runners: [.9], transmission: [1],
    pulseMs: 7.6, pressureScale: 1.95, riseMs: .11, decayMs: 1.7, reboundMs: 2.4, pipeMs: 6.1, shellMs: 2.3, pipeReflect: .8, collectorDamping: .34,
    intake: 1.2, jitter: 230, roughness: .3, loadMs: 5, spoolMs: 65, turbos: 0, mesh: .8, bass: .55,
    lean: .52, howl: [262, 38, .7, .5], edge: .8, tear: [4600, .9], rasp: 1.5, rattle: 1.3, level: .9,
  },
  // The cone in the pipe sends the pulse back to the port. At speed the ring almost joins up between beats.
  margherita: {
    cylinders: 1, twoStroke: true, dings: .9, runners: [.48], transmission: [1],
    pulseMs: 3.3, pressureScale: 1.45, riseMs: .094, decayMs: .71, reboundMs: .86, pipeMs: 2.38, shellMs: 1, pipeReflect: .83, collectorDamping: .31,
    intake: .82, jitter: 175, roughness: .19, loadMs: 5, spoolMs: 65, turbos: 0, mesh: 1.32, bass: 0,
    lean: .46, howl: [690, 53, .21, .5], edge: .56, tear: [4900, .77], rasp: 1.34, rattle: .65, level: .74,
  },
  sidekick: {
    cylinders: 2, runners: [1.07, 1.84], transmission: [1.18, .76],
    pulseMs: 8.5, pressureScale: 1.14, riseMs: .22, decayMs: 1.48, reboundMs: 2.26, pipeMs: 5.6, shellMs: 2.8, pipeReflect: .54, collectorDamping: .62,
    intake: .95, jitter: 298, roughness: .33, loadMs: 12, spoolMs: 65, turbos: 0, mesh: 1.03, bass: .47,
    cough: true, rattle: 1.45, rasp: .77, edge: .36, pops: [[.42, .165]], level: .79,
  },
};

/** One squeeze. Even a long press leaves room for the trick. */
export const SHED_HORNS: Record<ShedCar | GarageBike, HornSpec> = {
  piggyback: { tune: [[0, 158, .31]], chord: [], flare: 940, ring: 2, soft: .8, attack: .013, scoop: 1.21, least: .04, level: .148,
    bend: [[0, .78], [.14, 1.31], [.42, 1.13], [.69, 1.26], [1, .62]], mouth: { hz: [[0, 450], [.27, 1250], [.69, 704], [1, 313]], q: 1.4 } },
  runnerbean: { tune: [[0, 524, .102], [.13, 653, .228]], chord: [], flare: 2270, ring: 4.3, soft: 1.12, attack: .007, scoop: .93, least: .04, level: .103 },
  royal: { tune: [[0, 468, .54], [.59, 187, .064]], chord: [], flare: 1820, ring: 3, soft: .87, attack: .008, scoop: 1, least: .03, level: .142,
    bend: [[0, .96], [.06, 1], [.39, .97], [.53, .89], [.59, .92], [.79, .53], [1, .39]], mouth: { hz: [[0, 1800], [.43, 1690], [.84, 330], [1, 220]], q: 1.18 } },
  potato: { tune: [[0, 112, .31], [.38, 159, .083]], chord: [], flare: 480, ring: 2.6, soft: .53, attack: .009, scoop: 1, least: .03, level: .17,
    bend: [[0, 1.34], [.12, 1.11], [.19, 1.23], [.29, .98], [.39, 1.08], [.53, .76], [.62, .96], [.73, .67], [.84, .83], [1, .48]], mouth: { hz: [[0, 1040], [.28, 620], [.54, 778], [1, 310]], q: .95 } },
  // While they find another fish.
  fishtank: { tune: [[0, 124, .32], [.028, 186.8, .34]], chord: [], flare: 570, ring: 2.2, soft: 1.42, attack: .035, scoop: .8, least: .04, level: .092 },
  puddle: { tune: [[0, 742, .17]], chord: [], flare: 3090, ring: 3.1, soft: 1.29, attack: .004, scoop: .94, least: .04, level: .105 },
  margherita: { tune: [[0, 851, .117], [.164, 863, .151]], chord: [], flare: 1780, ring: 2.4, soft: 1.53, attack: .005, scoop: .87, least: .03, level: .107 },
  // One hoarse note, for as long as the thumb is on the button.
  billycan: { tune: [], chord: [372], flare: 1720, ring: 3.3, soft: 1.05, attack: .008, scoop: .94, least: .12, level: .17 },
  // A small one that has been sat on.
  conker: { tune: [], chord: [612], flare: 2050, ring: 2.7, soft: 1.45, attack: .006, scoop: .86, least: .11, level: .15 },
  // Two that don't quite agree.
  mousetrap: { tune: [], chord: [498, 527], flare: 3300, ring: 3.4, soft: 1.1, attack: .003, scoop: 1.03, least: .1, level: .125 },
  sidekick: { tune: [[0, 338, .286]], chord: [], flare: 1360, ring: 3.65, soft: .81, attack: .012, scoop: 1, least: .05, level: .169,
    bend: [[0, .71], [.14, 1.03], [.34, 1.16], [.63, 1.08], [1, .62]], mouth: { hz: [[0, 540], [.22, 1560], [.68, 1320], [1, 480]], q: 1.31 } },
};

export const SHED_SOUNDS: Record<ShedCar | GarageBike, CarSound> = {
  piggyback: { cabinHz: 8900, cabinTail: .8, tail: .65, body: 1, outsideHz: 10500, free: true, ground: 1.25, lever: 0 },
  runnerbean: { cabinHz: 6400, cabinTail: .7, tail: .95, body: 1.06, outsideHz: 8800, free: true, ground: 1.1 },
  royal: { cabinHz: 2300, cabinTail: .62, tail: .9, body: 1.14, outsideHz: 8100, free: true, lever: 1.2 },
  potato: { cabinHz: 7400, cabinTail: .7, tail: .9, body: 1, outsideHz: 9100, free: true, ground: 1.2 },
  fishtank: { cabinHz: 3900, cabinTail: .85, tail: 1, body: .82, outsideHz: 7000, free: true, lever: .7 },
  puddle: { cabinHz: 8200, cabinTail: .7, tail: .92, body: 1.05, outsideHz: 10400, free: true, ground: 1.15, lever: 1.4 },
  margherita: { cabinHz: 8000, cabinTail: .7, tail: .88, body: 1.1, outsideHz: 9900, free: true, ground: 1.15, lever: 1.45 },
  billycan: { cabinHz: 7900, cabinTail: .7, tail: .96, body: 1, outsideHz: 9600, free: true, ground: 1.15, lever: 1.25 },
  conker: { cabinHz: 7900, cabinTail: .7, tail: .9, body: 1.05, outsideHz: 9800, free: true, ground: 1.1, lever: 1.3 },
  mousetrap: { cabinHz: 8400, cabinTail: .7, tail: .95, body: 1.05, outsideHz: 10600, free: true, ground: 1.2, lever: 1.4 },
  sidekick: { cabinHz: 7800, cabinTail: .72, tail: 1, body: .95, outsideHz: 9400, free: true, ground: 1.15, lever: 1.1 },
};
