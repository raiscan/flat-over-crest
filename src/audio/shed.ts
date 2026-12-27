/** The voices of the things from the shed: their engines, their horns and how loud the world is around them. */
import type { ShedCar } from '../contracts';
import type { EngineVoice } from './engine-model';
import type { HornSpec } from './horn';
import type { CarSound } from './mixer';

/** on top of the voice of the first car */
export const SHED_VOICES: Record<ShedCar, Partial<EngineVoice>> = {
  runnerbean: { runners: [1.1, 1.72, 1.64, 1.03], pulseMs: 5.9, riseMs: .31, decayMs: 1.12, reboundMs: 1.3, pipeMs: 3.8, shellMs: 1.8, pipeReflect: .28, intake: .8, jitter: 128, roughness: .2, loadMs: 9, turbos: 0, mesh: 2.2, bass: .05, rattle: 1.4, level: .8 },
  royal: { runners: [.9, 1.5, 1.42, .96], pulseMs: 6.4, riseMs: .36, decayMs: 1.3, reboundMs: 1.5, pipeMs: 4.4, shellMs: 2.1, pipeReflect: .22, intake: .9, jitter: 170, roughness: .27, loadMs: 11, turbos: 0, mesh: 2.6, bass: .04, rattle: 2.4, level: .78 },
  potato: { cylinders: 2, runners: [.8, 1.0], transmission: [1.1, .9], pulseMs: 6.8, riseMs: .2, decayMs: 1.2, reboundMs: 1.6, pipeMs: 2.4, shellMs: 1.2, pipeReflect: .34, intake: 1.1, jitter: 150, roughness: .24, loadMs: 6, turbos: 0, mesh: .8, bass: .16, rattle: 1.9, level: .8 },
  fishtank: { cylinders: 6, runners: [1.4, 1.9, 1.5, 1.8, 1.45, 1.95], transmission: [1.1, .9, 1.05, .95, 1.12, .88], pulseMs: 7.6, riseMs: .42, decayMs: 1.6, reboundMs: 2.2, pipeMs: 6.6, shellMs: 3.2, pipeReflect: .52, intake: .5, jitter: 120, roughness: .2, loadMs: 18, turbos: 0, mesh: 2.9, bass: .8, rattle: 3.1, level: .84 },
  puddle: { cylinders: 1, runners: [.52], transmission: [1], pulseMs: 5.1, riseMs: .08, decayMs: .8, reboundMs: 1.1, pipeMs: 2.9, shellMs: 1.3, pipeReflect: .4, intake: 1.2, jitter: 90, roughness: .12, loadMs: 4, turbos: 0, mesh: .9, bass: .2, rattle: .9, level: .74 },
  margherita: { cylinders: 1, runners: [.38], transmission: [1], pulseMs: 3.4, riseMs: .12, decayMs: .7, reboundMs: .9, pipeMs: 1.9, shellMs: 1, pipeReflect: .3, intake: .9, jitter: 130, roughness: .16, loadMs: 5, turbos: 0, mesh: 1.7, bass: 0, rattle: 1.3, level: .7 },
  sidekick: { cylinders: 2, runners: [1.05, 1.32], transmission: [1.12, .88], pulseMs: 7.1, riseMs: .16, decayMs: 1.25, reboundMs: 1.7, pipeMs: 4.9, shellMs: 2, pipeReflect: .44, intake: .85, jitter: 210, roughness: .3, loadMs: 8, turbos: 0, mesh: 1.1, bass: .3, rattle: 1.7, level: .8 },
};

const toot = (...chord: number[]): HornSpec => ({ tune: [], chord, flare: 2600, ring: 3, soft: 1.2, attack: .006, scoop: .97, least: .17, level: .15 / Math.sqrt(chord.length) });
export const SHED_HORNS: Record<ShedCar, HornSpec> = {
  runnerbean: toot(622, 659), royal: toot(494), potato: toot(233, 294), fishtank: toot(147, 175), puddle: toot(784), margherita: toot(880, 932), sidekick: toot(392, 415),
};

export const SHED_SOUNDS: Record<ShedCar, CarSound> = {
  runnerbean: { cabinHz: 6400, cabinTail: .7, tail: .95, body: 1.06, outsideHz: 8800, free: true, ground: 1.1 },
  royal: { cabinHz: 2300, cabinTail: .62, tail: .9, body: 1.14, outsideHz: 8100, free: true, lever: 1.2 },
  potato: { cabinHz: 7400, cabinTail: .7, tail: .9, body: 1, outsideHz: 9100, free: true, ground: 1.2 },
  fishtank: { cabinHz: 3900, cabinTail: .85, tail: 1.1, body: .82, outsideHz: 7000, free: true, lever: .7 },
  puddle: { cabinHz: 8200, cabinTail: .7, tail: .92, body: 1.05, outsideHz: 10400, free: true, ground: 1.15, lever: 1.4 },
  margherita: { cabinHz: 8000, cabinTail: .7, tail: .88, body: 1.1, outsideHz: 9900, free: true, ground: 1.15, lever: 1.45 },
  sidekick: { cabinHz: 7800, cabinTail: .72, tail: 1, body: .95, outsideHz: 9400, free: true, ground: 1.15, lever: 1.1 },
};
