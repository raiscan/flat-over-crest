import { expect, spyOn, test } from 'bun:test';
import { SHED_BARS, SHED_TICK, renderShedMusic, shedMusic } from '../../src/audio/shed-music';

const cycle = SHED_BARS * 16 * SHED_TICK;

class Param {
  value = 0;
  last = -1;
  setValueAtTime(value: number, time: number) {
    if (!Number.isFinite(value + time) || time < 0 || time < this.last) throw Error('Invalid automation');
    this.last = time;
    this.value = value;
  }
  linearRampToValueAtTime = this.setValueAtTime;
  setTargetAtTime = this.setValueAtTime;
  exponentialRampToValueAtTime(value: number, time: number) {
    if (value <= 0) throw Error('Invalid exponential ramp');
    this.setValueAtTime(value, time);
  }
}

class Node {
  gain = new Param(); frequency = new Param(); detune = new Param(); Q = new Param();
  pan = new Param(); playbackRate = new Param();
  from?: number; until = Infinity; onended?: () => void;
  buffer?: AudioBuffer; wave?: Float32Array;
  to = new Set<Node | Param>();
  constructor(readonly kind: string) {}
  connect(node: Node | Param) { this.to.add(node); return node; }
  disconnect() { this.to.clear(); }
  start(t: number) { this.from = t; }
  stop(t = 0) { this.until = t; }
  setPeriodicWave(wave: Float32Array) { this.wave = wave; }
}

function card(seconds?: number, sampleRate = 48000) {
  const parts: Node[] = [], samples: Float32Array[] = [], waves: Float32Array[] = [];
  const make = (kind: string) => () => {
    const node = new Node(kind); parts.push(node); return node;
  };
  const clock = Object.assign(new EventTarget(), {
    sampleRate, currentTime: 0, state: 'running',
    ...(seconds ? { length: Math.round(seconds * sampleRate), startRendering() {} } : {}),
    createBuffer(channels: number, frames: number) {
      const data = Array.from({ length: channels }, () => new Float32Array(frames));
      samples.push(...data);
      return { duration: frames / sampleRate, getChannelData: (i: number) => data[i] };
    },
    createPeriodicWave(_: Float32Array, wave: Float32Array) { waves.push(wave); return wave; },
    ...Object.fromEntries(['Gain', 'BiquadFilter', 'StereoPanner', 'Convolver', 'Oscillator', 'BufferSource']
      .map(kind => ['create' + kind, make(kind)])),
  });
  const bus = new Node('music');
  const play = (time = clock.currentTime) => shedMusic(clock as unknown as BaseAudioContext, bus as unknown as AudioNode, time);
  function advance(t: number) {
    clock.currentTime = t;
    for (const p of parts) if (p.until <= t) p.onended?.();
  }
  function state(next: string) {
    clock.state = next; clock.dispatchEvent(new Event('statechange'));
  }
  function notes(at: number, duration = cycle) {
    return parts.filter(p => p.from !== undefined && p.from >= at && p.from < at + duration && p.until < Infinity).map(p => [
      Math.round((p.from! - at) * 1e6), Math.round((p.until - p.from!) * 1e6), p.kind,
      p.frequency.value, p.playbackRate.value, p.detune.value, p.wave && waves.indexOf(p.wave),
      p.buffer && samples.indexOf(p.buffer.getChannelData(0)),
    ]);
  }
  return { play, advance, state, notes, parts, clock, samples, waves, bus };
}

test('two complete turns on one audio clock with a held pickup, one shared room and a continuous motor', () => {
  expect(4 * SHED_TICK).toBeCloseTo(60 / 90, 10);
  expect(cycle * 48000).toBe(4096000);
  expect(cycle * 44100).toBe(3763200);
  const start = .47, { play, parts, notes, clock } = card(start + 2 * cycle + .08);
  play(start);
  const motor = parts.filter(p => p.from !== undefined && p.until === Infinity);
  expect(motor).toHaveLength(1);
  expect(motor[0].frequency.value * cycle).toBeCloseTo(Math.round(motor[0].frequency.value * cycle), 9);
  expect(parts.filter(p => p.kind === 'Convolver')).toHaveLength(1);
  const voices = parts.filter(p => p.from !== undefined && p.until < Infinity);
  expect(notes(start).length).toBeGreaterThan(1200);
  expect(notes(start + cycle)).toEqual(notes(start));
  expect(notes(start + 2 * cycle)).toEqual(notes(start, .08));
  const high = voices.filter(p => p.wave?.[4] === 1);
  expect(high.some(p => p.from! < start + cycle && p.until > start + cycle)).toBe(true);
  expect(high.every(p => p.wave![1] > .3 && p.wave![1] < .55 && p.wave![2] < .08)).toBe(true);
  const section = (p: Node) => Math.floor((p.from! - start) / cycle * 8) % 8;
  expect(voices.filter(p => p.wave && section(p) === 5 && p.frequency.value >= 450).length).toBeGreaterThan(20);
  expect(voices.some(p => p.wave && section(p) === 6 && p.frequency.value >= 600)).toBe(false);
  clock.dispatchEvent(new Event('complete'));
  expect(parts.every(p => !p.to.size)).toBe(true);
});

test('the organ moves the title across the bar line and takes it back from the piano', () => {
  const { play, parts, clock, samples } = card(cycle);
  play();
  const organ = new Map<number, number>(), piano = new Map<number, number>();
  // The upper piano bank starts at D4 and samples every fourth semitone.
  const keys = samples.filter(data => data.length === clock.sampleRate * .52);
  for (const p of parts) {
    if (p.from === undefined) continue;
    const step = Math.round(p.from / SHED_TICK);
    if (p.wave?.[4] === 1) {
      const key = Math.round(69 + 12 * Math.log2(p.frequency.value / 440));
      organ.set(step, Math.max(organ.get(step) ?? 0, key));
    }
    const i = p.buffer ? keys.indexOf(p.buffer.getChannelData(0)) : -1;
    if (i >= 0) piano.set(step, 62 + i * 4 + Math.round(12 * Math.log2(p.playbackRate.value)));
  }
  const tune = (hand: Map<number, number>, bar: number, start: number) =>
    [0, 3, 7, 8, 12, 13].map(s => hand.get(bar * 16 + start + s));
  const home = [67, 74, 72, 71, 69, 67];
  expect(tune(organ, 0, 6)).toEqual(home);
  expect(tune(organ, 6, 1)).toEqual([60, 67, 65, 63, 62, 60]);
  expect(tune(organ, 14, 2)).toEqual(home);
  expect(tune(organ, 17, 1)).toEqual([60, 67, 65, 64, 62, 60]);
  expect(tune(piano, 27, 2)).toEqual(home);
  expect(tune(organ, 28, 6)).toEqual(home);
  clock.dispatchEvent(new Event('complete'));
});

test('a long capture queues the same notes in smaller batches between offline clock pauses', async () => {
  const a = card(9.25), b = card(9.25);
  const pauses: number[] = [], sizes: number[] = [];
  a.play();
  const clock = Object.assign(b.clock, {
    async suspend(at: number) { pauses.push(at); },
    async startRendering() { sizes.push(b.parts.length); },
    async resume() { sizes.push(b.parts.length); },
  });
  await renderShedMusic(clock as unknown as OfflineAudioContext, b.bus as unknown as AudioNode);
  expect(pauses).toEqual([4, 8]);
  expect(sizes[0]).toBeLessThan(sizes[1]);
  expect(sizes[1]).toBeLessThan(sizes[2]);
  const schedule = (p: Node) => [p.kind, p.from, p.until, p.frequency.value, p.playbackRate.value];
  expect(b.parts.map(schedule)).toEqual(a.parts.map(schedule));
  for (const { parts, clock } of [a, b]) {
    clock.dispatchEvent(new Event('complete'));
    expect(parts.every(p => !p.to.size)).toBe(true);
  }
});

test('small deterministic sound bank per context, including the room at both sample rates', () => {
  for (const rate of [44100, 48000]) {
    const a = card(undefined, rate), b = card(undefined, rate);
    a.play().stop(); b.play().stop();
    const size = a.samples.length;
    expect(size).toBeGreaterThan(12);
    expect(a.samples.reduce((n, x) => n + x.length, 0)).toBeLessThan(rate * 20);
    expect(a.samples.every(x => x.every(Number.isFinite) && x.some(v => Math.abs(v) > .005))).toBe(true);
    expect(a.samples.map(x => Bun.hash.crc32(x))).toEqual(b.samples.map(x => Bun.hash.crc32(x)));
    const room = a.parts.find(p => p.kind === 'Convolver')!.buffer!;
    for (const side of [0, 1]) {
      const x = room.getChannelData(side);
      expect(x.slice(0, rate * .01).every(v => v === 0)).toBe(true);
      expect(x.reduce((sum, v) => sum + v * v, 0)).toBeCloseTo(1, 6);
    }
    a.play().stop();
    expect(a.samples).toHaveLength(size);
    expect(a.parts.every(p => !p.to.size)).toBe(true);
  }
});

test('lookahead skips missed attacks, survives suspension and retires voices and timers on exit', () => {
  const start = spyOn(globalThis, 'setInterval'), clear = spyOn(globalThis, 'clearInterval');
  const { play, parts, bus, state, advance, notes, clock } = card();
  const song = play();
  try {
    const wake = start.mock.calls[0][0] as () => void;
    const first = parts.filter(p => p.from !== undefined);
    expect(first.length).toBeGreaterThan(3);
    expect(first.every(p => p.from! > 0 && p.from! < .23)).toBe(true);
    const epoch = first[0].from!;
    state('suspended');
    expect(clear).toHaveBeenCalledWith(start.mock.results[0].value);
    const count = parts.length;
    state('running');
    expect(parts).toHaveLength(count);
    const late = epoch + 91 * cycle + 3.42 * SHED_TICK;
    advance(late);
    wake();
    const later = parts.slice(count).filter(p => p.from !== undefined);
    expect(later.length).toBeGreaterThan(0);
    expect(later.every(p => p.from! > late && p.from! < late + .23)).toBe(true);
    let peak = 0;
    for (let t = late + .1; t < late + cycle + .2; t += .1) {
      advance(t); wake();
      const n = parts.length;
      wake();
      expect(parts).toHaveLength(n);
      peak = Math.max(peak, parts.filter(p => p.from !== undefined && p.to.size).length);
    }
    // A whole turn after the stall must match the same span of a fresh offline render.
    const reference = card(cycle + 1);
    reference.play();
    expect(notes(late)).toEqual(reference.notes(3.42 * SHED_TICK));
    reference.clock.dispatchEvent(new Event('complete'));
    expect(peak).toBeWithin(10, 45);
    expect(parts.filter(p => p.to.has(bus))).toHaveLength(1);
    song.stop(); song.stop();
    expect(song.gain.gain.value).toBe(0);
    expect(first[0].until).toBeGreaterThan(clock.currentTime);
    expect(clear).toHaveBeenCalledWith(start.mock.results[1].value);
    advance(clock.currentTime + 1);
    state('running');
    expect(start).toHaveBeenCalledTimes(2);
    expect(parts.every(p => !p.to.size)).toBe(true);
    const resumed = play();
    advance(clock.currentTime + .1); state('suspended'); resumed.stop();
    play().stop(); state('running');
    expect(parts.every(p => !p.to.size)).toBe(true);
    play(); state('closed');
    expect(parts.every(p => !p.to.size)).toBe(true);
  } finally {
    song.stop();
    start.mockRestore(); clear.mockRestore();
  }
});
