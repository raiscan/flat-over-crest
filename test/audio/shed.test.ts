import { expect, test } from 'bun:test';
import { SHED, Surface } from '../../src/contracts';
import { vehicleState } from '../../src/game/pose';
import { tyreNoise } from '../../src/audio/nodes';
import { engineVoices, makeEngineModel } from '../../src/audio/engine-model';
import { strike } from '../../src/audio/foley';
import { apart } from './orders';

test('the singles fire every other turn, the scooter every turn and the tank three times a turn', () => {
  // At 3600 rpm one turn lasts 400 samples. Compare the pressure with the previous stroke and with the gap between strokes.
  for (const [id, turns] of [['potato', 2], ['puddle', 2], ['billycan', 2], ['margherita', 1], ['conker', 1], ['mousetrap', 1], ['elbows', 1], ['fishtank', 1 / 3]] as const) {
    const pipe = new Float32Array(36000);
    makeEngineModel(24000, engineVoices[id]).render(pipe, new Float32Array(pipe.length), 3600, 1, 0, 0, false, 1);
    const alike = (samples: number) => {
      let pair = 0, power = 0;
      for (let i = 12000; i < pipe.length; i++) { pair += pipe[i] * pipe[i - samples]; power += pipe[i] ** 2; }
      return pair / power;
    };
    expect(alike(Math.round(400 * turns)), id).toBeGreaterThan(.9);
    expect(alike(Math.round(200 * turns)), id).toBeLessThan(.15);
  }
});

test('the three cylinders of the Tabby take turns evenly, the two of the Tembo Twin and of the Carousel do not', () => {
  // how much the sound is like itself one beat earlier: two thirds of a turn for three cylinders, one turn for two
  const even = (id: 'tabby' | 'tembo' | 'carousel') => { const pipe = new Float32Array(36000), beat = 800 / engineVoices[id].cylinders; makeEngineModel(24000, engineVoices[id]).render(pipe, new Float32Array(pipe.length), 3600, 1, 0, 0, false, 1); let pair = 0, power = 0; for (let i = 12000; i < pipe.length; i++) { pair += pipe[i] * pipe[i - Math.round(beat)]; power += pipe[i] ** 2; } return pair / power; };
  expect(engineVoices.tabby.cylinders).toBe(3); expect(engineVoices.tabby.gaps).toBeUndefined(); expect(even('tabby')).toBeGreaterThan(.8); expect(even('tembo')).toBeLessThan(.6); expect(even('carousel')).toBeLessThan(.6);
});

test('with the throttle shut a two-stroke goes thin and misses most of its beats, and a big single burbles on', () => {
  // How much quieter it gets, and how many strong beats are left of those it had.
  const shut = (id: 'billycan' | 'conker' | 'mousetrap' | 'margherita', rpm: number) => {
    const m = makeEngineModel(24000, engineVoices[id]), run = (gas: number) => { const p = new Float32Array(24000); for (let i = 0; i < p.length; i += 600) m.render(p.subarray(i, i + 600), new Float32Array(600), rpm, gas, 0, 0, false, 1); return p.subarray(12000); };
    const loud = (p: Float32Array) => Math.sqrt(p.reduce((a, x) => a + x * x, 0) / p.length), beats = (p: Float32Array) => { const top = p.reduce((a, x) => Math.max(a, Math.abs(x)), 0), gap = 24000 * 60 / rpm * .45; let n = 0, last = -gap; p.forEach((x, i) => { if (Math.abs(x) > .4 * top && i - last > gap) { n++; last = i; } }); return n; };
    const on = run(1), off = run(0); return [loud(off) / loud(on), beats(off) / beats(on)] as const;
  };
  for (const rpm of [6000, 3500]) { const [single] = shut('billycan', rpm); expect(single).toBeGreaterThan(.33); for (const id of ['conker', 'mousetrap', 'margherita'] as const) { const [quiet, left] = shut(id, rpm); expect(quiet, id).toBeLessThan(.28); expect(left, id).toBeLessThan(.58); } }
});

test('no two share a voice, even at the same revs', () => {
  const engines = SHED.filter(id => engineVoices[id].cylinders && engineVoices[id].level !== 0);
  expect(SHED.filter(id => !engines.includes(id))).toEqual(['secondwind', 'soletrader']);
  for (const a of engines) for (const b of engines) if (a < b) expect(apart(a, b), a + ' ' + b).toBeGreaterThan(7);
});

test('the Puddle Jumper bangs when the foot comes off but the scooter does not', () => {
  for (const id of ['puddle', 'margherita'] as const) {
    const m = makeEngineModel(24000, engineVoices[id]), pipe = new Float32Array(6000), body = new Float32Array(6000);
    m.render(pipe, body, 6000, 1, 0, 0, false, 1);
    expect(m.bangs.strength).toBe(0);
    m.render(pipe, body, 4500, 0, 0, 0, false, 1);
    expect(m.bangs.strength > .4).toBe(id === 'puddle');
  }
});

test('the old twin coughs occasionally at idle, clears on the road and never spits a flame at rest', () => {
  for (const idle of [true, false]) {
    const twin = makeEngineModel(48000, engineVoices.sidekick), pipe = new Float32Array(4800), body = new Float32Array(4800);
    let coughs = 0, hardest = 0;
    for (let i = 0; i < 120; i++) {
      twin.render(pipe, body, idle ? 1000 : 4600, idle ? 0 : 1, 0, 0, false, 1);
      if (twin.bangs.strength) coughs++;
      hardest = Math.max(hardest, twin.bangs.strength); twin.bangs.strength = 0;
    }
    expect(coughs > 0).toBe(idle); expect(coughs).toBeLessThan(16); expect(hardest).toBeLessThan(.25);
  }
});

test('a skid on tracks leaves the sound of the wet road but loses the tyre squeal', () => {
  const car = vehicleState(), wheels = new Float32Array(7), tracks = new Float32Array(7);
  car.speed = 25; car.brake = 1;
  for (const wheel of car.wheels) {
    wheel.contact = true; wheel.surface = Surface.Tarmac; wheel.wet = .85; wheel.load = 3100; wheel.slipLat = 9;
  }
  tyreNoise(car, wheels); tyreNoise(car, tracks, true);
  expect(wheels[6]).toBeGreaterThan(.2); expect(tracks[6]).toBe(0);
  expect(tracks[3]).toBeGreaterThan(.1); expect(tracks.slice(0, 6)).toEqual(wheels.slice(0, 6));
});

test('the loose parts have four different takes with a quiet join and room left for the engine', () => {
  for (const name of ['fire', 'slap', 'pull', 'bounce', 'twang', 'wheel', 'fall', 'page', 'push', 'sprint', 'pizza', 'blub', 'track', 'crawl', 'chain', 'burner', 'chute', 'ball', 'fly', 'grunt', 'squeak', 'flap', 'tread', 'scrape'] as const) {
    const seen = new Set<number>();
    for (let i = 0; i < 4; i++) {
      const pcm = strike(name, i);
      let peak = 0;
      for (const x of pcm) peak = Math.max(peak, Math.abs(x));
      expect(peak, name).toBeGreaterThan(.075); expect(peak, name).toBeLessThan(.94);
      expect(Math.abs(pcm[0] - pcm[pcm.length - 1]), name).toBeLessThan(.25);
      seen.add(Bun.hash.crc32(pcm));
    }
    expect(seen.size, name).toBe(4);
  }
});

test('the pig squeals into the distance and back again before the remount', () => {
  const pcm = strike('squeak', 0), power = (at: number) => pcm.slice(at * 24000, (at + .075) * 24000).reduce((sum, x) => sum + x * x, 0);
  expect(power(.521)).toBeLessThan(.23 * Math.min(power(.09), power(1.18)));
  expect(pcm.length / 24000).toBeLessThan(1.4);
});

test('the spring loses tension and the slide whistle comes down before the landing', () => {
  // Find the strongest partial over 50 ms, ignoring the shorter rings.
  const peak = (notes: Float32Array, start: number) => {
    let best = 0, hz = 0;
    for (let f = 80; f <= 1800; f += 10) {
      const a = 2 * Math.cos(2 * Math.PI * f / 24000);
      let last = 0, previous = 0;
      for (let i = start; i < start + 1200; i++) {
        const next = notes[i] + a * last - previous; previous = last; last = next;
      }
      const power = last * last + previous * previous - a * last * previous;
      if (power > best) { best = power; hz = f; }
    }
    return hz;
  };
  const spring = strike('bounce', 0), whistle = strike('fall', 0);
  expect(peak(spring, 2550)).toBeGreaterThan(1.25 * peak(spring, 7800));
  expect(peak(whistle, 10000)).toBeGreaterThan(1.6 * peak(whistle, 2000));
  expect(peak(whistle, 10000)).toBeGreaterThan(2 * peak(whistle, 18800));
});
