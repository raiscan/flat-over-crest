/**
 * Many photographs in one go, from a list. Usage:
 *   bun tools/scenes.ts plan.json [--only id,id] [--sheet shots/scenes/a.jpg] [--cols 3] [--size 2880x1620] [--small]
 * The plan is a list of { stage, car?, metal?, livery?: { primary, secondary, accent, number?, wrap?, body? }, at, view: [angle, up, metres, higher?, tilt?], focal?, aperture?, place?: [x, y], warm?, out, webp? }.
 * `at` below 1 = share of the stage, otherwise metres. The photo camera always looks at the car; `place` says where in the finished 16:9 picture
 * the car should stand (0..1, default the middle): the picture is drawn larger and cut. `at` may also name a thing beside the road, "cabin", "barn:1",
 * "crowd:2": the car stops next to it and the camera stands on the other side of the road. Pictures of one stage should follow each other: it loads once.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { HOUSE_CARS, SHED, WRAPS } from '../src/contracts.ts';
import { launch, openPage, until } from './browser.ts';
interface Scene { stage: string; car?: string; metal?: number; livery?: object; at: number | string; view: number[]; focal?: number; aperture?: number; exposure?: number; place?: [number, number]; warm?: number; /** seconds on the horn, just before the picture */ horn?: number; /** metres before the thing named by `at` */ ahead?: number; /** run before the picture; w is the world */ js?: string; out: string; webp?: string }
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; }, only = opt('only', '').split(',').filter(Boolean), small = args.includes('--small');
const [w, h] = opt('size', small ? '1440x810' : '2880x1620').split('x').map(Number), sheet = opt('sheet', ''), plan = (JSON.parse(readFileSync(args[0], 'utf8')) as Scene[]).filter(s => !only.length || only.includes(s.stage));
const browser = await launch(['--disable-background-timer-throttling']), done: string[] = []; let failed = false;
try {
  const page = await openPage(browser, 'about:blank', w, h, false); page.on('pageerror', e => { failed = true; console.error(String(e)); });
  await page.addInitScript(([cars, wraps, shed]: readonly (readonly string[])[]) => {
    if (!location.host) return; navigator.getGamepads = () => []; const real = window.requestAnimationFrame.bind(window), queue: FrameRequestCallback[] = [], hold = { on: false, now: 0 };
    window.requestAnimationFrame = cb => hold.on ? queue.push(cb) : real(t => { hold.now = t; if (hold.on) queue.push(cb); else cb(t); });
    (window as any).film = { hold(on: boolean) { hold.on = on; if (!on) for (const cb of queue.splice(0)) real(cb); }, waiting: () => queue.length, step(ms: number) { hold.now += ms; for (const cb of queue.splice(0)) cb(hold.now); } };
    localStorage.setItem('foc.v1.settings', JSON.stringify({ rayTracing: true, renderScale: 1 })); localStorage.setItem('foc.v1.purse', JSON.stringify({ coins: 0, things: [...cars!.map(id => 'car:' + id), ...wraps!.map(id => 'wrap:' + id)] })); localStorage.setItem('foc.v1.shed', JSON.stringify({ v: 1, cars: shed, knocks: 0, splashes: 0, times: {} })); /* or the Vesper would stand in for every car that has to be won first */ Document.prototype.hasFocus = () => true;
  }, [HOUSE_CARS, WRAPS, SHED]);
  await page.goto(`http://127.0.0.1:${opt('port', '5199')}/`); await until(page, () => (window as any).game?.state.ready); let loaded = '', here = '';
  for (const s of plan) {
    const key = JSON.stringify([s.stage, s.car, s.metal, s.livery]);
    if (loaded !== key) {
      await page.evaluate(() => { const g = (window as any).game; if (g.state.screen === 'photo') g.photo(null); (window as any).film.hold(false); }); await page.evaluate(([id, change, livery]) => { const g = (window as any).game, { cars } = g.settings(change); if (livery) { const { number = 21, wrap = 'none', body, ...paint } = livery as { number?: number; wrap?: string; body?: string }, own = cars[change.car]; g.settings({ number, cars: { ...cars, [change.car]: { ...own, wrap, ...(body && { body }), ...(Object.keys(paint).length && { paint }) } } }); } void g.start(id); }, [s.stage, { car: s.car ?? 'tarn', metal: s.metal ?? 0 }, s.livery ?? null] as const); await page.waitForTimeout(300);
      await until(page, () => (window as any).game.state.ready && (window as any).game.state.screen === 'drive'); await page.evaluate(() => (window as any).film.hold(true)); await page.waitForFunction(() => (window as any).film.waiting() > 0, null, { polling: 10 }); /* else the first steps would do nothing */ loaded = key; here = '';
    }
    const spot = `${key} ${s.at}`;
    const png = await page.evaluate(async ([s, fresh]) => {
      const g = (window as any).game, f = (window as any).film, breathe = () => new Promise<void>(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); }), steps = async (n: number) => { for (let i = 0; i < n; i++) { f.step(1000 / 60); if (i % 8 === 7) await breathe(); } };
      if (fresh) {
        if (g.state.screen === 'photo') g.photo(null); g.drive('bot'); g.skipCountdown(); g.skipCountdown(); 
        let at = s.at; if (typeof at === 'string') { const [type, n] = at.split(':'), q = g.state.data.props.filter((p: any) => p.type === type)[Number(n ?? 0)]; if (!q) throw new Error('no ' + at + ' on ' + s.stage); at = Math.max(5, q.s - (s.ahead ?? 0)); (window as any).side = Math.sign(q.d); }
        g.teleport(at < 1 ? at * g.state.length : at); g.setCamera('chase'); await steps((s.warm ?? 3) * 60); if (s.horn) { const key = (type: string) => window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyB', key: 'b' })); key('keydown'); await steps(s.horn * 60); key('keyup'); }
      }
      if (s.js) new Function('w', 'g', s.js)(g.world, g);
      const view = [...s.view]; if (typeof s.at === 'string') view[0] = -(window as any).side * Math.abs(view[0]);
      g.photo(view, { focal: s.focal ?? 40, aperture: s.aperture ?? 5.6, exposure: s.exposure ?? 0, filter: 'none', frozen: true, clean: true }); await steps(44); f.step(1000 / 60);
      const blob = await new Promise<Blob>(r => document.querySelector<HTMLCanvasElement>('#view')!.toBlob(b => r(b!), 'image/png')), bytes = new Uint8Array(await blob.arrayBuffer()); let t = ''; for (let i = 0; i < bytes.length; i += 32768) t += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(t);
    }, [s, spot !== here] as const);
    here = spot; mkdirSync(dirname(s.out), { recursive: true }); await Bun.write(s.out, Buffer.from(png, 'base64'));
    if (s.place) { const cw = Math.round(w / 1.5), ch = Math.round(h / 1.5), x = Math.min(w - cw, Math.max(0, Math.round(w / 2 - s.place[0] * cw))), y = Math.min(h - ch, Math.max(0, Math.round(h / 2 - s.place[1] * ch))); Bun.spawnSync(['magick', s.out, '-crop', `${cw}x${ch}+${x}+${y}`, '+repage', s.out]); }
    if (s.webp && !small) { mkdirSync(dirname(s.webp), { recursive: true }); Bun.spawnSync(['magick', s.out, '-resize', '1920x1080!', '-quality', '78', s.webp]); }
    done.push(s.out); console.log(s.out);
  }
} catch (e) { failed = true; console.error(String((e as Error).stack ?? e).slice(0, 3000)); } finally { await browser.close(); }
if (sheet && done.length) { mkdirSync(dirname(sheet), { recursive: true }); const cols = Number(opt('cols', '3')); Bun.spawnSync(['magick', 'montage', '-label', '%t', ...done, '-tile', `${cols}x`, '-geometry', `${Math.round(2400 / cols)}x+4+4`, '-background', '#222', '-fill', '#fd0', '-pointsize', '20', sheet]); console.log(sheet); }
process.exit(failed ? 1 : 0);
