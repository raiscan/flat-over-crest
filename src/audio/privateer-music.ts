/** The map, the service park and the mantelpiece. Bars count from zero. */
import { Rng } from '../shared/rng';
import { filter, gain, level } from './nodes';

export const PRIVATEER_TICK = 60 / 79.861 / 4, PRIVATEER_BARS = 32;
const ticks = 120, loop = PRIVATEER_BARS * 16 * ticks, tau = 2 * Math.PI;
export const privateerLoopFrames = (rate: number) => Math.round(rate * PRIVATEER_TICK * PRIVATEER_BARS * 16);
const pitch = (n: number) => 440 * 2 ** ((n - 10) / 12); // B3

/** A band of noise whose power stays put as the band narrows. */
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

function makeKit(ctx: BaseAudioContext) {
  const rate = ctx.sampleRate, rng = new Rng(0x71dec), noise = () => rng.next() * 2 - 1;
  function sample(seconds: number, sound: (t: number, x: number) => number) {
    const buffer = ctx.createBuffer(1, Math.ceil(seconds * rate), rate), data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      data[i] = sound(t, noise()) * Math.min(1, t * 850, (seconds - t) * 140);
    }
    return buffer;
  }
  const knock = band(rate, 608, 1.7);
  const kick = sample(.196, (t, x) => {
    // Integrating the pitch fall leaves the last few waves just above the bass.
    const skin = Math.sin(tau * (74 * t + 1.83 * (1 - Math.exp(-47 * t))));
    return 1.48 * skin * (1 - Math.exp(-128 * t)) * Math.exp(-t * (12 + 96 * t))
      + (.16 * knock(x) + .13 * Math.sin(tau * 371 * t)) * Math.exp(-154 * t);
  });
  const rim = band(rate, 3860, 1.65), paper = band(rate, 1840, 1.24), edge = band(rate, 5210, 2.2);
  const snap = sample(.163, (t, x) => {
    const shell = .9 * Math.sin(tau * 494 * t) * Math.exp(-84 * t) + .48 * Math.sin(tau * 241 * t) * Math.exp(-35 * t);
    const wire = .56 * rim(x) + .32 * paper(x) + .24 * edge(x);
    return Math.tanh(shell + wire * (1 - Math.exp(-540 * t)) * Math.exp(-27 * t));
  });
  const tap = sample(.256, t => {
    const wood = Math.sin(tau * 247 * t) + .28 * Math.sin(tau * 438 * t) + .16 * Math.sin(tau * 627 * t);
    return wood * (1 - Math.exp(-195 * t)) * Math.exp(-12.6 * t);
  });
  function grains(brush: boolean) {
    const a = band(rate, brush ? 6400 : 3890, 4), b = band(rate, brush ? 7910 : 4960, 6);
    const c = band(rate, brush ? 8420 : 6510, 3);
    return sample(brush ? .197 : .107, (t, x) => {
      const grain = .49 * a(x) + .29 * b(x) + .34 * c(x);
      if (!brush) return grain * Math.exp(-32 * t);
      const second = Math.max(0, t - .046);
      return grain * ((1 - Math.exp(-157 * t)) * Math.exp(-21 * t)
        + .32 * (1 - Math.exp(-127 * second)) * Math.exp(-27 * second));
    });
  }
  const samples = { kick, snap, tap, tick: grains(false), tip: grains(false), brush: grains(true), sweep: grains(true) };
  function space(seconds: number, start: number) {
    const room = ctx.createBuffer(2, Math.ceil(rate * seconds), rate);
    for (let side = 0; side < 2; side++) {
      const data = room.getChannelData(side);
      for (let i = Math.ceil(start * rate); i < data.length; i++) {
        const t = i / rate - start;
        data[i] = noise() * Math.min(1, t * 170) * Math.exp(-6.91 * t / seconds) * Math.sqrt(43 / (rate * seconds));
      }
      data[Math.round((start + .007 + side * .009) * rate)] += .36;
      data[Math.round((start + .042 - side * .011) * rate)] -= .23;
    }
    return room;
  }
  function wave(...weights: number[]) {
    return ctx.createPeriodicWave(new Float32Array(weights.length + 1), Float32Array.of(0, ...weights));
  }
  const bass = wave(1, .55, .47, .185, .17, .09, .053, .036);
  const pedal = wave(1, .59, .29, .16, .13, .095);
  const key = wave(1, .114, .048, .029, .011, .008), high = wave(1, .038, .019, .006, .004);
  const pale = wave(1, .081, .046, .022, .009, .006), full = wave(1, .48, .26, .119, .066, .046, .027, .018);
  const strings = wave(1, .36, .15, .084, .048, .034, .025, .018, .012, .01);
  return { samples, room: space(.47, .009), hall: space(2.04, .023), bass, pedal, key, high, pale, full, strings };
}
type Kit = ReturnType<typeof makeKit>;
const kits = new WeakMap<BaseAudioContext, Kit>();

// Sixteenth, pitch above B3 (B1 for the bass), gate in sixteenths, weight, optional bend.
type Note = [step: number, note: number, gate: number, touch?: number, from?: number];
const bassLine: Note[][] = [
  [[0, 0, 4.1], [5, 7, .85, .83], [7, 0, 3.7], [12, 12, .88, .74], [14, -2, 1.26, .87]],
  [[0, -2, 2.63], [4, 5, 1.18, .84], [6, 7, 2.97], [10, 5, .96, .81], [12, 0, 3.26]],
  [[0, 0, 3.6], [5, 3, 1.21, .83], [7, 0, 4.17], [12, 7, 1.16, .89], [14, 5, 1.25, .84]],
  [[0, 5, 2.84], [4, 0, 1.25, .9], [6, 5, 3.18], [10, 7, .89, .82], [12, 0, 3.16, .96, -2]],
  [[0, 0, 4.14], [5, 7, .74, .81], [7, 12, 2.64, .8], [11, 10, 1.28, .81], [13, 7, 2.36, .94]],
  [[0, 7, 2.41], [4, 0, 1.3, .86], [6, 5, 3.61], [11, 7, .85, .82], [13, -2, 2.35]],
  [[0, 5, 3.5], [5, 7, 1.18, .84], [7, 0, 4.27], [12, 5, 1.21], [14, 7, 1.25, .83]],
  [[0, -2, 2.75], [4, 5, 1.15, .8], [6, 7, 3.36], [11, 0, 3.88, .97, -2]],
];
// Hold F sharp while the middle of the chord moves between D and C sharp.
// The G sharp in the E chords gives away the raised sixth.
const chords = [
  [-5, -2, 3, 7], [-7, -2, 2, 7], [-5, 0, 3, 10], [-7, -3, 2, 7],
  [-5, -2, 2, 5], [-7, 0, 3, 9], [-2, 2, 5, 12], [-5, 0, 5, 10],
  [-2, 3, 7, 14], [-3, 0, 5, 14], [-5, 2, 7, 10], [-7, -2, 3, 7],
];
const changes = [0, 1, 2, 3, 0, 4, 5, 7, 0, 1, 6, 3, 8, 6, 9, 7,
  2, 11, 5, 3, 8, 10, 6, 3, 0, 1, 2, 3, 0, 4, 5, 7];
const lines = [0, 1, 2, 3, 4, 5, 6, 7, 0, 1, 7, 3, 4, 7, 6, 7,
  0, 0, 0, 0, 4, 5, 7, 3, 0, 1, 2, 3, 0, 5, 6, 7];

const question: Note[] = [[2, 12, 1.46], [5, 19, 2.65], [9, 17, .66, .78], [10, 15, 2.59]];
const answer: Note[] = [[2, 0, 1.9], [5, 7, 2.95, 1, 5], [9, 5, .72, .78],
  [10, 3, 2.9, .98, 5], [14, 2, .72, .83], [15, 0, 5.15, 1, 2]];
// Leave a bar for the last note to find its way back from the other side.
const phrases: [bar: number, voice: 'high' | 'pale' | 'full', touch: number, notes: Note[]][] = [
  [2, 'pale', .69, question],
  [4, 'high', .85, [[7, 14, 2.9], [11, 10, 1.22], [13, 7, 4.7]]],
  [5, 'high', .8, [[9, 5, 1.14], [11, 7, .8], [12, 10, 1.54], [14, 14, 3.23]]],
  [7, 'high', .77, [[3, 12, 2.7], [7, 10, 1.63], [10, 5, 3.11]]],
  [8, 'pale', .96, question],
  [10, 'high', 1, [[1, 17, 1.53], [4, 14, 3.28], [9, 12, .91], [11, 7, 2.5]]],
  [11, 'high', .89, [[6, 9, 1.74], [8, 14, 1.02], [9, 17, 2.47]]],
  [12, 'pale', .92, [[3, 19, 2.9], [7, 22, 1.24], [10, 26, 3.2], [14, 24, 3.6]]],
  [14, 'pale', .86, [[1, 21, .91], [2, 24, .86], [4, 29, 1.27], [7, 26, 1.7], [10, 17, 3.5]]],
  [17, 'high', .73, [[6, 10, 1.7], [9, 12, 4.6]]],
  [19, 'high', .84, [[3, 14, 2.5], [8, 9, 3.85]]],
  [20, 'high', .92, [[5, 7, 1.24], [7, 10, 1.05], [9, 15, 3.88]]],
  [22, 'pale', .81, [[3, 17, .96], [4, 22, .91], [6, 24, 1.54], [10, 19, 2.45], [13, 14, 2.1]]],
  [24, 'full', 1, answer],
  [26, 'full', 1, [[1, 10, 7.3, .98, 7], [10, 7, 1.31], [13, 3, 2.3, .94, 5]]],
  [27, 'full', .92, [[2, 5, 3.65], [7, 9, 1.8], [10, 7, .91, .82], [11, 2, 3.89, .92, 3]]],
  [29, 'high', .8, [[2, 10, 2.19], [7, 14, .96], [9, 12, 2.14], [12, 7, 3.1]]],
  [31, 'high', .68, [[7, 5, 2.86], [11, 10, 1.51], [14, 7, 4.2]]],
];

const kicks = ['3......2..2.....', '3.....2.....2..1', '3....1.2..2.....', '3.....2....2....'];
const hats = ['2.3.1..32.1.3.2.', '2.31..2.1.32..21', '3.2.1.312..12.3.', '1.3.2..12.3.21.2'];
const taps = ['...1.........2..', '.....1...2......', '..1......2.....1', '...1....2....1..'];
type Part = keyof Kit['samples'] | 'bass' | 'pedal' | 'key' | 'high' | 'pale' | 'full' | 'pad';
type Cue = { tick: number; part: Part; note: number; gate: number; amp: number; from?: number };

function arrange() {
  const cues: Cue[] = [];
  for (let bar = 0; bar < PRIVATEER_BARS; bar++) {
    const line = bar % 4, pause = bar >= 16 && bar < 20, close = bar >= 24 && bar < 28;
    const brush = bar >= 12 && bar < 16 || bar >= 20 && bar < 29;
    function put(s: number, part: Part, amp: number, note = 1, gate = 0, late = 0, from?: number) {
      cues.push({ tick: (bar * 16 + s) * ticks + late, part, amp, note, gate: Math.round(gate * ticks), from });
    }
    for (let s = 0; s < 16; s++) {
      if (bar === 15 && s >= 12) break;
      const k = Number(kicks[line][s]), h = Number(hats[line][s]), tap = Number(taps[line][s]);
      if (k && (!pause || !s)) put(s, 'kick', pause ? .68 : [0, .48, .78, 1][k], k === 1 ? 1.05 : 1);
      if ((s === 4 || s === 12) && (!pause || s === 12)) put(s, 'snap', pause ? .33 : s === 4 ? 1 : .91, s === 4 ? 1 : .979, 0, 6);
      if (tap && !pause && !close) put(s, 'tap', .41 * tap, line % 2 ? .984 : 1, 0, s % 2 ? 5 : -3);
      if (h && (!pause || s % 4 === 2)) {
        put(s, (s + line) % 3 ? 'tick' : 'tip', [0, .36, .69, 1][h] * (pause ? .36 : brush ? .47 : 1),
          .967 + (s * 3 + line) % 5 * .017, 0, s % 2 ? 5 : 1);
      }
      if (brush && !(s % 2)) put(s, s % 4 ? 'brush' : 'sweep', (s % 4 ? 1 : .62) * (bar === 28 ? .54 : 1),
        .968 + (s + line) % 3 * .025, 0, 2);
    }
    if (bar === 7 || bar === 23 || bar === 31) {
      put(13, 'snap', .26, .92, 0, 7);
      put(14, 'tap', .65, 1.13, 0, -3);
      if (bar === 23) put(15, 'snap', .38, 1.08, 0, 3);
    }
    if (pause) {
      put(0, 'pedal', .51, 0, line === 3 ? 10.4 : 15.38);
      if (line === 3) put(12, 'bass', .86, 7, 2.83);
    } else {
      for (const [s, note, gate, amp = 1, from] of bassLine[lines[bar]]) {
        if (bar === 15 && s > 9) continue;
        put(s, 'bass', amp, note, gate, s % 2 ? -3 : 0, from);
      }
    }

    const chord = chords[changes[bar]];
    // Play the E chords lightly, especially under the high run.
    const touch = close ? .72 : pause ? .51 : bar === 14 ? .64 : lines[bar] === 6 ? .89 : 1;
    const first = pause ? 0 : [0, 2, 0, 1][line], reply = [9, 10, 8, 11][line];
    for (const [i, note] of chord.entries()) {
      const weight = touch * [1, .92, .94, .84][i], ring = i === 3 && (line === 0 || bar === 5);
      put(first, 'key', weight, note, pause ? 13.6 : ring ? 12.7 : 6.2 + i * .34, 2 + i * 3);
      if (!pause && !ring && i !== (line % 2 ? 0 : 1) && bar !== 15) {
        put(reply, 'key', weight * (line % 2 ? .65 : .77), note, line === 3 ? 4.1 : 4.95, 7 - i * 3);
      }
    }
    for (const [which, part, power, notes] of phrases) if (bar === which) {
      for (const [s, note, gate, amp = 1, from] of notes) put(s, part, amp * power, note, gate, part === 'high' ? 5 : 3, from);
    }
    // Two long common tones under the changing inner parts in the overnight pause.
    if (bar === 16) {
      put(0, 'pad', 1, 0, 62); put(0, 'pad', 1.14, 7, 63); put(0, 'pad', 1.06, 3, 29);
      put(9, 'pad', .65, 10, 22);
    } else if (bar === 18) {
      put(0, 'pad', 1.13, 9, 30); put(0, 'pad', .75, 17, 28);
    } else if (!(bar % 2)) {
      const weight = bar === 20 ? .92 : bar === 22 ? .81 : close ? .52 : bar >= 12 && bar < 16 ? .76 : .65;
      put(0, 'pad', weight, 0, 30.5); put(0, 'pad', weight, line ? 5 : 7, 31.6);
    }
  }
  return cues.sort((a, b) => a.tick - b.tick);
}
const score = arrange();

export function privateerMusic(ctx: BaseAudioContext, to: AudioNode, time = ctx.currentTime) {
  let kit = kits.get(ctx);
  if (!kit) kits.set(ctx, kit = makeKit(ctx));
  const { samples, room, hall, bass, pedal, key, high, pale, full, strings } = kit;
  const shared: AudioNode[] = [];
  const voices = new Map<AudioScheduledSourceNode, { at: number; release: () => void }>();
  function keep<T extends AudioNode>(node: T) { shared.push(node); return node; }
  const output = keep(gain(ctx, to, .913)), mix = keep(filter(ctx, output, 'highpass', 26));
  mix.Q.value = -3;
  function bus(amp: number, side = 0) {
    if (!side) return keep(gain(ctx, mix, amp));
    const pan = keep(ctx.createStereoPanner());
    pan.pan.value = side; pan.connect(mix);
    return keep(gain(ctx, pan, amp));
  }
  function space(buffer: AudioBuffer, low: number, top: number) {
    const verb = keep(ctx.createConvolver());
    verb.normalize = false; verb.buffer = buffer;
    const cut = keep(filter(ctx, mix, 'highpass', low)), dark = keep(filter(ctx, cut, 'lowpass', top));
    cut.Q.value = dark.Q.value = -3;
    verb.connect(dark);
    return verb;
  }
  const near = space(room, 182, 5240), far = space(hall, 253, 3890);
  const floor = bus(.278), kick = bus(.247), snap = bus(.209), tap = bus(.116);
  const ticksBus = bus(.171, -.064), brushes = bus(.159, .34);
  const drums = { kick, snap, tap, tick: ticksBus, tip: ticksBus, brush: brushes, sweep: brushes };
  const left = bus(.31, -.46), centre = bus(.422, -.018), keys = bus(.192, .071), right = bus(.211, .316);
  const felt = keep(filter(ctx, keys, 'lowpass', 2530)), treble = keep(filter(ctx, right, 'lowpass', 3140));
  const bed = bus(.04);
  const wide = [-.85, .85].map(side => {
    const wing = bus(.056, side), cut = keep(filter(ctx, wing, 'highpass', 202));
    cut.Q.value = -3;
    send(wing, far, .21);
    return cut;
  });
  function send(node: AudioNode, dest: AudioNode, amp: number) { node.connect(keep(gain(ctx, dest, amp))); }
  send(snap, near, .18); send(tap, near, .09);
  for (const out of [keys, right]) { send(out, near, .19); send(out, far, .108); }
  send(left, far, .2); send(centre, far, .21); send(bed, far, .26);
  // Two dim answers. Avoid a feedback cycle that can shift a repeat by one render block.
  const echo = keep(ctx.createGain());
  send(left, echo, .18); send(centre, echo, .113); send(right, echo, .078);
  for (const [steps, side, amp] of [[2, .53, 1], [4, -.28, .205]]) {
    const delay = keep(ctx.createDelay()), cut = keep(filter(ctx, bus(amp, side), 'highpass', 293));
    delay.delayTime.value = steps * PRIVATEER_TICK;
    echo.connect(delay); delay.connect(keep(filter(ctx, cut, 'lowpass', 3250)));
    send(cut, far, .25);
  }

  function play(source: AudioScheduledSourceNode, at: number, end: number, ...parts: AudioNode[]) {
    const release = () => {
      source.onended = null; voices.delete(source); source.disconnect();
      for (const node of parts) node.disconnect();
    };
    source.onended = release; voices.set(source, { at, release });
    source.start(at); source.stop(end);
  }
  function tone(wave: PeriodicWave, hz: number, dest: AudioNode) {
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(wave); osc.frequency.value = hz; osc.connect(dest);
    return osc;
  }
  function release(env: AudioParam, end: number, seconds: number, amp: number) {
    env.exponentialRampToValueAtTime(amp * .28, end + seconds * .49);
    env.exponentialRampToValueAtTime(.0005, end + seconds - .009);
    env.linearRampToValueAtTime(0, end + seconds);
  }
  function low(at: number, end: number, { note, amp, from, part, tick }: Cue) {
    const held = part === 'pedal', hz = pitch(note - 24);
    const out = gain(ctx, floor), soft = filter(ctx, out, 'lowpass', 548);
    const osc = tone(held ? pedal : bass, pitch((from ?? note) - 24), soft);
    if (from !== undefined) {
      // One pluck for both notes. Keep the phase while the finger slides home.
      osc.frequency.setValueAtTime(osc.frequency.value, at + .172);
      osc.frequency.exponentialRampToValueAtTime(hz, at + .233);
    }
    soft.Q.value = -3;
    soft.frequency.setValueAtTime(548, at);
    soft.frequency.exponentialRampToValueAtTime(held ? 848 : 1210, at + .012);
    soft.frequency.exponentialRampToValueAtTime(held ? 436 : 606, at + .119);
    out.gain.setValueAtTime(0, at);
    // Leave the front of the downbeat to the falling drum.
    const strike = !held && tick % (16 * ticks) === 0 ? .79 : 1;
    out.gain.linearRampToValueAtTime(strike * amp, at + .012);
    out.gain.exponentialRampToValueAtTime(amp * (held ? .82 : .72), Math.min(at + (held ? .4 : .17), end));
    out.gain.linearRampToValueAtTime(amp * (held ? .71 : .64), end);
    out.gain.linearRampToValueAtTime(0, end + .082);
    play(osc, at, end + .083, soft, out);
  }
  function piano(at: number, end: number, { note, amp, part }: Cue) {
    const answer = part === 'high', hz = pitch(note), out = gain(ctx, answer || note >= 5 ? treble : felt);
    const body = tone(answer ? high : key, hz, out), tine = ctx.createOscillator(), metal = gain(ctx, out);
    // A slightly inharmonic strike. The higher partial fades while the key is still down.
    tine.frequency.value = hz * (answer ? 3.017 : 3.973);
    tine.connect(metal);
    metal.gain.setValueAtTime(0, at);
    metal.gain.linearRampToValueAtTime((answer ? .066 : .107) * amp, at + .006);
    metal.gain.exponentialRampToValueAtTime(.0001, at + .235);
    out.gain.setValueAtTime(0, at);
    out.gain.linearRampToValueAtTime(amp, at + .009);
    // A shallow tremolo continues under the ringing keys. Five waves in half a bar.
    const quarter = frames / rate / (PRIVATEER_BARS * 40);
    let strength = amp;
    for (let t = at + quarter; ; t += quarter) {
      const age = Math.min(t, end) - at;
      const tremolo = 1 + .035 * Math.sin(tau * ((at - epoch + age) / (quarter * 4)));
      const decay = 1.77 * Math.min(.59, age) + .59 * Math.max(0, age - .59);
      strength = amp * tremolo * Math.exp(-decay);
      out.gain.exponentialRampToValueAtTime(strength, at + age);
      if (t >= end) break;
    }
    release(out.gain, end, .27, strength);
    play(tine, at, at + .237, metal);
    play(body, at, end + .271, out);
  }
  function sing(at: number, end: number, { note, amp, from, part }: Cue) {
    const rich = part === 'full', long = rich && note === 10, flick = end - at < .24;
    const out = gain(ctx, rich ? centre : left), soft = filter(ctx, out, 'lowpass', rich ? 2580 : 3240);
    const osc = tone(rich ? full : pale, pitch(from ?? note), soft);
    if (from !== undefined) {
      osc.frequency.setValueAtTime(osc.frequency.value, at + (long ? .14 : 0));
      if (long) {
        // One slow bend. Ease both ends without leaving the moving overtones behind.
        for (let i = 1; i <= 12; i++) {
          const fraction = .5 - .5 * Math.cos(Math.PI * i / 12);
          osc.frequency.exponentialRampToValueAtTime(pitch(from + (note - from) * fraction), at + .14 + .07 * i);
        }
      } else osc.frequency.exponentialRampToValueAtTime(pitch(note), at + .091);
    }
    for (let i = 0; at + .177 + i * .044 < end; i++) {
      osc.detune.linearRampToValueAtTime(4.7 * Math.sin(1.31 * i), at + .177 + i * .044);
    }
    soft.Q.value = -3;
    soft.frequency.setValueAtTime(soft.frequency.value, at);
    soft.frequency.exponentialRampToValueAtTime((rich ? 3060 : 4200) * amp, at + .078);
    soft.frequency.exponentialRampToValueAtTime(rich ? 2210 : 2870, end);
    const tail = flick ? .11 : rich ? .29 : .22;
    out.gain.setValueAtTime(0, at);
    out.gain.linearRampToValueAtTime(amp, at + (flick ? .017 : rich ? .043 : .028));
    out.gain.exponentialRampToValueAtTime(.77 * amp, Math.min(at + .146, end));
    out.gain.linearRampToValueAtTime(.68 * amp, end);
    release(out.gain, end, tail, .68 * amp);
    play(osc, at, end + tail + .001, soft, out);
  }
  function pad(at: number, end: number, { note, amp }: Cue) {
    const seconds = end - at, height = Math.min(1, amp);
    for (const side of [-1, 0, 1]) {
      const out = gain(ctx, side ? wide[side < 0 ? 0 : 1] : bed), soft = filter(ctx, out, 'lowpass', 1370);
      const osc = tone(strings, pitch(note), soft);
      const peak = side ? amp * height : amp, attack = Math.min(.84 + side * .117, seconds * .47);
      osc.detune.value = side * 5.7 - 2.1;
      osc.detune.setValueAtTime(osc.detune.value, at);
      osc.detune.linearRampToValueAtTime(side * 7.2 - 3.1, at + seconds * .43);
      osc.detune.linearRampToValueAtTime(side * 4.2 - 1.5, end + .9);
      soft.Q.value = -3;
      soft.frequency.setValueAtTime(1370, at);
      soft.frequency.exponentialRampToValueAtTime(1480 + 1630 * height, at + seconds * .71);
      soft.frequency.exponentialRampToValueAtTime(1290, end + 1.1);
      out.gain.setValueAtTime(0, at);
      out.gain.linearRampToValueAtTime(peak * .85, at + attack);
      out.gain.linearRampToValueAtTime(peak, at + seconds * .62);
      out.gain.linearRampToValueAtTime(peak * .79, end);
      out.gain.linearRampToValueAtTime(0, end + 1.57);
      play(osc, at, end + 1.58, soft, out);
    }
  }
  function sound(at: number, end: number, cue: Cue) {
    const { part, note, amp } = cue;
    if (part === 'bass' || part === 'pedal') low(at, end, cue);
    else if (part === 'key' || part === 'high') piano(at, end, cue);
    else if (part === 'pale' || part === 'full') sing(at, end, cue);
    else if (part === 'pad') pad(at, end, cue);
    else {
      const source = ctx.createBufferSource(), out = gain(ctx, drums[part], amp);
      source.buffer = samples[part]; source.playbackRate.value = note; source.connect(out);
      play(source, at, at + samples[part].duration / note, out);
    }
  }

  const rate = ctx.sampleRate, frames = privateerLoopFrames(rate), offline = 'startRendering' in ctx;
  const epoch = Math.max(time, ctx.currentTime) + (offline ? 0 : .025);
  let turn = 0, next = 0, timer: ReturnType<typeof setInterval> | undefined, stopped = false;
  // Round starts and key-ups from the same origin. The last release belongs to both turns.
  const when = (tick: number) => epoch + (turn * frames + Math.round(tick * frames / loop)) / rate;
  function pump() {
    if (stopped) return;
    const now = ctx.currentTime, earliest = offline ? epoch : now + .004;
    const horizon = offline ? (ctx as OfflineAudioContext).length / rate : now + .2;
    const current = Math.floor((earliest - epoch) * rate / frames);
    if (current > turn) { turn = current; next = 0; }
    for (;;) {
      const cue = score[next], at = when(cue.tick), end = when(cue.tick + cue.gate);
      if (at >= horizon) break;
      if (at >= earliest) sound(at, end, cue);
      // A sleeping tab can miss a whole chord. Ease back into held notes only.
      else if (end - earliest > .48 && (cue.part === 'pad' || cue.part === 'pedal')) sound(earliest, end, cue);
      if (++next === score.length) { next = 0; turn++; }
    }
  }
  function close() {
    stopped = true;
    clearInterval(timer);
    ctx.removeEventListener('statechange', state);
    ctx.removeEventListener('complete', close);
    for (const [voice, { release }] of voices) { voice.stop(); release(); }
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
    level(output.gain, 0, now, .019);
    if (!offline && (now <= epoch || ctx.state !== 'running')) { close(); return; }
    // Let the ringing notes fade, but cancel attacks queued for the next page.
    for (const [voice, { at }] of voices) if (at >= now) voice.stop(now);
    const end = ctx.createOscillator();
    end.onended = close; end.start(now); end.stop(now + .16);
  }
  return { gain: output, stop };
}
