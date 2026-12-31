/** Behind the garage. Four beats to the bar, two big steps for the bass. */
import { Rng } from '../shared/rng';
import { filter, gain, level } from './nodes';

export const SHED_TICK = 60 / 90 / 4, SHED_BARS = 32;
const tau = 2 * Math.PI, turn = 16 * SHED_BARS, period = turn * SHED_TICK;
const pitch = (key: number) => 440 * 2 ** ((key - 69) / 12);

// The roots belong to the bass. The right end of each voicing moves by small steps.
const chords = {
  G6: [59, 64, 69], G7M: [59, 62, 69], G9: [57, 59, 62], G13: [53, 59, 64],
  F7: [57, 59, 63], Fs7: [58, 64, 67], Em: [55, 62, 66], E7: [56, 62, 65],
  Eb7: [55, 61, 65], Dm: [60, 65, 69], D13: [60, 66, 71], D7: [54, 60, 63],
  CsDim: [58, 64, 67], C7M: [59, 64, 67], Cm6: [57, 63, 67], Bm: [57, 62, 66],
  B7: [57, 63, 66], Bb7: [56, 62, 64], Am: [60, 67, 71], A7: [61, 67, 71], Ab7: [60, 62, 66],
};
type Change = [root: number, chord: keyof typeof chords, approach?: number];
const changes: Change[] = [
  [43, 'G6', 38], [42, 'G7M'], [41, 'G9', 35], [40, 'E7', 34],
  [33, 'Am'], [32, 'Ab7', 37], [31, 'G6', 38], [35, 'B7'],
  [40, 'Em', 35], [39, 'Eb7'], [38, 'Dm', 32], [31, 'G13', 35],
  [36, 'C7M'], [36, 'Cm6', 42], [35, 'Bm', 42], [34, 'Bb7', 40],

  [33, 'Am', 37], [38, 'D13'], [35, 'Bm', 42], [40, 'E7', 34],
  [33, 'Am'], [32, 'Ab7', 39], [31, 'G6', 38], [33, 'D7', 38],

  [43, 'G6'], [42, 'Fs7', 36], [35, 'Bm', 42], [34, 'Bb7'],
  [33, 'Am', 40], [38, 'D13', 32], [31, 'G6'], [41, 'G9', 35],
  [36, 'C7M', 43], [37, 'CsDim'], [38, 'Dm', 32], [31, 'G13', 35],
  [36, 'C7M'], [35, 'B7', 39], [40, 'Em', 35], [39, 'Eb7'],

  [38, 'Dm', 33], [31, 'G13', 35], [36, 'C7M', 43], [41, 'F7'],
  [40, 'Em'], [33, 'A7', 40], [33, 'Am', 37], [38, 'D7'],
  [31, 'G6', 38], [42, 'Fs7'], [35, 'Bm', 39], [40, 'E7', 34],
  [33, 'Am'], [32, 'Ab7', 39], [31, 'G6', 37], [38, 'D7', 42],

  [43, 'G6', 38], [42, 'G7M'], [41, 'G9', 35], [40, 'E7', 34],
  [33, 'Am', 40], [33, 'A7', 37], [38, 'D13', 33], [38, 'D7', 42],
];

// One row per bar. Sixteenths, key (60 = middle C), gate in sixteenths, touch.
type Note = [step: number, key: number, gate?: number, touch?: number];
// Two taps on B, then the title a beat late. The last pair skips over the bar line.
const wink: Note[] = [[1, 71], [3, 71, .43, .72], [6, 67, .8], [9, 74, 1.19], [13, 72, .43, .78], [14, 71, .86]];
const landing: Note[] = [[2, 69, .46, .79], [3, 67, 1.07], [5, 64]];
const organ: Note[][] = [
  wink,
  [...landing, [8, 68, 1.4]],
  [[1, 69], [3, 69, .45, .72], [6, 64], [7, 60], [10, 66, 1.15], [12, 62, .43, .78], [13, 60]],
  [[0, 59, 1.35], [3, 62], [6, 64, .5, .84]],
  [[2, 66], [3, 67, 1.12], [7, 71, .42, .79], [9, 69, .97], [12, 67]],
  [[1, 65, .85], [4, 64], [6, 60, .45, .71], [9, 59, 1.3]],
  // The bass stays on C as the chord turns minor under the falling pairs.
  [[1, 60], [4, 67, 1.14], [8, 65, .46, .74], [9, 63, 1.12], [13, 62, .44, .76], [14, 60, .91]],
  [[0, 66, 1.05], [4, 62], [7, 59], [9, 58, .9], [10, 62], [12, 64, .9]],

  [[2, 60], [4, 64, .9], [6, 71, 1.1], [10, 69], [11, 66, .7], [14, 64]],
  [[1, 62, 1.28], [6, 66], [8, 65, 1.45], [13, 62], [15, 59, .5, .66]],
  [[0, 60], [2, 64], [5, 67, .88], [7, 71], [9, 70, 1.3], [12, 66], [14, 62, .88]],
  [[1, 59, 1.18], [4, 62], [6, 64, 1.06], [14, 66, .45, .71], [15, 69, .75]],
  [...wink.slice(0, 3), [7, 64, .48, .8], [10, 70, .98], [13, 64]],
  [[2, 62], [5, 66, 1.35], [9, 68, .7], [11, 64]],
  // On the way home, C to B is the seventh to the thirteenth of D.
  [[2, 67, .72], [5, 74, 1.3], [9, 72, .46, .76], [10, 71, .96], [14, 69, .41, .72], [15, 67, 1.14]],
  [[1, 71, 1.1], [3, 67, .48, .84], [6, 62], [10, 65, .93]],
  [[2, 64, 1.16], [5, 67], [8, 67, .51, .8], [10, 70, .9], [13, 64]],
  [[1, 60, .73], [4, 67, 1.28], [8, 65, .43, .76], [9, 64, 1.12], [13, 62, .45, .73], [14, 60, .85]],
  [[1, 67], [3, 67, .48, .75], [6, 64], [8, 63], [9, 66, .84], [12, 69], [14, 72]],
  [[1, 71], [3, 67], [4, 66, .48, .83], [6, 64, 1.3], [8, 61], [10, 65, .78]],

  // A different stop. These are sounding keys, with a quiet octave underneath.
  [[0, 74, 4.8], [6, 74, .86, .85], [8, 71, 3.15], [12, 67, 1.6], [14, 69, 1.95]],
  [[0, 71, 5.35], [6, 67, .92], [9, 69, 2.8], [13, 75, 1.16], [15, 74, 1.58]],
  [[1, 64, 1.46], [4, 71, 3.12], [8, 69, .82, .84], [9, 67, 2.48], [12, 73, .92], [14, 76, 1.53]],
  [[0, 72, 3.08], [4, 71, 1.34], [6, 69, 2.4], [9, 66, 3.3], [13, 69, 1.15]],
  [], [], [], [],

  [...wink, [1, 67, .45, .55], [9, 62, .82, .6]],
  [...landing, [8, 68, .91], [10, 71], [12, 65, .68], [12, 62, .55, .54]],
  [[1, 69, 1.23], [4, 64], [6, 60, .79], [9, 61, .96], [12, 64], [14, 67, .78]],
  [[0, 66, 1.28], [3, 62], [6, 59, .76], [13, 62, .52, .72], [14, 66], [15, 69, 1.39]],
];
const piano: Note[][] = [
  [[14, 57, 1.3], [15, 62, 1.5]],
  [[10, 71, 1.46], [12, 68, .85], [13, 65, .9], [15, 62, 1.72]],
  [[4, 55, 1.51], [14, 60, 1.38], [14, 66, 1.04, .78]],
  [[8, 63, 1.17], [9, 66, 1.4], [10, 72, .79]],
  [[0, 59, 1.5], [14, 65, 1.22], [15, 61, 1.3]],
  [[10, 65, .78], [11, 69, 1.5], [13, 71, .91], [14, 76, 1.8]],
  [[0, 76, .95], [2, 71, .93], [12, 63, 1.4]],
  [[5, 57, 1.74], [14, 68, .91], [15, 64, 1.52]],

  [[0, 55, 1.76], [8, 60, .88], [12, 66, 1.79]],
  [[3, 69, .94], [4, 66, 1.21], [10, 59, 1.4], [11, 65, 1.19]],
  [[3, 60, 1.63], [10, 62, 1.42], [15, 60, 1.4]],
  [[3, 64, 1.66], [8, 57, 1.42], [9, 60, 1.33], [11, 63, .98], [12, 69, 1.39]],
  [[0, 62, 1.06], [8, 70, .86], [11, 67, 1.01], [14, 64, 1.87]],
  [[0, 57, 1.45], [3, 62, 1.35], [12, 70, 1.16], [14, 68, .93], [15, 64, 1.13]],
  [[0, 59, .95], [1, 60, 1.01], [2, 64, 1.27], [10, 60, 1.25]],
  [[4, 59, 1.5], [8, 62, .94], [12, 71, .89], [13, 69, .9], [15, 65, 1.3]],
  [[0, 64, 1.26], [6, 59, 1.37], [14, 61, 1.28], [15, 64, 1.21]],
  [[1, 60, 1.57], [7, 57, .88], [12, 59, 1.01], [13, 65, .96], [15, 64, 1.56]],
  [[4, 59, 1.71], [10, 63, .98], [11, 60, .93], [15, 57, .96]],
  [[0, 55, 1.09], [5, 59, 1.17], [9, 67, 1.46]],
  [[5, 60, 1.2], [11, 53, 2.2]],
  [[7, 59, 1.86], [12, 63, 1.44]],
  [[0, 55, 1.73], [7, 59, 1.36], [12, 67, .98]],
  [[3, 64, 1.38], [12, 60, .96], [14, 63, .96], [15, 66, .79]],

  // Let the left hand ring while the right skips up and back down.
  [[0, 55, 3.89], [2, 59, 1.6], [3, 62, .96], [5, 69, 1.66], [7, 71, .74], [8, 70, 1.68],
    [10, 67, .84], [11, 64, .96], [13, 58, 2.26], [15, 61, .86]],
  [[0, 54, 3.16], [1, 62, 1.26], [3, 66, 1.51], [6, 74, 1.77], [8, 77, 1.01],
    [9, 76, .84], [10, 71, 1.1], [12, 68, 1.52], [13, 65, 1.68], [15, 59, .83]],
  [[0, 57, 3.74], [2, 60, 1.58], [4, 64, .82], [5, 67, 1.34], [7, 71, 1.1],
    [9, 70, 1.37], [11, 66, .81], [12, 62, 1.51], [14, 60, .88], [15, 56, 1.65]],
  // The right hand gets the tune just before the organ takes it back.
  [[0, 55, 3.27], [2, 67, 1.23], [4, 59, .73, .66], [5, 74, 1.69], [8, 54, 1.42, .72],
    [9, 72, .76, .83], [10, 71, 1.51], [12, 63, .94, .67], [14, 69, .78, .8], [15, 67, 1.12]],

  [[4, 55, 1.61], [8, 59, 1.52], [12, 62, .81], [14, 64, .94], [15, 67, 1.42]],
  [[0, 71, 1.45], [6, 65, .93], [13, 59, 1.27], [14, 62, .92], [15, 65, 1.17]],
  [[2, 60, 1.33], [7, 55, 1.51], [10, 64, 1.14], [11, 67, 1.37]],
  [[2, 60, 1.23], [7, 57, .94], [9, 63, 1.56], [11, 60, .92]],
];

// Held common notes against the moving bass, only when the combo opens out.
const reeds: Record<number, Note[]> = {
  8: [[0, 67, 7], [0, 72, 14], [8, 66, 8]],
  9: [[0, 69, 7], [0, 66, 7], [8, 68, 7], [8, 71, 9]],
  10: [[0, 67, 7], [2, 72, 13], [8, 66, 7]],
  11: [[0, 67, 7], [0, 71, 7], [8, 69, 6], [8, 72, 5]],
  20: [[0, 65, 14], [0, 69, 7], [8, 67, 8]],
  21: [[0, 64, 7], [0, 71, 15], [8, 63, 7]],
  22: [[0, 67, 13], [0, 71, 7], [8, 69, 6]],
  23: [[0, 72, 12], [0, 67, 7], [8, 66, 6]],
  24: [[0, 67, 13], [0, 71, 7], [8, 70, 7]],
  25: [[0, 66, 7], [0, 69, 7], [8, 68, 7], [8, 71, 11]],
  26: [[0, 67, 7], [4, 72, 11], [8, 66, 7]],
  27: [[0, 67, 7], [0, 71, 7], [8, 69, 6], [8, 72, 7]],
};

// A two-pole resonator. Compensate for the bandwidth so that narrow modes stay audible.
function band(rate: number, hz: number, q: number) {
  const w = tau * Math.min(.45, hz / rate), a = Math.sin(w) / (2 * q);
  const k = Math.sqrt(a / (1 + a)), b = 2 * Math.cos(w) / (1 + a), c = (1 - a) / (1 + a);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x: number) => {
    const y = k * (x - x2) + b * y1 - c * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y;
  };
}

/** Short, band-limited sprays of metal. Leave the octave below these for the stick and keys. */
function airBand(rate: number) {
  const n = Math.ceil(rate / 1900), hi = Math.min(18800, rate * .42), lo = Math.min(11000, hi * .65);
  // A quadrature pair gives us the envelope between samples, where the tallest
  // treble peaks can hide. Round those peaks here and leave the rest of the mix alone.
  const taps = new Float32Array(2 * n + 1), quadrature = new Float32Array(taps.length);
  for (let j = -n; j <= n; j++) {
    const t = j * tau / rate, window = 1 + Math.cos(Math.PI * j / n);
    taps[j + n] = window * (t ? (Math.sin(hi * t) - Math.sin(lo * t)) / t : hi - lo);
    quadrature[j + n] = t ? window * (Math.cos(lo * t) - Math.cos(hi * t)) / t : 0;
  }
  const energy = taps.reduce((sum, x) => sum + x * x, 0);
  const history = new Float32Array(taps.length * 2);
  let head = 0;
  return (x: number) => {
    history[head] = history[head + taps.length] = x;
    head = (head + 1) % taps.length;
    let y = 0, q = 0;
    for (let j = 0; j < taps.length; j++) {
      y += taps[j] * history[head + j];
      q += quadrature[j] * history[head + j];
    }
    return 1.77 * y / Math.sqrt(energy + 2.35 * (y * y + q * q));
  };
}

function makeKit(ctx: BaseAudioContext) {
  const rate = ctx.sampleRate;
  let stream = 0;
  function sample(seconds: number, sound: (t: number, x: number) => number, active = seconds) {
    const rng = new Rng(0x69b052, stream++);
    const buffer = ctx.createBuffer(1, Math.ceil(seconds * rate), rate), data = buffer.getChannelData(0);
    for (let i = 0; i < active * rate; i++) {
      const t = i / rate;
      data[i] = sound(t, rng.range(-1, 1)) * Math.min(1, 1800 * t, (active - t) * 200);
    }
    return buffer;
  }
  // Add one freely decaying mode by recurrence. No bank of oscillators per piano key.
  function mode(data: Float32Array, hz: number, amp: number, decay: number, phase = 0) {
    if (hz > Math.min(19500, .45 * rate)) return;
    const w = tau * hz / rate, r = Math.exp(-1 / (decay * rate)), b = 2 * r * Math.cos(w), c = r * r;
    let y = amp * Math.sin(phase), last = amp * Math.sin(phase - w) / r;
    for (let i = 0; i < data.length; i++) {
      data[i] += y;
      const next = b * y - c * last;
      last = y; y = next;
    }
  }
  function strings(key: number, struck: boolean) {
    const f = pitch(key + (struck ? .075 : 0)), low = key < 60;
    const edge = band(rate, struck ? 2810 : 740, 1.3);
    // The bass is muted early. Only the low piano strings need a long ringing tail.
    const duration = struck ? (low ? .83 : .52) : .62;
    const buffer = sample(duration, (t, x) => edge(x) * .07 * Math.exp(-t * (struck ? 250 : 115)), .055);
    const data = buffer.getChannelData(0);
    const modes = struck ? [1, low ? .1 : .24, .73, .22, .15, .14, .38, .35, .33, .19, .12, .07]
      : [.79, 1, .72, .44, .22, .13, .075];
    for (const [i, strength] of modes.entries()) {
      const n = i + 1, hz = n * f * (struck ? Math.sqrt(1 + .00008 * n * n) : 1);
      const bright = n === 7 + (key % 3) ? 1.76 : 1;
      const amp = struck && n > 2 ? strength * bright * (low ? .21 : 1) : strength;
      const decay = struck ? (n <= 3 ? .62 / n ** .49 : .134 - .007 * n) : (n <= 4 ? .55 - n * .047 : .14);
      mode(data, hz, amp, decay, struck ? .24 * n * n : -.4 * n);
      if (struck && n <= 3) mode(data, hz * 1.0018, amp * .22, decay, .24 * n * n + .7);
    }
    for (let i = 0; i < data.length; i++) data[i] *= Math.min(1, i / (rate * (struck ? .0027 : .009)), (data.length - i) / (.02 * rate));
    return buffer;
  }
  const bass = [32, 36, 40, 44].map(key => strings(key, false));
  const keys = [54, 58, 62, 66, 70, 74, 78].map(key => strings(key, true));

  const felt = band(rate, 850, 1.15), contact = band(rate, 2160, 1.3);
  const tick = sample(.009, (t, x) => contact(x) * Math.exp(-t * 440));
  const thump = sample(.185, (t, x) => {
    const phase = tau * (60.5 * t + .52 * (1 - Math.exp(-62 * t)));
    return (Math.sin(phase) + .074 * felt(x) * Math.exp(-140 * t)) * Math.min(1, 260 * t) * Math.exp(-t * (12 + 63 * t));
  });
  const knock = band(rate, 1860, 1.4);
  const skin = sample(.44, (t, x) => .29 * knock(x) * Math.exp(-152 * t));
  for (const [hz, amp, decay] of [[166, 1, .103], [326, .26, .061], [476, .15, .042], [620, .095, .032], [805, .07, .026]]) {
    mode(skin.getChannelData(0), hz, amp, decay);
  }
  const wood = band(rate, 2570, 2.2);
  const rim = sample(.09, (t, x) => (.65 * Math.sin(tau * 2240 * t) + Math.sin(tau * 3170 * t)
    + .46 * Math.sin(tau * 4000 * t)) * Math.exp(-115 * t) + .4 * wood(x) * Math.exp(-47 * t));

  const air = airBand(rate), sand = [5100, 6700, 8100].map(hz => band(rate, hz, 3.8));
  const shaker = [0, 1, 2].map(i => sample(.082, (t, x) =>
    (.43 * sand[i](x) + .22 * sand[(i + 1) % 3](x) + air(x)) * Math.min(1, t * 570) * Math.exp(-Math.max(0, t - .004) * (43 + 3 * i))));
  const brass = band(rate, 8120, 3.1), hair = band(rate, 5610, 2.7);
  const hat = [0, 1, 2].map(i => sample(.102, (t, x) =>
    (air(x) + .18 * brass(x)) * Math.min(1, t * 430) * Math.exp(-Math.max(0, t - .008) * (33 + i * 2))));
  const swish = [.033, .048].map(rise => sample(.19, (t, x) => {
    const u = t / rise;
    return (air(x) + .26 * hair(x)) * u * Math.exp(1 - u);
  }));
  const ridges = [2900, 3550, 5010, 6100, 7830, 9470, 10910].map(hz => band(rate, hz, 62));
  const ride = sample(1.54, (t, x) => {
    let wash = 0;
    for (let i = 0; i < ridges.length; i++) wash += ridges[i](x) * (i < 3 ? .21 : .46);
    return wash * Math.min(1, 112 * t) * Math.exp(-3.65 * t);
  });

  // One little room, with different early reflections but equal energy in both ears.
  const room = ctx.createBuffer(2, Math.ceil(rate * .98), rate);
  for (let side = 0; side < 2; side++) {
    const data = room.getChannelData(side), rng = new Rng(0x713aa, side);
    for (let i = Math.ceil(.012 * rate); i < data.length; i++) data[i] = rng.range(-1, 1) * Math.exp(-7.43 * i / rate) / Math.sqrt(rate);
    for (const [i, ms] of [13, 21, 31, 43].entries()) {
      data[Math.round((ms + (i % 2 ? -3 : 4) * side) * rate / 1000)] += [.091, -.061, .052, .04][i];
    }
    const norm = 1 / Math.sqrt(data.reduce((sum, x) => sum + x * x, 0));
    for (let i = 0; i < data.length; i++) data[i] *= norm;
  }
  function wave(...levels: number[]) {
    return ctx.createPeriodicWave(new Float32Array(levels.length + 1), Float32Array.of(0, ...levels), { disableNormalization: true });
  }
  const flute = wave(.43, .045, .018, 1, .01, .007, 0, .012), round = wave(1, .055, .052, .014, .008);
  const chord = wave(1, .24, .07, .025), reed = wave(.84, 1, .38, .21, .11, .06);
  return { bass, keys, tick, thump, skin, rim, shaker, hat, swish, ride, room, flute, round, chord, reed };
}
type Kit = ReturnType<typeof makeKit>;
const kits = new WeakMap<BaseAudioContext, Kit>();

// Sticks float across the two halves. The hands answer in the holes at the ends of phrases.
const sticks = [
  'x..x..x...x..x..', '..x..x..x..x...x', '.x..x..x..x.x...', 'x..x.x...x..x.x.',
  '..x..x.x..x..x..', 'x..x..x..x..x..x', '..x.x...x..x..x.', '.x..x..x..x..x..',
];
const comp = [[0, 5, 10, 13], [2, 6, 8, 11, 14], [0, 3, 6, 9, 12], [2, 5, 8, 14],
  [0, 3, 7, 10, 14], [1, 4, 8, 11], [0, 5, 8, 12, 15], [2, 6, 9, 12]];
const fills: Record<number, string> = {
  3: '...h.Lhl', 7: '.....lhL', 11: '....hL..', 15: '.....lh.', 19: '...hHl.L', 23: '....Lh..', 27: '...l..HL', 31: '...hl...',
};

// A small push and pull shared by all hands. Both curves come home on the downbeat.
const pulse = Array.from({ length: turn }, (_, i) =>
  i * SHED_TICK + .017 * Math.sin(tau * i / 128) + .003 * Math.sin(tau * i / 32));
const touch = new Rng(0x75533);
const feel = pulse.map(() => ({ finger: touch.range(.009, .018), sand: touch.range(-.002, .002), weight: touch.range(.91, 1.09) }));

function combo(ctx: BaseAudioContext, to: AudioNode, time: number) {
  let kit = kits.get(ctx);
  if (!kit) kits.set(ctx, kit = makeKit(ctx));
  const { thump, tick, shaker, swish, hat, rim, skin, ride, flute, round, chord, reed, bass, keys, room } = kit;
  const shared: AudioNode[] = [], voices = new Map<AudioScheduledSourceNode, () => void>();
  function keep<T extends AudioNode>(node: T): T { shared.push(node); return node; }
  const output = keep(gain(ctx, to)), mix = keep(filter(ctx, output, 'highpass', 25));
  mix.Q.value = -3;
  const verb = keep(ctx.createConvolver());
  verb.normalize = false; verb.buffer = room;
  const roomLevel = keep(gain(ctx, mix, 1));
  verb.connect(keep(filter(ctx, keep(filter(ctx, roomLevel, 'highpass', 193)), 'lowpass', 6240)));
  function part(side: number, volume: number, send: number, cutoff = 0) {
    const pan = keep(ctx.createStereoPanner());
    pan.pan.value = side; pan.connect(mix);
    const bus = keep(gain(ctx, pan, volume));
    bus.connect(keep(gain(ctx, verb, send)));
    if (!cutoff) return bus;
    const low = keep(filter(ctx, bus, 'lowpass', cutoff));
    low.Q.value = -3;
    return low;
  }
  const lead = part(-.04, .196, .125), middle = part(-.025, .19, .13);
  const chordsBus = part(.055, .12, .105, 1870), strings = part(-.84, .043, .14, 2590);
  const pianoBus = part(.87, .079, .13), pluck = part(0, .184, .018, 810);
  const foot = part(0, .265, .011), hands = part(-.21, .234, .12), stick = part(-.62, .105, .052);
  const left = part(-.84, .239, .04), right = part(.9, .421, .032), brush = part(.78, .136, .044);
  const wash = part(-.8, .071, .064);
  // A whole number of slow turns per chorus. The room and the motor never restart at bar one.
  const motor = keep(ctx.createOscillator()), upper = keep(gain(ctx, lead, 1)), warm = keep(gain(ctx, middle, 1));
  motor.frequency.value = 448 / period;
  const ripple = keep(ctx.createGain());
  ripple.gain.value = .043;
  motor.connect(ripple); ripple.connect(upper.gain); ripple.connect(warm.gain);
  // Keep the motor in the active graph even when both keyboards rest for the piano.
  ripple.connect(roomLevel.gain);

  function play(source: AudioScheduledSourceNode, dest: AudioNode, at: number, seconds: number, amp: number) {
    const out = gain(ctx, dest, amp);
    source.connect(out);
    const release = () => {
      voices.delete(source); source.onended = null;
      source.disconnect(); out.disconnect();
    };
    source.onended = release;
    voices.set(source, release);
    source.start(at); source.stop(at + seconds);
    return out.gain;
  }
  function hit(dest: AudioNode, buffer: AudioBuffer, at: number, amp: number, speed = 1, gate = 0) {
    const source = ctx.createBufferSource(), length = buffer.duration / speed;
    source.buffer = buffer; source.playbackRate.value = speed;
    if (dest === pluck) {
      source.playbackRate.setValueAtTime(speed * 1.005, at);
      source.playbackRate.exponentialRampToValueAtTime(speed, at + .047);
    }
    const seconds = gate ? Math.min(gate + .049, length) : length;
    const env = play(source, dest, at, seconds, amp);
    if (gate || buffer === skin) {
      env.setValueAtTime(amp, at + seconds - .049);
      env.linearRampToValueAtTime(0, at + seconds);
    }
  }
  function stringNote(at: number, key: number, gate: number, amp: number, piano: boolean) {
    const first = piano ? 54 : 32, i = Math.round((key - first) / 4);
    hit(piano ? pianoBus : pluck, (piano ? keys : bass)[i], at, amp, 2 ** ((key - first - i * 4) / 12), gate);
  }
  function tone(dest: AudioNode, wave: PeriodicWave | null, key: number, at: number, hold: number, amp: number, cents = 0) {
    const osc = ctx.createOscillator(), bow = wave === reed, bright = wave === flute;
    if (wave) osc.setPeriodicWave(wave);
    osc.frequency.value = pitch(key);
    osc.detune.value = cents;
    if (bow) {
      osc.detune.setValueAtTime(cents, at);
      osc.detune.linearRampToValueAtTime(cents * .45, at + hold);
    }
    const attack = bow ? .117 : bright ? .003 : .008, release = bow ? .183 : bright ? .028 : .044;
    const env = play(osc, dest, at, hold + release, 0);
    env.setValueAtTime(0, at);
    env.linearRampToValueAtTime(amp, at + attack);
    if (!bow) env.linearRampToValueAtTime(amp * (bright ? .71 : wave === chord ? .74 : .9), at + .049);
    env.linearRampToValueAtTime(amp * (bow ? .83 : bright ? .79 : wave === chord ? .73 : .91), at + hold);
    env.linearRampToValueAtTime(0, at + hold + release);
  }

  function step(at: number, index: number) {
    const bar = index >> 4, s = index % 16, beat = s % 4, half = s % 8, line = bar % 8;
    const broad = bar >= 8 && bar < 12, mellow = bar >= 20 && bar < 24, solo = bar >= 24 && bar < 28;
    const wide = broad || mellow || solo, tag = bar >= 28;
    const { finger, sand, weight } = feel[index];
    const [root, change, approach] = changes[index >> 3];
    const fill = s >= 8 && fills[bar], open = fill && s >= 11;
    if (!half || half === 7) {
      hit(foot, thump, at + (half ? .001 : .011), (half ? .93 : 1) * weight, half ? 1.14 : 1);
    }
    if (!half) stringNote(at + finger, root, .414 + .05 * weight, weight, false);
    if (approach && half === (bar % 3 === 1 ? 5 : 6)) stringNote(at + finger, approach, .154, .68 * weight, false);

    if (!open && (!wide || !(s % 2) || s === 7 || s === 13)) {
      const accent = half ? [1, .74, .94, .82][beat] : .48;
      hit(left, shaker[(bar + s) % 3], at + .003 + sand, accent * weight * (wide ? .82 : 1));
    }
    if (!open && sticks[line][s] === 'x') hit(stick, rim, at + .009 - sand, (beat ? 1 : .82) * weight, .99 + sand * 11);
    if (beat === 2 && !open) {
      // Give the hammer the accent when the piano and the closing hat meet on the right.
      const answer = piano[bar].some(note => note[0] === s);
      const accent = solo && answer ? .6 : answer || organ[bar].some(note => note[0] === s) ? .8 : .95;
      hit(right, hat[(bar + (s >> 2)) % 3], at + .004 + sand, accent * weight * (wide ? .9 : 1));
    }
    if (!open && (beat === 1 || beat === 3 && (bar + s) % 3 === 0)) {
      hit(brush, swish[beat === 1 ? 0 : 1], at + .013, weight * (beat === 1 ? 1 : .76));
    }
    if (fill) {
      const hand = fill[s - 8];
      if (hand !== '.') hit(hands, skin, at + finger, hand === hand.toUpperCase() ? 1.12 : .74, hand.toLowerCase() === 'h' ? 1.235 : 1);
    }
    if (wide && (!beat || s === 6 || s === 14)) {
      const splash = !s && bar % 4 === 0;
      const accent = beat ? .6 : half ? 1 : .84;
      hit(wash, ride, at + finger, splash ? 2.13 : accent * weight, .965 + .019 * ((bar + s) % 4));
    }

    if (!open && comp[line].includes(s) && (!solo || half < 4)) {
      const gate = half >= 6 ? .146 : beat ? .226 : .318;
      const notes = chords[change];
      for (const [i, key] of notes.entries()) {
        if (wide && i === 2) continue;
        tone(chordsBus, chord, key, at + .015 + .005 * i, gate, weight * (wide ? .82 : 1) * (half ? 1 : .94));
      }
    }
    for (const [start, key, gate = .61, accent = 1] of organ[bar]) if (start === s) {
      const t = at + finger, amp = weight * accent;
      if (mellow) {
        tone(warm, round, key, t, gate * SHED_TICK, amp);
        tone(middle, null, key - 12, t + .004, gate * SHED_TICK + .028, .29 * amp);
      } else tone(upper, flute, key, t, gate * SHED_TICK, amp * (tag ? 1.04 : 1));
      hit(lead, tick, t, amp * (mellow ? .022 : .046));
    }
    for (const [start, key, gate = 1, accent = 1] of piano[bar]) if (start === s) {
      const dynamic = solo ? (half ? 1.94 : 1.67) : 1;
      stringNote(at + .027 - finger, key, gate * SHED_TICK, accent * weight * dynamic, true);
    }
    if (wide) for (const [start, key, gate = 8] of reeds[bar]) if (start === s) {
      tone(strings, reed, key, at + finger, gate * SHED_TICK, 1, -4.7);
      tone(strings, reed, key, at + finger + .013, gate * SHED_TICK, .58, 6.1);
    }
  }

  // Look ahead on the audio clock. Skip lost attacks after a stalled tab, including whole turns.
  const offline = 'startRendering' in ctx;
  const epoch = Math.max(time, ctx.currentTime) + (offline ? 0 : .025);
  let next = 0, timer: ReturnType<typeof setInterval> | undefined, stopped = false;
  function pump() { schedule(ctx.currentTime + .2); }
  function schedule(end: number) {
    const now = ctx.currentTime;
    if (!offline) next = Math.max(next, Math.floor((now - epoch) / period) * turn);
    for (;; next++) {
      const i = next % turn, at = epoch + Math.floor(next / turn) * period + pulse[i];
      if (at >= end) break;
      if (offline || at >= now + .005) step(at, i);
    }
  }
  function close() {
    clearInterval(timer);
    ctx.removeEventListener('statechange', state);
    ctx.removeEventListener('complete', close);
    motor.onended = null;
    for (const [voice, release] of voices) { voice.stop(); release(); }
    for (const node of shared) node.disconnect();
  }
  function state() {
    clearInterval(timer);
    if (ctx.state === 'closed' || stopped) { close(); return; }
    if (ctx.state === 'running') { pump(); timer = setInterval(pump, 28); }
  }
  motor.start(epoch);
  level(output.gain, 1.04, epoch, .026);
  if (offline) ctx.addEventListener('complete', close);
  else {
    ctx.addEventListener('statechange', state);
    state();
  }
  function stop(now = ctx.currentTime) {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
    level(output.gain, 0, Math.max(now, epoch), .026);
    motor.onended = close;
    if (now <= epoch || !offline && ctx.state !== 'running') { motor.stop(); close(); }
    else motor.stop(now + .22);
  }
  return { gain: output, stop, schedule };
}

export function shedMusic(ctx: BaseAudioContext, to: AudioNode, time = ctx.currentTime) {
  const { gain, stop, schedule } = combo(ctx, to, time);
  if ('startRendering' in ctx) schedule((ctx as OfflineAudioContext).length / ctx.sampleRate);
  return { gain, stop };
}

/** Long captures can use their own offline clock. Queue a few seconds at a time so the
 * browser needn't visit thousands of silent sources on every 128-frame render block. */
export async function renderShedMusic(ctx: OfflineAudioContext, to: AudioNode = ctx.destination) {
  const { schedule } = combo(ctx, to, 0);
  const end = ctx.length / ctx.sampleRate;
  let rendered: Promise<AudioBuffer> | undefined;
  for (let from = 0; from < end; from += 4) {
    const until = Math.min(from + 4, end);
    schedule(until);
    const pause = until < end && ctx.suspend(until);
    if (!rendered) rendered = ctx.startRendering();
    else await ctx.resume();
    if (pause) await pause;
  }
  return rendered!;
}
