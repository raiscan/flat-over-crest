import { CAR_SPEC } from '../contracts';
import { engineVoices, makeModel, type EngineId } from './engine-model';
import { MOTORS_APART } from './motor-model';

/**
 * An engine for pages that can't compute one live: plain http on the home network, or a browser that refuses the worklet.
 * The same model fills short loops beforehand, eight speeds with the foot off and eight with it down. engine.ts blends them.
 */
export interface Bank {
  /** the eight speeds */ rpms: number[];
  /** coasting at each of them, then pulling; electric cars add their hum */ loops: AudioBuffer[];
  /** what is heard on top when the foot comes off */ lift?: AudioBuffer;
}

/** how long a loop lasts: electric motors make whole turns in it, or a pure note would trip at the seam */
const SECONDS = 0.972, TURNS = [4, 10, 19, 31, 47, 68, 96, 130];
/** so far into `lift` a gearbox that says brap changes to a higher gear */
export const BRAP = 0.6;

const spec = (id: EngineId) => CAR_SPEC[id === 'diesel' ? 'errand' : id === 'single' ? 'daft' : id];

export function speedsOf(id: EngineId): number[] {
  const { limit, electric } = spec(id), { cam } = engineVoices[id];
  if (electric) return TURNS.map(turns => turns * 60 / SECONDS);
  // a steam engine turns as slowly as its wheel, with four beats a turn. Whole beats in every loop, or it would limp at the seam
  if (limit < 1000) return [4, 9, 17, 25, 33, 41, 49, 57].map(beats => beats * 15 / SECONDS);
  // where the camshaft changes, one loop just below and one just above: the step stays a step
  if (cam) return [920, 1600, 2700, 4200, cam[1] + 40, cam[0] + 60, limit * 0.85, limit * 1.035];
  return [920, 1510, 2250, 3080, limit * 0.53, limit * 0.69, limit * 0.85, limit * 1.035];
}

const rest = () => new Promise<void>(done => setTimeout(done));

/** Takes a fifth of a second to half a second in all. The page can draw between two loops. Nothing if nobody wants it any more. */
export async function makeBank(ctx: BaseAudioContext, id: EngineId, wanted = () => true): Promise<Bank | null> {
  const rate = ctx.sampleRate, length = Math.round(rate * SECONDS), warm = rate >> 1, ends = Math.round(rate * 0.064), look = Math.round(rate / 80);
  const voice = engineVoices[id], { electric } = voice, rpms = speedsOf(id), bank: Bank = { rpms, loops: [] };
  const outside = new Float32Array(warm + length), inside = new Float32Array(warm + length);
  const buffer = () => { const b = ctx.createBuffer(2, length, rate); return { b, sides: [b.getChannelData(0), b.getChannelData(1)] }; };
  // The hum does not climb with the revs: it has a loop of its own.
  const running = electric ? { ...voice, electric: { ...electric, hum: [220, 330, 0] as [number, number, number] } } : voice;
  for (let i = 0; i < rpms.length * 2; i++) {
    const pulling = +(i >= rpms.length), rpm = rpms[i % rpms.length];
    // the front motor makes whole turns as well
    const front = electric ? Math.round(rpm * MOTORS_APART * SECONDS / 60) * 60 / SECONDS : 0;
    makeModel(rate, running).render(outside, inside, rpm, electric ? pulling * 2 - 1 : pulling * 0.96, pulling * (voice.turbos === 4 ? 0.89 : 0.63), front, false, 1);
    // Begin where both are nearly still, and let the end run into what came before that.
    let seam = warm, least = Infinity;
    for (let n = warm - look; n <= warm; n++) {
      const score = Math.abs(outside[n] - outside[n - 1]) + Math.abs(inside[n] - inside[n - 1]) + 0.12 * (Math.abs(outside[n]) + Math.abs(inside[n]));
      if (score < least) { seam = n; least = score; }
    }
    const { b, sides } = buffer();
    [outside, inside].forEach((from, side) => {
      sides[side].set(from.subarray(seam, seam + length));
      for (let n = length - ends; n < length; n++) sides[side][n] += (from[seam + n - length] - from[seam + n]) * (0.5 - 0.5 * Math.cos(Math.PI * (n - length + ends) / (ends - 1)));
    });
    bank.loops.push(b);
    await rest(); if (!wanted()) return null;
  }
  // The foot comes off at four fifths of the revs: only what is heard on top of the engine.
  const model = makeModel(rate, voice, true), limit = rpms.at(-1)! / 1.035, { b, sides } = buffer(), step = 64, out = new Float32Array(step), dash = new Float32Array(step);
  for (let n = -(Math.floor(warm / step) * step); n < length; n += step) {
    const t = Math.max(0, n / rate), on = n < 0, up = voice.brap && t >= BRAP ? t - BRAP : -1;
    if (electric) model.render(out, dash, 2, 0, 0, 2, false, 1);
    else model.render(out, dash, limit * (up >= 0 ? 0.93 - 1.5 * up : on ? 0.8 : Math.max(0.35, 0.8 - 0.3 * t)), on ? 1 : 0, on ? 0.95 : 0.95 * Math.exp(-7 * t), 0, false, 1, up >= 0 && up < 0.06 ? 1 : 0);
    if (!on) for (let i = 0; i < step && n + i < length; i++) {
      const fade = electric ? 1 : Math.min(1, (length - n - i) / (rate * 0.2));
      sides[0][n + i] = out[i] * fade; sides[1][n + i] = dash[i] * fade;
    }
  }
  if (electric) bank.loops.push(b); else bank.lift = b;
  return bank;
}
