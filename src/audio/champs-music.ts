/** Championships and rallycross. The break runs twice as fast as the tune. Bars start at zero. */
import { Rng } from '../shared/rng';
import { filter, gain, level } from './nodes';

export const CHAMPS_TICK = 60 / 160 / 4, CHAMPS_BARS = 52;
const ticks = 240, loop = CHAMPS_BARS * 16 * ticks, tau = Math.PI * 2;
const pitch = (note: number) => 440 * 2 ** ((note - 3) / 12); // F sharp above middle C

/** A ringing band of noise. Changing the width leaves its power alone. */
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
  const rate = ctx.sampleRate, rng = new Rng(0x6ce57), noise = () => rng.next() * 2 - 1;
  function sample(seconds: number, sound: (t: number, x: number) => number) {
    const buffer = ctx.createBuffer(1, Math.ceil(seconds * rate), rate), data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      data[i] = sound(t, noise()) * Math.min(1, t * 2200, (seconds - t) * 180);
    }
    return buffer;
  }
  function kick(short: boolean) {
    const tip = band(rate, 4560, 1.5);
    return sample(short ? .074 : .093, (t, x) => {
      // A fast fall to the chest note, well clear of the much longer 46 Hz voice.
      const u = Math.max(0, t - (short ? .004 : 0));
      const phase = 96 * u + 1.94 * (1 - Math.exp(-65 * u));
      const skin = Math.sin(tau * phase) + .14 * Math.sin(tau * 302 * u) * Math.exp(-47 * u);
      const env = (1 - Math.exp(-158 * u)) * Math.exp(-(short ? 81 : 64) * Math.max(0, u - .014));
      return skin * env + (short ? .34 : .22) * tip(x) * Math.exp(-435 * t);
    });
  }
  function shell(ghost: boolean) {
    const wood = band(rate, 1140, 1.95), wire = band(rate, 3410, 1.48), spray = band(rate, 7820, 2);
    return sample(ghost ? .076 : .153, (t, x) => {
      const drum = Math.sin(tau * ((ghost ? 297 : 308) * t + .27 * (1 - Math.exp(-135 * t))))
        + .53 * Math.sin(tau * (ghost ? 452 : 467) * t);
      const body = drum * (1 - Math.exp(-147 * t)) * Math.exp(-(ghost ? 92 : 67) * Math.max(0, t - .015));
      const edge = .88 * wood(x) + (ghost ? .34 : .84) * wire(x) + .18 * spray(x);
      const tail = Math.exp(-(ghost ? 51 : 19) * t) * (.88 + .46 * Math.exp(-280 * t));
      return Math.tanh((ghost ? 1.17 : 1.5) * body + edge * tail);
    });
  }
  function metal(rise: number, fall: number, shine: number) {
    const rasp = band(rate, 2480, 2.6), sand = band(rate, 6170, 2.1), edge = band(rate, 10010, 3.7);
    const low = band(rate, 4203, 13), ring = band(rate, 5429, 24), high = band(rate, 7077, 19);
    return sample(fall * 1.6, (t, x) => {
      const wash = .255 * rasp(x) + .30 * sand(x) + .105 * edge(x)
        + shine * (.23 * low(x) + .32 * ring(x) + .16 * high(x));
      return wash * Math.min(1, t / rise) * Math.exp(-2.45 * Math.max(0, t - rise) / fall);
    });
  }
  const drums = {
    kick: kick(false), skip: kick(true), snare: shell(false), ghost: shell(true),
    tick: metal(.002, .046, .75), brush: metal(.014, .088, .32), open: metal(.008, .185, 1),
  };
  function room(seconds: number, delay: number) {
    const buffer = ctx.createBuffer(2, Math.ceil(seconds * rate), rate);
    for (let side = 0; side < 2; side++) {
      const data = buffer.getChannelData(side);
      let soft = 0;
      for (let i = Math.round(delay * rate); i < data.length; i++) {
        const t = (i / rate - delay) / seconds;
        soft += (noise() - soft) * (.61 - .45 * t);
        data[i] = soft * Math.exp(-7 * t) * Math.sqrt(78 / (seconds * rate));
      }
      data[Math.round((delay + .008 + .007 * side) * rate)] += .27;
      data[Math.round((delay + .034 - .009 * side) * rate)] -= .19;
    }
    return buffer;
  }
  function wave(...weights: number[]) {
    return ctx.createPeriodicWave(new Float32Array(weights.length + 1), Float32Array.of(0, ...weights));
  }
  return {
    drums, wind: sample(.7, (_, x) => x), walls: room(.225, .007), sky: room(2.38, .021),
    sub: wave(1, .056, -.031), warm: wave(1, .35, -.19, .064),
    pad: wave(.49, 1, .21, .16, .05, .072), halo: wave(.2, 1, .1, .24, .08, .12, .043, .055),
    glass: wave(.32, 1, .08, .39, .034, .09), key: wave(1, .093, .026), tine: wave(.72, .25, .13),
  };
}
type Kit = ReturnType<typeof makeKit>;
type Drum = keyof Kit['drums'];
const kits = new WeakMap<BaseAudioContext, Kit>();

// K and k are the full and cut kicks, S the backbeat, g and G the soft and the woody replies.
// Let the open metal ring right up to the next closed stroke.
const feet = [
  'K...S..g..K.S.G.', 'K..kS..G.K..S..g', 'K...S.g..kK.S.g.', 'K..gS..k..K.SG.g',
  'K...S.G.k..kS..g', 'K..kS..g..K.S.G.', 'K...S..G.K..Sg.k', 'K.g.S..k..K.S.gg',
];
const metal = [
  'b.C.b.c.b.C.b.c.', 'C.b.c.ob..C.b.C.', 'b.o.c.b.C..cb.C.', 'C.b.cb..b.o.c..b',
  'b.C.b.c.b..cC.o.', 'C..bc.o.b.C.c.b.', 'b.o.c.b..bC.b.C.', 'C.b.b.c.o.b.c.cb',
];

// A chord lasts two bars. The five pitches are root, third, fifth, seventh and
// ninth above or below F sharp. The bottom A sits below the G sharp in the tune.
type Degree = 1 | 3 | 5 | 7 | 9;
function chord(root: number, third: number, fifth: number, seventh: number, ninth: number,
  pad: Degree[], keys: Degree[]) {
  const note = { 1: root, 3: third, 5: fifth, 7: seventh, 9: ninth };
  return { note, pad: pad.map(d => note[d]), keys: keys.map(d => note[d]) };
}
const Fsm9   = chord( 0, -9,  7, -2,  2, [3, 7, 5], [3, 7, 9]);
const Dmaj9  = chord(-4,  0, -9,  7, -2, [5, 3, 7], [5, 3, 7]);
const Bm9    = chord( 5, -4,  0,  3,  7, [3, 5, 9], [3, 7, 9]);
const Emaj9  = chord(-2,  2,  5, -3,  0, [7, 9, 5], [7, 3, 5]);
const Csm9   = chord( 7, -2,  2,  5,  9, [3, 5, 7], [3, 7, 9]);
const Fsmaj9 = chord( 0, -8,  7, -1,  2, [3, 9, 5], [3, 7, 5]);
const Dsm9   = chord(-3,  0, -8,  7, -1, [5, 3, 7], [5, 3, 7]);
const Csmaj9 = chord( 7, -1,  2, -6,  9, [3, 5, 9], [7, 3, 9]);
const open = { ...Fsm9, pad: [Fsm9.note[7], Fsm9.note[5]], keys: [Fsm9.note[9], Fsm9.note[5]] };
const bare = { ...Fsm9, pad: [Fsm9.note[5]] };
const octave = (n: number) => n < -4 ? n + 12 : n;

type Line = [step: number, degree: Degree | 4, length: number, touch?: number][];
// The fourth is a suspension. Keep its tail out of the following third.
function crest(step: number, pace: number, count = 6): Line {
  const notes: Line = [[0, 1, 1.45], [3, 5, 2.7, 1.09], [7, 4, .72, .78],
    [8, 3, 1.8], [12, 9, .68, .79], [13, 1, 3, 1.05]];
  for (const n of notes) { n[0] = step + n[0] * pace; n[2] *= pace; }
  return notes.slice(0, count);
}
// Sing the same three notes over different roots. The high C sharp settles
// through A to F sharp, then B answers through G sharp to the very same note.
const fall = (a: Degree, b: Degree, c: Degree, step = 2): Line =>
  [[step, a, 3.5], [step + 6, b, 1.4, .83], [step + 8, c, 3.4]];
const rise = (a: Degree, b: Degree, c: Degree): Line =>
  [[1, a, 1.6, .83], [5, b, 2.4], [9, c, 4.2]];
const settle: Line = [[5, 5, 2.3, .88], [10, 3, 4.4]];

// Harmony, second bar's bass destination, sung line, then the keys' answer.
// A negative answer step puts the hand on the left. Leave the opening call alone.
type Span = [harmony: typeof Fsm9, bass: Degree, line?: Line, answer?: number, inversion?: Degree];
const chart: Span[] = [
  [Fsm9, 1, crest(3, 2, 4)], [Fsm9, 3], [Fsm9, 3, crest(2, 2)], [Dmaj9, 3],
  [Bm9, 5, fall(9, 7, 5)], [Emaj9, 3, fall(5, 3, 9, 6)],
  [Fsm9, 3, undefined, -6], [Dmaj9, 3, rise(3, 5, 7)],
  [Bm9, 5, undefined, 4], [Csm9, 5, rise(5, 7, 1), 17],
  [Dmaj9, 3, fall(7, 5, 3), -18], [Emaj9, 3, settle, 19],
  // Four bars of air, then the bass and kit on their own under a single common tone.
  [Fsm9, 1, undefined, -11], [Dmaj9, 3, settle], [bare, 1], [Csm9, 5, fall(1, 7, 5, 12)],
  [Dmaj9, 3, rise(3, 5, 7), -17], [Emaj9, 3, fall(5, 3, 9, 5)],
  // Let B fall to A sharp before either the pad or the bass takes up the new third.
  [Fsmaj9, 3, crest(5, 1), -25], [Dsm9, 3, rise(3, 5, 7), 18],
  [Fsmaj9, 1, fall(5, 3, 1), -17, 3], [Csmaj9, 5, undefined, 6],
  [Fsm9, 3, fall(5, 3, 1), -18], [Dmaj9, 3, undefined, 6],
  [Bm9, 5, settle], [open, 1, undefined, 29],
];
// The two swells share one oscillator. Preserve the lilt as the harmony changes.
const swells = [
  [0, 8, 15.6], [0, 7, 14.6], [1, 9, 15.8], [0, 7, 14.1],
  [0, 9, 16], [1, 8, 15.4], [0, 7, 15.2], [0, 9, 14.8],
  [0, 8, 15.7], [0, 9, 15.6], [0, 7, 14.7], [0, 9, 16],
];

type Stroke =
  | { part: 'drum'; drum: Drum; amp: number; rate: number; choke?: number }
  | { part: 'sub'; note: number; next: number; turn: number; hold: number; amp: number }
  | { part: 'pad' | 'body' | 'glass' | 'key'; note: number; hold: number; amp: number; side: number }
  | { part: 'air' };
type Cue = { tick: number; stroke: Stroke };

function arrange() {
  const cues: Cue[] = [];
  function put(step: number, stroke: Stroke, late = 0) {
    const tick = Math.round(step * ticks) + late;
    cues.push({ tick: (tick + loop) % loop, stroke });
  }
  for (let bar = 0; bar < CHAMPS_BARS; bar++) {
    const wide = bar >= 36 && bar < 44, breath = bar >= 24 && bar < 28, last = bar === 51;
    const line = bar % 4, row = line + (bar >= 12 && bar < 24 || bar >= 32 && bar < 44 ? 4 : 0);
    const start = bar * 16;
    for (let s = 0; s < 16; s++) {
      if (bar === 23 && s > 12) break;
      const late = [0, 19, 4, 17, 3, 23, -8, 21, 5, 18, -4, 25, -6, 19, 4, -18][s];
      function hit(drum: Drum, amp: number, rate = 1) {
        put(start + s, { part: 'drum', drum, amp, rate }, late);
      }
      if (breath) {
        if (s === 2 || s === 10 || s === 14 && line % 2) hit('brush', .31, .81 + line * .048);
        if (bar === 27 && s === 10) put(start + s, { part: 'air' });
        continue;
      }
      const foot = feet[row][s], hand = s === 14 && (bar === 11 || bar === 35 || last) ? 'o' : metal[row][s];
      const weight = bar < 2 ? .68 + bar * .17 : last ? .83 : 1;
      if (foot === 'K') hit('kick', s ? .92 * weight : 1);
      if (foot === 'k' && bar > 0 && !last) hit('skip', .68 + .07 * line, .985);
      if (foot === 'S' && (bar || s === 12)) hit('snare', (s === 4 ? 1 : .94) * weight, s === 4 ? 1 : .987);
      if ((foot === 'g' || foot === 'G') && bar && !(last && s > 12)) {
        hit('ghost', (foot === 'g' ? .29 : .49) * weight, .956 + .022 * (s % 5));
      }
      if (hand !== '.' && (bar || !(s % 4) || s === 10)) {
        const drum = hand === 'o' ? 'open' : hand === 'b' ? 'brush' : 'tick';
        const amp = hand === 'o' ? .96 : hand === 'C' ? 1 : hand === 'c' ? .58 : .79;
        const touch = foot === 'S' ? .64 : wide ? 1.13 : 1.04;
        hit(drum, amp * weight * touch, .97 + .018 * (s % 5));
      }
      if (wide && (s === 5 || s === 13) && foot === '.' && hand === '.') hit('brush', .54, 1.1);
    }
    const [harmony, move, , , inversion = 1] = chart[bar >> 1], { note } = harmony;
    const root = octave(note[inversion]);
    if (bar >= 2 && (!breath || bar < 26)) {
      const row = bar === 2 ? 0 : wide ? 8 + line : line + (bar % 8 < 4 ? 4 : 0);
      const [s, change, end] = swells[row], next = bar % 2 ? octave(note[move]) : root;
      put(start + s, { part: 'sub', note: root, next, turn: (change - s) * CHAMPS_TICK,
        hold: ((last ? 11.5 : bar === 23 ? 13 : end) - s) * CHAMPS_TICK, amp: breath ? .78 : 1 });
    }
    if (harmony !== bare) {
      // The soft low hand plays the chord's root and fifth when the sub leaves.
      const twice = breath || bar < 2 || wide;
      const s = twice ? 2 + bar % 2 : [2, 5, 3, 6][line], fifth = octave(note[5]);
      const lower = (n: number) => n - (n > 1 ? 24 : 12);
      put(start + s, { part: 'body', note: lower(bar % 2 ? fifth : root),
        amp: breath ? 1.84 : bar < 2 ? 1.5 : .68, hold: .38, side: 0 });
      if (twice) put(start + s + 7, { part: 'body', note: lower(bar % 2 ? root : fifth),
        amp: breath ? 1.53 : .83, hold: .31, side: 0 });
    }
  }
  const harmonyAt = (i: number) => chart[(i + chart.length) % chart.length][0];
  for (const [i, [harmony, , line, answer]] of chart.entries()) {
    const start = i * 32, wide = i >= 18 && i < 22;
    const resolve = line?.find(([, d], j) => d === 3 && line[j - 1]?.[1] === 4)?.[0] ?? 0;
    // Tie a common pitch right through a change, including the wrap. A moving
    // voice releases inside its last chord so it never hangs over its replacement.
    for (const note of harmony.pad) {
      if (harmonyAt(i - 1).pad.includes(note)) continue;
      let spans = 1;
      while (harmonyAt(i + spans).pad.includes(note)) spans++;
      const delay = note === harmony.note[3] ? resolve : 0;
      const amp = (i === 12 || i === 13) && spans < 3 ? 1.62 : wide ? 1.13 : .95;
      put(start + delay, { part: 'pad', note, amp, hold: (32 * spans - delay) * CHAMPS_TICK, side: wide ? .95 : .67 });
    }
    if (line) for (const [s, degree, length, amp = 1] of line) {
      const note = degree === 4 ? harmony.note[1] + 5 : octave(harmony.note[degree]);
      put(start + s, { part: 'glass', note, amp, hold: length * CHAMPS_TICK, side: 0 });
    }
    if (answer) {
      // Roll a single voicing together. The long return can cross a change
      // only on a common tone, most clearly in the pickup to the first bar.
      const step = Math.abs(answer), next = Object.values(harmonyAt(i + 1).note);
      for (const [finger, note] of harmony.keys.entries()) {
        const s = step + finger * .11, side = Math.sign(answer) * (.53 - finger * .061);
        const shared = next.some(n => (n - note) % 12 === 0);
        const hold = shared ? .95 : Math.min(.95, (24 - s) * CHAMPS_TICK - .01);
        put(start + s, { part: 'key', note, amp: [.63, .72, .63][finger], hold, side }, 13);
      }
    }
  }
  cues.sort((a, b) => a.tick - b.tick);
  let closed = cues.find(c => c.stroke.part === 'drum' && c.stroke.drum === 'tick')!.tick + loop;
  for (let i = cues.length - 1; i >= 0; i--) {
    const { tick, stroke } = cues[i];
    if (stroke.part !== 'drum') continue;
    if (stroke.drum === 'tick') closed = tick;
    if (stroke.drum === 'open') stroke.choke = (closed - tick) * CHAMPS_TICK / ticks;
  }
  return cues;
}
const score = arrange();

export function champsMusic(ctx: BaseAudioContext, to: AudioNode, time = ctx.currentTime) {
  let kit = kits.get(ctx);
  if (!kit) kits.set(ctx, kit = makeKit(ctx));
  const { drums, wind, walls, sky, sub, warm, pad, halo, glass, key, tine } = kit;
  const shared: AudioNode[] = [], voices = new Map<AudioScheduledSourceNode, () => void>();
  function keep<T extends AudioNode>(node: T) { shared.push(node); return node; }
  function pan(dest: AudioNode, side: number) {
    const node = ctx.createStereoPanner();
    node.pan.value = side; node.connect(dest);
    return node;
  }
  const output = keep(gain(ctx, to, .9)), cut = keep(filter(ctx, output, 'highpass', 23));
  cut.Q.value = -3;
  const mix = keep(gain(ctx, cut, 1.06)), kitBus = keep(gain(ctx, mix, 1));
  const low = keep(gain(ctx, mix, .228)), body = keep(gain(ctx, mix, .073));
  const lead = keep(gain(ctx, mix, .107)), keys = keep(gain(ctx, mix, .157));
  const dry = keep(gain(ctx, mix, lead.gain.value));
  const cloud = keep(filter(ctx, mix, 'highpass', 303));
  cloud.Q.value = -3;
  const routes = {
    kick: keep(gain(ctx, kitBus, .529)), skip: keep(gain(ctx, kitBus, .49)),
    snare: keep(gain(ctx, kitBus, .332)), ghost: keep(gain(ctx, kitBus, .334)),
    tick: keep(gain(ctx, keep(pan(kitBus, -.16)), .593)), brush: keep(gain(ctx, keep(pan(kitBus, .32)), .537)),
    open: keep(gain(ctx, keep(pan(kitBus, -.11)), .462)),
  };
  function room(impulse: AudioBuffer, hz: number) {
    const verb = keep(ctx.createConvolver());
    verb.normalize = false; verb.buffer = impulse;
    const high = keep(filter(ctx, mix, 'highpass', hz)), dark = keep(filter(ctx, high, 'lowpass', 5250));
    high.Q.value = dark.Q.value = -3;
    verb.connect(dark);
    return verb;
  }
  kitBus.connect(keep(gain(ctx, room(walls, 320), .177)));
  const space = room(sky, 343);
  cloud.connect(keep(gain(ctx, space, .63)));
  keys.connect(keep(gain(ctx, space, .37)));
  lead.connect(keep(gain(ctx, space, .235)));
  // Fold each send to mono before throwing it across the direct note.
  function echo(from: AudioNode, steps: number, side: number, amp: number, hz: number) {
    const delay = keep(ctx.createDelay(1));
    delay.channelCount = 1; delay.channelCountMode = 'explicit';
    delay.delayTime.value = steps * CHAMPS_TICK;
    const send = keep(gain(ctx, keep(pan(mix, side)), amp));
    const dim = keep(filter(ctx, send, 'lowpass', hz));
    dim.Q.value = -3;
    from.connect(delay); delay.connect(dim);
    send.connect(keep(gain(ctx, space, .52)));
  }
  echo(keys, 2, .67, .37, 3920);
  echo(keys, 8, -.23, .28, 2640);
  echo(lead, 4, .17, .18, 3150);

  function play(source: AudioScheduledSourceNode, at: number, seconds: number, ...parts: AudioNode[]) {
    const release = () => {
      voices.delete(source); source.onended = null; source.disconnect();
      for (const node of parts) node.disconnect();
    };
    source.onended = release; voices.set(source, release);
    source.start(at); source.stop(at + seconds);
  }
  function tone(wave: PeriodicWave, hz: number, dest: AudioNode) {
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(wave); osc.frequency.value = hz; osc.connect(dest);
    return osc;
  }
  function hit(at: number, { drum, amp, rate, choke }: Extract<Stroke, { part: 'drum' }>) {
    const source = ctx.createBufferSource(), out = gain(ctx, routes[drum], amp);
    source.buffer = drums[drum]; source.playbackRate.value = rate; source.connect(out);
    const seconds = source.buffer.duration / rate;
    if (choke && choke < seconds) {
      out.gain.setValueAtTime(amp, at + choke - .008);
      out.gain.linearRampToValueAtTime(0, at + choke);
      play(source, at, choke, out);
    } else play(source, at, seconds, out);
  }
  function lift(at: number) {
    const source = ctx.createBufferSource(), out = gain(ctx, cloud), air = filter(ctx, out, 'bandpass', 3130);
    source.buffer = wind; source.connect(air);
    air.Q.value = 2.74;
    air.frequency.setValueAtTime(3130, at);
    air.frequency.exponentialRampToValueAtTime(Math.min(9110, ctx.sampleRate * .45), at + .55);
    out.gain.setValueAtTime(0, at); out.gain.linearRampToValueAtTime(.071, at + .52);
    out.gain.linearRampToValueAtTime(0, at + .61);
    play(source, at, .61, air, out);
  }

  function bassLine(at: number, { note, next, turn, hold, amp }: Extract<Stroke, { part: 'sub' }>, age: number) {
    // Never restart the phase between swells. Each new bow starts in a rest.
    const out = gain(ctx, low), env = out.gain, end = at + hold - age;
    const osc = tone(sub, pitch((age < turn ? note : next) - 36), out);
    if (note !== next && age < turn) {
      osc.frequency.setValueAtTime(osc.frequency.value, at + Math.max(0, turn - age - .047));
      osc.frequency.exponentialRampToValueAtTime(pitch(next - 36), at + turn - age);
    }
    env.setValueAtTime(0, at);
    for (const [start, finish] of [[0, turn], [turn, hold]]) {
      if (finish - age < .06) continue;
      const t = at + Math.max(0, start - age), stop = at + finish - age;
      const size = amp * (start ? .94 : 1), span = stop - t;
      env.linearRampToValueAtTime(size * .84, t + Math.min(.031, span * .23));
      env.linearRampToValueAtTime(size, t + Math.min(.114, span * .38));
      env.linearRampToValueAtTime(size * .79, stop - Math.min(.124, span * .32));
      env.linearRampToValueAtTime(start ? 0 : size * (note === next ? .17 : .44), stop);
    }
    play(osc, at, end - at, out);
  }
  function wash(at: number, hz: number, hold: number, side: number, amp: number, age: number) {
    const end = hold - age, left = end - .94;
    for (const hand of [-1, 0, 1]) {
      const stereo = pan(cloud, hand * side), out = gain(ctx, stereo), env = out.gain;
      const osc = tone(hand ? halo : pad, hz, out);
      const size = amp * (hand ? .022 : .026), rise = age ? .04 : .81;
      if (hand) {
        osc.detune.value = hand * 4;
        osc.detune.setValueAtTime(osc.detune.value, at);
        osc.detune.linearRampToValueAtTime(hand * 6, at + end * .46);
        osc.detune.linearRampToValueAtTime(hand * 3, at + end);
      }
      env.setValueAtTime(0, at);
      env.linearRampToValueAtTime(size * (left < 0 ? end / .94 : 1), at + rise);
      if (left > rise * 2) {
        env.linearRampToValueAtTime(size * .68, at + left * .54);
        env.linearRampToValueAtTime(size * .91, at + left);
      }
      env.linearRampToValueAtTime(0, at + end);
      play(osc, at, end, out, stereo);
    }
  }
  function sound(at: number, stroke: Stroke, age: number) {
    if (stroke.part === 'pad') {
      if (age < stroke.hold - .08) wash(at, pitch(stroke.note), stroke.hold, stroke.side, stroke.amp, age);
    } else if (stroke.part === 'sub') {
      if (age < stroke.hold - .08) bassLine(at, stroke, age);
    } else if (age) return;
    else if (stroke.part === 'drum') hit(at, stroke);
    else if (stroke.part === 'air') lift(at);
    else {
      const { part, note, side, hold, amp } = stroke, hz = pitch(note);
      const keysOut = part === 'key', glassOut = part === 'glass';
      // Clip the flicks before the following note. In particular, no B in the
      // quarter-note echo when the major third is already sounding.
      const short = glassOut && hold < .15;
      const dest = keysOut ? pan(keys, side) : short ? dry : glassOut ? lead : body;
      const out = gain(ctx, dest), osc = tone(keysOut ? key : glassOut ? glass : warm, hz, out);
      const rise = keysOut ? .063 : glassOut ? .024 : .052, drop = keysOut ? .17 : hold;
      const end = keysOut ? hold : drop + (short ? .017 : glassOut ? .34 : .22);
      out.gain.setValueAtTime(0, at);
      out.gain.linearRampToValueAtTime(amp, at + rise);
      out.gain.exponentialRampToValueAtTime(amp * (keysOut ? .31 : glassOut ? .69 : .45), at + drop);
      out.gain.exponentialRampToValueAtTime(.0001, at + end);
      if (keysOut || glassOut) {
        const edge = gain(ctx, dest), bell = tone(tine, hz * (keysOut ? 2 : 6), edge);
        const length = Math.min(.182, end);
        edge.gain.setValueAtTime(0, at); edge.gain.linearRampToValueAtTime(amp * (keysOut ? .17 : .1), at + .014);
        edge.gain.exponentialRampToValueAtTime(.0001, at + length);
        play(bell, at, length, edge);
      }
      if (keysOut) play(osc, at, end, out, dest);
      else play(osc, at, end, out);
    }
  }

  const offline = 'startRendering' in ctx, period = CHAMPS_BARS * 16 * CHAMPS_TICK;
  const epoch = Math.max(time, ctx.currentTime) + (offline ? 0 : .025);
  // Start one turn back to catch the held notes at bar one. After a timer gap,
  // bring back only the strings still ringing and skip every expired drum hit.
  let turn = -1, next = 0, timer: ReturnType<typeof setInterval> | undefined, stopped = false;
  function pump() {
    if (stopped) return;
    const first = offline ? epoch : Math.max(epoch, ctx.currentTime + .004);
    const end = offline ? (ctx as OfflineAudioContext).length / ctx.sampleRate : ctx.currentTime + .18;
    if (first >= end) return;
    const past = Math.floor((first - epoch) / period) - 1;
    if (turn < past) { turn = past; next = 0; }
    for (;;) {
      const cue = score[next], tick = turn * loop + cue.tick;
      const at = epoch + Math.round(tick * CHAMPS_TICK * ctx.sampleRate / ticks) / ctx.sampleRate;
      if (at >= end) break;
      sound(Math.max(first, at), cue.stroke, Math.max(0, first - at));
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
    // Retire the returns on the audio clock even if the tab's timers are asleep.
    const end = ctx.createOscillator();
    end.onended = close; end.start(now); end.stop(now + .15);
  }
  return { gain: output, stop };
}
