/**
 * The real game, driven by the bot, photographed several times with something switched each time: one load, many variants. Usage:
 *   bun tools/toggle.ts --stage fjell-2 --at 0.12 --out shots/tog/night --size 1600x900 "as it is=" "no blur=w.r.motionBlur=0" "no dust=w.fx.show.wheels=false"
 * Each variant is `name=code`; in the code, w is the world, g the game. Before the next variant its --undo runs (code, for all of them).
 * Several stages (--stage a,b --at 0.3,0.5) make one row each; every variant then starts from the same place.
 * Options: --car, --cam, --warm seconds, --gap seconds driven between two variants, --still (same place for all: goes back to --at every time), --crop WxH+X+Y, --set json (settings)
 */
import { mkdirSync } from 'node:fs';
import { launch, MONTAGE, openPage, until } from './browser.ts';
const args = process.argv.slice(2), take = (n: string, d: string) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; }, flag = (n: string) => { const i = args.indexOf('--' + n); if (i < 0) return false; args.splice(i, 1); return true; };
const out = take('out', 'shots/tog/t'), stages = take('stage', 'glen-1').split(','), ats = take('at', '0.3').split(',').map(Number), car = take('car', 'tarn'), cam = take('cam', 'chase'), warm = Number(take('warm', '2.5')), gap = Number(take('gap', '0.5')), undo = take('undo', ''), crop = take('crop', ''), port = take('port', '5199'), scale = Number(take('scale', '1')), set = take('set', '{}'), [w, h] = take('size', '1600x900').split('x').map(Number), many = stages.length > 1, still = flag('still') || many, cols = Number(take('cols', many ? String(Math.max(1, args.filter(a => a.includes('=')).length)) : '2'));
mkdirSync(out.slice(0, out.lastIndexOf('/')), { recursive: true });
const browser = await launch(['--disable-background-timer-throttling']); let failed = false;
try {
  const page = await openPage(browser, 'about:blank', w, h, false);
  page.on('console', m => { const t = m.text(); if ((m.type() === 'error' || m.type() === 'warning') && !t.includes('404') && !t.includes('GPU stall') && !t.includes('Mismatch')) console.log('[page]', t.slice(0, 600)); }); page.on('pageerror', e => console.log('[error]', String(e.stack).slice(0, 600)));
  await page.addInitScript(s => {
    if (!location.host) return; navigator.getGamepads = () => []; const real = window.requestAnimationFrame.bind(window), queue: FrameRequestCallback[] = [], hold = { on: false, now: 0 };
    window.requestAnimationFrame = cb => hold.on ? queue.push(cb) : real(t => { hold.now = t; if (hold.on) queue.push(cb); else cb(t); });
    (window as any).film = { hold(on: boolean) { hold.on = on; if (!on) for (const cb of queue.splice(0)) real(cb); }, waiting: () => queue.length, step(ms: number) { hold.now += ms; for (const cb of queue.splice(0)) cb(hold.now); } };
    localStorage.setItem('foc.v1.settings', JSON.stringify(s)); Document.prototype.hasFocus = () => true;
  }, { car, metal: 0, rayTracing: true, renderScale: scale, ...JSON.parse(set) });
  await page.goto(`http://127.0.0.1:${port}/`); await until(page, () => (window as any).game?.state.ready);
  const files: string[] = [];
  for (const [row, stage] of stages.entries()) {
  const at = ats[Math.min(row, ats.length - 1)]; await page.evaluate(() => (window as any).film.hold(false)); await page.evaluate(id => { void (window as any).game.start(id); }, stage); await page.waitForTimeout(300); await until(page, () => (window as any).game.state.ready && (window as any).game.state.screen === 'drive');
  await page.evaluate(() => (window as any).film.hold(true)); await page.waitForFunction(() => (window as any).film.waiting() > 0, null, { polling: 10 }); /* else the first steps would do nothing */
  for (const [n, v] of (args.length ? args : ['as it is=']).entries()) {
    const cut = v.indexOf('='), name = v.slice(0, cut), code = v.slice(cut + 1);
    const jpg = await page.evaluate(async ([at, seconds, code, undo, cam, jump]) => {
      const g = (window as any).game, f = (window as any).film, breathe = () => new Promise<void>(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
      if (undo) new Function('w', 'g', undo as string)(g.world, g); if (code) new Function('w', 'g', code as string)(g.world, g);
      if (jump) { g.drive('bot'); g.skipCountdown(); g.skipCountdown(); g.teleport((at as number) < 1 ? (at as number) * g.state.length : at); g.setCamera(cam); }
      for (let i = 0; i < (seconds as number) * 60; i++) { f.step(1000 / 60); if (i % 8 === 7) await breathe(); }
      f.step(1000 / 60); // the browser clears the canvas once it has been shown, so draw it right before reading it
      const blob = await new Promise<Blob>(r => document.querySelector<HTMLCanvasElement>('#view')!.toBlob(b => r(b!), 'image/png')), bytes = new Uint8Array(await blob.arrayBuffer());
      let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s);
    }, [at, n === 0 || still ? warm : gap, code, undo, cam, n === 0 || still] as const);
    const file = `${out}-${many ? `${stage}-` : ''}${n}.png`; await Bun.write(file, Buffer.from(jpg, 'base64')); if (crop) Bun.spawnSync(['magick', file, '-crop', crop, '+repage', file]); Bun.spawnSync(['magick', file, '-gravity', 'northwest', '-fill', '#fd0', '-undercolor', '#000a', '-pointsize', String(Math.round((crop ? Number(crop.split('x')[0]) : w) / 45)), '-annotate', '+8+8', ` ${name} `, file]); files.push(file);
  }
  }
  Bun.spawnSync([...MONTAGE, ...files, '-tile', `${cols}x`, '-geometry', `${Math.round(2400 / cols)}x+4+4`, '-background', '#222', `${out}.jpg`]); console.log(`${out}.jpg`);
} catch (e) { failed = true; console.error(String((e as Error).stack ?? e).slice(0, 3000)); } finally { await browser.close(); }
process.exit(failed ? 1 : 0);
