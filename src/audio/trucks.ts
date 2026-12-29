/** The voices of the trucks: five large diesels. In fancy dress (shed.ts) each has the same engine. */
import type { TRUCKS } from '../contracts';
import type { EngineVoice } from './engine-model';

/** the old vans of the career, and the taxi */
export const diesel: EngineVoice = {
  cylinders: 4, runners: [1.3, 1.52, 1.24, 1.46], transmission: [1.12, 0.92, 1.05, 0.9],
  pulseMs: 9, pressureScale: 1.05, riseMs: 0.035, decayMs: 1.5, reboundMs: 2.7, pipeMs: 7.3, shellMs: 2.5, pipeReflect: 0.3,
  collectorDamping: 0.6, intake: 0.62, jitter: 70, roughness: 0.22, loadMs: 16, spoolMs: 130, turbos: 1, mesh: 1.2, bass: 0.1,
  whistle: [340, 1700, 0.036, 300, 900], shrink: 0.15, howl: [150, 0, 0.7, 0.25], edge: 0.5, rattle: 7, level: 0.8,
};

export const TRUCK_VOICES: Record<(typeof TRUCKS)[number], EngineVoice> = {
  // Two sixes, each as large as a wardrobe, that never quite agree on the beat. Three turbochargers over each, and a sneeze at every gear. (`turbos: 4` is how several of them whistle together.)
  daft: {
    ...diesel, cylinders: 6, runners: [2.1, 2.34, 1.98, 2.28, 2.06, 2.41], transmission: [1.12, 0.9, 1.08, 0.88, 1.1, 0.92],
    pulseMs: 14, pressureScale: 1.06, riseMs: 0.06, decayMs: 2.3, reboundMs: 4.2, pipeMs: 11.5, shellMs: 5.2, pipeReflect: 0.36,
    collectorDamping: 0.52, intake: 0.7, jitter: 34, roughness: 0.16, loadMs: 22, spoolMs: 210, turbos: 4, mesh: 1.1, bass: 1.2,
    whistle: [310, 2050, 0.2, 420, 1300], valve: [8, 620, 1.25], howl: [96, 14, 0.6, 0.4], pops: [[0.5, 0.02], [0.34, 0.1], [0.4, 0.21]], shrink: 0.1, edge: 0.6, rasp: 0.7, rattle: 4, twin: 0.017, level: 0.33,
  },
  // A small six that is always busy, with the quick whistle of one turbo
  leek: {
    ...diesel, cylinders: 6, runners: [1.32, 1.58, 1.9, 1.36, 1.62, 1.86], transmission: [1.36, 1.02, 0.66, 1.3, 0.98, 0.7],
    pulseMs: 9.6, pressureScale: 1.04, riseMs: 0.04, decayMs: 1.62, reboundMs: 3, pipeMs: 6.4, shellMs: 3.1, pipeReflect: 0.33,
    collectorDamping: 0.57, intake: 0.66, jitter: 58, roughness: 0.19, loadMs: 15, spoolMs: 105, turbos: 1, mesh: 1.45, bass: 0.35,
    whistle: [430, 1900, 0.075, 420, 1100], valve: [2, 1150, 0.5], howl: [138, 5, 0.65, 0.3], shrink: 0.13, edge: 0.52, rattle: 8.5, level: 0.62,
  },
  // A slow, deep six that one can count, and straight gears that sing in every one of them
  grandad: {
    ...diesel, cylinders: 6, runners: [1.9, 2.72, 1.82, 2.6, 1.98, 2.8], transmission: [1.52, 0.52, 1.2, 0.72, 1.4, 0.56],
    pulseMs: 13.5, pressureScale: 1.05, riseMs: 0.055, decayMs: 2.2, reboundMs: 3.9, pipeMs: 12.4, shellMs: 4.6, pipeReflect: 0.42,
    collectorDamping: 0.5, intake: 0.74, jitter: 70, roughness: 0.22, loadMs: 24, spoolMs: 170, turbos: 1, mesh: 2.2, bass: 0.95,
    whistle: [260, 1250, 0.03, 420, 1200], howl: [84, 12, 0.55, 0.4], shrink: 0.08, edge: 0.44, rattle: 6.5, level: 0.52,
  },
  // Eight in a V, two banks that never answer in turn: it burbles at the lights and drones across the plain
  millepiedi: {
    ...diesel, cylinders: 8, runners: [1.5, 2.9, 1.62, 1.44, 2.98, 2.8, 1.55, 3.06], transmission: [1.28, 0.74, 1.16, 1.24, 0.7, 0.8, 1.22, 0.76],
    pulseMs: 11.2, pressureScale: 1.08, riseMs: 0.06, decayMs: 2, reboundMs: 3.7, pipeMs: 8.8, shellMs: 4.1, pipeReflect: 0.3,
    collectorDamping: 0.5, intake: 0.72, jitter: 62, roughness: 0.2, loadMs: 19, spoolMs: 150, turbos: 2, mesh: 1.5, bass: 1,
    whistle: [330, 1700, 0.085, 420, 1200], valve: [4, 820, 0.8], howl: [104, 11, 0.55, 0.55], shrink: 0.14, edge: 0.56, rasp: 0.45, rattle: 4.5, level: 0.4,
  },
  // Six with long strokes. The house behind the cab swallows most of the noise
  kitchensink: {
    ...diesel, cylinders: 6, runners: [2, 2.01, 1.99, 2, 2.01, 1.99], transmission: [1, 1.01, 0.99, 1, 1.01, 0.99],
    pulseMs: 13, pressureScale: 1.02, riseMs: 0.07, decayMs: 2.4, reboundMs: 4, pipeMs: 10.2, shellMs: 5.4, pipeReflect: 0.25,
    collectorDamping: 0.66, intake: 0.5, jitter: 40, roughness: 0.17, loadMs: 24, spoolMs: 180, turbos: 1, mesh: 1.25, bass: 1.1,
    whistle: [290, 1450, 0.055, 420, 1300], valve: [3, 700, 0.7], howl: [78, 9, 0.6, 0.35], shrink: 0.08, edge: 0.4, rattle: 5.5, level: 0.5,
  },
};
