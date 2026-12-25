/**
 * The same moments in two versions of the game, side by side: the old one (a frozen copy on another port) left, the live one right.
 *   bun tools/pairs.ts --out shots/pairs/x --at "glen-2:1245:vesper:chase, col-2:1315:dorata:bonnet" [--old 5210] [--new 5199] [--crop 640x360+0+100] [--size 1920x1080] [--warm 2.5] [--only new]
 * Old pictures are kept and used again when they exist already (--fresh makes them anew). Writes <out>.jpg, and every single picture beside it.
 */
import { existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { launch, openPage, until } from './browser.ts';
import { CARS } from '../src/contracts.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; }, has = (n: string) => args.includes('--' + n);
const out = opt('out', 'shots/pairs/x'), [w, h] = opt('size', '1920x1080').split('x').map(Number), warm = Number(opt('warm', '2.5')), crop = opt('crop', ''), only = opt('only', '');
const list = opt('at', '').split(',').map(t => { const [stage, at, car = 'vesper', cam = 'chase', part = crop] = t.trim().split(':'); return { stage, at: Number(at), car, cam, part }; }).sort((a, b) => a.stage.localeCompare(b.stage) || a.car.localeCompare(b.car));
const name = (which: string, q: typeof list[0]) => `${which === 'old' ? 'shots/pairs/old/' + `${w}-` : out + '-'}${q.stage}-${q.at}-${q.car}-${q.cam}.jpg`; mkdirSync(dirname(out), { recursive: true }); mkdirSync('shots/pairs/old', { recursive: true });
async function run(which: 'old' | 'new', port: string): Promise<void> {
  const jobs = list.filter(q => which === 'new' || has('fresh') || !existsSync(name(which, q))); if (!jobs.length) return; const browser = await launch(['--disable-background-timer-throttling']);
  try {
    const page = await openPage(browser, 'about:blank', w, h, false);
    await page.addInitScript(({ settings, cars }) => {
      if (!location.host) return; navigator.getGamepads = () => []; const real = window.requestAnimationFrame.bind(window), queue: FrameRequestCallback[] = [], hold = { on: false, now: 0 };
      window.requestAnimationFrame = cb => hold.on ? queue.push(cb) : real(t => { hold.now = Math.max(hold.now, t); if (hold.on) queue.push(cb); else cb(hold.now); });
      (window as any).film = { hold(on: boolean) { hold.on = on; if (!on) for (const cb of queue.splice(0)) window.requestAnimationFrame(cb); }, waiting: () => queue.length, step(ms: number) { hold.now += ms; for (const cb of queue.splice(0)) cb(hold.now); } };
      localStorage.setItem('foc.v1.settings', JSON.stringify(settings)); localStorage.setItem('foc.v1.purse', JSON.stringify({ coins: 5, cups: [], things: cars.map(c => 'car:' + c), fresh: [], given: 2026 })); Document.prototype.hasFocus = () => true;
    }, { settings: { car: jobs[0].car, rayTracing: true, asked: true, renderScale: Number(opt('scale', '1')), volumes: { master: 0, engine: 0, effects: 0, voice: 0, music: 0 } }, cars: [...CARS] as string[] }); /* every car is the player's own here, or the Vesper would stand in for it */
    await page.goto(`http://127.0.0.1:${port}/`); await until(page, () => (window as any).game?.state.ready); let last = '';
    for (const q of jobs) {
      if (last !== q.stage + q.car) { await page.evaluate(([id, car]) => { const g = (window as any).game; (window as any).film.hold(false); g.settings({ car }); return g.start(id); }, [q.stage, q.car]); await until(page, () => { const s = (window as any).game.state; return s.ready && s.screen === 'drive'; }); last = q.stage + q.car; }
      await page.evaluate(() => (window as any).film.hold(true)); await page.waitForFunction(() => (window as any).film.waiting() > 0, null, { polling: 10 });
      const data = await page.evaluate(async ([at, cam, warm]) => {
        const g = (window as any).game, f = (window as any).film, c = document.querySelector<HTMLCanvasElement>('#view')!, breathe = () => new Promise<void>(r => { const m = new MessageChannel(); m.port1.onmessage = () => r(); m.port2.postMessage(0); });
        g.drive('bot'); g.skipCountdown(); g.skipCountdown(); g.teleport((at as number) < 1 ? (at as number) * g.state.length : at); g.setCamera(cam); for (let i = 0; i < (warm as number) * 60; i++) { f.step(1000 / 60); if (i % 8 === 7) await breathe(); } f.step(1000 / 60);
        const blob = await new Promise<Blob>(r => c.toBlob(b => r(b!), 'image/jpeg', 0.95)), bytes = new Uint8Array(await blob.arrayBuffer()); let t = ''; for (let i = 0; i < bytes.length; i += 32768) t += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(t);
      }, [q.at, q.cam, warm] as const);
      await Bun.write(name(which, q), Buffer.from(data, 'base64'));
    }
  } finally { await browser.close(); }
}
try { if (only !== 'new') await run('old', opt('old', '5210')); await run('new', opt('new', '5199')); } catch (e) { console.error(String((e as Error).stack ?? e).slice(0, 2500)); process.exit(1); }
const cells = list.flatMap(q => (only === 'new' ? ['new'] : ['old', 'new']).flatMap(k => ['-label', `${k} ${q.stage} ${q.at} ${q.car} ${q.cam}`, '(', name(k, q), ...(q.part ? ['-crop', q.part, '+repage'] : []), ')']));
Bun.spawnSync(['magick', 'montage', ...cells, '-tile', only === 'new' ? '2x' : '2x', '-geometry', '1000x+4+4', '-background', '#222', '-fill', 'white', '-pointsize', '18', `${out}.jpg`]); console.log(`${out}.jpg`);
