/** The engines as recordings, for pages where they cannot be computed: bun test/audio/render-fallback.ts [pip bull]; without names all of them */
import { CAR_SPEC, CARS } from '../../src/contracts';
import { engineVoices, makeModel } from '../../src/audio/engine-model';
import { MOTORS_APART } from '../../src/audio/motor-model';
import { recorded, fallbackBank, fallbackBrap, fallbackRpms, fallbackDuration, fallbackLead, fallbackLift, fallbackStride } from '../../src/audio/engine';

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

const only = process.argv.slice(2);
for (const car of CARS) if (recorded(car) === car && (!only.length || only.includes(car))) {
  const rpms = fallbackRpms(car), voice = engineVoices[car], { electric } = CAR_SPEC[car];
  // the hum does not climb with the revs: it has a slot of its own
  const running = voice.electric ? { ...voice, electric: { ...voice.electric, hum: [220, 330, 0] as [number, number, number] } } : voice;
  const interleaved = new Float32Array((fallbackLift + 1) * length * 2);
  for (let load = 0; load < 2; load++) {
    for (let i = 0; i < rpms.length; i++) {
      const rpm = rpms[i];
      const boost = car === 'trophee' ? 0.89 : 0.63;
      // the front motor makes whole turns as well
      const front = electric ? Math.round(rpm * MOTORS_APART * fallbackDuration / 60) * 60 / fallbackDuration : 0;
      makeModel(rate, running).render(
        exhaust, mechanical, rpm, electric ? load * 2 - 1 : load * 0.96, load * boost, front, false, 1,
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
  // The foot comes off at four fifths of the revs: only what is heard on top of the engine.
  const model = makeModel(rate, voice, true);
  const limit = rpms.at(-1)! / 1.035;
  const outside = new Float32Array(64);
  const inside = new Float32Array(64);
  const from = (fallbackLift * length + lead) * 2;
  for (let n = -warm; n < loop; n += 64) {
    const t = Math.max(0, n / rate);
    const on = n < 0;
    const up = voice.brap && t >= fallbackBrap ? t - fallbackBrap : -1;
    if (electric) model.render(outside, inside, 2, 0, 0, 2, false, 1);
    else model.render(outside, inside, limit * (up >= 0 ? 0.93 - 1.5 * up : on ? 0.8 : Math.max(0.35, 0.8 - 0.3 * t)),
      on ? 1 : 0, on ? 0.95 : 0.95 * Math.exp(-7 * t), 0, false, 1, up >= 0 && up < 0.06 ? 1 : 0);
    if (on) continue;
    for (let i = 0; i < 64 && n + i < loop; i++) {
      const fade = electric ? 1 : Math.min(1, (loop - n - i) / (rate * 0.2));
      interleaved[from + (n + i) * 2] = outside[i] * fade;
      interleaved[from + (n + i) * 2 + 1] = inside[i] * fade;
    }
  }
  if (electric) {
    // a loop like the others
    interleaved.copyWithin(from - lead * 2, from + (loop - lead) * 2, from + loop * 2);
    interleaved.copyWithin(from + loop * 2, from, from + (length - lead - loop) * 2);
  }
  await encode(fallbackBank(car), interleaved, 2, '96k');
}
