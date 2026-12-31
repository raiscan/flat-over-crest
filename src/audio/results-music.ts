/** Across the line. The two opening bars play once, then the band carries on. */
import { Rng } from '../shared/rng';
import { filter, gain, level } from './nodes';

export const RESULTS_TICK = 60 / 105.13 / 4, RESULTS_INTRO_BARS = 2, RESULTS_BODY_BARS = 24;
const ticks = 24, barTicks = 16 * ticks, loop = RESULTS_BODY_BARS * barTicks;
const tau = 2 * Math.PI, hz = (key: number) => 440 * 2 ** ((key - 69) / 12);
export const resultsLoopFrames = (rate: number) => Math.round(rate * RESULTS_TICK * 16 * RESULTS_BODY_BARS);

/** Ring a band of the noise at constant power, even for the narrow metal modes. */
function band(rate: number, frequency: number, q: number) {
  const w = tau * Math.min(.45, frequency / rate), a = Math.sin(w) / (2 * q);
  const k = Math.sqrt(a / (1 + a)), b = 2 * Math.cos(w) / (1 + a), c = (1 - a) / (1 + a);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x: number) => {
    const y = k * (x - x2) + b * y1 - c * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y;
  };
}

function makeKit(ctx: BaseAudioContext) {
  const rate = ctx.sampleRate, rng = new Rng(0xbc082);
  function sample(seconds: number, sound: (t: number, x: number) => number) {
    const buffer = ctx.createBuffer(1, Math.ceil(rate * seconds), rate), data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      data[i] = sound(t, 2 * rng.next() - 1) * Math.min(1, t * 1800, (seconds - t) * 156);
    }
    return buffer;
  }
  // The derivative of atan gives the fast bend at the front and the nearly flat tail.
  const tip = band(rate, 2780, 1.6);
  const kick = sample(.285, (t, x) => {
    const phase = tau * (47.4 * t + 1.234 * Math.atan(t / .0145));
    const skin = Math.sin(phase) + .082 * Math.sin(2 * phase) * Math.exp(-14 * t);
    return skin * (1 - .34 * Math.exp(-56 * t)) * Math.exp(-45 * t * t) + .17 * tip(x) * Math.exp(-220 * t);
  });
  const paper = band(rate, 2840, 2.7);
  let turn = 0;
  const knock = sample(.125, (t, x) => {
    turn += (83 + 148 * Math.exp(-1450 * t * t)) / rate;
    return (1 - Math.exp(-139 * t)) * (1.29 * Math.sin(tau * turn) * Math.exp(-520 * t * t)
      + .41 * paper(x) * Math.exp(-89 * t));
  });
  function snare(wide: boolean) {
    const crack = band(rate, 1570, 2.3), rasp = band(rate, 3630, 1.45), clap = band(rate, 1150, 3.3);
    return sample(wide ? .225 : .204, (t, x) => {
      const shell = Math.sin(tau * (251 * t + .27 * (1 - Math.exp(-142 * t)))) + .28 * Math.sin(tau * 290 * t)
        + .31 * Math.sin(tau * 390 * t) + .25 * Math.sin(tau * 460 * t) + .34 * Math.sin(tau * 205 * t);
      const wires = .48 * crack(x) + .41 * rasp(x) + (wide ? .49 : .16) * clap(x);
      const swell = (t - .042) / .012;
      const stroke = (wide ? .87 : 1) * shell * Math.exp(-23 * t)
        + wires * (wide ? 1.29 + .98 * Math.exp(-swell * swell) : 1) * Math.exp(-12.8 * t);
      return 1.59 * Math.tanh(stroke / 1.59);
    });
  }
  const stick = band(rate, 1260, 2.7);
  const tom = sample(.136, (t, x) => {
    const skin = Math.sin(tau * 201 * t) + .56 * Math.sin(tau * 310 * t)
      + .35 * Math.sin(tau * 445 * t) + .24 * Math.sin(tau * 560 * t);
    return skin * Math.exp(-23 * t) + .46 * stick(x) * Math.exp(-55 * t);
  });
  const [a, b, c, d] = [5890, 6380, 7270, 7930].map(f => band(rate, f, 31));
  const hiss = band(rate, 8960, 6.5);
  const hat = sample(.218, (t, x) => {
    const wash = .36 * a(x) + .34 * b(x) + .23 * c(x) + .19 * d(x) + .28 * hiss(x);
    const shimmer = (t - .112) / .013;
    return wash * (1 - Math.exp(-182 * t)) * (1 + .42 * Math.exp(-shimmer * shimmer)) * Math.exp(-15.8 * t);
  });
  const block = sample(.172, t => {
    const ring = Math.sin(tau * 807 * t) + .17 * Math.sin(tau * 538 * t) + .18 * Math.sin(tau * 1077 * t)
      + .16 * Math.sin(tau * 1615 * t) + .073 * Math.sin(tau * 2421 * t);
    return ring * (1 - Math.exp(-340 * t)) * (1.12 * Math.exp(-49 * t) + .15 * Math.exp(-13 * t));
  });
  const fret = band(rate, 1840, 1.9), pin = band(rate, 10830, 11);
  const pick = sample(.032, (t, x) => .71 * fret(x) * Math.exp(-136 * t) + .37 * pin(x) * Math.exp(-395 * t));
  const samples = { kick, knock, tight: snare(false), broad: snare(true), tom, hat, block, pick };
  function wave(...partials: number[]) {
    return ctx.createPeriodicWave(new Float32Array(partials.length + 1), Float32Array.of(0, ...partials));
  }
  // Keep the pluck and its fundamental in phase as the bright overtones fall away.
  const core = wave(1, .278, .058, -.012);
  const wire = wave(0, .62, .51, -.27, -.144, .081, .052, .058, .041, -.037, -.022, .018);
  const warm = wave(1, .43, .13, -.11, -.061, .056, .044, .021, .023, -.021, .018);
  const brass = wave(1, .72, .2, -.22, .079, .135, -.08, .057, .048, -.032, .02);
  const chop = wave(1, .38, .28, -.23, .29, .28, -.04, .14, .11, -.14, .08, .08, -.09, .07, .069, -.058, .06, .05);
  const bed = wave(1, .57, .28, -.2, .035, .138, -.084, .062, -.04, .035);
  const glint = wave(.41, .72, .14, 1, .035, -.057, 0, .25);
  const low = wave(1, .45, .18, -.13, .2, .09, -.098, .11, .15, -.07, .028, .054, -.089, .12, .092);
  const middle = wave(1, .56, .21, -.28, .18, .22, -.39, .16, .2, -.068);
  const high = wave(1, .89, .315, -.51, .18, .41, -.78, .17, .24, -.066);
  return { samples, core, wire, warm, brass, chop, bed, glint, low, middle, high };
}
type Kit = ReturnType<typeof makeKit>;
const kits = new WeakMap<BaseAudioContext, Kit>();

// Sixteenth, key, gate in ms, touch. Answer a low thumb stroke with a popped octave.
// The last eight bars take the bass down to D, then walk back up through G and C.
type Note = [step: number, key: number, ms: number, touch?: number];
const bass: Note[][] = [
  [[0, 33, 317], [3, 45, 52, .77], [5, 40, 63], [6, 43, 127], [8, 33, 394], [11, 36, 61], [14, 38, 169]],
  [[0, 33, 137], [2, 40, 152], [4, 43, 92, .72], [5, 45, 187], [8, 33, 149], [10, 31, 234], [13, 33, 61], [15, 32, 58, .78]],
  [[0, 33, 329], [3, 45, 54], [6, 40, 122], [7, 36, 54, .74], [9, 38, 309], [12, 45, 78, .82], [14, 36, 146]],
  [[0, 33, 159], [2, 31, 127], [3, 33, 218], [6, 45, 92, .7], [8, 40, 286], [11, 43, 58], [13, 40, 119], [15, 36, 61]],
  [[0, 33, 351], [3, 45, 59], [5, 40, 61], [6, 43, 206], [9, 33, 137], [11, 36, 60], [13, 38, 263]],
  [[0, 31, 241], [3, 43, 57], [5, 38, 58, .76], [7, 41, 153], [9, 36, 236], [12, 43, 109], [14, 35, 167]],
  [[0, 33, 239], [2, 45, 77, .83], [4, 40, 117], [6, 36, 141], [7, 33, 125], [9, 33, 238], [12, 43, 127], [14, 40, 195]],
  [[0, 33, 164], [2, 31, 128], [3, 33, 195], [6, 45, 106], [8, 38, 259], [11, 36, 58], [13, 35, 196], [15, 40, 57]],
];
const lift: Note[][] = [
  [[0, 26, 411], [4, 38, 131], [6, 33, 154], [8, 38, 283], [11, 41, 51], [14, 36, 162]],
  [[0, 31, 326], [3, 43, 56], [6, 38, 174], [8, 31, 176], [10, 41, 156], [13, 38, 141], [15, 35, 59]],
  [[0, 36, 387], [4, 43, 117], [5, 48, 95], [7, 36, 226], [10, 31, 196], [13, 35, 121], [15, 36, 53]],
  [[0, 33, 301], [3, 45, 56], [6, 43, 175], [8, 33, 249], [11, 36, 60], [13, 35, 258]],
  [[0, 26, 323], [3, 38, 58], [5, 33, 127], [8, 38, 247], [10, 41, 156], [11, 45, 58], [14, 36, 171]],
  [[0, 31, 151], [2, 38, 183], [5, 43, 127], [8, 31, 342], [11, 41, 59], [13, 38, 207], [15, 35, 57]],
  [[0, 36, 323], [3, 43, 56], [5, 48, 106], [7, 36, 215], [10, 31, 153], [12, 33, 274], [15, 35, 54]],
  [[0, 28, 341], [3, 40, 54], [6, 35, 151], [8, 28, 314], [11, 40, 58], [14, 31, 139], [15, 32, 60, .76]],
];

const chords = {
  am: [52, 55, 59, 60, 64], a11: [55, 60, 62, 64, 69], d9: [54, 60, 64, 69],
  em: [52, 55, 59, 62, 66], g13: [53, 59, 62, 64, 69], c9: [52, 55, 59, 62, 67],
  dm: [53, 57, 60, 64], g: [53, 59, 64, 69], c: [52, 59, 62, 67], a: [55, 60, 64, 69],
  sus: [52, 57, 62, 66], e7: [50, 56, 60, 64],
};
type Chord = [step: number, shape: keyof typeof chords, ms: number, touch?: number];
const chops: Chord[][] = [
  [[0, 'am', 228], [6, 'a11', 92, .87]], [],
  [[1, 'am', 99], [6, 'a11', 143], [9, 'd9', 263], [14, 'am', 94]],
  [[3, 'am', 117], [7, 'em', 78, .78], [10, 'em', 239]],
  [[0, 'am', 166], [6, 'a11', 97], [13, 'd9', 198]],
  [[1, 'g13', 96], [3, 'g13', 188], [9, 'c9', 218], [14, 'em', 96]],
  [[0, 'am', 119], [5, 'a11', 111]], [],
  [[0, 'am', 206], [3, 'a11', 82], [9, 'am', 114]], [[5, 'am', 127, .82]],
  [[1, 'am', 94], [6, 'a11', 108], [9, 'd9', 109], [11, 'd9', 174]],
  [[3, 'am', 201], [10, 'em', 119]], [[0, 'am', 165], [6, 'a11', 84], [13, 'd9', 233]],
  [[3, 'g13', 214], [9, 'c9', 183], [13, 'em', 129]], [], [],
];
const holds: Chord[][] = [
  [[0, 'dm', 972], [9, 'dm', 718, .87]], [[0, 'g', 834], [8, 'g13', 884]],
  [[0, 'c', 1040], [10, 'c9', 556]], [[0, 'a', 966], [9, 'am', 536]],
  [[0, 'dm', 1014], [8, 'dm', 764]], [[0, 'g13', 1360], [11, 'g', 441]],
  [[0, 'c9', 920], [9, 'a', 668]], [[0, 'sus', 965], [8, 'e7', 1004]],
];
// The soft answer, then little sparks high on the left in the gaps between chords.
const answers: Note[][] = [
  [[7, 64, 162], [10, 67, 287], [14, 69, 956]], [[7, 72, 172], [10, 71, 257], [13, 69, 537]],
  [[3, 64, 221], [6, 69, 321], [10, 72, 933]], [[3, 71, 174], [6, 67, 384], [11, 64, 457]],
];
const sparks: Note[][] = [
  [[13, 76, 134]], [[2, 79, 101], [7, 76, 121], [11, 72, 271]],
  [[3, 76, 139], [14, 81, 141]], [[6, 79, 97], [12, 74, 179], [15, 71, 108]],
  [], [[14, 79, 112]], [[2, 76, 148], [5, 72, 88], [10, 71, 269]], [[1, 69, 121], [6, 76, 234]],
];
// The first two phrases hang on the ninth and the thirteenth, leaving the bass to
// turn the chord underneath. Answer low, climb once more, then take a breath.
const solo: Note[][] = [
  [[0, 76, 1258], [10, 74, 152], [11, 72, 326], [15, 69, 92]],
  [[2, 71, 171], [5, 74, 314], [8, 76, 992]],
  [[1, 72, 305], [5, 69, 131], [7, 67, 991]],
  [[0, 64, 378], [5, 67, 162], [7, 69, 733], [14, 72, 127]],
  [[0, 74, 405], [4, 76, 137], [6, 77, 1201], [15, 76, 108]],
  [[2, 74, 644], [8, 71, 138], [10, 69, 293], [13, 67, 209]],
  [[0, 64, 916], [8, 67, 171], [10, 71, 432]],
  // A, E, D, C, B ... the last A arrives with Am9 on the next downbeat.
  [[3, 69, 151], [6, 76, 419], [10, 74, 114], [11, 72, 379], [15, 71, 75]],
];

const kicks = ['3.....2.3..1....', '3..1...2..3..1..', '3....1..3.2...1.', '3..2....3..1..2.'];
const knocks = ['...2.....1...2..', '..1..2..2......1', '...1..2....2.1..', '..1..2...2.....1'];
const bells = ['.1.....2...1.2..', '...2.1...2.....1', '.....2.1...2....', '.2.....1.2...1..'];
const rolls = ['...1.2..', '.2.1..21', '...21..2', '.1...2.1'];
type Drum = keyof Kit['samples'];
type Voice = 'support' | 'warm' | 'fanfare' | 'stab' | 'bed' | 'glint' | 'lead' | 'bass';
type Cue = { tick: number; part: Drum | Voice; key: number; gate: number; amp: number };

function arrange() {
  const intro: Cue[] = [], body: Cue[] = [];
  let bar = -RESULTS_INTRO_BARS;
  // Even eighths. Of the 48 ticks in each, give the first sixteenth 32 and the second 16.
  function put(s: number, part: Cue['part'], key: number, ms: number, amp = 1, late = 0) {
    const tick = bar * barTicks + s * ticks + (s % 2) * 8 + late;
    if (bar < 0 && (part === 'warm' || part === 'fanfare')) amp *= .81;
    (bar < 0 ? intro : body).push({ tick, part, key, gate: ms / 1000, amp });
  }
  function line(part: Voice, notes: Note[]) {
    for (const [s, key, ms, amp] of notes) put(s, part, key, ms, amp);
  }
  function chord(s: number, part: 'warm' | 'stab' | 'bed', keys: number[], ms: number, amp = 1) {
    for (const [i, key] of keys.entries()) {
      put(s, part, key, ms, amp * (i === keys.length - 1 ? 1.1 : 1), part === 'stab' ? i >> 1 : 0);
    }
  }
  // The top of the opening C6/9 jumps a fifth. Hold the fourth note over D9,
  // then keep the E suspended until the little roll a beat before the band enters.
  line('support', [[0, 36, 1020], [8, 38, 1050]]);
  chord(0, 'warm', [48, 52, 55, 62], 1037);
  chord(8, 'warm', [50, 54, 57, 64], 1036);
  line('fanfare', [[0, 69, 278], [3, 76, 438], [7, 74, 68], [8, 72, 877]]);
  bar++;
  line('support', [[0, 40, 1638]]);
  chord(0, 'warm', [50, 57, 59, 66], 1526);
  line('fanfare', [[0, 71, 467], [5, 69, 741], [11, 68, 432]]);
  put(10, 'glint', 76, 1107, .78);
  put(12, 'tight', 1, 53, .91); put(13, 'tight', 1.06, 45, .56);
  put(14, 'broad', 1, 0, 1); put(14, 'kick', 1, 161, .84);
  put(14, 'bass', 40, 138, .85); put(15, 'lead', 71, 75, .87);

  for (bar = 0; bar < RESULTS_BODY_BARS; bar++) {
    const row = bar % 4, repeat = bar >= 8 && bar < 16, up = bar >= 16;
    const pattern = repeat ? (row + 2) % 4 : row;
    for (let s = 0; s < 16; s++) {
      const fill = row === 3 && s >= 8, woody = bar === 15 && s >= 9;
      const k = Number(kicks[pattern][s]), n = Number(knocks[pattern][s]), b = Number(bells[pattern][s]);
      if (k && !woody) put(s, 'kick', 1, k === 1 ? 144 : 0, [0, .66, .88, 1][k]);
      if (n && !fill) put(s, 'knock', 1, 0, n === 2 ? 1 : .65);
      if (s === 4 || s === 12) put(s, s === 4 ? 'tight' : 'broad', 1, 0, s === 4 ? 1 : .96, 1);
      if (s % 4 === 2 && !woody) {
        const short = (s === 6 && row % 2 === 1) || (s === 14 && fill);
        put(s, 'hat', 1 + .009 * ((bar + s) % 3 - 1), short ? 109 : 0, s === 2 || s === 10 ? 1 : .87);
      }
      if (b && !fill) put(s, 'block', 1, b === 1 ? 65 : 0, b === 1 ? .62 : 1);
      if (woody) {
        if (s !== 12) put(s, 'tom', 1.12 - (s - 9) * .035, s % 2 ? 66 : 0, s % 2 ? .75 : 1.1);
      } else if (fill) {
        const r = Number(rolls[Math.floor(bar / 4) % 4][s - 8]);
        if (r && s !== 12) put(s, 'tight', .95 + (s - 8) * .013, r === 1 ? 46 : 89, r * .32);
      } else if (s === [5, 11, 15, 7][pattern]) put(s, 'tight', 1.048, 49, .24, -1);
    }

    line('bass', up ? lift[bar - 16] : bass[bar % 8]);
    if (!bar) put(0, 'lead', 69, 555);
    if (bar === 3 || bar === 4) line('fanfare', answers[bar - 3]);
    if (bar === 12 || bar === 13) line('fanfare', answers[bar - 10]);
    if (repeat) line('glint', sparks[bar - 8]);
    if (up) {
      line('lead', solo[bar - 16]);
      for (const [s, name, ms, amp] of holds[bar - 16]) chord(s, 'bed', chords[name], ms, amp);
      if (bar >= 20) {
        const left = [[50, 57], [47, 53], [48, 55], [47, 52]][row];
        chord(0, 'warm', left, 1137, .72);
        if (row !== 3) chord(10, 'warm', [left[0] + 12, left[1]], 464, .55);
      }
    } else {
      for (const [s, name, ms, amp] of chops[bar]) chord(s, 'stab', chords[name], ms, amp);
    }
  }
  const order = (a: Cue, b: Cue) => a.tick - b.tick;
  return { intro: intro.sort(order), body: body.sort(order) };
}
const score = arrange();

export function resultsMusic(ctx: BaseAudioContext, to: AudioNode, time = ctx.currentTime) {
  let kit = kits.get(ctx);
  if (!kit) kits.set(ctx, kit = makeKit(ctx));
  const { samples, core, wire, warm, brass, chop, bed, glint, low, middle, high } = kit;
  const colours = { support: core, warm, fanfare: brass, stab: chop, bed, glint };
  const shared: AudioNode[] = [], voices = new Map<AudioScheduledSourceNode, () => void>();
  function keep<T extends AudioNode>(node: T) { shared.push(node); return node; }
  const output = keep(gain(ctx, to, .9)), mix = keep(filter(ctx, output, 'highpass', 20));
  mix.Q.value = -3;
  // Each tap hears the mono signal before panning. Neither feeds back into the other.
  const send = keep(ctx.createGain()), pair = keep(ctx.createChannelMerger(2));
  pair.connect(mix);
  for (const [i, seconds] of [.18605, .28005].entries()) {
    const delay = keep(ctx.createDelay(.3));
    delay.delayTime.value = seconds;
    send.connect(delay); delay.connect(pair, 0, i);
  }
  function bus(volume: number, side = 0, echo = 0) {
    const out = keep(ctx.createGain());
    out.gain.value = volume;
    if (side) {
      const pan = keep(ctx.createStereoPanner());
      pan.pan.value = side; pan.connect(mix); out.connect(pan);
    } else out.connect(mix);
    if (echo) out.connect(keep(gain(ctx, send, echo)));
    return out;
  }
  const snare = bus(.219, 0, .25);
  const route = {
    kick: bus(.348), knock: bus(.243), tight: snare, broad: snare, tom: bus(.154),
    hat: bus(.293, -.397), block: bus(.2, .51), pick: bus(.126),
    bass: bus(.216), support: bus(.091), warm: bus(.097, -.41, .267), fanfare: bus(.159, -.38, .29),
    stab: bus(.089, 0, .33), glint: bus(.07, -.35, .29), bed: bus(.066, .328, .27), lead: bus(.111, 0, .292),
  };

  function play(source: AudioScheduledSourceNode, at: number, seconds: number, ...nodes: AudioNode[]) {
    const release = () => {
      source.onended = null; voices.delete(source); source.disconnect();
      for (const node of nodes) node.disconnect();
    };
    source.onended = release; voices.set(source, release);
    source.start(at); source.stop(at + seconds);
  }
  function hit(at: number, name: Drum, speed: number, gate: number, amp: number) {
    const source = ctx.createBufferSource(), out = gain(ctx, route[name], amp);
    source.buffer = samples[name]; source.playbackRate.value = speed;
    source.connect(out);
    if (gate) {
      out.gain.setValueAtTime(amp, at + gate - .006);
      out.gain.linearRampToValueAtTime(0, at + gate);
    }
    play(source, at, gate || samples[name].duration / speed, out);
  }
  function tone(wave: PeriodicWave, key: number, dest: AudioNode, cents = 0) {
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(wave); osc.frequency.value = hz(key);
    osc.detune.value = cents; osc.connect(dest);
    return osc;
  }
  function pluck(at: number, key: number, gate: number, amp: number) {
    const pop = key >= 43, out = gain(ctx, route.bass), bright = gain(ctx, out);
    const touch = amp * (pop ? .78 : 1);
    out.gain.setValueAtTime(0, at);
    out.gain.linearRampToValueAtTime(touch * .63, at + .004);
    out.gain.linearRampToValueAtTime(touch, at + .045);
    out.gain.linearRampToValueAtTime(touch * .78, at + gate);
    out.gain.linearRampToValueAtTime(0, at + gate + .027);
    // Give the string a couple of bright cycles before it settles on the round core.
    bright.gain.setValueAtTime(pop ? 1.29 : .99, at);
    bright.gain.setValueAtTime(pop ? 1.29 : .99, at + .033);
    bright.gain.exponentialRampToValueAtTime(.008, at + .116);
    const snap = tone(wire, key, bright), body = tone(core, key, out);
    for (const node of [snap, body]) {
      node.detune.value = pop ? 62 : 35;
      node.detune.setValueAtTime(node.detune.value, at);
      node.detune.linearRampToValueAtTime(-4, at + .022);
    }
    play(snap, at, gate + .029, bright); play(body, at, gate + .029, out);
    hit(at, 'pick', pop ? 1.07 : .93, 0, amp * (pop ? 1.27 : .77));
  }

  function isDrum(part: Cue['part']): part is Drum { return part in samples; }
  function sound(at: number, { part, key, gate, amp }: Cue) {
    if (part === 'bass') return pluck(at, key, gate, amp);
    if (isDrum(part)) return hit(at, part, key, gate, amp);
    const out = gain(ctx, route[part]);
    const solo = part === 'lead', short = part === 'stab', soft = part === 'warm' || part === 'fanfare';
    const wave = solo ? (key >= 72 ? high : key > 69 ? middle : low) : colours[part];
    const swell = part === 'support' ? .207 : part === 'warm' && gate > 1 ? .138 : .059;
    const attack = Math.min(gate * .42, short ? .013 : solo ? (key >= 72 ? .024 : .041) : swell);
    const release = Math.min(gate * .38, short ? .024 : soft ? .098 : .063);
    const seconds = gate + release + .002;
    const cents = solo ? key >= 72 ? 19 : 7 : soft ? key >= 64 ? 15 : -3 : (key * 7 % 9) - 4;
    const toneFilter = filter(ctx, out, 'lowpass', 1390);
    toneFilter.Q.value = -3;
    toneFilter.frequency.setValueAtTime(1390, at);
    toneFilter.frequency.exponentialRampToValueAtTime(Math.min(ctx.sampleRate * .45, short ? 6670 : solo ? 9640 : 5670), at + attack);
    if (short) toneFilter.frequency.exponentialRampToValueAtTime(1490, at + .12);
    const voice = tone(wave, key, toneFilter, cents);
    if (soft) {
      const twin = gain(ctx, toneFilter, .38);
      play(tone(warm, key, twin, cents + 8), at, seconds, twin);
    }
    if (solo) {
      // Ease up to pitch. Let the reed speak straight before the vibrato comes in.
      voice.detune.value = cents - (gate > .4 ? 81 : 21);
      voice.detune.setValueAtTime(voice.detune.value, at);
      voice.detune.linearRampToValueAtTime(cents, at + attack + .012);
    }
    if ((solo || part === 'glint') && gate > .46) {
      const lfo = ctx.createOscillator(), depth = ctx.createGain();
      depth.gain.value = 0; lfo.frequency.value = 6.15; lfo.connect(depth); depth.connect(voice.detune);
      const wait = Math.max(.3, gate * .32);
      depth.gain.setValueAtTime(0, at + wait);
      depth.gain.linearRampToValueAtTime(solo ? 21 : 11, at + wait + .16);
      play(lfo, at, seconds, depth);
    }
    out.gain.setValueAtTime(0, at);
    out.gain.linearRampToValueAtTime(amp, at + attack);
    out.gain.linearRampToValueAtTime(amp * (short ? .77 : .88), at + gate);
    out.gain.linearRampToValueAtTime(0, at + gate + release);
    play(voice, at, seconds, out, toneFilter);
  }

  const offline = 'startRendering' in ctx;
  const epoch = Math.max(time, ctx.currentTime) + (offline ? 0 : .025);
  const leadIn = RESULTS_INTRO_BARS * barTicks, tick = RESULTS_TICK / ticks;
  const introFrames = Math.round(leadIn * tick * ctx.sampleRate), frames = resultsLoopFrames(ctx.sampleRate);
  let turn = -1, next = 0, timer: ReturnType<typeof setInterval> | undefined, stopped = false;
  function pump() {
    if (stopped) return;
    const now = ctx.currentTime, earliest = offline ? epoch : now + .004;
    const end = offline ? (ctx as OfflineAudioContext).length / ctx.sampleRate : now + .2;
    // Leave missed attacks behind, even after a whole lap in a sleeping tab.
    const current = Math.floor(((earliest - epoch) / tick - leadIn) / loop);
    if (current > turn) { turn = current; next = 0; }
    for (;;) {
      const list = turn < 0 ? score.intro : score.body, cue = list[next];
      // Map the whole period to frames once. A release or echo can outlive its turn.
      const offset = turn < 0 ? cue.tick : turn * loop + cue.tick;
      const at = epoch + (offline
        ? (introFrames + Math.round(offset * (turn < 0 ? introFrames / leadIn : frames / loop))) / ctx.sampleRate
        : (leadIn + offset) * tick);
      if (at >= end) break;
      if (at >= earliest) sound(at, cue);
      if (++next === list.length) { turn++; next = 0; }
    }
  }
  function close() {
    stopped = true;
    clearInterval(timer);
    ctx.removeEventListener('statechange', state);
    ctx.removeEventListener('complete', close);
    for (const [voice, release] of voices) { voice.stop(); release(); }
    for (const node of shared) node.disconnect();
  }
  function state() {
    clearInterval(timer);
    if (ctx.state === 'closed' || stopped) { close(); return; }
    if (ctx.state === 'running') { pump(); timer = setInterval(pump, 25); }
  }
  if (offline) {
    ctx.addEventListener('complete', close);
    pump();
  } else {
    ctx.addEventListener('statechange', state);
    state();
  }
  function stop(now = ctx.currentTime) {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
    level(output.gain, 0, now, .014);
    if (!offline && (now <= epoch || ctx.state !== 'running')) { close(); return; }
    // Retire the returns on the audio clock as well, even if the tab goes to sleep.
    const end = ctx.createOscillator();
    end.onended = close; end.start(now); end.stop(now + .113);
  }
  return { gain: output, stop };
}
