import { expect, spyOn, test } from 'bun:test';
import { RESULTS_BODY_BARS, RESULTS_INTRO_BARS, RESULTS_TICK, resultsLoopFrames, resultsMusic } from '../../src/audio/results-music';

const bar = RESULTS_TICK * 16, intro = bar * RESULTS_INTRO_BARS, loop = bar * RESULTS_BODY_BARS;
const step = (s: number) => (s + s % 2 / 3) * RESULTS_TICK;

class Param {
  value = 0;
  first?: number; peak = 0;
  setValueAtTime(value: number, at: number) {
    if (!Number.isFinite(value + at) || at < 0) throw Error('Bad automation');
    this.first ??= at; this.value = value; this.peak = Math.max(this.peak, value);
  }
  setTargetAtTime = this.setValueAtTime;
  linearRampToValueAtTime = this.setValueAtTime;
  exponentialRampToValueAtTime(value: number, at: number) {
    if (value <= 0) throw Error('Exponential ramp to zero');
    this.setValueAtTime(value, at);
  }
}

class Part {
  gain = new Param(); frequency = new Param(); detune = new Param(); Q = new Param();
  pan = new Param(); delayTime = new Param(); playbackRate = new Param();
  from = Infinity; until = Infinity; onended?: () => void;
  to = new Map<Part | Param, number>();
  buffer?: AudioBuffer; wave?: Float32Array;
  constructor(readonly kind: string) {}
  connect(node: Part | Param, output = 0, input = 0) { this.to.set(node, input); return node; }
  disconnect() { this.to.clear(); }
  start(t: number) { this.from = t; }
  stop(t = 0) { this.until = t; }
  setPeriodicWave(wave: Float32Array) { this.wave = wave; }
  get key() { return Math.round(69 + 12 * Math.log2(this.frequency.value / 440)); }
  get dest() { return this.to.keys().next().value as Part; }
}

/** Advance the audio clock independently of the live timer. */
function card(rate = 48000, frames?: number) {
  const parts: Part[] = [], samples: Float32Array[] = [];
  const make = (kind: string) => () => {
    const node = new Part(kind); parts.push(node); return node;
  };
  const clock = Object.assign(new EventTarget(), {
    currentTime: 0, state: 'running', sampleRate: rate,
    ...(frames ? { length: frames, startRendering() {} } : {}),
    createBuffer(channels: number, frames: number) {
      const data = new Float32Array(frames);
      samples.push(data);
      return { duration: frames / rate, getChannelData: () => data };
    },
    createPeriodicWave(_: Float32Array, partials: Float32Array) { return partials; },
    ...Object.fromEntries(['Gain', 'BiquadFilter', 'Delay', 'StereoPanner', 'ChannelMerger', 'Oscillator', 'BufferSource']
      .map(kind => ['create' + kind, make(kind)])),
  });
  const bus = new Part('music');
  const play = (at = clock.currentTime) => resultsMusic(clock as unknown as BaseAudioContext, bus as unknown as AudioNode, at);
  function advance(t: number) {
    clock.currentTime = t;
    for (const p of parts) if (p.until <= t && p.onended) {
      const end = p.onended; p.onended = undefined; end();
    }
  }
  function state(next: string) {
    clock.state = next; clock.dispatchEvent(new Event('statechange'));
  }
  return { clock, bus, parts, samples, play, advance, state };
}

test('the two-bar pickup plays once, then the same swung body starts on the same frame every lap', () => {
  expect(RESULTS_TICK * 4).toBeCloseTo(60 / 105.13, 10);
  expect([RESULTS_INTRO_BARS, RESULTS_BODY_BARS]).toEqual([2, 24]);
  const scores = [44100, 48000].map(rate => {
    const start = .25, head = Math.round(intro * rate), frames = resultsLoopFrames(rate);
    expect(frames).toBe(rate === 44100 ? 2416209 : 2629887);
    const { parts, play, clock } = card(rate, start * rate + head + 2 * frames);
    play(start);
    const frame = (p: Part) => Math.round((p.from - start) * rate);
    const voices = parts.filter(p => p.from < Infinity);
    expect(voices.every(p => p.from >= start && p.until > p.from && p.until < Infinity)).toBe(true);
    const opening = voices.filter(p => frame(p) < head);
    expect(opening[0].from).toBe(start);
    expect(opening.some(p => frame(p) + (p.until - p.from) * rate > head)).toBe(true);
    const first = voices.filter(p => frame(p) >= head && frame(p) < head + frames);
    expect(first.length).toBeGreaterThan(900);
    expect(first.some(p => p.key === 71 && (p.until - start) * rate > head + frames)).toBe(true);
    function signature(p: Part) {
      // Only a natural buffer end has to round up to a whole frame at the device rate.
      const duration = p.until - p.from;
      const natural = p.buffer && Math.abs(duration * p.playbackRate.value - p.buffer.duration) < 1e-7;
      return [p.kind, p.frequency.value, p.detune.value, p.playbackRate.value, p.wave?.[7],
        p.buffer && Math.round(p.buffer.duration * 1000), natural ? 0 : Math.round(duration * 1e6)];
    }
    const second = voices.slice(opening.length + first.length);
    expect(second.map(p => [frame(p) - frames, ...signature(p)])).toEqual(first.map(p => [frame(p), ...signature(p)]));
    // Each attack is on the 96 ppq grid, including the little offsets between chord voices.
    const events = [...opening, ...first].map(p => {
      const t = (frame(p) - head) * (24 * 16) * (frame(p) < head ? 2 / head : 24 / frames);
      const delta = Math.abs(t - Math.round(t)) * RESULTS_TICK * rate / 24;
      expect(delta).toBeLessThan(.501);
      return [Math.round(t), ...signature(p)];
    });
    clock.dispatchEvent(new Event('complete'));
    expect(parts.every(p => !p.to.size)).toBe(true);
    return events;
  });
  expect(scores[1]).toEqual(scores[0]);
});

test('the fanfare asks four notes and the reed lands the complete answer on the change to A minor', () => {
  const rate = 48000, end = Math.round(intro * rate) + resultsLoopFrames(rate);
  const { parts, play } = card(rate, end + rate);
  play();
  const notes = parts.filter(p => p.wave);
  const steps = (p: Part) => Math.round(p.from / RESULTS_TICK);
  const top = notes.filter(p => p.from < bar && p.key >= 69 && p.detune.value === 15);
  expect(top.map(p => [steps(p), p.key])).toEqual([[0, 69], [3, 76], [7, 74], [8, 72]]);
  const lead = notes.filter(p => p.detune.first !== undefined && p.from > intro + 23 * bar - .001 && p.key >= 60);
  expect(lead.map(p => [steps(p) - 25 * 16, p.key])).toEqual([[3, 69], [6, 76], [10, 74], [11, 72], [15, 71], [16, 69]]);
  for (const p of lead) expect(p.from - 25 * bar).toBeCloseTo(step(steps(p) - 25 * 16), 4);
  expect(Math.round(lead.at(-1)!.from * rate)).toBe(end);
  expect(Math.abs(lead[1].wave![7])).toBeGreaterThan(.65);
  expect(Math.abs(lead.at(-1)!.wave![7])).toBeLessThan(.14);
  const vibrato = parts.filter(p => p.frequency.value === 6.15 && p.dest.gain.peak === 21);
  expect(vibrato.length).toBeGreaterThan(6);
  for (const lfo of vibrato) {
    expect(lfo.dest.gain.first! - lfo.from).toBeGreaterThan(.299);
    expect(notes.some(p => p.from === lfo.from && lfo.dest.to.has(p.detune))).toBe(true);
  }
});

test('even eighths, alternating backbeats and a monophonic bass under the fills', () => {
  const { play, parts } = card(48000, Math.round(intro * 48000) + resultsLoopFrames(48000));
  play();
  const body = parts.filter(p => p.from >= intro - .00002 && p.from < Infinity);
  const bass = body.filter(p => p.wave?.[1] === 1 && p.key <= 48 && p.detune.first !== undefined);
  expect(bass.length).toBeGreaterThan(140);
  expect(bass.every((p, i) => !i || p.from >= bass[i - 1].until)).toBe(true);
  expect(bass.some(p => p.key === 26)).toBe(true);
  const hats = body.filter(p => p.buffer?.duration === .218);
  expect(hats.length).toBeWithin(92, 96);
  expect(hats.every(p => Math.round((p.from - intro) / RESULTS_TICK) % 4 === 2)).toBe(true);
  const snares = body.filter(p => p.buffer && [.204, .225].includes(p.buffer.duration) && p.until - p.from > .18);
  expect(snares).toHaveLength(48);
  for (const [i, s] of snares.entries()) {
    expect(Math.round((s.from - intro) / RESULTS_TICK)).toBe(4 + 8 * i);
    expect(s.buffer!.duration).toBe(i % 2 ? .225 : .204);
  }
});

test('the kit is seeded and reused, with dry bass and two discrete stereo taps', () => {
  const a = card(), b = card();
  a.play().stop(); b.play().stop();
  const again = a.play();
  try {
    expect(a.samples.length).toBe(8);
    expect(a.samples.every(s => s.every(Number.isFinite) && Math.abs(s.at(-1)!) < .001)).toBe(true);
    expect(a.samples.map(s => Bun.hash.crc32(s))).toEqual(b.samples.map(s => Bun.hash.crc32(s)));
    const delays = a.parts.filter(p => p.kind === 'Delay' && p.to.size);
    const pair = a.parts.find(p => p.kind === 'ChannelMerger' && p.to.size)!;
    expect(delays.map(p => [p.delayTime.value, p.to.get(pair)])).toEqual([[.18605, 0], [.28005, 1]]);
    expect(a.parts.filter(p => p.to.has(a.bus))).toHaveLength(1);
    const firstLow = a.parts.find(p => p.wave && p.key === 36 && p.to.size)!;
    expect(firstLow.dest.dest.dest.to.size).toBe(1);
  } finally { again.stop(); }
  expect(a.parts.every(p => !p.to.size)).toBe(true);
});

test('the long kick settles below 50 Hz while the fixed bell answers the hat on the other side', () => {
  for (const rate of [44100, 48000]) {
    const { parts, play } = card(rate, Math.round((intro + bar) * rate));
    play();
    const hit = (ms: number) => parts.find(p => p.buffer && Math.round(p.buffer.duration * 1000) === ms)!;
    const drum = hit(285), x = drum.buffer!.getChannelData(0);
    const periods: number[] = [];
    let last = 0;
    for (let i = Math.ceil(rate * .005); i < x.length; i++) if (x[i - 1] <= 0 && x[i] > 0) {
      if (last) periods.push(rate / (i - last));
      last = i;
    }
    expect(periods[0]).toBeWithin(75, 113);
    expect(periods.at(-2)!).toBeWithin(47, 50);
    expect(drum.dest.dest.to.size).toBe(1);
    const hat = hit(218), bell = hit(172);
    expect(hat.dest.dest.dest.pan.value).toBeLessThan(-.3);
    expect(bell.dest.dest.dest.pan.value).toBeGreaterThan(.45);
    const y = bell.buffer!.getChannelData(0);
    function strength(hz: number) {
      let sine = 0, cosine = 0;
      for (let i = 0; i < y.length; i++) {
        const phase = 2 * Math.PI * hz * i / rate;
        sine += y[i] * Math.sin(phase); cosine += y[i] * Math.cos(phase);
      }
      return Math.hypot(sine, cosine);
    }
    const ring = strength(807);
    for (const f of [538, 1077, 1615]) expect(strength(f) / ring).toBeWithin(.12, .23);
    expect(strength(850)).toBeLessThan(ring * .17);
  }
});

test('live scheduling skips a long stall, resumes once and retires the entire graph on exit', () => {
  const start = spyOn(globalThis, 'setInterval'), clear = spyOn(globalThis, 'clearInterval');
  const { play, parts, state, advance } = card();
  const song = play();
  try {
    const wake = start.mock.calls[0][0] as () => void, epoch = parts.find(p => p.from < Infinity)!.from;
    expect(epoch).toBeWithin(.01, .05);
    let peak = 0;
    for (let t = .09; t < intro + loop + 1; t += .09) {
      advance(t); wake();
      const count = parts.length;
      wake(); expect(parts.length).toBe(count);
      const live = parts.filter(p => p.from < Infinity && p.to.size);
      expect(live.every(p => p.from <= t + .2)).toBe(true);
      peak = Math.max(peak, live.length);
    }
    expect(peak).toBeWithin(10, 44);
    state('suspended');
    expect(clear).toHaveBeenCalledWith(start.mock.results[0].value);
    const late = epoch + intro + 831 * loop - .052, count = parts.length;
    advance(late); state('running');
    const next = parts.slice(count).filter(p => p.from < Infinity);
    expect(next[0].from).toBeCloseTo(late + .052, 8);
    expect(next.every(p => p.from > late && p.from < late + .2)).toBe(true);
    expect(start).toHaveBeenCalledTimes(2);
    song.stop(); song.stop();
    expect(song.gain.gain.value).toBe(0);
    expect(clear).toHaveBeenCalledWith(start.mock.results[1].value);
    advance(late + 1);
    const ended = parts.length;
    wake(); state('running');
    expect(parts).toHaveLength(ended);
    expect(parts.every(p => !p.to.size)).toBe(true);
    const restart = play();
    state('suspended'); restart.stop(); play().stop();
    state('running'); play(); state('closed');
    expect(parts.every(p => !p.to.size)).toBe(true);
  } finally {
    song.stop();
    start.mockRestore(); clear.mockRestore();
  }
});
