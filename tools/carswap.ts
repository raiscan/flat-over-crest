/**
 * The car as it first stands in the garage, without its finer parts, beside the finished one, and how long the picture stops when one takes the place of the other. Finished build, dist/web:
 *   bun tools/carswap.ts [--cars vesper,tarn,dorata] [--out shots/carswap] [--json file]      writes <out>.jpg (left the light car, right the full one, from a few steps away and from close by). Whether one sees it is for eyes to judge.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import type { Route } from 'playwright-core';
import { launch } from './browser.ts';
import { ROOT } from './bundle.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]!; }, cars = opt('cars', 'vesper,tarn,dorata').split(','), out = join(ROOT, opt('out', 'shots/carswap')); mkdirSync(dirname(out), { recursive: true });
const view = (turn: number, far: number, high: number) => { const at = [0, 0.55, 0], pos = [Math.sin(turn) * far, high, Math.cos(turn) * far], d = pos.map((v, i) => v - at[i]!), l = Math.hypot(...d), back = d.map(v => v / l), k = Math.hypot(back[0]!, back[2]!), right = [back[2]! / k, 0, -back[0]! / k], up = [back[1]! * right[2]!, back[2]! * right[0]! - back[0]! * right[2]!, -back[1]! * right[0]!]; return { pos, back, right, up, fov: 0.75, near: 0.05, mode: 'menu' }; };
const VIEWS = [view(Math.PI + 0.74, 5.2, 1.3), view(Math.PI + 1.0, 2.4, 0.9)], server = Bun.serve({ hostname: '127.0.0.1', port: 0, async fetch(q) { const p = normalize(decodeURIComponent(new URL(q.url).pathname)), f = Bun.file(join(ROOT, 'dist/web', p === '/' ? 'index.html' : p)); return await f.exists() ? new Response(f) : new Response(null, { status: 404 }); } });
const browser = await launch(), files: string[] = [], rows: { car: string; difference: string[]; stop: number }[] = [], wrong: string[] = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }); let waiting: Route[] = [], roads: Route[] = [], open = false; page.on('pageerror', e => wrong.push('error: ' + String(e.stack ?? e).slice(0, 300)));
  await page.route(/assets\/(ground|plants|rocks|sky|props|animals|cover)\//, r => { if (open) void r.abort(); /* the garage needs none of it: not answered, and given up when the finer parts want the line */ else roads.push(r); });
  await page.route(/assets\/car\/.*(full\.(txt|book\.webp)|(?<!paint)_nrm\.(jpg|webp))/, r => { if (open) void r.continue(); else waiting.push(r); });
  await page.addInitScript(car => { navigator.getGamepads = () => []; if (!location.host) return; localStorage.setItem('foc.v1.settings', JSON.stringify({ car, quality: 'high', renderScale: 1, asked: true, volumes: { master: 0, engine: 0, effects: 0, voice: 0, music: 0 } })); Document.prototype.hasFocus = () => true; }, cars[0]);
  await page.goto(String(server.url)); await page.waitForFunction(() => (window as any).game?.state.screen === 'title', null, { timeout: 60000 }); await page.waitForTimeout(400);
  for (let i = 0; i < 3 && await page.evaluate(() => (window as any).game.state.screen !== 'menu'); i++) { await page.keyboard.press('Enter', { delay: 40 }); await page.waitForTimeout(700); }
  await page.waitForFunction(() => !!(window as any).game?.world?.standing || !!(window as any).game?.state.error, null, { timeout: 60000 });
  await page.evaluate(() => { const w = window as any, world = w.game.world, real = world.garage.bind(world); w.view = null; w.drawn = 0; w.frames = []; world.garage = (s: any) => { w.drawn++; w.frames.push(performance.now()); return real(w.view ? { ...s, camera: { ...w.view, cut: w.drawn === 1 } } : s); }; });
  const shoot = async (name: string) => { for (const [i, v] of VIEWS.entries()) { const b64 = await page.evaluate(async v => { const w = window as any; w.view = v; w.drawn = 0; while (w.drawn < 60) await new Promise(r => setTimeout(r, 30)); const b = new Uint8Array(await (await w.game.world.snapshot()).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); }, v); writeFileSync(`${out}-${name}-${i}.png`, Buffer.from(b64, 'base64')); } };
  for (const car of cars) {
    open = false; await page.evaluate(id => (window as any).game.settings({ car: id }), car); await page.waitForFunction(id => (window as any).game.world.standing === id, car, { timeout: 60000 }); if (await page.evaluate(() => (window as any).game.world.car.model.fine)) throw new Error(`${car} was complete from the start: nothing to compare`);
    await shoot(car + '-light'); await page.evaluate(() => { (window as any).frames.length = 0; }); open = true; for (const r of waiting.splice(0)) void r.continue(); for (const r of roads.splice(0)) void r.abort().catch(() => { /* hung up by the game itself */ }); await page.waitForFunction(() => (window as any).game.world.car.model.fine, null, { timeout: 60000 }); await page.waitForTimeout(800);
    const stop = await page.evaluate(() => { const f = (window as any).frames as number[]; return Math.round(Math.max(0, ...f.slice(1).map((t, i) => t - f[i]!))); }); await shoot(car + '-full');
    const difference = VIEWS.map((_, i) => { const c = Bun.spawnSync(['magick', 'compare', '-metric', 'RMSE', `${out}-${car}-light-${i}.png`, `${out}-${car}-full-${i}.png`, 'null:']); files.push(`${out}-${car}-light-${i}.png`, `${out}-${car}-full-${i}.png`); return (Number(/\(([\d.e-]+)\)/.exec(c.stderr.toString())?.[1] ?? NaN) * 100).toFixed(2) + ' %'; }); rows.push({ car, difference, stop }); console.log(`${car}: the pictures differ by ${difference.join(' from a few steps away, ')} from close by; longest stop while changing ${stop} ms`);
  }
} catch (e) { wrong.push(String((e as Error).stack ?? e).slice(0, 500)); } finally { await browser.close(); server.stop(true); }
if (files.length) { Bun.spawnSync(['magick', 'montage', ...files, '-tile', '2x', '-geometry', '960x+4+4', '-background', '#222', '-quality', '90', out + '.jpg']); files.forEach(f => rmSync(f)); }
if (args.includes('--json')) await Bun.write(opt('json', ''), JSON.stringify({ rows, wrong })); for (const w of wrong) console.log('WRONG ' + w); process.exit(wrong.length ? 1 : 0);
