/**
 * Renders the four horns silently in a browser and measures them: bun test/audio/horns.ts [out.wav]
 * Order in the file: Vesper, Tarn, Trophée, Dorata; each a tap, two quick taps and a long one, out in the hills of the Col.
 */
import { chromium } from 'playwright-core';

const out = Bun.argv[2];
const page = `
import { Horn } from './src/audio/horn.ts';
import { CARS } from './src/contracts.ts';
const rate = 48000, each = 5;
window.run = async (inside, garage) => {
  const ctx = new OfflineAudioContext(2, CARS.length * each * rate, rate);
  const bus = ctx.createGain(); bus.gain.value = 0.8; bus.connect(ctx.destination);
  const horn = new Horn(ctx, bus);
  horn.hear('col', inside, 0);
  CARS.forEach((car, i) => {
    const t = i * each + 0.1;
    for (const [at, length] of [[0, 0.1], [0.9, 0.1], [1.35, 0.1], [2, 1.3]]) { horn.press(car, t + at, garage ? bus : undefined); horn.release(t + at + length); }
  });
  const buffer = await ctx.startRendering();
  return [0, 1].map(c => { const bytes = new Uint8Array(buffer.getChannelData(c).buffer); let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s); });
};
document.title = 'ready';`;
await Bun.write('cache/horns-entry.ts', page.replaceAll("'./src/", "'../src/"));
const built = await Bun.build({ entrypoints: ['cache/horns-entry.ts'], target: 'browser' });
if (!built.success) throw new Error(String(built.logs));
const browser = await chromium.launch({ headless: true, executablePath: '/usr/bin/chromium', args: ['--mute-audio', '--disable-dev-shm-usage'] });
const tab = await browser.newPage();
await tab.setContent('<title>x</title>');
await tab.addScriptTag({ content: await built.outputs[0].text(), type: 'module' });
await tab.waitForFunction(() => document.title === 'ready');
for (const [name, inside, garage] of [['outside', false, false], ['cockpit', true, false], ['garage', false, true]] as const) {
  const data = await tab.evaluate(([a, b]) => (window as unknown as { run(a: boolean, b: boolean): Promise<string[]> }).run(a, b), [inside, garage] as const);
  const ch = data.map(b => new Float32Array(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer));
  const rate = 48000;
  const rms = (from: number, to: number) => { let e = 0; for (let i = from * rate | 0; i < (to * rate | 0); i++) e += (ch[0][i] ** 2 + ch[1][i] ** 2) / 2; return Math.sqrt(e / ((to - from) * rate)); };
  const peak = (from: number, to: number) => { let e = 0; for (let i = from * rate | 0; i < (to * rate | 0); i++) e = Math.max(e, Math.abs(ch[0][i]), Math.abs(ch[1][i])); return e; };
  const db = (x: number) => (20 * Math.log10(Math.max(1e-9, x))).toFixed(1);
  ['vesper', 'tarn', 'trophee', 'dorata'].forEach((car, i) => {
    const t = i * 5 + 0.1;
    console.log(name.padEnd(8), car.padEnd(8), 'held', db(rms(t + 2.7, t + 3.2)), 'dB rms, peak', db(peak(t, t + 4.8)), '| 0.3 s after letting go', db(rms(t + 3.55, t + 3.75)), '| gap between two taps', db(rms(t + 1.27, t + 1.33)));
  });
  if (out && name === 'outside') {
    const n = ch[0].length, wav = new DataView(new ArrayBuffer(44 + n * 4));
    const text = (at: number, s: string) => { for (let i = 0; i < s.length; i++) wav.setUint8(at + i, s.charCodeAt(i)); };
    text(0, 'RIFF'); wav.setUint32(4, 36 + n * 4, true); text(8, 'WAVEfmt '); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 2, true);
    wav.setUint32(24, rate, true); wav.setUint32(28, rate * 4, true); wav.setUint16(32, 4, true); wav.setUint16(34, 16, true); text(36, 'data'); wav.setUint32(40, n * 4, true);
    for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) wav.setInt16(44 + i * 4 + c * 2, Math.max(-1, Math.min(1, ch[c][i])) * 32767, true);
    await Bun.write(out, wav.buffer as ArrayBuffer);
  }
}
await browser.close();
