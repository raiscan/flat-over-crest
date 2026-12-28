import type { CarId } from '../contracts';
import { makeMotorModel, type MotorVoice } from './motor-model';
import { SHED_VOICES } from './shed';

export interface EngineVoice {
  cylinders: number;
  /** the exhaust port opens every turn */ twoStroke?: boolean;
  /** cylinders that don't fire at even distances: how long until the next one, for each, 1 being even. They add up to the number of cylinders */ gaps?: number[];
  /** an old engine that misses a beat now and then at idle */ cough?: boolean;
  /** a two-stroke with the throttle shut: too little in the cylinder to catch. Most beats go missing, the note goes thin, ring-ding-ding, and it has to clear its throat when the throttle opens. About 1 for a single; more for many small cylinders at high revs, or the missing beats run together into a buzz */ dings?: number;
  /** a four-stroke with the throttle shut: how often what is left goes off in the pipe, 0 to 1 */ burbles?: number;
  /** in the order of firing: milliseconds through each cylinder's own pipe to where the pipes meet, and how much arrives there */
  runners: number[];
  transmission: number[];
  pulseMs: number;
  pressureScale: number;
  riseMs: number;
  decayMs: number;
  reboundMs: number;
  pipeMs: number;
  shellMs: number;
  pipeReflect: number;
  collectorDamping: number;
  intake: number;
  jitter: number;
  roughness: number;
  loadMs: number;
  spoolMs: number;
  turbos: number;
  /** The standard belt runs until another compressor is fitted. */ blower?: boolean;
  mesh: number;
  bass: number;
  /** how loud the exhaust is as a whole */ level?: number;
  /** how much steeper the front of a pulse gets under load, 0 to 1 */ edge?: number;
  /** pulses get shorter as the revs climb (exponent) */ shrink?: number;
  /** a resonance that climbs with the revs: Hz when standing, Hz more every 1000 rpm, damping, strength; and the rpm where it wakes up */ howl?: [number, number, number, number, number?];
  /** takes the rumble out: 0 to 1 */ lean?: number;
  /** torn gas under load */ rasp?: number;
  /** the note of the turbine: Hz when idle, Hz at full boost, level; and how long it takes to speed up and to run down, ms */ whistle?: [number, number, number, number, number];
  /** no dump valve: the compressor surges when the foot comes off. Level, beats a second at first and at last, seconds */ surge?: [number, number, number, number];
  /** a dump valve: level, Hz, seconds */ valve?: [number, number, number];
  /** petrol burnt in the exhaust while the foot is off, to keep the turbine awake: level, bangs a second, seconds */ antilag?: [number, number, number];
  /** bangs when the foot comes off: level, seconds later */ pops?: [number, number][];
  /** a bang at an upshift under boost */ bang?: number;
  /** a crack at every upshift */ crack?: number;
  /** a gearbox so quick that half of the cylinders go off late at every upshift: how hard, seconds */ brap?: [number, number];
  /** an electric motor on the gearbox: how loud it whines */ motor?: number;
  /** no turbocharger in the way: from so many rpm on, under load, the pulses tear. rpm, how much */ tear?: [number, number];
  /** how loud valves, chain and everything loose clatter */ rattle?: number;
  /** the same engine twice, and the second one runs by this share faster: the two beat against each other */ twin?: number;
  /** a second, wilder camshaft: rpm where it takes over, rpm where it lets go again, how much more air it lets through */ cam?: [number, number, number];
  /** no engine at all: motor-model.ts makes the sound, out of these numbers and none of the others */ electric?: MotorVoice;
}

const vesper: EngineVoice = {
  cylinders: 4, runners: [0.92, 2.53, 1.13, 2.21], transmission: [1.11, 0.84, 1.06, 0.83],
  pulseMs: 4.8, pressureScale: 1, riseMs: 0.13, decayMs: 0.66, reboundMs: 1.65,
  pipeMs: 4.9, shellMs: 2.55, pipeReflect: 0.61, collectorDamping: 0.56, intake: 0.67,
  jitter: 108, roughness: 0.14, loadMs: 11, spoolMs: 65, turbos: 1, mesh: 1, bass: 0,
  valve: [1, 1500, 0.34], bang: 0.55,
};

/** the old vans of the career, and the taxi */
const diesel: EngineVoice = {
    cylinders: 4, runners: [1.3, 1.52, 1.24, 1.46], transmission: [1.12, 0.92, 1.05, 0.9],
    pulseMs: 9, pressureScale: 1.05, riseMs: 0.035, decayMs: 1.5, reboundMs: 2.7, pipeMs: 7.3, shellMs: 2.5, pipeReflect: 0.3,
    collectorDamping: 0.6, intake: 0.62, jitter: 70, roughness: 0.22, loadMs: 16, spoolMs: 130, turbos: 1, mesh: 1.2, bass: 0.1,
    whistle: [340, 1700, 0.036, 300, 900], shrink: 0.15, howl: [150, 0, 0.7, 0.25], edge: 0.5, rattle: 7, level: 0.8,
  };

/** every car has an engine of its own, and the old vans of the career for grown-ups share a diesel */
export type EngineId = CarId | 'diesel';
export const engineVoices: Record<EngineId, EngineVoice> = {
  ...SHED_VOICES,
  vesper,
  tarn: {
    ...vesper, runners: [0.68, 3.53, 0.94, 2.94], transmission: [1.26, 0.72, 1.12, 0.77],
    pressureScale: 1.11, pipeMs: 5.8, pipeReflect: 0.72, jitter: 165, roughness: 0.21,
    mesh: 0.94, bass: 0.13,
    valve: [0.75, 1350, 0.34], pops: [[0.8, 0.035], [0.55, 0.151], [0.36, 0.265]], bang: 0.7, edge: 0.35, rasp: 1,
  },
  rattlebag: {
    cylinders: 6, runners: [.56, 1.21, .61, 1.11, .52, 1.29], transmission: [1.12, .83, 1.16, .8, 1.13, .82],
    pulseMs: 3.12, pressureScale: 1.19, riseMs: .046, decayMs: .49, reboundMs: 1.34, pipeMs: 2.71, shellMs: 1.29, pipeReflect: .43,
    collectorDamping: .44, intake: .94, jitter: 98, roughness: .14, loadMs: 4, spoolMs: 65, turbos: 0, mesh: 1.23, bass: .12,
    tear: [4900, .85], rattle: 1.3, shrink: .31, howl: [470, 170, .84, .29], pops: [[.58, .022], [.26, .108]], crack: .74, edge: .94, level: .68,
  },
  // Sixteen on four turbos: perfectly even, all of it low, and a long sigh.
  trophee: {
    cylinders: 16, runners: [0.814, 1.6, 2.03, 1.6], transmission: [0.976, 0.502, 0.5, 1.54],
    pulseMs: 1.21, pressureScale: 1.16, riseMs: 0.25, decayMs: 0.46, reboundMs: 0.71,
    pipeMs: 8.24, shellMs: 4.35, pipeReflect: 0.648, collectorDamping: 0.561, intake: 0.21,
    jitter: 37, roughness: 0.046, loadMs: 21, spoolMs: 128, turbos: 4, mesh: 0.48, bass: 1.5,
    valve: [2.6, 620, 1.05], bang: 0, edge: 0.25, whistle: [240, 1150, 0.036, 240, 700], level: 0.66,
  },
  givre: {
    cylinders: 4, runners: [.51, .79, .59, .73], transmission: [1.04, .93, 1.06, .94],
    pulseMs: 3.29, pressureScale: 1.09, riseMs: .092, decayMs: .57, reboundMs: .919, pipeMs: 2.39, shellMs: 1.42, pipeReflect: .57,
    collectorDamping: .39, intake: .96, jitter: 93, roughness: .14, loadMs: 5.9, spoolMs: 60, turbos: 0, mesh: .91, bass: .013,
    shrink: .36, edge: .88, rattle: 1.55, tear: [3970, 1.22], howl: [530, 123, .62, .23], pops: [[.4, .035], [.31, .163]], level: .74,
  },
  bousculade: {
    ...vesper, runners: [.247, .399, .297, .366], transmission: [1.12, .88, 1.07, .93],
    pulseMs: 2.91, pressureScale: 1.23, riseMs: .103, decayMs: .613, reboundMs: 1.17, pipeMs: 2.06, shellMs: 1.33,
    pipeReflect: .43, collectorDamping: .69, intake: 1.17, jitter: 115, roughness: .19, loadMs: 6.1, spoolMs: 104,
    mesh: 1.58, bass: .093, edge: .91, rattle: 1.73, howl: [515, 157, .46, .23], crack: .77, whistle: [540, 2670, .064, 520, 1050],
    valve: undefined, surge: [1.32, 21, 6.73, .94], antilag: undefined, bang: .84, level: .72,
  },
  // Two banks of five that breathe a little differently: the scream is five beats a turn, and under it two and a half.
  dorata: {
    cylinders: 10,
    runners: [0.717, 0.854, 0.747, 0.834, 0.697, 0.884, 0.737, 0.824, 0.687, 0.874],
    transmission: [1.3, 0.7, 1.33, 0.686, 1.26, 0.721, 1.33, 0.693, 1.29, 0.7],
    pulseMs: 2.4, pressureScale: 1.17, riseMs: 0.054, decayMs: 0.8, reboundMs: 0.5,
    pipeMs: 3.75, shellMs: 1.41, pipeReflect: 0.414, collectorDamping: 0.39, intake: 0.63,
    jitter: 51, roughness: 0.06, loadMs: 4.5, spoolMs: 65, turbos: 0, mesh: 0.59, bass: 0.02,
    pops: [[0.75, 0.016], [0.45, 0.107]], crack: 0.95, edge: 0.8, shrink: 0.279, howl: [500, 160, 0.911, 0.293], level: 0.58,
  },
  pietrisco: {
    cylinders: 10, runners: [.707, 1.002, .473, .964, .549, .797, .624, .883, .534, 1.022],
    transmission: [1.23, .75, 1.2, .78, 1.22, .77, 1.25, .75, 1.2, .79],
    pulseMs: 2.02, pressureScale: 1.19, riseMs: .042, decayMs: .61, reboundMs: .608, pipeMs: 3.3, shellMs: 1.544,
    pipeReflect: .35, collectorDamping: .645, intake: 1.08, jitter: 33, roughness: .067, loadMs: 3.8, spoolMs: 45, turbos: 0,
    mesh: .46, bass: .043, edge: .74, shrink: .24, howl: [644, 259, .81, .39, 4160], rasp: .81,
    pops: [[.39, .018], [.29, .113]], crack: .75, level: .638,
  },
  soprabito: {
    cylinders: 12, runners: [1.04, 1.423, 1.1, 1.374, 1.132, 1.435, 1.08, 1.454, 1.122, 1.396, 1.061, 1.49],
    transmission: [1.26, .79, 1.16, .81, 1.27, .74, 1.24, .81, 1.21, .68, 1.17, .86],
    pulseMs: 2.86, pressureScale: 1.24, riseMs: .082, decayMs: .694, reboundMs: .937, pipeMs: 6.17, shellMs: 2.74,
    pipeReflect: .53, collectorDamping: .54, intake: .91, jitter: 66, roughness: .125, loadMs: 8.9, spoolMs: 78, turbos: 0,
    mesh: .942, bass: .139, edge: .59, shrink: .213, howl: [388, 161, .62, .29], rasp: .81, rattle: 1.78,
    pops: [[.54, .025], [.26, .206]], crack: .65, level: .604,
  },
  // Six cylinders across the car, open trumpets behind the seats: hoarse below, a howl above.
  lama: {
    cylinders: 6, runners: [0.949, 0.738, 0.999, 0.698, 0.919, 0.788], transmission: [1.3, 0.65, 1.26, 0.67, 1.34, 0.63],
    pulseMs: 3.58, pressureScale: 1.2, riseMs: 0.062, decayMs: 0.25, reboundMs: 1.8,
    pipeMs: 3.33, shellMs: 1.62, pipeReflect: 0.165, collectorDamping: 0.75, intake: 0.86,
    jitter: 86, roughness: 0.1, loadMs: 5, spoolMs: 65, turbos: 0, mesh: 0.72, bass: 0.06,
    pops: [[0.6, 0.014], [0.42, 0.1], [0.28, 0.17]], crack: 0.5, edge: 0.85, shrink: 0.466, howl: [600, 40, 0.45, 0.192], rasp: 1.2, level: 0.66,
  },
  sbuffo: {
    cylinders: 4, runners: [.36, .63, .41, .57], transmission: [1.07, .94, 1.04, .95], blower: true,
    pulseMs: 3.21, pressureScale: 1.16, riseMs: .069, decayMs: .495, reboundMs: 1.04, pipeMs: 2.78, shellMs: 1.53, pipeReflect: .64,
    collectorDamping: .47, intake: .92, jitter: 88, roughness: .116, loadMs: 4.3, spoolMs: 13, turbos: 0, mesh: .83, bass: .088,
    tear: [3740, 1.01], shrink: .29, edge: .91, rattle: 1.46, howl: [457, 176, .75, .26], pops: [[.48, .031], [.23, .212]], crack: .72, level: .687,
  },
  // Four pipes of nearly one length, and slow, round pulses: a tight, warm growl.
  dado: {
    ...vesper, runners: [1.1, 1, 1.37, 1], transmission: [0.977, 0.85, 1.2, 0.85],
    pulseMs: 8, pressureScale: 1.05, riseMs: 0.9, decayMs: 2.2, pipeMs: 4.7, shellMs: 2.2, pipeReflect: 0.348,
    collectorDamping: 0.716, intake: 0.74, jitter: 72, roughness: 0.1, mesh: 0.9, bass: 0.104,
    valve: [0.95, 1750, 0.26], pops: [[0.4, 0.12], [0.3, 0.2], [0.22, 0.33], [0.16, 0.42]], bang: 0.55, reboundMs: 1.21,
    edge: 0.3, shrink: 0.3, whistle: [320, 1650, 0.042, 240, 520], level: 0.78,
  },
  // Five in a row on one huge turbo: they never come out even, and the pipe howls higher the faster they turn.
  bock: {
    // Fires 1-2-4-5-3 into one collector at the third pipe: the outer pipes are long, the middle one short.
    cylinders: 5, runners: [1.59, 1.09, 1.17, 1.69, 1.45], transmission: [0.6, 0.6, 0.763, 0.6, 1.35],
    pulseMs: 4.2, pressureScale: 1.02, riseMs: 0.14, decayMs: 1, reboundMs: 1.1,
    pipeMs: 2.83, shellMs: 2.05, pipeReflect: 0.412, collectorDamping: 0.345, intake: 0.7,
    jitter: 110, roughness: 0.12, loadMs: 9, spoolMs: 90, turbos: 1, mesh: 0.86, bass: 0,
    edge: 0.75, shrink: 0.45, howl: [150, 52, 0.8, 0.45], rasp: 1.5,
    whistle: [260, 1750, 0.05, 420, 1100], surge: [1.5, 21, 7.5, 1.15], antilag: [0.62, 7, 0.8], bang: 0.85, level: 1.02,
  },
  // Five cylinders fire into one collector. A long silencer softens the high notes, but it still tells the five apart.
  luggage: {
    ...vesper, cylinders: 5, runners: [1.685, 1.371, 1.452, 1.756, 1.55], transmission: [1.49, .805, .778, .75, .737],
    pulseMs: 5.68, pressureScale: 1.07, riseMs: .251, decayMs: .936, reboundMs: 1.9, pipeMs: 5.51, shellMs: 2.36,
    pipeReflect: .468, collectorDamping: .655, intake: .685, jitter: 65, roughness: .119, mesh: .86, bass: .18,
    edge: .318, shrink: .415, howl: [330, 45, .728, .4], rasp: 1.39, whistle: [410, 2340, .047, 260, 855],
    surge: [1.15, 25, 4.5, .87], valve: [1.29, 1920, .34], spoolMs: 94, bang: .52, level: .824,
  },
  // A flat four breathing through pipes of very different length.
  fubuki: {
    // Fires 1-3-2-4: two through short pipes on the right, then two through long ones from the left. That is the burble.
    ...vesper, runners: [1.1, 1.2, 3.42, 3.28], transmission: [0.968, 1.07, 0.982, 0.822],
    pulseMs: 6.2, pressureScale: 1.05, riseMs: 0.4, decayMs: 1.6, reboundMs: 3,
    pipeMs: 6.32, shellMs: 2.95, pipeReflect: 0.534, collectorDamping: 0.81, intake: 0.52,
    jitter: 150, roughness: 0.17, mesh: 0.8, bass: 0.4, edge: 0.35, shrink: 0.3,
    whistle: [420, 2050, 0.028, 190, 420], valve: [1.5, 1150, 0.42], bang: 0.62,
  },
  // Two short branches and two long, with a deep silencer under the load floor.
  treeline: {
    ...vesper, runners: [1.23, 1.13, 3.89, 3.64], transmission: [.976, .958, 1.011, 1.043],
    pulseMs: 6.89, pressureScale: 1.03, riseMs: .324, decayMs: .92, reboundMs: 2.75, pipeMs: 5.89, shellMs: 3.35,
    pipeReflect: .426, collectorDamping: .758, intake: .61, jitter: 124, roughness: .136, mesh: .61, bass: .37, edge: .29, shrink: .36,
    whistle: [318, 1830, .033, 157, 550], valve: [1.22, 1400, .34], bang: .47, level: .88,
  },
  // Four in a row with fuel burning in the manifold: even, hard and angry.
  oni: {
    // Fires 1-3-4-2 through four pipes of one length: nothing between the beats, and nothing to soften them.
    ...vesper, runners: [1.05, 0.973, 1.08, 1.01], transmission: [1.15, 0.953, 1.11, 0.85],
    pulseMs: 3.6, pressureScale: 1.1, riseMs: 0.09, decayMs: 0.25, reboundMs: 1.8, pipeMs: 1.4, shellMs: 1.75, pipeReflect: 0.0668,
    collectorDamping: 0.68, intake: 0.6, jitter: 120, roughness: 0.16, spoolMs: 40, mesh: 1.05, bass: 0,
    edge: 0.8, shrink: 0.3, lean: 0, rasp: 1, howl: [600, 31.9, 0.903, 0.368],
    whistle: [520, 2500, 0.03, 130, 600], valve: [1.25, 2500, 0.17], antilag: [0.8, 13, 1.25], bang: 0.85, level: 0.88,
  },
  // A large four with a slow turbine and a deep silencer. The two outer pipes meet behind the inner ones.
  foldaway: {
    ...vesper, runners: [2.214, 1.39, 1.954, 1.171], transmission: [.851, 1.11, .717, 1.312],
    pulseMs: 7.46, pressureScale: 1.112, riseMs: .385, decayMs: 1.515, reboundMs: 2.719, pipeMs: 5.23, shellMs: 3.26,
    pipeReflect: .572, collectorDamping: .734, intake: .779, jitter: 109, roughness: .152, mesh: .991, bass: .35, edge: .22,
    whistle: [405, 1850, .046, 301, 865], surge: [1.23, 18, 4.1, .75], valve: [1.04, 1360, .35], spoolMs: 105, bang: .38, level: .78,
  },
  // An even-fire six with the two banks reaching one large box by different routes.
  tentpeg: {
    ...vesper, cylinders: 6, runners: [1.207, 1.68, 1.265, 1.619, 1.174, 1.742], transmission: [1.29, .719, 1.318, .71, 1.33, .682],
    pulseMs: 6.87, pressureScale: 1.13, riseMs: .353, decayMs: 1.48, reboundMs: 2.31, pipeMs: 4.43, shellMs: 2.964,
    pipeReflect: .454, collectorDamping: .684, intake: .98, jitter: 74, roughness: .125, mesh: .72, bass: .29, turbos: 0,
    edge: .344, shrink: .339, rasp: 1.15, tear: [4650, .75], pops: [[.31, .048], [.21, .174]], level: .759,
  },
  // Small, highly strung and not quite even; the rest of the song is gears and an electric motor.
  baram: {
    ...vesper, runners: [2.08, 1.94, 1.97, 1.89], transmission: [1.36, 0.68, 1.34, 0.7],
    pulseMs: 3.4, pressureScale: 1.1, riseMs: 0.07, decayMs: 0.2, reboundMs: 2, pipeMs: 2.44, shellMs: 1.85, pipeReflect: 0.05,
    collectorDamping: 0.53, intake: 0.5, jitter: 66, roughness: 0.12, loadMs: 7, spoolMs: 45, mesh: 1.75, bass: 0.03,
    valve: [0.9, 2200, 0.14], pops: [[0.55, 0.02], [0.4, 0.09], [0.3, 0.15]], crack: 0.8, edge: 0.45, shrink: 0.499, lean: 0.801, rasp: 1.2, motor: 0.03, howl: [350, 20, 0.641, 0.3], level: 1,
  },
  dressrehearsal: {
    ...vesper, turbos: 0, valve: undefined, bang: undefined, electric: {
      growl: [3, 6, 12, .36], mesh: [12, .13], whine: [22, .033], sing: [6, 11, .19], rush: .246, shove: .56,
      hum: [186 / .972, 277 / .972, .027], front: .81, level: .78,
    },
  },  // A small single-cam four. The silencer takes the worst of the edge off it, but the long inlet still drones.
  feedbag: {
    ...vesper, runners: [1.12, 1.28, .89, 1.37], transmission: [.769, 1.29, .884, 1.158],
    pulseMs: 5.27, pressureScale: .97, riseMs: .371, decayMs: .631, reboundMs: 2.326, pipeMs: 5.19, shellMs: 1.977,
    pipeReflect: .429, collectorDamping: .723, intake: .926, jitter: 188, roughness: .19, loadMs: 14, mesh: 1.074, bass: .07, turbos: 0,
    edge: .325, shrink: .412, rasp: .918, pops: [[.236, .055], [.197, .162]], rattle: 1.19, level: .921,
  },
  // Four small cylinders, none like its neighbour, and a thin pipe with a hole in it: it rattles, never runs quite round, and coughs when the foot comes off.
  pip: {
    ...vesper, runners: [1.08, 1.51, 0.921, 0.613], transmission: [1.35, 0.65, 0.65, 0.65],
    pulseMs: 6.5, pressureScale: 0.92, riseMs: 0.273, decayMs: 1.2, reboundMs: 0.808, pipeMs: 5.29, shellMs: 1.35, pipeReflect: 0.542,
    collectorDamping: 0.588, intake: 0.9, jitter: 260, roughness: 0.28, loadMs: 16, spoolMs: 65, turbos: 0, mesh: 1.35, bass: 0,
    pops: [[0.2, 0.06], [0.32, 0.2]], shrink: 0.381, lean: 0.62, howl: [755, 0, 0.465, 0.335], edge: 0.25, rattle: 1.9, rasp: 0.8, level: 1.12,
  },
  // Eight big ones on a cross-shaped crank, left right right left right left left right, and each side has a stack of its own: that is the burble.
  // The bangs come at the moments when src/gfx/fx draws the flames.
  bull: {
    cylinders: 8, runners: [0.746, 3.28, 3.4, 0.646, 3.14, 0.906, 0.826, 3.38], transmission: [1.5, 0.5, 0.47, 1.58, 0.535, 1.42, 1.53, 0.485],
    pulseMs: 7.98, pressureScale: 1.24, riseMs: 0.5, decayMs: 0.5, reboundMs: 3.4, pipeMs: 4.89, shellMs: 2.9, pipeReflect: 0.1,
    collectorDamping: 0.487, intake: 0.8, jitter: 220, roughness: 0.36, loadMs: 9, spoolMs: 65, turbos: 0, mesh: 0.5, bass: 0.14,
    pops: [[1.3, 0.02], [1.05, 0.1], [1.2, 0.21], [0.85, 0.34], [0.95, 0.47], [0.55, 0.63]], crack: 1, shrink: 0.341, howl: [110, 15.2, 0.5, 0.7], edge: 0.6, rattle: 1.5, rasp: 1.3, level: 0.5,
  },
  // Two pistons rise together. They take turns to fire so the exhaust beats once a turn.
  cattlegrid: {
    ...vesper, cylinders: 2, runners: [.758, .914], transmission: [1.1, .92],
    pulseMs: 5.196, pressureScale: 1.17, riseMs: .18, decayMs: .54, reboundMs: 2.7, pipeMs: 3.2, shellMs: 1.73,
    pipeReflect: .325, collectorDamping: .51, intake: .82, jitter: 151, roughness: .184, loadMs: 7, mesh: .79,
    edge: .52, shrink: .502, whistle: [629, 3280, .029, 156, 409], valve: [1.4, 2100, .24], spoolMs: 39, rattle: .91, level: .899,
  },
  // Four pipes of four lengths: warm and rorty, and a rasp from four thousand on.
  bogey: {
    ...vesper, runners: [1.22, 3.11, 1.21, 1.06], transmission: [1.3, 0.767, 0.857, 0.7],
    pulseMs: 5.38, pressureScale: 1.02, riseMs: 0.361, decayMs: 1.4, reboundMs: 0.8, pipeMs: 2.5, shellMs: 1.95, pipeReflect: 0.111,
    collectorDamping: 0.4, intake: 0.98, jitter: 94, roughness: 0.14, loadMs: 7, spoolMs: 65, turbos: 0, mesh: 0.82, bass: 0.302,
    howl: [240, 0, 0.781, 0.119], pops: [[0.36, 0.03], [0.28, 0.16]], shrink: 0.4, edge: 0.45, rasp: 1.4, level: 0.69, tear: [3900, 1.2],
  },
  // Smooth and polite, until the second camshaft takes over just below six thousand: then it screams.
  citizen: {
    // Four pipes that become two and then one: every other beat takes the longer way.
    ...vesper, runners: [1.63, 1.6, 1.65, 1.62], transmission: [0.7, 1.22, 0.7, 1.22],
    pulseMs: 4.99, pressureScale: 1.04, riseMs: 0.4, decayMs: 1.2, reboundMs: 0.654, pipeMs: 4.75, shellMs: 1.55, pipeReflect: 0.65,
    collectorDamping: 0.85, intake: 1.08, jitter: 30, roughness: 0.03, loadMs: 5, spoolMs: 65, turbos: 0, mesh: 0.7, bass: 0,
    edge: 0.15, shrink: 0.432, pops: [[0.38, 0.02], [0.27, 0.12]], crack: 0.34, howl: [900, 130, 0.8, 0.8], cam: [5800, 5450, 0.55], level: 0.75,
  },
  highc: {
    cylinders: 4, runners: [1.12, 1.21, 1.13, 1.19], transmission: [1.04, .96, 1.03, .97],
    pulseMs: 2.78, pressureScale: 1.14, riseMs: .045, decayMs: .427, reboundMs: .882, pipeMs: 4.07, shellMs: 1.13,
    pipeReflect: .49, collectorDamping: .42, intake: 1.25, jitter: 28, roughness: .045, loadMs: 3.72, spoolMs: 51, turbos: 0,
    mesh: .73, bass: .014, edge: .82, shrink: .41, howl: [510, 202, .64, .47, 6070], tear: [6130, 1.25],
    cam: [6120, 5810, .68], pops: [[.34, .016], [.18, .13]], crack: .52, level: .674,
  },
  // A long inlet on a quiet four. With the windows down it carries a soft boom through the back of the cabin.
  curvy: {
    ...vesper, runners: [1.76, 1.62, 1.71, 1.58], transmission: [1.18, .81, 1.15, .84],
    pulseMs: 5.86, riseMs: .42, decayMs: 1.13, reboundMs: 1.29, pipeMs: 6.13, shellMs: 2.15, pipeReflect: .57,
    collectorDamping: .72, jitter: 45, roughness: .046, loadMs: 8, turbos: 0, mesh: .81, bass: .13, intake: 1.22,
    pops: [[.25, .021], [.14, .17]], crack: .29, howl: [429, 79, .78, .27], edge: .18, level: .79,
  },
  // Six cylinders out of an old ambulance and one long pipe under an empty tin box: they clatter, pull dully, and it drones.
  errand: {
    cylinders: 6, runners: [0.926, 1.21, 1.15, 1.03, 0.766, 1.41], transmission: [1.3, 0.6, 1.14, 0.66, 1.4, 0.54],
    pulseMs: 8, pressureScale: 1.04, riseMs: 0.8, decayMs: 2, reboundMs: 1.43, pipeMs: 7.87, shellMs: 2.6, pipeReflect: 0.314,
    collectorDamping: 0.896, intake: 0.72, jitter: 190, roughness: 0.26, loadMs: 12, spoolMs: 65, turbos: 0, mesh: 1.1, bass: 0,
    pops: [[0.18, 0.05]], shrink: 0.3, howl: [125, 0, 0.6, 0.4], edge: 0.2, rattle: 2.2, level: 0.75,
  },
  // The same six, but each bank blows through a pipe of its own: rounder and louder, one and a half beats a turn from either side.
  dripper: {
    cylinders: 6, runners: [1.17, 2.02, 1.27, 1.94, 1.1, 2.11], transmission: [0.4, 1.6, 0.38, 1.68, 0.416, 1.52],
    pulseMs: 8, pressureScale: 1.1, riseMs: 0.8, decayMs: 2, reboundMs: 1.29, pipeMs: 8.44, shellMs: 2.75, pipeReflect: 0.388,
    collectorDamping: 0.638, intake: 0.7, jitter: 150, roughness: 0.18, loadMs: 11, spoolMs: 65, turbos: 0, mesh: 0.9, bass: 0,
    pops: [[0.4, 0.04], [0.3, 0.2]], shrink: 0.3, howl: [324, 24.2, 0.5, 0.317], edge: 0.3, rattle: 1.4, level: 0.78,
  },
  // Six in one narrow block under one head: three beats from the near row, then three from the far one, whose pipes are longer. That is
  // the hollow growl, half and one and a half beats a turn under the three. From four thousand on it opens its throat.
  teatime: {
    cylinders: 6, runners: [1.6, 1.77, 1.54, 1.83, 1.65, 1.87], transmission: [1.33, 0.87, 1.39, 0.5, 0.765, 0.5],
    pulseMs: 10, pressureScale: 1.06, riseMs: 1.2, decayMs: 2.57, reboundMs: 2.58, pipeMs: 3, shellMs: 2.35, pipeReflect: 0.192,
    collectorDamping: 0.78, intake: 0.95, jitter: 150, roughness: 0.17, loadMs: 7, spoolMs: 65, turbos: 0, mesh: 0.8, bass: 0,
    pops: [[0.3, 0.03]], shrink: 0.5, howl: [476, 103, 0.8, 0.839, 4000], edge: 0.3, tear: [4000, 0.5], brap: [1.2, 0.13], level: 0.85,
  },
  // Four big ones that light their fuel by squeezing it: every beat is a knock, with the foot off as well, and it is all over at four thousand.
  // Four little ones whose inlet valves share a breath in pairs, so they never sound quite even; gears cut straight, which sing louder than anything.
  biscuit: {
    ...vesper, runners: [1.05, 1.78, 1.7, 0.98], transmission: [1.28, 0.8, 0.74, 1.22],
    pulseMs: 5.4, pressureScale: 1.02, riseMs: 0.28, decayMs: 1.05, reboundMs: 1.2, pipeMs: 3.4, shellMs: 1.6, pipeReflect: 0.3,
    collectorDamping: 0.52, intake: 1, jitter: 140, roughness: 0.18, loadMs: 7, spoolMs: 65, turbos: 0, mesh: 1.9, bass: 0.06,
    pops: [[0.5, 0.03], [0.36, 0.14], [0.26, 0.27]], shrink: 0.42, edge: 0.4, rasp: 1.3, howl: [420, 30, 0.6, 0.2], rattle: 0.9, crack: 0.5, level: 0.85,
  },
  brolly: {
    ...vesper, runners: [.92, 1.67, 1.61, .94], transmission: [1.23, .79, .81, 1.24],
    pulseMs: 5.8, pressureScale: .96, riseMs: .33, decayMs: 1.18, reboundMs: 1.08, pipeMs: 3.6, shellMs: 1.83, pipeReflect: .24,
    collectorDamping: .58, intake: 1.13, jitter: 113, roughness: .14, loadMs: 8, turbos: 0, mesh: 1.54, bass: .07,
    pops: [[.36, .043], [.27, .14]], shrink: .39, edge: .34, rasp: 1.07, howl: [397, 45, .52, .24], rattle: .87, level: .77,
  },
  // An early whistle, short pipes and a sharp crack when the small turbine slows.
  shortcrust: {
    ...vesper, runners: [1.386, 1.25, 1.327, 1.452], transmission: [.918, .767, 1.13, 1.142],
    pulseMs: 4.34, pressureScale: 1.099, riseMs: .153, decayMs: .39, reboundMs: 1.68, pipeMs: 3.72, shellMs: 1.935,
    pipeReflect: .366, collectorDamping: .515, intake: .657, jitter: 77, roughness: .108, loadMs: 6, mesh: 1.01, bass: .08, edge: .65,
    whistle: [553, 2880, .034, 176, 492], valve: [1.68, 2350, .296], spoolMs: 38, pops: [[.42, .058], [.31, .118]], bang: .53, level: .873,
  },
  // A short manifold feeding one turbine. A little whistle through the bulkhead and a hollow bark on the overrun.
  blur: {
    ...vesper, runners: [1.17, 1.04, 1.15, 1.08], transmission: [1.09, .96, 1.04, .98],
    pulseMs: 5.43, pressureScale: 1.09, riseMs: .44, decayMs: 1.35, reboundMs: .95, pipeMs: 5.02, shellMs: 1.71,
    pipeReflect: .57, collectorDamping: .76, intake: .87, jitter: 53, roughness: .056, loadMs: 5, spoolMs: 112, turbos: 1,
    mesh: 1.13, bass: .25, edge: .34, pops: [[.59, .04], [.25, .16]], crack: .74, howl: [725, 145, .62, .48], level: .82,
  },
  // Four quick knocks at idle. The small turbine takes the edge off them as it spins up.
  passe: {
    ...diesel, runners: [1.1, 1.12, .97, 1.09], transmission: [1.05, .98, 1.06, .92],
    pulseMs: 7.4, riseMs: .061, decayMs: 1.14, reboundMs: 2.01, pipeMs: 6.96, shellMs: 2.02, pipeReflect: .46,
    collectorDamping: .72, jitter: 36, roughness: .11, loadMs: 10, spoolMs: 89, mesh: .83, bass: .16,
    whistle: [430, 2110, .055, 390, 1100], howl: [263, 60, .62, .17], edge: .37, rattle: 4.9, level: .84,
  },
  // High cams and a pair of wide mouths beside the driver.
  chaperone: {
    ...vesper, runners: [1.26, 1.37, 1.42, 1.3], transmission: [1.04, 0.97, 0.92, 1.07],
    pulseMs: 5.7, pressureScale: 1.08, riseMs: 0.24, decayMs: 1.21, reboundMs: 1.31, pipeMs: 5.86, shellMs: 1.88, pipeReflect: 0.48,
    collectorDamping: 0.56, intake: 1.18, jitter: 97, roughness: 0.14, loadMs: 8, turbos: 0, mesh: 1.34, bass: 0.17,
    pops: [[0.42, 0.04], [0.28, 0.18]], edge: 0.55, rasp: 1.16, howl: [540, 43, 0.48, 0.15], rattle: 0.43, level: 0.86,
  },
  // Four large ones that nothing can upset, and a turbocharger one can hear through a closed door.
  flatpack: {
    ...vesper, runners: [0.95, 1.73, 0.88, 1.85], transmission: [1.21, 0.6, 1.22, 0.57],
    pulseMs: 6.81, pressureScale: 1.05, riseMs: 0.5, decayMs: 1.64, reboundMs: 1.29, pipeMs: 6.79, shellMs: 2.05, pipeReflect: 0.59,
    collectorDamping: 0.66, intake: 0.6, jitter: 95, roughness: 0.13, loadMs: 12, mesh: 0.85, bass: 0.36,
    edge: 0.3, shrink: 0.3, whistle: [300, 1480, 0.046, 280, 640], valve: [1.35, 1180, 0.42], pops: [[0.45, 0.06], [0.3, 0.2]], bang: 0.6, level: 0.92,
  },
  snowbun: {
    cylinders: 4, runners: [1.7, .73, 1.51, .67], transmission: [.76, 1.22, .84, 1.17],
    pulseMs: 6.32, pressureScale: .934, riseMs: .245, decayMs: 1.39, reboundMs: 2.21, pipeMs: 6.37, shellMs: 2.12,
    pipeReflect: .63, collectorDamping: .76, intake: .92, jitter: 171, roughness: .216, loadMs: 12.94, spoolMs: 96, turbos: 0,
    mesh: 1.19, bass: .081, edge: .33, shrink: .197, rattle: 2.41, howl: [273, 132, .61, .223],
    pops: [[.28, .038], [.17, .223]], crack: .267, level: .764,
  },
  // A big four with a slow turbo and a long plain exhaust under the boot.
  boxroom: {
    ...vesper, runners: [1.15, 1.62, 1.74, 1.58], transmission: [.671, 1.32, 1.269, .73],
    pulseMs: 7.24, pressureScale: 1.126, riseMs: .45, decayMs: 1.34, reboundMs: 2.16, pipeMs: 6.52, shellMs: 2.91,
    pipeReflect: .57, collectorDamping: .829, intake: .78, jitter: 89, roughness: .11, mesh: .86, bass: .32, edge: .08, shrink: .336,
    whistle: [530, 2730, .036, 172, 651], valve: [1.56, 2700, .32], spoolMs: 121, bang: .32, level: .907,
  },
  // Four thimbles behind the driver's ears: a buzz at first, and from eight thousand on it chirps like its name.
  cricket: {
    ...vesper, runners: [0.6, 0.64, 0.61, 0.66], transmission: [1.04, 0.96, 1.02, 0.98],
    pulseMs: 2.6, pressureScale: 1.05, riseMs: 0.06, decayMs: 0.4, reboundMs: 0.6, pipeMs: 2.2, shellMs: 1.1, pipeReflect: 0.24,
    collectorDamping: 0.5, intake: 1.1, jitter: 40, roughness: 0.05, loadMs: 4, spoolMs: 65, turbos: 0, mesh: 1.2, bass: 0,
    pops: [[0.5, 0.012], [0.34, 0.07], [0.24, 0.13]], crack: 0.7, edge: 0.6, shrink: 0.36, howl: [820, 95, 0.84, 0.42], tear: [8000, 0.8], level: 0.62,
  },
  knucklebone: {
    ...vesper, cylinders: 3, runners: [.49, .57, .63], transmission: [.93, .88, .95],
    pulseMs: 4.12, pressureScale: 1.04, riseMs: .14, decayMs: .77, reboundMs: .92, pipeMs: 3.82, shellMs: 1.45, pipeReflect: .36,
    collectorDamping: .53, intake: .94, jitter: 61, roughness: .09, loadMs: 6, spoolMs: 86, mesh: 1.05, bass: .12,
    edge: .46, shrink: .33, whistle: [480, 2200, .054, 260, 740], valve: [1.07, 1570, .24], pops: [[.36, .034]], level: .76,
  },
  hedgefund: {
    ...vesper, runners: [.89, 1.02, .94, .82], transmission: [.96, 1.05, .94, 1.1],
    pulseMs: 4.87, pressureScale: 1.19, riseMs: .186, decayMs: .94, reboundMs: 1.22, pipeMs: 2.89, shellMs: 1.34, pipeReflect: .325,
    collectorDamping: .38, intake: 1.31, jitter: 46, roughness: .068, loadMs: 4, turbos: 0, mesh: 1.17, bass: .17,
    pops: [[.65, .04], [.41, .099], [.23, .17]], shrink: .56, edge: .52, rasp: 1.18, howl: [684, 193, .68, .49], crack: .61, level: .78,
  },
  // Three cylinders: every third beat is the odd one out, and a turbocharger no larger than an egg.
  turnip: {
    ...vesper, cylinders: 3, runners: [0.61, 0.74, 0.92], transmission: [0.84, 0.62, 0.69],
    pulseMs: 5.8, pressureScale: 1.02, riseMs: 0.24, decayMs: 0.8, reboundMs: 1.12, pipeMs: 2.98, shellMs: 1.31, pipeReflect: 0.31,
    collectorDamping: 0.56, intake: 0.8, jitter: 120, roughness: 0.16, loadMs: 7, spoolMs: 40, mesh: 1.15, bass: 0.05,
    edge: 0.4, shrink: 0.4, rattle: 1.3, howl: [380, 26, 0.6, 0.22], whistle: [620, 2850, 0.038, 110, 400], valve: [1.05, 2600, 0.14], bang: 0.45, level: 0.95,
  },
  // Four lying down, cooled by nothing but air: a clatter, a putter, and a fan that hums along.
  ladybird: {
    ...vesper, runners: [1.07, 1.13, 2.76, 2.86], transmission: [0.89, 0.48, 1.18, 0.49],
    pulseMs: 4.92, pressureScale: 1.04, riseMs: 0.36, decayMs: 1.5, reboundMs: 1.74, pipeMs: 3.06, shellMs: 1.74, pipeReflect: 0.29,
    collectorDamping: 0.6, intake: 0.92, jitter: 150, roughness: 0.18, loadMs: 7, spoolMs: 65, turbos: 0, mesh: 1.1, bass: 0.16,
    pops: [[0.55, 0.03], [0.42, 0.13], [0.3, 0.24]], shrink: 0.38, edge: 0.4, rasp: 1.2, howl: [300, 24, 0.6, 0.26], rattle: 1.7, level: 0.8,
  },
  // The diesel of the old vans with a larger turbocharger: it knocks at the door, politely, all day long.
  cabbage: { ...diesel, runners: [1.45, 1.56, 1.35, 1.34], transmission: [1.05, 0.88, 0.95, 0.97], shellMs: 2.49, pipeReflect: 0.31, whistle: [240, 1250, 0.034, 420, 900], valve: [0.5, 900, 0.3], bass: 0.4 },
  // Eight as large as buckets, and four pipes a side that point at the sky. The bangs come when src/gfx/fx draws the flames.
  moonster: {
    cylinders: 8, runners: [0.85, 5.05, 5.14, 0.86, 4.64, 1.04, 0.84, 5.26], transmission: [1.5, 0.65, 0.32, 1.35, 0.7, 1.09, 1.8, 0.38],
    pulseMs: 8.14, pressureScale: 1.3, riseMs: 0.55, decayMs: 0.55, reboundMs: 3.3, pipeMs: 4.3, shellMs: 3.94, pipeReflect: 0.12,
    collectorDamping: 0.5, intake: 0.95, jitter: 200, roughness: 0.34, loadMs: 8, spoolMs: 65, turbos: 0, mesh: 0.6, bass: 0.36,
    pops: [[1.4, 0.02], [1.2, 0.1], [1.3, 0.2], [1, 0.32], [1.05, 0.45], [0.7, 0.6]], crack: 1, shrink: 0.32, howl: [92, 13, 0.5, 0.7], edge: 0.6, rattle: 1.2, rasp: 1.3, level: 0.52,
  },
  // Nothing burns in the exhaust. The whistle is for whoever has bolted a turbocharger on.
  diesel,
  // Two sixes, each as large as a wardrobe, that never quite agree on the beat. Four turbochargers over them, and a sneeze at every gear.
  daft: {
    ...diesel, cylinders: 6, runners: [2.1, 2.34, 1.98, 2.28, 2.06, 2.41], transmission: [1.12, 0.9, 1.08, 0.88, 1.1, 0.92],
    pulseMs: 14, pressureScale: 1.06, riseMs: 0.06, decayMs: 2.3, reboundMs: 4.2, pipeMs: 11.5, shellMs: 5.2, pipeReflect: 0.36,
    collectorDamping: 0.52, intake: 0.7, jitter: 34, roughness: 0.16, loadMs: 22, spoolMs: 210, turbos: 4, mesh: 1.1, bass: 1.2,
    whistle: [310, 2050, 0.2, 420, 1300], valve: [8, 620, 1.25], howl: [96, 14, 0.6, 0.4], shrink: 0.1, edge: 0.6, rasp: 0.7, rattle: 4, twin: 0.017, level: 0.33,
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
  // No cylinders at all. Two motors that growl while they push and sing while they slow it down; the numbers above are not used.
  twostep: {
    ...vesper, turbos: 0, valve: undefined, bang: undefined, electric: {
      growl: [3, 6, 9, 0.3], mesh: [11, 0.16], whine: [29, 0.03], sing: [8, 12, 0.17], rush: 0.22, shove: 0.5,
      hum: [213 / 0.972, 320 / 0.972, 0.026], front: 0.72, level: 0.8,
    },
  },
  halfstep: {
    ...vesper, turbos: 0, valve: undefined, bang: undefined, electric: {
      growl: [4, 8, 12, .193], mesh: [13, .174], whine: [27, .048], sing: [7, 14, .148], rush: .134, shove: .24,
      hum: [184 / .972, 369 / .972, .017], front: 0, level: .76,
    },
  },
  quickmarch: {
    ...vesper, turbos: 0, valve: undefined, bang: undefined, electric: {
      growl: [4, 8, 16, .286], mesh: [14, .152], whine: [31, .021], sing: [9, 13, .126], rush: .192, shove: .68,
      hum: [164 / .972, 247 / .972, .024], front: .61, level: .8,
    },
  },
  // Two large motors, and two fans that never quite agree on a note.
  midge: {
    ...vesper, turbos: 0, valve: undefined, bang: undefined, electric: {
      growl: [2, 5, 8, 0.26], mesh: [13, 0.2], whine: [37, 0.05], sing: [9, 14, 0.18], rush: 0.3, shove: 0.6,
      hum: [262 / 0.972, 393 / 0.972, 0.02], front: 0.42, level: 0.85,
    },
  },
  // Twelve small ones in two rows, no turbocharger, and trumpets right behind the seat: six beats a turn, a scream at eleven thousand.
  gale: {
    cylinders: 12, runners: [0.62, 0.74, 0.64, 0.72, 0.61, 0.75, 0.63, 0.73, 0.65, 0.71, 0.6, 0.76],
    transmission: [1.22, 0.8, 1.24, 0.79, 1.2, 0.82, 1.23, 0.8, 1.21, 0.81, 1.25, 0.78],
    pulseMs: 1.9, pressureScale: 1.12, riseMs: 0.05, decayMs: 0.6, reboundMs: 0.45, pipeMs: 3.1, shellMs: 1.2, pipeReflect: 0.36,
    collectorDamping: 0.36, intake: 0.95, jitter: 34, roughness: 0.045, loadMs: 4, spoolMs: 65, turbos: 0, mesh: 0.7, bass: 0,
    pops: [[0.5, 0.015], [0.32, 0.09]], crack: 0.7, edge: 0.85, shrink: 0.3, howl: [560, 175, 0.85, 0.32], rasp: 0.9, level: 0.6,
  },
  // Ten in a row of fives on two turbochargers, up to eighteen thousand: it does not roar, it tears the sky.
  peregrine: {
    cylinders: 10, runners: [0.56, 0.56, 0.56, 0.56, 0.56, 0.56, 0.56, 0.56, 0.56, 0.56], transmission: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], // every pipe as long as the next: one clean note
    pulseMs: 1.5, pressureScale: 1.15, riseMs: 0.04, decayMs: 0.5, reboundMs: 0.4, pipeMs: 2.6, shellMs: 1.05, pipeReflect: 0.38,
    collectorDamping: 0.34, intake: 0.7, jitter: 26, roughness: 0.04, loadMs: 3.5, spoolMs: 40, turbos: 1, mesh: 0.9, bass: 0,
    valve: [1.1, 2300, 0.2], pops: [[0.6, 0.015], [0.45, 0.08], [0.3, 0.14]], crack: 1, bang: 0.8, edge: 0.95, shrink: 0.28, howl: [420, 150, 0.8, 0.35], whistle: [600, 3200, 0.03, 140, 500], rasp: 1.1, level: 0.55,
  },
};

/**
 * Kept self-contained: the worklet and the recordings for browsers without one run exactly this.
 * `extras` leaves the engine out and gives only what comes on top of it: surge, dump valve and bangs.
 */
export function makeEngineModel(rate: number, voice: EngineVoice, extras = false) {
  const length = 4096;
  const mask = length - 1;
  const exhaustLine = new Float32Array(length);
  const intakeLine = new Float32Array(length);
  const tailpipe = new Float32Array(length);
  const shell = new Float32Array(length);
  // Pulses are kept four times as fine as the sound, so that they can be read faster or slower. Soft ones, and hard ones for load.
  const fine = 4;
  const pulseLength = Math.round(rate * voice.pulseMs * 0.001);
  const soft = new Float32Array(pulseLength * fine + 2);
  const hard = new Float32Array(soft.length);
  const { level = 1, edge = 0, shrink = 0, lean = 0, rasp = 1, howl, pops, bang = 0, crack = 0, brap, motor = 0, rattle = 1, tear, cam, twin } = voice;
  const [whistleLow, whistleHigh, whistleLevel, whistleUp, whistleDown] = voice.whistle ?? [440, 2550, 0.031, voice.spoolMs, voice.spoolMs];
  const pipeDelay = Math.round(rate * voice.pipeMs * 0.001);
  const shellDelay = Math.round(rate * voice.shellMs * 0.001);
  const fall = (ms: number) => Math.exp(-1000 / (rate * ms));
  const below = (hz: number) => 1 - Math.exp(-2 * Math.PI * hz / rate);
  const mechanicsDecay = fall(1.3);
  const exhaustDC = below(28);
  const rpmRate = 1 - fall(14);
  const loadRate = 1 - fall(voice.loadMs);
  const spoolRate = 1 - fall(voice.spoolMs);
  const shaftUp = 1 - fall(whistleUp);
  const shaftDown = 1 - fall(whistleDown);
  const runnerBlend = 1 - voice.collectorDamping ** (48000 / rate);
  const casingBlend = 1 - 0.74 ** (48000 / rate);
  const bassBlend = below(245);
  const chamberBlend = below(610);
  const chamberResonance = 2 * Math.sin(Math.PI * 154 / rate);
  const airBlend = below(980);
  const rumbleBlend = below(170);
  const blastDecay = fall(8);
  const thumpDecay = fall(26);
  const gulpDecay = fall(17);
  const gulpAttack = 1 - fall(1.6);
  const flutter: EngineVoice['surge'] = [1.1, 21, 7, .79], sneeze: EngineVoice['valve'] = [1.6, 1560, .48], afterburn: EngineVoice['antilag'] = [.63, 9, .85];
  let { surge, valve, antilag, turbos } = voice;
  let surgeDecay = surge ? fall(surge[3] * 420) : 0;
  let valveDecay = valve ? fall(valve[2] * 340) : 0;
  const tick = 64;
  const tickSeconds = tick / rate;
  for (let n = 0; n < soft.length; n++) {
    const ms = n * 1000 / (rate * fine);
    const end = Math.max(0, 1 - n / (pulseLength * fine));
    soft[n] = (1 - Math.exp(-ms / voice.riseMs)) * (
      1.31 * Math.exp(-ms / voice.decayMs) - 0.48 * Math.exp(-ms / voice.reboundMs)
    ) * end;
    // a wave that has run steep: the same push, let go of sooner, and a sharp pull behind it
    hard[n] = (1 - Math.exp(-ms / (voice.riseMs * 0.3))) * (
      2.05 * Math.exp(-ms / (voice.decayMs * 0.56)) - 0.95 * Math.exp(-ms / (voice.reboundMs * 0.62))
    ) * end;
  }

  let head = 0;
  let clock = 0;
  let rev = 1020;
  let load = 0;
  let combustionJitter = 0;
  let crankRipple = 0;
  let spool = 0;
  let shaft = 0;
  let teethHz = 0;
  let distanceRate = 1;
  const gaps = voice.gaps;
  let firing = 0, gap = 1;
  let cylinder = 0;
  let second = 0;
  let away = 0;
  let skipped = 0;
  let runnerState = 0;
  let casingState = 0;
  let exhaustMean = 0;
  let turbulenceLow = 0;
  let turbulenceHigh = 0;
  let chamber = 0;
  let bass = 0;
  let chamberPressure = 0;
  let chamberVelocity = 0;
  let chargeAir = 0;
  let sharpPulse = 0;
  let rumble = 0;
  let howlLow = 0;
  let howlBand = 0;
  let howlTune = 0;
  let howlGain = 0;
  let wild = 0;
  let onWild = false;
  let torn = 0;
  let dash = 0;
  let meshPhase = 0;
  let motorPhase = 0;
  let turboPhase = 0;
  let turboWobble = 0;
  // what comes on top: the foot, the air and the fire
  let armed = false;
  let shifted = 0;
  let surging = 0;
  let beat = 0;
  let gulp = 0;
  let puff = 0;
  let chirp = 0;
  let venting = 0;
  let airLow = 0;
  let airBand = 0;
  let airTune = 0;
  let burning = 0;
  let nextBang = 0;
  let sinceLift = 0;
  let late = 0;
  let nextPop = pops ? pops.length : 0;
  let blast = 0;
  let thump = 0;
  let thumpPhase = 0;
  const bangs = { strength: 0 };
  let bits = 0x5eedc123;
  // The low four bits pick the compressor, in the order of CHARGERS in sim/induction.
  // One change per fitting. No new profiles, nodes or recordings.
  let fitted = voice.blower ? -1 : 0, kind = 0, pulley = 0, beltPhase = 0, twinPhase = 0, high = whistleHigh;
  let quadTurbo = turbos === 4, pipeMean = 0;
  function equip(note: number) {
    fitted = note; kind = (note & 15) || (voice.blower ? 6 : 0);
    turbos = !kind ? voice.turbos : kind === 4 || kind === 5 ? 2 : kind < 6 || kind === 9 || kind === 11 ? 1 : 0;
    quadTurbo = turbos === 4;
    pulley = kind === 6 || kind === 9 ? 7 : kind === 7 ? 10 : kind === 8 ? 27 : 0;
    high = kind === 1 || kind === 5 ? 3180 : kind === 2 || kind === 9 ? 1780 : kind === 3 ? 2410 : kind === 4 ? 2850 : whistleHigh;
    valve = !kind ? voice.valve : note & 16 ? sneeze : undefined;
    surge = !kind ? voice.surge : turbos && !valve ? flutter : undefined;
    antilag = !kind ? voice.antilag : note & 32 ? afterburn : undefined;
    surgeDecay = surge ? fall(surge[3] * 420) : 0;
    valveDecay = valve ? fall(valve[2] * 340) : 0;
    venting = surging = burning = puff = 0;
  }
  const cycleRate = voice.cylinders / ((voice.twoStroke ? 60 : 120) * rate);
  let missed = false, lost = 0, wet = 0; const { dings = 0, burbles = 0 } = voice;

  function noise(): number {
    bits ^= bits << 13;
    bits ^= bits >>> 17;
    bits ^= bits << 5;
    return bits / 2147483648;
  }

  /** a sine near enough, for a phase from 0 to 1 */
  function wave(phase: number): number {
    const p = phase * 2 - 1;
    const y = -4 * p * (1 - Math.abs(p));
    return y * (0.775 + 0.225 * Math.abs(y));
  }

  /** fuel goes off in the exhaust */
  function explode(strength: number) {
    blast = Math.min(1.3, blast + strength);
    thump = Math.min(1.1, thump + strength * 0.8);
    thumpPhase = 0;
    if (!shifted || !turbos) bangs.strength = Math.max(bangs.strength, strength);
  }

  /** a small one: it is heard, but no flame comes out */
  function pop(strength: number) {
    blast = Math.min(1.3, blast + strength);
    thump = Math.min(1.1, thump + strength * .8);
    thumpPhase = 0;
  }

  function fire(limit: boolean) {
    const local = cylinder % voice.runners.length;
    if (++cylinder === voice.cylinders) cylinder = 0;
    const variation = noise();
    combustionJitter = variation * Math.max(0, 1 - rev / 2600) * (1 - 0.7 * load) * voice.jitter;
    // a gear goes in: one row of cylinders is cut, the other goes off when its valves are open already
    const row = local * 2 >= voice.runners.length;
    if (brap && late > 0 && local * 2 === voice.runners.length) {
      blast = Math.max(blast, brap[0] * 0.32);
      thump = Math.max(thump, brap[0] * 0.24);
      thumpPhase = 0;
    }
    if (extras && !(late > 0)) return;
    let amount = brap && late > 0 ? (row ? 1 + brap[0] : 0.1) : limit && (skipped++ & 7) < 4 ? 0.09 : 1;
    if (voice.twoStroke || voice.cough) {
      // A two-stroke on little throttle often needs two charges to catch. A missed beat clears it.
      missed = !missed && load < .29 && (voice.twoStroke ? rev < 3600 && variation < .41 - load * 3 : rev < 1440 && variation < -.974);
      if (missed) {
        amount *= .12;
        if (voice.cough) explode(.21);
      }
    }
    if (dings) {
      const shut = load < .16;
      wet = shut ? Math.min(1, wet + .03) : Math.max(0, wet - .045);
      if (lost > 0) { lost--; amount *= .07; }
      else if (shut) { lost = Math.floor(dings * (1.6 + 1.5 * (variation + 1))); amount *= 1.25 * Math.max(1, Math.sqrt(dings)); if (variation > .93) pop(.17); }
      else if (variation < 1.5 * wet - 1) { lost = 1; amount *= .7; }
    }
    if (burbles && load < .1 && rev > 1700 && variation > 1 - burbles) pop(.05 + .16 * (variation - 1 + burbles) / burbles);
    // Longer runners disperse more of the pressure front before it reaches the collector.
    const boostPressure = turbos ? 0.13 * spool : 0;
    const lostHeat = 1 + variation * (voice.roughness - load * voice.roughness * 0.46);
    const pressure = (0.18 + 0.61 * (brap && late > 0 ? 0.9 : load) + boostPressure) * voice.transmission[local] *
      lostHeat * amount * voice.pressureScale * (cam ? 1 + cam[2] * wild : 1);
    const travel = Math.round(rate * voice.runners[local] * (1 - 0.13 * load) * 0.001);
    const echo = Math.round(rate * voice.runners[local] * 0.00125);
    const start = head + travel;
    const speed = shrink ? Math.max(0.6, Math.min(1.9, (rev / 3600) ** shrink)) : 1;
    const steep = Math.min(1, edge + wild * 0.7 + torn * 0.5) * load * (0.6 + 0.4 * Math.max(spool, 1 - turbos));
    const last = Math.min(length - 1 - travel - echo, Math.floor(pulseLength / speed));
    const step = speed * fine;
    const breath = (0.15 + load * 0.58) * (1 + wild);
    for (let n = 0; n < last; n++) {
      const at = (n * step) | 0;
      const push = soft[at];
      const p = pressure * (push + (hard[at] - push) * steep);
      exhaustLine[(start + n) & mask] += p;
      exhaustLine[(start + n + echo) & mask] -= p * 0.21;
      intakeLine[(head + n) & mask] += breath * push;
    }
    dash += (0.08 + load * 0.14) * (1 + variation * 0.4) * (voice.twoStroke ? 2 : 4) / voice.cylinders * rattle;
  }

  /** seven hundred times a second: the foot on the pedal, the gear lever, and what follows from them */
  function look(throttle: number, limit: boolean, shift: number) {
    if (shift !== shifted) {
      shifted = shift;
      if (shift > 0) {
        if (brap) late = brap[1];
        if (crack) explode(crack);
        else if (spool > 0.55) explode(bang);
        if (surge) surging = Math.max(surging, spool * 0.55);
        if (valve) venting = Math.max(venting, spool * 0.6);
      }
    }
    if (late > 0) late -= tickSeconds;
    if (throttle > 0.6) armed = true;
    else if (armed && throttle < 0.3 && !shift && !limit) {
      armed = false;
      sinceLift = 0;
      if (spool > 0.3 || !turbos) {
        if (surge) { surging = spool; beat = 0.99; }
        if (valve) venting = spool;
        if (antilag && rev > 2300) { burning = antilag[2] * (0.55 + 0.45 * spool); nextBang = 0.02; }
        nextPop = 0;
      }
    }
    if (throttle > 0.45 && !shift) {
      surging *= 0.86;
      burning = 0;
      if (pops) nextPop = pops.length;
    }
    if (pops && nextPop < pops.length) {
      sinceLift += tickSeconds;
      if (sinceLift >= pops[nextPop][1]) explode(pops[nextPop++][0]);
    }
    if (antilag && burning > 0) {
      burning -= tickSeconds;
      nextBang -= tickSeconds;
      if (nextBang <= 0) {
        const chance = Math.abs(noise());
        nextBang = (0.45 + 1.1 * chance) / antilag[1];
        explode(antilag[0] * (0.5 + 0.5 * Math.abs(noise())) * Math.min(1, 0.35 + burning / antilag[2]));
      }
      if (rev < 1900) burning = 0;
    } else if (limit && antilag && blast < 0.05) explode(antilag[0] * 0.5 * Math.abs(noise()));
    if (cam) {
      if (rev > cam[0]) onWild = true;
      else if (rev < cam[1]) onWild = false;
      wild += ((onWild ? 1 : 0) - wild) * 0.09;
    }
    if (tear) torn = Math.max(0, Math.min(1, (rev - tear[0]) / 700)) * load * tear[1];
    if (howl) {
      howlTune = 2 * Math.sin(Math.PI * Math.min(rate / 7, howl[0] + howl[1] * rev * 0.001) * distanceRate / rate);
      howlGain = howl[3] * (0.3 + 0.7 * load) * (cam ? 0.1 + 0.9 * wild : 1) *
        (howl[4] ? 0.25 + 0.75 * Math.max(0, Math.min(1, (rev - howl[4]) / 1100)) : 1);
    }
    // air rushes out high at first and lower as the pressure goes
    const airHz = surging > venting ? 640 + 820 * puff + 260 * surging : (valve ? valve[1] : 900) * (0.42 + 0.58 * venting);
    airTune = 2 * Math.sin(Math.PI * airHz / rate);
  }

  return {
    /** how hard it has banged since somebody last looked, for the flames. A gear change under boost has a flame of its own already */
    bangs,
    render(
      exterior: Float32Array, mechanical: Float32Array,
      rpm: number, throttle: number, boost: number, gearHz: number,
      limit: boolean, doppler: number, shift = 0, note = 0,
    ) {
      if (note !== fitted) equip(note);
      // The factory blower has no turbine to wait for. Its drive loss is in the measured torque curve.
      const boostTarget = voice.blower && !(note & 15) ? throttle : turbos || kind ? boost : 0;
      for (let n = 0; n < exterior.length; n++) {
        rev += (rpm - rev) * rpmRate;
        load += (throttle - load) * loadRate;
        spool += (boostTarget - spool) * spoolRate;
        teethHz += (gearHz - teethHz) * rpmRate;
        distanceRate += (doppler - distanceRate) * rpmRate;
        crankRipple += (combustionJitter - crankRipple) * rpmRate;
        if (!(clock++ & 63)) look(throttle, limit, shift);
        firing += (rev + crankRipple) * distanceRate * cycleRate;
        if (firing >= gap) {
          firing -= gap;
          fire(limit);
          if (gaps) gap = gaps[cylinder];
        }
        if (twin) {
          second += (rev + crankRipple) * distanceRate * cycleRate * (1 + twin);
          if (second >= 1) {
            second -= 1;
            const here = cylinder;
            cylinder = away;
            fire(limit);
            away = cylinder;
            cylinder = here;
          }
        }

        const hiss = noise();
        turbulenceLow += (hiss - turbulenceLow) * 0.08;
        turbulenceHigh += (hiss - turbulenceHigh) * 0.48;
        const flow = turbulenceHigh - turbulenceLow;
        let burst = 0;
        if (blast > 0.004 || thump > 0.004) {
          thumpPhase = (thumpPhase + (62 + 95 * thump) / rate) % 1;
          burst = blast * (1.05 * turbulenceHigh + 1.1 * turbulenceLow) + thump * wave(thumpPhase) * 0.5;
          blast *= blastDecay;
          thump *= thumpDecay;
        }

        const runner = exhaustLine[head] + burst;
        const intake = intakeLine[head];
        exhaustLine[head] = 0;
        intakeLine[head] = 0;
        const pipeEcho = tailpipe[(head - pipeDelay) & mask];
        const shellEcho = shell[(head - shellDelay) & mask];
        runnerState += (pipeEcho - runnerState) * runnerBlend;
        casingState += (shellEcho - casingState) * casingBlend;
        const pressure = runner - voice.pipeReflect * runnerState;
        tailpipe[head] = pressure;
        shell[head] = intake + runner * 0.17 - casingState * 0.48;

        const gas = extras ? 0 : flow * (0.021 + 0.075 * load * rasp * (1 + 1.5 * torn)) * (0.28 + 1.8 * Math.abs(pressure));
        let pipe = pressure * 2.0 + pipeEcho * 0.47;
        let rush = 0;
        if (quadTurbo) {
          chamber += (pipe - chamber) * chamberBlend;
          chamberPressure += chamberResonance * chamberVelocity;
          chamberVelocity += chamberResonance * (pressure * 2 - chamberPressure - 0.91 * chamberVelocity);
          pipe = pipe * 0.16 + chamber * 0.76 + chamberVelocity * voice.bass;
          chargeAir += (flow - chargeAir) * airBlend;
          rush = extras ? 0 : spool * spool * (1.03 * chargeAir + 0.32 * flow + 0.074 * (hiss - turbulenceHigh));
        } else if (voice.bass) {
          bass += (pressure * 3 + pipeEcho - bass) * bassBlend;
          pipe += (bass - exhaustMean * 1.4) * voice.bass;
        }
        if (!turbos) {
          sharpPulse += (runner - sharpPulse) * 0.23;
          const openExhaust = Math.max(0, (rev - 3650) / 5000) * load;
          pipe += (runner - sharpPulse) * (openExhaust * 2.1 + torn * 3);
        }
        if (howl) {
          howlLow += howlTune * howlBand;
          howlBand += howlTune * (pipe - howlLow - howl[2] * howlBand);
          pipe += howlBand * howlGain;
        }
        if (lean) {
          rumble += (pipe - rumble) * rumbleBlend;
          pipe -= rumble * lean;
        }

        // the compressor: air that slaps back in beats, or leaves through a valve
        let air = 0;
        if (surging > 0.03 || venting > 0.01) {
          if (surge && surging > 0.03) {
            beat += (surge[2] + (surge[1] - surge[2]) * surging) / rate;
            if (beat >= 1) { beat -= 1; gulp = 1; }
            surging *= surgeDecay;
          }
          gulp *= gulpDecay;
          puff += (gulp - puff) * gulpAttack;
          venting *= valveDecay;
          airLow += airTune * airBand;
          airBand += airTune * (hiss - airLow - 0.62 * airBand);
          air = airBand * (surge ? surge[0] * puff * Math.min(1, surging * 2.4) : 0) + airBand * (valve ? valve[0] * venting : 0);
          if (surge) {
            chirp = (chirp + (520 + 760 * puff) / rate) % 1;
            air += wave(chirp) * puff * surge[0] * Math.min(1, surging * 2) * 0.3;
          }
        } else puff = gulp = 0;

        if (fitted & 192) {
          pipeMean += (pipe - pipeMean) * 0.094;
          pipe += (pipe - pipeMean + gas) * (fitted & 64 ? 1.1 : 0.34);
        }
        const openPipe = (pipe + gas + rush * 0.64) * level + air * 0.55;
        exhaustMean += (openPipe - exhaustMean) * exhaustDC;
        const saturated = (openPipe - exhaustMean) * 1.5;
        exterior[n] = saturated / (1 + Math.abs(saturated) * 0.85);

        dash *= mechanicsDecay;
        let turbo = 0;
        if (turbos && !extras) {
          shaft += (spool - shaft) * (spool > shaft ? shaftUp : shaftDown);
          turboWobble += (hiss - turboWobble) * 0.0015;
          turboPhase = (turboPhase + (whistleLow + (high - whistleLow) * shaft + 390 * turboWobble) / rate) % 1;
          const blade = wave(turboPhase);
          turbo = (blade + 0.27 * wave(2 * turboPhase % 1)) *
            (whistleLevel * shaft * shaft * (1 - 0.8 * puff)) + (hiss - turbulenceHigh) * 0.023 * spool;
          if (quadTurbo) turbo = turbo * (0.43 + 3 * Math.abs(turboWobble)) + rush * 0.93;
        }
        if (kind && !extras) {
          if (pulley || kind === 10) {
            // Pitch follows the belt even on the overrun. The electric unit has its own drive.
            const hz = pulley ? rev * pulley / 60 : 830 + 1970 * spool;
            beltPhase = (beltPhase + hz * distanceRate / rate) % 1;
            const volume = kind === 9 ? load * Math.max(0, 1 - spool) : kind === 10 ? spool : 0.08 + spool;
            turbo += volume * (wave(beltPhase) * 0.066 + wave(2 * beltPhase % 1) * (kind === 6 ? 0.035 : 0.013));
          } else if (kind === 4 || kind === 5) {
            const together = kind === 4;
            twinPhase = (twinPhase + (480 + (together ? 2380 : 1550) * shaft) / rate) % 1;
            turbo += wave(twinPhase) * (together ? 0.027 * shaft : 0.08 * Math.max(0, shaft - 0.61));
          }
        }
        let mesh = 0;
        if (teethHz > 1) {
          meshPhase = (meshPhase + teethHz * distanceRate / rate) % 1;
          mesh = (wave(meshPhase) + 0.29 * wave((2 * meshPhase + 0.075 * wave(firing) + 1) % 1)) *
            Math.min(1, teethHz / 360) * (0.021 + load * 0.043) * voice.mesh;
          if (motor) {
            // it pushes with the foot down and brakes with the foot off: silent only in between
            motorPhase = (motorPhase + teethHz * 5.7 * distanceRate / rate) % 1;
            mesh += wave(motorPhase) * motor * Math.min(1, teethHz / 120) * (0.45 + 0.55 * load);
          }
        }
        mechanical[n] = (intake - casingState * 0.32) * voice.intake +
          dash * (hiss - turbulenceLow) * 0.34 + turbo + mesh + gas * 0.2 + air;
        head = (head + 1) & mask;
      }
    },
  };
}

/** the engine or the motors of a car. (The worklet has the same choice in engine.ts.) */
export const makeModel = (rate: number, voice: EngineVoice, extras = false) =>
  voice.electric ? makeMotorModel(rate, voice.electric, extras) : makeEngineModel(rate, voice, extras);
