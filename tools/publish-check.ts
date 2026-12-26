/**
 * Plays the finished builds the way people get them:  bun tools/publish-check.ts web|offline [--shot file.png]
 *   web      dist/web behind a small server that sends the same strict security headers as a hosted page, inside a sandboxed frame of another origin
 *   offline  dist/offline opened straight from the folder (file://)
 * Starts a stage, lets the bot drive a few seconds, and fails on any error, missing file or blocked request.
 */
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './bundle.ts';
import { launch } from './browser.ts';
const what = process.argv[2] ?? 'web', shot = process.argv[process.argv.indexOf('--shot') + 1], stage = process.argv.includes('--stage') ? process.argv[process.argv.indexOf('--stage') + 1] : 'glen-1', trouble: string[] = [];
let url = String(pathToFileURL(join(ROOT, 'dist/offline/Flat Over Crest/Flat Over Crest.html'))), servers: { stop(now: boolean): unknown }[] = [], sent = 0, count = 0;
if (what === 'web') {
  const csp = "default-src 'none'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; worker-src 'self' blob:; child-src blob:";
  const files = Bun.serve({ hostname: '127.0.0.1', port: 0, async fetch(q) { const p = decodeURIComponent(new URL(q.url).pathname), f = Bun.file(join(ROOT, 'dist/web', p === '/' ? 'index.html' : p)); if (!await f.exists()) { trouble.push('missing: ' + p); return new Response('', { status: 404 }); } sent += f.size; count++; return new Response(f, { headers: { 'content-security-policy': csp } }); } });
  const outer = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: () => new Response(`<!doctype html><title>host</title><style>body{margin:0}iframe{border:0;width:100vw;height:100vh;display:block}</style><iframe sandbox="allow-scripts allow-same-origin allow-forms allow-pointer-lock" allow="fullscreen; autoplay; gamepad" src="http://localhost:${files.port}/"></iframe>`, { headers: { 'content-type': 'text/html' } }) });
  servers = [files, outer]; url = String(outer.url);
}
const browser = await launch(what === 'offline' ? [] : ['--disable-web-security=0']);
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } }); await page.addInitScript(() => { navigator.getGamepads = () => []; try { localStorage.setItem('foc.v1.settings', JSON.stringify({ volumes: { master: 0, engine: 0, effects: 0, voice: 0, music: 0 } })); } catch { /* not allowed here */ } });
  page.on('pageerror', e => trouble.push('error: ' + String(e.stack ?? e).slice(0, 600))); page.on('requestfailed', r => { const why = r.failure()?.errorText; /* the game breaks off what it fetches in advance when something is needed at once, and gets it later: src/shared/files.ts */ if (why !== 'net::ERR_ABORTED') trouble.push(`failed: ${r.url().slice(0, 160)} ${why}`); });
  page.on('console', m => { const t = m.text(); if (m.type() === 'error' || /security policy|GL_INVALID/i.test(t)) if (!/GPU stall|GroupMarkerNotSet/.test(t)) trouble.push(`${m.type()}: ${t.slice(0, 300)}`); });
  const t0 = Date.now(); await page.goto(url); const frame = what === 'web' ? (await (await page.waitForSelector('iframe')).contentFrame())! : page.mainFrame();
  await frame.waitForFunction(() => (window as any).game?.state.ready, null, { timeout: 60000 }); const menu = Date.now() - t0, first = sent;
  await frame.evaluate(async id => { const g = (window as any).game; await g.start(id); }, stage); await frame.waitForFunction(() => { const s = (window as any).game.state; return s.ready && s.screen === 'drive'; }, null, { timeout: 60000 });
  const start = await frame.evaluate(() => { const g = (window as any).game; g.drive('bot'); g.skipCountdown(); g.skipCountdown(); return g.state.car.s as number; }); await page.waitForTimeout(6000);
  const end = await frame.evaluate(() => ({ s: (window as any).game.state.car.s as number, error: (window as any).game.state.error, fps: Math.round((window as any).game.world.stats.fps) })); if (shot && process.argv.includes('--shot')) await page.screenshot({ path: shot });
  if (end.error) trouble.push('game: ' + end.error); if (end.s - start < 30) trouble.push(`the car only got from ${start.toFixed(0)} m to ${end.s.toFixed(0)} m`);
  console.log(`${what}: menu after ${(menu / 1000).toFixed(1)} s${what === 'web' ? ` (${count} files, ${(first / 1e6).toFixed(0)} MB, ${(sent / 1e6).toFixed(0)} MB in all)` : ''}, drove from ${start.toFixed(0)} m to ${end.s.toFixed(0)} m in 6 s at ${end.fps} pictures a second`);
} catch (e) { trouble.push(String((e as Error).stack ?? e).slice(0, 700)); } finally { await browser.close(); servers.forEach(s => s.stop(true)); }
for (const t of [...new Set(trouble)].slice(0, 20)) console.error(t); if (trouble.length) process.exitCode = 1; else console.log('no errors, nothing missing, nothing blocked');
