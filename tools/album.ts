/**
 * One load, one album: every camera on the move, a crash, the five film rolls, the finish, the replay cameras and the ghost.
 *   bun tools/album.ts --stage glen-1 --car tarn --out shots/album/a [--only chase,cockpit,...] [--size 1600x900] [--at 0.3] [--cols 3]
 */
import { mkdirSync } from 'node:fs';
import { launch, openPage, until } from './browser.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const out = opt('out', 'shots/album/a'), stage = opt('stage', 'glen-1'), car = opt('car', 'tarn'), [w, h] = opt('size', '1600x900').split('x').map(Number), at = Number(opt('at', '0.3')), only = opt('only', '').split(',').filter(Boolean), cols = Number(opt('cols', '3')), port = opt('port', '5199');
const BOT = `g.drive('bot');`, SHOOT = (pan: number, tilt: number, r: number, look = '{}') => `g.photo([${pan},${tilt},${r}],${look});`;
/** name, code to run first (g game, w world), seconds to drive on, and whether the page itself is photographed (with the display) */
const steps: [string, string, number, boolean?][] = [
  ['chase', `${BOT} g.skipCountdown(); g.skipCountdown(); g.teleport(${at} * g.state.length); g.setCamera('chase');`, 3], ['chase with display', '', 0.4, true], ['far', `g.setCamera('far');`, 0.8], ['bonnet', `g.setCamera('bonnet');`, 0.7], ['bumper', `g.setCamera('bumper');`, 0.7], ['cockpit', `g.setCamera('cockpit');`, 1.2], ['cockpit with display', '', 0.3, true],
  ['crash', `g.setCamera('chase'); g.drive({ throttle: 1, brake: 0, steer: 0.55, handbrake: 0 });`, 3.2], ['crash: front', SHOOT(3.6, 0.16, 5.6, '{focal:40,aperture:8}'), 0.5], ['crash: side', SHOOT(1.9, 0.14, 5.6, '{focal:40,aperture:8}'), 0.3],
  ['film: none', `g.photo(null); ${BOT} g.teleport(${at + 0.08} * g.state.length); `, 2.2], ...['none', 'slide', 'evening', 'cold', 'mono', 'faded'].map(f => [`roll: ${f}`, SHOOT(0.75, 0.13, 6.4, `{focal:58,aperture:2.8,filter:'${f}'}`), 0.35] as [string, string, number]),
  ['before the finish', `g.photo(null); ${BOT} g.setCamera('chase'); g.teleport(g.state.length - 130);`, 2.4], ['finish', `g.finish();`, 1.6], ['results', '', 3.2, true], ['replay: trackside', `g.replay();`, 3.5], ['replay: trackside later', '', 3], ['replay: chase', `g.setCamera('chase');`, 1], ['replay: helicopter', `g.setCamera('helicopter');`, 1.5],
  ['ghost', 'AGAIN', 3.2],
];
mkdirSync(out.slice(0, out.lastIndexOf('/')), { recursive: true });
const browser = await launch(['--disable-background-timer-throttling']); let failed = false; const files: string[] = [];
try {
  const page = await openPage(browser, 'about:blank', w, h, false);
  await page.addInitScript(s => {
    if (!location.host) return; navigator.getGamepads = () => []; const real = window.requestAnimationFrame.bind(window), queue: FrameRequestCallback[] = [], hold = { on: false, now: 0 };
    window.requestAnimationFrame = cb => hold.on ? queue.push(cb) : real(t => { hold.now = t; if (hold.on) queue.push(cb); else cb(t); });
    (window as any).film = { hold(on: boolean) { hold.on = on; if (!on) for (const cb of queue.splice(0)) real(cb); }, waiting: () => queue.length, step(ms: number) { hold.now += ms; for (const cb of queue.splice(0)) cb(hold.now); } };
    localStorage.setItem('foc.v1.settings', JSON.stringify(s)); Document.prototype.hasFocus = () => true;
  }, { car, metal: 0, rayTracing: true, renderScale: 1, ...JSON.parse(opt('set', '{}')) });
  await page.goto(`http://127.0.0.1:${port}/`); await until(page, () => (window as any).game?.state.ready);
  const start = async () => { await page.evaluate(id => { void (window as any).game.start(id); }, stage); await page.waitForTimeout(300); await until(page, () => (window as any).game.state.ready && (window as any).game.state.screen === 'drive'); await page.evaluate(() => (window as any).film.hold(true)); await page.waitForFunction(() => (window as any).film.waiting() > 0, null, { polling: 10 }); /* else the first steps would do nothing */ };
  await start();
  for (const [name, code, seconds, whole] of steps) {
    const wanted = !only.length || only.some(o => name.startsWith(o));
    if (code === 'AGAIN') { if (!wanted) continue; await page.evaluate(() => (window as any).film.hold(false)); await start(); await page.evaluate(() => { const g = (window as any).game; g.setCamera('chase'); g.drive({ throttle: 0, brake: 1, steer: 0, handbrake: 1 }); g.skipCountdown(); g.skipCountdown(); for (let i = 0; i < 66; i++) (window as any).film.step(1000 / 60); g.drive('bot'); }); }
    const info = await page.evaluate(async ([code, seconds]) => {
      const g = (window as any).game, f = (window as any).film, breathe = () => new Promise<void>(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
      if (code && code !== 'AGAIN') new Function('g', 'w', code as string)(g, g.world); for (let i = 0; i < (seconds as number) * 60; i++) { f.step(1000 / 60); if (i % 8 === 7) await breathe(); }
      const s = g.state; return { screen: s.screen, phase: s.phase, s: Math.round(s.car.s), kmh: Math.round(s.car.speed * 3.6), error: s.error };
    }, [code, seconds] as const);
    if (!wanted) continue; const file = `${out}-${String(files.length).padStart(2, '0')}.png`; files.push(file);
    if (whole) await page.screenshot({ path: file }); else { const b64 = await page.evaluate(async () => { (window as any).film.step(1000 / 60); const blob = await new Promise<Blob>(r => document.querySelector<HTMLCanvasElement>('#view')!.toBlob(b => r(b!), 'image/png')), bytes = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); }); await Bun.write(file, Buffer.from(b64, 'base64')); }
    Bun.spawnSync(['magick', file, '-gravity', 'northwest', '-fill', '#fd0', '-undercolor', '#000a', '-pointsize', String(Math.round(w / 48)), '-annotate', '+8+8', ` ${name} `, file]); console.log(name, JSON.stringify(info));
  }
} catch (e) { failed = true; console.error(String((e as Error).stack ?? e).slice(0, 3000)); } finally { await browser.close(); }
if (files.length) { Bun.spawnSync(['magick', 'montage', ...files, '-tile', `${cols}x`, '-geometry', `${Math.round(2400 / cols)}x+4+4`, '-background', '#222', `${out}.jpg`]); console.log(`${out}.jpg`); }
process.exit(failed ? 1 : 0);
