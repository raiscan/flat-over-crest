/**
 * Drives the real game without a window and films it at an exact frame rate. Usage:
 *   bun tools/play.ts --out shots/run --stage glen-1 --car vesper --camera chase --at 120 --seconds 6 --fps 60 --video --every 60
 * Options: --size 1920x1080 --scale 0.8 --metal N --set '{"rayTracing":false}' (any settings, e.g. {"number":7}) --cams chase,cockpit (one film strip row each)
 *          --at 100,800 (start distances) --warm 2 (seconds driven before filming) --hud (with the menus and HUD, slower) --video (mp4) --every N (stills for the strip)
 *          --drive '{"throttle":1,"steer":0.2}' instead of the bot, --js "code" before filming, --sheet N pictures in a row, --port 5199
 */
import { mkdirSync } from 'node:fs';
import { launch, MONTAGE, openPage, until } from './browser.ts';

const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const flag = (n: string) => { const i = args.indexOf('--' + n); if (i < 0) return false; args.splice(i, 1); return true; };
const out = opt('out', 'shots/run'), stage = opt('stage', 'glen-1'), car = opt('car', 'vesper'), [w, h] = opt('size', '1920x1080').split('x').map(Number), scale = Number(opt('scale', '0.8')), fps = Number(opt('fps', '60')), seconds = Number(opt('seconds', '3')), warm = Number(opt('warm', '1.5')), port = opt('port', '5199'), every = Number(opt('every', String(fps))), columns = Number(opt('sheet', '0')), js = opt('js', '');
const cams = opt('cams', opt('camera', 'chase')).split(','), starts = opt('at', '60').split(',').map(Number), hud = flag('hud'), video = flag('video'), hand = opt('drive', ''), settings = { car, rayTracing: true, metal: Number(opt('metal', '0')), renderScale: scale, ...JSON.parse(opt('set', '{}')) };
mkdirSync(out.includes('/') ? out.slice(0, out.lastIndexOf('/')) : '.', { recursive: true });

let film: ReturnType<typeof Bun.spawn> | null = null; const stills: string[] = [];
const server = Bun.serve({ port: 0, hostname: '127.0.0.1', maxRequestBodySize: 64 << 20, async fetch(req) {
  const head = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }; if (req.method === 'OPTIONS') return new Response('', { headers: head });
  const name = new URL(req.url).searchParams.get('still'), bytes = new Uint8Array(await req.arrayBuffer()); if (name) { await Bun.write(name, bytes); stills.push(name); }
  if (film) { const pipe = film.stdin as import('bun').FileSink; pipe.write(bytes); await pipe.flush(); } return new Response('ok', { headers: head });
} });
const browser = await launch(['--disable-background-timer-throttling', '--disable-web-security']); let failed = false;
try {
  const page = await openPage(browser, 'about:blank', w, h, false);
  await page.addInitScript(settings => {
    if (!location.host) return;
    navigator.getGamepads = () => []; const real = window.requestAnimationFrame.bind(window), queue: FrameRequestCallback[] = [], hold = { on: false, now: 0 };
    window.requestAnimationFrame = cb => hold.on ? queue.push(cb) : real(t => { hold.now = t; if (hold.on) queue.push(cb); else cb(t); });
    (window as any).film = { hold(on: boolean) { hold.on = on; }, waiting: () => queue.length, step(ms: number) { hold.now += ms; for (const cb of queue.splice(0)) cb(hold.now); } };
    localStorage.setItem('foc.v1.settings', JSON.stringify(settings)); Document.prototype.hasFocus = () => true;
  }, settings);
  await page.goto(`http://127.0.0.1:${port}/`); await until(page, () => (window as any).game?.state.ready);
  await page.evaluate(id => (window as any).game.start(id), stage); await until(page, () => (window as any).game.state.ready && (window as any).game.state.screen === 'drive');
  if (js) await page.evaluate(js);
  await page.evaluate(() => { (window as any).film.hold(true); }); await page.waitForTimeout(60);
  if (video) film = Bun.spawn(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-', '-c:v', 'libx264', '-preset', 'fast', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${out}.mp4`], { stdin: 'pipe', stdout: 'inherit', stderr: 'inherit' });
  let n = 0;
  for (const at of starts) for (const cam of cams) {
    await page.evaluate(([at, cam, hand]) => { const g = (window as any).game; g.drive(hand ? { throttle: 0, brake: 0, steer: 0, handbrake: 0, ...JSON.parse(hand as string) } : 'bot'); g.skipCountdown(); g.skipCountdown(); if ((at as number) > 0) g.teleport(at); g.setCamera(cam); }, [at, cam, hand] as const);
    const total = Math.round(seconds * fps), pre = Math.round(warm * 60);
    const info = await page.evaluate(async ([pre, total, fps, every, url, hud, name, video]) => {
      const f = (window as any).film, canvas = document.querySelector<HTMLCanvasElement>('#view')!, breathe = () => new Promise<void>(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
      for (let i = 0; i < (pre as number); i++) { f.step(1000 / 60); if (i % 8 === 7) await breathe(); } if (hud) return null;
      for (let i = 0; i < (total as number); i++) {
        f.step(1000 / (fps as number)); const still = i % (every as number) === 0; if (!still && !video) { if (i % 8 === 7) await breathe(); continue; }
        const blob = await new Promise<Blob>(r => canvas.toBlob(b => r(b!), 'image/jpeg', 0.95)); await fetch(url + (still ? '?still=' + encodeURIComponent(`${name}-${String(i / (every as number)).padStart(2, '0')}.jpg`) : ''), { method: 'POST', body: blob });
      }
      const g = (window as any).game.state; return { s: g.car.s, speed: g.car.speed * 3.6 };
    }, [pre, total, fps, every, String(server.url), hud, `${out}-${n}`, video] as const);
    if (hud) for (let i = 0; i < total; i++) {
      await page.evaluate(ms => (window as any).film.step(ms), 1000 / fps); const still = i % every === 0; if (!still && !video) continue;
      const shot = await page.screenshot({ type: 'jpeg', quality: 95 }); if (still) { const name = `${out}-${n}-${String(i / every).padStart(2, '0')}.jpg`; await Bun.write(name, shot); stills.push(name); } if (film) { const pipe = film.stdin as import('bun').FileSink; pipe.write(shot); await pipe.flush(); }
    }
    if (info) console.log(`${cam} from ${at} m: now at ${info.s.toFixed(0)} m, ${info.speed.toFixed(0)} km/h`); n++;
  }
  if (film) { await (film.stdin as import('bun').FileSink).end(); await film.exited; console.log(`${out}.mp4`); }
  if (stills.length > 1) { const row = columns || Math.min(4, Math.ceil(total(stills.length))); Bun.spawnSync([...MONTAGE, ...stills, '-tile', `${row}x`, '-geometry', `${Math.round(2400 / row)}x+4+4`, '-background', '#222', `${out}.jpg`]); console.log(`${out}.jpg`); } else console.log(stills[0] ?? '');
  const err = await page.evaluate(() => (window as any).game.state.error); if (err) { failed = true; console.error('game error:', err); }
} catch (e) { failed = true; console.error(String((e as Error).stack ?? e).slice(0, 4000)); } finally { await browser.close(); server.stop(true); if (film && film.exitCode === null) film.kill(); }
process.exit(failed ? 1 : 0);
function total(n: number) { return Math.sqrt(n) + 0.49; }
