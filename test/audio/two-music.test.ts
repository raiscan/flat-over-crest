import { expect, spyOn, test } from 'bun:test';
import { TWO_BARS, TWO_TICK, twoLoopFrames, twoMusic } from '../../src/audio/two-music';

class Param {
  value = 0;
  events: [number, number][] = [];
  setValueAtTime(value: number, time: number) {
    if (!Number.isFinite(value + time) || time < 0) throw Error('Invalid automation');
    this.events.push([time, value]);
    this.value = value;
  }
  linearRampToValueAtTime = this.setValueAtTime;
  setTargetAtTime = this.setValueAtTime;
  exponentialRampToValueAtTime(value: number, time: number) {
    if (value <= 0) throw Error('Invalid exponential ramp');
    this.setValueAtTime(value, time);
  }
}

class Part {
  gain = new Param(); frequency = new Param(); detune = new Param(); Q = new Param();
  delayTime = new Param(); pan = new Param(); playbackRate = new Param();
  from = Infinity; until = Infinity; onended?: () => void;
  buffer?: AudioBuffer;
  wave?: Float32Array;
  to = new Set<Part>();
  constructor(readonly kind: string) {}
  connect(node: Part) { this.to.add(node); return node; }
  disconnect() { this.to.clear(); }
  setPeriodicWave(wave: Float32Array) { this.wave = wave; }
  start(t: number) { this.from = t; }
  stop(t = 0) { this.until = t; }
}

function card(rate: number, frames?: number) {
  const parts: Part[] = [], samples: Float32Array[] = [];
  const make = (kind: string) => () => {
    const node = new Part(kind); parts.push(node); return node;
  };
  const clock = Object.assign(new EventTarget(), {
    currentTime: 0, state: 'running', sampleRate: rate,
    ...(frames ? { length: frames, startRendering() {} } : {}),
    createBuffer(channels: number, frames: number) {
      const data = Array.from({ length: channels }, () => new Float32Array(frames));
      samples.push(...data);
      return { duration: frames / rate, getChannelData: (i: number) => data[i] };
    },
    createPeriodicWave(_: Float32Array, harmonics: Float32Array) { return harmonics; },
    ...Object.fromEntries(['Gain', 'BiquadFilter', 'Delay', 'StereoPanner', 'Convolver', 'Oscillator', 'BufferSource']
      .map(kind => ['create' + kind, make(kind)])),
  });
  const bus = new Part('music');
  const play = (at = clock.currentTime) => twoMusic(clock as unknown as BaseAudioContext, bus as unknown as AudioNode, at);
  function advance(now: number) {
    clock.currentTime = now;
    for (const p of parts) if (p.until <= now) p.onended?.();
  }
  function state(name: string) {
    clock.state = name; clock.dispatchEvent(new Event('statechange'));
  }
  return { clock, play, parts, samples, advance, state };
}

test('one attack per quarter and frame-identical turns on both grids', () => {
  expect(TWO_BARS).toBe(40);
  expect(4 * TWO_TICK).toBe(1001 / 2000);
  for (const rate of [44100, 48000]) {
    const frames = twoLoopFrames(rate), start = rate / 4;
    expect(frames).toBe(rate === 44100 ? 3531528 : 3843840);
    const { play, parts, clock } = card(rate, start + 2 * frames + 1);
    play(start / rate);
    const frame = (p: Part) => Math.round(p.from * rate) - start;
    const sources = parts.filter(p => p.from < Infinity);
    const first = sources.filter(p => frame(p) < frames);
    expect(first.length).toBeGreaterThan(1000);
    expect(sources.every(p => p.from < p.until && frame(p) >= 0)).toBe(true);
    expect(first.some(p => p.until * rate > start + frames && p.kind === 'Oscillator')).toBe(true);
    function notes(list: Part[]) {
      return list.map(p => [frame(p) % frames, p.kind, p.buffer?.duration, p.frequency.value,
        p.detune.value, p.playbackRate.value, Math.round((p.until - p.from) * rate)]);
    }
    expect(notes(sources.slice(first.length, 2 * first.length))).toEqual(notes(first));
    expect(notes(sources.slice(2 * first.length))).toEqual(notes(first.filter(p => !frame(p))));
    const beats = first.filter(p => p.buffer && (Math.abs(p.buffer.duration - .34) < .00003 || Math.abs(p.buffer.duration - .124) < .00003));
    expect(beats.map(frame)).toEqual(Array.from({ length: 160 }, (_, i) => Math.round(i * frames / 160)));
    expect(beats.slice(80, 96).every(p => p.buffer!.duration < .13)).toBe(true);
    expect(beats[96].buffer).toBe(beats[0].buffer);
    const pumps = parts.filter(p => p.gain.events.length === 5 * 321);
    expect(pumps).toHaveLength(3);
    for (const { gain } of pumps) {
      const events = gain.events;
      expect(events[1][1]).toBeLessThan(.8);
      expect(events[2][1]).toBe(events[1][1]);
      expect(events[3][1]).toBeGreaterThan(events[1][1]);
      expect(events[4][1]).toBe(1);
      expect(events[4][0] - events[0][0]).toBeWithin(.215, .25);
      expect(events[5 * 80 + 1][1]).toBeGreaterThan(events[1][1]);
    }
    clock.dispatchEvent(new Event('complete'));
    expect(parts.every(p => !p.to.size)).toBe(true);
  }
});

test('the short grips and round picks exchange the fifth, then switch registers and roles', () => {
  const rate = 48000, { play, parts, clock } = card(rate, twoLoopFrames(rate));
  play();
  const tick = (p: Part) => Math.round(p.from * 240 / TWO_TICK);
  // The top of the chord leads its quieter strings. Count each grip once.
  const chop = parts.filter(p => p.wave && p.wave[6] > .6 && tick(p) % 240 === 21);
  const pluck = parts.filter(p => p.wave && p.wave[2] < .1 && p.wave[3] > .3);
  const line = (list: Part[], bar: number) => list.filter(p => Math.floor(tick(p) / 3840) === bar);
  const tune = (list: Part[], bar: number, offset: number) => line(list, bar)
    .map(p => [(tick(p) % 3840 - offset) / 240, Math.round(69 + 12 * Math.log2(p.frequency.value / 440))]);
  const crest = [[2, 64], [5, 71], [9, 69], [10, 67], [14, 66], [15, 64]];
  const major = crest.map(([s, n]) => [s, n === 67 ? 68 : n]);
  for (const bar of [4, 8, 16, 24, 32]) {
    const swap = bar >= 24;
    const question = swap ? pluck : chop, answer = swap ? chop : pluck;
    const notes = bar === 8 || bar === 32 ? major : crest;
    expect(tune(question, bar, swap ? 15 : 21)).toEqual(crest.slice(0, 4).map(([s, n]) => [s, n - (swap ? 12 : 0)]));
    expect(tune(answer, bar + 1, swap ? 21 : 15)).toEqual(notes.map(([s, n]) => [s, n - (bar === 16 ? 12 : 0)]));
    expect(line(answer, bar)).toHaveLength(0);
    expect(line(question, bar + 1)).toHaveLength(0);
    expect(line(answer, bar + 1).at(-1)!.until).toBeGreaterThan((bar + 2) * 16 * TWO_TICK);
  }
  expect(50 / (chop.length + pluck.length)).toBeWithin(.15, .25);
  expect(line(pluck, 22).length).toBeGreaterThan(10);
  expect(line(chop, 27).length + line(pluck, 27).length).toBe(0);
  const bass = parts.filter(p => p.kind === 'Oscillator' && !p.wave);
  expect(bass.every((p, i) => i === 0 || p.from >= bass[i - 1].until)).toBe(true);
  expect(bass.filter(p => tick(p) >= 20 * 3840 && tick(p) < 24 * 3840).map(tick))
    .toEqual([10, 13, 14].map(s => 23 * 3840 + 240 * s));
  clock.dispatchEvent(new Event('complete'));
});

test('the kit is seeded, reused on re-entry and settles to a centred low drum', () => {
  for (const rate of [44100, 48000]) {
    const a = card(rate), b = card(rate);
    a.play().stop(); b.play().stop();
    const size = a.samples.length;
    a.play().stop();
    expect(a.samples).toHaveLength(size);
    expect(a.samples.every(x => x.every(Number.isFinite) && x.some(v => Math.abs(v) > .01))).toBe(true);
    expect(a.samples.map(x => Bun.hash.crc32(x))).toEqual(b.samples.map(x => Bun.hash.crc32(x)));
    const drum = a.parts.find(p => p.kind === 'BufferSource')!.buffer!.getChannelData(0);
    const rise = [];
    for (let i = Math.round(.04 * rate); i < drum.length; i++) if (drum[i - 1] <= 0 && drum[i] > 0) rise.push(i);
    expect(rate * (rise.length - 1) / (rise.at(-1)! - rise[0])).toBeWithin(50.4, 50.6);
    expect(Math.abs(drum.at(-1)!)).toBeLessThan(.0001);
    expect(a.parts.every(p => !p.to.size)).toBe(true);
  }
});

test('one bounded live queue through a wrap, suspension, a long stall and a rematch', () => {
  const start = spyOn(globalThis, 'setInterval'), clear = spyOn(globalThis, 'clearInterval');
  const { play, parts, advance, state } = card(48000);
  const song = play();
  try {
    const wake = start.mock.calls[0][0] as () => void;
    const first = parts.filter(p => p.from < Infinity);
    const epoch = first[0].from, cycle = TWO_BARS * 16 * TWO_TICK;
    expect(first.every(p => p.from > 0 && p.from <= .2)).toBe(true);
    let peak = 0;
    for (let t = .08; t < cycle + .8; t += .08) {
      advance(t); wake();
      const count = parts.length;
      wake();
      expect(parts).toHaveLength(count);
      peak = Math.max(peak, parts.filter(p => p.from < Infinity && p.to.size).length);
    }
    expect(peak).toBeWithin(10, 45);
    expect(parts.some(p => Math.abs(p.from - cycle - epoch) < 1e-9)).toBe(true);
    state('suspended');
    expect(clear).toHaveBeenCalledWith(start.mock.results[0].value);
    const seen = parts.length, late = epoch + 127 * cycle + 3.37 * TWO_TICK;
    advance(late); state('running');
    const later = parts.slice(seen).filter(p => p.from < Infinity);
    expect(later[0].from).toBeCloseTo(epoch + 127 * cycle + 4 * TWO_TICK, 8);
    expect(later.every(p => p.from > late && p.from < late + .2)).toBe(true);
    expect(start).toHaveBeenCalledTimes(2);
    song.stop(); song.stop();
    expect(later.every(p => !p.to.size && p.until <= late)).toBe(true);
    advance(late + 1);
    expect(clear).toHaveBeenCalledWith(start.mock.results[1].value);
    expect(parts.every(p => !p.to.size)).toBe(true);
    const again = play();
    state('suspended'); again.stop(); state('running');
    expect(parts.every(p => !p.to.size)).toBe(true);
  } finally {
    song.stop(); start.mockRestore(); clear.mockRestore();
  }
});
