import { expect, spyOn, test } from 'bun:test';
import { CHAMPS_BARS, CHAMPS_TICK, champsMusic } from '../../src/audio/champs-music';

const cycle = CHAMPS_BARS * 16 * CHAMPS_TICK;

class Param {
  value = 0; peak = 0; min = 0;
  first?: number; jump?: number;
  setValueAtTime(value: number, time: number) {
    if (!Number.isFinite(value + time) || time < 0) throw Error('Invalid automation');
    this.first ??= value; this.jump ??= value - this.value;
    this.value = value; this.peak = Math.max(this.peak, value); this.min = Math.min(this.min, value);
  }
  linearRampToValueAtTime = this.setValueAtTime;
  setTargetAtTime = this.setValueAtTime;
  exponentialRampToValueAtTime(value: number, time: number) {
    if (!(value > 0)) throw Error('Invalid exponential ramp');
    this.setValueAtTime(value, time);
  }
}

class Part {
  frequency = new Param(); gain = new Param(); Q = new Param(); pan = new Param();
  playbackRate = new Param(); detune = new Param(); delayTime = new Param();
  from = Infinity; until = Infinity; onended?: () => void;
  to: Part[] = [];
  buffer?: AudioBuffer;
  constructor(readonly kind: string) {}
  connect(dest: Part) { this.to.push(dest); return dest; }
  disconnect() { this.to.length = 0; }
  start(at: number) { this.from = at; }
  stop(at = 0) { this.until = at; }
  setPeriodicWave() {}
}

/** The audio clock can run on while the tab's timer is asleep. */
function card(sampleRate = 48000, seconds?: number) {
  const parts: Part[] = [], samples: Float32Array[] = [], bus = new Part('music');
  const make = (kind: string) => () => {
    const p = new Part(kind); parts.push(p); return p;
  };
  const clock = Object.assign(new EventTarget(), {
    sampleRate, currentTime: 0, state: 'running',
    ...(seconds ? { length: Math.round(seconds * sampleRate), startRendering() {} } : {}),
    createBuffer(channels: number, frames: number) {
      const data = Array.from({ length: channels }, () => new Float32Array(frames));
      samples.push(...data);
      return { duration: frames / sampleRate, getChannelData: (i: number) => data[i] };
    },
    createPeriodicWave() { return {}; },
    ...Object.fromEntries(['Gain', 'BiquadFilter', 'StereoPanner', 'Delay', 'Convolver', 'BufferSource', 'Oscillator']
      .map(kind => ['create' + kind, make(kind)])),
  });
  const play = (t = clock.currentTime) => champsMusic(clock as unknown as BaseAudioContext, bus as unknown as AudioNode, t);
  function advance(time: number) {
    clock.currentTime = time;
    for (const p of parts) if (p.until <= time && p.onended) {
      const done = p.onended; p.onended = undefined; done();
    }
  }
  function state(name: string) {
    clock.state = name; clock.dispatchEvent(new Event('statechange'));
  }
  return { play, clock, state, advance, parts, samples, bus };
}

const step = (p: Part) => Math.round(p.from / CHAMPS_TICK);
const note = (p: Part) => Math.round(69 + 12 * Math.log2(p.frequency.value / 440)) - 66;
const sub = (p: Part) => p.kind === 'Oscillator' && p.frequency.value < 70;
const drum = (p: Part) => p.kind === 'BufferSource';

test('the two warm turns repeat to the frame at both rates, with a single cold start', () => {
  expect(CHAMPS_BARS).toBe(52);
  expect(CHAMPS_TICK * 4).toBe(60 / 160);
  expect(cycle).toBe(78);
  const grids = [44100, 48000].map(rate => {
    const start = .25, { play, clock, parts, bus } = card(rate, start + 3 * cycle);
    const song = play(start);
    expect(cycle * rate).toBe(rate === 44100 ? 3439800 : 3744000);
    expect(parts.filter(p => p.to.includes(bus))).toHaveLength(1);
    expect(song.gain.gain.value).toBe(.9);
    expect(parts.filter(p => p.kind === 'Convolver')).toHaveLength(2);
    expect(parts.filter(p => p.kind === 'Delay').map(p => p.delayTime.value).sort()).toEqual([.1875, .375, .75]);
    const sources = parts.filter(p => p.from < Infinity);
    expect(sources.every(p => p.from >= start && p.until > p.from && !p.frequency.jump && !p.detune.jump)).toBe(true);
    const turn = (n: number) => sources.filter(p => p.from >= start + cycle * n && p.from < start + cycle * (n + 1));
    const cold = turn(0), warm = turn(1);
    expect(cold.length).toBeGreaterThan(warm.length);
    expect(cold.filter(p => p.from === start && drum(p))).toHaveLength(2);
    expect(warm.filter(p => p.from === start + cycle && drum(p))).toHaveLength(2);
    expect(warm.some(p => p.from < start + 2 * cycle && p.until > start + 2 * cycle && !drum(p))).toBe(true);
    expect(warm.some(p => p.until > start + 2 * cycle && drum(p))).toBe(true);
    // Some holds last exactly half a frame past an integer. Allow for cancellation
    // when subtracting the start time from a stop over 200 seconds into the score.
    const frames = (seconds: number) => Math.round(seconds * rate + 1e-6);
    function pattern(n: number) {
      return turn(n).map(p => [frames(p.from - start - n * cycle), p.frequency.value,
        p.playbackRate.value, p.buffer?.duration, p.detune.value, p.to[0].gain.peak || p.to[0].gain.value,
        frames(p.until - p.from)]);
    }
    expect(pattern(2)).toEqual(pattern(1));
    const grid = warm.map(p => [Math.round((p.from - start - cycle) * 240 / CHAMPS_TICK),
      p.kind, p.frequency.value, p.playbackRate.value, p.to[0].gain.peak || p.to[0].gain.value]);
    clock.dispatchEvent(new Event('complete'));
    expect(parts.every(p => !p.to.length)).toBe(true);
    return grid;
  });
  expect(grids[0]).toEqual(grids[1]);
});

test('the hollow backbeat clears for four bars, with two more bars of sub underneath', () => {
  const { parts, play, clock } = card(48000, cycle);
  play();
  const hits = parts.filter(drum), bass = parts.filter(sub);
  expect(hits[0].from).toBe(0);
  expect(bass[0].from).toBe(3);
  expect(bass[0].frequency.value).toBeCloseTo(46.249, 2);
  expect(bass.every((p, i) => !i || p.from >= bass[i - 1].until - 1e-8)).toBe(true);
  expect(bass.some(p => p.frequency.first && p.frequency.first !== p.frequency.value)).toBe(true);
  expect(bass.filter(p => p.from >= 36 && p.from < 42).map(p => Math.floor(p.from / 1.5))).toEqual([24, 25]);
  const backbeat = hits.find(p => step(p) === 12)!.buffer;
  const shells = hits.filter(p => p.buffer === backbeat);
  expect(shells.map(step)).toEqual(Array.from({ length: 104 }, (_, i) => 4 + 8 * i)
    .filter(s => s > 4 && (s < 24 * 16 || s >= 28 * 16)));
  const breath = hits.filter(p => p.from >= 36 && p.from < 42);
  expect(breath.filter(p => p.buffer === hits[1].buffer)).toHaveLength(10);
  expect(breath.filter(p => p.buffer !== hits[1].buffer).map(step)).toEqual([27 * 16 + 10]);
  expect(hits.find(p => p.from >= 42)!.from).toBe(42);
  expect(bass.at(-1)!.until).toBeLessThan(cycle - .3);
  clock.dispatchEvent(new Event('complete'));
});

// Ignore the short tine and follow the sustained voice through its own envelope.
function voices(parts: Part[]) {
  const tones = parts.filter(p => p.kind === 'Oscillator');
  const lateral = (p: Part) => p.to[0].to[0].kind === 'StereoPanner';
  return {
    bass: tones.filter(sub),
    body: tones.filter(p => p.frequency.value >= 70 && p.frequency.value < 200),
    pads: tones.filter(p => lateral(p) && p.until - p.from > 1.5),
    keys: tones.filter(p => lateral(p) && p.until - p.from > .3 && p.until - p.from < 1.5),
    glass: tones.filter(p => !lateral(p) && p.frequency.value > 250 && p.frequency.value < 710),
  };
}

test('all five parts and the audible delay taps follow the same changes, even over bar one', () => {
  // Pitch classes above F sharp, root first. Include the major seventh under the bright answer.
  const fm = [0, 3, 7, 10, 2], d = [8, 0, 3, 7, 10], bm = [5, 8, 0, 3, 7], e = [10, 2, 5, 9, 0];
  const cm = [7, 10, 2, 5, 9], major = [0, 4, 7, 11, 2], dm = [9, 0, 4, 7, 11], cs = [7, 11, 2, 6, 9];
  const changes = [fm, fm, fm, d, bm, e, fm, d, bm, cm, d, e, fm, d, fm, cm, d, e, major, dm, major, cs, fm, d, bm, fm];
  const { play, parts, clock } = card(48000, cycle);
  play();
  const { bass, body, pads, keys, glass } = voices(parts);
  const check = (p: Part, delay = 0) => {
    const first = Math.floor((p.from + delay) / 3), off = p.until + delay;
    for (let span = first; span * 3 < off - 1e-6; span++) {
      expect(changes[span % changes.length]).toContain((note(p) + 48) % 12);
    }
  };
  for (const p of bass) {
    const span = Math.floor(p.from / 3);
    const hz = p.frequency.first ?? p.frequency.value;
    expect(Math.round(69 + 12 * Math.log2(hz / 440)) % 12).toBe((6 + (span === 20 ? 4 : changes[span][0])) % 12);
    check(p);
  }
  for (const p of [...body, ...pads]) check(p);
  function returns(bus: Part) {
    return bus.to.filter(node => node.kind === 'Delay').map(node => node.delayTime.value);
  }
  for (const p of keys) {
    check(p);
    for (const delay of returns(p.to[0].to[0].to[0])) check(p, delay);
  }
  for (const p of glass) {
    const bus = p.to[0].to[0];
    if ([17, 80, 588].includes(step(p))) {
      // The suspended fourth must clear before the third, including its echo.
      expect(note(p)).toBe(5);
      expect(bus.to).toHaveLength(1);
      expect(p.until).toBeLessThan(glass.find(q => q.from > p.from)!.from);
    } else {
      check(p);
      for (const delay of returns(bus)) check(p, delay);
    }
  }
  const thirds = pads.filter(p => note(p) === -8);
  expect(thirds[0].from).toBe((36 * 16 + 13) * CHAMPS_TICK);
  expect(thirds[0].until).toBe(63);
  clock.dispatchEvent(new Event('complete'));
});

test('the halo stays centred, common tones tie, and each key chord answers a rest', () => {
  const { play, parts, clock } = card(48000, cycle);
  play();
  const { pads, keys, glass } = voices(parts);
  const side = (p: Part) => p.to[0].to[0].pan.value;
  const centres = pads.filter(p => !side(p));
  expect(centres.some(p => note(p) === 7 && p.from < 6 && p.until >= 15)).toBe(true);
  expect(centres.some(p => p.from < cycle && p.until > cycle)).toBe(true);
  for (const p of centres) {
    const pair = pads.filter(q => q.from === p.from && note(q) === note(p) && side(q)).sort((a, b) => side(a) - side(b));
    expect(pair).toHaveLength(2);
    const [l, r] = pair;
    expect(side(l)).toBe(-side(r));
    expect(l.detune.first).toBe(-r.detune.first!);
    expect(l.detune.min).toBe(-r.detune.peak);
    expect(l.detune.value).toBe(-r.detune.value);
    expect(l.until).toBe(r.until);
    expect(p.detune.value).toBe(0);
  }
  for (const s of new Set(keys.map(step))) {
    const chord = keys.filter(k => step(k) === s);
    expect(new Set(chord.map(note)).size).toBe(s === CHAMPS_BARS * 16 - 3 ? 2 : 3);
    expect(chord.at(-1)!.from - chord[0].from).toBeLessThan(.03);
    expect(glass.some(p => p.from < chord[0].from + .35 && p.until > chord[0].from)).toBe(false);
  }
  clock.dispatchEvent(new Event('complete'));
});

test('the question and first answer take twice as long as the bright one', () => {
  const { play, parts, clock } = card(48000, cycle);
  play();
  const { pads, keys, glass, bass } = voices(parts);
  const phrase = (bar: number) => glass.filter(p => step(p) >= bar * 16 && step(p) < (bar + 2) * 16)
    .map(p => [step(p) - bar * 16, note(p)]);
  expect(phrase(0)).toEqual([[3, 0], [9, 7], [17, 5], [19, 3]]);
  expect(phrase(4)).toEqual([[2, 0], [8, 7], [16, 5], [18, 3], [26, 2], [28, 0]]);
  expect(phrase(36)).toEqual([[5, 0], [8, 7], [12, 5], [13, 4], [17, 2], [18, 0]]);
  expect([...pads, ...keys, ...glass, ...bass].filter(p => (note(p) + 48) % 12 === 4)
    .every(p => p.from >= 54 && p.from < 66)).toBe(true);
  expect(keys.some(p => p.to[0].to[0].pan.value < -.4)).toBe(true);
  expect(keys.some(p => p.to[0].to[0].pan.value > .4)).toBe(true);
  expect(16 / (glass.length + keys.length)).toBeWithin(.15, .25);
  clock.dispatchEvent(new Event('complete'));
});

test('the short kick falls clear of the sub and the seeded kit is reused', () => {
  for (const rate of [44100, 48000]) {
    const a = card(rate), b = card(rate);
    a.play().stop(); b.play().stop(); a.play().stop();
    expect(a.samples.map(s => Bun.hash.crc32(s))).toEqual(b.samples.map(s => Bun.hash.crc32(s)));
    expect(a.samples.every(s => s.every(Number.isFinite) && s.some(x => Math.abs(x) > .01))).toBe(true);
    const x = a.parts.find(drum)!.buffer!.getChannelData(0);
    const crossings: number[] = [];
    for (let i = Math.round(rate * .009); i < x.length; i++) if (x[i - 1] <= 0 && x[i] > 0) crossings.push(i);
    expect(rate / (crossings[1] - crossings[0])).toBeWithin(125, 165);
    expect(rate / (crossings.at(-1)! - crossings.at(-2)!)).toBeWithin(95, 105);
    expect(Math.abs(x.at(-1)!)).toBeLessThan(.001);
    expect(a.parts.every(p => !p.to.length)).toBe(true);
  }
});

test('live scheduling recovers held notes after a stall, skips old hits and retires its sends', () => {
  const start = spyOn(globalThis, 'setInterval'), clear = spyOn(globalThis, 'clearInterval');
  const { play, advance, parts, state } = card();
  const song = play();
  try {
    const wake = start.mock.calls[0][0] as () => void;
    const first = parts.filter(p => p.from < Infinity), epoch = first[0].from;
    expect(first.every(p => p.from > 0 && p.from <= .18)).toBe(true);
    let peak = 0;
    for (let t = .08; t < cycle + .5; t += .08) {
      advance(t); wake();
      const n = parts.length;
      wake(); expect(parts.length).toBe(n);
      peak = Math.max(peak, parts.filter(p => p.from < Infinity && p.to.length).length);
    }
    expect(peak).toBeWithin(10, 40);
    expect(first.every(p => !p.to.length)).toBe(true);
    state('suspended');
    expect(clear).toHaveBeenCalledWith(start.mock.results[0].value);
    const n = parts.length, late = epoch + cycle * 304 + 54.31;
    advance(late); state('running');
    const now = parts.slice(n).filter(p => p.from < Infinity);
    expect(now.every(p => p.from > late && p.from < late + .18)).toBe(true);
    expect(now.filter(sub)).toHaveLength(1);
    expect(now.some(p => p.until > late + 3)).toBe(true);
    expect(now.filter(drum).map(p => Math.round((p.from - late) * 1000))).toEqual([66, 66, 168]);
    expect(start).toHaveBeenCalledTimes(2);
    song.stop(); song.stop();
    expect(song.gain.gain.value).toBe(0);
    expect(clear).toHaveBeenCalledWith(start.mock.results[1].value);
    advance(late + 1);
    const done = parts.length;
    wake(); state('running');
    expect(parts).toHaveLength(done);
    expect(parts.every(p => !p.to.length)).toBe(true);
    const again = play();
    state('suspended'); again.stop(); state('running');
    play(); state('closed');
    expect(parts.every(p => !p.to.length)).toBe(true);
  } finally {
    song.stop(); start.mockRestore(); clear.mockRestore();
  }
});
