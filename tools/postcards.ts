/**
 * Action photographs from the real game: the bot drives, time stops, the photo camera looks from several sides. Usage:
 *   bun tools/postcards.ts --stage glen-1 --car tarn --at 300,900 --views "2.5,0.05,7;0.6,0.1,8" --out shots/cards/glen-1 [--size 1920x1080] [--focal 50] [--aperture 4] [--scale 1] [--webp assets/ui/stages/glen-1.webp]
 * A view is: angle round the car (0 = behind, 1.57 = its left side? see CameraRig.photo), angle up, metres away, metres higher, tilt; then, if wanted, `|code` that runs first (w is the world, g the game, no semicolons), to compare variants.
 */
import { mkdirSync } from 'node:fs';
import { launch, openPage, until } from './browser.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const out = opt('out', 'shots/card'), stage = opt('stage', 'glen-1'), car = opt('car', 'tarn'), [w, h] = opt('size', '1920x1080').split('x').map(Number), ats = opt('at', '300').split(',').map(Number), views = opt('views', '2.5,0.05,7;0.6,0.12,8;3.6,0.08,6').split(';').map(v => { const [look, code = ''] = v.split('|'); return { look: look.split(',').map(Number), code }; }), focal = Number(opt('focal', '45')), aperture = Number(opt('aperture', '4')), warm = Number(opt('warm', '4')), webp = opt('webp', '');
mkdirSync(out.includes('/') ? out.slice(0, out.lastIndexOf('/')) : '.', { recursive: true });
const browser = await launch(['--disable-background-timer-throttling']), files: string[] = []; let failed = false;
try {
  const page = await openPage(browser, 'about:blank', w, h, false);
  await page.addInitScript(s => {
    if (!location.host) return; navigator.getGamepads = () => []; const real = window.requestAnimationFrame.bind(window), queue: FrameRequestCallback[] = [], hold = { on: false, now: 0 };
    window.requestAnimationFrame = cb => hold.on ? queue.push(cb) : real(t => { hold.now = t; if (hold.on) queue.push(cb); else cb(t); });
    (window as any).film = { hold(on: boolean) { hold.on = on; }, waiting: () => queue.length, step(ms: number) { hold.now += ms; for (const cb of queue.splice(0)) cb(hold.now); } };
    localStorage.setItem('foc.v1.settings', JSON.stringify(s)); Document.prototype.hasFocus = () => true;
  }, { car, metal: Number(opt('metal', '0')), rayTracing: true, renderScale: Number(opt('scale', '1')), ...JSON.parse(opt('set', '{}')) });
  await page.goto(`http://127.0.0.1:${opt('port', '5199')}/`); await until(page, () => (window as any).game?.state.ready);
  await page.evaluate(id => (window as any).game.start(id), stage); await until(page, () => (window as any).game.state.ready && (window as any).game.state.screen === 'drive');
  await page.evaluate(() => (window as any).film.hold(true)); await page.waitForFunction(() => (window as any).film.waiting() > 0, null, { polling: 10 }); /* else the first steps would do nothing */
  for (const [i, at] of ats.entries()) for (const [k, v] of views.entries()) {
    const png = await page.evaluate(async ([at, v, warm, first, look, code]) => {
      const g = (window as any).game, f = (window as any).film, breathe = () => new Promise<void>(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
      if (first) { if (g.state.screen === 'photo') g.photo(null); g.drive('bot'); g.skipCountdown(); g.skipCountdown(); g.teleport(at); g.setCamera('chase'); for (let i = 0; i < (warm as number) * 60; i++) { f.step(1000 / 60); if (i % 8 === 7) await breathe(); } }
      if (code) new Function('w', 'g', code)(g.world, g);
      g.photo(v, look); for (let i = 0; i < 40; i++) { f.step(1000 / 60); if (i % 8 === 7) await breathe(); }
      f.step(1000 / 60); const blob = await new Promise<Blob>(r => document.querySelector<HTMLCanvasElement>('#view')!.toBlob(b => r(b!), 'image/png')), bytes = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s);
    }, [at, v.look, warm, k === 0, { focal, aperture, exposure: 0, filter: 'none', frozen: true, clean: true }, v.code] as const);
    const name = `${out}-${i}-${k}.png`; await Bun.write(name, Buffer.from(png, 'base64')); files.push(name);
  }
} catch (e) { failed = true; console.error(String((e as Error).stack ?? e).slice(0, 3000)); } finally { await browser.close(); }
if (webp && files.length === 1) { mkdirSync(webp.slice(0, webp.lastIndexOf('/')), { recursive: true }); Bun.spawnSync(['magick', files[0], '-quality', '76', webp]); console.log(webp); }
else if (files.length) { Bun.spawnSync(['magick', 'montage', ...files, '-tile', `${views.length}x`, '-geometry', `${Math.round(2400 / views.length)}x+4+4`, '-background', '#222', `${out}.jpg`]); console.log(`${out}.jpg`); }
process.exit(failed ? 1 : 0);
