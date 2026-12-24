/**
 * Does the picture stand still when nothing moves? The car is stopped in time, the renderer goes on drawing (its anti-aliasing shakes the picture by parts of a pixel each frame),
 * and the differences between the frames are measured. Whatever flickers here crawls in the game. Usage:
 *   bun tools/steady.ts --out shots/steady/a --stages glen-1,col-1 --at 0.3 [--car tarn] [--cam chase] [--size 1600x900] [--scale 1]
 * Writes <out>-<stage>.jpg: above the picture, below it how much each pixel changes (black = still, white = 10 of 255 and more).
 */
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { launch, openPage, until } from './browser.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const out = opt('out', 'shots/steady/a'), list = opt('stages', 'glen-1,glen-2,jarvi-1,jarvi-2,fjell-1,fjell-2,col-1,col-2,terra-1,terra-2').split(','), at = Number(opt('at', '0.3')), [w, h] = opt('size', '1600x900').split('x').map(Number), cam = opt('cam', 'chase');
const settings = { car: opt('car', 'tarn'), rayTracing: true, renderScale: Number(opt('scale', '1')), volumes: { master: 0, engine: 0, effects: 0, voice: 0, music: 0 } }; mkdirSync(dirname(out), { recursive: true });
const browser = await launch(['--disable-background-timer-throttling']); let failed = false;
try {
  const page = await openPage(browser, 'about:blank', w, h, false); page.on('pageerror', e => { failed = true; console.error(String(e)); });
  await page.addInitScript(settings => {
    if (!location.host) return; navigator.getGamepads = () => []; const real = window.requestAnimationFrame.bind(window), queue: FrameRequestCallback[] = [], hold = { on: false, now: 0 };
    window.requestAnimationFrame = cb => hold.on ? queue.push(cb) : real(t => { hold.now = Math.max(hold.now, t); if (hold.on) queue.push(cb); else cb(hold.now); });
    (window as any).film = { hold(on: boolean) { hold.on = on; if (!on) for (const cb of queue.splice(0)) window.requestAnimationFrame(cb); }, waiting: () => queue.length, step(ms: number) { hold.now += ms; for (const cb of queue.splice(0)) cb(hold.now); } };
    localStorage.setItem('foc.v1.settings', JSON.stringify(settings)); Document.prototype.hasFocus = () => true;
  }, settings);
  await page.goto(`http://127.0.0.1:${opt('port', '5199')}/`); await until(page, () => (window as any).game?.state.ready);
  for (const id of list) {
    await page.evaluate(id => { (window as any).film.hold(false); return (window as any).game.start(id); }, id); await until(page, () => { const s = (window as any).game.state; return s.ready && s.screen === 'drive'; }); await page.evaluate(() => (window as any).film.hold(true)); await page.waitForFunction(() => (window as any).film.waiting() > 0, null, { polling: 10 }); /* else the first steps would do nothing */
    const r = await page.evaluate(async ([at, cam]) => {
      const g = (window as any).game, f = (window as any).film, c = document.querySelector<HTMLCanvasElement>('#view')!, breathe = () => new Promise<void>(r => { const m = new MessageChannel(); m.port1.onmessage = () => r(); m.port2.postMessage(0); });
      g.drive('bot'); g.skipCountdown(); g.skipCountdown(); g.teleport((at as number) * g.state.length); g.setCamera(cam); for (let i = 0; i < 150; i++) { f.step(1000 / 60); if (i % 8 === 7) await breathe(); }
      for (let i = 0; i < 48; i++) { f.step(0.0001); if (i % 8 === 7) await breathe(); }
      const W = c.width, H = c.height, flat = new OffscreenCanvas(W, H), x = flat.getContext('2d', { willReadFrequently: true })!, n = W * H, sum = new Float32Array(n), sq = new Float32Array(n), N = 16; let last: Uint8ClampedArray | null = null;
      for (let k = 0; k < N; k++) { f.step(0.0001); x.drawImage(c, 0, 0); const d = x.getImageData(0, 0, W, H).data; for (let i = 0, o = 0; i < n; i++, o += 4) { const y = d[o] * 0.2126 + d[o + 1] * 0.7152 + d[o + 2] * 0.0722; sum[i] += y; sq[i] += y * y; } last = d; if (k % 4 === 3) await breathe(); }
      const both = new OffscreenCanvas(W, H * 2), b = both.getContext('2d')!, map = b.createImageData(W, H), dev = new Float32Array(n); let mean = 0, some = 0, much = 0;
      for (let i = 0; i < n; i++) { const s = Math.sqrt(Math.max(0, sq[i] / N - (sum[i] / N) ** 2)); dev[i] = s; mean += s; if (s > 2) some++; if (s > 5) much++; map.data.fill(Math.min(255, s * 25.5), i * 4, i * 4 + 3); map.data[i * 4 + 3] = 255; }
      b.putImageData(new ImageData(last! as any, W, H), 0, 0); b.putImageData(map, 0, H); dev.sort(); const blob = await both.convertToBlob({ type: 'image/jpeg', quality: 0.92 }), bytes = new Uint8Array(await blob.arrayBuffer()); let t = ''; for (let i = 0; i < bytes.length; i += 32768) t += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return { data: btoa(t), mean: mean / n, p99: dev[Math.floor(n * 0.99)], some: some / n * 100, much: much / n * 100 };
    }, [at, cam] as const);
    await Bun.write(`${out}-${id}.jpg`, Buffer.from(r.data, 'base64')); console.log(`${id}: change per pixel ${r.mean.toFixed(2)} of 255 on average, 99 % below ${r.p99.toFixed(1)}; ${r.some.toFixed(1)} % flicker a little (> 2), ${r.much.toFixed(2)} % visibly (> 5)`);
  }
} catch (e) { failed = true; console.error(String((e as Error).stack ?? e).slice(0, 2500)); } finally { await browser.close(); }
process.exit(failed ? 1 : 0);
