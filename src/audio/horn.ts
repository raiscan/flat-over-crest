import type { CarId, HornKind, PlaceId } from '../contracts';
import { everywhere } from '../shared/places';
import { DRAGSTER_HORNS } from './dragsters';
import { SHED_HORNS } from './shed';

/**
 * The horns. A real horn is a small, very loud, buzzing thing: a steel plate or an air trumpet whose overtones are loudest where its
 * flare rings, two to three kilohertz up. That is what is built here, one oscillator with the right overtones per trumpet, no recording.
 */
export interface HornSpec {
  /** played once when the button goes down, one trumpet after the other: seconds, Hz, length */
  tune: [at: number, hz: number, length: number][];
  /** what sounds for as long as the button is held */
  chord: number[];
  /** Hz where the flare rings, and how strongly */
  flare: number; ring: number;
  /** how fast the overtones fall: 1 = like a saw, higher = rounder */
  soft: number;
  /** seconds until it speaks; how far below its note it starts */
  attack: number; scoop: number;
  /** the shortest it can be, seconds */
  least: number;
  level: number;
  /** animals and other jokes: how the note moves while it lasts (0..1 of its length, times its Hz), and the mouth it comes out of, which opens and shuts */
  bend?: [at: number, factor: number][]; mouth?: { hz: [at: number, hz: number][]; q: number };
  /** while the button is held the tune comes again after so many seconds */
  again?: number;
  /** water that boils: first only breath, then two whistles side by side climb up to these notes, waver and stay there. Afterwards they sink */
  kettle?: [number, number];
}

export const HORNS: Record<CarId, HornSpec> = {
  ...SHED_HORNS,
  ...DRAGSTER_HORNS,
  /** two bright little discs behind the grille: a friendly beep */
  vesper: { tune: [], chord: [421, 508], flare: 2600, ring: 3.4, soft: 1.15, attack: 0.006, scoop: 0.985, least: 0.13, level: 0.115 },
  /** the deep pair of snail horns from something larger */
  tarn: { tune: [], chord: [311, 392.5], flare: 1750, ring: 3, soft: 1.12, attack: 0.012, scoop: 0.97, least: 0.16, level: 0.118 },
  rattlebag: { tune: [], chord: [408, 511], flare: 2380, ring: 3.6, soft: 1.12, attack: .006, scoop: .978, least: .16, level: .109 },
  /** four long trumpets tuned to a full chord, like a liner leaving port */
  trophee: { tune: [], chord: [155.8, 233.4, 311.4, 392.6, 466], flare: 1150, ring: 2.4, soft: 1.25, attack: 0.03, scoop: 0.965, least: 0.35, level: 0.078 },
  givre: { tune: [], chord: [493, 586], flare: 3260, ring: 3.35, soft: 1.17, attack: .009, scoop: .97, least: .145, level: .104 },
  bousculade: { tune: [], chord: [451, 566], flare: 2650, ring: 3.25, soft: 1.16, attack: 0.011, scoop: 0.972, least: 0.172, level: 0.112 },
  /** a compressor and a row of small trumpets: they climb up and then all sound together */
  dorata: { tune: [[0, 523.6, 0.1], [0.115, 659.6, 0.1], [0.23, 784.4, 0.1], [0.345, 659.6, 0.1]], chord: [523.6, 659.6, 784.4, 1047],
    flare: 2300, ring: 2.8, soft: 1.2, attack: 0.011, scoop: 0.94, least: 0.42, level: 0.076 },
  pietrisco: { tune: [], chord: [377, 504], flare: 3510, ring: 2.61, soft: 0.98, attack: 0.009, scoop: 0.987, least: 0.103, level: 0.104 },
  soprabito: { tune: [], chord: [287, 359], flare: 2110, ring: 3.17, soft: 1.27, attack: 0.022, scoop: 0.955, least: 0.28, level: 0.129 },
  /** two short air trumpets, high and cheeky: me-meep */
  lama: { tune: [[0, 622.3, 0.075], [0.1, 830.6, 0.12]], chord: [622.3, 830.6], flare: 2900, ring: 3, soft: 1.18, attack: 0.007, scoop: 0.96, least: 0.24, level: 0.112 },
  sbuffo: { tune: [], chord: [389, 523, 657], flare: 3340, ring: 2.81, soft: 1.21, attack: 0.012, scoop: 0.969, least: 0.2, level: 0.101 },
  /** the plain town horn of a family car, a cheerful third */
  dado: { tune: [], chord: [466.2, 587.3], flare: 2450, ring: 3.1, soft: 1.1, attack: 0.007, scoop: 0.98, least: 0.14, level: 0.114 },
  /** it bleats: one trumpet that stutters like a billy goat */
  bock: { tune: [[0, 349.2, 0.07], [0.085, 338, 0.06], [0.16, 345, 0.06], [0.235, 330, 0.06], [0.31, 336, 0.06], [0.385, 318, 0.07]], chord: [329.6, 349.2], flare: 1500, ring: 4.2, soft: 1.02, attack: 0.009, scoop: 0.93, least: 0.5, level: 0.112 },
  luggage: { tune: [], chord: [383, 473], flare: 2700, ring: 2.57, soft: 1.24, attack: .008, scoop: .996, least: .132, level: .122 },
  /** two soft notes far apart, a fourth: polite and clear */
  fubuki: { tune: [], chord: [415.3, 554.4], flare: 2200, ring: 2.6, soft: 1.28, attack: 0.014, scoop: 0.985, least: 0.16, level: 0.117 },
  treeline: { tune: [], chord: [409, 489], flare: 2520, ring: 2.65, soft: 1.16, attack: .004, scoop: .97, least: .125, level: .11 },
  /** a growling cluster low down, not friendly at all */
  oni: { tune: [], chord: [196, 277.2, 293.7], flare: 1350, ring: 3.6, soft: 1.05, attack: 0.016, scoop: 0.95, least: 0.22, level: 0.095 },
  foldaway: { tune: [], chord: [363, 448], flare: 2210, ring: 3.04, soft: 1.131, attack: .01, scoop: .982, least: .16, level: .119 },
  tentpeg: { tune: [], chord: [329, 416], flare: 2350, ring: 3.6, soft: 1.14, attack: .012, scoop: .989, least: .141, level: .126 },
  /** a small electric one: three clean notes at once, like a lift arriving */
  baram: { tune: [], chord: [493.9, 622.3, 740], flare: 2700, ring: 2, soft: 1.45, attack: 0.004, scoop: 1, least: 0.12, level: 0.094 },
  dressrehearsal: { tune: [[0, 373, .11], [.132, 491, .12]], chord: [373, 491, 554], flare: 1740, ring: 1.93, soft: 1.46, attack: .008, scoop: .98, least: .13, level: .094 },
  feedbag: { tune: [], chord: [462, 514], flare: 2170, ring: 2.02, soft: 1.095, attack: .006, scoop: .978, least: .149, level: .111 },
  /** one small disc with a loose screw: it says meep, a little out of tune */
  pip: { tune: [], chord: [523.3, 541], flare: 3100, ring: 4.4, soft: 1.02, attack: 0.004, scoop: 0.93, least: 0.11, level: 0.104 },
  /** a very large animal that does not want to be disturbed */
  bull: { tune: [[0, 86, 1.25]], chord: [], flare: 430, ring: 3.4, soft: 0.72, attack: 0.06, scoop: 1, least: 0.05, level: 0.23,
    bend: [[0, 0.74], [0.16, 1.12], [0.45, 1.2], [0.8, 1.02], [1, 0.66]], mouth: { hz: [[0, 240], [0.22, 820], [0.6, 700], [1, 260]], q: 1.5 }, again: 1.9 },
  /** a ship that would like to come past */
  daft: { tune: [], chord: [92.5, 116.5, 155.6], flare: 610, ring: 2.7, soft: 0.8, attack: 0.075, scoop: 0.92, least: 0.55, level: 0.097 },
  /** the horns of the other trucks: two trumpets and a tank of air, the smallest the highest */
  leek: { tune: [], chord: [277.2, 349.2], flare: 1500, ring: 3, soft: 1.02, attack: 0.02, scoop: 0.96, least: 0.24, level: 0.108 },
  /** one long trumpet of brass on the roof of the cab */
  grandad: { tune: [], chord: [174.6, 220], flare: 980, ring: 3.3, soft: 0.92, attack: 0.045, scoop: 0.93, least: 0.36, level: 0.106 },
  millepiedi: { tune: [], chord: [196, 246.9, 311.1], flare: 1350, ring: 2.8, soft: 1.04, attack: 0.028, scoop: 0.95, least: 0.3, level: 0.098 },
  kitchensink: { tune: [], chord: [155.6, 233.1], flare: 1100, ring: 2.9, soft: 0.96, attack: 0.04, scoop: 0.95, least: 0.36, level: 0.108 },
  cattlegrid: { tune: [], chord: [484, 592], flare: 3250, ring: 2.18, soft: 1.082, attack: .003, scoop: .969, least: .128, level: .099 },
  /** two discs a third apart, and no manners: parp */
  bogey: { tune: [], chord: [370, 440], flare: 2050, ring: 3.8, soft: 1.04, attack: 0.008, scoop: 0.95, least: 0.13, level: 0.114 },
  /** quick, high and neat, twice when it is pressed */
  citizen: { tune: [[0, 554.4, 0.06], [0.085, 554.4, 0.06]], chord: [554.4, 659.3], flare: 2850, ring: 2.8, soft: 1.24, attack: 0.004, scoop: 0.995, least: 0.17, level: 0.106 },
  highc: { tune: [], chord: [394, 498], flare: 3120, ring: 2.4, soft: 0.87, attack: 0.012, scoop: 0.978, least: 0.138, level: 0.099 },
  curvy: { tune: [], chord: [423, 519], flare: 2630, ring: 3.1, soft: 1.21, attack: 0.005, scoop: 0.985, least: 0.15, level: 0.107 },
  /** two tones, and somebody leans on them */
  errand: { tune: [], chord: [349.2, 415.3], flare: 1850, ring: 3.2, soft: 1.12, attack: 0.012, scoop: 0.94, least: 0.34, level: 0.112 },
  /** the tune every child in Britain can hear three streets away; it is four hundred years old */
  dripper: { tune: [[0, 880, 0.12], [0.15, 1046.5, 0.26], [0.45, 1174.7, 0.12], [0.6, 1318.5, 0.2], [0.825, 1480, 0.07], [0.9, 1318.5, 0.12], [1.05, 1174.7, 0.26], [1.35, 987.8, 0.12], [1.5, 784, 0.2], [1.725, 880, 0.07], [1.8, 987.8, 0.12],
    [1.95, 1046.5, 0.26], [2.25, 880, 0.12], [2.4, 880, 0.2], [2.625, 830.6, 0.07], [2.7, 880, 0.12], [2.85, 987.8, 0.26], [3.15, 830.6, 0.12], [3.3, 659.3, 0.42]], chord: [], flare: 4200, ring: 5.5, soft: 0.8, attack: 0.003, scoop: 0.995, least: 0.05, level: 0.1, again: 4.3 },
  /** the kettle is ready: a breath, a whistle that climbs and wobbles, and it does not want to stop. An octave below a real one, which is no fun on headphones */
  teatime: { tune: [], chord: [], kettle: [1390, 1431], flare: 1700, ring: 1.2, soft: 2.6, attack: 0.05, scoop: 1, least: 0.45, level: 0.16 },
  /** two notes one after the other, a motor each: both spin up a little, and then they hum together */
  twostep: { tune: [[0, 438.3, 0.15], [0.16, 658.4, 0.17]], chord: [438.3, 440.6, 658.4], flare: 1500, ring: 1.6, soft: 1.55, attack: 0.012, scoop: 0.8, least: 0.2, level: 0.094 },
  halfstep: { tune: [[0, 740, .07], [.09, 939, .094]], chord: [740, 939], flare: 2470, ring: 2.16, soft: 1.31, attack: .006, scoop: .993, least: .12, level: .111 },
  quickmarch: { tune: [[0, 327, .091], [.124, 437, .13]], chord: [327, 437], flare: 2020, ring: 2.12, soft: 1.44, attack: .007, scoop: .976, least: .12, level: .113 },
  /** two tiny discs, very high: an insect with manners */
  midge: { tune: [[0, 1174.7, 0.05], [0.07, 1396.9, 0.08]], chord: [1174.7, 1396.9], flare: 3400, ring: 2.6, soft: 1.3, attack: 0.004, scoop: 1, least: 0.18, level: 0.112 },
  /** three trumpets like a ship that is late */
  gale: { tune: [], chord: [293.7, 370, 440], flare: 2000, ring: 3, soft: 1.18, attack: 0.012, scoop: 0.97, least: 0.2, level: 0.1 },
  /** a bird of prey calls: high, and falling */
  peregrine: { tune: [[0, 1318.5, 0.07], [0.08, 1174.7, 0.07], [0.16, 987.8, 0.14]], chord: [987.8, 1174.7, 1318.5], flare: 3000, ring: 2.8, soft: 1.1, attack: 0.005, scoop: 0.94, least: 0.32, level: 0.092 },
  /** a tiny disc that is very pleased with itself: meep-meep */
  biscuit: { tune: [[0, 698.5, 0.06], [0.09, 698.5, 0.08]], chord: [698.5, 740], flare: 3200, ring: 3.6, soft: 1.12, attack: 0.004, scoop: 0.96, least: 0.18, level: 0.104 },
  shortcrust: { tune: [], chord: [455, 587], flare: 3030, ring: 2.42, soft: 1.19, attack: .003, scoop: .994, least: .1, level: .102 },
  brolly: { tune: [[0, 590, .08], [.13, 721, .14]], chord: [590, 717], flare: 2700, ring: 2.8, soft: 1.18, attack: .005, scoop: .955, least: .13, level: .114 },
  /** two sensible notes from a sensible car */
  blur: { tune: [], chord: [404, 494], flare: 2670, ring: 3.6, soft: 1.08, attack: 0.005, scoop: 0.98, least: 0.14, level: 0.104 },
  passe: { tune: [], chord: [365, 459], flare: 2270, ring: 4.2, soft: 1.14, attack: 0.008, scoop: 0.98, least: 0.16, level: 0.105 },
  chaperone: { tune: [], chord: [384, 478], flare: 2160, ring: 3.1, soft: 1.16, attack: 0.009, scoop: 0.97, least: 0.21, level: 0.11 },
  flatpack: { tune: [], chord: [329.6, 415.3], flare: 1900, ring: 2.8, soft: 1.2, attack: 0.012, scoop: 0.985, least: 0.2, level: 0.115 },
  snowbun: { tune: [], chord: [347, 438], flare: 1830, ring: 3.21, soft: 1.14, attack: 0.018, scoop: 0.966, least: 0.227, level: 0.122 },
  boxroom: { tune: [], chord: [336, 401], flare: 2170, ring: 3.3, soft: 1.27, attack: .009, scoop: .983, least: .177, level: .124 },
  /** three quick chirps, and a fourth a little higher */
  cricket: { tune: [[0, 1661.2, 0.035], [0.06, 1661.2, 0.035], [0.12, 1661.2, 0.035], [0.2, 1864.7, 0.05]], chord: [1661.2, 1864.7], flare: 3800, ring: 2.2, soft: 1.35, attack: 0.003, scoop: 1, least: 0.26, level: 0.1 },
  knucklebone: { tune: [], chord: [542, 677], flare: 2980, ring: 2.3, soft: 1.22, attack: 0.004, scoop: 1, least: 0.1, level: 0.112 },
  hedgefund: { tune: [[0, 463, .112]], chord: [463, 582], flare: 2520, ring: 2.45, soft: 1.23, attack: .005, scoop: .947, least: .09, level: .116 },
  /** the bell of a market stall, twice */
  turnip: { tune: [[0, 784, 0.07], [0.12, 1046.5, 0.12]], chord: [784, 1046.5], flare: 2700, ring: 4, soft: 1.3, attack: 0.003, scoop: 0.995, least: 0.24, level: 0.104 },
  /** round and friendly, a third that smiles */
  ladybird: { tune: [], chord: [440, 554.4], flare: 2300, ring: 3, soft: 1.24, attack: 0.008, scoop: 1.02, least: 0.16, level: 0.114 },
  /** a bulb of rubber on a brass trumpet: a-ooga, nearly */
  cabbage: { tune: [[0, 261.6, 0.1], [0.12, 370, 0.24]], chord: [261.6, 370], flare: 1500, ring: 4, soft: 1.06, attack: 0.014, scoop: 0.88, least: 0.36, level: 0.112 },
  /** the same animal as in front of the tractor, only much larger */
  moonster: { tune: [[0, 68, 1.45]], chord: [], flare: 380, ring: 3.4, soft: 0.7, attack: 0.07, scoop: 1, least: 0.05, level: 0.24,
    bend: [[0, 0.72], [0.18, 1.1], [0.5, 1.2], [0.82, 1], [1, 0.62]], mouth: { hz: [[0, 200], [0.25, 700], [0.62, 600], [1, 220]], q: 1.5 }, again: 2.2 },
};

/** from the shop: they fit every car */
const TOYS: Record<Exclude<HornKind, 'own'> | 'fanfare', HornSpec> = {
  /** quack, quack, quack */
  duck: { tune: [[0, 268, 0.15], [0.21, 262, 0.14], [0.41, 250, 0.19]], chord: [], flare: 1500, ring: 5, soft: 0.5, attack: 0.007, scoop: 1, least: 0.05, level: 0.21,
    bend: [[0, 1.05], [0.18, 1.22], [1, 0.78]], mouth: { hz: [[0, 750], [0.3, 1650], [1, 900]], q: 2.4 }, again: 0.86 },
  /** moo */
  cow: { tune: [[0, 122, 1.55]], chord: [], flare: 520, ring: 3, soft: 0.85, attack: 0.09, scoop: 1, least: 0.05, level: 0.22,
    bend: [[0, 0.82], [0.22, 1.1], [0.6, 1.16], [1, 0.74]], mouth: { hz: [[0, 260], [0.28, 720], [0.7, 640], [1, 300]], q: 1.7 }, again: 2.2 },
  /** five long trumpets on the roof of a locomotive */
  train: { tune: [], chord: [311.1, 370, 415.3, 493.9, 622.3], flare: 1250, ring: 2.9, soft: 1.06, attack: 0.045, scoop: 0.93, least: 0.95, level: 0.082 },
  /** the season's song, for seven little trumpets */
  bells: { tune: [[0, 659.3, 0.17], [0.2, 659.3, 0.17], [0.4, 659.3, 0.34], [0.8, 659.3, 0.17], [1, 659.3, 0.17], [1.2, 659.3, 0.34], [1.6, 659.3, 0.17], [1.8, 784, 0.17], [2, 523.3, 0.26], [2.3, 587.3, 0.08], [2.4, 659.3, 0.5]],
    chord: [], flare: 2500, ring: 2.6, soft: 1.2, attack: 0.009, scoop: 0.96, least: 0.05, level: 0.13, again: 3.3 },
  /** somebody has put a cushion under the co-driver */
  whoopee: { tune: [[0, 82, 0.78], [0.86, 118, 0.12]], chord: [], flare: 420, ring: 2.2, soft: 0.62, attack: 0.012, scoop: 1, least: 0.05, level: 0.23,
    bend: [[0, 1.5], [0.07, 0.98], [0.15, 1.16], [0.24, 0.92], [0.31, 1.1], [0.42, 0.86], [0.5, 1.02], [0.61, 0.78], [0.7, 0.95], [0.8, 0.66], [0.9, 0.82], [1, 0.5]], mouth: { hz: [[0, 900], [0.2, 480], [0.6, 700], [1, 330]], q: 0.9 }, again: 1.5 },
  /** a prize is unwrapped */
  fanfare: { tune: [[0, 523.3, 0.11], [0.13, 523.3, 0.09], [0.24, 523.3, 0.09], [0.35, 784, 0.3], [0.68, 659.3, 0.13]], chord: [523.3, 659.3, 784, 1046.5], flare: 2100, ring: 2.4, soft: 1.22, attack: 0.012, scoop: 0.97, least: 0.95, level: 0.085 },
};
type HornId = CarId | keyof typeof TOYS;
const specOf = (id: HornId): HornSpec => (id in TOYS ? TOYS[id as keyof typeof TOYS] : HORNS[id as CarId]);

/** what the hills send back: seconds, strength, and how dull it has become on the way */
const ECHO = everywhere<[delay: number, strength: number, tone: number]>({
  glen: [0.46, 0.13, 1300], jarvi: [0.31, 0.12, 950], fjell: [0.66, 0.22, 1700], col: [0.53, 0.27, 2100], terra: [0.74, 0.08, 1200],
}, f => f.echo);

/** strength of each overtone of a note; [0] is unused */
export function overtones(spec: HornSpec, hz: number): Float32Array {
  const count = Math.max(4, Math.min(48, Math.floor(11500 / hz)));
  const out = new Float32Array(count + 1);
  let sum = 0;
  for (let n = 1; n <= count; n++) {
    const octaves = Math.log2(n * hz / spec.flare);
    const top = n * hz > 7000 ? (7000 / (n * hz)) ** 2 : 1;
    out[n] = n ** -spec.soft * (1 + spec.ring * Math.exp(-octaves * octaves * 2.6) * n ** 0.55) * top;
    sum += out[n] * out[n];
  }
  const scale = 1 / Math.sqrt(sum);
  for (let n = 1; n <= count; n++) out[n] *= scale;
  return out;
}

interface Voice { gain: GainNode; sources: (OscillatorNode | AudioBufferSourceNode)[]; /** the whistles of a kettle, which sink when it is taken off the stove */ sink?: OscillatorNode[]; /** when each round of the tune is over: the button may be let go at any of these */ free: number[] }

export class Horn {
  private readonly waves = new Map<string, PeriodicWave>();
  private readonly tone: BiquadFilterNode;
  private readonly near: GainNode;
  private readonly echo: { delay: DelayNode; tone: BiquadFilterNode; gain: GainNode }[] = [];
  private voice?: Voice; /** the one let go last: it may still be sounding */ private last?: Voice;
  /** a song is still being played, though the button is up */ private busy = 0;
  private place?: PlaceId;
  private inside?: boolean;
  private steam?: AudioBuffer;

  constructor(private readonly ctx: BaseAudioContext, target: AudioNode) {
    this.tone = ctx.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.Q.value = 0.4;
    this.tone.frequency.value = 9000;
    this.near = ctx.createGain();
    this.tone.connect(this.near).connect(target);
    for (const side of [-0.7, 0.75]) {
      const delay = ctx.createDelay(1.6), tone = ctx.createBiquadFilter(), gain = ctx.createGain(), pan = ctx.createStereoPanner();
      tone.type = 'lowpass';
      gain.gain.value = 0;
      pan.pan.value = side;
      delay.connect(tone).connect(gain).connect(pan).connect(target);
      this.echo.push({ delay, tone, gain });
    }
    // The second hillside hears the first one as well, so the sound rolls away instead of stopping.
    this.echo[0].tone.connect(this.echo[1].delay);
  }

  private wave(car: HornId, hz: number): PeriodicWave {
    const key = `${car}:${hz}`;
    let wave = this.waves.get(key);
    if (!wave) {
      const strength = overtones(specOf(car), hz), n = strength.length;
      const real = new Float32Array(n), imag = new Float32Array(n);
      // Phases that chase each other keep the wave from piling up into one tall spike.
      for (let i = 1; i < n; i++) {
        const phase = -Math.PI * i * (i - 1) / n;
        real[i] = strength[i] * Math.sin(phase); imag[i] = strength[i] * Math.cos(phase);
      }
      wave = this.ctx.createPeriodicWave(real, imag, { disableNormalization: true });
      this.waves.set(key, wave);
    }
    return wave;
  }

  private sound(car: HornId, hz: number, at: number, target: AudioNode, length = 1): OscillatorNode {
    const spec = specOf(car), source = this.ctx.createOscillator();
    source.setPeriodicWave(this.wave(car, hz));
    if (spec.bend) spec.bend.forEach(([t, k], i) => { if (i) source.frequency.linearRampToValueAtTime(hz * k, at + t * length); else source.frequency.setValueAtTime(hz * k, at); });
    else { source.frequency.setValueAtTime(hz * spec.scoop, at); source.frequency.setTargetAtTime(hz, at, 0.012 + spec.attack); }
    if (spec.mouth) {
      const mouth = this.ctx.createBiquadFilter(); mouth.type = 'bandpass'; mouth.Q.value = spec.mouth.q; mouth.connect(target); target = mouth;
      spec.mouth.hz.forEach(([t, f], i) => { if (i) mouth.frequency.linearRampToValueAtTime(f, at + t * length); else mouth.frequency.setValueAtTime(f, at); });
    }
    source.connect(target);
    source.start(at);
    return source;
  }

  /** Two whistles a little apart, so that they flutter; under them the steam, loudest before they speak. */
  private boil(id: HornId, notes: readonly number[], begin: number, voice: Voice): void {
    const { ctx } = this, wobble = ctx.createOscillator(), sway = ctx.createGain(), tone = ctx.createGain();
    // it needs a second to get there, and the wobble grows with it
    wobble.frequency.value = 5.6; sway.gain.setValueAtTime(0, begin); sway.gain.linearRampToValueAtTime(26, begin + 1.3); wobble.connect(sway); wobble.start(begin);
    tone.gain.setValueAtTime(0, begin); tone.gain.linearRampToValueAtTime(0.12, begin + 0.12); tone.gain.linearRampToValueAtTime(0.5, begin + 0.55); tone.gain.linearRampToValueAtTime(0.8, begin + 1.5); tone.connect(voice.gain);
    voice.sources.push(wobble);
    const climb = (param: AudioParam, hz: number) => { param.setValueAtTime(hz * 0.42, begin); param.linearRampToValueAtTime(hz * 0.55, begin + 0.12); param.exponentialRampToValueAtTime(hz * 0.93, begin + 0.75); param.linearRampToValueAtTime(hz, begin + 1.6); };
    voice.sink = notes.map(hz => {
      const whistle = ctx.createOscillator(); whistle.setPeriodicWave(this.wave(id, hz)); climb(whistle.frequency, hz);
      sway.connect(whistle.detune); whistle.connect(tone); whistle.start(begin); voice.sources.push(whistle); return whistle;
    });
    if (!this.steam) {
      this.steam = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const data = this.steam.getChannelData(0); let bits = 0x51ab3d7;
      for (let i = 0; i < data.length; i++) { bits ^= bits << 13; bits ^= bits >>> 17; bits ^= bits << 5; data[i] = bits / 2147483648; }
    }
    const steam = ctx.createBufferSource(), spout = ctx.createBiquadFilter(), breath = ctx.createGain();
    steam.buffer = this.steam; steam.loop = true; spout.type = 'bandpass'; spout.Q.value = 2.2; climb(spout.frequency, notes[0] * 1.25);
    breath.gain.setValueAtTime(0, begin); breath.gain.linearRampToValueAtTime(1.5, begin + 0.09); breath.gain.linearRampToValueAtTime(0.4, begin + 1);
    steam.connect(spout).connect(breath).connect(voice.gain); steam.start(begin); voice.sources.push(steam);
  }

  /** The same pair of hills answers the horn and whatever else is loose on the car. */
  carry(source: AudioNode): void { source.connect(this.tone); source.connect(this.echo[0].delay); }

  /** `to`: through the machine's panner, or straight out into the garage */
  press(id: HornId, time: number, to?: AudioNode, cents = 0): void {
    if (this.voice || time < this.busy) return;
    const spec = specOf(id), gain = this.ctx.createGain(), voice: Voice = { gain, sources: [], free: [] };
    gain.gain.value = spec.level;
    if (to) gain.connect(to);
    else this.carry(gain);
    let begin = time;
    for (let round = 0; round < (spec.again ? 8 : 1); round++) {
      for (const [at, hz, length] of spec.tune) {
        const start = time + round * (spec.again ?? 0) + at, g = this.ctx.createGain(), source = this.sound(id, hz, start, g, length);
        g.gain.setValueAtTime(0, start);
        g.gain.setTargetAtTime(1.5, start, spec.attack);
        g.gain.setTargetAtTime(0, start + length * 0.86, 0.012);
        g.connect(gain); source.stop(start + length + 0.09); voice.sources.push(source);
        begin = start + length + 0.015;
      }
      voice.free.push(begin + spec.least);
    }
    if (spec.chord.length) {
      const held = this.ctx.createGain();
      held.gain.setValueAtTime(0, begin);
      held.gain.setTargetAtTime(1, begin, spec.attack);
      held.connect(gain);
      for (const hz of spec.chord) voice.sources.push(this.sound(id, hz, begin, held));
    }
    if (spec.kettle) this.boil(id, spec.kettle, begin, voice);
    if (cents) for (const source of voice.sources) source.detune.value = cents;
    if (id in SHED_HORNS) this.busy = voice.free[0];
    this.voice = voice;
  }

  /** whatever still sounds stops: somebody wants to hear the next one */
  hush(time: number): void {
    this.busy = 0; const { voice } = this; this.voice = undefined;
    for (const v of [voice, this.last]) if (v) { v.gain.gain.cancelScheduledValues(time); v.gain.gain.setTargetAtTime(0, time, 0.008); for (const s of v.sources) s.stop(time + 0.06); }
    this.last = undefined;
  }

  release(time: number): void {
    const { voice } = this;
    if (!voice) return;
    this.voice = undefined; this.last = voice;
    // a tune is played to its end, a chord stops as soon as it may
    const end = voice.free.length > 1 ? voice.free.find(t => t >= time - 0.02) ?? time : Math.max(time, voice.free[0]);
    voice.gain.gain.setTargetAtTime(0, end, voice.sink ? 0.13 : 0.022);
    for (const { detune } of voice.sink ?? []) detune.setTargetAtTime(-1500, end, 0.3);
    if (voice.free.length > 1) this.busy = end;
    voice.sources.at(-1)!.onended = () => voice.gain.disconnect();
    for (const source of voice.sources) source.stop(end + (voice.sink ? 0.8 : 0.25));
  }

  /** where it is heard: the cabin swallows the top, every place has its own hills */
  hear(place: PlaceId, inside: boolean, time: number): void {
    if (inside !== this.inside) {
      this.inside = inside;
      this.tone.frequency.setTargetAtTime(inside ? 1900 : 9000, time, 0.03);
      this.near.gain.setTargetAtTime(inside ? 0.72 : 1, time, 0.03);
    }
    if (place === this.place) return;
    this.place = place;
    const [delay, strength, tone] = ECHO[place];
    this.echo.forEach((e, i) => {
      e.delay.delayTime.setValueAtTime(delay * (i ? 0.62 : 1), time);
      e.tone.frequency.setTargetAtTime(tone * (i ? 0.75 : 1), time, 0.02);
      e.gain.gain.setTargetAtTime(strength * (i ? 0.8 : 1), time, 0.02);
    });
  }
}
