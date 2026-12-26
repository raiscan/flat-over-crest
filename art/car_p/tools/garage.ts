/** Looks round the car in the game's own garage, as PNG files; the dev server must be up on PORT (default 5206):
 *    bun art/car_p/tools/garage.ts teatime out/name view ...   REV=1: somebody holds the pedal, so the spoiler is up; BRAKE=1: the lamps are on and somebody brakes; OPEN=1: doors and canopies that swing up are open; LOOSE=bootlid,door_FL: parts that hang on by a thread; PAINT=#223344,#ffffff,#000000[,shark]: other colours, stickers
 *  (made after tools/carphotos.ts) */
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { launch, openPage } from '../../../tools/browser.ts';
const [id, out, ...views] = process.argv.slice(2) as [string, string, ...string[]], W = 1440, H = 860; mkdirSync(dirname(out), { recursive: true });
// name: angle (0 = from the front, 90 = from its left), height, distance, look at (x, y, z), field of view
const V: Record<string, number[]> = { front34: [40, 1.25, 5.4, 0, .60, 0, .62], rear34: [-140, 1.35, 5.4, 0, .60, 0, .62], rear34l: [140, 1.35, 5.4, 0, .60, 0, .62], side: [90, 1.0, 6.2, 0, .64, 0, .62], sider: [-90, 1.0, 6.2, 0, .64, 0, .62], front: [0, .95, 5.6, 0, .64, 0, .50], rear: [180, 1.05, 5.6, 0, .64, 0, .50], nose: [28, .9, 2.4, 0, .58, -1.5, .75], tail: [205, 1.1, 2.4, 0, .68, 1.5, .75], quarter: [-140, 1.35, 1.9, .55, .95, 1.1, .8], quarterl: [140, 1.35, 1.9, -.55, .95, 1.1, .8], arch: [62, .55, 1.7, -.6, .42, -1.1, .72], door: [90, 1.0, 2.2, -.6, .72, 0, .9], roof: [35, 2.5, 3.6, 0, 1.1, .2, .75], fender: [62, 1.7, 1.9, -.8, .7, -1.1, .6], fenderr: [-62, 1.7, 1.9, .8, .7, -1.1, .6], hind: [118, 1.7, 1.9, -.8, .7, 1.2, .6], hindr: [-118, 1.7, 1.9, .8, .7, 1.2, .6], low: [35, .35, 4.2, 0, .6, 0, .7] };
const cams = views.map(v => { const [a, h, d, x, y, z, fov] = V[v]!, t = Math.PI + a! * Math.PI / 180, pos = [x! + Math.sin(t) * d!, h!, z! + Math.cos(t) * d!], b = [pos[0]! - x!, pos[1]! - y!, pos[2]! - z!], n = Math.hypot(...b), back = b.map(q => q / n), r = [back[2]!, 0, -back[0]!], m = Math.hypot(...r), right = r.map(q => q / m), up = [back[1]! * right[2]! - back[2]! * right[1]!, back[2]! * right[0]! - back[0]! * right[2]!, back[0]! * right[1]! - back[1]! * right[0]!]; return { name: v, pos, back, right, up, fov, near: .075, mode: 'menu' }; });
const browser = await launch(); let failed = false;
try {
  const page = await openPage(browser, 'about:blank', W, H, false);
  await page.route(/assets\/(ground|flora|plants|rocks|sky|props|animals|cover)\//, () => {});
  await page.addInitScript(([id, paint]) => { if (!location.host) return; localStorage.clear(); localStorage.setItem('foc.v1.purse', JSON.stringify({ coins: 0, things: ['car:' + id, ...(paint?.[3] ? ['wrap:' + paint[3]] : [])] })); localStorage.setItem('foc.v1.settings', JSON.stringify({ ...(paint ? { cars: { [id]: { paint: { primary: paint[0], secondary: paint[1], accent: paint[2] }, wrap: paint[3] ?? 'none' } } } : {}), renderScale: 1, asked: true, volumes: { master: 0, engine: 0, effects: 0, voice: 0, music: 0 } })); Document.prototype.hasFocus = () => true; }, [id, process.env.PAINT ? process.env.PAINT.split(',') : null] as const);
  await page.goto(`http://127.0.0.1:${process.env.PORT ?? 5206}/`); await page.waitForFunction(() => (window as any).game?.state.screen === 'title', null, { timeout: 60000 }); await page.waitForTimeout(400);
  for (let i = 0; i < 3 && await page.evaluate(() => (window as any).game.state.screen !== 'menu'); i++) { await page.keyboard.press('Enter', { delay: 40 }); await page.waitForTimeout(700); }
  await page.waitForFunction(() => !!(window as any).game?.world?.standing || !!(window as any).game?.state.error, null, { timeout: 60000 });
  for (const c of cams) {
    const shot = await page.evaluate(async ({ id, c, loose, rev, brake, open }) => {
      const game = (window as any).game, world = game.world; if (game.state.error) throw new Error(game.state.error); delete world.garage; const real = world.garage.bind(world); let drawn = 0, there = false;
      world.garage = (scene: any) => { const cut = there && !drawn; if (there) drawn++; return real({ ...scene, ...(open ? { doors: there } : {}), ...(rev && there ? { car: Object.assign(scene.car, { throttle: 1, rpm: 6000 }) } : {}), ...(brake && there ? { lights: { ...scene.lights, head: true, brake: true } } : {}), camera: { ...c, cut } }); };
      if (world.standing !== id) game.settings({ car: id }); const end = performance.now() + 60000; while (world.standing !== id) { if (performance.now() > end) throw new Error(`${id} never came: ${game.state.error}`); await new Promise(r => setTimeout(r, 50)); }
      await world.carReady(true); if (loose.length) { const map = new Map(loose.map(n => [n, 1])); Object.defineProperty(world.car, 'loose', { configurable: true, get: () => map, set() {} }); } there = true; const late = performance.now() + 60000; while (drawn < (open ? 150 : 70)) { if (performance.now() > late) throw new Error(`only ${drawn} pictures of ${id}, is every name in LOOSE one the game knows?`); await new Promise(r => setTimeout(r, 30)); }
      const bytes = new Uint8Array(await (await world.snapshot()).arrayBuffer()); let raw = ''; for (let i = 0; i < bytes.length; i += 8192) raw += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(raw);
    }, { id, c, rev: !!process.env.REV, brake: !!process.env.BRAKE, open: !!process.env.OPEN, loose: (process.env.LOOSE ?? '').split(',').filter(Boolean) }); await Bun.write(`${out}-${c.name}.png`, Buffer.from(shot, 'base64')); console.log(c.name);
  }
} catch (e) { failed = true; console.error(String((e as Error).stack ?? e).slice(0, 2500)); } finally { await browser.close(); }
process.exit(failed ? 1 : 0);
