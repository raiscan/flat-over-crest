/**
 * The sounds of light things beside the road: a bale, a fence, a board, a snow pole, tape, and how their pieces come down. All of it is worked out here, nothing is recorded.
 *   bun art/audio/loose.ts      writes assets/audio/loose.mp3 and its places in assets/audio/effects.json (needs ffmpeg)
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { Rng } from '../../src/shared/rng.ts';

const RATE = 48000, GAP = 0.06, root = join(import.meta.dir, '../..'), rng = new Rng(1995);
const quiet = (seconds: number) => new Float32Array(Math.round(seconds * RATE));
const hiss = () => rng.next() * 2 - 1;

/** second-order filter, the usual cookbook */
function filter(x: Float32Array, kind: 'low' | 'high' | 'band', hz: number | ((t: number) => number), q = 0.8): Float32Array {
  const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
  for (let i = 0; i < x.length; i++) {
    if (i % 64 === 0) { const w = 2 * Math.PI * Math.min(0.45 * RATE, typeof hz === 'number' ? hz : hz(i / RATE)) / RATE, c = Math.cos(w), a = Math.sin(w) / (2 * q), k = 1 / (1 + a); if (kind === 'band') { b0 = a * k; b1 = 0; b2 = -b0; } else { const s = kind === 'low' ? 1 - c : 1 + c; b0 = b2 = s / 2 * k; b1 = (kind === 'low' ? s : -s) * k; } a1 = -2 * c * k; a2 = (1 - a) * k; }
    y[i] = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = y[i];
  }
  return y;
}
const add = (to: Float32Array, from: Float32Array, at = 0, gain = 1) => { const o = Math.round(at * RATE); for (let i = 0; i < from.length && i + o < to.length; i++) to[i + o] += from[i] * gain; return to; };
/** noise that dies away; `rise` seconds to come up */
const burst = (seconds: number, fade: number, rise = 0.0006) => quiet(seconds).map((_, i) => hiss() * Math.min(1, i / RATE / rise) * Math.exp(-i / RATE / fade));
/** something struck: each mode = pitch, loudness, seconds to die away */
const struck = (seconds: number, modes: [number, number, number][]) => { const y = quiet(seconds); for (const [hz, loud, fade] of modes) { const p = rng.next() * 0.6; for (let i = 0; i < y.length; i++) { const t = i / RATE; y[i] += loud * Math.sin(2 * Math.PI * hz * t + p) * Math.exp(-t / fade) * Math.min(1, t / 0.0004); } } return y; };
/** a dull blow whose pitch falls */
const thump = (seconds: number, from: number, to: number, fade: number) => { let phase = 0; return quiet(seconds).map((_, i) => { const t = i / RATE; phase += 2 * Math.PI * (to + (from - to) * Math.exp(-t / 0.03)) / RATE; return Math.sin(phase) * Math.exp(-t / fade) * Math.min(1, t / 0.002); }); };
/** many small rustles, thick at first and thin at the end */
const rustle = (seconds: number, count: number, low: number, high: number, long: number) => { const y = quiet(seconds); for (let i = 0; i < count; i++) { const at = seconds * 0.92 * rng.next() ** 2.1, hz = low * (high / low) ** rng.next(); add(y, filter(burst(long * (0.4 + rng.next()) * 3, long * (0.3 + 0.7 * rng.next()), 0.002), 'band', hz, 1.4), at, (0.3 + 0.7 * rng.next()) * (1 - 0.75 * at / seconds)); } return y; };

const plank = (size: number, fade: number): [number, number, number][] => [[210, 0.8, 0.045], [395, 1, 0.034], [688, 0.8, 0.026], [1090, 0.55, 0.02], [1730, 0.4, 0.013], [2650, 0.28, 0.009], [3900, 0.16, 0.006]].map(([hz, a, t]) => [hz * size * (0.93 + 0.14 * rng.next()), a * (0.7 + 0.6 * rng.next()), t * fade]);
/** a thin board of plastic: no deep note, many high ones */
const sheet = (n: number, fade: number, low: number): [number, number, number][] => Array.from({ length: n }, (_, i) => { const hz = low * (1 + i * 0.62 + 0.35 * rng.next()) * (1 + i * 0.012); return [hz, (0.5 + 0.7 * rng.next()) / (1 + i * 0.045), fade * (0.35 + 0.65 * rng.next()) / (1 + i * 0.075)]; });

const sounds: Record<string, [number, () => Float32Array, number]> = {
  straw: [0.95, () => { const y = quiet(0.95); add(y, thump(0.4, 120, 52, 0.075), 0, 1.0); add(y, filter(burst(0.3, 0.05, 0.002), 'low', 420), 0, 1.5); add(y, rustle(0.95, 210, 1700, 7600, 0.022), 0.004, 0.9); add(y, filter(burst(0.7, 0.17, 0.012), 'band', 3300, 0.6), 0.006, 0.34); return y; }, 0.9],
  fence: [1.0, () => {
    const y = quiet(1.0); for (const [at, loud, size] of [[0, 1, 1], [0.013, 0.7, 1.5], [0.041, 0.9, 1.2], [0.083, 0.5, 1.9], [0.15, 0.42, 1.35], [0.24, 0.22, 1.7]]) { add(y, struck(0.25, plank(size, 1)), at, loud * 0.55); add(y, filter(burst(0.05, 0.005), 'high', 1500), at, loud * 1.1); add(y, filter(burst(0.06, 0.013), 'band', 2600 * size, 0.9), at + 0.002, loud * 0.7); }
    add(y, thump(0.3, 130, 70, 0.05), 0, 0.6); for (let i = 0; i < 34; i++) { const at = 0.05 + 0.75 * rng.next() ** 1.7; add(y, struck(0.05, [[1300 + 3300 * rng.next(), 1, 0.004 + 0.006 * rng.next()], [2600 + 4200 * rng.next(), 0.6, 0.003]]), at, 0.3 * (1 - at) * rng.next()); } return y;
  }, 0.95],
  board: [1.05, () => { const y = quiet(1.05); for (const [at, loud] of [[0, 1], [0.071, 0.42], [0.128, 0.5], [0.205, 0.28], [0.31, 0.17]]) { add(y, struck(0.9, sheet(30, 0.2, 240)), at, loud * 0.16); add(y, filter(burst(0.06, 0.008), 'band', 3000, 0.7), at, loud * 0.9); } add(y, thump(0.25, 150, 85, 0.045), 0, 0.22); return y; }, 0.85],
  pole: [0.5, () => { const y = quiet(0.5); add(y, struck(0.3, [[610, 1, 0.03], [1490, 0.8, 0.022], [2870, 0.5, 0.014], [4600, 0.3, 0.009]]), 0, 0.5); add(y, filter(burst(0.04, 0.004), 'high', 1800), 0, 0.8); const whip = quiet(0.4).map((_, i) => { const t = i / RATE; return hiss() * Math.exp(-(((t - 0.09) / 0.05) ** 2)); }); add(y, filter(whip, 'band', t => 500 + 1900 * Math.exp(-(((t - 0.08) / 0.05) ** 2)), 2), 0.01, 1.5); return y; }, 0.7],
  tape: [0.55, () => { const y = quiet(0.55), rip = quiet(0.13).map((_, i) => { const t = i / RATE, beat = (t * 95 + 6 * t * t) % 1; return hiss() * Math.exp(-beat * 5) * Math.min(1, (0.13 - t) / 0.03); }); add(y, filter(rip, 'high', 1700), 0, 0.9); const flap = quiet(0.45).map((_, i) => { const t = i / RATE; return hiss() * Math.max(0, Math.sin(2 * Math.PI * (31 - 18 * t) * t)) ** 3 * Math.exp(-t / 0.16); }); add(y, filter(flap, 'band', 1500, 0.8), 0.08, 1.2); return y; }, 0.55],
  dropwood: [0.42, () => { const y = quiet(0.42); for (const [at, loud, size] of [[0, 1, 1.1], [0.094, 0.45, 1.45], [0.152, 0.2, 1.2]]) { add(y, struck(0.2, plank(size, 0.9)), at, loud * 0.5); add(y, filter(burst(0.04, 0.006), 'band', 1500, 0.8), at, loud * 0.6); } add(y, thump(0.2, 140, 75, 0.04), 0, 0.7); return filter(y, 'low', 1900); }, 0.7],
  dropboard: [0.62, () => { const y = quiet(0.62); for (const [at, loud] of [[0, 1], [0.105, 0.5], [0.176, 0.24]]) { add(y, struck(0.45, sheet(24, 0.11, 330)), at, loud * 0.2); add(y, filter(burst(0.05, 0.008), 'band', 3200, 0.7), at, loud * 0.8); } add(y, thump(0.2, 130, 80, 0.04), 0, 0.1); return y; }, 0.75],
  dropstraw: [0.42, () => { const y = quiet(0.42); add(y, thump(0.3, 105, 50, 0.06), 0, 1); add(y, filter(burst(0.2, 0.04, 0.003), 'low', 330), 0, 1.3); add(y, rustle(0.42, 46, 1500, 6000, 0.018), 0.004, 0.7); return y; }, 0.7],
};

const all: Float32Array[] = [quiet(GAP)], places: Record<string, [string, number, number]> = {}; let at = GAP;
for (const [name, [seconds, make, loud]] of Object.entries(sounds)) {
  const y = make(), peak = y.reduce((m, v) => Math.max(m, Math.abs(v)), 0), tail = 0.03 * RATE; for (let i = 0; i < y.length; i++) y[i] *= loud / peak * Math.min(1, (y.length - i) / tail);
  all.push(y, quiet(GAP)); places[name] = ['loose', Math.round(at * 1e6) / 1e6, seconds]; at += y.length / RATE + GAP;
}
const total = all.reduce((n, a) => n + a.length, 0), wav = Buffer.alloc(44 + total * 2); wav.write('RIFF', 0); wav.writeUInt32LE(36 + total * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(RATE, 24); wav.writeUInt32LE(RATE * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(total * 2, 40);
let o = 44; for (const a of all) for (const v of a) { wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), o); o += 2; }
const box = mkdtempSync(join(process.argv[2] ?? join(root, 'cache'), 'loose-')); await Bun.write(join(box, 'loose.wav'), wav);
const done = Bun.spawnSync(['ffmpeg', '-v', 'error', '-y', '-i', join(box, 'loose.wav'), '-codec:a', 'libmp3lame', '-b:a', '96k', '-ac', '1', join(root, 'assets/audio/loose.mp3')]); if (!done.success) throw new Error(done.stderr.toString()); rmSync(box, { recursive: true });
const list = join(root, 'assets/audio/effects.json'), old = await Bun.file(list).json() as Record<string, unknown>; await Bun.write(list, JSON.stringify({ ...old, ...places }));
console.log(`${at.toFixed(2)} s, ${Math.round(Bun.file(join(root, 'assets/audio/loose.mp3')).size / 1000)} kB: ${Object.keys(places).join(', ')}`);
