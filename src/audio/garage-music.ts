/** The showroom break. All bar numbers start at zero. */
import { Rng } from '../shared/rng';
import { filter, gain, level } from './nodes';

export const GARAGE_TICK = 60 / 84.89 / 4, GARAGE_BARS = 32;
const ticks = 240, loop = GARAGE_BARS * 16 * ticks, tau = 2 * Math.PI;

/** Equal noise power at different bandwidths, even on the narrow ringing modes. */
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
  const rate = ctx.sampleRate, rng = new Rng(0x7831c);
  function sample(seconds: number, sound: (t: number, x: number) => number) {
    const buffer = ctx.createBuffer(1, Math.ceil(seconds * rate), rate), data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      data[i] = sound(t, rng.next() * 2 - 1) * Math.min(1, t * 1250, (seconds - t) * 100);
    }
    return buffer;
  }
  // Integrate each fall in pitch. The long skin settles a fifth above the low A.
  const wood = band(rate, 1450, .86), box = band(rate, 530, 1.2);
  const kick = sample(.412, (t, x) => {
    const phase = 81 * t + .91 * (1 - Math.exp(-15 * t)) + .7 * (1 - Math.exp(-74 * t));
    const ring = Math.sin(tau * phase) + .23 * Math.sin(tau * 59 * t) * Math.exp(-9 * t);
    return 1.22 * ring * (1 - Math.exp(-143 * t)) * Math.exp(-t * (5.7 + 6 * t))
      + (.58 * wood(x) + .31 * Math.sin(tau * 143 * t)) * Math.exp(-191 * t);
  });
  const thud = sample(.15, (t, x) => {
    const turn = 61 * t + .23 * (1 - Math.exp(-43 * t));
    return (.89 * Math.sin(tau * 2 * turn) + .59 * Math.sin(tau * turn)) * (1 - Math.exp(-112 * t))
      * Math.exp(-t * (11 + 137 * t)) + .54 * box(x) * Math.exp(-135 * t);
  });
  const bark = band(rate, 862, 1.22), wire = band(rate, 2020, 1.18), snap = band(rate, 5530, 1.6);
  const snare = sample(.333, (t, x) => {
    const skin = Math.sin(tau * (289 * t + .41 * (1 - Math.exp(-58 * t))))
      + .45 * Math.sin(tau * 429 * t) + .32 * Math.sin(tau * 710 * t) + .38 * Math.sin(tau * 206 * t);
    const grain = (.78 * bark(x) + .83 * wire(x) + .32 * snap(x)) * (1 - .51 * Math.exp(-t * 85));
    return Math.tanh(1.22 * grain + .96 * skin * Math.exp(-19 * t)) * Math.exp(-14.4 * Math.max(0, t - .067));
  });
  const rim = band(rate, 3480, 1.25);
  const crack = sample(.145, (t, x) => {
    const shell = Math.sin(tau * (331 * t + .58 * (1 - Math.exp(-48 * t))))
      + .59 * Math.sin(tau * 247 * t) + .38 * Math.sin(tau * 643 * t);
    return Math.tanh(1.72 * shell * (1 - Math.exp(-74 * t)) * Math.exp(-20 * t)
      + 1.52 * rim(x) * Math.exp(-42 * t)) * Math.exp(-16 * Math.max(0, t - .049));
  });

  function hat(open: boolean) {
    const hiss = band(rate, 11600, 2.4), scrape = band(rate, 2370, 3);
    const [a, b, c] = (open ? [9410, 10830, 11850] : [10820, 12820, 15110]).map(hz => band(rate, hz, 20));
    return sample(open ? .296 : .124, (t, x) => {
      const wash = .41 * hiss(x) + .23 * a(x) + .21 * b(x) + .16 * c(x) + .07 * scrape(x);
      if (!open) return wash * 1.72 * (1 - Math.exp(-73 * t)) * Math.exp(-26 * t);
      const edge = (t - .216) / .021;
      return wash * (1 - Math.exp(-23 * t)) * (1.11 - 2.5 * t + .32 * Math.exp(-edge * edge));
    });
  }
  const rattle = band(rate, 4710, 9), bell = band(rate, 5080, 8), fine = band(rate, 9380, 24), air = band(rate, 8310, 2);
  const tick = sample(.107, (t, x) => (.49 * rattle(x) + .42 * bell(x) + .23 * air(x)) * Math.exp(-31 * t));
  const fizz = sample(.161, (t, x) => (.4 * fine(x) + .54 * air(x)) * (1 - Math.exp(-114 * t)) * Math.exp(-24 * t));
  const steel = [3376, 4048, 4273, 4432, 5117, 5473, 5612].map((hz, i) => {
    const mode = band(rate, hz, 38 + 5 * i), decay = [3.6, 6, 2.9, 4.3, 5.2, 2.25, 3.2][i];
    return (t: number, x: number) => (mode(x) + .29 * Math.sin(tau * hz * t))
      * (1 - Math.exp(-(23 + i * 7) * t)) * Math.exp(-decay * t);
  });
  const splash = sample(1.33, (t, x) => {
    let sheet = 0;
    for (const mode of steel) sheet += mode(t, x);
    return .19 * sheet + .41 * air(x) * Math.min(1, t * 23) * Math.exp(-5 * t);
  });
  const key = band(rate, 1290, 2), knock = band(rate, 1354, 13), edge = band(rate, 2170, 9);
  const pick = sample(.029, (t, x) => key(x) * Math.exp(-151 * t));
  const chop = sample(.138, (t, x) => (.73 * knock(x) + .5 * edge(x) + .24 * Math.sin(tau * 681 * t)) * Math.exp(-24 * t));
  const samples = { kick, thud, snare, crack, hat: hat(false), open: hat(true), tick, fizz, splash, pick, chop };
  function wave(...weights: number[]) {
    return ctx.createPeriodicWave(new Float32Array(weights.length + 1), Float32Array.of(0, ...weights));
  }
  const low = wave(1, .9, .79, -.37, -.15, .05, .02, .035, .082, .045);
  const high = wave(.59, 1, .69, -.22, -.1, .038, .021, 0, .045);
  const curl = wave(1, .29);
  const pipe = wave(1, .012, .231, .014, .113, 0, .071, .009, .039);
  const reed = wave(.19, 1, .14, .075, .32, .18, .042, .04, .074);
  const vowel = wave(.09, .12, .19, .32, .58, .83, 1, 1, .99, 1, .95, .85, .78, .68, .57, .46, .39, .26, .18, .11);
  return { samples, low, high, curl, pipe, reed, vowel, wind: sample(2.1, (_, x) => x) };
}
type Kit = ReturnType<typeof makeKit>;
const kits = new WeakMap<BaseAudioContext, Kit>();

// Sixteenth, semitones above A, gate in ms, touch. The low part leans into beat three
// in the first bar and leaves the downbeat to the kick in the second.
type Note = [step: number, pitch: number, gate: number, touch?: number];
const bass: Note[][] = [
  [[0, 0, 264], [3, 12, 88, .8], [6, 7, 74, .78], [7, 0, 343], [11, -2, 103], [14, 0, 154]],
  [[1, 0, 214], [5, 10, 88, .81], [6, 12, 146], [9, 0, 281], [13, 7, 99], [15, -2, 86, .8]],
  [[0, 0, 262], [3, 12, 87, .82], [6, 7, 71, .79], [7, 0, 308], [10, 12, 106], [14, 10, 193]],
  [[1, 0, 107], [3, 0, 187], [6, 7, 108], [8, 10, 81], [9, 12, 208], [13, 7, 138], [15, -2, 86]],
  [[0, 0, 274], [3, 12, 90], [5, 10, 101], [6, 7, 76, .77], [7, 0, 359], [11, 12, 219], [14, 0, 175]],
  [[1, 0, 275], [3, 7, 91, .77], [5, 10, 96], [6, 12, 203], [9, 0, 205], [11, 0, 104], [13, 7, 251]],
  [[0, 0, 236], [2, 0, 76, .76], [3, 12, 87], [6, 7, 93], [7, 0, 247], [10, 10, 263], [13, 12, 259]],
  [[1, 0, 189], [4, 7, 91, .8], [5, 10, 99], [6, 12, 218], [9, 0, 294], [12, -2, 176], [14, 7, 82], [15, 10, 92]],
];
const calls: Note[][] = [
  [[2, 0, 132], [5, 7, 68, .78], [8, 12, 214], [15, 7, 80, .74]],
  [[2, 7, 178], [7, 0, 111], [10, 2, 77, .81], [11, 0, 191]],
  [[2, 0, 126], [5, 7, 72, .78], [8, 12, 183], [8, 16, 126, .51], [13, 10, 83]],
  [[0, 7, 221], [6, 5, 81], [7, 7, 151], [12, 0, 181]],
];
// Hint at the title with C natural. When the pluck comes back, answer with C sharp.
const hint: Note[] = [[2, 0, 124], [5, 7, 186], [9, 5, 71, .78], [10, 3, 146]];
const crest: Note[] = [[2, 0, 128], [5, 7, 211], [9, 5, 72, .8], [10, 4, 143], [14, 2, 68, .78], [15, 0, 185]];
const answers: Note[][] = [
  [[2, 12, 218], [6, 7, 79], [7, 0, 154], [13, 7, 187]],
  [[1, 12, 91], [3, 12, 167], [8, 7, 82], [10, 0, 204]],
  // Up an octave in the bass break. Let the echo play the next A on its own.
  [[2, 12, 141], [5, 19, 207], [9, 17, 73, .77], [10, 16, 145], [14, 14, 81, .81], [15, 12, 201]],
  [[3, 7, 71, .78], [8, 0, 207], [8, 7, 139, .67]],
];
const wah: Note[][] = [
  [[1, 0, 129], [6, 0, 94], [9, -2, 87], [10, 0, 176]],
  [[0, -5, 113], [5, -2, 93], [6, 0, 167], [14, 0, 89]],
  [[1, 0, 151], [6, 0, 98], [10, -2, 142], [15, -5, 91]],
  [[2, -2, 90], [3, 0, 129], [9, 0, 172]],
];

// The digits give the weight. Hat 4 swells into the space after it.
const kicks = ['3.....2..3....1.', '3..2....3..2....', '3.....2..31.....', '3..2...1.3....2.'];
const feet = ['...1....2....1..', '.....2...1.....2', '..1....2...1..2.', '.2....1...2..1..'];
const ghosts = ['...1.......2....', '......1...2....1', '.....2.....1...2', '..1....2.....1..'];
const hats = ['2.3.1.4.21.32.4.', '213.2.3.1.4.213.', '2.4.2.312.3.1.4.', '3.2.214.2..3123.'];
const trims = ['.1...2.1..1..2..', '...2..1..2.1..2.', '.2.1...2..1..1.2', '..1..2.1.2....1.'];
const fills = ['..12...3.1.2', '...1..2..31.', '.1.2..1..233', '..2..132....'];
type Part = keyof Kit['samples'] | 'bass' | 'curl' | 'pipe' | 'wah' | 'rush';
type Cue = { tick: number; part: Part; amp: number; pitch: number; gate: number };

function arrange() {
  const cues: Cue[] = [];
  for (let bar = 0; bar < GARAGE_BARS; bar++) {
    const line = bar % 4, thick = bar >= 4, busy = bar >= 8 && bar < 30;
    const bare = bar >= 18 && bar < 24, last = bar === GARAGE_BARS - 1;
    const turn = [7, 17, 23, 31].indexOf(bar);
    function put(step: number, part: Part, amp: number, pitch = 1, ms = 0, late = 0) {
      cues.push({ tick: (bar * 16 + step) * ticks + late, part, amp, pitch, gate: ms / 1000 });
    }
    for (let s = 0; s < 16; s++) {
      const k = Number(kicks[line][s]), foot = Number(feet[line][s]), ghost = Number(ghosts[line][s]);
      const hat = Number(hats[line][s]), trim = Number(trims[line][s]);
      const roll = turn >= 0 && s >= 10;
      if (k && !roll) put(s, 'kick', [0, .6, .85, 1][k], k === 1 ? 1.017 : 1, k === 1 || line === 2 && s === 9 ? 163 : 0);
      if (thick && foot && !roll) put(s, 'thud', .505 * foot, line % 2 ? .985 : 1, 0, 4);
      if (s === 4 || s === 12) {
        put(s, 'snare', s === 4 ? 1 : .95, s === 4 ? 1 : .989, 0, 5);
        if (thick) put(s, 'crack', s === 4 ? .51 : .62, line % 2 ? 1.02 : .98, 0, s === 4 ? 13 : 10);
      } else if (ghost && !roll) put(s, 'snare', .179 * ghost, .903 + .025 * ghost, 115, -6);
      if (hat && !(roll && s > 12)) put(s, hat === 4 ? 'open' : 'hat', [0, .41, .73, 1, 1.02][hat], 1 + (s % 3 - 1) * .026, 0, 3);
      if (thick && trim && !roll) {
        put(s, 'tick', .31 * trim, s % 3 ? 1 : .952, 0, 8);
        if (trim === 2 && s % 2) put(s, 'crack', .23, .84, 77, 1);
      }
      if (busy && !roll && (s % 2 || s === 6 || s === 10)) put(s, 'fizz', trim ? .37 : .6, 1 + .008 * (line - 1), 0, 6);
      if (busy && !roll && (s === (line % 2 ? 7 : 3) || s === 13 && line === 0)) put(s, 'chop', .79, line === 2 ? 1.14 : 1, 0, -3);
    }
    if (line === 0 || line === 2) put(line ? 6 : 10, 'splash', 1.06, line ? .977 : 1, line ? 452 : 0);
    if (turn >= 0) {
      put(turn === 1 ? 8 : 6, 'rush', [1, .61, 1.13, .8][turn], 1, (turn === 1 ? 8 : 10) * GARAGE_TICK * 1000);
      for (let i = 0; i < 12; i++) {
        const hit = Number(fills[turn][i]);
        if (hit) put(10 + i / 2, i % 3 ? 'crack' : 'snare', .19 * hit, .84 + i * .026, 106, 3);
      }
    }
    const bend = bar === 1 || bar === 5 || bar === 15 || bar === 23;
    if (bend) put(12, 'curl', 1, bar === 23 ? 86 : 81, 574);
    if (!bare) {
      const row = bass[line + (busy && (bar < 16 || bar >= 24) ? 4 : 0)];
      for (const [s, pitch, ms, touch = 1] of row) {
        if ((bend && s >= 12) || (last && s === 13)) continue;
        put(s, 'bass', touch * (pitch >= 10 ? .9 : 1), pitch, ms, s % 2 ? -4 : 0);
      }
    }
    if (bar >= 12 && bar < 30) {
      const phrase = bare ? answers[(bar - 18) % 4] : bar === 16 ? hint : bar === 24 ? crest : calls[line];
      for (const [s, pitch, ms, touch = 1] of phrase) {
        if (bar >= 24 && s === 6 || bar === 23 && s >= 10) continue;
        put(s, 'pipe', touch * (bare ? 1.1 : 1), pitch, ms, 4);
      }
      if (bar >= 24) for (const [s, pitch, ms] of wah[line]) put(s, 'wah', 1, pitch, ms, -5);
    }
    if (bar === 11 || last) put(15, 'pipe', .82, 7, 201);
    if (last) {
      // The first echo crosses the join, the second answers the opening downbeat.
      put(13, 'pipe', .81, 12, 211);
      put(14, 'splash', .95);
    }
  }
  return cues.sort((a, b) => a.tick - b.tick);
}
const score = arrange();

/** Round once per turn so each offline cut spans the same number of frames. */
export const garageLoopFrames = (rate: number) => Math.round(rate * GARAGE_BARS * 16 * GARAGE_TICK);

export function garageMusic(ctx: BaseAudioContext, to: AudioNode, time = ctx.currentTime) {
  let kit = kits.get(ctx);
  if (!kit) kits.set(ctx, kit = makeKit(ctx));
  const { samples, low, high, curl, pipe, reed, vowel, wind } = kit;
  const shared: AudioNode[] = [], voices = new Map<AudioScheduledSourceNode, () => void>();
  function keep<T extends AudioNode>(node: T) { shared.push(node); return node; }
  const output = keep(gain(ctx, to, .9)), mix = keep(filter(ctx, output, 'highpass', 27));
  mix.Q.value = -3;
  function bus(amp: number, side = 0) {
    if (!side) return keep(gain(ctx, mix, amp));
    const pan = keep(ctx.createStereoPanner());
    pan.pan.value = side; pan.connect(mix);
    return keep(gain(ctx, pan, amp));
  }
  const bottom = bus(.225), drums = bus(.252), pluck = bus(.318);
  const metal = bus(.235, -.088), small = bus(.165, .057), wash = bus(.203, .049);
  const upper = bus(.16), nasal = keep(filter(ctx, bus(.56), 'highpass', 614));
  nasal.Q.value = -3;
  // A feedback cycle can add a render block to each repeat. Four successively
  // darker taps keep the interval exact, with the whole right return 10 ms late.
  const echo = keep(ctx.createDelay(.36)), right = keep(ctx.createDelay(.02)), pair = keep(ctx.createChannelMerger(2));
  right.delayTime.value = .01;
  right.connect(pair, 0, 1); pair.connect(mix);
  let tap = echo;
  for (let i = 0; i < 4; i++) {
    if (i) {
      const next = keep(ctx.createDelay(.36));
      const dim = keep(filter(ctx, keep(gain(ctx, next, .235)), 'lowpass', 2840));
      dim.Q.value = -3; tap.connect(dim);
      tap = next;
    }
    tap.delayTime.value = .35;
    tap.connect(pair, 0, 0); tap.connect(right);
  }
  const dark = keep(filter(ctx, echo, 'lowpass', 4060)), send = keep(filter(ctx, dark, 'highpass', 254));
  send.Q.value = dark.Q.value = -3;
  upper.connect(keep(gain(ctx, send, .307)));
  nasal.connect(keep(gain(ctx, send, .18)));
  const routes = { kick: bottom, thud: bottom, snare: drums, crack: drums, pick: pluck,
    hat: small, open: small, tick: metal, fizz: small, splash: metal, chop: upper };

  function play(source: AudioScheduledSourceNode, at: number, seconds: number, ...parts: AudioNode[]) {
    const release = () => {
      source.onended = null; voices.delete(source); source.disconnect();
      for (const node of parts) node.disconnect();
    };
    source.onended = release; voices.set(source, release);
    source.start(at); source.stop(at + seconds);
  }
  function hit(at: number, name: keyof Kit['samples'], amp: number, rate: number, choke = 0) {
    const source = ctx.createBufferSource(), out = gain(ctx, routes[name], amp);
    source.buffer = samples[name]; source.playbackRate.value = rate;
    source.connect(out);
    if (choke) {
      out.gain.setValueAtTime(amp, at + choke - .007);
      out.gain.linearRampToValueAtTime(0, at + choke);
    }
    play(source, at, choke || samples[name].duration / rate, out);
  }
  function tone(wave: PeriodicWave, hz: number, node: AudioNode) {
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(wave); osc.frequency.value = hz; osc.connect(node);
    return osc;
  }
  function gate(node: GainNode, at: number, amp: number, attack: number, hold: number, release: number) {
    const env = node.gain;
    env.setValueAtTime(0, at);
    env.linearRampToValueAtTime(amp, at + attack);
    env.linearRampToValueAtTime(.84 * amp, at + hold);
    env.linearRampToValueAtTime(0, at + hold + release);
  }
  function rush(at: number, amp: number, seconds: number) {
    const noise = ctx.createBufferSource(), end = at + seconds;
    noise.buffer = wind;
    const fizz = gain(ctx, wash), hiss = filter(ctx, fizz, 'highpass', 4970), lid = filter(ctx, hiss, 'lowpass', 15700);
    const body = gain(ctx, wash), soft = filter(ctx, body, 'lowpass', 6700), sweep = filter(ctx, soft, 'bandpass', 3850);
    soft.Q.value = lid.Q.value = hiss.Q.value = -3; sweep.Q.value = 1.16;
    lid.frequency.setValueAtTime(15700, end - 1);
    lid.frequency.exponentialRampToValueAtTime(4930, end);
    sweep.frequency.setValueAtTime(3850, at);
    sweep.frequency.exponentialRampToValueAtTime(1740, end - .04);
    fizz.gain.setValueAtTime(0, at);
    fizz.gain.linearRampToValueAtTime(amp * .86, end - .9);
    fizz.gain.linearRampToValueAtTime(0, end - .024);
    body.gain.setValueAtTime(0, at + .21);
    body.gain.linearRampToValueAtTime(amp * 1.95, end - .09);
    body.gain.linearRampToValueAtTime(0, end - .014);
    noise.connect(lid); noise.connect(sweep);
    play(noise, at, seconds, fizz, hiss, lid, body, soft, sweep);
  }
  function sound(at: number, { part, amp, pitch, gate: hold }: Cue) {
    if (part === 'bass') {
      // The pluck sits 22 cents below the pipes after the little snap at the front.
      const hz = 55 * 2 ** ((pitch - .22) / 12);
      const out = gain(ctx, pluck), mute = filter(ctx, out, 'lowpass', 1460);
      const osc = tone(pitch >= 7 ? high : low, hz * 1.026, mute);
      osc.frequency.setValueAtTime(osc.frequency.value, at);
      osc.frequency.exponentialRampToValueAtTime(hz, at + .018);
      mute.Q.value = -2; mute.frequency.setValueAtTime(1460, at);
      mute.frequency.exponentialRampToValueAtTime(pitch >= 7 ? 787 : 623, at + .067);
      gate(out, at, amp, .008, hold, .052);
      hit(at, 'pick', .22 * amp, pitch >= 7 ? 1.09 : .94);
      play(osc, at, hold + .055, mute, out);
    } else if (part === 'curl') {
      const out = gain(ctx, pluck), osc = tone(curl, 49, out);
      osc.frequency.setValueAtTime(49, at);
      osc.frequency.exponentialRampToValueAtTime(62, at + .064);
      osc.frequency.exponentialRampToValueAtTime(pitch, at + .182);
      osc.frequency.exponentialRampToValueAtTime(74, at + .276);
      osc.frequency.exponentialRampToValueAtTime(54.3, at + hold);
      gate(out, at, amp * .75, .13, .24, hold - .24);
      play(osc, at, hold, out);
    } else if (part === 'pipe') {
      const out = gain(ctx, upper), wave = pitch === 0 ? reed : pipe;
      const hz = pitch === 0 ? 110 : 220 * 2 ** (pitch / 12);
      const twin = gain(ctx, out, .46), first = tone(wave, hz, out), second = tone(wave, hz, twin);
      first.detune.value = 3; second.detune.value = -8;
      gate(out, at, amp * .75, hold > .16 ? .059 : .006, hold, .039);
      play(first, at, hold + .04);
      play(second, at, hold + .041, out, twin);
    } else if (part === 'wah') {
      const out = gain(ctx, nasal), formant = filter(ctx, out, 'bandpass', 756);
      const osc = tone(vowel, 110 * 2 ** (pitch / 12), formant);
      formant.Q.value = 3.7;
      formant.frequency.setValueAtTime(756, at);
      formant.frequency.exponentialRampToValueAtTime(hold < .1 ? 1200 : 1440, at + hold * .48);
      formant.frequency.exponentialRampToValueAtTime(859, at + hold);
      gate(out, at, amp, .008, hold, .029);
      play(osc, at, hold + .031, out, formant);
    } else if (part === 'rush') rush(at, amp, hold);
    else hit(at, part, amp, pitch, hold);
  }

  const offline = 'startRendering' in ctx;
  const epoch = Math.max(time, ctx.currentTime) + (offline ? 0 : .025);
  const frames = garageLoopFrames(ctx.sampleRate);
  const period = offline ? frames / ctx.sampleRate : GARAGE_TICK * GARAGE_BARS * 16;
  let turn = 0, next = 0, timer: ReturnType<typeof setInterval> | undefined, stopped = false;
  function pump() {
    if (stopped) return;
    const now = ctx.currentTime, earliest = offline ? epoch : now + .004;
    const end = offline ? (ctx as OfflineAudioContext).length / ctx.sampleRate : now + .2;
    // A long stall can skip whole turns. Resume in phase and leave missed attacks behind.
    const current = Math.floor((earliest - epoch) / period);
    if (current > turn) { turn = current; next = 0; }
    for (;;) {
      const cue = score[next], tick = turn * loop + cue.tick;
      const at = epoch + (offline ? Math.round(tick * frames / loop) / ctx.sampleRate : tick * GARAGE_TICK / ticks);
      if (at >= end) break;
      if (at >= earliest) sound(at, cue);
      if (++next === score.length) { next = 0; turn++; }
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
    level(output.gain, 0, now, .016);
    if (!offline && (now <= epoch || ctx.state !== 'running')) { close(); return; }
    // Retire the sends on the audio clock, even if timers are asleep.
    const end = ctx.createOscillator();
    end.onended = close; end.start(now); end.stop(now + .14);
  }
  return { gain: output, stop };
}
