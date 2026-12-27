import { expect, test } from 'bun:test';
import { CARS, type AudioFrame, type CarId, type RivalFrame, type SimEvent } from '../../src/contracts';
import { createEngine } from '../../src/audio/engine';
import type { AudioLibrary } from '../../src/audio/library';
import type { CarSound } from '../../src/audio/mixer';
import { OtherCar } from '../../src/audio/other';
import { vehicleState } from '../../src/game/pose';

/** a sound card made of paper: it only remembers what every knob was turned to */
class Param { value = 1; setTargetAtTime(v: number) { this.value = v; } setValueAtTime(v: number) { this.value = v; } cancelScheduledValues() {} }
function paper() {
  const nodes: Record<string, any[]> = {};
  const make = (kind: string) => () => {
    const node = { kind, gain: new Param(), frequency: new Param(), Q: new Param(), pan: new Param(), delayTime: new Param(), playbackRate: new Param(), connect: (to: any) => to, disconnect() {}, start() {}, stop() {}, setPeriodicWave() {} };
    (nodes[kind] ??= []).push(node); return node;
  };
  const ctx = { currentTime: 0, createPeriodicWave: () => ({}), ...Object.fromEntries(['Gain', 'BiquadFilter', 'StereoPanner', 'Delay', 'Oscillator', 'BufferSource', 'ChannelSplitter'].map(k => ['create' + k, make(k)])) };
  return { ctx: ctx as unknown as BaseAudioContext, nodes };
}

const sounds = Object.fromEntries(CARS.map(car => [car, { cabinHz: 1200, cabinTail: 0.7, tail: 1, body: 1, outsideHz: 9000 } satisfies CarSound])) as unknown as Record<CarId, CarSound>;
async function scene() {
  const { ctx, nodes } = paper(), cues: string[] = [], bank = {} as AudioBuffer;
  const library = { get: () => bank, decode: async () => bank } as unknown as AudioLibrary;
  const other = new OtherCar(ctx, library, {} as AudioNode, {} as AudioNode, sounds, () => ({ rate: new Param(), level: new Param() }) as any, name => cues.push(name));
  const mine = vehicleState(), theirs = vehicleState(), events: SimEvent[] = [];
  theirs.rpm = 5000; theirs.throttle = 1;
  const rival: RivalFrame = { car: theirs, id: 'tarn', livery: { primary: '', secondary: '', accent: '', number: 1, wrap: 'none' }, metal: 0, tyres: 'gravel', ringed: false, hornKind: 'own', lights: { head: false, brake: false, reverse: false }, horn: false, events, jumped: false };
  const frame = { car: mine, place: 'glen', camera: { pos: [0, 0, 0], forward: [0, 0, 1], up: [0, 1, 0], vel: [0, 0, 0], mode: 'chase' } } as unknown as AudioFrame;
  other.update(rival, frame, 0); await Bun.sleep(1); // the engine's recordings arrive a moment later
  const hear = (z: number, x = 0, vz = 0) => {
    theirs.pos = [x, 0, z]; theirs.vel = [0, 0, vz]; other.update(rival, frame, 1); const pitch = Math.max(...nodes.BufferSource.map(s => s.playbackRate.value));
    return { pan: nodes.StereoPanner[0].pan.value as number, loud: nodes.Gain[0].gain.value as number, dull: nodes.BiquadFilter[0].frequency.value as number, pitch };
  };
  return { other, rival, frame, events, cues, nodes, hear };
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

test('two engines need the worklet only once, and one that is switched off is silent', async () => {
  let text = '', loads = 0, made = 0; const before = (globalThis as any).AudioWorkletNode;
  (globalThis as any).AudioWorkletNode = class { port = {}; parameters = { get: () => new Param() }; constructor() { made++; } connect() {} };
  try {
    const ctx = { audioWorklet: { addModule: async (url: string) => { loads++; text = await (await fetch(url)).text(); } } } as unknown as BaseAudioContext, none = async () => { throw new Error('no recordings wanted'); };
    await createEngine(ctx, {} as AudioNode, {} as AudioNode, none); await createEngine(ctx, {} as AudioNode, {} as AudioNode, none);
  } finally { (globalThis as any).AudioWorkletNode = before; }
  expect(loads).toBe(1); expect(made).toBe(2);
  let Engine: any; new Function('AudioWorkletProcessor', 'registerProcessor', 'sampleRate', text)(class { port = { postMessage() {} }; }, (_: string, c: any) => { Engine = c; }, 48000);
  const engine = new Engine(), run = (rpm: number) => { const out = [[new Float32Array(128)], [new Float32Array(128)]]; let sum = 0; for (let i = 0; i < 40; i++) { for (const [o] of out) o.fill(0); expect(engine.process([], out, { rpm: [rpm], throttle: [1], boost: [0.5], gearHz: [200], limiter: [0], doppler: [1], shift: [0], note: [0], car: [1] })).toBe(true); for (const x of out[0][0]) sum += Math.abs(x); } return sum; };
  expect(run(5000)).toBeGreaterThan(1); expect(run(0)).toBe(0);
});
