/**
 * A long evening of play in two minutes: loads stage after stage with changing cars and watches what is never given back
 * (textures, buffers, programs, the page's own memory), files that are missing, and anything written to the console.
 *   bun tools/endurance.ts [--stages glen-1,col-2,island-1:island_gold] [--cars vesper,midge] [--rounds 2] [--drive 3] [--size 1280x720] [--port 5199 | --dir dist/web]
 * A road may name its look after a colon. With --dir it plays a finished build instead of the running source.
 */
import { join, normalize } from 'node:path';
import { stageById } from '../src/stage/stages.ts';
import { launch, openPage, until } from './browser.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const [w, h] = opt('size', '1280x720').split('x').map(Number), rounds = Number(opt('rounds', '2')), drive = Number(opt('drive', '3')), cars = opt('cars', 'vesper,tarn,trophee,dorata').split(',');
const stages = opt('stages', 'glen-1,glen-2,jarvi-1,jarvi-2,fjell-1,fjell-2,col-1,col-2,terra-1,terra-2').split(',');
const dir = opt('dir', ''), built = dir ? Bun.serve({ hostname: '127.0.0.1', port: 0, fetch(q) { const p = normalize(decodeURIComponent(new URL(q.url).pathname)); return new Response(Bun.file(join(dir, p === '/' ? 'index.html' : p))); } }) : null;
const browser = await launch(['--disable-background-timer-throttling', '--js-flags=--expose-gc', '--enable-precise-memory-info']), odd = new Map<string, number>(); let failed = false;
const note = (t: string) => { odd.set(t, (odd.get(t) ?? 0) + 1); };
try {
  const page = await openPage(browser, 'about:blank', w, h, false);
  page.on('pageerror', e => { failed = true; note('error: ' + String(e).slice(0, 300)); });
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') note(m.type() + ': ' + m.text().slice(0, 300)); });
  page.on('response', r => { if (r.status() >= 400) { failed = true; note(`missing: ${r.status()} ${r.url()}`); } });
  await page.addInitScript(() => {
    if (!location.host) return; navigator.getGamepads = () => []; Document.prototype.hasFocus = () => true;
    localStorage.setItem('foc.v1.settings', JSON.stringify({ rayTracing: true, renderScale: 0.6, asked: true, volumes: { master: 0, engine: 0, effects: 0, voice: 0, music: 0 } }));
    const live: Record<string, number> = {}, P = WebGL2RenderingContext.prototype as any; (window as any).live = live;
    for (const what of ['Texture', 'Buffer', 'Framebuffer', 'VertexArray', 'Program', 'Shader', 'Sampler', 'Renderbuffer', 'Query']) {
      const make = P['create' + what], drop = P['delete' + what]; live[what] = 0;
      P['create' + what] = function (...a: unknown[]) { const o = make.apply(this, a); if (o) { live[what]++; (o as any).alive = true; } return o; };
      P['delete' + what] = function (o: any) { if (o?.alive) { live[what]--; o.alive = false; } return drop.call(this, o); };
    }
    const size = new WeakMap<object, number>(), bound: Record<number, any> = {}, bind = P.bindBuffer, fill = P.bufferData, del = P.deleteBuffer; live.bufferMB = 0;
    P.bindBuffer = function (t: number, b: any) { bound[t] = b; return bind.call(this, t, b); };
    P.bufferData = function (t: number, d: any, ...a: unknown[]) { const b = bound[t], n = typeof d === 'number' ? d : d?.byteLength ?? 0; if (b) { live.bufferMB += (n - (size.get(b) ?? 0)) / 1048576; size.set(b, n); } return fill.call(this, t, d, ...a); };
    P.deleteBuffer = function (b: any) { if (b && size.has(b)) { live.bufferMB -= size.get(b)! / 1048576; size.delete(b); } return del.call(this, b); };
  });
  await page.goto(`http://127.0.0.1:${built?.port ?? opt('port', '5199')}/`); await until(page, () => (window as any).game?.state.ready);
  let i = 0; const rows: Record<string, number>[] = [];
  for (let round = 0; round < rounds; round++) for (const named of stages) {
    const [id, look] = named.split(':') as [string, string?], car = cars[i++ % cars.length], road = stageById(id); if (!road) throw new Error(`no road ${id}`);
    const row = await page.evaluate(async ([road, car, drive]) => {
      const g = (window as any).game, t0 = performance.now(), wait = async (f: () => unknown) => { while (!f()) await new Promise(r => setTimeout(r, 30)); };
      g.settings({ car }); await g.start(road); await wait(() => g.state.ready && g.state.screen === 'drive' && g.state.stage?.id === road.id); const load = performance.now() - t0;
      g.drive('bot'); g.skipCountdown(); g.skipCountdown(); g.teleport(400); for (const ms of [(drive as number) * 1000, 400]) { await new Promise(r => setTimeout(r, ms)); (window as any).gc?.(); } // twice: what the first sweep throws out is only off the books a moment later
      const l = (window as any).live, m = (performance as any).memory; return { load: Math.round(load), textures: l.Texture, textureMB: Math.round(g.world.r.g.textureBytes / 1048576), buffers: l.Buffer, bufferMB: Math.round(l.bufferMB), arrays: l.VertexArray, frames: l.Framebuffer, programs: l.Program, shaders: l.Shader, queries: l.Query, heapMB: Math.round(m.usedJSHeapSize / 1048576), speed: Math.round(g.state.car.speed) };
    }, [look ? { ...road, look: look as typeof road.look } : road, car, drive] as const);
    rows.push(row); if (rows.length === 1) console.log('round ' + 'stage'.padEnd(21) + ' car       ' + Object.keys(row).map(k => k.padStart(9)).join(' ')); console.log(`${round + 1}     ${named.padEnd(21)} ${car!.padEnd(10)}` + Object.values(row).map(v => String(v).padStart(9)).join(' '));
  }
  if (rounds > 1) { const a = rows[stages.length - 1], b = rows[rows.length - 1]; for (const k of ['textures', 'buffers', 'arrays', 'frames', 'programs', 'shaders', 'heapMB', 'textureMB', 'bufferMB']) if (b[k] > a[k] * 1.03 + 3) { failed = true; console.log(`GROWS: ${k} ${a[k]} after one round, ${b[k]} after ${rounds}`); } }
} catch (e) { failed = true; console.error(String((e as Error).stack ?? e).slice(0, 2500)); } finally { await browser.close(); built?.stop(true); }
for (const [t, n] of odd) console.log(`${n} x ${t}`);
console.log(failed ? 'not clean' : 'clean'); process.exit(failed ? 1 : 0);
