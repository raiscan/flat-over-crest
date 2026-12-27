/**
 * The real game on many stages, photographed as the player sees it while the bot drives:
 *   bun tools/tour.ts --out shots/tour --stages glen-1,col-1 --at 0.12,0.45,0.8 [--car vesper] [--cam chase] [--warm 2.5] [--size 1600x900] [--scale 0.9] [--set '{"metal":1}'] [--hud] [--single]
 * --at below 1 = share of the stage, otherwise metres. Writes <out>-<stage>-<n>.jpg and one sheet <out>.jpg (not with --single).
 */
import { SHED } from '../src/contracts.ts';
import { dirname } from 'node:path';
import { mkdirSync } from 'node:fs';
import { launch, MONTAGE, openPage, until } from './browser.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; }, has = (n: string) => args.includes('--' + n);
const out = opt('out', 'shots/tour'), list = opt('stages', 'glen-1,glen-2,jarvi-1,jarvi-2,fjell-1,fjell-2,col-1,col-2,terra-1,terra-2').split(','), ats = opt('at', '0.12,0.45,0.8').split(',').map(Number), [w, h] = opt('size', '1600x900').split('x').map(Number), warm = Number(opt('warm', '2.5')), cams = opt('cam', 'chase').split(',');
const settings = { car: opt('car', 'vesper'), rayTracing: true, renderScale: Number(opt('scale', '0.9')), volumes: { master: 0, engine: 0, effects: 0, voice: 0, music: 0 }, ...JSON.parse(opt('set', '{}')) }; mkdirSync(dirname(out), { recursive: true });
const browser = await launch(['--disable-background-timer-throttling']), stills: string[] = []; let failed = false;
try {
  const page = await openPage(browser, 'about:blank', w, h, false);
  await page.addInitScript(settings => {
    if (!location.host) return; navigator.getGamepads = () => []; const real = window.requestAnimationFrame.bind(window), queue: FrameRequestCallback[] = [], hold = { on: false, now: 0 };
    window.requestAnimationFrame = cb => hold.on ? queue.push(cb) : real(t => { hold.now = Math.max(hold.now, t); if (hold.on) queue.push(cb); else cb(hold.now); });
    (window as any).film = { hold(on: boolean) { hold.on = on; if (!on) for (const cb of queue.splice(0)) window.requestAnimationFrame(cb); }, waiting: () => queue.length, step(ms: number) { hold.now += ms; for (const cb of queue.splice(0)) cb(hold.now); } };
    localStorage.setItem('foc.v1.settings', JSON.stringify(settings)); Document.prototype.hasFocus = () => true;
    localStorage.setItem('foc.v1.purse', JSON.stringify({ coins: 0, cups: {}, things: ['car:' + settings.car], fresh: [], given: 9999 })); // a car that is not the player's own would be swapped for another
  }, settings);
  await page.goto(`http://127.0.0.1:${opt('port', '5199')}/`); await until(page, () => (window as any).game?.state.ready);
  if (SHED.includes(settings.car)) await page.evaluate(id => { window.game!.shed.open(id); window.game!.settings({ car: id }); }, settings.car);
  for (const id of list) {
    const t0 = performance.now(); await page.evaluate(id => { (window as any).film.hold(false); return (window as any).game.start(id); }, id); await until(page, () => { const s = (window as any).game.state; return s.ready && s.screen === 'drive'; });
    await page.evaluate(() => (window as any).film.hold(true)); await page.waitForFunction(() => (window as any).film.waiting() > 0, null, { polling: 10 }); /* else the first steps would do nothing */ const load = performance.now() - t0; let n = 0; const said: string[] = [];
    for (const at of ats) for (const cam of cams) {
      const shot = await page.evaluate(async ([at, cam, warm]) => {
        const g = (window as any).game, f = (window as any).film, c = document.querySelector<HTMLCanvasElement>('#view')!, breathe = () => new Promise<void>(r => { const m = new MessageChannel(); m.port1.onmessage = () => r(); m.port2.postMessage(0); });
        const s = (at as number) < 1 ? (at as number) * g.state.length : at as number;
        g.drive('bot'); g.skipCountdown(); g.skipCountdown(); g.teleport(s); g.setCamera(cam); for (let i = 0; i < (warm as number) * 60; i++) { f.step(1000 / 60); if (i % 8 === 7) await breathe(); } f.step(1000 / 60); /* the browser empties the canvas once it has been shown */
        const blob = await new Promise<Blob>(r => c.toBlob(b => r(b!), 'image/jpeg', 0.94)), bytes = new Uint8Array(await blob.arrayBuffer()); let t = ''; for (let i = 0; i < bytes.length; i += 32768) t += String.fromCharCode(...bytes.subarray(i, i + 32768));
        return { data: btoa(t), s: g.state.car.s as number, speed: g.state.car.speed * 3.6, error: g.state.error as string | null };
      }, [at, cam, warm] as const);
      if (shot.error) throw new Error(shot.error); const name = `${out}-${id}-${n++}.jpg`;
      if (has('hud')) await page.screenshot({ path: name, type: 'jpeg', quality: 94 }); else await Bun.write(name, Buffer.from(shot.data, 'base64')); stills.push(name); said.push(`${shot.s.toFixed(0)} m ${shot.speed.toFixed(0)} km/h`);
    }
    console.log(`${id}: ready in ${(load / 1000).toFixed(1)} s; ${said.join(', ')}`);
  }
  if (!has('single')) { const row = ats.length * cams.length; Bun.spawnSync([...MONTAGE, ...stills, '-tile', `${row > 4 ? 4 : row}x`, '-geometry', `${Math.round(2400 / Math.min(row, 4))}x+4+4`, '-background', '#222', `${out}.jpg`]); console.log(`${out}.jpg`); }
} catch (e) { failed = true; console.error(String((e as Error).stack ?? e).slice(0, 2500)); } finally { await browser.close(); }
process.exit(failed ? 1 : 0);
