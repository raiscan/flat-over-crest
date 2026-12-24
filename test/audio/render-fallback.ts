import { CARS } from '../../src/contracts';
import { engineVoices, makeEngineModel, renderPressureRelease } from '../../src/audio/engine-model';
import { fallbackBank, fallbackRpms, fallbackDuration, fallbackLead, fallbackStride } from '../../src/audio/engine';

const rate = 32000;
const length = Math.round(rate * fallbackStride);
const loop = Math.round(rate * fallbackDuration);
const lead = Math.round(rate * fallbackLead);
const pre = Math.round(rate * 0.064);
const warm = rate / 2;
const exhaust = new Float32Array(warm + loop);
const mechanical = new Float32Array(exhaust.length);

async function encode(name: string, pcm: Float32Array<ArrayBuffer>, channels: number, bitrate: string) {
  const out = `cache/audio/${name}.mp3`;
  const result = Bun.spawnSync([
    'ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', String(rate), '-ac', String(channels), '-i', 'pipe:0',
    '-codec:a', 'libmp3lame', '-joint_stereo', '0', '-b:a', bitrate, out,
  ], { stdin: Buffer.from(pcm.buffer), stderr: 'inherit' });
  if (result.exitCode) throw new Error(`Could not encode ${name}`);
  await Bun.write(`assets/audio/${name}.mp3`, Bun.file(out));
}

for (const car of CARS) {
  const rpms = fallbackRpms(car);
  const interleaved = new Float32Array(rpms.length * 2 * length * 2);
  for (let load = 0; load < 2; load++) {
    for (let i = 0; i < rpms.length; i++) {
      const rpm = rpms[i];
      const boost = car === 'trophee' ? 0.89 : 0.63;
      makeEngineModel(rate, engineVoices[car]).render(
        exhaust, mechanical, rpm, load * 0.96, load * boost, 0, false, 1,
      );
      let seam = warm;
      let quietness = Infinity;
      for (let n = warm - 400; n <= warm; n++) {
        const score = Math.abs(exhaust[n] - exhaust[n - 1]) +
          Math.abs(mechanical[n] - mechanical[n - 1]) +
          0.12 * (Math.abs(exhaust[n]) + Math.abs(mechanical[n]));
        if (score < quietness) {
          seam = n;
          quietness = score;
        }
      }
      const start = (load * rpms.length + i) * length * 2;
      const offset = start + lead * 2;
      for (let n = 0; n < loop; n++) {
        const t = Math.max(0, (n - (loop - pre)) / (pre - 1));
        const blend = 0.5 - 0.5 * Math.cos(Math.PI * t);
        interleaved[offset + n * 2] = exhaust[seam + n];
        interleaved[offset + n * 2 + 1] = mechanical[seam + n];
        if (blend) {
          interleaved[offset + n * 2] += (exhaust[seam + n - loop] - exhaust[seam + n]) * blend;
          interleaved[offset + n * 2 + 1] += (mechanical[seam + n - loop] - mechanical[seam + n]) * blend;
        }
      }
      // MP3 transform windows on either side of a loop point need the matching continuation.
      interleaved.copyWithin(start, offset + (loop - lead) * 2, offset + loop * 2);
      interleaved.copyWithin(offset + loop * 2, offset, offset + (length - lead - loop) * 2);
    }
  }
  await encode(fallbackBank(car), interleaved, 2, '96k');
}
await encode('trophee-release', renderPressureRelease(rate), 1, '56k');
