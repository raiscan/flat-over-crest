/**
 * The real game photographed inside Zen or Firefox (no window, no sound): what people see there, not what Chromium makes of it.
 *   bun tools/foxshot.ts --browser zen|firefox --out shots/zen --stages glen-1,fjell-2 --at 0.3,0.6 [--cam chase,cockpit] [--car vesper] [--size 2560x1440] [--scale 0.8] [--port 5199] [--limit 120]
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const which = opt('browser', 'zen'), out = opt('out', 'shots/zen'), [w, h] = opt('size', '2560x1440').split('x').map(Number), port = opt('port', '5199');
const plan = { stages: opt('stages', 'glen-1,jarvi-1,fjell-2,col-2,terra-2').split(','), ats: opt('at', '0.35').split(',').map(Number), cams: opt('cam', 'chase').split(','), warm: Number(opt('warm', '3')), settings: { car: opt('car', 'vesper'), rayTracing: true, asked: true, renderScale: Number(opt('scale', '0.8')), volumes: { master: 0, engine: 0, effects: 0, voice: 0, music: 0 }, ...JSON.parse(opt('set', '{}')) }, w, h };
const probe = (plan: any) => {
  navigator.getGamepads = () => []; const real = window.requestAnimationFrame.bind(window), queue: FrameRequestCallback[] = []; let hold = false, now = 0; const said: string[] = [];
  window.requestAnimationFrame = cb => hold ? queue.push(cb) : real(t => { now = t; if (hold) queue.push(cb); else cb(t); }); Document.prototype.hasFocus = () => true;
  for (const k of ['error', 'warn'] as const) { const f = console[k].bind(console); console[k] = (...a: unknown[]) => { said.push(k + ': ' + a.map(String).join(' ').slice(0, 300)); f(...a); }; } window.addEventListener('error', e => said.push('error: ' + e.message));
  localStorage.setItem('foc.v1.settings', JSON.stringify(plan.settings));
  const wait = async (f: () => unknown) => { while (!f()) await new Promise(r => setTimeout(r, 30)); }, breathe = () => new Promise<void>(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
  const step = (ms: number) => { now += ms; for (const cb of queue.splice(0)) cb(now); };
  const run = async () => {
    await wait(() => (window as any).game?.state.ready); const g = (window as any).game;
    for (const id of plan.stages) {
      hold = false; for (const cb of queue.splice(0)) window.requestAnimationFrame(cb); await g.start(id); await wait(() => g.state.ready && g.state.screen === 'drive' && !g.state.error); g.world.resize(plan.w, plan.h); hold = true; await wait(() => queue.length);
      let n = 0; for (const at of plan.ats) for (const cam of plan.cams) {
        g.drive('bot'); g.skipCountdown(); g.skipCountdown(); g.teleport(at < 1 ? at * g.state.length : at); g.setCamera(cam); for (let i = 0; i < plan.warm * 60; i++) { step(1000 / 60); if (i % 8 === 7) await breathe(); } step(1000 / 60);
        const blob = await new Promise<Blob>(r => document.querySelector<HTMLCanvasElement>('#view')!.toBlob(b => r(b!), 'image/jpeg', 0.94)); await fetch(`/shot?name=${id}-${n++}`, { method: 'POST', body: blob });
      }
    }
    return { ok: true, said, agent: navigator.userAgent };
  };
  run().then(r => r, e => ({ error: String(e?.stack ?? e), said })).then(r => fetch('/result', { method: 'POST', body: JSON.stringify(r) }));
};
const result = Promise.withResolvers<any>(), files: string[] = []; mkdirSync(dirname(out), { recursive: true });
const server = Bun.serve({ hostname: '127.0.0.1', port: 0, idleTimeout: 120, async fetch(q) {
  const u = new URL(q.url), path = u.pathname; if (path === '/result') { result.resolve(await q.json()); return new Response(); }
  if (path === '/shot') { const f = `${out}-${u.searchParams.get('name')}.jpg`; await Bun.write(f, await q.arrayBuffer()); files.push(f); console.log(f); return new Response(); }
  const reply = await fetch(`http://127.0.0.1:${port}${path}`); if (path !== '/') return new Response(reply.body, { status: reply.status, headers: { 'content-type': reply.headers.get('content-type') ?? 'application/octet-stream' } });
  return new Response((await reply.text()).replace('<head>', `<head><script>(${probe})(${JSON.stringify(plan)})</script>`), { headers: { 'content-type': 'text/html' } });
} });
const timer = setTimeout(() => result.reject(new Error('no answer from the browser')), Number(opt('limit', '120')) * 1000), folder = mkdtempSync(join(tmpdir(), 'foxshot-')); let b: ReturnType<typeof Bun.spawn> | null = null;
try {
  mkdirSync(`${folder}/profile`); writeFileSync(`${folder}/profile/user.js`, ['media.volume_scale", "0.0"', 'webgl.force-enabled", true', 'browser.shell.checkDefaultBrowser", false', 'datareporting.policy.dataSubmissionEnabled", false', 'browser.tabs.unloadOnLowMemory", false', 'dom.min_background_timeout_value", 4'].map(x => `user_pref("${x});`).join('\n'));
  b = Bun.spawn([which === 'zen' ? '/opt/zen-browser-bin/zen-bin' : '/usr/bin/firefox', '-headless', '-no-remote', '-profile', `${folder}/profile`, '-url', String(server.url)], { env: { ...process.env, TMPDIR: folder, PULSE_SERVER: `unix:${folder}/no-audio.sock`, MOZ_HEADLESS: '1', MOZ_HEADLESS_WIDTH: String(w), MOZ_HEADLESS_HEIGHT: String(h) }, stdout: 'ignore', stderr: 'ignore' });
  const r = await result.promise; if (r.error) throw new Error(r.error); console.log(r.agent, r.said.length ? r.said.slice(0, 12) : 'no warnings');
  if (files.length > 1) { Bun.spawnSync(['magick', 'montage', ...files, '-tile', '2x', '-geometry', '1200x+4+4', '-background', '#222', `${out}.jpg`]); console.log(`${out}.jpg`); }
} catch (e) { console.error(String((e as Error).stack ?? e).slice(0, 2500)); process.exitCode = 1; } finally { clearTimeout(timer); if (b && b.exitCode === null) { b.kill(); await b.exited; } server.stop(true); rmSync(folder, { recursive: true, force: true }); }
