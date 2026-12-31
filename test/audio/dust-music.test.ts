import { expect, spyOn, test } from 'bun:test';
import { DUST_BARS, DUST_TICK, dustMusic } from '../../src/audio/dust-music';

const cycle = DUST_BARS * 16 * DUST_TICK;
class Param {
  value = 0; initialJump?: number;
  setValueAtTime(value: number, time: number) {
    if (!Number.isFinite(value + time) || time < 0) throw Error('Invalid automation');
    this.initialJump ??= value - this.value;
    this.value = value;
  }
  linearRampToValueAtTime = this.setValueAtTime;
  setTargetAtTime = this.setValueAtTime;
  exponentialRampToValueAtTime(value: number, time: number) {
    if (value <= 0) throw Error('Invalid pitch');
    this.setValueAtTime(value, time);
  }
}
class Part {
  gain = new Param(); frequency = new Param(); detune = new Param(); Q = new Param();
  delayTime = new Param(); pan = new Param(); playbackRate = new Param();
  type?: string; buffer?: AudioBuffer; from = Infinity; until = Infinity; onended?: () => void;
  to = new Set<Part>();
  constructor(readonly kind: string) {}
  connect(node: Part) { this.to.add(node); return node; }
  disconnect() { this.to.clear(); }
  setPeriodicWave() {}
  start(t: number) { this.from = t; }
  stop(t = 0) { this.until = t; }
}

/** Run the audio clock independently of the wake-up timer. */
function card(sampleRate = 48000, frames?: number) {
  const parts: Part[] = [], samples: Float32Array[] = [];
  const make = (kind: string) => () => {
    const part = new Part(kind); parts.push(part); return part;
  };
  const clock = Object.assign(new EventTarget(), {
    currentTime: 0, state: 'running', sampleRate,
    ...(frames ? { length: frames, startRendering() {} } : {}),
    createBuffer(channels: number, frames: number) {
      const data = Array.from({ length: channels }, () => new Float32Array(frames));
      samples.push(...data);
      return { duration: frames / sampleRate, getChannelData: (i: number) => data[i] };
    },
    createPeriodicWave() { return {}; },
    ...Object.fromEntries(['Gain', 'BiquadFilter', 'StereoPanner', 'ChannelMerger', 'Delay', 'Convolver', 'WaveShaper', 'Oscillator', 'BufferSource']
      .map(kind => ['create' + kind, make(kind)])),
  });
  const bus = new Part('music');
  const play = (at = clock.currentTime) => dustMusic(clock as unknown as BaseAudioContext, bus as unknown as AudioNode, at);
  function state(value: string) {
    clock.state = value; clock.dispatchEvent(new Event('statechange'));
  }
  function advance(now: number) {
    clock.currentTime = now;
    for (const p of parts) if (p.until <= now) p.onended?.();
  }
  return { play, clock, parts, samples, bus, state, advance };
}

test('each attack repeats on the same frame, with one downbeat and ringing voices over each join', () => {
  expect(DUST_BARS).toBe(44);
  expect(DUST_TICK * 4).toBeCloseTo(60 / 125, 12);
  expect(cycle).toBeCloseTo(84.48, 12);
  for (const rate of [44100, 48000]) {
    const n = Math.round(cycle * rate), start = rate / 4;
    expect(n).toBe(rate === 44100 ? 3725568 : 4055040);
    const { play, parts, clock } = card(rate, start + n * 2 + 1);
    play(start / rate);
    const notes = parts.filter(p => p.from < Infinity && p.until < Infinity);
    const frame = (p: Part) => Math.round(rate * p.from) - start;
    expect(notes.every(p => p.from < p.until && !p.frequency.initialJump)).toBe(true);
    expect(notes.every(p => Math.abs(p.from * rate - frame(p) - start) < 1e-7)).toBe(true);
    const first = notes.filter(p => frame(p) < n);
    expect(first.length).toBeGreaterThan(1000);
    expect(first.some(p => p.until * rate > start + n)).toBe(true);
    const pattern = (turn: number) => notes.filter(p => Math.floor(frame(p) / n) === turn)
      .map(p => [frame(p) % n, p.kind, p.frequency.value, p.playbackRate.value, p.buffer?.duration, Math.round((p.until - p.from) * rate)]);
    expect(pattern(1)).toEqual(pattern(0));
    expect(pattern(2)).toEqual(pattern(0).filter(([frame]) => !frame));
    const downbeats = notes.filter(p => Math.round(1000 * (p.buffer?.duration ?? 0)) === 194 && frame(p) % n === 0);
    expect(downbeats.map(frame)).toEqual([0, n, 2 * n]);
    // The backbeat is four milliseconds late, rounded once against the origin.
    const snare = first.find(p => Math.round(1000 * (p.buffer?.duration ?? 0)) === 230)!;
    expect(frame(snare)).toBe(Math.round(.484 * rate));
    clock.dispatchEvent(new Event('complete'));
    expect(parts.every(p => !p.to.size)).toBe(true);
  }
});

test('the break and pedal leave four bars to the moving fifth, then return together', () => {
  const { play, parts } = card(48000, 4055040);
  play();
  const step = (p: Part) => Math.round(p.from / DUST_TICK);
  const hits = parts.filter(p => p.kind === 'BufferSource' && p.buffer?.duration === .194);
  const low = parts.filter(p => p.kind === 'Oscillator' && p.frequency.value >= 40 && p.frequency.value < 80);
  expect(hits.slice(0, 9).map(step)).toEqual([0, 3, 7, 8, 11, 16, 22, 25, 30]);
  expect(low[0].frequency.value).toBeCloseTo(41.203, 3);
  expect(parts.some(p => p.from === 0 && p.buffer?.duration === .073)).toBe(true); // the pick
  expect(parts.some(p => p.from === 0 && Math.abs(p.frequency.value - 164.81) < .01)).toBe(true);
  for (const line of [hits, low]) {
    expect(line.every((p, i) => !i || p.from >= line[i - 1].until)).toBe(true);
    expect(line.filter(p => step(p) >= 20 * 16 && step(p) <= 24 * 16).map(step)).toEqual([24 * 16]);
  }
  const backbeats = parts.filter(p => p.buffer?.duration === .23 && p.until - p.from > .2);
  expect(backbeats.map(step)).toEqual(Array.from({ length: 88 }, (_, i) => 4 + i * 8)
    .filter(s => s < 20 * 16 || s >= 24 * 16));
  const held = parts.filter(p => p.from === 0 && p.until === Infinity);
  expect(held.some(p => Math.abs(p.frequency.value - 493.88) < .01)).toBe(true);
  expect(held.some(p => Math.abs(p.frequency.value - 5.5) < .01)).toBe(true);
  for (const p of held) expect(p.frequency.value * cycle).toBeCloseTo(Math.round(p.frequency.value * cycle), 7);
  expect(parts.filter(p => p.type === 'allpass')).toHaveLength(6);
});

test('the voice asks four notes, answers in minor and passes the last pair up at the summit', () => {
  const { play, parts } = card(48000, 4055040);
  play();
  // Follow the undoubled pitch into the two formants, after the sustained bow on beat one.
  const calls = parts.filter(p => p.kind === 'Oscillator' && !p.detune.value && [...p.to][0]?.type === 'peaking');
  const step = (p: Part) => Math.round(p.from / DUST_TICK);
  const phrase = (bar: number) => calls.filter(p => Math.floor(step(p) / 16) === bar && step(p) % 16)
    .map(p => [step(p) % 16, Math.round(69 + 12 * Math.log2(p.frequency.value / 440))]);
  const minor = [[2, 64], [5, 71], [9, 57], [10, 55], [14, 66], [15, 64]];
  expect(phrase(12)).toEqual(minor.slice(0, 4));
  expect(phrase(16)).toEqual(minor);
  expect(phrase(36)).toEqual([[2, 64], [5, 71], [9, 69], [10, 68], [14, 78], [15, 76]]);
  const high = calls.find(p => step(p) === 36 * 16 + 15)!;
  expect(high.until - high.from).toBeGreaterThan(16 * DUST_TICK);
});

test('one seeded kit per context and no open paths after quick exits', () => {
  const a = card(), b = card();
  a.play().stop(); b.play().stop();
  const count = a.samples.length;
  expect(count).toBeGreaterThan(8);
  a.play().stop();
  expect(a.samples).toHaveLength(count);
  expect(a.samples.every(x => x.every(Number.isFinite) && x.some(y => Math.abs(y) > .01))).toBe(true);
  expect(a.samples.map(x => Bun.hash.crc32(x))).toEqual(b.samples.map(x => Bun.hash.crc32(x)));
  expect(a.parts.every(p => !p.to.size)).toBe(true);
});

test('bounded live queue through the turn, suspension, a long stall and re-entry', () => {
  const start = spyOn(globalThis, 'setInterval'), clear = spyOn(globalThis, 'clearInterval');
  const { play, parts, bus, state, advance } = card();
  const song = play();
  try {
    const wake = start.mock.calls[0][0] as () => void, origin = parts.find(p => p.from < Infinity)!.from;
    expect(origin).toBeGreaterThan(0);
    expect(parts.every(p => p.from === Infinity || p.from < .15)).toBe(true);
    let peak = 0;
    for (let t = .08; t < cycle + .4; t += .08) {
      advance(t); wake();
      const count = parts.length;
      wake(); expect(parts).toHaveLength(count);
      peak = Math.max(peak, parts.filter(p => p.from < Infinity && p.to.size).length);
    }
    expect(peak).toBeWithin(10, 45);
    expect(parts.filter(p => p.to.has(bus))).toHaveLength(1);
    state('suspended');
    expect(clear).toHaveBeenCalledWith(start.mock.results[0].value);
    const late = origin + cycle * 230 + 3.5 * DUST_TICK, before = parts.length;
    advance(late); state('running');
    expect(start).toHaveBeenCalledTimes(2);
    const queued = parts.slice(before).filter(p => p.from < Infinity);
    expect(queued.length).toBeGreaterThan(0);
    expect(queued.every(p => p.from > late && p.from < late + .15)).toBe(true);
    expect(queued[0].from).toBeCloseTo(origin + cycle * 230 + 4 * DUST_TICK + .003, 8);
    song.stop(); song.stop();
    expect(song.gain.gain.value).toBe(0);
    expect(clear).toHaveBeenCalledWith(start.mock.results[1].value);
    advance(late + 1);
    const count = parts.length;
    wake(); state('running');
    expect(parts).toHaveLength(count);
    expect(parts.every(p => !p.to.size)).toBe(true);
    const next = play();
    state('suspended'); next.stop(); play().stop();
    state('running'); play(); state('closed');
    expect(parts.every(p => !p.to.size)).toBe(true);
  } finally {
    song.stop(); start.mockRestore(); clear.mockRestore();
  }
});
