/**
 * One photograph from the real game (the bot drives, time stops, the photo camera looks), with a hook to switch parts of the
 * effects on and off first. Follows tools/postcards.ts. Usage:
 *   bun test/fx/card.ts --stage glen-1 --at 900 --view 0.7,0.1,8 --out shots/fx/c1 [--js "w.fx.puffs.half = false"] [--crop 700x460+250+380] [--frames 40] [--warm 3]
 * In --js, `w` is the world (w.fx = the effects, w.r = the renderer) and `g` the game.
 */
import { mkdirSync } from 'node:fs';
import { launch, openPage, until } from '../../tools/browser.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const out = opt('out', 'shots/fx/card'), stage = opt('stage', 'glen-1'), car = opt('car', 'tarn'), [w, h] = opt('size', '1600x900').split('x').map(Number), at = Number(opt('at', '900'));
const view = opt('view', '0.7,0.1,8').split(',').map(Number), warm = Number(opt('warm', '3')), js = opt('js', ''), crop = opt('crop', ''), frames = Number(opt('frames', '40'));
mkdirSync(out.slice(0, out.lastIndexOf('/')), { recursive: true });
const browser = await launch(['--disable-background-timer-throttling']); let failed = false;
try {
  const page = await openPage(browser, 'about:blank', w, h, false);
  page.on('console', m => { const t = m.text(); if ((m.type() === 'error' || m.type() === 'warning') && !t.includes('Mismatch') && !t.includes('404') && !t.includes('GPU stall')) console.log('[page]', t.slice(0, 300)); });
  await page.addInitScript(s => {
    if (!location.host) return; navigator.getGamepads = () => []; const real = window.requestAnimationFrame.bind(window), queue: FrameRequestCallback[] = [], hold = { on: false, now: 0 };
    window.requestAnimationFrame = cb => hold.on ? queue.push(cb) : real(t => { hold.now = t; if (hold.on) queue.push(cb); else cb(t); });
    (window as any).film = { hold(on: boolean) { hold.on = on; }, step(ms: number) { hold.now += ms; for (const cb of queue.splice(0)) cb(hold.now); } };
    localStorage.setItem('foc.v1.settings', JSON.stringify(s)); Document.prototype.hasFocus = () => true;
  }, { car, metal: 0, rayTracing: true, renderScale: Number(opt('scale', '1')), ...JSON.parse(opt('set', '{}')) });
  await page.goto(`http://127.0.0.1:${opt('port', '5199')}/`); await until(page, () => (window as any).game?.state.ready);
  await page.evaluate(id => (window as any).game.start(id), stage); await until(page, () => (window as any).game.state.ready && (window as any).game.state.screen === 'drive');
  await page.evaluate(() => (window as any).film.hold(true)); await page.waitForTimeout(60);
  const png = await page.evaluate(async ([at, v, warm, look, js, frames]) => {
    const g = (window as any).game, f = (window as any).film, breathe = () => new Promise<void>(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
    g.drive('bot'); g.skipCountdown(); g.skipCountdown(); g.teleport(at); g.setCamera('chase');
    for (let i = 0; i < (warm as number) * 60; i++) { f.step(1000 / 60); if (i % 8 === 7) await breathe(); }
    if (js) new Function('w', 'g', js as string)(g.world, g);
    g.photo(v, look); for (let i = 0; i < (frames as number); i++) { f.step(1000 / 60); if (i % 8 === 7) await breathe(); }
    f.step(1000 / 60); const blob = await new Promise<Blob>(r => document.querySelector<HTMLCanvasElement>('#view')!.toBlob(b => r(b!), 'image/png')), bytes = new Uint8Array(await blob.arrayBuffer());
    let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s);
  }, [at, view, warm, { focal: Number(opt('focal', '45')), aperture: Number(opt('aperture', '4')), exposure: 0, filter: 'none', frozen: true, clean: true }, js, frames] as const);
  await Bun.write(`${out}.png`, Buffer.from(png, 'base64')); console.log(`${out}.png`);
  if (crop) { Bun.spawnSync(['magick', `${out}.png`, '-crop', crop, '+repage', '-resize', '200%', `${out}-crop.png`]); console.log(`${out}-crop.png`); }
} catch (e) { failed = true; console.error(String((e as Error).stack ?? e).slice(0, 3000)); } finally { await browser.close(); }
process.exit(failed ? 1 : 0);
