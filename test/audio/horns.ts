/**
 * Renders the horns silently in a browser and measures them: bun test/audio/horns.ts [out.wav] [--toys]
 * Order in the file: the cars, each a tap, two quick taps and a long one, out in the hills of the Col; with --toys the ones from the shop and the fanfare, each a tap and a long one, in the garage.
 */
import { chromium } from 'playwright-core';
import { mkdtempSync, rmSync } from 'node:fs';
import { CARS, HORN_KINDS } from '../../src/contracts.ts';
import { CHROMIUM } from '../../tools/browser.ts';

const toys = Bun.argv.includes('--toys'), out = Bun.argv.slice(2).find(a => !a.startsWith('--')), ids: string[] = toys ? [...HORN_KINDS.slice(1), 'fanfare'] : [...CARS], each = toys ? 8 : 5, rate = 48000;
const taps = toys ? [[0, 0.1], [4, 1.6]] : [[0, 0.1], [0.9, 0.1], [1.35, 0.1], [2, 1.3]];
const page = `
import { Horn } from '${import.meta.dir.replaceAll('\\', '/')}/../../src/audio/horn.ts';
window.run = async (inside, garage) => {
  const ids = ${JSON.stringify(ids)}, ctx = new OfflineAudioContext(2, ids.length * ${each * rate}, ${rate});
  const bus = ctx.createGain(); bus.gain.value = 0.8; bus.connect(ctx.destination);
  const horn = new Horn(ctx, bus);
  horn.hear('col', inside, 0);
  ids.forEach((id, i) => {
    const t = i * ${each} + 0.1;
    for (const [at, length] of ${JSON.stringify(taps)}) { horn.press(id, t + at, garage ? bus : undefined); horn.release(t + at + length); }
  });
  const buffer = await ctx.startRendering();
  return [0, 1].map(c => { const bytes = new Uint8Array(buffer.getChannelData(c).buffer); let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s); });
};
document.title = 'ready';`;
const dir = mkdtempSync(import.meta.dir + '/../../cache/horns-'); let js: string;
try { await Bun.write(dir + '/entry.ts', page); const built = await Bun.build({ entrypoints: [dir + '/entry.ts'], target: 'browser' }); if (!built.success) throw new Error(String(built.logs)); js = await built.outputs[0].text(); } finally { rmSync(dir, { recursive: true }); }
const browser = await chromium.launch({ headless: true, executablePath: CHROMIUM, args: ['--mute-audio', '--disable-dev-shm-usage', '--disable-gpu'] });
try {
  const tab = await browser.newPage();
  await tab.setContent('<title>x</title>');
  await tab.addScriptTag({ content: js, type: 'module' });
  await tab.waitForFunction(() => document.title === 'ready');
  for (const [name, inside, garage] of [['outside', false, false], ['cockpit', true, false], ['garage', false, true]] as const) {
    const data = await tab.evaluate(([a, b]) => (window as unknown as { run(a: boolean, b: boolean): Promise<string[]> }).run(a, b), [inside, garage] as const);
    const ch = data.map(b => new Float32Array(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer));
    const rms = (from: number, to: number) => { let e = 0; for (let i = from * rate | 0; i < (to * rate | 0); i++) e += (ch[0][i] ** 2 + ch[1][i] ** 2) / 2; return Math.sqrt(e / ((to - from) * rate)); };
    const peak = (from: number, to: number) => { let e = 0; for (let i = from * rate | 0; i < (to * rate | 0); i++) e = Math.max(e, Math.abs(ch[0][i]), Math.abs(ch[1][i])); return e; };
    // the loudest tenth of a second, which is how loud a quack is
    const top = (from: number, to: number) => { let e = 0; for (let t = from; t < to - 0.1; t += 0.03) e = Math.max(e, rms(t, t + 0.1)); return e; };
    const db = (x: number) => (20 * Math.log10(Math.max(1e-9, x))).toFixed(1);
    ids.forEach((id, i) => {
      const t = i * each + 0.1;
      if (toys) console.log(name.padEnd(8), id.padEnd(8), 'loudest tenth', db(top(t, t + 3.6)), 'dB rms, peak', db(peak(t, t + each - 0.2)), '| just before the next one', db(rms(t + 3.7, t + 3.9)));
      else console.log(name.padEnd(8), id.padEnd(8), 'held', db(rms(t + 2.7, t + 3.2)), 'dB rms, peak', db(peak(t, t + 4.8)), '| 0.3 s after letting go', db(rms(t + 3.55, t + 3.75)), '| gap between two taps', db(rms(t + 1.27, t + 1.33)));
    });
    if (out && name === (toys ? 'garage' : 'outside')) {
      const n = ch[0].length, wav = new DataView(new ArrayBuffer(44 + n * 4));
      const text = (at: number, s: string) => { for (let i = 0; i < s.length; i++) wav.setUint8(at + i, s.charCodeAt(i)); };
      text(0, 'RIFF'); wav.setUint32(4, 36 + n * 4, true); text(8, 'WAVEfmt '); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 2, true);
      wav.setUint32(24, rate, true); wav.setUint32(28, rate * 4, true); wav.setUint16(32, 4, true); wav.setUint16(34, 16, true); text(36, 'data'); wav.setUint32(40, n * 4, true);
      for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) wav.setInt16(44 + i * 4 + c * 2, Math.max(-1, Math.min(1, ch[c][i])) * 32767, true);
      await Bun.write(out, wav.buffer as ArrayBuffer);
    }
  }
} finally { await browser.close(); }
