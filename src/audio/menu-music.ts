/** The title tune. The bar numbers here start at zero. */
import { Rng } from '../shared/rng';
import { clamp, filter, gain, level } from './nodes';

export const MENU_TICK = 60 / 134 / 4, MENU_BARS = 48;
const tau = Math.PI * 2, D = 440 * 2 ** (-31 / 12);
const pitch = (steps: number) => D * 2 ** (steps / 12);

/** A resonator for the drum skins, wires and metal. Keep the noise power as the band narrows. */
function band(rate: number, hz: number, q: number) {
  const w = tau * Math.min(hz / rate, .45), a = Math.sin(w) / (2 * q);
  const k = Math.sqrt(a / (1 + a)), b = 2 * Math.cos(w) / (1 + a), c = (1 - a) / (1 + a);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x: number) => {
    const y = k * (x - x2) + b * y1 - c * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y;
  };
}

/** Make the kit once on the sound card that will play it. No decoded files. */
function makeKit(ctx: BaseAudioContext) {
  const rate = ctx.sampleRate, rng = new Rng(0x42c61), noise = () => rng.next() * 2 - 1;
  function sample(seconds: number, sound: (t: number, x: number) => number) {
    const buffer = ctx.createBuffer(1, Math.ceil(seconds * rate), rate), data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      data[i] = sound(t, noise()) * Math.min(1, t * 2400, (seconds - t) * 200);
    }
    return buffer;
  }
  const tip = band(rate, 3150, .9);
  const kick = sample(.19, (t, x) => {
    // Integrate the pitch drop so that it slows down to 52 Hz without undershooting.
    const phase = tau * (52 * t + 2.84 * (1 - Math.exp(-52 * t)) + .14 * (1 - Math.exp(-810 * t)));
    const skin = Math.sin(phase) + .21 * Math.sin(phase * 2) * Math.exp(-30 * t);
    const swell = (t - .066) / .042, body = .8 + .52 * Math.exp(-swell * swell);
    return Math.tanh(1.8 * skin + .59 * tip(x) * Math.exp(-275 * t)) * body * Math.exp(-t * (2 + 83 * t));
  });
  const crack = band(rate, 2140, 1.5), wire = band(rate, 5610, 2.2), bark = band(rate, 960, 1);
  const snare = sample(.21, (t, x) => {
    const shell = Math.sin(tau * (188 * t + .89 * (1 - Math.exp(-134 * t)))) + .45 * Math.sin(tau * 388 * t);
    const clap = t < .027 ? Math.exp(-145 * (t % .009)) : .96 * Math.exp(-24 * (t - .027));
    return Math.tanh(1.4 * shell * Math.exp(-31 * t) + (.82 * crack(x) + .86 * wire(x) + .55 * bark(x)) * clap);
  });
  const rasp = band(rate, 1330, 1.8);
  const cut = sample(.115, (t, x) => {
    const sweep = tau * (527 * t + 1.85 * (1 - Math.exp(-85 * t)));
    return Math.tanh((Math.sin(sweep + 1.1 * Math.sin(1.64 * sweep)) + 1.3 * rasp(x)) * 1.4 * Math.exp(-36 * t));
  });
  const air = band(rate, 9450, 1.2), metal = [5810, 6727, 7483].map(hz => band(rate, hz, 48));
  function hat(open: boolean) {
    return sample(open ? .32 : .084, (t, x) => {
      const ring = metal[0](x) + metal[1](x) + metal[2](x);
      return (.30 * air(x) + .114 * ring) * (1 + .44 * Math.exp(-205 * t)) * Math.exp(-(open ? 8.5 : 54) * t);
    });
  }
  const room = ctx.createBuffer(2, Math.ceil(.78 * rate), rate);
  for (let side = 0; side < 2; side++) {
    const data = room.getChannelData(side);
    let soft = 0;
    for (let i = Math.round(.014 * rate); i < data.length; i++) {
      soft += .65 * (noise() - soft);
      data[i] = soft * Math.exp(-9 * i / rate) * Math.sqrt(120 / rate);
    }
    data[Math.round((.022 + .009 * side) * rate)] += .29;
    data[Math.round((.052 - .012 * side) * rate)] -= .22;
  }
  function wave(partial: (n: number) => number) {
    const harmonics = Float32Array.from({ length: 65 }, (_, n) => n ? partial(n) : 0);
    return ctx.createPeriodicWave(new Float32Array(harmonics.length), harmonics);
  }
  const sub = wave(n => [0, 1, .47, -.5, .36, -.18][n] ?? 0);
  // A narrow pulse against a saw. Leave the first two partials mostly to the sub.
  const buzz = wave(n => n === 1 ? .14 : n === 2 ? .36 : n === 3 ? .4 : (1 - .56 * Math.cos(2.17 * n)) / n ** .74);
  const silk = wave(n => (n % 2 ? 1 : -.63) / n ** 1.32);
  return { kick, snare, cut, tick: hat(false), open: hat(true), wind: sample(1.9, (_, x) => x), room, sub, buzz, silk };
}
type Kit = ReturnType<typeof makeKit>;
const kits = new WeakMap<BaseAudioContext, Kit>();

/** One row per bar. Time in sixteenths, pitch in semitones above D4. */
type Note = [step: number, note: number, length: number, slideFrom?: number, echo?: number];
// Jump a fifth, then two quick pairs down. The last D comes a sixteenth early.
const hook: Note[][] = [
  [[2, 0, .8], [5, 7, 2.8, 3], [9, 5, .7], [10, 3, 1.4], [14, 2, .6], [15, 0, 3.7, 2, .63]],
  [[7, -2, .7], [8, 0, 1.4], [11, -5, 2.2, -2, .8]],
  [[2, 0, .8], [5, 7, 2.8, 4], [9, 5, .7], [10, 4, 1.5], [14, 7, 1.1]],
  [[1, 9, 1.7, 7], [4, 7, .7], [6, 2, 1.5], [9, 0, 3.7, 2, .86]],
];
// At the top of the last climb, strike D cleanly and save the slide for the fifth.
const peak: Note[] = [[2, 12, .92], [5, 19, 2.9, 15], [9, 17, .63], [10, 15, 1.6], [14, 14, .6], [15, 12, 2.6, 14, .48]];
const reply: Note[][] = [
  [[3, -5, 1.1], [6, 0, .9], [10, -2, 2.2, 0, .8]],
  [[2, -5, 1.2], [5, -2, .8], [7, 0, 2.5, -2], [13, 3, 1.7, 0, .5]],
  [[3, -5, 1.1], [6, 0, .8], [9, 2, .8], [10, 4, 1.8, 2, .6]],
  [[1, 7, .7], [3, 4, .8], [6, 0, 2.5, 4, .9]],
];
const lift: Note[][] = [
  [[2, 12, 4.6, 7], [9, 10, 1.2], [11, 7, 3.7, 10, .48]],
  [[3, 5, 1.1], [6, 3, 2.2], [10, 2, 4.4, 3, .8]],
  [[2, 12, 4.6, 7], [9, 9, 1.2], [11, 7, 2.5, 9], [14, 4, 1.2]],
  [[1, 2, 1.8], [5, 7, .9], [7, 0, 4.5, 7, .85]],
];
// On the pedal, x is a bite, X an accent, - holds the gate open and u and d slide.
const riff = [
  'x-..X-x.x-.X-.u.', 'x-.X-.x.X-.x.xx-', 'x-..X-x.x-.X-.u.', 'x.X-x..dX--.x.x.',
  'x-.X..x-X.x..X-.', 'x-.X-.d.x..Xx.u.', 'X..x-.X.x-..X.x.', 'x..X-.u.X-x.x.d.',
];
// Hat 4 rings on until the next tick. The fills replace the cuts in the second half of a bar.
const hats = ['214.2131214.2131', '2.31214.21312.4.', '214.3121234.2131', '21314.212.3214.2'];
const rolls = ['..12..3.', '...1.231', '.2.1..3.', '.1.2.123'];
const breaks = [
  '...2..1..3.1..2.', '.1.2...3..2..1.3', '...3..2..2.3...1', '.2...1.3..2..32.',
  '.2...31...2..3..', '..13...2.3.2...1', '.2...2.1..3...12', '...2.13...2..31.',
];
const chords = [
  [-5, 0, 7, 12, 15], [-2, 3, 7, 14, 19], [-5, 0, 4, 12, 16], [-5, 2, 7, 14, 19],
];

// How far the filter opens in each bar, before the faster movement of the accents.
const openness = [
  .04, .14, .23, .47,  .59, .44, .64, .81,  .68, .57, .74, .86,  .54, .65, .84, .96,
  .47, .28, .62, .41,  .52, .68, .76, .31,  .19, .11, .23, .31,  .38, .51, .68, .98,
  .87, .83, .64, .96,  .79, .72, .81, .95,  .71, .85, .94, .99,  .81, .59, .38, .12,
];

export function menuMusic(ctx: BaseAudioContext, to: AudioNode, time = ctx.currentTime) {
  let kit = kits.get(ctx);
  if (!kit) kits.set(ctx, kit = makeKit(ctx));
  const { kick, snare, cut, tick, open, wind, room, sub, buzz, silk } = kit;
  const top = ctx.sampleRate * .46;
  const shared: AudioNode[] = [], voices = new Map<AudioScheduledSourceNode, () => void>();
  function keep<T extends AudioNode>(n: T): T { shared.push(n); return n; }
  function pan(dest: AudioNode, side: number) {
    const node = ctx.createStereoPanner();
    node.pan.value = side; node.connect(dest);
    return node;
  }
  function drive(dest: AudioNode, amount: number, ceiling: number) {
    const node = keep(ctx.createWaveShaper());
    node.curve = Float32Array.from({ length: 2049 }, (_, i) => ceiling * Math.tanh(amount * (i / 1024 - 1)));
    node.oversample = '2x'; node.connect(dest);
    return node;
  }
  const output = keep(gain(ctx, to)), lowCut = keep(filter(ctx, output, 'highpass', 21));
  lowCut.Q.value = -3;
  const mix = keep(gain(ctx, drive(lowCut, 1.75, .755), .68));
  const bite = keep(filter(ctx, drive(mix, 3.7, .184), 'highpass', 143));
  const pads = keep(filter(ctx, mix, 'highpass', 224));
  const lead = keep(filter(ctx, mix, 'highpass', 182));
  const drums = keep(gain(ctx, mix, 1));
  const verb = keep(ctx.createConvolver());
  verb.normalize = false; verb.buffer = room;
  verb.connect(keep(filter(ctx, mix, 'highpass', 365)));
  drums.connect(keep(gain(ctx, verb, .128)));
  lead.connect(keep(gain(ctx, verb, .15)));
  pads.connect(keep(gain(ctx, verb, .2)));
  bite.connect(keep(gain(ctx, verb, .043)));
  // Two throws, each darker and on the opposite side. Both run through the turn of the loop.
  const echo = keep(ctx.createGain());
  for (const [steps, side, power] of [[3, -.63, .48], [6, .68, .27]]) {
    const delay = keep(ctx.createDelay());
    delay.delayTime.value = MENU_TICK * steps;
    echo.connect(delay);
    const tap = keep(gain(ctx, keep(pan(mix, side)), power));
    delay.connect(keep(filter(ctx, keep(filter(ctx, tap, 'highpass', 360)), 'lowpass', 11000 / steps)));
    tap.connect(keep(gain(ctx, verb, .33)));
  }

  function play(source: AudioScheduledSourceNode, at: number, duration: number, ...parts: AudioNode[]) {
    const release = () => {
      voices.delete(source); source.onended = null; source.disconnect();
      for (const node of parts) node.disconnect();
    };
    source.onended = release;
    voices.set(source, release);
    source.start(at); source.stop(at + duration);
  }
  function hit(at: number, buffer: AudioBuffer, amp: number, rate = 1, side = 0, choke = 1) {
    const source = ctx.createBufferSource(), seconds = Math.min(buffer.duration / rate, choke);
    const stereo = side && pan(drums, side), out = gain(ctx, stereo || drums, amp);
    source.buffer = buffer; source.playbackRate.value = rate;
    source.connect(out);
    if (seconds === choke) {
      out.gain.setValueAtTime(amp, at + seconds - .008);
      out.gain.linearRampToValueAtTime(0, at + seconds);
    }
    if (stereo) play(source, at, seconds, out, stereo);
    else play(source, at, seconds, out);
  }
  function sweep(at: number, steps: number, rise: boolean, volume: number) {
    const seconds = MENU_TICK * steps;
    for (const side of [-1, 1]) {
      const source = ctx.createBufferSource(), stereo = pan(drums, .48 * side), out = gain(ctx, stereo);
      const start = rise ? 460 : Math.min(9400, top);
      const noise = filter(ctx, out, 'bandpass', start);
      source.buffer = wind; source.playbackRate.value = 1 + .04 * side;
      noise.Q.value = rise ? 1.8 : .72;
      noise.frequency.setValueAtTime(start, at);
      noise.frequency.exponentialRampToValueAtTime(rise ? Math.min(10800, top) : 1300, at + seconds);
      out.gain.setValueAtTime(0, at);
      out.gain.linearRampToValueAtTime(volume, at + (rise ? seconds - .035 : .018));
      out.gain.linearRampToValueAtTime(0, at + seconds);
      source.connect(noise);
      play(source, at, seconds, noise, out, stereo);
    }
  }

  const anchor = keep(ctx.createOscillator()), bottom = keep(gain(ctx, mix));
  // A tenth of a cent sharp puts a whole number of waves in the loop. The sub meets
  // the kick at the same phase each time without restarting an oscillator at the join.
  const cycle = MENU_BARS * 16 * MENU_TICK;
  anchor.setPeriodicWave(sub); anchor.frequency.value = Math.round(D * cycle) / cycle; anchor.connect(bottom);
  function pedal(at: number, amp: number, kick: boolean) {
    const env = bottom.gain;
    env.setValueAtTime(0, at);
    env.linearRampToValueAtTime(amp * (kick ? .43 : .91), at + .012);
    env.linearRampToValueAtTime(amp, at + (kick ? .134 : .053));
    env.linearRampToValueAtTime(amp * .93, at + MENU_TICK * 3.77);
    env.linearRampToValueAtTime(0, at + MENU_TICK * 4 - .002);
  }
  function acid(at: number, steps: number, accent: number, slide: number, colour: number) {
    const seconds = steps * MENU_TICK - .012;
    const osc = ctx.createOscillator(), out = gain(ctx, bite), low = filter(ctx, out, 'lowpass', 240);
    const vowel = filter(ctx, low, 'peaking', 420, 7);
    // Set the pitch before scheduling slides. A note partway through a render block
    // can otherwise start its first few samples at the oscillator's default pitch.
    osc.setPeriodicWave(buzz); osc.frequency.value = D;
    if (slide) {
      osc.frequency.setValueAtTime(D, at);
      osc.frequency.exponentialRampToValueAtTime(pitch(slide), at + .067);
    }
    const peak = (360 + colour * 1310) * accent;
    vowel.Q.value = 2.2;
    vowel.frequency.setValueAtTime(peak * .68 + 250, at);
    vowel.frequency.exponentialRampToValueAtTime(285 + 400 * colour, at + seconds);
    low.Q.value = 8.7 + 3 * colour;
    low.frequency.setValueAtTime(246, at);
    low.frequency.exponentialRampToValueAtTime(peak, at + .016);
    low.frequency.exponentialRampToValueAtTime(214 + 215 * colour, at + seconds);
    out.gain.setValueAtTime(0, at);
    out.gain.linearRampToValueAtTime(.83 * accent, at + .006);
    out.gain.linearRampToValueAtTime(.57 * accent, at + seconds - .021);
    out.gain.linearRampToValueAtTime(0, at + seconds + .016);
    osc.connect(vowel);
    play(osc, at, seconds + .018, vowel, low, out);
  }

  function stab(at: number, [, note, steps, from, send = .09]: Note, amp: number, bright: number, answer: boolean) {
    const end = at + steps * MENU_TICK;
    const stereo = pan(lead, answer ? .19 : -.07), out = gain(ctx, stereo);
    const tone = filter(ctx, out, 'lowpass', 500), throwTo = gain(ctx, echo, send);
    out.connect(throwTo);
    tone.Q.value = answer ? 11 : 6;
    tone.frequency.setValueAtTime(580, at);
    tone.frequency.exponentialRampToValueAtTime(Math.min(top, 880 + bright * (answer ? 2020 : 3880)), at + .013);
    tone.frequency.exponentialRampToValueAtTime(470 + bright * 560, end);
    out.gain.setValueAtTime(0, at);
    out.gain.linearRampToValueAtTime(amp, at + .005);
    out.gain.linearRampToValueAtTime(.63 * amp, end - .018);
    out.gain.exponentialRampToValueAtTime(.0001, end + .074);
    for (const sign of [-1, 1]) {
      const osc = ctx.createOscillator();
      osc.type = sign > 0 && answer ? 'square' : 'sawtooth';
      osc.detune.value = sign * (answer ? 3 : 8);
      osc.frequency.value = pitch(24 + (from ?? note + .67));
      osc.frequency.setValueAtTime(osc.frequency.value, at);
      osc.frequency.exponentialRampToValueAtTime(pitch(24 + note), at + (from === undefined ? .016 : .059));
      osc.connect(tone);
      if (sign < 0) play(osc, at, end - at + .08);
      else play(osc, at, end - at + .08, tone, out, stereo, throwTo);
    }
  }

  function chord(at: number, which: number, bars: number, amp: number) {
    const hold = bars * 16 * MENU_TICK;
    for (const [i, note] of chords[which].entries()) for (const sign of [-1, 1]) {
      const stereo = pan(pads, sign * (i < 2 ? .135 : .49)), out = gain(ctx, stereo);
      const osc = ctx.createOscillator(), soft = filter(ctx, out, 'lowpass', 1100);
      osc.setPeriodicWave(silk); osc.frequency.value = pitch(24 + note);
      osc.detune.value = sign * (3 + i);
      osc.detune.setValueAtTime(osc.detune.value, at);
      osc.detune.linearRampToValueAtTime(sign * (9 - i), at + hold * .68);
      osc.detune.linearRampToValueAtTime(sign * 2, at + hold + .4);
      soft.frequency.setValueAtTime(980, at);
      soft.frequency.exponentialRampToValueAtTime(2460 + 200 * sign, at + hold * .56);
      soft.frequency.exponentialRampToValueAtTime(1250, at + hold);
      out.gain.setValueAtTime(0, at);
      out.gain.linearRampToValueAtTime(amp * (i < 2 ? 1.42 : .84), at + .19 + .032 * i);
      out.gain.linearRampToValueAtTime(amp * .84, at + hold - .12);
      out.gain.linearRampToValueAtTime(0, at + hold + .44);
      osc.connect(soft);
      play(osc, at, hold + .45, soft, out, stereo);
    }
  }

  function step(at: number, bar: number, s: number) {
    const line = bar % 4, offbeat = s % 4, turn = bar === MENU_BARS - 1, lean = bar >= 16 && bar < 24;
    const air = bar >= 24 && bar < 32, full = bar >= 32 && bar < 46;
    const fill = line === 3 && !turn;
    const cutOut = (bar === 23 || bar === 31) && s >= 14;
    const colour = clamp(openness[bar] + .08 * Math.sin(tau * (s / 16 + bar / 4)));
    const bassDrum = !air && !(fill && s === 12 && bar !== 7) && !(turn && s >= 8);
    if (!offbeat) {
      if (bassDrum) hit(at, kick, (bar < 2 ? .17 : .321) * (s === 8 ? 1.03 : 1));
      pedal(at, air ? .126 : bar < 2 || turn ? .098 : .145, bassDrum);
    }
    const pattern = riff[lean || bar >= 40 && bar < 44 ? line + 4 : line];
    const key = pattern[s];
    if (!cutOut && key !== '.' && key !== '-') {
      const steps = pattern[s + 1] === '-' ? pattern[s + 2] === '-' ? 3 : 2 : 1;
      const slide = key === 'u' ? (line === 2 ? 12 : 7) : key === 'd' ? -2 : 0;
      acid(at, steps, key === 'X' ? 1.35 : offbeat ? 1 : .86, slide, colour);
    }
    if (!cutOut && bar >= 2 && (!air || bar >= 28) && !turn) {
      const buildup = air ? (bar - 28 + s / 16) / 4 : 1;
      const weight = (bar < 4 ? .64 : bar === 46 ? .83 : 1) * buildup;
      const h = Number(hats[line][s]) || 0;
      if (h && (bar !== 2 || s % 2 === 0)) {
        const loud = [0, .114, .2, .296, .34][h] * weight * (lean ? 1.15 : full ? 1.11 : 1);
        const rate = .96 + (s * 7 % 5) * .023;
        hit(at, h === 4 ? open : tick, loud, rate, offbeat === 1 ? -.32 : .19, 2 * MENU_TICK);
      }
      if (s === 4 || s === 12) hit(at, snare, .255 * weight, s === 4 ? 1 : .984);
      if (fill && s >= 8) {
        const roll = Number(rolls[Math.floor(bar / 4) % 4][s - 8]);
        if (roll) hit(at, s % 3 ? snare : cut, .067 * roll, .93 + .049 * (s - 10), s % 2 ? -.18 : .22);
      } else {
        const chop = Number(breaks[lean ? line + 4 : line][s]);
        const ghost = s === 7 || s === 13 || s === 15;
        if (chop) hit(at, ghost ? snare : cut, .053 * chop * weight, ghost ? 1.22 : .91 + (s % 3) * .19, s < 8 ? -.27 : .24);
      }
      if (bar === 30 && !offbeat) hit(at, cut, .14, .61 + s * .046);
    }
    if (!s) {
      if (air && line % 2 === 0) chord(at, (bar - 24) / 2, 2, .061);
      if (full || bar >= 8 && bar < 12) chord(at, line, 1, full ? .035 : .024);
      if (bar === 4 || bar === 12 || bar === 36 || bar === 44) sweep(at, 8, false, .073);
      if (bar === 32 || bar === 33) sweep(at, 16, false, bar === 32 ? .216 : .146);
      if (bar >= 24 && bar < 28) sweep(at, 16, line % 2 === 1, line ? .049 : .079);
    }
    if (s === 8 && (bar === 3 || bar === 15 || bar === 23 || bar === 35 || bar === 43)) sweep(at, 8, true, .116);
    if (bar === 0 && s === 10 || bar === 1 && (s === 6 || s === 14)) hit(at, open, .041, .91, .17);
    if (bar >= 24 && bar < 28 && (s === 6 || s === 14)) hit(at, open, .128, .97 + line * .019, s === 6 ? -.31 : .26);
    if (!s && bar === 31) sweep(at, 14, true, .24);
    if (turn && s === 14) stab(at, [14, 2, 2.3, 0, .63], .062, .08, true);
    if (turn || cutOut || bar >= 24 && bar < 28) return;
    const phrase = lean || bar >= 12 && bar < 16 || bar < 2 || bar === 46 ? reply
      : bar >= 28 && bar < 36 || bar >= 40 && bar < 44 ? lift : hook;
    if (bar >= 20 && bar < 24 && line % 2 || air && s < 8) return;
    const notes = bar === 40 ? peak : phrase[line];
    for (const note of notes) if (s === note[0]) {
      const amp = phrase === reply ? .094 : .126;
      stab(at, note, amp * (bar < 2 || air ? .71 : 1), colour, phrase === reply);
    }
  }

  // The scheduler wakes up early. Only the audio clock decides when a note is heard.
  const offline = 'startRendering' in ctx;
  const epoch = Math.max(time, ctx.currentTime) + (offline ? 0 : .025);
  let next = 0, timer: ReturnType<typeof setInterval> | undefined, stopped = false;
  function pump() {
    const now = ctx.currentTime;
    const end = offline ? (ctx as OfflineAudioContext).length / ctx.sampleRate : now + .2;
    // After a stalled tab, skip missed attacks rather than pile them up on the first beat back.
    if (!offline) next = Math.max(next, Math.ceil((now + .006 - epoch) / MENU_TICK));
    for (; epoch + next * MENU_TICK < end; next++) {
      step(epoch + next * MENU_TICK, Math.floor(next / 16) % MENU_BARS, next % 16);
    }
  }
  function close() {
    clearInterval(timer);
    ctx.removeEventListener('statechange', state);
    ctx.removeEventListener('complete', close);
    anchor.onended = null;
    for (const [voice, release] of voices) { voice.stop(); release(); }
    for (const node of shared) node.disconnect();
  }
  function state() {
    clearInterval(timer);
    if (ctx.state === 'closed' || stopped) { close(); return; }
    if (ctx.state === 'running') { pump(); timer = setInterval(pump, 28); }
  }
  anchor.start(epoch);
  level(output.gain, .9, epoch, .026);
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
    level(output.gain, 0, now, .026);
    // Let the audio clock retire the sends too, even if the tab's timers have gone to sleep.
    anchor.onended = close;
    if (!offline && (now <= epoch || ctx.state !== 'running')) { anchor.stop(); close(); }
    else anchor.stop(now + .22);
  }
  return { gain: output, stop };
}
