import { engineVoices, makeEngineModel } from '../../src/audio/engine-model';

const rate = 48000;
const perRev = 2 * rate;
const exhaust = new Float32Array(perRev);
const body = new Float32Array(perRev);
const recordings = [1200, 3000, 5000, 7600];
const output = new Float32Array(recordings.length * rate);
for (let i = 0; i < recordings.length; i++) {
  makeEngineModel(rate, engineVoices.vesper).render(exhaust, body, recordings[i], 0.85, 0.7, 0, false, 1);
  output.set(exhaust.subarray(rate), i * rate);
}
await Bun.write('cache/audio/engine-spectrum.f32', output);
