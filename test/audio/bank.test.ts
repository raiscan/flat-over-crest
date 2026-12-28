import { expect, test } from 'bun:test';
import { ALL_CARS, CAR_SPEC } from '../../src/contracts';
import { makeBank, speedsOf } from '../../src/audio/bank';
import { createEngine } from '../../src/audio/engine';
import { engineVoices, makeModel, type EngineId } from '../../src/audio/engine-model';

/** nothing but buffers: enough to fill loops */
const card = (sampleRate: number) => ({
  sampleRate,
  createBuffer(sides: number, length: number) { const data = Array.from({ length: sides }, () => new Float32Array(length)); return { length, getChannelData: (side: number) => data[side] }; },
}) as unknown as BaseAudioContext;
const loud = (x: Float32Array) => Math.sqrt(x.reduce((sum, v) => sum + v * v, 0) / x.length);

test('loops go round without a click, as loud as the engine itself', async () => {
  const rate = 24000;
  for (const id of ['tarn', 'trophee', 'citizen', 'twostep', 'conker', 'kettle', 'diesel'] as EngineId[]) {
    const bank = (await makeBank(card(rate), id))!, voice = engineVoices[id], electric = !!voice.electric;
    expect(bank.loops.length, id).toBe(electric ? 17 : 16); expect(!!bank.lift, id).toBe(!electric);
    for (const [i, loop] of bank.loops.entries()) for (const side of [0, 1]) {
      const x = loop.getChannelData(side), steps = Array.from({ length: x.length - 1 }, (_, n) => Math.abs(x[n + 1] - x[n])).sort((a, b) => a - b);
      expect(x.every(Number.isFinite), id).toBe(true);
      expect(Math.abs(x[0] - x.at(-1)!), `${id} ${i} ${side}`).toBeLessThanOrEqual(steps[Math.floor(steps.length * 0.98)] * 1.2);
    }
    for (const pulling of [0, 1]) {
      const i = 4, live = [new Float32Array(rate * 2), new Float32Array(rate * 2)], rpm = bank.rpms[i];
      makeModel(rate, voice).render(live[0], live[1], rpm, electric ? pulling * 2 - 1 : pulling * 0.96, pulling * (voice.turbos === 4 ? 0.89 : 0.63), electric ? rpm * 1.013 : 0, false, 1);
      const [a, b] = [bank.loops[i + pulling * 8].getChannelData(0), live[0].subarray(rate)].map(loud);
      expect(Math.abs(20 * Math.log10(a / b)), `${id} ${pulling}`).toBeLessThan(1);
    }
    if (bank.lift) expect(bank.lift.getChannelData(0).at(-1)).toBeCloseTo(0, 3);
  }
});

test('an engine has loops for the revs it really does, and a steam engine turns no faster than its wheel', () => {
  for (const id of ALL_CARS) if (!CAR_SPEC[id].electric) { const rpms = speedsOf(id), { limit } = CAR_SPEC[id]; expect(Math.min(...rpms), id).toBeLessThan(limit / 2); expect(rpms.at(-1)! / limit, id).toBeWithin(1, 1.05); }
  const steam = speedsOf('kettle'); expect(steam).toEqual([...steam].sort((a, b) => a - b)); for (const rpm of steam) expect(rpm / 15 * .972 % 1).toBeCloseTo(0, 6); // four beats a turn, whole ones in a loop
});

test('a car nobody waits for any more is left half done', async () => {
  let made = 0; const ctx = card(8000), make = ctx.createBuffer.bind(ctx); ctx.createBuffer = (...a) => { made++; return make(...a); };
  expect(await makeBank(ctx, 'tarn', () => made < 3)).toBeNull(); expect(made).toBe(3);
});

test('every engine runs on a page without a worklet, and nothing is fetched for it', async () => {
  for (const id of ALL_CARS) expect(!!engineVoices[id].electric, id).toBe(!!CAR_SPEC[id].electric);
  const before = globalThis.fetch; let asked = 0, started = 0;
  globalThis.fetch = (async () => { asked++; throw Error('nothing to fetch'); }) as unknown as typeof fetch;
  try {
    const value = () => ({ value: 0, setTargetAtTime() {} }), node = () => { const n: any = { gain: value(), playbackRate: value(), connect: (to: unknown) => to, disconnect() {}, start() { started++; }, stop() {} }; return n; };
    for (const worklet of [undefined, { addModule: async () => { throw Error('refused'); } }]) {
      const ctx = Object.assign(card(8000), { currentTime: 0, audioWorklet: worklet, createGain: node, createChannelSplitter: node, createBufferSource: node }), engine = await createEngine(ctx as unknown as BaseAudioContext, node(), node());
      engine.setCar('vesper', 0); engine.setCar('twostep', 0); await engine.ready();
      expect(started).toBe(17); started = 0;
      engine.update({ rpm: 3000, throttle: 1, boost: 0, gearHz: 0, limiter: 0, doppler: 1, shift: 0 }, 0);
    }
    expect(asked).toBe(0);
  } finally { globalThis.fetch = before; }
});
