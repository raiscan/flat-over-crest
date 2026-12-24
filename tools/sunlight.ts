/**
 * How much sun reaches the ground in front of the camera, for variants of the same scene (a number for every place, not a picture):
 *   bun tools/sunlight.ts --stage jarvi-1 --at 0.1,0.2,0.3 "leaves=w.r.flora.flat=1e9" "flat=w.r.flora.flat=10"
 */
import { launch, openPage, until } from './browser.ts';
const args = process.argv.slice(2), take = (n: string, d: string) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const stage = take('stage', 'jarvi-1'), ats = take('at', '0.1,0.17,0.24,0.31,0.38,0.45,0.52,0.59,0.66,0.73,0.8,0.87').split(',').map(Number), browser = await launch(['--disable-background-timer-throttling']);
try {
  const page = await openPage(browser, 'about:blank', 960, 540, false); page.on('pageerror', e => console.log(String(e.stack).slice(0, 500)));
  await page.addInitScript(() => {
    if (!location.host) return; navigator.getGamepads = () => []; const real = window.requestAnimationFrame.bind(window), queue: FrameRequestCallback[] = [], hold = { on: false, now: 0 };
    window.requestAnimationFrame = cb => hold.on ? queue.push(cb) : real(t => { hold.now = t; if (hold.on) queue.push(cb); else cb(t); });
    (window as any).film = { hold(on: boolean) { hold.on = on; }, step(ms: number) { hold.now += ms; for (const cb of queue.splice(0)) cb(hold.now); } };
    localStorage.setItem('foc.v1.settings', JSON.stringify({ car: 'vesper', renderScale: 1, volumes: { master: 0 } })); Document.prototype.hasFocus = () => true;
  });
  await page.goto('http://127.0.0.1:5199/'); await until(page, () => (window as any).game?.state.ready); await page.evaluate(id => { void (window as any).game.start(id); }, stage); await page.waitForTimeout(300); await until(page, () => (window as any).game.state.ready && (window as any).game.state.screen === 'drive');
  const rows = await page.evaluate(async ([ats, codes]) => {
    const g = (window as any).game, w = g.world, f = (window as any).film, breathe = () => new Promise<void>(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); }), out: number[][] = [];
    f.hold(true); await new Promise(r => setTimeout(r, 80)); const c2 = new OffscreenCanvas(960, 540).getContext('2d', { willReadFrequently: true })!;
    for (const at of ats as number[]) {
      const row: number[] = [];
      for (const code of codes as string[]) {
        w.r.debug = 0; new Function('w', 'g', code)(w, g); g.drive('bot'); g.skipCountdown(); g.skipCountdown(); g.teleport(at * g.state.length); g.setCamera('bonnet'); for (let i = 0; i < 40; i++) { f.step(1000 / 60); if (i % 8 === 7) await breathe(); }
        w.r.debug = 8; let sum = 0; for (let k = 0; k < 6; k++) { for (let i = 0; i < 6; i++) f.step(1000 / 60); f.step(1000 / 60); c2.drawImage(document.querySelector<HTMLCanvasElement>('#view')!, 0, 0); const d = c2.getImageData(200, 300, 560, 140).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += (d[i + 1] / 255) ** 2.2; sum += s / (d.length / 4); await breathe(); }
        row.push(sum / 6);
      } out.push(row);
    } w.r.debug = 0; return out;
  }, [ats, args.map(a => a.slice(a.indexOf('=') + 1))] as const);
  const names = args.map(a => a.slice(0, a.indexOf('='))); console.log(stage.padEnd(9), names.join('  ')); rows.forEach((r, i) => console.log(String(ats[i]).padEnd(9), r.map(x => x.toFixed(3)).join('  '))); console.log('mean     ', names.map((_, k) => (rows.reduce((a, r) => a + r[k], 0) / rows.length).toFixed(3)).join('  '));
} finally { await browser.close(); }
