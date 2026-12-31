/** Dust Run. Bar and sixteenth numbers start at zero. */
import { Rng } from '../shared/rng';
import { filter, gain, level } from './nodes';

export const DUST_BARS = 44, DUST_TICK = 60 / 125 / 4;
// At 480 ticks per quarter each tick is exactly a millisecond.
const step = DUST_TICK * 1000, loop = DUST_BARS * 16 * step, tau = 2 * Math.PI;
const pitch = (key: number) => 440 * 2 ** ((key - 5) / 12); // E4

/** Ring a band of noise. Keep the power as the band narrows. */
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
  const rate = ctx.sampleRate, rng = new Rng(0xd057), noise = () => rng.next() * 2 - 1;
  function sample(seconds: number, sound: (t: number, x: number) => number) {
    const buffer = ctx.createBuffer(1, Math.ceil(seconds * rate), rate), data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      data[i] = sound(t, noise()) * Math.min(1, t * 930, (seconds - t) * 155);
    }
    return buffer;
  }

  const beater = band(rate, 2410, 1.2);
  const kick = sample(.194, (t, x) => {
    // The slope of the phase falls from 139 to 55 Hz in 42 ms.
    const p = tau * (49 * t + 1.12 * (1 - Math.exp(-75 * t)) + .28 * (1 - Math.exp(-22 * t)));
    const knock = Math.tanh(1.85 * Math.sin(2 * p) + .61 * Math.sin(tau * 179 * t));
    return (.87 * Math.sin(p) + .58 * knock * Math.exp(-17 * t)) * Math.exp(-t * (2.2 + t * 109))
      + .56 * beater(x) * Math.exp(-234 * t);
  });
  function skin(hard: boolean) {
    const crack = band(rate, 2890, 1.64), wires = band(rate, 7080, 2.6), box = band(rate, 864, 2.1);
    return sample(hard ? .23 : .133, (t, x) => {
      const face = Math.sin(tau * (181 * t + .78 * (1 - Math.exp(-89 * t)))) * Math.exp(-40 * t);
      const shell = .53 * Math.sin(tau * 311 * t) + .38 * Math.sin(tau * 472 * t) + .28 * Math.sin(tau * 813 * t);
      const bounce = t < .018 ? 0 : .56 * Math.exp(-87 * (t - .018));
      const fizz = (1.12 * crack(x) + .65 * wires(x)) * (hard ? 1 : .36) * (Math.exp(-16 * t) + bounce);
      return Math.tanh(1.35 * face + (shell + .63 * box(x)) * Math.exp(-21 * t) + fizz)
        * Math.exp(-(hard ? 6 : 20) * Math.max(0, t - .065));
    });
  }
  function metal(open: boolean) {
    const hiss = band(rate, 7550, 1.7), bell = band(rate, 5420, 37), edge = band(rate, 6790, 53);
    return sample(open ? .48 : .088, (t, x) =>
      (.6 * hiss(x) + .34 * bell(x) + .28 * edge(x)) * Math.exp(-(open ? 7.5 : 42) * t));
  }
  const rub = band(rate, 1680, 2), fret = band(rate, 3470, 19);
  const pick = sample(.073, (t, x) => (.84 * rub(x) + .57 * fret(x)) * Math.exp(-64 * t));
  const samples = { kick, snare: skin(true), ghost: skin(false), hat: metal(false), open: metal(true), pick };
  function room(seconds: number) {
    const buffer = ctx.createBuffer(2, Math.ceil(seconds * rate), rate);
    for (let i = 0; i < 2; i++) {
      const data = buffer.getChannelData(i);
      for (let j = Math.round(.012 * rate); j < data.length; j++) {
        data[j] = noise() * Math.sqrt(34 / data.length) * Math.exp(-6.4 * j / data.length);
      }
      data[Math.round((.019 + i * .009) * rate)] += .37;
      data[Math.round((.043 - i * .008) * rate)] -= .24;
    }
    return buffer;
  }
  function wave(...partials: number[]) {
    return ctx.createPeriodicWave(new Float32Array(partials.length + 1), Float32Array.of(0, ...partials));
  }
  const sub = wave(1, .32, .2, .1), grit = wave(.78, .66, .59, -.38, .39, -.34, .22, .18);
  const mute = wave(1, .21, .17, -.15, .14, .11), string = wave(1, .44, -.35, .41, -.19, .26, .11, -.13, .08, .09, .06);
  const reed = wave(1, .56, .31, -.23, .16, .11, -.08, .07, .07, .05, -.04, .04);
  const horn = wave(.86, 1, .59, -.49, .68, .18, .21, .17, -.13, .2, .08, -.09, .06, .07, .06);
  const high = wave(1, .22, .2, -.17, .09, .06, .05, .04);
  const cosine = ctx.createPeriodicWave(Float32Array.of(0, 1), new Float32Array(2));
  return { samples, sub, grit, mute, string, reed, horn, high, cosine,
    wind: sample(2.1, (_, x) => x), near: room(.37), far: room(1.31) };
}
type Kit = ReturnType<typeof makeKit>;
const kits = new WeakMap<BaseAudioContext, Kit>();

// The first bar crowds beat three. The second leaves the space before the backbeat empty.
const kicks = ['3..2...13..2....', '3.....3..2....2.', '3..2...13..2....', '3.....3..2...1.2'];
const ghosts = ['.....1...2....1.', '..1....2..1....1', '.1....2......1..', '...1...2..1...1.'];
const hats = ['2.3.1.4.2.3.1.3.', '2.4.21..2.3.2.41', '2.3.214.2.3.1.4.', '213.2.3.1.4.2..1'];
const rolls = ['...2.13.', '.1..2.32', '.1.2123.', '2..312.3', '.2..3.1.', '...2..1.'];
const weight = { kick: .405, snare: .51, ghost: .54, hat: .145, open: .128 };

// Sixteenth, semitones above the local E, length in ms, touch.
type Note = [number, number, number, number?];
const bass: Note[][] = [
  [[0, 0, 761], [7, 12, 108, .69], [8, 0, 302], [11, 0, 207], [14, 7, 188, .73]],
  [[0, 0, 293], [3, 0, 199, .89], [6, 0, 588], [11, 10, 212, .67], [14, 0, 199]],
];
const strokes: Note[][] = [
  [[0, 0, 165], [3, 0, 94, .64], [6, 7, 97], [9, 0, 133, .79], [13, 12, 103], [15, 10, 88, .74]],
  [[1, 0, 109, .77], [3, 12, 181], [7, 0, 93], [10, 5, 123, .85], [11, 7, 153], [14, 0, 129]],
];
// Let the upper partials of the lower reed carry the first falling pair.
// At the summit the last pair goes up a register and holds the high E.
const question: Note[] = [[2, 0, 141], [5, 7, 332], [9, -7, 83, .81], [10, -9, 286]];
const answer: Note[] = [...question, [14, 2, 81, .76], [15, 0, 743]];
const summit: Note[] = [[2, 0, 162], [5, 7, 351], [9, 5, 77, .81], [10, 4, 271], [14, 14, 86, .78], [15, 12, 2580]];
type Part = keyof typeof weight | 'bass' | 'stroke' | 'bow' | 'call' | 'soar' | 'wash' | 'rise';
type Cue = { tick: number; part: Part; amp: number; key: number; ms: number; bend: number };

function arrange() {
  const cues: Cue[] = [];
  for (let bar = 0; bar < DUST_BARS; bar++) {
    const line = bar % 4, pocket = bar >= 20 && bar < 24, back = bar >= 24 && bar < 28;
    const calls = bar >= 12 && bar < 20, climb = bar >= 28 && bar < 36, crest = bar >= 36 && bar < 40;
    const turn = bar === DUST_BARS - 1;
    const fill = [7, 19, 23, 35, 39, 43].indexOf(bar);
    function put(s: number, part: Part, amp: number, key = 1, ms = 0, offset = 0, bend = 0) {
      const tick = (bar * 16 + s) * step + offset;
      cues.push({ tick, part, amp, key, ms, bend });
    }
    for (let s = 0; s < 16; s++) {
      const roll = fill >= 0 && s >= 12;
      const k = Number(kicks[line][s]), g = Number(ghosts[line][s]), h = Number(hats[line][s]);
      if (!pocket && k && !roll) put(s, 'kick', [0, .62, .87, 1][k], k === 1 ? 1.08 : 1, s === 7 || s === 15 ? 114 : 0);
      if (!pocket && (s === 4 || s === 12)) {
        put(s, 'snare', (s === 4 ? 1 : .96) * (crest ? 1.08 : 1), s === 4 ? 1 : .983, 0, 4);
      } else if (g && !roll && (!pocket || s >= 9)) {
        put(s, 'ghost', .21 * g, .92 + (s % 3) * .055, 0, -6);
      }
      if (h && !roll && (!pocket || s % 4 === 2 || h === 1)) {
        const open = h === 4 && !pocket;
        put(s, open ? 'open' : 'hat', [0, .41, .76, 1, .92][h] * (pocket ? .62 : 1),
          .95 + s % 5 * .025, open ? line === 2 ? 297 : 192 : 0, s % 2 ? -7 : 3);
      }
    }
    if (fill >= 0) for (let i = 0; i < 8; i++) {
      const hit = Number(rolls[fill][i]);
      if (hit) put(12 + i / 2, hit === 3 ? 'snare' : 'ghost', .245 * hit, .84 + .039 * i, 96, 2);
    }
    if (turn) put(15, 'kick', .63, 1.12, 107);
    if (!pocket) {
      for (const [s, key, ms, amp = 1] of bass[line % 2]) {
        if (s >= 11 && (bar === 19 || turn)) continue;
        put(s, 'bass', amp * (crest ? .74 : 1), key, ms, 0, key === 7 && line === 2 ? -2 : 0);
      }
      for (const [s, key, ms, amp = 1] of strokes[line % 2]) {
        if (fill >= 0 && s >= 12 || crest && s > 3 || (calls || climb) && key > 0) continue;
        put(s, 'stroke', amp * (bar >= 4 && bar < 40 ? 1 : .89), key, ms, s ? -4 : 0);
      }
    }
    if (bar >= 4 && bar < 40 && !(bar % 2) && !back) put(4, 'wash', pocket ? .48 : crest ? 1.3 : 1, 1, 2780);
    if (bar === 11 || bar === 19 || bar === 35) put(8, 'rise', .82, 1, 908);
    if (bar === 23) put(0, 'rise', .89, 1, 1540);
    if (bar === 37) put(6, 'rise', 1.28, 1, 1660);

    // A slow second strand answers the fifth. The same bow sounds on either side of both cuts.
    if (!(bar % 2)) {
      const key = [0, 5, 0, -2][bar / 2 % 4];
      put(0, 'bow', pocket ? .44 : back ? .94 : climb ? .7 : .53, key, 3390, 0, -.31);
    }
    if (bar === 19) put(8, 'bow', .55, 7, 4080, 0, -2);
    if (bar === 21) put(6, 'bow', .79, 12, 3170, 0, -.62);
    if (bar === 23) put(0, 'bow', .57, 7, 3010, 0, .36);
    if (bar === 12 || bar === 16 || bar === 36) {
      for (const [s, key, ms, amp = 1] of crest ? summit : bar === 12 ? question : answer) {
        put(s, crest && s >= 9 ? 'soar' : 'call', amp, key, ms, 0, s === 5 ? -2 : s === 15 ? .72 : 0);
      }
    }
    if (bar === 14 || bar === 18) {
      put(3, 'call', .68, -2, 124, 0, 1);
      put(6, 'call', .74, bar === 14 ? 0 : 5, 586, 0, -1.8);
    }
    if (bar === 28 || bar === 32) {
      put(3, 'call', .84, bar === 28 ? -5 : 0, 813, 0, -2);
      put(11, 'call', .94, bar === 28 ? 0 : 7, 2070, 0, -3);
    }
    if (bar === 30 || bar === 34) {
      put(5, 'call', .87, 5, 174, 0, 1.5);
      put(8, 'call', .87, bar === 30 ? 2 : 7, 352, 0, -1.2);
    }
    if (bar === 38) put(11, 'soar', .84, 7, 1180, 0, 2);
  }
  return cues.sort((a, b) => a.tick - b.tick);
}
const score = arrange();

export function dustMusic(ctx: BaseAudioContext, to: AudioNode, time = ctx.currentTime) {
  let kit = kits.get(ctx);
  if (!kit) kits.set(ctx, kit = makeKit(ctx));
  const { samples, near, far, sub, grit, mute, string, reed, horn, high, wind, cosine } = kit;
  const rate = ctx.sampleRate, shared: AudioNode[] = [], voices = new Map<AudioScheduledSourceNode, () => void>();
  function keep<T extends AudioNode>(node: T) { shared.push(node); return node; }
  function drive(dest: AudioNode, amount: number, ceiling: number) {
    const shaper = keep(ctx.createWaveShaper());
    shaper.curve = Float32Array.from({ length: 2049 }, (_, i) => ceiling * Math.tanh(amount * (i / 1024 - 1)));
    shaper.oversample = '2x'; shaper.connect(dest);
    return shaper;
  }
  function tone(hz: number, dest: AudioNode, wave?: PeriodicWave) {
    const osc = ctx.createOscillator();
    if (wave) osc.setPeriodicWave(wave);
    osc.frequency.value = hz; osc.connect(dest);
    return osc;
  }
  // Round off the loudest cracks after the presence boost. Keep the deep E out of the drive.
  const output = keep(gain(ctx, to, .9)), lowCut = keep(filter(ctx, keep(gain(ctx, output, .89)), 'highpass', 23));
  const mix = keep(filter(ctx, drive(lowCut, 2.28, .481), 'peaking', 1730, 4.6));
  lowCut.Q.value = -3; mix.Q.value = .76;
  const bottom = keep(gain(ctx, lowCut, 1)), kitOut = keep(filter(ctx, mix, 'lowpass', Math.min(11000, rate * .44)));
  kitOut.Q.value = -3;
  const drums = drive(kitOut, 3.3, .292), strings = keep(filter(ctx, drive(mix, 3.1, .21), 'highpass', 119));
  const direct = keep(gain(ctx, mix, 1)), voice = keep(filter(ctx, drive(direct, 3, .223), 'highpass', 229));
  const bow = keep(gain(ctx, voice, 1)), air = keep(gain(ctx, mix, 1));
  const left = keep(ctx.createStereoPanner()), right = keep(ctx.createStereoPanner());
  left.pan.value = -.14; right.pan.value = .11; left.connect(drums); right.connect(drums);
  const routes = { kick: drums, snare: drums, ghost: drums, hat: left, open: right, pick: strings };

  function room(buffer: AudioBuffer, hz: number) {
    const space = keep(ctx.createConvolver());
    space.normalize = false; space.buffer = buffer;
    const cut = keep(filter(ctx, mix, 'highpass', 286)), damp = keep(filter(ctx, cut, 'lowpass', hz));
    cut.Q.value = damp.Q.value = -3;
    space.connect(damp);
    return space;
  }
  const wall = room(near, 6250), tail = room(far, 4320);
  kitOut.connect(keep(gain(ctx, wall, .31)));
  strings.connect(keep(gain(ctx, wall, .135)));
  direct.connect(keep(gain(ctx, tail, .32)));
  air.connect(keep(gain(ctx, tail, .45)));

  // Keep the dry reed in the middle. Each side sweeps the same three notches
  // a quarter turn apart. Both the slow sweep and the flutter meet themselves at the join.
  const sides = keep(ctx.createChannelMerger(2)), running: OscillatorNode[] = [];
  sides.connect(keep(filter(ctx, mix, 'highpass', 168)));
  for (const side of [0, 1]) {
    const sweep = keep(ctx.createGain());
    sweep.gain.value = 1220;
    running.push(tone(11000 / loop, sweep, side ? cosine : undefined));
    let tap: AudioNode = direct;
    for (const hz of [831, 1060, 1320]) {
      const phase = keep(ctx.createBiquadFilter());
      phase.type = 'allpass'; phase.frequency.value = hz; phase.Q.value = .74;
      sweep.connect(phase.detune);
      tap.connect(phase); tap = phase;
    }
    const wet = keep(ctx.createGain());
    wet.gain.value = .6; tap.connect(wet); wet.connect(sides, 0, side);
    const delay = keep(ctx.createDelay(.13));
    delay.delayTime.value = side ? .12 : .071;
    direct.connect(keep(gain(ctx, delay, .24)));
    air.connect(keep(gain(ctx, delay, .26)));
    delay.connect(sides, 0, side);
  }
  const flutter = keep(ctx.createGain());
  flutter.gain.value = .115; flutter.connect(bow.gain);
  running.push(tone(465000 / loop, flutter));
  const fifth = Math.round(pitch(7) * loop / 1000) * 1000 / loop;
  running.push(tone(fifth, keep(gain(ctx, bow, .052)), reed));

  function play(source: AudioScheduledSourceNode, at: number, end: number, ...parts: AudioNode[]) {
    const release = () => {
      source.onended = null; voices.delete(source); source.disconnect();
      for (const node of parts) node.disconnect();
    };
    source.onended = release; voices.set(source, release);
    source.start(at); source.stop(end);
  }
  function hit(at: number, part: keyof Kit['samples'], amp: number, speed: number, choke?: number) {
    const source = ctx.createBufferSource(), out = gain(ctx, routes[part], amp);
    source.buffer = samples[part]; source.playbackRate.value = speed; source.connect(out);
    if (choke) {
      out.gain.setValueAtTime(amp, choke - .008);
      out.gain.linearRampToValueAtTime(0, choke);
    }
    play(source, at, choke || at + samples[part].duration / speed, out);
  }
  function gate(node: GainNode, at: number, end: number, amp: number, attack: number, sustain: number, release: number) {
    node.gain.setValueAtTime(0, at);
    node.gain.linearRampToValueAtTime(amp, at + attack);
    node.gain.linearRampToValueAtTime(amp * sustain, end);
    node.gain.linearRampToValueAtTime(0, end + release);
  }
  function slide(osc: OscillatorNode, at: number, hz: number, seconds: number) {
    osc.frequency.setValueAtTime(osc.frequency.value, at);
    osc.frequency.exponentialRampToValueAtTime(hz, at + seconds);
  }

  function pulse(at: number, end: number, { key, amp, bend }: Cue) {
    const hz = pitch(key - 36), start = pitch(key - 36 + bend);
    const low = gain(ctx, bottom), edge = gain(ctx, strings);
    const floor = tone(start, low, sub), octave = tone(start * 2, edge, grit);
    if (bend) {
      slide(floor, at, hz, .061);
      slide(octave, at, 2 * hz, .061);
    }
    gate(low, at, end - .044, .122 * amp, .009, .93, .044);
    gate(edge, at, end - .04, .148 * amp, .006, .61, .04);
    play(floor, at, end, low); play(octave, at, end, edge);
  }
  function scrape(at: number, end: number, { key, amp }: Cue) {
    const out = gain(ctx, strings), low = filter(ctx, out, 'lowpass', 780);
    const hz = pitch(key - 12), osc = tone(hz * 1.046, low, key ? string : mute);
    slide(osc, at, hz, .024);
    low.frequency.setValueAtTime(780, at);
    low.frequency.exponentialRampToValueAtTime(2380 + amp * 1940, at + .009);
    low.frequency.exponentialRampToValueAtTime(key ? 1190 : 632, end);
    gate(out, at, end, (key ? .224 : .19) * amp, .005, .26, .041);
    hit(at, 'pick', .23 * amp, key ? 1.07 : .83);
    play(osc, at, end + .042, out, low);
  }
  function sing(at: number, end: number, { part, key, amp, bend, ms }: Cue) {
    const soft = part === 'bow', soaring = part === 'soar', long = ms > 400;
    const out = gain(ctx, soft ? bow : voice), lip = filter(ctx, out, 'peaking', 1540, soft ? 2 : 4.8);
    const body = filter(ctx, lip, 'peaking', 588, soft ? 4 : 3);
    body.Q.value = 2.4; lip.Q.value = 3.1;
    body.frequency.setValueAtTime(soft ? 485 : 587, at);
    body.frequency.exponentialRampToValueAtTime(soft ? 984 : 876, at + .64 * (end - at));
    body.frequency.exponentialRampToValueAtTime(645, end);
    lip.frequency.setValueAtTime(1530, at);
    lip.frequency.exponentialRampToValueAtTime(2420, at + .42 * (end - at));
    lip.frequency.exponentialRampToValueAtTime(1720, end);
    const wave = soft ? reed : soaring ? high : horn, hz = pitch(key);
    const first = tone(pitch(key + bend), body, wave), twin = gain(ctx, body, soft ? .47 : .31);
    const second = tone(pitch(key + bend), twin, wave);
    second.detune.value = key === 7 ? -6 : 8;
    const rise = soft ? .32 : long ? .107 : ms < 100 ? .009 : .031;
    const release = soft ? .74 : long ? .43 : ms < 100 ? .037 : .093;
    const volume = soft ? .119 : soaring ? .21 : .166;
    gate(out, at, end, volume * amp, rise, long ? .83 : .72, release);
    const until = end + release + .001;
    if (bend) {
      slide(first, at, hz, rise * 1.4);
      slide(second, at, hz, rise * 1.8);
    }
    if (long) {
      const depth = ctx.createGain(), vibrato = tone(soft ? 5.53 : 5.42, depth);
      depth.gain.setValueAtTime(0, at);
      depth.gain.linearRampToValueAtTime(soft ? 5 : 14, at + .36);
      depth.connect(first.detune); depth.connect(second.detune);
      play(vibrato, at, until, depth);
    }
    play(first, at, until);
    play(second, at, until, twin, body, lip, out);
  }
  function windUp(at: number, end: number, amp: number, rise: boolean) {
    const source = ctx.createBufferSource(), out = gain(ctx, air), band = filter(ctx, out, 'bandpass', rise ? 1480 : 6750);
    source.buffer = wind;
    source.playbackRate.value = rise ? 1 : .69;
    band.Q.value = rise ? 1.4 : 2.25;
    band.frequency.setValueAtTime(rise ? 1480 : 6750, at);
    band.frequency.exponentialRampToValueAtTime(rise ? 6230 : 8040, end);
    gate(out, at, end - .06, amp * (rise ? .149 : .068), (end - at) * (rise ? .93 : .61), rise ? .89 : .08, .06);
    source.connect(band);
    play(source, at, end, out, band);
  }
  function sound(at: number, end: number, cue: Cue) {
    const { part, key, amp, ms } = cue;
    if (part === 'bass') pulse(at, end, cue);
    else if (part === 'stroke') scrape(at, end, cue);
    else if (part === 'bow' || part === 'call' || part === 'soar') sing(at, end, cue);
    else if (part === 'rise' || part === 'wash') windUp(at, end, amp, part === 'rise');
    else {
      if (part === 'kick') {
        bottom.gain.setValueAtTime(1, at);
        bottom.gain.linearRampToValueAtTime(.72, at + .004);
        bottom.gain.linearRampToValueAtTime(1, at + .11);
      }
      hit(at, part, weight[part] * amp, key, ms ? end : undefined);
    }
  }

  const offline = 'startRendering' in ctx;
  const origin = Math.ceil((Math.max(time, ctx.currentTime) + (offline ? 0 : .025)) * rate);
  const when = (tick: number) => (origin + Math.round(tick * rate / 1000)) / rate;
  let next = 0, turn = 0, stopped = false, timer: ReturnType<typeof setInterval> | undefined;
  function pump() {
    if (stopped) return;
    const now = ctx.currentTime, earliest = offline ? 0 : now + .004;
    const horizon = offline ? (ctx as OfflineAudioContext).length / rate : now + .15;
    const current = Math.floor((earliest - origin / rate) * 1000 / loop);
    if (current > turn) { turn = current; next = 0; }
    for (;;) {
      const cue = score[next], tick = turn * loop + cue.tick, at = when(tick);
      if (at >= horizon) break;
      if (at >= earliest) sound(at, when(tick + cue.ms), cue);
      if (++next === score.length) { next = 0; turn++; }
    }
  }
  function close() {
    stopped = true; clearInterval(timer);
    ctx.removeEventListener('statechange', state);
    ctx.removeEventListener('complete', close);
    for (const osc of running) { osc.onended = null; osc.stop(); osc.disconnect(); }
    for (const [voice, release] of voices) { voice.stop(); release(); }
    for (const node of shared) node.disconnect();
  }
  function state() {
    clearInterval(timer);
    if (ctx.state === 'closed' || stopped) { close(); return; }
    if (ctx.state === 'running') { pump(); timer = setInterval(pump, 25); }
  }
  for (const osc of running) osc.start(origin / rate);
  if (offline) {
    ctx.addEventListener('complete', close);
    pump();
  } else {
    ctx.addEventListener('statechange', state);
    state();
  }
  function stop(now = ctx.currentTime) {
    if (stopped) return;
    stopped = true; clearInterval(timer);
    level(output.gain, 0, now, .016);
    if (!offline && (now <= origin / rate || ctx.state !== 'running')) { close(); return; }
    running[0].onended = close;
    running[0].stop(now + .14);
  }
  return { gain: output, stop };
}
