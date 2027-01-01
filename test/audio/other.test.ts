import { expect, test } from 'bun:test';
import { ALL_CARS, DRAGSTERS, SHED, type AudioFrame, type CarId, type RivalFrame, type SimEvent } from '../../src/contracts';
import { createEngine } from '../../src/audio/engine';
import type { AudioLibrary } from '../../src/audio/library';
import { RallyAudio, type CarSound } from '../../src/audio/mixer';
import { costume } from '../../src/audio/onesies';
import { OtherCar } from '../../src/audio/other';
import { Horn } from '../../src/audio/horn';
import { knock, type Steps } from '../../src/shared/monster-sound.ts';
import { bodyFor } from '../../src/gfx/monsters/rack.ts';
import { bodyNoise, hornGain } from '../../src/audio/monster.ts';
import { sound } from '../../src/audio/foley';
import { ShedSound } from '../../src/audio/tricks';
import { WordBook } from '../../src/audio/voice';
import { vehicleState } from '../../src/game/pose';

/** a sound card made of paper: it only remembers what every knob was turned to */
class Param { value = 1; setTargetAtTime(v: number) { this.value = v; } setValueAtTime(v: number) { this.value = v; } linearRampToValueAtTime(v: number) { this.value = v; } exponentialRampToValueAtTime(v: number) { this.value = v; } cancelScheduledValues() {} }
function paper() {
  const nodes: Record<string, any[]> = {};
  const make = (kind: string) => () => {
    const node: any = { kind, detune: new Param(), gain: new Param(), frequency: new Param(), Q: new Param(), pan: new Param(), delayTime: new Param(), playbackRate: new Param(), connect: (to: any) => node.to = to, disconnect() {}, start(t: number, offset = 0) { node.started = t; node.offset = offset; }, stop(t: number) { node.stopped = t; }, setPeriodicWave() {} };
    (nodes[kind] ??= []).push(node); return node;
  };
  const ctx = {
    currentTime: 0, sampleRate: 8000, createPeriodicWave: () => ({}),
    createBuffer(_: number, length: number, rate: number) {
      const data = new Float32Array(length);
      return { duration: length / rate, getChannelData: () => data };
    },
    createDynamicsCompressor: () => ({ ...make('Limiter')(), threshold: new Param(), knee: new Param(), ratio: new Param(), attack: new Param(), release: new Param() }),
    ...Object.fromEntries(['WaveShaper', 'Gain', 'BiquadFilter', 'StereoPanner', 'Delay', 'Oscillator', 'BufferSource', 'ChannelSplitter'].map(k => ['create' + k, make(k)])),
  };
  return { ctx: ctx as unknown as BaseAudioContext, nodes };
}

const sounds = Object.fromEntries(ALL_CARS.map(car => [car, { cabinHz: 1200, cabinTail: 0.7, tail: 1, body: 1, outsideHz: 9000 } satisfies CarSound])) as unknown as Record<CarId, CarSound>;
async function scene() {
  const { ctx, nodes } = paper(), cues: string[] = [], bank = {} as AudioBuffer;
  const library = { get: () => bank, decode: async () => bank } as unknown as AudioLibrary;
  const other = new OtherCar(ctx, library, {} as AudioNode, {} as AudioNode, sounds, () => ({ rate: new Param(), level: new Param() }) as any, name => cues.push(name));
  const mine = vehicleState(), theirs = vehicleState(), events: SimEvent[] = [];
  theirs.rpm = 5000; theirs.throttle = 1;
  const rival: RivalFrame = { car: theirs, id: 'tarn', livery: { primary: '', secondary: '', accent: '', number: 1, wrap: 'none' }, metal: 0, tyres: 'gravel', ringed: false, hornKind: 'own', lights: { head: false, brake: false, reverse: false }, horn: false, events, jumped: false };
  const frame = { car: mine, place: 'glen', camera: { pos: [0, 0, 0], forward: [0, 0, 1], up: [0, 1, 0], vel: [0, 0, 0], mode: 'chase' } } as unknown as AudioFrame;
  other.update(rival, frame, 0); while (!nodes.ChannelSplitter) await Bun.sleep(1); // the engine's loops are ready a moment later
  const hear = (z: number, x = 0, vz = 0) => {
    theirs.pos = [x, 0, z]; theirs.vel = [0, 0, vz]; other.update(rival, frame, 1); const pitch = Math.max(...nodes.BufferSource.map(s => s.playbackRate.value));
    return { pan: nodes.StereoPanner[0].pan.value as number, loud: nodes.Gain[0].gain.value as number, dull: nodes.BiquadFilter[0].frequency.value as number, pitch };
  };
  return { ctx, library, other, rival, frame, events, cues, nodes, hear };
}

test('the other car is heard where it is: side, distance, and higher while it comes nearer', async () => {
  const { hear, frame } = await scene(), near = hear(6), far = hear(80);
  expect(near.loud).toBeGreaterThan(far.loud * 4); expect(near.dull).toBeGreaterThan(far.dull); expect(hear(600).loud).toBe(0);
  // looking along +z with y up, right is -x
  expect(hear(5, -5).pan).toBeGreaterThan(0.4); expect(hear(5, 5).pan).toBeLessThan(-0.4);
  const still = hear(20).pitch; expect(hear(20, 0, -30).pitch / still).toBeCloseTo(343 / 313, 2); expect(hear(20, 0, 30).pitch / still).toBeCloseTo(343 / 373, 2);
  frame.car.vel = [0, 0, 30]; expect(hear(20, 0, 30).pitch).toBeCloseTo(still, 3); // side by side there is no Doppler
  const open = hear(6); frame.camera.mode = 'cockpit'; const inside = hear(6); expect(inside.loud).toBeLessThan(open.loud); expect(inside.dull).toBeLessThan(open.dull / 3);
});

test('its horn and knocks are heard, a bump between the two only once, and nothing when it is gone', async () => {
  const { other, rival, frame, events, cues, nodes, hear } = await scene(); hear(3);
  events.push({ type: 'impact', kind: 3, speed: 6, pos: [0, 0, 1.5], normal: [0, 0, 1] }); hear(3); expect(cues).toEqual([]);
  events[0] = { type: 'impact', kind: 3, speed: 6, pos: [0, 0, 40], normal: [0, 0, 1] }; hear(41); expect(cues).toEqual(['barrier']);
  rival.horn = true; expect(nodes.Oscillator).toBeUndefined(); hear(3); expect(nodes.Oscillator.length).toBeGreaterThan(0);
  const count = nodes.Oscillator.length; other.hush(2); for (const gain of nodes.Gain.slice(0, 4)) expect(gain.gain.value).toBe(0);
  rival.horn = false; other.update(rival, frame, 3); expect(nodes.Oscillator.length).toBe(count);
});

test('the other tank clatters at two track speeds and a held horn never hoots over its own gun', async () => {
  const { other, rival, frame, events, nodes } = await scene();
  rival.id = 'fishtank'; rival.horn = true;
  const car = rival.car; car.shed = [1, 0, 1, 0]; car.speed = 10; car.angVel[1] = 1;
  other.update(rival, frame, 1);
  const belts = nodes.BufferSource.filter(p => p.loop && p.buffer?.getChannelData && p.playbackRate.value !== 1);
  const rates = belts.filter(b => belts.some(other => other !== b && other.buffer === b.buffer)).map(b => b.playbackRate.value).sort((a, b) => a - b);
  expect(rates[0]).toBeCloseTo((10 - .89) / 9.8); expect(rates[1]).toBeCloseTo((10 + .89) / 9.8);
  const shot = (time: number, n: number, size: number) => {
    car.shed = [0, 3.14, n, 0];
    events.push({ type: 'trick', what: 'fire', size, pos: [0, 1.8, 3] }); other.update(rival, frame, time); events.length = 0;
    return nodes.BufferSource.filter(p => !p.loop && p.started >= time);
  };
  const first = shot(1.4, 2, 1); expect(first.some(p => p.started > 2.3 && p.started < 2.4)).toBe(true);
  car.shed[0] = .38; other.update(rival, frame, 2.35); expect(nodes.Oscillator).toBeUndefined();
  rival.horn = false; other.update(rival, frame, 2.4); rival.horn = true; other.update(rival, frame, 2.5);
  expect(nodes.Oscillator.length).toBe(2);
  const third = shot(4, 3, 1);
  expect(third.some(p => p.started > 4.9 && p.started < 5)).toBe(true); expect(third[0].buffer).not.toBe(first[0].buffer);
  const forward = shot(7, 6, .8);
  expect(forward.some(p => p.started > 7.9 && p.started < 8)).toBe(true);
  other.hush(7.1); for (const p of forward) expect(p.stopped).toBeLessThan(7.2);
});

test('even a horn from the shop has to wait until the tank is reloading', async () => {
  const { other, rival, frame, nodes, events } = await scene();
  rival.id = 'fishtank'; rival.horn = true; rival.hornKind = 'train'; rival.car.shed = [1, 0, 0, 0];
  other.update(rival, frame, 1); expect(nodes.Oscillator).toBeUndefined();
  rival.horn = false; other.update(rival, frame, 1.1);
  rival.car.shed[0] = .3; rival.horn = true; other.update(rival, frame, 2);
  expect(nodes.Oscillator).toHaveLength(5);
  events.push({ type: 'trick', what: 'fire', size: 1, pos: [0, 1.8, 3] }); other.update(rival, frame, 3.75);
  for (const pipe of nodes.Oscillator) expect(pipe.stopped).toBeLessThan(3.85);
});

test('only the third backward fish in our own rear chase view catches the camera', async () => {
  const { ctx, nodes, frame, library } = await scene();
  const shed = new ShedSound('fishtank', ctx, new Horn(ctx, {} as AudioNode), library);
  const hits = (time: number, n: number, size: number, mode: AudioFrame['camera']['mode'], z: number) => {
    frame.car.shed = [0, 3.14, n, 0]; frame.camera.mode = mode; frame.camera.forward[2] = z;
    shed.update(frame.car, frame, time, 1, 1, 0, false, 'own');
    shed.event({ type: 'trick', what: 'fire', size, pos: [0, 1.8, 3] }, time);
    return nodes.BufferSource.some(p => !p.loop && p.started > time + .16 && p.started < time + .2);
  };
  expect(hits(1, 2, 1, 'chase', -1)).toBe(false);
  expect(hits(4, 3, 1, 'chase', -1)).toBe(true);
  expect(hits(7, 6, .8, 'chase', -1)).toBe(false);
  expect(hits(10, 9, 1, 'cockpit', -1)).toBe(false);
  expect(hits(13, 12, 1, 'chase', 1)).toBe(false);
});

test('the roadside van falls late and the ticking wheel stays with it as we pass', async () => {
  const { ctx, nodes, frame, library } = await scene();
  const shed = new ShedSound('runnerbean', ctx, new Horn(ctx, {} as AudioNode), library);
  const hear = (time: number) => shed.update(frame.car, frame, time, 1, 1, 0, false, 'own');
  frame.car.vel[2] = 34;
  hear(1); shed.event({ type: 'trick', what: 'tipped', pos: [-3, 0, 10], size: .6 }, 1);
  const [crash, wheel] = nodes.BufferSource.filter(p => !p.loop);
  expect(crash.started).toBeCloseTo(1.45); expect(wheel.started).toBeGreaterThan(crash.started);
  const pan = nodes.StereoPanner.at(-1)!.pan;
  expect(pan.value).toBeGreaterThan(0); expect(wheel.playbackRate.value).toBeGreaterThan(1);
  frame.camera.pos[2] = 34; hear(2);
  expect(wheel.playbackRate.value).toBeLessThan(1);
  shed.hush(2.1); expect(wheel.stopped).toBeLessThan(2.2);
});

test('clearing three posts in one sofa jump gets one reward after the cups', async () => {
  const { ctx, nodes, frame, library } = await scene();
  const shed = new ShedSound('potato', ctx, new Horn(ctx, {} as AudioNode), library);
  shed.update(frame.car, frame, 1, 1, 1, 0, false, 'own');
  const before = nodes.BufferSource.length;
  shed.event({ type: 'land', speed: 5 }, 1);
  for (let i = 0; i < 3; i++) shed.event({ type: 'trick', what: 'bravo', size: .4, pos: frame.car.pos }, 1);
  const after = nodes.BufferSource.slice(before);
  expect(after).toHaveLength(2); expect(after[1].started).toBeGreaterThan(after[0].started);
});

test('a film supplies the missing horn and four deliveries get four different cheers from the spectators', async () => {
  const { ctx, nodes, frame, library } = await scene();
  const shed = new ShedSound('margherita', ctx, new Horn(ctx, {} as AudioNode), library);
  frame.camera.mode = 'replay';
  const cheers = new Set<number>();
  for (let t = 1; t < 9; t += 2) {
    shed.update(frame.car, frame, t, 1, 1, 0, false, 'own');
    shed.event({ type: 'trick', what: 'pizza', pos: frame.car.pos, size: 1 }, t);
    shed.event({ type: 'trick', what: 'delivered', pos: [5, 0, 2], size: 1 }, t + .5);
    const reply = nodes.BufferSource.at(-1)!;
    expect(reply.buffer).toBe(library.get('crowd')); expect(reply.stopped - reply.started).toBeLessThan(1.2);
    expect(nodes.StereoPanner.at(-1)!.pan.value).toBeLessThan(-.5);
    cheers.add(reply.offset);
  }
  expect(nodes.Oscillator).toHaveLength(8); expect(cheers.size).toBe(4);
});

test('the board trades the scrape of its tail for the flapping of the onesie, even on a replay', async () => {
  const { ctx, nodes, frame, library } = await scene();
  const before = nodes.BufferSource.length;
  const shed = new ShedSound('piggyback', ctx, new Horn(ctx, {} as AudioNode), library);
  const sound = nodes.BufferSource.slice(before).filter(p => p.loop).map(p => p.to.gain);
  const car = frame.car; car.speed = 17; car.brake = 1; car.wheels[0].contact = true;
  shed.update(car, frame, 1, 1, 1, 0, false, 'own');
  expect(sound.map(g => g.value > 0)).toEqual([true, true, false]);
  car.shed = [.3, 0, 1, 0]; for (const w of car.wheels) w.contact = false;
  shed.update(car, frame, 2, 1, 1, 0, false, 'own');
  expect(sound.map(g => g.value > 0)).toEqual([false, false, true]);
  car.shed[2] = .39; shed.update(car, frame, 3, 1, 1, 0, false, 'own');
  expect(sound.every(g => g.value === 0)).toBe(true);
});

test('the garage lets go of the patter when the Sole Trader falls quiet or another car arrives', async () => {
  const { ctx, nodes, library } = await scene(), car = vehicleState();
  let time = 1;
  const mixer = new RallyAudio(ctx, library, () => time);
  for (const next of ['vesper', null] as const) {
    mixer.rev('soletrader', car);
    const loop = nodes.BufferSource.at(-1);
    expect(loop.loop).toBe(true); expect(loop.stopped).toBeUndefined();
    time += .2; mixer.rev('soletrader', car, .3); expect(nodes.BufferSource.at(-1)).toBe(loop);
    time += .2; mixer.rev(next, car);
    expect(loop.to.gain.value).toBe(0); expect(loop.stopped).toBeGreaterThan(time); expect(loop.stopped).toBeLessThan(time + .2);
  }
});

test('changing passenger can be heard at once on the same board in the garage', async () => {
  const { ctx, nodes, library } = await scene();
  let time = 1;
  const mixer = new RallyAudio(ctx, library, () => time);
  mixer.mate = 'gran'; mixer.setCar('piggyback');
  const tryHorn = () => {
    const before = nodes.BufferSource.length; mixer.honk('own'); time += .1;
    return nodes.BufferSource.slice(before).filter(p => !p.loop);
  };
  const hen = tryHorn();
  expect(Bun.hash.crc32(hen[0].buffer.getChannelData(0))).toBe(Bun.hash.crc32(costume('gran', 'call', 0)));
  mixer.mate = 'gran'; expect(tryHorn()).toHaveLength(0);
  mixer.mate = 'dai'; const dragon = tryHorn();
  expect(hen[0].to.to.gain.value).toBe(0);
  expect(Bun.hash.crc32(dragon[0].buffer.getChannelData(0))).toBe(Bun.hash.crc32(costume('dai', 'call', 0)));
  expect(nodes.Oscillator).toBeUndefined();
  mixer.mate = 'rory'; tryHorn(); expect(nodes.Oscillator).toHaveLength(1);
});

test('the garage only prepares the passenger who stayed and reuses the flight loop on every tap', async () => {
  const { ctx, library } = await scene();
  let time = 0, serial = 0, buffers = 0;
  const mixer = new RallyAudio(ctx, library, () => time), make = ctx.createBuffer.bind(ctx);
  ctx.createBuffer = (...args) => { buffers++; return make(...args); };
  const jobs = new Map<number, IdleRequestCallback>(), { requestIdleCallback, cancelIdleCallback } = globalThis;
  globalThis.requestIdleCallback = job => { jobs.set(++serial, job); return serial; };
  globalThis.cancelIdleCallback = id => { jobs.delete(id); };
  try {
    mixer.mate = 'gran'; mixer.setCar('piggyback');
    mixer.mate = 'veikko';
    expect(jobs.size).toBe(1);
    const before = buffers, count = 4 * 5; // four each for the horn, launch, landing, fall and climb back on
    for (const [id, job] of jobs) {
      jobs.delete(id); job({} as IdleDeadline);
      expect(serial).toBeLessThanOrEqual(count + 1); // the hen had one job, cancelled
    }
    expect(buffers - before).toBe(count);
    for (let i = 0; i < 5; i++) { time += 1; mixer.honk('own'); }
    expect(buffers - before).toBe(count);
  } finally {
    globalThis.requestIdleCallback = requestIdleCallback; globalThis.cancelIdleCallback = cancelIdleCallback;
  }
});

test('the other board brings its own passenger and a film supplies the horn only once', async () => {
  const { other, rival, frame, events, nodes } = await scene();
  rival.id = 'piggyback'; frame.camera.mode = 'replay';
  const ride = (time: number) => {
    const before = nodes.BufferSource.length;
    for (const what of ['fly', 'grunt', 'fall'] as const) events.push({ type: 'trick', what, size: 1, pos: rival.car.pos });
    other.update(rival, frame, time); events.length = 0;
    return nodes.BufferSource.slice(before).filter(p => !p.loop).map(p => Bun.hash.crc32(p.buffer.getChannelData(0)));
  };
  const expected = (mate: 'declan' | 'veikko') => (['call', 'fly', 'grunt', 'squeak'] as const).map(what => Bun.hash.crc32(costume(mate, what, 0)));
  rival.mate = 'declan'; rival.horn = true; expect(ride(1)).toEqual(expected('declan'));
  rival.mate = 'veikko'; rival.horn = false; expect(ride(3)).toEqual(expected('veikko'));
  expect(nodes.Oscillator).toBeUndefined();
  rival.mate = undefined; expect(ride(5)).toHaveLength(3); expect(nodes.Oscillator).toHaveLength(1);
});

test('the garage uses the same trick as the road even with the world asleep', async () => {
  const { ctx, nodes, library } = await scene();
  const door = {} as AudioNode, horn = new Horn(ctx, door);
  for (const id of SHED) {
    const shed = new ShedSound(id, ctx, horn, library), before = nodes.BufferSource.length;
    horn.hush(1); shed.show(1, door);
    const played = nodes.BufferSource.slice(before).filter(p => !p.loop);
    expect(played.length, id).toBeGreaterThan(0); expect(played[0].started, id).toBe(1);
    const preview = played[0].to.to;
    expect(played.every(p => p.to.to === preview && preview.to === door), id).toBe(true);
    shed.retire(3); expect(preview.gain.value, id).toBe(0);
  }
});

test('two engines need the worklet only once, and one that is switched off is silent', async () => {
  let text = '', loads = 0, made = 0; const before = (globalThis as any).AudioWorkletNode;
  (globalThis as any).AudioWorkletNode = class { port = {}; parameters = { get: () => new Param() }; constructor() { made++; } connect() {} };
  try {
    const ctx = { audioWorklet: { addModule: async (url: string) => { loads++; text = await (await fetch(url)).text(); } } } as unknown as BaseAudioContext;
    await createEngine(ctx, {} as AudioNode, {} as AudioNode); await createEngine(ctx, {} as AudioNode, {} as AudioNode);
  } finally { (globalThis as any).AudioWorkletNode = before; }
  expect(loads).toBe(1); expect(made).toBe(2);
  let Engine: any; new Function('AudioWorkletProcessor', 'registerProcessor', 'sampleRate', text)(class { port = { postMessage() {} }; }, (_: string, c: any) => { Engine = c; }, 48000);
  const engine = new Engine(), run = (rpm: number) => { const out = [[new Float32Array(128)], [new Float32Array(128)]]; let sum = 0; for (let i = 0; i < 40; i++) { for (const [o] of out) o.fill(0); expect(engine.process([], out, { rpm: [rpm], throttle: [1], boost: [0.5], gearHz: [200], limiter: [0], doppler: [1], shift: [0], note: [0], car: [1] })).toBe(true); for (const x of out[0][0]) sum += Math.abs(x); } return sum; };
  expect(run(5000)).toBeGreaterThan(1); expect(run(0)).toBe(0);
});

test('even a rider from another computer can spend at most one cushion at a time', async () => {
  const { ctx, library, nodes, frame, rival } = await scene();
  const shed = new ShedSound('secondwind', ctx, new Horn(ctx, {} as AudioNode), library);
  const before = nodes.BufferSource.length;
  const hear = (time: number, age: number) => {
    rival.car.shed = [2, 0, 47, age];
    shed.update(rival.car, frame, time, 1, 1, 0, false, 'own');
  };
  hear(1, .01); hear(1.1, .11); hear(1.2, .21);
  const made = nodes.BufferSource.slice(before);
  expect(made).toHaveLength(1); expect(made[0].buffer.duration).toBeLessThanOrEqual(2.8);
  hear(1.3, 0); expect(made[0].to.gain.value).toBe(0);
  hear(1.4, .01); expect(nodes.BufferSource.length).toBe(before + 2);
  shed.retire(1.5);
});

test('one closing of the cushion in slow motion, and a fresh sound after a seek', async () => {
  const { ctx, library, nodes, frame } = await scene();
  const shed = new ShedSound('secondwind', ctx, new Horn(ctx, {} as AudioNode), library);
  const before = nodes.BufferSource.length;
  let time = 1;
  const hear = (age: number, speed = .25, seek = false) => {
    frame.car.shed = [.9, 0, 10, age]; frame.replaySpeed = speed; frame.sought = seek;
    shed.update(frame.car, frame, time += 1 / 60, 1, 1, 0, false, 'own');
  };
  for (const age of [.2, .204, .208, .156, .104, .052, 0]) hear(age);
  expect(nodes.BufferSource.length).toBe(before + 1);
  const first = nodes.BufferSource[before];
  expect(first.to.gain.value).toBe(0); expect(first.playbackRate.value).toBe(.25);
  hear(.3); hear(.31, 1);
  const second = nodes.BufferSource[before + 1];
  expect(second.playbackRate.value).toBe(1);
  hear(.27, .25, true); hear(.274);
  expect(second.to.gain.value).toBe(0); expect(nodes.BufferSource.length).toBe(before + 3);
  const third = nodes.BufferSource[before + 2];
  expect(third.buffer.duration / third.playbackRate.value).toBeCloseTo(.9 * 2.8 * 4, 2);
  shed.retire(time);
});

test('the reader says a name, a line made of parts, and leaves out what nobody has recorded', async () => {
  const words = (await Bun.file('assets/audio/voices/rory/codriver.json').json())['voice-words'], book = new WordBook();
  Object.assign(book, { words, sound: { buffer: {}, shift: 0 }, job: Promise.resolve() });
  const said = await book.say({} as BaseAudioContext, ['Second Wind', 'nobody has ever said this', 'Ghost · On']);
  expect(said.map(s => s.from)).toEqual(['second-wind', 'ghost', 'on'].map(id => words[id][0]));
});

test('the point where the rider got off cannot pump or open the valve', async () => {
  const { ctx, library, nodes, frame } = await scene();
  const shed = new ShedSound('secondwind', ctx, new Horn(ctx, {} as AudioNode), library);
  const before = nodes.BufferSource.length;
  frame.hill = 'sand';
  let time = 1;
  const hear = (mark: number) => {
    frame.car.shed = [.5, mark, mark ? 1 : 0, mark ? .23 : 0];
    shed.update(frame.car, frame, time += .02, 1, 1, 0, false, 'own');
  };
  hear(0); hear(.01); hear(0); hear(-.01);
  expect(nodes.BufferSource.length).toBe(before);
  frame.hill = undefined;
  hear(.01);
  expect(nodes.BufferSource.length).toBeGreaterThan(before);
  shed.retire(time);
});

test('on the same Pogo the new horn is heard in the garage, on film and on the other side of the table', async () => {
  const { ctx, nodes, library, frame, other, rival, events } = await scene();
  const mixer = new RallyAudio(ctx, library, () => 1);
  const horn = bodyNoise(ctx, bodyFor('pogo', 'overbite')!.horn!), played = () => nodes.BufferSource.filter(p => p.buffer === horn);
  mixer.setCar('pogo'); mixer.honk('own'); expect(played()).toHaveLength(0);
  mixer.setCar('pogo', false, null, 'overbite'); mixer.honk('own'); expect(played()).toHaveLength(1);
  expect(played()[0].to.gain.value).toBeCloseTo(hornGain(horn.getChannelData(0)), 5);
  rival.id = 'pogo'; rival.livery.body = 'overbite'; rival.horn = true;
  other.update(rival, frame, 2); expect(played()).toHaveLength(2);
  events.push({ type: 'trick', what: 'rearup', size: 1, pos: [0, 0, 0] });
  other.update(rival, frame, 2.02); expect(played()).toHaveLength(2);
  rival.horn = false; other.update(rival, frame, 5); expect(played()).toHaveLength(3);
  rival.livery.body = 'pickup'; other.update(rival, frame, 8); expect(played()).toHaveLength(3);
});

test('a moving ram, one sound per bend, two loose clips and a heavy landing on the milk round', async () => {
  const { ctx, nodes, library, frame } = await scene(), car = frame.car, horn = new Horn(ctx, {} as AudioNode);
  const ring: Steps = [[0, .1, 2333, 2300, .5, 'ring']], thump: Steps = [[0, .2, 185, 42, .5, 'thump']];
  const heard = (sound: Steps) => nodes.BufferSource.filter(p => p.buffer === bodyNoise(ctx, sound));
  const shed = new ShedSound('sixpence', ctx, horn, library, horn, 'rory', {
    engine: 'hum', bend: speed => speed >= 5 ? ring : undefined, landing: speed => speed > 5 ? thump : undefined,
  });
  const pump = nodes.BufferSource.at(-1);
  const at = (t: number) => shed.update(car, frame, t, 1, 1, 0, false, 'own');
  car.speed = 13; at(1); expect(pump.to.gain.value).toBe(0);
  car.wheels[2].steer = .05; car.angVel[1] = .4; at(1.05); expect(pump.to.gain.value).toBeGreaterThan(0);
  for (let i = 1; i <= 20; i++) at(1.05 + i * .05);
  expect(heard(ring)).toHaveLength(1); expect(pump.to.gain.value).toBe(0);
  car.angVel[1] = -.35; at(2.1); expect(heard(ring)).toHaveLength(2);
  shed.event({ type: 'land', speed: 4 }, 2.15); shed.event({ type: 'land', speed: 6 }, 3); expect(heard(thump)).toHaveLength(1);
  knock(car, ring); knock(car, ring); knock(car, thump); at(3.05); at(3.1);
  expect(heard(ring)).toHaveLength(3); expect(heard(thump)).toHaveLength(2);
});

test('a chorus stays as loud as one trumpet, without turning up the quiet parts', () => {
  const call = new Float32Array(12000);
  expect(hornGain(call)).toBe(1);
  call.fill(.08); expect(hornGain(call)).toBe(1);
  call.fill(.64, 4321, 4321 + 3600);
  expect(hornGain(call)).toBeCloseTo(.14 / .64, 5);
  expect(hornGain(new Float32Array(2200).fill(.5))).toBeCloseTo(.28, 5);
});

test('the prize truck and the Stilts body share an ignition sound in the garage and at the other seat', async () => {
  const { ctx, nodes, library, frame, other, rival, events } = await scene();
  let time = 1;
  const mixer = new RallyAudio(ctx, library, () => time);
  const ignition = bodyNoise(ctx, bodyFor('stilts', 'matador')!.horn!), starts = () => nodes.BufferSource.filter(p => p.buffer === ignition).length;
  const fire = { type: 'trick', what: 'jack', size: 1, pos: [0, 0, 0] } as SimEvent;
  mixer.setCar('moonster'); mixer.honk('own'); expect(starts()).toBe(1);
  time = 3; mixer.setCar('stilts', false, null, 'matador'); mixer.honk('own'); expect(starts()).toBe(2);
  rival.id = 'moonster'; rival.car.shed = [.125, .25, 1, .875]; rival.horn = true;
  events.push(fire); other.update(rival, frame, 4); events.length = 0;
  expect(starts()).toBe(3);
  other.update(rival, frame, 6); expect(starts()).toBe(3);
  rival.id = 'stilts'; rival.livery.body = 'pickup'; events.push(fire);
  other.update(rival, frame, 7); expect(starts()).toBe(3);
});

test('a squeeze and a spring are two short sounds on the effects bus', async () => {
  const { ctx, nodes, library } = await scene();
  const mixer = new RallyAudio(ctx, library, () => 3);
  mixer.event({ type: 'pancake', pop: false }); mixer.event({ type: 'pancake', pop: true });
  const [a, b] = nodes.BufferSource.slice(-2);
  expect(a.to).toBe(b.to); expect(a.buffer).not.toBe(b.buffer);
  for (const source of [a, b]) {
    const samples: Float32Array = source.buffer.getChannelData(0);
    expect(source.buffer.duration).toBeLessThan(.8);
    expect(samples.every(Number.isFinite)).toBeTrue();
    expect(samples.some(x => Math.abs(x) > .15)).toBeTrue();
  }
});

test('a parachute goes off once in either lane, says its own piece and flutters until the machine stands', async () => {
  const { ctx, nodes, library, frame, other, rival } = await scene();
  for (const id of DRAGSTERS) {
    const start = nodes.BufferSource.length, shed = new ShedSound(id, ctx, new Horn(ctx, {} as AudioNode), library);
    const flutter = nodes.BufferSource[start], car = vehicleState(), before = nodes.BufferSource.length; let time = 1;
    const hear = (open: number, speed: number) => { car.shed = [1, 0, open, 0]; car.speed = speed; shed.update(car, frame, time += 1 / 60, 1, 1, 0, false, 'own'); return nodes.BufferSource.slice(before); };
    expect(hear(0, 130), id).toHaveLength(0); expect(flutter.to.gain.value).toBe(0);
    const [bang, joke] = hear(.01, 130); expect(bang.buffer).toBe(sound(ctx, 'chute', 0)); expect(joke.started).toBeGreaterThan(bang.started + .5); expect(joke.buffer).not.toBe(bang.buffer);
    expect(hear(.4, 128)).toHaveLength(2); expect(hear(1, 90)).toHaveLength(2); expect(flutter.to.gain.value).toBeGreaterThan(.5);
    hear(1, 0); expect(flutter.to.gain.value).toBe(0);
    // the next race: folded up again, and it goes off a second time
    shed.hush(time); time += 1; hear(0, 0); hear(0, 100); expect(hear(.01, 100), id).toHaveLength(4); shed.retire(time);
  }
  // a film that is wound to a place where it has long been open does not bang
  rival.id = 'flipflop'; rival.car.shed = [1, 0, 1, 0]; rival.car.speed = 60; other.update(rival, frame, 2); const quiet = nodes.BufferSource.length; other.update(rival, frame, 2.02); expect(nodes.BufferSource.length).toBe(quiet);
  rival.car.shed = [1, 0, 0, 0]; other.update(rival, frame, 2.04); rival.car.shed = [1, 0, .02, 0]; other.update(rival, frame, 2.06); expect(nodes.BufferSource.length).toBe(quiet + 2);
});
