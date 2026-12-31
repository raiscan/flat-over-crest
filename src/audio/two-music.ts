/** Two at the start line. Bar numbers in the score start at zero. */
import { Rng } from '../shared/rng';
import { filter, gain, level } from './nodes';

export const TWO_BARS = 40, TWO_TICK = 1001 / 8000;
const ticks = 240, loop = TWO_BARS * 16 * ticks, tau = 2 * Math.PI;
const frameAt = (tick: number, rate: number) => Math.round(tick * 1001 * rate / (8000 * ticks));
export const twoLoopFrames = (rate: number) => frameAt(loop, rate);
const pitch = (steps: number) => 440 * 2 ** ((steps - 17) / 12); // E3

/** Keep the noise power as the ringing band gets narrower. */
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

function makeKit(ctx: BaseAudioContext) {
  const rate = ctx.sampleRate, rng = new Rng(0xb052);
  function sample(seconds: number, sound: (t: number, x: number, side: number) => number, channels = 1) {
    const buffer = ctx.createBuffer(channels, Math.round(rate * seconds), rate);
    for (let side = 0; side < channels; side++) {
      const data = buffer.getChannelData(side);
      for (let i = 0; i < data.length; i++) {
        const t = i / rate;
        data[i] = sound(t, rng.next() * 2 - 1, side) * Math.min(1, t * 1800, (seconds - t) * 120);
      }
    }
    return buffer;
  }
  const tap = band(rate, 2780, 1.3);
  function drum(light: boolean) {
    return sample(light ? .124 : .34, (t, x) => {
      // Integrate the pitch drop. At 40 ms the skin is already on its steady 50.5 Hz.
      const phase = tau * (50.5 * t + 1.38 * (1 - Math.max(0, 1 - t / .04) ** 3.5));
      const age = Math.max(0, t - (light ? .009 : .04));
      const body = (Math.sin(phase) + .036 * Math.sin(2 * phase)) * Math.min(1, t * 700)
        * Math.exp(-age * (light ? 26 : 4.4 + 15 * age)) * Math.min(1, ((light ? .124 : .34) - t) * 23);
      return body + .23 * Math.sin(tau * 208 * t) * Math.exp(-129 * t) + .42 * tap(x) * Math.exp(-398 * t);
    });
  }
  const skin = band(rate, 1510, 1.65), wire = band(rate, 2440, 2.4), edge = band(rate, 3690, 2.8);
  const slap = (t: number) => t < 0 ? 0 : Math.exp(-63 * t);
  const clap = sample(.143, (t, x, side) => {
    const paper = .76 * skin(x) + .94 * wire(x) + .48 * edge(x);
    const hands = slap(t) + .61 * slap(t - (side ? .0068 : .008)) + .57 * slap(t - (side ? .015 : .0164));
    const knock = Math.sin(tau * (192 * t + .35 * (1 - Math.exp(-162 * t)))) * Math.exp(-56 * t);
    return .45 * knock + (side ? 1 : .84) * Math.tanh(paper) * (hands * .7 + .29 * Math.exp(-27 * t));
  }, 2);
  const pin = band(rate, 6510, 16), tin = band(rate, 7290, 9), rim = band(rate, 5950, 12);
  const hat = sample(.033, (t, x) => (.78 * pin(x) + .41 * tin(x) + .35 * rim(x)) * Math.exp(-68 * t));
  const air = band(rate, 10720, 3), bell = band(rate, 10030, 15), fizz = band(rate, 11830, 12);
  const open = sample(.176, (t, x, side) => (.57 * air(x) + .34 * bell(x) + .27 * fizz(x))
    * (side ? .89 : 1) * Math.min(1, t * 290, (.176 - t) * 25) * Math.exp(-12 * t), 2);
  const nail = band(rate, 2330, 1.8), scrape = band(rate, 4690, 2.3);
  const scratch = sample(.052, (t, x) => (.72 * nail(x) + .56 * scrape(x)) * Math.exp(-71 * t));
  const pick = sample(.087, (t, x) => scrape(x) * Math.exp(-32 * t));
  const room = sample(.36, (t, x) => t < .013 ? 0 : x * Math.sqrt(165 / rate) * Math.exp(-16 * t), 2);
  function wave(...weights: number[]) {
    return ctx.createPeriodicWave(new Float32Array(weights.length + 1), Float32Array.of(0, ...weights));
  }
  const string = wave(1, .56, .55, -.65, .32, .14, -.09, .11, .09, -.05, .07, .04, -.04, .04, .025, .02);
  const chop = wave(1, .81, -.86, .27, .18, .68, -.13, .08, .12, -.04, .06, .09);
  const pluck = wave(1, .078, .35, -.072, .112, .058, .071, .016, .049, -.025, .035, .01, .023);
  const silk = wave(1, .4, .28, .18, .11, .09, .073, .054, .043, .038, .027, .025);
  return { samples: { kick: drum(false), pulse: drum(true), clap, hat, open, scratch, pick }, room, string, chop, pluck, silk };
}
type Kit = ReturnType<typeof makeKit>;
const kits = new WeakMap<BaseAudioContext, Kit>();

// Bass above E1, then the sustained voices above E3. Walk down E, D, C sharp, C
// under the first exchange. Keep B still as the other strings move around it.
const Em9 = [0, 3, 7, 10, 14], G6 = [-2, 3, 7, 12, 17], A9 = [-3, 5, 7, 12, 15], Cmaj9 = [-4, 3, 7, 10, 12];
const E9 = [-2, 4, 7, 12, 14], A6 = [5, 9, 12, 14, 19], Bm11 = [7, 5, 10, 12, 14], D6 = [-2, 5, 12, 14, 19];
const Cmaj7 = [-4, 7, 12, 15, 19], Gmaj9 = [3, 7, 14, 17, 22], Em7 = [0, 7, 10, 15, 19];

// Sixteenth, semitones, gate in ms, weight. Bass notes are relative to the low string.
type Note = [step: number, key: number, ms?: number, weight?: number];
const bass: Note[][] = [
  [[0, 0, 182], [3, 12, 69], [5, 7, 51, .57], [6, 0, 244], [9, 0, 63, .72], [11, 7, 151], [14, 12, 102]],
  [[1, 0, 82], [2, 0, 169], [5, 7, 72], [7, 12, 124], [10, 0, 198], [13, 7, 56, .61], [14, 0, 123]],
  [[0, 0, 137], [2, 12, 91], [3, 7, 84, .74], [6, 0, 226], [9, 7, 60, .63], [10, 12, 157], [13, 0, 206]],
  [[1, 0, 208], [4, 7, 56, .65], [6, 12, 82], [7, 0, 216], [10, 7, 79], [11, 12, 80]],
  [[0, 0, 241], [3, 7, 85], [5, 12, 137, 1.2], [8, 0, 75], [10, 7, 92], [11, 0, 191], [14, 12, 69, 1.12]],
  [[1, 0, 87], [2, 7, 183], [5, 0, 205], [7, 12, 83], [9, 7, 63, .65], [10, 0, 267], [14, 7, 121]],
  [[0, 0, 79], [2, 0, 182], [5, 7, 69, .64], [6, 12, 178, 1.16], [9, 0, 189], [11, 0, 74], [13, 7, 178]],
  [[1, 0, 167], [3, 7, 79], [5, 12, 103, 1.19], [7, 0, 267], [10, 12, 72], [11, 7, 89]],
];
const pickups: Note[][] = [
  [[13, 7, 66], [14, 10, 190]], [[12, 8, 80], [14, 7, 129]],
  [[13, 0, 73], [14, 3, 84], [15, 4, 71]], [[13, 7, 73], [15, 10, 80]],
  [], [[10, 7, 168], [13, 10, 71], [14, 11, 181]],
  [[13, 10, 73], [14, 7, 96], [15, 5, 68]], [[13, 7, 73], [14, 10, 150]],
  [[12, 7, 116], [14, 12, 75], [15, 10, 69]], [[13, 7, 85], [14, 10, 73], [15, 11, 96]],
];

// One turn of the tune is split between the two hands. Lean on the fifth,
// clip the first note of each falling pair and ring the last E into the next bar.
const ask: Note[] = [[2, 12, 97], [5, 19, 237, 1.15], [9, 17, 62, .84], [10, 15, 142, 1.12]];
const answer: Note[] = [...ask, [14, 14, 69, .84], [15, 12, 350, 1.1]];
const bright: Note[] = [...ask.slice(0, 3), [10, 16, 149, 1.1], ...answer.slice(4)];
const first: Note[] = [[2, 15], [3, 14, 52, .63], [6, 19, 117]];
const bounce: Note[] = [[9, 7], [10, 12], [11, 14, 130, .78], [14, 10], [15, 7]];
// Harmony, the top of the short grips, then the picked line. Leave a hole
// after each question and give the returning bass a bar of its own to answer.
const bars: [number[], Note[], Note[]][] = [
  [Em9, first, bounce],
  [G6, [[5, 17, 74], [7, 19], [10, 15, 126]], [[2, 3], [3, 7], [13, 5], [14, 12]]],
  [A9, [[2, 19], [6, 15, 62], [7, 12]], [[10, 9], [11, 12], [13, 7], [14, 5]]],
  [Cmaj9, [[10, 14, 66], [11, 12, 122]], [[1, 3], [2, 7], [3, 10], [6, 12]]],
  [Em9, ask, []],
  [G6, [], answer],
  [A9, [[3, 15, 78], [6, 19], [11, 17, 68], [14, 15]], [[8, 9], [9, 12]]],
  [Cmaj9, [[1, 15, 59], [3, 19, 138]], [[6, 12], [7, 10], [9, 3], [10, 7], [11, 10]]],
  [Em9, ask, []],
  [E9, [], bright],
  [A6, [[2, 21], [5, 19, 65], [6, 14, 109]], [[9, 9], [10, 12], [11, 14], [14, 19]]],
  [Cmaj9, [[6, 19, 62], [7, 15], [10, 12]], [[1, 7], [2, 10], [3, 12]]],

  [A6, [[2, 19], [6, 21, 132]], [[8, 5], [9, 9], [10, 12], [11, 19], [13, 14], [14, 12]]],
  [Bm11, [[9, 17, 57], [10, 19], [14, 14]], [[1, 7], [2, 10], [3, 12], [5, 14], [6, 10]]],
  [Cmaj7, [[2, 19], [3, 15, 62], [6, 22]], [[9, 12], [10, 7], [11, 3], [12, 7], [13, 10], [14, 15]]],
  [D6, [[10, 19], [11, 17, 56]], [[1, 14], [2, 7], [3, 5], [5, 12], [6, 14]]],
  [Em7, ask, []],
  [Cmaj7, [], answer],
  [A9, [[2, 19, 118], [6, 21]], [[9, 9], [10, 12], [11, 15], [12, 19], [13, 15], [14, 7], [15, 9]]],
  [D6, [[5, 14, 55], [6, 17], [10, 19, 68]], [[1, 12], [2, 7]]],

  [Cmaj9, [], [[10, 7], [11, 10], [14, 12]]],
  [Bm11, [], [[2, 5], [3, 7], [5, 12], [6, 10], [9, 7], [10, 14], [11, 10], [13, 5], [14, 7]]],
  [A6, [], [[0, 5], [1, 9], [2, 14], [3, 12], [5, 7], [6, 9], [7, 12], [8, 14], [9, 19], [10, 12], [11, 9], [13, 7], [14, 5]]],
  [Bm11, [[6, 17, 57], [7, 19, 123]], [[0, 7], [1, 10], [2, 12], [3, 14], [4, 17], [5, 12]]],

  [Em9, [], ask],
  [G6, answer, []],
  [A9, [[9, 21], [11, 19, 58], [14, 15]], [[2, 5], [3, 9], [5, 12], [6, 15]]],
  [Cmaj9, [], []],
  [Gmaj9, [[10, 19], [13, 17, 65], [14, 14]], [[1, 3], [2, 7], [3, 10], [6, 14]]],
  [A6, [[7, 21], [10, 19, 111]], [[1, 9], [2, 12], [3, 14], [5, 7], [13, 5], [14, 9]]],
  [Bm11, [[9, 14], [10, 17, 57], [14, 19]], [[2, 7], [3, 10], [4, 14], [5, 12], [6, 10]]],
  [Cmaj7, [[6, 19], [7, 15, 62], [10, 12, 110]], [[1, 7], [2, 12], [3, 15]]],
  [Em7, [], ask],
  [E9, bright, []],
  [A6, [[10, 21, 112], [13, 19, 55], [14, 24]], [[1, 5], [2, 9], [3, 12], [4, 14], [5, 19], [6, 14], [7, 12]]],
  [D6, [[2, 19], [3, 17, 60], [6, 14]], [[8, 5], [9, 7], [10, 12], [11, 14], [12, 19], [13, 17]]],

  [Em9, first, bounce],
  [Cmaj9, [[6, 15], [7, 14, 54], [10, 12]], [[1, 3], [2, 7], [3, 10], [14, 7]]],
  [D6, [[2, 17], [6, 19, 108]], [[9, 14], [10, 12], [13, 7], [14, 5]]],
  [Bm11, [[5, 17, 65], [6, 14], [10, 12, 122]], [[1, 7], [2, 10]]],
];

// 1 is a brush between ticks, 4 leaves the hat open behind the tick.
const hats = ['213.2.412.312.4.', '2.41213.214.2.3.', '2.312.4.213.2.4.', '214.2.3.2.41213.'];
const fills = ['....1.2.', '..1..2.1', '...2.1.3', '.1.2..3.'];
type Part = keyof Kit['samples'] | 'bass' | 'chop' | 'pluck' | 'pad';
type Cue = { tick: number; part: Part; pitch: number; amp: number; gate: number };

function arrange() {
  const cues: Cue[] = [];
  for (const [bar, [chord, grips, picks]] of bars.entries()) {
    const line = bar % 4, light = bar >= 20 && bar < 24, full = bar >= 32 && bar < 36;
    const lifted = bar >= 12 && bar < 20 || bar >= 24 && bar < 36;
    function put(s: number, part: Part, pitch = 1, amp = 1, ms = 0, late = 0) {
      cues.push({ tick: (16 * bar + s) * ticks + late, part, pitch, amp, gate: ms / 1000 });
    }
    for (let s = 0; s < 16; s++) {
      const thin = light || bar === 19 && s >= 8;
      if (!(s % 4)) put(s, thin ? 'pulse' : 'kick', 1, thin ? .58 : 1);
      if (s === 4 || s === 12) put(s, 'clap', s === 4 ? 1 : .987, thin ? .48 : .99, 0, 4);
      const h = Number(hats[line][s]);
      if (h && !(thin && s % 2)) {
        const long = !thin && bar < 36 && (h === 4 && (bar >= 4 || s === 14) || full && h === 3);
        put(s, 'hat', 1 + (s % 3 - 1) * .014, [0, .17, .49, 1, .91][h] * (thin ? .76 : 1), 0, h === 1 ? 12 : 0);
        if (long) put(s, 'open', line % 2 ? .98 : 1, full ? 1 : .88);
      }
      if (line === 3 && s >= 12 && bar !== 19 && bar !== 39) {
        const j = (s - 12) * 2, fill = fills[(bar >> 2) % 4];
        for (let i = j; i < j + 2; i++) {
          const hit = Number(fill[i]);
          if (hit) put(12 + i / 2, 'clap', .91 + i * .034, .136 * hit);
        }
      }
    }
    if (!light) {
      const riff = bass[line + (lifted ? 4 : 0)];
      // On the inversions, reach for the root of A9 or the fifth of E9.
      const reach = chord === A9 ? 8 : chord === E9 ? 9 : 7;
      for (const [s, key, ms, amp] of riff) {
        if (bar === 19 && s >= 10) break; // Leave the last chop hanging above the lighter kick.
        put(s, 'bass', chord[0] + (key === 7 ? reach : key), amp, ms, s % 2 ? -5 : 0);
      }
      if (grips.length && grips !== ask && grips !== answer && grips !== bright) {
        put(line % 2 ? 8 : 4, 'scratch', .83 + .06 * line, .77, 0, 26);
      }
    }
    if (line === 3) for (const [s, key, ms] of pickups[bar >> 2]) put(s, 'bass', key, light ? .9 : 1.06, ms);

    // Carry common tones through the change. The suspended E releases over bar one.
    for (let i = 1; i < chord.length; i++) {
      const key = chord[i];
      if (bar % 2 && bars[bar - 1][0].includes(key, 1)) continue;
      const held = !(bar % 2) && bars[bar + 1][0].includes(key, 1);
      put(0, 'pad', key, (light ? 1.09 : 1) * (key > 17 ? .82 : 1), (held ? 32 : 16) * TWO_TICK * 1000);
    }
    for (const [s, key, ms = 92, amp = 1] of grips) {
      // Pick the tune first. Brush up to two lower strings a few ms apart.
      const accent = amp * (full ? 1.08 : 1);
      put(s, 'chop', key, accent, ms, 21);
      if (ms > 65) {
        const lower = chord.slice(1).filter(n => key - n >= 3 && key - n <= 11).slice(-2);
        for (const [i, n] of lower.entries()) put(s, 'chop', n, accent * .56, Math.min(ms, 103), 27 + 6 * i);
      }
      put(s, 'scratch', 1 + (s % 3 - 1) * .076, accent * .52, 0, 18);
    }
    for (const [s, key, ms, amp = s % 2 ? .79 : 1] of picks) {
      const low = picks === ask || bar === 17;
      const touch = (picks === ask || picks === answer || picks === bright ? 1.1 : 1) * amp;
      put(s, 'pluck', key - (low ? 12 : 0), touch, ms ? ms + 42 : s % 2 ? 276 : 339, 15);
      put(s, 'pick', s % 2 ? .94 : 1, touch, 0, 15);
    }
  }
  return cues.sort((a, b) => a.tick - b.tick);
}
const score = arrange();

export function twoMusic(ctx: BaseAudioContext, to: AudioNode, time = ctx.currentTime) {
  let kit = kits.get(ctx);
  if (!kit) kits.set(ctx, kit = makeKit(ctx));
  const { samples, room, string, chop, pluck, silk } = kit;
  const rate = ctx.sampleRate;
  const shared: AudioNode[] = [], voices = new Map<AudioScheduledSourceNode, { at: number; release(): void }>();
  function keep<T extends AudioNode>(node: T) { shared.push(node); return node; }
  const output = keep(gain(ctx, to, .746)), mix = keep(filter(ctx, output, 'highpass', 26));
  mix.Q.value = -3;
  function bus(dest: AudioNode, amp: number, side = 0) {
    if (!side) return keep(gain(ctx, dest, amp));
    const pan = keep(ctx.createStereoPanner());
    pan.pan.value = side; pan.connect(dest);
    return keep(gain(ctx, pan, amp));
  }
  const bottom = bus(mix, 1), hands = bus(mix, 1), strings = bus(mix, 1);
  const grips = bus(bus(hands, 1, .27), .267), picks = bus(bus(strings, 1, -.092), .154);
  const bite = keep(filter(ctx, grips, 'peaking', 1940, 2.2));
  const chords = keep(filter(ctx, bite, 'highpass', 223));
  const harp = keep(filter(ctx, picks, 'highpass', 134));
  const bed = keep(filter(ctx, hands, 'highpass', 174)), shade = keep(filter(ctx, bed, 'lowpass', 2180));
  const centre = bus(shade, .031), left = bus(shade, .046, -.9), right = bus(shade, .046, .9);
  const drum = bus(mix, .426), back = bus(mix, .306), tick = bus(mix, .216, .24), spray = bus(mix, .113);
  const routes = { kick: drum, pulse: drum, clap: back, hat: tick, open: spray,
    scratch: bus(chords, .54), pick: bus(harp, .135) };
  const verb = keep(ctx.createConvolver());
  verb.normalize = false; verb.buffer = room;
  const dark = keep(filter(ctx, mix, 'lowpass', 5270));
  verb.connect(keep(filter(ctx, dark, 'highpass', 380)));
  back.connect(bus(verb, .115)); bed.connect(bus(verb, .18));
  function reflect(source: AudioNode, side: number, seconds: number) {
    const delay = keep(ctx.createDelay(.04));
    delay.delayTime.value = seconds;
    source.connect(bus(verb, .138));
    source.connect(keep(filter(ctx, delay, 'highpass', 385)));
    delay.connect(bus(dark, .22, side));
  }
  reflect(grips, -.73, .014);
  reflect(picks, .65, .023);

  function play(source: AudioScheduledSourceNode, at: number, seconds: number, ...parts: AudioNode[]) {
    const release = () => {
      source.onended = null; voices.delete(source); source.disconnect();
      for (const node of parts) node.disconnect();
    };
    source.onended = release; voices.set(source, { at, release });
    source.start(at); source.stop(at + Math.round(seconds * rate) / rate);
  }
  function hit(at: number, name: keyof typeof samples, speed: number, amp: number) {
    const source = ctx.createBufferSource(), out = gain(ctx, routes[name], amp);
    source.buffer = samples[name]; source.playbackRate.value = speed; source.connect(out);
    play(source, at, samples[name].duration / speed, out);
  }
  function tone(dest: AudioNode, hz: number, wave?: PeriodicWave) {
    const osc = ctx.createOscillator();
    if (wave) osc.setPeriodicWave(wave);
    osc.frequency.value = hz; osc.connect(dest);
    return osc;
  }
  function duck(node: GainNode, at: number, depth: number) {
    const env = node.gain;
    env.setValueAtTime(1, at);
    env.linearRampToValueAtTime(depth, at + .004);
    env.setValueAtTime(depth, at + .065);
    env.linearRampToValueAtTime(Math.sqrt(depth), at + .139);
    env.linearRampToValueAtTime(1, at + .237);
  }
  function strike(node: GainNode, at: number, attack: number, amp: number, hold: number, decay: number, release: number) {
    const env = node.gain;
    env.setValueAtTime(0, at);
    env.linearRampToValueAtTime(amp, at + attack);
    env.exponentialRampToValueAtTime(amp * Math.exp(-hold * decay), at + hold);
    env.linearRampToValueAtTime(0, at + hold + release);
  }
  function bassNote(at: number, key: number, amp: number, hold: number) {
    const hz = pitch(key - 24), popped = amp > 1.1, muted = hold < .08;
    const weight = gain(ctx, bottom), out = gain(ctx, bottom);
    const mute = filter(ctx, out, 'lowpass', popped ? 3370 : muted ? 1250 : 1910);
    mute.Q.value = 1.6;
    mute.frequency.setValueAtTime(mute.frequency.value, at);
    mute.frequency.exponentialRampToValueAtTime(muted ? 367 : 523, at + (popped ? .09 : .067));
    const core = tone(weight, hz), top = tone(mute, 2 * hz * (popped ? 1.052 : 1.014), string);
    top.frequency.setValueAtTime(top.frequency.value, at);
    top.frequency.exponentialRampToValueAtTime(hz * 2, at + (popped ? .028 : .015));
    strike(weight, at, .006, (muted ? .086 : .15) * amp, hold, 1.45, .025);
    strike(out, at, .003, (popped ? .28 : .26) * amp, hold, muted ? 13 : 4.1, .019);
    if (popped) hit(at, 'scratch', .68, .68);
    play(core, at, hold + .026, weight);
    play(top, at, hold + .02, mute, out);
  }
  function hand(at: number, key: number, amp: number, hold: number, short: boolean) {
    const out = gain(ctx, short ? chords : harp);
    const mute = filter(ctx, out, 'lowpass', short ? 3940 + 1510 * amp : 4850);
    const osc = tone(mute, pitch(key), short ? chop : pluck);
    mute.Q.value = short ? 1.74 : -2;
    mute.frequency.setValueAtTime(mute.frequency.value, at);
    mute.frequency.exponentialRampToValueAtTime(short ? 1670 : 1360, at + (short ? .074 : .108));
    strike(out, at, short ? .004 : .002, amp, hold, short ? 8.8 : 5.8, short ? .014 : .041);
    play(osc, at, hold + (short ? .015 : .042), mute, out);
  }
  function pad(at: number, key: number, amp: number, hold: number) {
    // A steady middle under the drifting outside strings. Draw the two sides
    // closer over the last four bars, then let the tail sound across the join.
    const sign = key % 2 ? -1 : 1;
    for (const side of [0, sign]) {
      const out = gain(ctx, side ? side < 0 ? left : right : centre);
      const osc = tone(out, pitch(key), silk);
      if (side) {
        osc.detune.value = 4 * side;
        osc.detune.setValueAtTime(osc.detune.value, at);
        osc.detune.linearRampToValueAtTime(7 * side, at + hold * .59);
        osc.detune.linearRampToValueAtTime(3 * side, at + hold + .42);
      }
      strike(out, at, .123 + .023 * (key % 4), amp, hold, .047, .425);
      play(osc, at, hold + .426, out);
    }
  }
  function sound(at: number, { tick, part, pitch, amp, gate }: Cue) {
    if (part === 'bass') bassNote(at, pitch, amp, gate);
    else if (part === 'chop' || part === 'pluck') hand(at, pitch, amp, gate, part === 'chop');
    else if (part === 'pad') pad(at, pitch, amp, gate);
    else {
      hit(at, part, pitch, amp);
      if (part === 'kick' || part === 'pulse') {
        const light = part === 'pulse';
        duck(bottom, at, light ? .84 : .498);
        duck(hands, at, light ? .88 : .39);
        duck(strings, at, light ? .92 : .65);
        if (!(tick % (16 * ticks))) {
          const bar = tick / (16 * ticks), width = bar < 36 ? 1 : 1 - .108 * (bar - 35);
          const colour = light ? 1580 : bar < 12 ? 2180 : bar < 36 ? 2830 : 1920;
          level(shade.frequency, colour, at, .33);
          level(left.gain, .046 * width, at, .38);
          level(right.gain, .046 * width, at, .38);
        }
      }
    }
  }

  // Round local positions once. The timer fills the queue, the audio clock
  // plays it. A late wake goes straight to the next attack, even turns later.
  const offline = 'startRendering' in ctx, frames = twoLoopFrames(rate);
  const epoch = Math.ceil((Math.max(time, ctx.currentTime) + (offline ? 0 : .025)) * rate);
  const offsets = score.map(cue => frameAt(cue.tick, rate));
  let base = epoch, next = 0, timer: ReturnType<typeof setInterval> | undefined, stopped = false;
  function pump() {
    if (stopped) return;
    const now = ctx.currentTime, start = offline ? epoch : (now + .004) * rate;
    const end = offline ? (ctx as OfflineAudioContext).length : (now + .2) * rate;
    if (base + offsets[next] < start) {
      base = epoch + Math.floor((start - epoch) / frames) * frames;
      let lo = 0, hi = score.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (base + offsets[mid] < start) lo = mid + 1;
        else hi = mid;
      }
      next = lo;
      if (next === score.length) { next = 0; base += frames; }
    }
    while (base + offsets[next] < end) {
      sound((base + offsets[next]) / rate, score[next]);
      if (++next === score.length) { next = 0; base += frames; }
    }
  }
  function cancel(from: number) {
    for (const [voice, { at, release }] of voices) if (at >= from) { voice.stop(); release(); }
  }
  function close() {
    stopped = true;
    clearInterval(timer);
    ctx.removeEventListener('statechange', state);
    ctx.removeEventListener('complete', close);
    cancel(0);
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
    cancel(now); // Let sounding notes release without starting another attack.
    level(output.gain, 0, now, .016);
    if (!offline && (now <= epoch / rate || ctx.state !== 'running')) { close(); return; }
    const end = ctx.createOscillator();
    end.onended = close; end.start(now); end.stop(now + .14);
  }
  return { gain: output, stop };
}
