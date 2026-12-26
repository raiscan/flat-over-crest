/**
 * How long a picture takes in the browsers people really use, without a window: the bot drives the real game, as fast as it can.
 *   bun tools/speed.ts --browser zen|firefox|chromium --stage glen-1 --size 3840x2160 --scales 0.6,0.75 --at 100,900 [--set '{"rayTracing":false}'] [--frames 150] [--cam cockpit] [--parts]
 * Prints per picture: our own code, and everything until the graphics card has finished (one after the other, so the game itself does better).
 */
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { discard, FIREFOX, launch, ZEN } from './browser.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const which = opt('browser', 'zen'), [w, h] = opt('size', '3840x2160').split('x').map(Number), plan = { cam: opt('cam', 'chase'), stage: opt('stage', 'glen-1'), scales: opt('scales', '0.6,0.75').split(',').map(Number), ats: opt('at', '100,900').split(',').map(Number), frames: Number(opt('frames', '150')), settings: { car: opt('car', 'vesper'), rayTracing: true, ...JSON.parse(opt('set', '{}')) }, js: opt('js', ''), parts: args.includes('--parts'), w, h, live: Number(opt('live', '0')) };
const probe = (plan: any) => {
  navigator.getGamepads = () => []; const real = window.requestAnimationFrame.bind(window), queue: FrameRequestCallback[] = []; let hold = false, now = 0;
  window.requestAnimationFrame = cb => hold ? queue.push(cb) : real(t => { now = t; if (hold) queue.push(cb); else cb(t); }); Document.prototype.hasFocus = () => true;
  localStorage.setItem('foc.v1.settings', JSON.stringify({ ...plan.settings, volumes: { master: 0, engine: 0, effects: 0, voice: 0, music: 0 }, renderScale: plan.scales[0] }));
  const wait = async (f: () => unknown) => { while (!f()) await new Promise(r => setTimeout(r, 50)); }, breathe = () => new Promise<void>(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
  const parts = (r: any, sums: Record<string, number>) => { // the graphics card's own clock, per pass and per kind of thing (Chromium only)
    const g = r.g, names = ['terrain', 'flora', 'cover', 'props', 'animals'], one = g.timeOne ??= g.time.bind(g); g.timing = true; g.time = (n: string, work: () => unknown) => ['things', 'shadows', 'probe', 'lamps'].includes(n) ? work() : one(n, work);
    r.things.forEach((t: any, i: number) => { const d = t.drawOne ??= t.draw.bind(t); t.draw = (pass: string, ...a: unknown[]) => one(`${names[i] ?? 'car'} ${pass}${pass === 'shadow' ? a[0] : ''}`, () => d(pass, ...a)); });
    g.collectTimes = () => { while (g.queries.length && g.gl.getQueryParameter(g.queries[0].q, g.gl.QUERY_RESULT_AVAILABLE)) { const { name, q } = g.queries.shift(); sums[name] = (sums[name] ?? 0) + g.gl.getQueryParameter(q, g.gl.QUERY_RESULT) / 1e6; g.pool.push(q); } };
  };
  const run = async () => {
    const T0 = performance.now(); await wait(() => (window as any).game?.state.ready); const menu = performance.now() - T0, g = (window as any).game, T1 = performance.now(); await g.start(plan.stage); await wait(() => g.state.ready && g.state.screen === 'drive'); const load = performance.now() - T1;
    if (plan.live) { // real time: the game finds its own sharpness
      const log: string[] = []; g.world.apply({ ...g.world.settings, renderScale: 0 }); g.world.resize(plan.w, plan.h); g.drive('bot'); g.skipCountdown(); let last = 0, n = 0, long = 0, sum = 0, was = 0; const t0 = performance.now(), gaps: number[] = [];
      await new Promise<void>(end => { const f = (t: number) => { if (last) { const d = t - last; gaps.push(d); sum += d; n++; if (d > 21) long++; } last = t; const sc = g.world.stats.scale; if (sc !== was) { log.push(`${((t - t0) / 1000).toFixed(1)} s: ${sc} (screen ${g.world.pace?.interval.toFixed(1)} ms)`); was = sc; } if (t - t0 > plan.live * 1000) end(); else real(f); }; real(f); });
      gaps.sort((a, b) => a - b); return { browser: navigator.userAgent.split(') ').pop(), card: '', size: `${g.world.r.outW}x${g.world.r.outH}`, textures: 0, menu: Math.round(menu), load: Math.round(load), out: [], live: `${n} pictures in ${(sum / 1000).toFixed(1)} s, middle gap ${gaps[n >> 1].toFixed(1)} ms, 99 %: ${gaps[Math.floor(n * 0.99)].toFixed(1)} ms, worst ${gaps[n - 1].toFixed(1)} ms, ${long} longer than 21 ms; sharpness ${log.join(', ')}` };
    }
    hold = true; await new Promise(r => setTimeout(r, 100)); const r = g.world.r, gl = r.g.gl as WebGL2RenderingContext, px = new Uint8Array(4), out: any[] = [], step = (ms: number) => { now += ms; for (const cb of queue.splice(0)) cb(now); }, done = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    if (plan.js) await new ((async () => {}).constructor as any)('g', 'r', plan.js)(g, r);
    for (const scale of plan.scales) for (const at of plan.ats) {
      g.settings({ renderScale: scale }); /* the game asks its settings again and again */ g.world.resize(plan.w, plan.h); g.drive('bot'); g.skipCountdown(); g.skipCountdown(); g.teleport(at); g.setCamera(plan.cam); for (let i = 0; i < 90; i++) { step(1000 / 60); if (i % 8 === 7) await breathe(); } done();
      const [sharp, high] = [g.world.stats.scale, r.outH]; if (sharp !== scale || high !== plan.h) throw new Error(`sharpness ${sharp} at a height of ${high} instead of ${scale} at ${plan.h}`);
      const sums: Record<string, number> = {}; if (plan.parts) parts(r, sums);
      const js: number[] = [], all: number[] = []; for (let i = 0; i < plan.frames; i++) { const a = performance.now(); step(1000 / 120); const b = performance.now(); done(); const c = performance.now(); js.push(b - a); all.push(c - a); if (i % 8 === 7) await breathe(); }
      const mid = (x: number[], q: number) => +[...x].sort((a, b) => a - b)[Math.floor(x.length * q)].toFixed(2); out.push({ scale, at, code: mid(js, 0.5), code95: mid(js, 0.95), all: mid(all, 0.5), all95: mid(all, 0.95), worst: +Math.max(...all).toFixed(1), draws: r.g.stats.draws, tris: +(r.g.stats.triangles / 1e6).toFixed(2), parts: Object.entries(sums).map(([k, v]) => [k, v / plan.frames] as [string, number]).sort((a, b) => b[1] - a[1]) });
    }
    const info = gl.getExtension('WEBGL_debug_renderer_info'); return { browser: navigator.userAgent.split(') ').pop(), card: gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER), size: `${r.outW}x${r.outH}`, textures: Math.round(r.g.textureBytes / 1048576), menu: Math.round(menu), load: Math.round(load), out };
  };
  run().then(r => r, e => ({ error: String(e?.stack ?? e) })).then(r => fetch('/result', { method: 'POST', body: JSON.stringify(r) }));
};
const result = Promise.withResolvers<any>(), port = opt('port', '5199');
const server = Bun.serve({ hostname: '127.0.0.1', port: 0, idleTimeout: 120, async fetch(q) {
  const path = new URL(q.url).pathname; if (path === '/result') { result.resolve(await q.json()); return new Response(); }
  const reply = await fetch(`http://127.0.0.1:${port}${path}`); if (path !== '/') return new Response(reply.body, { status: reply.status, headers: { 'content-type': reply.headers.get('content-type') ?? 'application/octet-stream' } });
  return new Response((await reply.text()).replace('<head>', `<head><script>(${probe})(${JSON.stringify(plan)})</script>`), { headers: { 'content-type': 'text/html' } });
} });
const timer = setTimeout(() => result.reject(new Error('no answer from the browser')), Number(opt("limit", "50")) * 1000); let stop = async () => {}; let folder = '';
try {
  if (which === 'chromium') { const b = await launch(['--disable-background-timer-throttling']); stop = () => b.close(); const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', e => console.error(e)); await p.goto(String(server.url)); }
  else {
    folder = mkdtempSync(join(tmpdir(), 'speed-')); mkdirSync(`${folder}/profile`); writeFileSync(`${folder}/profile/user.js`, ['media.volume_scale", "0.0"', 'webgl.force-enabled", true', 'privacy.reduceTimerPrecision", false', 'browser.shell.checkDefaultBrowser", false', 'datareporting.policy.dataSubmissionEnabled", false', 'browser.tabs.unloadOnLowMemory", false', 'dom.min_background_timeout_value", 4'].map(x => `user_pref("${x});`).join('\n'));
    const b = Bun.spawn([which === 'zen' ? ZEN : FIREFOX, '-headless', '-no-remote', '-profile', `${folder}/profile`, '-url', String(server.url)], { env: { ...process.env, TMPDIR: folder, PULSE_SERVER: `unix:${folder}/no-audio.sock`, MOZ_HEADLESS: '1', MOZ_HEADLESS_WIDTH: String(w), MOZ_HEADLESS_HEIGHT: String(h) }, stdout: 'ignore', stderr: 'ignore' });
    stop = async () => { if (b.exitCode === null) b.kill(); await b.exited; };
  }
  const r = await result.promise; if (r.error) throw new Error(r.error);
  if (r.live) console.log(r.live); console.log(`${r.browser} on ${r.card}, ${r.size}, ${r.textures} MB of pictures; menu after ${r.menu} ms, stage after ${r.load} ms`); for (const o of r.out) console.log(`  scale ${o.scale} at ${o.at} m: code ${o.code} (95 %: ${o.code95}) ms, with the card ${o.all} (95 %: ${o.all95}, worst ${o.worst}) ms, ${o.draws} draws, ${o.tris} M triangles${o.parts.length ? `\n    ${o.parts.reduce((a: number, x: any) => a + x[1], 0).toFixed(1)} ms on the card: ${o.parts.map((x: any) => `${x[0]} ${x[1].toFixed(2)}`).join(', ')}` : ''}`);
} catch (e) { console.error(String((e as Error).stack ?? e).slice(0, 2500)); process.exitCode = 1; } finally { clearTimeout(timer); await stop(); server.stop(true); if (folder) await discard(folder); }
