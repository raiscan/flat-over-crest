import { expect, spyOn, test } from 'bun:test';
import { PRIVATEER_BARS, PRIVATEER_TICK, privateerLoopFrames, privateerMusic } from '../../src/audio/privateer-music';

class Param {
  value = 0; peak = 0; last = 0;
  first?: number;
  events: [number, number][] = [];
  setValueAtTime(value: number, time: number) {
    if (!Number.isFinite(value + time) || time < this.last - 1e-10) throw Error('Bad automation');
    this.first ??= this.value;
    this.last = time; this.value = value; this.peak = Math.max(this.peak, value);
    this.events.push([time, value]);
  }
  linearRampToValueAtTime = this.setValueAtTime;
  setTargetAtTime = this.setValueAtTime;
  exponentialRampToValueAtTime(value: number, time: number) {
    if (value <= 0) throw Error('Bad ramp');
    this.setValueAtTime(value, time);
  }
}

class Part {
  gain = new Param(); frequency = new Param(); detune = new Param(); Q = new Param();
  delayTime = new Param(); pan = new Param(); playbackRate = new Param();
  to = new Set<Part>();
  buffer?: AudioBuffer; wave?: Float32Array;
  from = Infinity; until = Infinity; onended?: () => void;
  constructor(readonly kind: string) {}
  setPeriodicWave(wave: Float32Array) { this.wave = wave; }
  connect(node: Part) { this.to.add(node); return node; }
  disconnect() { this.to.clear(); }
  start(time: number) { this.from = time; }
  stop(time = 0) { this.until = time; }
  next() { return this.to.values().next().value!; }
}

/** The timer can sleep while this audio clock keeps running. */
function card(rate = 48000, length?: number) {
  const parts: Part[] = [], sounds: Float32Array[] = [], bus = new Part('music');
  const make = (kind: string) => () => {
    const node = new Part(kind); parts.push(node); return node;
  };
  const clock = Object.assign(new EventTarget(), {
    currentTime: 0, state: 'running', sampleRate: rate,
    ...(length ? { length, startRendering() {} } : {}),
    createBuffer(channels: number, frames: number) {
      const data = Array.from({ length: channels }, () => new Float32Array(frames));
      sounds.push(...data);
      return { duration: frames / rate, getChannelData: (i: number) => data[i] };
    },
    createPeriodicWave(_: Float32Array, wave: Float32Array) { return wave; },
    ...Object.fromEntries(['Gain', 'BiquadFilter', 'Delay', 'StereoPanner', 'Convolver', 'Oscillator', 'BufferSource']
      .map(kind => ['create' + kind, make(kind)])),
  });
  const play = (at = clock.currentTime) => privateerMusic(clock as unknown as BaseAudioContext, bus as unknown as AudioNode, at);
  function advance(time: number) {
    clock.currentTime = time;
    for (const part of parts) if (part.until <= time) part.onended?.();
  }
  function state(next: string) {
    clock.state = next; clock.dispatchEvent(new Event('statechange'));
  }
  return { clock, parts, sounds, play, advance, state, bus };
}

const step = (p: Part) => Math.round(p.from / PRIVATEER_TICK);
const key = (p: Part) => Math.round(69 + 12 * Math.log2(p.frequency.value / 440));

test('both rates repeat the same score on whole frames, including the ringing key and pad at the join', () => {
  expect(PRIVATEER_BARS).toBe(32);
  expect(4 * PRIVATEER_TICK).toBeCloseTo(60 / 79.861, 10);
  const patterns = [44100, 48000].map(rate => {
    const frames = privateerLoopFrames(rate), start = .25, cycle = frames / rate;
    expect(frames).toBe(rate === 44100 ? 4240969 : 4616020);
    const { play, clock, parts, bus } = card(rate, start * rate + 2 * frames);
    play(start);
    const voices = parts.filter(p => p.from < Infinity), first = voices.filter(p => p.from < start + cycle);
    expect(first.length).toBeGreaterThan(900);
    expect(first.every(p => p.from >= start && p.until > p.from)).toBe(true);
    const over = first.filter(p => p.until > start + cycle && p.wave);
    expect(over.some(p => p.from < start + cycle - 5)).toBe(true);
    expect(over.some(p => p.from > start + cycle - .4 && key(p) === 66)).toBe(true);
    expect(first.filter(p => p.from === start && p.buffer)).toHaveLength(1);
    expect(parts.filter(p => p.to.has(bus))).toHaveLength(1);
    expect(parts.filter(p => p.kind === 'Delay').map(p => p.delayTime.value)).toEqual([2 * PRIVATEER_TICK, 4 * PRIVATEER_TICK]);
    expect(parts.filter(p => p.kind === 'Convolver')).toHaveLength(2);
    function signature(p: Part) {
      const gain = p.next().kind === 'Gain' ? p.next() : p.next().next();
      return [p.kind, p.frequency.value, p.detune.value, p.playbackRate.value, gain.gain.peak,
        p.buffer ? Math.round(p.buffer.duration * 1000) : p.wave?.[2]];
    }
    function turn(list: Part[], index: number) {
      return list.map(p => {
        const frame = (p.from - start) * rate - index * frames;
        expect(Math.abs(frame - Math.round(frame))).toBeLessThan(1e-7);
        return [Math.round(frame), Math.round((p.until - p.from) * rate), ...signature(p)];
      });
    }
    expect(turn(voices.slice(first.length), 1)).toEqual(turn(first, 0));
    const notes = first.map(p => [Math.round((p.from - start) * 120 / PRIVATEER_TICK), ...signature(p)]);
    clock.dispatchEvent(new Event('complete'));
    expect(parts.every(p => !p.to.size)).toBe(true);
    return notes;
  });
  expect(patterns[0]).toEqual(patterns[1]);
});

test('two quiet questions, a long rest and the complete answer an octave lower with one slow bend', () => {
  const { play, parts, clock } = card(48000, privateerLoopFrames(48000));
  play();
  // Follow the dry path from oscillator through filter, voice gain and bus trim to pan.
  const tones = parts.filter(p => p.wave && p.next().kind === 'BiquadFilter' && p.next().next().next().next().kind === 'StereoPanner');
  const side = (p: Part) => p.next().next().next().next().pan.value;
  const pale = tones.filter(p => side(p) < -.3), full = tones.filter(p => Math.abs(side(p)) < .04);
  const bar = (notes: Part[], i: number) => notes.filter(p => Math.floor(step(p) / 16) === i).map(p => [step(p) % 16, key(p)]);
  const call = [[2, 71], [5, 78], [9, 76], [10, 74]];
  for (const i of [2, 8]) {
    expect(bar(pale, i)).toEqual(call);
    expect(bar(pale, i + 1)).toEqual([]);
  }
  expect(pale.every(p => step(p) < 24 * 16)).toBe(true);
  expect(bar(full, 24)).toEqual([[2, 59], [5, 66], [9, 64], [10, 62], [14, 61], [15, 59]]);
  expect(full[5].until).toBeGreaterThan(25 * 16 * PRIVATEER_TICK);
  expect(full[0].wave![2]).toBeGreaterThan(pale[0].wave![2] * 4);
  const bends = full.filter(p => p.frequency.last - p.from > .6);
  expect(bends).toHaveLength(1);
  expect(bends[0].frequency.first).toBeCloseTo(369.99, 2);
  expect(bends[0].frequency.value).toBeCloseTo(440, 3);
  for (const p of tones) if (p.frequency.events.length) expect(p.frequency.first).toBe(p.frequency.events[0][1]);
  clock.dispatchEvent(new Event('complete'));
});

test('the bass leaves space between notes, then holds B while two inner notes sing across the pause', () => {
  const { play, parts, clock } = card(48000, privateerLoopFrames(48000));
  play();
  const low = parts.filter(p => p.wave && p.frequency.value < 130);
  expect(low.slice(0, 5).map(step)).toEqual([0, 5, 7, 12, 14]);
  expect(low.every((p, i) => !i || p.from >= low[i - 1].until)).toBe(true);
  const middle = (p: Part) => step(p) >= 16 * 16 && step(p) < 20 * 16;
  const held = low.filter(p => middle(p) && p.until - p.from > 1.8);
  expect(held.map(key)).toEqual([35, 35, 35, 35]);
  expect(parts.filter(p => p.buffer?.duration === .196 && middle(p)).map(step)).toEqual([256, 272, 288, 304]);
  const pad = parts.filter(p => p.wave && middle(p) && p.until - p.from > 11);
  expect(pad.map(key)).toEqual([59, 59, 59, 66, 66, 66]);
  expect(pad.some(p => p.detune.value > 0)).toBe(true);
  expect(pad.some(p => p.detune.value < 0)).toBe(true);
  clock.dispatchEvent(new Event('complete'));
});

test('the kit and both stereo rooms are seeded and made only once per card', () => {
  for (const rate of [44100, 48000]) {
    const a = card(rate), b = card(rate);
    a.play().stop(); a.play().stop(); b.play().stop();
    expect(a.sounds.map(s => Bun.hash.crc32(s))).toEqual(b.sounds.map(s => Bun.hash.crc32(s)));
    expect(a.sounds.every(s => s.every(Number.isFinite) && s.some(x => Math.abs(x) > .01))).toBe(true);
    const drum = a.parts.find(p => p.buffer && Math.round(p.buffer.duration * 1000) === 196)!.buffer!.getChannelData(0);
    // The soft knock in the first few milliseconds has its own, much shorter period.
    const crossings: number[] = [];
    for (let i = Math.ceil(.005 * rate); i < drum.length; i++) if (drum[i - 1] < 0 && drum[i] >= 0) crossings.push(i);
    expect(rate / (crossings[1] - crossings[0])).toBeWithin(110, 144);
    expect(rate / (crossings[6] - crossings[5])).toBeWithin(74, 86);
    expect(Math.abs(drum.at(-1)!)).toBeLessThan(.001);
    expect(a.parts.every(p => !p.to.size)).toBe(true);
  }
});

test('live lookahead stays bounded, resumes held notes without missed hits and retires the sends on exit', () => {
  const start = spyOn(globalThis, 'setInterval'), clear = spyOn(globalThis, 'clearInterval');
  const { play, advance, state, parts } = card();
  const song = play(), cycle = privateerLoopFrames(48000) / 48000;
  try {
    const wake = start.mock.calls[0][0] as () => void;
    const first = parts.filter(p => p.from < Infinity), epoch = first[0].from;
    expect(first.every(p => p.from > 0 && p.from < .2)).toBe(true);
    let count = 0;
    for (let now = .08; now < cycle + .5; now += .08) {
      advance(now); wake();
      const made = parts.length;
      wake(); expect(parts.length).toBe(made);
      count = Math.max(count, parts.filter(p => p.from < Infinity && p.to.size).length);
    }
    expect(count).toBeWithin(15, 50);
    expect(first.every(p => !p.to.size)).toBe(true);
    state('suspended');
    expect(clear).toHaveBeenCalledWith(start.mock.results[0].value);
    const before = parts.length, late = epoch + cycle * 215.5 + PRIVATEER_TICK * 5.6;
    advance(late); state('running');
    const after = parts.slice(before).filter(p => p.from < Infinity);
    expect(after.every(p => p.from > late && p.from < late + .2)).toBe(true);
    expect(after.some(p => key(p) === 35)).toBe(true);
    expect(after.filter(p => p.buffer)).toHaveLength(0);
    song.stop(); song.stop();
    expect(song.gain.gain.value).toBe(0);
    expect(clear).toHaveBeenCalledWith(start.mock.results[1].value);
    advance(late + .4);
    const end = parts.length;
    wake(); state('running');
    expect(parts).toHaveLength(end);
    expect(parts.every(p => !p.to.size)).toBe(true);
    const restart = play(), leave = late + .43;
    advance(leave);
    const queued = parts.slice(end).filter(p => p.from > leave && p.from < Infinity);
    expect(queued.length).toBeGreaterThan(0);
    restart.stop();
    expect(queued.every(p => p.until === leave)).toBe(true);
    state('suspended');
    play().stop(); state('running');
    play(); state('closed');
    expect(parts.every(p => !p.to.size)).toBe(true);
  } finally {
    song.stop(); start.mockRestore(); clear.mockRestore();
  }
});
