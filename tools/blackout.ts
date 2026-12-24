/**
 * Drives whole stages and looks at every single picture: is one black, white, or far from its neighbours? Are there broken numbers (NaN) in the light? Usage:
 *   bun tools/blackout.ts --stages jarvi-1,jarvi-2 [--car dorata] [--cam chase] [--from 0] [--to 1] [--size 960x540] [--fps 60] [--jump 25] [--shots shots/black/x]
 * --jump n puts the car down somewhere else every n pictures (200 times).
 * Prints one line for each suspicious picture and a summary per stage; a suspicious picture is saved when --shots is given.
 */
import { mkdirSync } from 'node:fs';
import { launch, openPage, until } from './browser.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const stages = opt('stages', 'jarvi-1').split(','), car = opt('car', 'dorata'), cams = opt('cam', 'chase').split(','), [w, h] = opt('size', '960x540').split('x').map(Number), fps = Number(opt('fps', '60')), from = Number(opt('from', '0')), to = Number(opt('to', '1')), shots = opt('shots', ''), jump = Number(opt('jump', '0')), port = opt('port', '5199');
if (shots) mkdirSync(shots.slice(0, shots.lastIndexOf('/')), { recursive: true });
const browser = await launch(['--disable-background-timer-throttling']); let bad = 0;
try {
  const page = await openPage(browser, 'about:blank', w, h, false); page.on('pageerror', e => console.log('PAGE ERROR', String(e.stack).slice(0, 600))); page.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) console.log('[page]', m.text().slice(0, 400)); });
  await page.addInitScript(s => {
    if (!location.host) return; navigator.getGamepads = () => []; const real = window.requestAnimationFrame.bind(window), queue: FrameRequestCallback[] = [], hold = { on: false, now: 0 };
    window.requestAnimationFrame = cb => hold.on ? queue.push(cb) : real(t => { hold.now = t; if (hold.on) queue.push(cb); else cb(t); });
    (window as any).film = { hold(on: boolean) { hold.on = on; if (!on) for (const cb of queue.splice(0)) real(cb); }, waiting: () => queue.length, step(ms: number) { hold.now += ms; for (const cb of queue.splice(0)) cb(hold.now); } };
    localStorage.setItem('foc.v1.settings', JSON.stringify(s)); Document.prototype.hasFocus = () => true;
  }, { car, metal: 0, rayTracing: true, renderScale: 1 });
  await page.goto(`http://127.0.0.1:${port}/`); await until(page, () => (window as any).game?.state.ready);
  for (const stage of stages) for (const cam of cams) {
    await page.evaluate(() => (window as any).film.hold(false)); await page.evaluate(id => { void (window as any).game.start(id); }, stage); await page.waitForTimeout(300); await until(page, () => (window as any).game.state.ready && (window as any).game.state.screen === 'drive'); await page.evaluate(() => (window as any).film.hold(true)); await page.waitForTimeout(60);
    await page.evaluate(([cam, from]) => { const g = (window as any).game; g.drive('bot'); g.skipCountdown(); g.skipCountdown(); if (from) g.teleport((from as number) * g.state.length); g.setCamera(cam); (window as any).look = { n: 0, last: -1, sum: 0, worst: 0 }; }, [cam, from] as const);
    const t0 = Date.now(); let done = false, frames = 0, found = 0;
    while (!done) {
      const r = await page.evaluate(async ([fps, to, jump]) => {
        const g = (window as any).game, f = (window as any).film, W = g.world, R = W.r, gl: WebGL2RenderingContext = R.g.gl, L = (window as any).look, out: { n: number; s: number; mean: number; before: number; eye: number; empty: number; speed: number; reset: boolean; png?: string }[] = [], cw = gl.drawingBufferWidth, ch = gl.drawingBufferHeight, row = new Uint8Array(cw * 4), one = new Float32Array(4);
        const breathe = () => new Promise<void>(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); }); let end = false; const spot = (R.spot ??= gl.createFramebuffer());
        for (let i = 0; i < 240 && !end; i++) {
          if (jump && L.n % jump === jump - 1) { g.teleport((0.02 + 0.93 * Math.random()) * g.state.length); L.last = -1; } const empty = f.waiting(); f.step(1000 / (fps as number)); L.n++; let sum = 0; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
          for (const y of [0.3, 0.55, 0.8]) { gl.readPixels(0, Math.floor(ch * y), cw, 1, gl.RGBA, gl.UNSIGNED_BYTE, row); for (let k = 0; k < row.length; k += 16) sum += row[k] + row[k + 1] + row[k + 2]; }
          const mean = sum / (3 * 3 * cw / 4) / 255; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, spot); gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, R.eye[R.frame & 1].color[0].handle, 0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, one); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); R.g.target0 = undefined;
          const before = L.last, odd = mean < 0.02 || mean > 0.97 || (before > 0 && Math.abs(Math.log2(mean / before)) > 0.55) || !(one[0] > 0 && one[0] < 1e4) || empty !== 1;
          if (odd && L.n > 20) { const c = g.state.car, e = { n: L.n, s: c.s, mean, before, eye: one[0], empty, speed: Math.hypot(c.vel[0], c.vel[2]), reset: !!R.reset } as (typeof out)[number]; if (out.length < 3) { const b = await new Promise<Blob>(r => document.querySelector<HTMLCanvasElement>('#view')!.toBlob(b => r(b!), 'image/jpeg', 0.9)), u = new Uint8Array(await b.arrayBuffer()); let t = ''; for (let k = 0; k < u.length; k += 32768) t += String.fromCharCode(...u.subarray(k, k + 32768)); e.png = btoa(t); } out.push(e); }
          L.last = mean; end = jump ? L.n > jump * 200 : g.state.screen !== 'drive' || g.state.car.s > (to as number) * g.state.length; if (i % 6 === 5) await breathe();
        }
        return { out, end, n: L.n, s: g.state.car.s };
      }, [fps, to, jump] as const);
      frames = r.n; done = r.end || frames > 30000; for (const o of r.out) { found++; if (found <= 12) console.log(`${stage} ${cam}: picture ${o.n} at ${o.s.toFixed(0)} m: brightness ${o.mean.toFixed(3)} after ${o.before.toFixed(3)}, exposure ${o.eye}, callbacks waiting ${o.empty}, ${(o.speed * 3.6).toFixed(0)} km/h`); if (shots && o.png && found <= 12) await Bun.write(`${shots}-${stage}-${cam}-${o.n}.jpg`, Buffer.from(o.png, 'base64')); }
    }
    bad += found; console.log(`${stage} ${cam}: ${frames} pictures looked at in ${((Date.now() - t0) / 1000).toFixed(0)} s, ${found} suspicious`);
  }
} catch (e) { bad++; console.error(String((e as Error).stack ?? e).slice(0, 2000)); } finally { await browser.close(); }
process.exit(bad ? 1 : 0);
