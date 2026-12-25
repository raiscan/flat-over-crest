/**
 * Photographs a car in the real game although players cannot choose it yet, from wherever one likes:
 *   bun art/car_q/tools/film.ts --car twostep --port 5204 --out shots/twostep/x --stage glen-1 --plan '[{"s":0.3,"warm":2,"cam":"chase"},{"cam":[150,8,5,40,0.8,0]}]' [--size 1600x900] [--wide 4]
 *   bun art/car_q/tools/film.ts --car twostep --garage --plan '[{},{"cam":[-35,8,7,36,0.8,0]}]'
 * A shot: s = place on the stage (share or metres; without it the drive goes on), warm = seconds to drive before it, until = "hop" | "bend" (drive on, at most `most` seconds, until what hangs on the rope is in the air or far out to the side),
 * still = do not start yet, input = what the hands and feet do instead of the computer, page = with the speed and the signs over it, wear = paint and stickers from here on, set = other settings from here on, cam = one of the game's views or [degrees round the car (0 = from behind, 90 = its right side), degrees up, metres away, field of view, height looked at, metres behind the middle of the car].
 * Writes <out>-<n>.jpg and one sheet <out>.jpg.
 */
import { dirname } from 'node:path';
import { mkdirSync } from 'node:fs';
import { launch, openPage, until } from '../../../tools/browser.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]!; }, has = (n: string) => args.includes('--' + n);
interface Shot { s?: number; warm?: number; until?: 'hop' | 'bend'; most?: number; still?: boolean; cam?: string | number[]; input?: Record<string, number>; page?: boolean; wear?: { paint?: object; wrap?: string }; set?: object }
const out = opt('out', 'shots/film'), id = opt('car', 'bull'), [w, h] = opt('size', '1600x900').split('x').map(Number) as [number, number], plan = JSON.parse(opt('plan', '[{"s":0.3,"warm":2}]')) as Shot[], port = opt('port', '5199'), swap = JSON.parse(opt('swap', '[]')) as [string, string][]; /* try a number of the game's in this page only */ mkdirSync(dirname(out), { recursive: true });
const settings = { car: id, asked: true, rayTracing: true, renderScale: Number(opt('scale', '1')), volumes: { master: 0, engine: 0, effects: 0, voice: 0, music: 0 }, ...JSON.parse(opt('set', '{}')) };
const browser = await launch(['--disable-background-timer-throttling']), stills: string[] = []; let failed = false;
const keep = async (data: string, n: number) => { const name = `${out}-${n}.jpg`; await Bun.write(name, Buffer.from(data, 'base64')); stills.push(name); };
try {
  const page = await openPage(browser, 'about:blank', w, h, false);
  await page.route(/\/app\.js/, async route => { const reply = await route.fetch(), text = await reply.text(), at = text.search(new RegExp(`^  ${id}: \\{`, 'm')), end = text.indexOf('\n', at), line = text.slice(at, end); if (at < 0) throw new Error('no such car'); await route.fulfill({ response: reply, body: swap.reduce((t, [a, b]) => { if (!t.includes(a)) throw new Error(`nothing to swap: ${a}`); return t.replace(a, b); }, text.slice(0, at) + line.replace(/,\s*soon:\s*(true|!0)/, '') + text.slice(end)) }); });          // for this page only: the car is finished
  await page.addInitScript(({ settings, id }) => {
    if (!location.host) return; navigator.getGamepads = () => []; const real = window.requestAnimationFrame.bind(window), queue: FrameRequestCallback[] = [], hold = { on: false, now: 0 };
    window.requestAnimationFrame = cb => hold.on ? queue.push(cb) : real(t => { hold.now = Math.max(hold.now, t); if (hold.on) queue.push(cb); else cb(hold.now); });
    (window as any).film = { hold(on: boolean) { hold.on = on; if (!on) for (const cb of queue.splice(0)) window.requestAnimationFrame(cb); }, waiting: () => queue.length, step(ms: number) { hold.now += ms; for (const cb of queue.splice(0)) cb(hold.now); } };
    (window as any).pack = async (b: Blob) => { const bytes = new Uint8Array(await b.arrayBuffer()); let t = ''; for (let i = 0; i < bytes.length; i += 32768) t += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(t); };
    /** a camera that looks at a point near the car */
    (window as any).orbit = (pos: number[], psi: number, [deg, up, dist, fov, high, behind]: number[], floor: (x: number, z: number) => number) => {
      const a = psi + deg! * Math.PI / 180, e = up! * Math.PI / 180, at = [pos[0]! + Math.sin(psi) * (behind ?? 0), pos[1]! + high!, pos[2]! + Math.cos(psi) * (behind ?? 0)], p = [at[0]! + Math.sin(a) * Math.cos(e) * dist!, at[1]! + Math.sin(e) * dist!, at[2]! + Math.cos(a) * Math.cos(e) * dist!]; p[1] = Math.max(p[1]!, floor(p[0]!, p[2]!) + 0.15);
      const b = [p[0]! - at[0]!, p[1]! - at[1]!, p[2]! - at[2]!], l = Math.hypot(...b), back = b.map(v => v / l), r = [back[2]!, 0, -back[0]!], m = Math.hypot(...r), right = r.map(v => v / m), u = [back[1]! * right[2]! - back[2]! * right[1]!, back[2]! * right[0]! - back[0]! * right[2]!, back[0]! * right[1]! - back[1]! * right[0]!];
      return { pos: p, back, right, up: u, fov: fov! * Math.PI / 180, near: 0.1 };
    };
    localStorage.setItem('foc.v1.settings', JSON.stringify(settings)); localStorage.setItem('foc.v1.purse', JSON.stringify({ coins: 0, things: ['car:' + id], given: 9999 })); /* it is a prize */ Document.prototype.hasFocus = () => true;
  }, { settings, id });
  await page.goto(`http://127.0.0.1:${port}/`);
  if (has('garage')) {
    await page.waitForFunction(() => window.game?.state.screen === 'title', null, { timeout: 60000 }); await page.waitForTimeout(400);
    for (let i = 0; i < 4 && await page.evaluate(() => window.game!.state.screen !== 'menu'); i++) { await page.keyboard.press('Enter', { delay: 40 }); await page.waitForTimeout(700); }
    await page.waitForFunction(() => !!window.game?.world?.standing || !!window.game?.state.error, null, { timeout: 60000 }); let n = 0;
    for (const shot of plan) await keep(await page.evaluate(async ({ id, cam, wear, set }) => {
      const game = window.game!, world = game.world as any; if (game.state.error) throw new Error(game.state.error); delete world.garage; const real = world.garage.bind(world); let drawn = 0;
      game.settings({ car: id as any, ...set }); if (wear) { const s = game.settings({}), own = (s.cars as any)[id]; game.settings({ cars: { ...s.cars, [id]: { ...own, ...wear } } as any }); await new Promise(r => setTimeout(r, 900)); } const end = performance.now() + 40000; while (world.standing !== id) { if (performance.now() > end) throw new Error(`${id} never came, but ${world.standing}`); await new Promise(r => setTimeout(r, 50)); } await world.carReady(true);
      world.garage = (scene: any) => { drawn++; return real(Array.isArray(cam) ? { ...scene, camera: { ...scene.camera, ...(window as any).orbit([0, 0, 0], 0, cam, () => 0), cut: drawn === 1 } } : scene); }; while (drawn < 80) await new Promise(r => setTimeout(r, 30));
      return (window as any).pack(await world.snapshot()) as string;
    }, { id, cam: shot.cam ?? null, wear: shot.wear, set: shot.set }), n++);
  } else {
    await until(page, () => (window as any).game?.state.ready); const stage = opt('stage', 'glen-1');
    await page.evaluate(id => (window as any).game.start(id), stage); await until(page, () => { const s = (window as any).game.state; return s.ready && s.screen === 'drive'; }); await page.evaluate(() => (window as any).film.hold(true)); await page.waitForFunction(() => (window as any).film.waiting() > 0, null, { polling: 10 }); let n = 0;
    for (const shot of plan) {
      const r = await page.evaluate(async (q: Shot) => {
        const g = (window as any).game, f = (window as any).film, c = document.querySelector<HTMLCanvasElement>('#view')!, world = g.world, breathe = () => new Promise<void>(r => { const m = new MessageChannel(); m.port1.onmessage = () => r(); m.port2.postMessage(0); });
        const psi = () => { const [x, y, z, w] = g.state.car.quat; return Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y)); }, tow = () => world.car.tow, floor = (x: number, z: number) => world.car.ground?.height(x, z) ?? -1e9;
        if (q.set) g.settings(q.set); if (q.wear) { const s = g.settings({}); g.settings({ cars: { ...s.cars, [s.car]: { ...s.cars[s.car], ...q.wear } } }); }
        if (!q.still) { g.drive(q.input ?? 'bot'); g.skipCountdown(); g.skipCountdown(); } if (q.s !== undefined) g.teleport(q.s < 1 ? q.s * g.state.length : q.s); if (typeof q.cam === 'string') g.setCamera(q.cam);
        delete world.frame; if (Array.isArray(q.cam)) { const real = world.frame.bind(world); let first = true; world.frame = (scene: any) => { const cut = first; first = false; return real({ ...scene, camera: { ...scene.camera, ...(window as any).orbit(g.state.car.pos, psi(), q.cam, floor), mode: 'chase', cut } }); }; }
        const run = async (seconds: number, stop?: () => boolean) => { for (let i = 0; i < seconds * 60; i++) { f.step(1000 / 60); if (i % 8 === 7) await breathe(); if (stop?.()) return i / 60; } return -1; };
        const load = () => { const p = tow()?.pos, o = g.state.car.pos, a = psi(); if (!p) return { high: 0, side: 0 }; return { high: p[1] - floor(p[0], p[2]) - 0.25, side: (p[0] - o[0]) * Math.cos(a) - (p[2] - o[2]) * Math.sin(a) }; };
        await run(q.warm ?? 0); if (q.until) await run(q.most ?? 20, () => (q.until === 'hop' ? load().high > 0.35 : Math.abs(load().side) > 0.8 && load().high < 0.3)); f.step(1000 / 60); /* the browser empties the canvas once it has been shown */
        const blob = await new Promise<Blob>(r => c.toBlob(b => r(b!), 'image/jpeg', 0.94)), l = load(); return { data: await (window as any).pack(blob) as string, said: `${g.state.car.s.toFixed(0)} m ${(g.state.car.speed * 3.6).toFixed(0)} km/h, power ${(g.state.car.power ?? 0).toFixed(2)}, load ${l.high.toFixed(2)} up ${l.side.toFixed(2)} aside`, error: g.state.error as string | null };
      }, shot);
      if (r.error) throw new Error(r.error); await keep(shot.page ? (await page.screenshot({ type: 'jpeg', quality: 94 })).toString('base64') : r.data, n); console.log(`${n++}: ${r.said}`);
    }
  }
  Bun.spawnSync(['magick', 'montage', ...stills, '-tile', `${opt('wide', stills.length > 4 ? '4' : String(stills.length))}x`, '-geometry', `${Math.round(2400 / Math.min(stills.length, Number(opt('wide', '4'))))}x+4+4`, '-background', '#222', `${out}.jpg`]); console.log(`${out}.jpg`);
} catch (e) { failed = true; console.error(String((e as Error).stack ?? e).slice(0, 2500)); } finally { await browser.close(); }
process.exit(failed ? 1 : 0);
