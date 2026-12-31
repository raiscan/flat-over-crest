import { expect, spyOn, test } from 'bun:test';
import { MENU_BARS, MENU_TICK, menuMusic } from '../../src/audio/menu-music';
import { RallyAudio } from '../../src/audio/mixer';

const cycle = MENU_BARS * 16 * MENU_TICK;

class Param {
  value = 0;
  first?: number;
  initialJump?: number;
  setValueAtTime(value: number, time: number) {
    if (!Number.isFinite(value + time) || time < 0) throw Error('Bad automation');
    this.first ??= value;
    this.initialJump ??= value - this.value;
    this.value = value;
  }
  linearRampToValueAtTime = this.setValueAtTime;
  setTargetAtTime = this.setValueAtTime;
  exponentialRampToValueAtTime(value: number, time: number) {
    if (value <= 0) throw Error('Exponential ramp to zero');
    this.setValueAtTime(value, time);
  }
}

class Part {
  gain = new Param(); frequency = new Param(); detune = new Param(); Q = new Param();
  delayTime = new Param(); pan = new Param(); playbackRate = new Param();
  from?: number; until = Infinity; onended?: () => void;
  to = new Set<Part>();
  buffer?: AudioBuffer;
  constructor(readonly kind: string) {}
  connect(node: Part) { this.to.add(node); return node; }
  disconnect() { this.to.clear(); }
  start(t: number) { this.from = t; }
  stop(t = 0) { this.until = t; }
  setPeriodicWave() {}
}

/** Advance audio time independently of the timer that wakes up the scheduler. */
function card(seconds?: number, sampleRate = 44100) {
  const parts: Part[] = [], sounds: Float32Array[] = [];
  const make = (kind: string) => () => {
    const part = new Part(kind); parts.push(part); return part;
  };
  const clock = Object.assign(new EventTarget(), {
    currentTime: 0, state: 'running', sampleRate,
    ...(seconds ? { length: Math.round(seconds * sampleRate), startRendering() {} } : {}),
    createBuffer(channels: number, frames: number) {
      const data = Array.from({ length: channels }, () => new Float32Array(frames));
      sounds.push(...data);
      return { duration: frames / sampleRate, getChannelData: (i: number) => data[i] };
    },
    createPeriodicWave() { return {}; },
    ...Object.fromEntries(['Gain', 'BiquadFilter', 'Delay', 'StereoPanner', 'ChannelMerger', 'Convolver', 'WaveShaper', 'Oscillator', 'BufferSource']
      .map(kind => ['create' + kind, make(kind)])),
  });
  const bus = new Part('music'), ctx = clock as unknown as BaseAudioContext;
  const play = (at = clock.currentTime) => menuMusic(ctx, bus as unknown as AudioNode, at);
  function advance(t: number) {
    clock.currentTime = t;
    for (const part of parts) if (part.until <= t) part.onended?.();
  }
  function state(next: string) {
    clock.state = next;
    clock.dispatchEvent(new Event('statechange'));
  }
  return { clock, bus, ctx, parts, sounds, play, advance, state };
}

test('two complete turns on one straight grid, including the sends and release over the join', () => {
  expect(4 * MENU_TICK).toBeCloseTo(60 / 134, 10);
  expect(cycle).toBeCloseTo(85.97014925, 7);
  const start = .53, { play, parts, clock } = card(start + 2 * cycle + MENU_TICK / 2);
  play(start);
  const anchor = parts.find(p => p.from === start && p.until === Infinity)!;
  expect(anchor.frequency.value).toBeCloseTo(73.42, 2);
  expect(anchor.frequency.value * cycle).toBeCloseTo(Math.round(anchor.frequency.value * cycle), 8);
  const voices = parts.filter(p => p.from !== undefined && p.until < Infinity);
  // Each oscillator is already at the starting pitch when its first audio block begins.
  const synths = voices.filter(p => p.kind === 'Oscillator');
  expect(synths.length).toBeGreaterThan(0);
  expect(synths.every(p => (p.frequency.initialJump ?? 0) === 0 && (p.detune.initialJump ?? 0) === 0)).toBe(true);
  const notes = voices.map(p => {
    const step = (p.from! - start) / MENU_TICK;
    expect(Math.abs(step - Math.round(step))).toBeLessThan(1e-9);
    return [Math.round(step), p.kind, p.frequency.value, p.playbackRate.value, p.buffer?.duration, Math.round((p.until - p.from!) * 1e6)];
  });
  const turn = MENU_BARS * 16;
  const first = notes.filter(([i]) => Number(i) < turn);
  const second = notes.filter(([i]) => Number(i) >= turn && Number(i) < 2 * turn);
  expect(first.length).toBeGreaterThan(1000);
  expect(second.map(([i, ...note]) => [Number(i) - turn, ...note])).toEqual(first);
  expect(notes.filter(([i]) => i === 2 * turn).length).toBe(first.filter(([i]) => !i).length);
  expect(voices.some(p => p.from! < start + cycle && p.until > start + cycle)).toBe(true);
  expect(parts.filter(n => n.kind === 'Convolver')).toHaveLength(1);
  expect(parts.filter(n => n.kind === 'Delay')).toHaveLength(2);
  clock.dispatchEvent(new Event('complete'));
  expect(parts.every(p => !p.to.size)).toBe(true);
});

test('the title jumps a fifth, answers in major and climbs an octave only once', () => {
  const { play, parts, clock } = card(cycle);
  play();
  // Follow one of the two detuned saws to the end of each pitch slide.
  const lead = parts.filter(p => p.kind === 'Oscillator' && p.detune.value === 8);
  const step = (p: Part) => Math.round(p.from! / MENU_TICK);
  const key = (p: Part) => Math.round(69 + 12 * Math.log2(p.frequency.value / 440));
  const bar = (i: number) => lead.filter(p => Math.floor(step(p) / 16) === i).map(p => [step(p) % 16, key(p)]);
  const theme = [[2, 62], [5, 69], [9, 67], [10, 65], [14, 64], [15, 62]];
  expect(bar(4)).toEqual(theme);
  expect(bar(6).slice(0, 4)).toEqual([[2, 62], [5, 69], [9, 67], [10, 66]]);
  expect(bar(40)).toEqual(theme.map(([s, pitch]) => [s, pitch + 12]));
  expect(lead.filter(p => key(p) === 81)).toHaveLength(1);
  // A long scoop would swallow the high D before the leap to A.
  const d = lead.find(p => step(p) === 40 * 16 + 2)!.frequency;
  expect(Math.abs(12 * Math.log2(d.first! / d.value))).toBeLessThan(1);
  clock.dispatchEvent(new Event('complete'));
});

test('the drum kit is repeatable across contexts and reused on restart', () => {
  const a = card(), b = card();
  a.play().stop(); b.play().stop();
  const size = a.sounds.length;
  expect(size).toBeGreaterThan(5);
  a.play().stop();
  expect(a.sounds).toHaveLength(size);
  expect(a.sounds.every(s => s.every(Number.isFinite) && s.some(x => Math.abs(x) > .01))).toBe(true);
  expect(a.sounds.map(s => Bun.hash.crc32(s))).toEqual(b.sounds.map(s => Bun.hash.crc32(s)));
  expect(a.parts.every(p => !p.to.size)).toBe(true);
});

test('the kick drops through the bass and dies away at both common sample rates', () => {
  for (const rate of [44100, 48000]) {
    const { parts, play } = card(undefined, rate);
    const song = play();
    const drum = parts.find(p => p.kind === 'BufferSource')!.buffer!;
    const x = drum.getChannelData(0);
    expect(drum.duration).toBeWithin(.15, .2);
    // Skip the noisy tip and time successive upward crossings of the drum skin.
    const periods: number[] = [];
    let last = 0;
    for (let i = Math.ceil(.01 * rate); i < x.length; i++) if (x[i - 1] <= 0 && x[i] > 0) {
      if (last) periods.push((i - last) / rate);
      last = i;
    }
    expect(1 / periods[0]).toBeWithin(90, 145);
    expect(1 / periods.at(-2)!).toBeWithin(50, 61);
    expect(Math.abs(x.at(-1)!)).toBeLessThan(.001);
    song.stop();
  }
});

test('live lookahead is bounded, skips missed hits, resumes once and retires the whole graph', () => {
  const { play, parts, state, advance, clock } = card();
  const song = play(), first = parts.filter(p => p.from !== undefined);
  const epoch = first[0].from!;
  expect(first.length).toBeGreaterThan(1);
  expect(first.every(p => p.from! > 0 && p.from! <= .2)).toBe(true);
  state('suspended');
  const count = parts.length;
  state('running');
  expect(parts).toHaveLength(count);
  const late = epoch + 188 * cycle + MENU_TICK * 3.35;
  advance(late);
  state('running');
  const later = parts.slice(count).filter(p => p.from !== undefined);
  expect(later.length).toBeGreaterThan(1);
  expect(later.every(p => p.from! > late && p.from! < late + .21)).toBe(true);
  expect(later[0].from!).toBeCloseTo(epoch + 188 * cycle + MENU_TICK * 4, 8);
  expect(first.slice(1).every(p => !p.to.size)).toBe(true);
  song.stop(); song.stop();
  expect(song.gain.gain.value).toBe(0);
  expect(first[0].until).toBeGreaterThan(clock.currentTime);
  advance(late + 1);
  const end = parts.length;
  state('running');
  expect(parts).toHaveLength(end);
  expect(parts.every(p => !p.to.size)).toBe(true);
  const restart = play();
  advance(late + 1.08);
  state('suspended');
  restart.stop();
  play().stop();
  state('running');
  expect(parts.every(p => !p.to.size)).toBe(true);
});

test('the timer only queues new work and keeps a bounded number of voices through a wrap', () => {
  const start = spyOn(globalThis, 'setInterval'), clear = spyOn(globalThis, 'clearInterval');
  const { play, advance, parts, state } = card();
  const song = play();
  try {
    const wake = start.mock.calls[0][0] as () => void;
    const timer = start.mock.results[0].value;
    let peak = 0;
    for (let now = .08; now < cycle + 1; now += .08) {
      advance(now);
      wake();
      const count = parts.length;
      wake();
      expect(parts).toHaveLength(count);
      peak = Math.max(peak, parts.filter(p => p.from !== undefined && p.to.size).length);
    }
    expect(peak).toBeWithin(10, 50);
    expect(parts.some(p => p.from !== undefined && p.from > cycle)).toBe(true);
    state('suspended');
    expect(clear).toHaveBeenCalledWith(timer);
    state('running');
    expect(start).toHaveBeenCalledTimes(2);
    song.stop();
    expect(clear).toHaveBeenCalledWith(start.mock.results[1].value);
    advance(cycle + 2);
    expect(parts.every(p => !p.to.size)).toBe(true);
  } finally {
    song.stop();
    start.mockRestore(); clear.mockRestore();
  }
});

test('only results asks for a recording, and a late decode or ending cannot replace the new menu', async () => {
  const { advance, parts, ctx, bus, clock } = card();
  const request = Promise.withResolvers<AudioBuffer>(), reads: string[] = [];
  const library = { decode(_: unknown, name: string) { reads.push(name); return request.promise; } };
  const mixer: RallyAudio = Object.assign(Object.create(RallyAudio.prototype), {
    ctx, buses: { music: bus }, now: () => clock.currentTime, library, musicTrack: 'none', musicRequest: 0,
  });
  mixer.music('menu');
  const initial = parts.length;
  mixer.music('menu');
  expect(parts).toHaveLength(initial);
  expect(parts.filter(p => p.to.has(bus))).toHaveLength(1);
  advance(.1);
  mixer.music('results'); mixer.music('none'); mixer.music('menu');
  const recording = {} as AudioBuffer;
  request.resolve(recording); await request.promise;
  expect(parts.some(p => p.buffer === recording)).toBe(false);
  advance(.5);
  expect(parts.filter(p => p.to.has(bus))).toHaveLength(1);
  mixer.music('results'); await request.promise;
  const result = parts.find(p => p.buffer === recording)!;
  expect(result.from).toBe(.5);
  mixer.music('menu');
  expect(result.until).toBeGreaterThan(.5);
  advance(1.5);
  expect(parts.filter(p => p.to.has(bus))).toHaveLength(1);
  mixer.music('garage');
  const garageCount = parts.length;
  mixer.music('garage');
  expect(parts).toHaveLength(garageCount);
  advance(3);
  expect(parts.filter(p => p.to.has(bus))).toHaveLength(1);
  mixer.music('shed');
  const shedCount = parts.length;
  mixer.music('shed');
  expect(parts).toHaveLength(shedCount);
  advance(4.5);
  expect(parts.filter(p => p.to.has(bus))).toHaveLength(1);
  mixer.music('none');
  advance(6.5);
  expect(parts.every(p => !p.to.size)).toBe(true);
  expect(reads).toEqual(['results', 'results']);
});
