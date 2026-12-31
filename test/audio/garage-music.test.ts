import { expect, spyOn, test } from 'bun:test';
import { GARAGE_BARS, GARAGE_TICK, garageLoopFrames, garageMusic } from '../../src/audio/garage-music';

const cycle = GARAGE_BARS * 16 * GARAGE_TICK;

class Param {
  value = 0; peak = 0;
  initialJump?: number;
  setValueAtTime(value: number, time: number) {
    if (!Number.isFinite(value + time) || time < 0) throw Error('Bad automation');
    this.initialJump ??= value - this.value;
    this.value = value; this.peak = Math.max(this.peak, value);
  }
  setTargetAtTime = this.setValueAtTime;
  linearRampToValueAtTime = this.setValueAtTime;
  exponentialRampToValueAtTime(value: number, time: number) {
    if (value <= 0) throw Error('Bad ramp');
    this.setValueAtTime(value, time);
  }
}

class Part {
  gain = new Param(); frequency = new Param(); detune = new Param(); Q = new Param();
  pan = new Param(); delayTime = new Param(); playbackRate = new Param();
  from = Infinity; until = Infinity; onended?: () => void;
  to = new Map<Part, number>();
  buffer?: AudioBuffer;
  constructor(readonly kind: string) {}
  connect(node: Part, output = 0, input = 0) { this.to.set(node, input); return node; }
  disconnect() { this.to.clear(); }
  start(t: number) { this.from = t; }
  stop(t = 0) { this.until = t; }
  setPeriodicWave() {}
}

/** Only the audio clock advances. Wake the live scheduler separately. */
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
    createPeriodicWave() { return {}; },
    ...Object.fromEntries(['Gain', 'BiquadFilter', 'Delay', 'StereoPanner', 'ChannelMerger', 'Oscillator', 'BufferSource']
      .map(kind => ['create' + kind, make(kind)])),
  });
  const bus = new Part('music');
  const play = (at = clock.currentTime) => garageMusic(clock as unknown as BaseAudioContext, bus as unknown as AudioNode, at);
  function advance(t: number) {
    clock.currentTime = t;
    for (const node of parts) if (node.until <= t && node.onended) {
      const end = node.onended; node.onended = undefined; end();
    }
  }
  function state(next: string) {
    clock.state = next; clock.dispatchEvent(new Event('statechange'));
  }
  return { parts, samples, clock, play, advance, state, bus };
}

// A natural sample tail rounds up to the next frame at the sound card's rate.
// Compare its nominal duration, and compare all scheduled gates to the microsecond.
function signature(p: Part) {
  let out = p;
  while (out.kind !== 'Gain') out = out.to.keys().next().value!;
  const seconds = p.until - p.from;
  const natural = p.buffer && Math.abs(seconds * p.playbackRate.value - p.buffer.duration) < 1e-7;
  return [p.kind, p.frequency.value, p.detune.value, p.playbackRate.value, out.gain.peak || out.gain.value,
    p.buffer && Math.round(p.buffer.duration * 1000), natural ? 0 : Math.round(seconds * 1e6)];
}

test('both rates keep the same attacks, accents, gates and pitch across the join', () => {
  expect(GARAGE_TICK * 4).toBeCloseTo(60 / 84.89, 10);
  expect(GARAGE_BARS).toBe(32);
  const patterns = [44100, 48000].map(rate => {
    const frames = garageLoopFrames(rate), seconds = frames / rate, start = .25;
    expect(frames).toBe(rate === 44100 ? 3989728 : 4342561);
    const { play, clock, parts } = card(rate, Math.round(start * rate) + 2 * frames);
    play(start);
    const voices = parts.filter(p => p.from < Infinity);
    const first = voices.filter(p => p.from < start + seconds);
    expect(first.length).toBeGreaterThan(1000);
    expect(first.every(p => p.until > p.from && !p.frequency.initialJump)).toBe(true);
    expect(first.some(p => p.until > start + seconds && p.buffer && p.buffer.duration > 1)).toBe(true);
    expect(first.some(p => p.until > start + seconds && p.kind === 'Oscillator')).toBe(true);
    function pattern(list: Part[], turn: number) {
      return list.map(p => [Math.round((p.from - start - turn * seconds) * rate), ...signature(p)]);
    }
    expect(pattern(voices.slice(first.length), 1)).toEqual(pattern(first, 0));
    const events = first.map(p => [Math.round((p.from - start) * 240 / GARAGE_TICK), ...signature(p)]);
    clock.dispatchEvent(new Event('complete'));
    expect(parts.every(p => !p.to.size)).toBe(true);
    return events;
  });
  expect(patterns[1]).toEqual(patterns[0]);
});

test('the break keeps the kick and backbeat when the monophonic bass leaves', () => {
  const { play, parts } = card(48000, garageLoopFrames(48000));
  play();
  const sources = parts.filter(p => p.from < Infinity);
  const step = (p: Part) => Math.round(p.from / GARAGE_TICK);
  const bass = sources.filter(p => p.kind === 'Oscillator' && p.frequency.initialJump === 0 && p.frequency.value < 110);
  const kick = sources.filter(p => p.buffer?.duration === .412);
  const cracks = sources.filter(p => p.buffer?.duration === .333 && p.until - p.from > .25);
  expect(bass[0].frequency.value).toBeCloseTo(54.3, 1);
  expect(bass.every((p, i) => !i || p.from >= bass[i - 1].until)).toBe(true);
  expect(kick.slice(0, 8).map(step)).toEqual([0, 6, 9, 14, 16, 19, 24, 27]);
  expect(cracks.map(step)).toEqual(Array.from({ length: 64 }, (_, i) => i * 8 + 4));
  const middle = (p: Part) => step(p) >= 18 * 16 && step(p) < 24 * 16;
  expect(kick.filter(middle).length).toBeGreaterThan(16);
  expect(bass.filter(middle).map(step)).toEqual([23 * 16 + 12]); // one bend into the return
  expect(bass.some(p => step(p) === 24 * 16)).toBe(true);
});

test('the hollow voice hands the last A to the echo, then answers an octave lower with the bass', () => {
  const { parts, play, clock } = card(48000, garageLoopFrames(48000));
  play();
  const pipes = parts.filter(p => p.kind === 'Oscillator' && p.detune.value === 3);
  const step = (p: Part) => Math.round(p.from / GARAGE_TICK);
  // The low A speaks through the second harmonic of the reed.
  const bar = (i: number) => pipes.filter(p => Math.floor(step(p) / 16) === i)
    .map(p => [step(p) % 16, p.frequency.value === 110 ? 0 : Math.round(12 * Math.log2(p.frequency.value / 220))]);
  const theme = [[2, 0], [5, 7], [9, 5], [10, 4], [14, 2], [15, 0]];
  expect(bar(16)).toEqual([[2, 0], [5, 7], [9, 5], [10, 3]]);
  expect(bar(20)).toEqual(theme.map(([s, pitch]) => [s, pitch + 12]));
  expect(bar(21)[0][0]).toBe(3);
  expect(bar(24)).toEqual(theme);
  clock.dispatchEvent(new Event('complete'));
});

test('one dry output and four darkening repeats, each 10 ms later on the right', () => {
  const { parts, play, bus } = card();
  const song = play();
  try {
    expect(song.gain.gain.value).toBe(.9);
    const delays = parts.filter(p => p.kind === 'Delay');
    const pair = parts.find(p => p.kind === 'ChannelMerger')!;
    const right = delays.find(p => p.delayTime.value === .01)!;
    expect(right.to.get(pair)).toBe(1);
    expect(right.to.size).toBe(1);
    const taps = delays.filter(p => p !== right);
    expect(taps).toHaveLength(4);
    for (const [i, tap] of taps.entries()) {
      expect(tap.delayTime.value).toBe(.35);
      expect(tap.to.get(pair)).toBe(0);
      expect(tap.to.has(right)).toBe(true);
      if (i === 3) { expect(tap.to.size).toBe(2); continue; }
      const dim = [...tap.to.keys()].find(p => p.kind === 'BiquadFilter')!;
      const trim = [...dim.to.keys()][0];
      expect(trim.to.has(taps[i + 1])).toBe(true);
      expect(trim.gain.value).toBeWithin(.18, .28);
    }
    expect(parts.filter(p => p.to.has(bus))).toHaveLength(1);
  } finally { song.stop(); }
});

test('the kit is seeded, finite and reused on restart, with a swelling open hat', () => {
  const a = card(), b = card();
  a.play().stop(); b.play().stop();
  a.play().stop();
  expect(a.samples.length).toBeGreaterThan(8);
  expect(a.samples.map(s => Bun.hash.crc32(s))).toEqual(b.samples.map(s => Bun.hash.crc32(s)));
  expect(a.samples.every(s => s.every(Number.isFinite) && s.some(x => Math.abs(x) > .01))).toBe(true);
  const open = a.samples.find(s => s.length === 48000 * .296)!;
  const power = (start: number) => open.slice(start * 48, (start + 20) * 48).reduce((p, x) => p + x * x, 0);
  expect(power(80)).toBeGreaterThan(power(0) * 3);
  expect(a.parts.every(p => !p.to.size)).toBe(true);
});

test('bounded live lookahead, no backlog after a stall and no duplicate timer after suspension', () => {
  const start = spyOn(globalThis, 'setInterval'), clear = spyOn(globalThis, 'clearInterval');
  const { play, parts, advance, state } = card();
  const song = play();
  try {
    const wake = start.mock.calls[0][0] as () => void;
    const first = parts.filter(p => p.from < Infinity);
    expect(first.length).toBeGreaterThan(2);
    expect(first.every(p => p.from > 0 && p.from < .2)).toBe(true);
    let peak = 0;
    for (let t = .08; t < cycle + .5; t += .08) {
      advance(t); wake();
      const count = parts.length;
      wake(); expect(parts.length).toBe(count);
      peak = Math.max(peak, parts.filter(p => p.from < Infinity && p.to.size).length);
    }
    expect(peak).toBeWithin(8, 40);
    expect(first.every(p => !p.to.size)).toBe(true);
    state('suspended');
    expect(clear).toHaveBeenCalledWith(start.mock.results[0].value);
    const late = first[0].from + cycle * 321 + GARAGE_TICK * 3.5, count = parts.length;
    advance(late); state('running');
    const later = parts.slice(count).filter(p => p.from < Infinity);
    expect(later.length).toBeGreaterThan(0);
    expect(later.every(p => p.from > late && p.from < late + .2)).toBe(true);
    expect(later[0].from).toBeCloseTo(first[0].from + cycle * 321 + GARAGE_TICK * (4 + 3 / 240), 8);
    song.stop(); song.stop();
    expect(clear).toHaveBeenCalledWith(start.mock.results[1].value);
    expect(song.gain.gain.value).toBe(0);
    advance(late + 1);
    const ended = parts.length;
    wake(); state('running');
    expect(parts).toHaveLength(ended);
    expect(parts.every(p => !p.to.size)).toBe(true);
    const restart = play();
    state('suspended'); restart.stop();
    play().stop(); state('running');
    expect(parts.every(p => !p.to.size)).toBe(true);
    play(); state('closed');
    expect(parts.every(p => !p.to.size)).toBe(true);
  } finally {
    song.stop(); start.mockRestore(); clear.mockRestore();
  }
});
