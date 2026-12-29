/** The voices of the things from the shed and of the motorbikes: their engines, their horns and how loud the world is around them. */
import type { GarageBike, ShedCar } from '../contracts';
import type { EngineVoice } from './engine-model';
import type { HornSpec } from './horn';
import type { CarSound } from './mixer';
import { TRUCK_VOICES } from './trucks';

// A short open pipe for every pot, left bank and right, in firing order. The belt drives the blower even at idle.
const eight: EngineVoice = {
  cylinders: 8, runners: [.78, 2.87, 3.02, .73, 2.8, .65, .79, 2.97], transmission: [1.53, .54, .49, 1.55, .61, 1.42, 1.38, .46],
  pulseMs: 7.5, pressureScale: 1.43, riseMs: .22, decayMs: .57, reboundMs: 2.86, pipeMs: 3.77, shellMs: 3, pipeReflect: .17,
  collectorDamping: .32, intake: 1.16, jitter: 244, roughness: .39, loadMs: 6, spoolMs: 15, turbos: 0, mesh: .86, bass: .43,
  blower: true, cough: true, pops: [[.93, .02], [.83, .09], [.42, .22]], crack: 1, shrink: .29, howl: [107, 14, .55, .62],
  edge: .7, rattle: 1.45, rasp: 1.32, level: .49,
};

/** A single fires once in two turns, except on the scooter. The twin fires left then right a full turn apart. */
export const SHED_VOICES: Record<ShedCar | GarageBike, EngineVoice> = {
  secondwind: {
    cylinders: 1, runners: [1], transmission: [1], pulseMs: 1, pressureScale: 1, riseMs: .1, decayMs: 1, reboundMs: 1, pipeMs: 1,
    shellMs: 1, pipeReflect: 0, collectorDamping: 0, intake: 0, jitter: 0, roughness: 0, loadMs: 8, spoolMs: 60, turbos: 0, mesh: 0, bass: 0, level: 0,
  },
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
  // Small and very quick. It bubbles and misses low down, and on the pipe it tears the sky open.
  mousetrap: {
    cylinders: 1, twoStroke: true, dings: 1.4, runners: [.5], transmission: [1],
    pulseMs: 3.5, pressureScale: 1.66, riseMs: .075, decayMs: .78, reboundMs: 1.05, pipeMs: 2.7, shellMs: 1.35, pipeReflect: .76, collectorDamping: .36,
    intake: 1, jitter: 200, roughness: .22, loadMs: 5, spoolMs: 65, turbos: 0, mesh: 1, bass: .16,
    lean: .58, howl: [640, 46, .42, .56], edge: .84, tear: [7600, 1.15], rasp: 1.45, rattle: 1.1, level: .69,
  },
  // The cone in the pipe sends the pulse back to the port. At speed the ring almost joins up between beats.
  margherita: {
    cylinders: 1, twoStroke: true, dings: .9, runners: [.48], transmission: [1],
    pulseMs: 3.3, pressureScale: 1.45, riseMs: .094, decayMs: .71, reboundMs: .86, pipeMs: 2.38, shellMs: 1, pipeReflect: .83, collectorDamping: .31,
    intake: .82, jitter: 175, roughness: .19, loadMs: 5, spoolMs: 65, turbos: 0, mesh: 1.32, bass: 0,
    lean: .46, howl: [690, 53, .21, .5], edge: .56, tear: [4900, .77], rasp: 1.34, rattle: .65, level: .74,
  },
  // Two in a V that don't fire at even distances: a loping gallop, hoarse at the top.
  lighthouse: {
    cylinders: 2, burbles: .14, gaps: [.653, 1.347], runners: [.92, 1.38], transmission: [1.1, .88],
    pulseMs: 7.6, pressureScale: 1.42, riseMs: .12, decayMs: 1.5, reboundMs: 2.2, pipeMs: 5.6, shellMs: 2.3, pipeReflect: .56, collectorDamping: .46,
    intake: 1.05, jitter: 96, roughness: .14, loadMs: 7, spoolMs: 65, turbos: 0, mesh: .8, bass: .55,
    rattle: 1.1, edge: .52, shrink: .2, howl: [176, 31, .52, .4], tear: [5600, .42], rasp: .5, pops: [[.42, .06], [.27, .19]], level: .98,
  },
  // Two that lie down and take turns: one soft beat every turn, and the shaft sings along.
  elbows: {
    cylinders: 2, burbles: .1, runners: [1.24, 1.31], transmission: [1.02, .96],
    pulseMs: 8.6, pressureScale: 1.24, riseMs: .24, decayMs: 1.7, reboundMs: 2.5, pipeMs: 5.8, shellMs: 2.9, pipeReflect: .4, collectorDamping: .6,
    intake: .84, jitter: 84, roughness: .11, loadMs: 9, spoolMs: 65, turbos: 0, mesh: 1.9, bass: .5,
    rattle: 1.75, edge: .24, shrink: .22, howl: [138, 21, .5, .36], pops: [[.3, .08]], level: .94,
  },
  // Two on one crank pin at racing revs: uneven, hard, a flat bark.
  carryon: {
    cylinders: 2, burbles: .2, gaps: [.875, 1.125], runners: [.84, 1.62], transmission: [1.16, .88],
    pulseMs: 8.4, pressureScale: 1.62, riseMs: .09, decayMs: 1.6, reboundMs: 2.4, pipeMs: 5.2, shellMs: 1.9, pipeReflect: .52, collectorDamping: .38,
    intake: 1.35, jitter: 92, roughness: .16, loadMs: 5, spoolMs: 65, turbos: 0, mesh: .9, bass: .8,
    rattle: 1.2, edge: .72, shrink: .2, howl: [150, 30, .56, .44], tear: [4300, .6], rasp: .8, pops: [[.6, .05], [.42, .16], [.26, .31]], level: .96,
  },
  // Six even beats in two turns: silk below, a tenor above, three notes from each side.
  organetto: {
    cylinders: 6, burbles: .05, runners: [.72, .98, .8, 1.06, .76, 1.02], transmission: [1.1, .92, 1.04, .9, 1.08, .94],
    pulseMs: 3.9, pressureScale: 1.2, riseMs: .08, decayMs: .74, reboundMs: 1.3, pipeMs: 3.6, shellMs: 1.5, pipeReflect: .58, collectorDamping: .36,
    intake: 1.1, jitter: 58, roughness: .08, loadMs: 6, spoolMs: 65, turbos: 0, mesh: 1.1, bass: .2,
    rattle: .8, edge: .5, shrink: .14, howl: [420, 62, .44, .42], tear: [6400, .4], rasp: .4, pops: [[.3, .05], [.2, .16]], level: .92,
  },
  // Two thimbles, 580 bangs a second: a wasp in a tin. The note hardly changes, the gears do.
  teaspoon: {
    cylinders: 2, twoStroke: true, dings: 3.2, runners: [.22, .26], transmission: [1.03, .97],
    pulseMs: 1.5, pressureScale: 1.3, riseMs: .05, decayMs: .34, reboundMs: .42, pipeMs: 1.25, shellMs: .55, pipeReflect: .8, collectorDamping: .3,
    intake: 1, jitter: 120, roughness: .12, loadMs: 4, spoolMs: 65, turbos: 0, mesh: 1.5, bass: 0,
    lean: .72, howl: [820, 21, .2, .44], edge: .7, tear: [13500, .8], rasp: 1, rattle: .7, level: .62,
  },
  // Two on one crank pin, forty-five degrees apart, and nothing in the pipes: potato, potato, and a hiccup now and then.
  longweekend: {
    cylinders: 2, burbles: .24, gaps: [.875, 1.125], cough: true, runners: [1.02, 2.31], transmission: [1.22, .84],
    pulseMs: 10.4, pressureScale: 1.5, riseMs: .2, decayMs: 2.0, reboundMs: 3.2, pipeMs: 9.1, shellMs: 2.6, pipeReflect: .66, collectorDamping: .42,
    intake: .9, jitter: 176, roughness: .2, loadMs: 9, spoolMs: 65, turbos: 0, mesh: .7, bass: .82,
    rattle: 1.9, edge: .4, shrink: .22, howl: [96, 19, .56, .4], tear: [3600, .4], pops: [[.55, .07], [.34, .23]], level: .92,
  },
  // Three very large ones in a row, every two thirds of a turn: a tractor with manners, then a growl.
  fullenglish: {
    cylinders: 3, burbles: .12, runners: [1.06, 1.42, 1.21], transmission: [1.12, .9, 1.01],
    pulseMs: 9.1, pressureScale: 1.36, riseMs: .17, decayMs: 1.8, reboundMs: 2.8, pipeMs: 7.8, shellMs: 2.8, pipeReflect: .52, collectorDamping: .5,
    intake: .95, jitter: 72, roughness: .13, loadMs: 9, spoolMs: 65, turbos: 0, mesh: 1.7, bass: .85,
    rattle: 1.0, edge: .38, shrink: .22, howl: [104, 24, .54, .42], tear: [3400, .36], rasp: .3, pops: [[.36, .09], [.2, .24]], level: .94,
  },
  // Two rotors, a bang every half turn and no valves: brrrap, with no gaps in it.
  boilwash: {
    cylinders: 2, twoStroke: true, burbles: .3, runners: [.5, .58], transmission: [1.05, .98],
    pulseMs: 2.6, pressureScale: 1.75, riseMs: .045, decayMs: .62, reboundMs: .8, pipeMs: 2.7, shellMs: 1.1, pipeReflect: .7, collectorDamping: .28,
    intake: 1.15, jitter: 240, roughness: .26, loadMs: 4, spoolMs: 65, turbos: 0, mesh: 1.2, bass: .3,
    howl: [540, 34, .3, .5], edge: .95, tear: [5200, .95], rasp: 1.7, rattle: .3, pops: [[.8, .04], [.6, .13], [.45, .24], [.3, .38]], level: .82,
  },
  // No bangs at all: four soft chuffs to a turn of the wheel, which run together into a rush of air.
  kettle: {
    cylinders: 4, twoStroke: true, runners: [2.1, 2.6, 2.2, 2.7], transmission: [1.12, .9, 1.06, .92],
    pulseMs: 17, pressureScale: .8, riseMs: 2.2, decayMs: 5.5, reboundMs: 6, pipeMs: 6.8, shellMs: 3.6, pipeReflect: .3, collectorDamping: .55,
    intake: 2.4, jitter: 5, roughness: .3, loadMs: 40, spoolMs: 65, turbos: 0, mesh: .1, bass: .2,
    lean: .3, rattle: .5, rasp: .8, level: 1.25,
  },
  // Two bangs close together, then a gap: hoarse and hollow at the bottom, a scream on the pipes, and silence when it shuts.
  toaster: {
    cylinders: 4, twoStroke: true, dings: 5.5, gaps: [.38, 1.62, .38, 1.62], runners: [.34, .39, .3, .33], transmission: [1.06, .96, 1.02, .94],
    pulseMs: 1.9, pressureScale: 1.7, riseMs: .04, decayMs: .46, reboundMs: .6, pipeMs: 1.9, shellMs: .85, pipeReflect: .82, collectorDamping: .3,
    intake: 1.15, jitter: 170, roughness: .2, loadMs: 4, spoolMs: 65, turbos: 0, mesh: 1.4, bass: .25,
    lean: .7, howl: [610, 26, .45, .5], edge: .9, tear: [9100, .95], rasp: 1.5, rattle: .6, pops: [[.5, .05], [.35, .16]], level: .68,
  },
  // Three to the left and three to the right, well wrapped up: a hum that becomes a breath.
  settee: {
    cylinders: 6, runners: [.92, 1.07, .96, 1.11, .9, 1.04], transmission: [1.04, .95, 1.02, .93, 1.05, .96],
    pulseMs: 6.1, pressureScale: 1.0, riseMs: .38, decayMs: 1.6, reboundMs: 2.2, pipeMs: 6.4, shellMs: 3.1, pipeReflect: .42, collectorDamping: .68,
    intake: .5, jitter: 40, roughness: .06, loadMs: 12, spoolMs: 65, turbos: 0, mesh: 1.1, bass: .45,
    rattle: .35, edge: .12, shrink: .2, howl: [134, 18, .5, .3], level: .84,
  },
  // Two side by side whose crank pins stand a quarter turn apart: two beats, a breath, two beats. Deep and round, and it hardens from the middle.
  tembo: {
    cylinders: 2, burbles: .1, gaps: [.75, 1.25], runners: [.98, 1.08], transmission: [1.07, .95],
    pulseMs: 7.9, pressureScale: 1.46, riseMs: .13, decayMs: 1.6, reboundMs: 2.4, pipeMs: 6.3, shellMs: 2.5, pipeReflect: .54, collectorDamping: .5,
    intake: 1.12, jitter: 62, roughness: .1, loadMs: 6, spoolMs: 65, turbos: 0, mesh: .85, bass: .68,
    rattle: .7, edge: .46, shrink: .2, howl: [144, 27, .54, .42], tear: [5200, .4], rasp: .4, pops: [[.4, .06], [.26, .18]], level: .97,
  },
  // Three side by side, one every two thirds of a turn, 1-2-3: more to say than a twin, less of a scream than a four. Hoarse low down, it breathes in loudly, and above seven thousand it sings.
  tabby: {
    cylinders: 3, burbles: .06, runners: [.74, .92, .82], transmission: [1.08, .96, 1.02],
    pulseMs: 4.7, pressureScale: 1.34, riseMs: .085, decayMs: .9, reboundMs: 1.45, pipeMs: 3.9, shellMs: 1.6, pipeReflect: .6, collectorDamping: .36,
    intake: 1.6, jitter: 64, roughness: .15, loadMs: 5, spoolMs: 65, turbos: 0, mesh: 1.15, bass: .38,
    rattle: .6, edge: .56, shrink: .1, howl: [236, 54, .32, .68], tear: [7000, .62], rasp: .55, pops: [[.34, .05], [.22, .15]], level: .93,
  },
  six: {
    cylinders: 6, runners: [.52, .55, .54, .56, .53, .545], transmission: [1.04, .97, 1.01, .98, 1.02, .98],
    pulseMs: 2.76, pressureScale: 1.13, riseMs: .054, decayMs: .59, reboundMs: .89, pipeMs: 2.82, shellMs: 1.07, pipeReflect: .54, collectorDamping: .26,
    intake: 1.94, jitter: 24, roughness: .055, loadMs: 3, spoolMs: 63, turbos: 0, mesh: 1.26, bass: .26,
    rattle: .41, edge: .69, shrink: .1, howl: [462, 85, .42, .7], tear: [9250, .73], rasp: .57, pops: [[.57, .045], [.3, .12]], level: .98,
  },
  bog: {
    cylinders: 2, gaps: [.778, 1.222], burbles: .21, runners: [1.04, 1.38], transmission: [1.04, .93],
    pulseMs: 8, pressureScale: 1.67, riseMs: .15, decayMs: 1.5, reboundMs: 2.12, pipeMs: 5.42, shellMs: 2.12, pipeReflect: .57, collectorDamping: .47,
    intake: 1.32, jitter: 129, roughness: .25, loadMs: 8, spoolMs: 65, turbos: 0, mesh: 1.15, bass: .73,
    rattle: 1.2, edge: .45, shrink: .14, rasp: .63, pops: [[.37, .097]], level: .94,
  },
  collie: {
    cylinders: 1, burbles: .46, cough: true, runners: [1.29], transmission: [1],
    pulseMs: 8.1, pressureScale: 1.42, riseMs: .23, decayMs: 1.7, reboundMs: 2.25, pipeMs: 3.85, shellMs: 2.2, pipeReflect: .78, collectorDamping: .61,
    intake: 1.07, jitter: 183, roughness: .28, loadMs: 12, spoolMs: 60, turbos: 0, mesh: 1.22, bass: .6, rattle: 2.14, edge: .41, rasp: .58, level: .89,
  },
  buspass: {
    cylinders: 2, burbles: .12, runners: [.69, .82], transmission: [.98, 1.04],
    pulseMs: 4.2, pressureScale: 1.46, riseMs: .146, decayMs: .91, reboundMs: 1.33, pipeMs: 3.63, shellMs: 1.29, pipeReflect: .64, collectorDamping: .43,
    intake: 1.23, jitter: 104, roughness: .12, loadMs: 8, spoolMs: 58, turbos: 0, mesh: 1.73, bass: .37, rattle: 1.43, edge: .71, rasp: .78, level: .78,
  },
  candles: {
    cylinders: 1, burbles: .32, runners: [.86], transmission: [1],
    pulseMs: 6, pressureScale: 1.7, riseMs: .09, decayMs: 1.24, reboundMs: 1.8, pipeMs: 4.5, shellMs: 1.8, pipeReflect: .61, collectorDamping: .38,
    intake: 1.36, jitter: 102, roughness: .19, loadMs: 5, spoolMs: 65, turbos: 0, mesh: .84, bass: .55,
    rattle: 1.4, edge: .73, shrink: .18, tear: [6400, .63], rasp: .84, pops: [[.46, .06]], level: .98,
  },
  // A V-twin that has never seen a muffler worth the name: loud, dry and quick to answer, uneven as a gallop, and it spits when the hand closes.
  carousel: {
    cylinders: 2, burbles: .34, gaps: [.875, 1.125], runners: [.62, .78], transmission: [1.14, .96],
    pulseMs: 7.2, pressureScale: 1.78, riseMs: .075, decayMs: 1.35, reboundMs: 2, pipeMs: 4.3, shellMs: 1.5, pipeReflect: .58, collectorDamping: .3,
    intake: 1.3, jitter: 118, roughness: .2, loadMs: 4, spoolMs: 65, turbos: 0, mesh: .7, bass: .62,
    rattle: 1.5, edge: .84, shrink: .18, howl: [188, 33, .55, .46], tear: [4100, .78], rasp: 1.1, pops: [[.72, .04], [.5, .13], [.34, .27]], level: 1.02,
  },
  sidekick: {
    cylinders: 2, runners: [1.07, 1.84], transmission: [1.18, .76],
    pulseMs: 8.5, pressureScale: 1.14, riseMs: .22, decayMs: 1.48, reboundMs: 2.26, pipeMs: 5.6, shellMs: 2.8, pipeReflect: .54, collectorDamping: .62,
    intake: .95, jitter: 298, roughness: .33, loadMs: 12, spoolMs: 65, turbos: 0, mesh: 1.03, bass: .47,
    cough: true, rattle: 1.45, rasp: .77, edge: .36, pops: [[.42, .165]], level: .79,
  },
  // The trucks in fancy dress have the engines of those in the garage. Only the old one has to clear its throat now and then.
  // The big one with the silencers thrown away: two whistles, a cannonade at every breath it takes (when src/gfx/fx draws the flames).
  dafter: { ...TRUCK_VOICES.daft, whistle: [360, 2450, 0.27, 300, 1200], pops: [[0.95, 0.02], [0.7, 0.1], [0.85, 0.21], [0.55, 0.34], [0.65, 0.47], [0.4, 0.63]], bang: 0.95, rasp: 0.95 },
  marketday: TRUCK_VOICES.leek, greatgrandad: { ...TRUCK_VOICES.grandad, cough: true, pops: [[.55, .05], [.3, .21]] }, centopiedi: TRUCK_VOICES.millepiedi, soupkitchen: TRUCK_VOICES.kitchensink,
  soletrader: {
    cylinders: 0, runners: [], transmission: [], pulseMs: 0, pressureScale: 0, riseMs: 0, decayMs: 0, reboundMs: 0, pipeMs: 0,
    shellMs: 0, pipeReflect: 0, collectorDamping: 0, intake: 0, jitter: 0, roughness: 0, loadMs: 0, spoolMs: 0, turbos: 0, mesh: 0, bass: 0,
  },
  stilts: { ...eight, runners: [1.64, 5.41, 5.3, 1.23, 4.96, 1.37, 1.5, 5.1], pulseMs: 9.1, pipeMs: 5.9, pipeReflect: .35, jitter: 198, bass: .58, rattle: 2.2, level: .44 },
  pogo: eight,
  sixpence: { ...eight, runners: [1.03, 3.84, 1.31, 4.36, 1.66, 3.36, .96, 4.04], transmission: [1.37, .67, 1.3, .52, 1.59, .49, 1.38, .56], shellMs: 4.2, roughness: .3, pipeMs: 4.2, intake: .82, bass: .34, rasp: 1.05, howl: [84, 17, .48, .82] },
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
  // Loud enough for a convoy.
  lighthouse: { tune: [], chord: [349, 440], flare: 2100, ring: 3.2, soft: 1.15, attack: .008, scoop: .97, least: .13, level: .128 },
  // Correct, and a little indignant.
  elbows: { tune: [], chord: [415], flare: 1900, ring: 3.1, soft: 1.1, attack: .006, scoop: .97, least: .12, level: .165 },
  // Small, for so much motorcycle.
  carryon: { tune: [], chord: [466, 554], flare: 2700, ring: 3.3, soft: 1.2, attack: .004, scoop: .99, least: .11, level: .125 },
  // Two trumpets from the best shop in town.
  organetto: { tune: [], chord: [392, 494, 587], flare: 2300, ring: 3.4, soft: 1.2, attack: .008, scoop: .98, least: .14, level: .1 },
  // As small as the rest of it.
  teaspoon: { tune: [], chord: [988], flare: 3600, ring: 3, soft: 1.5, attack: .003, scoop: .96, least: .1, level: .15 },
  // Somewhere behind the dunes, an ice cream van.
  longweekend: { tune: [[0, 659, .1], [.13, 784, .1], [.26, 659, .1], [.39, 523, .2]], chord: [], flare: 2300, ring: 3.6, soft: 1.3, attack: .006, scoop: 1, least: .04, level: .1 },
  // Breakfast is ready: a hand bell.
  fullenglish: { tune: [[0, 1046, .08], [.1, 1046, .08], [.2, 1046, .16]], chord: [], flare: 3900, ring: 5.8, soft: 1.7, attack: .002, scoop: 1, least: .03, level: .078 },
  // The programme is over.
  boilwash: { tune: [[0, 1976, .1], [.17, 1976, .1], [.34, 1976, .1]], chord: [], flare: 4200, ring: 3, soft: 1.9, attack: .003, scoop: 1, least: .03, level: .085 },
  // It is a kettle: first a breath, then a whistle that climbs, and it does not want to stop.
  secondwind: { tune: [], chord: [1760], flare: 3400, ring: 6, soft: .7, attack: .004, scoop: 1, least: .06, level: .145 },
  kettle: { tune: [], chord: [], kettle: [1180, 1224], flare: 1700, ring: 1.2, soft: 2.6, attack: .05, scoop: 1, least: .3, level: .14 },
  // It has one because it must.
  toaster: { tune: [], chord: [554], flare: 3100, ring: 3.2, soft: 1.3, attack: .003, scoop: .98, least: .1, level: .155 },
  // Two notes and very good manners.
  settee: { tune: [[0, 349, .34], [.012, 440, .34]], chord: [], flare: 1500, ring: 2.6, soft: .95, attack: .016, scoop: .98, least: .05, level: .1 },
  // Two notes that carry a long way.
  tembo: { tune: [], chord: [370, 466], flare: 2000, ring: 3, soft: 1.05, attack: .008, scoop: .98, least: .13, level: .13 },
  // Bright, polite, twice as loud as it needs to be.
  tabby: { tune: [], chord: [440, 554], flare: 2800, ring: 3.2, soft: 1.25, attack: .004, scoop: .98, least: .11, level: .122 },
  // It has one because the road asks for it.
  carousel: { tune: [], chord: [523], flare: 2500, ring: 3, soft: 1.3, attack: .005, scoop: .95, least: .1, level: .155 },
  buspass: { tune: [], chord: [841], flare: 2400, ring: 3, soft: 1.3, attack: .005, scoop: .95, least: .1, level: .16 },
  collie: { tune: [], chord: [1080], flare: 2400, ring: 3, soft: 1.3, attack: .005, scoop: .95, least: .1, level: .16 },
  bog: { tune: [], chord: [380], flare: 2400, ring: 3, soft: 1.3, attack: .005, scoop: .95, least: .1, level: .16 },
  six: { tune: [], chord: [660], flare: 2400, ring: 3, soft: 1.3, attack: .005, scoop: .95, least: .1, level: .16 },
  candles: { tune: [], chord: [495], flare: 2400, ring: 3, soft: 1.3, attack: .005, scoop: .95, least: .1, level: .16 },
  sidekick: { tune: [[0, 338, .286]], chord: [], flare: 1360, ring: 3.65, soft: .81, attack: .012, scoop: 1, least: .05, level: .169,
    bend: [[0, .71], [.14, 1.03], [.34, 1.16], [.63, 1.08], [1, .62]], mouth: { hz: [[0, 540], [.22, 1560], [.68, 1320], [1, 480]], q: 1.31 } },
  // Two ships that would like to come past, one for each engine. They do not quite agree on the note.
  dafter: { tune: [], chord: [92.5, 95.4, 116.5, 120.1], flare: 610, ring: 2.7, soft: .8, attack: .075, scoop: .92, least: .55, level: .086 },
  // Two notes, up and up: come and buy.
  marketday: { tune: [[0, 349.2, .13], [.16, 466.2, .2]], chord: [349.2, 466.2], flare: 1900, ring: 3.2, soft: 1.02, attack: .009, scoop: .96, least: .2, level: .108 },
  // It has a handle that somebody turns: ah-oo-gah.
  greatgrandad: { tune: [[0, 205, .98]], chord: [], flare: 1050, ring: 3.6, soft: .6, attack: .03, scoop: 1, least: .05, level: .19,
    bend: [[0, .62], [.13, .98], [.36, 1.02], [.47, 1.52], [.7, 1.55], [.82, .98], [1, .6]], mouth: { hz: [[0, 620], [.3, 800], [.55, 1250], [.74, 1150], [1, 560]], q: 1.8 } },
  // A little trumpet for every wheel, one after the other, like feet.
  centopiedi: { tune: [[0, 311.1, .05], [.07, 349.2, .05], [.14, 392, .05], [.21, 440, .05], [.28, 466.2, .05], [.35, 523.3, .16]], chord: [311.1, 392, 523.3], flare: 2000, ring: 3, soft: 1.1, attack: .007, scoop: .98, least: .3, level: .098 },
  // The bell that calls to dinner.
  soupkitchen: { tune: [[0, 932.3, .07], [.15, 932.3, .07], [.3, 932.3, .07], [.45, 1174.7, .24]], chord: [932.3, 1174.7], flare: 3300, ring: 5, soft: 1, attack: .003, scoop: 1, least: .26, level: .1 },
  soletrader: { tune: [], chord: [196], flare: 821, ring: 2, soft: .7, attack: .028, scoop: 1.3, least: .14, level: .14 },
  stilts: { tune: [], chord: [122, 163], flare: 890, ring: 3.2, soft: .97, attack: .038, scoop: .74, least: .47, level: .12 },
  pogo: { tune: [], chord: [239, 361, 482], flare: 1260, ring: 2.6, soft: .91, attack: .016, scoop: .82, least: .23, level: .102 },
  sixpence: { tune: [], chord: [149, 183, 221], flare: 1060, ring: 4.6, soft: 1, attack: .029, scoop: .72, least: .32, level: .101 },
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
  lighthouse: { cabinHz: 7600, cabinTail: .7, tail: .96, body: 1, outsideHz: 9400, free: true, ground: 1.15, lever: 1.2 },
  elbows: { cabinHz: 7600, cabinTail: .7, tail: .92, body: 1, outsideHz: 9100, free: true, ground: 1.1, lever: 1.3 },
  carryon: { cabinHz: 7900, cabinTail: .7, tail: .96, body: 1.02, outsideHz: 9800, free: true, ground: 1.05, lever: 1.1 },
  organetto: { cabinHz: 7800, cabinTail: .7, tail: .96, body: 1, outsideHz: 9900, free: true, ground: 1.05, lever: 1.05 },
  teaspoon: { cabinHz: 8800, cabinTail: .7, tail: .88, body: 1.08, outsideHz: 11200, free: true, ground: 1.05, lever: 1.7 },
  longweekend: { cabinHz: 8200, cabinTail: .7, tail: 1, body: 1.06, outsideHz: 9800, free: true, ground: 1.2, lever: 1.3 },
  fullenglish: { cabinHz: 7400, cabinTail: .7, tail: .95, body: .96, outsideHz: 9000, free: true, ground: 1.1, lever: 1 },
  boilwash: { cabinHz: 8300, cabinTail: .7, tail: .96, body: 1.05, outsideHz: 11000, free: true, ground: 1.05, lever: 1.2 },
  secondwind: { cabinHz: 9200, cabinTail: 0, tail: 0, body: 0, outsideHz: 11200, free: true, ground: 1.3, lever: 0 },
  kettle: { cabinHz: 8600, cabinTail: .7, tail: .9, body: 1, outsideHz: 10400, free: true, ground: 1.5, lever: 0 },
  toaster: { cabinHz: 8600, cabinTail: .7, tail: .96, body: 1.06, outsideHz: 11400, free: true, ground: 1.05, lever: 1.3 },
  settee: { cabinHz: 6200, cabinTail: .75, tail: .9, body: .92, outsideHz: 8200, free: true, ground: 1.05, lever: .9 },
  tembo: { cabinHz: 7300, cabinTail: .7, tail: .95, body: .98, outsideHz: 9300, free: true, ground: 1.15, lever: 1.05 },
  tabby: { cabinHz: 7900, cabinTail: .7, tail: .95, body: 1, outsideHz: 10200, free: true, ground: 1.05, lever: 1 },
  carousel: { cabinHz: 8500, cabinTail: .7, tail: .98, body: 1.05, outsideHz: 10600, free: true, ground: 1.2, lever: 1.1 },
  buspass: { cabinHz: 8900, cabinTail: .7, tail: .97, body: 1, outsideHz: 11300, free: true, ground: 1.15, lever: 1.1 },
  collie: { cabinHz: 8900, cabinTail: .7, tail: .97, body: 1, outsideHz: 11300, free: true, ground: 1.15, lever: 1.1 },
  bog: { cabinHz: 8900, cabinTail: .7, tail: .97, body: 1, outsideHz: 11300, free: true, ground: 1.15, lever: 1.1 },
  six: { cabinHz: 8900, cabinTail: .7, tail: .97, body: 1, outsideHz: 11300, free: true, ground: 1.15, lever: 1.1 },
  candles: { cabinHz: 8900, cabinTail: .7, tail: .97, body: 1, outsideHz: 11300, free: true, ground: 1.15, lever: 1.1 },
  sidekick: { cabinHz: 7800, cabinTail: .72, tail: 1, body: .95, outsideHz: 9400, free: true, ground: 1.15, lever: 1.1 },
  dafter: { cabinHz: 1240, cabinTail: 0.83, tail: 1.22, body: 1.14, outsideHz: 6100, free: true, lever: 0.58 },
  marketday: { cabinHz: 1420, cabinTail: 0.78, tail: 1.08, body: 1.09, outsideHz: 7000, free: true, lever: 0.74 },
  greatgrandad: { cabinHz: 1310, cabinTail: 0.81, tail: 1.14, body: 1.11, outsideHz: 5700, free: true, lever: 0.6 },
  centopiedi: { cabinHz: 1360, cabinTail: 0.8, tail: 1.18, body: 1.12, outsideHz: 6500, free: true, lever: 0.62 },
  soupkitchen: { cabinHz: 1180, cabinTail: 0.86, tail: 1.2, body: 1.16, outsideHz: 5200, free: true, lever: 0.56 },
  soletrader: { cabinHz: 9100, cabinTail: .8, tail: .63, body: .78, outsideHz: 10500, free: true, ground: .91, lever: 0 },
  stilts: { cabinHz: 1090, cabinTail: .91, tail: 1.21, body: 1.24, outsideHz: 4900, free: true, lever: .61 },
  pogo: { cabinHz: 2120, cabinTail: .92, tail: 1.3, body: 1.17, outsideHz: 7400, free: true, lever: .51 },
  sixpence: { cabinHz: 1370, cabinTail: .87, tail: 1.23, body: 1.21, outsideHz: 6000, free: true, lever: .47 },
};
