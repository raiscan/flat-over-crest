/**
 * How long until one can drive? The finished web build (dist/web) behind a slow line:
 *   bun tools/load.ts [--lines 100/20,30/40,10/60] [--runs 1] [--visits 2] [--stage jarvi-1] [--hurry] [--files] [--profile] [--keep none|check] [--windows ws-port] [--dir dist/web] [--json file]
 * The server behaves like the hosted page: HTTP/2, a sandboxed frame from another origin, the same strict headers, text (and so the packs) compressed. It lets through so many Mbit/s over all requests
 * together (workers too) and answers each one after so many ms. `--keep none` (the default) forbids the browser to keep anything, `check` lets it ask whether a file has changed.
 * Moments, in seconds from opening the page: title = it can be clicked (and is, at once), car = the player's own car stands in the garage, scenery = the landscape behind the menu is there, drive = from choosing `--stage` to its start line.
 * `--hurry`: the stage is chosen one second after the car appeared, whatever is still on its way.
 * The shader cache is empty on a first visit and filled on a second. Every run has a browser of its own; with --windows it is one that listens on that port, started with an empty profile.
 */
import { createHash, X509Certificate } from 'node:crypto';
import { mkdtempSync, readFileSync } from 'node:fs';
import http2 from 'node:http2';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { chromium, type Page } from 'playwright-core';
import { CARD, CHROMIUM, discard } from './browser.ts';
import { ROOT } from './bundle.ts';

const args = process.argv.slice(2), has = (n: string) => args.includes('--' + n), opt = (n: string, d: string) => has(n) ? args[args.indexOf('--' + n) + 1] : d;
const lines = opt('lines', '100/20,30/40,10/60').split(',').map(l => l.split('/').map(Number)), runs = Number(opt('runs', '1')), visits = Number(opt('visits', '2')), stage = opt('stage', 'jarvi-1'), windows = opt('windows', ''), dir = join(ROOT, opt('dir', 'dist/web'));
const folder = mkdtempSync(join(tmpdir(), 'load-')), median = (a: number[]) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : NaN; };

// ---- the line: one bucket for everybody, handed out in turns
interface Load { path: string; asked: number; from: number; to: number; size: number; status: number }
let log: Load[] = [], rate = 0, wait = 0, credit = 0, last = performance.now(); const waiting: { stream: http2.ServerHttp2Stream; data: Uint8Array; at: number; item: Load; full: boolean }[] = [];
const pump = setInterval(() => {
  const now = performance.now(); credit = Math.min(credit + rate * (now - last), rate * 8); last = now; let idle = 0;
  while (credit > 0 && waiting.length && idle < waiting.length) {
    const w = waiting.shift()!; if (w.stream.destroyed) continue; if (w.full) { waiting.push(w); idle++; continue; } idle = 0;
    const part = w.data.subarray(w.at, w.at + 8192); w.item.from ||= Date.now(); credit -= part.length; w.at += part.length; w.item.size = w.at;
    if (w.at >= w.data.length) { w.item.to = Date.now(); w.stream.end(part); } else { if (!w.stream.write(part)) { w.full = true; w.stream.once('drain', () => { w.full = false; }); } waiting.push(w); }
  }
}, 2);
const csp = "default-src 'none'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; worker-src 'self' blob:; child-src blob:";
const kinds: Record<string, string> = { html: 'text/html; charset=utf-8', js: 'text/javascript', json: 'application/json', txt: 'text/plain', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', mp3: 'audio/mpeg', webm: 'audio/webm' }, files = new Map<string, { data: Uint8Array; packed: boolean }>();
await Promise.all([...new Bun.Glob('**/*').scanSync(dir)].map(async f => { const raw = readFileSync(join(dir, f)), packed = /\.(json|js|html|txt)$/.test(f); files.set('/' + f.replaceAll('\\', '/'), { data: packed ? await promisify(gzip)(raw, { level: 6 }) : raw, packed }); })); // before the clock starts
Bun.spawnSync([process.platform === 'win32' && !Bun.which('openssl') ? `${process.env.ProgramFiles}/Git/usr/bin/openssl.exe` : 'openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost', '-keyout', `${folder}/key.pem`, '-out', `${folder}/cert.pem`]);
const spki = createHash('sha256').update(new X509Certificate(readFileSync(`${folder}/cert.pem`)).publicKey.export({ type: 'spki', format: 'der' })).digest('base64');
const host = http2.createSecureServer({ key: await Bun.file(`${folder}/key.pem`).text(), cert: await Bun.file(`${folder}/cert.pem`).text() });
host.on('stream', async (stream: http2.ServerHttp2Stream, headers) => {
  const path = decodeURIComponent(String(headers[':path']).split('?')[0]).replace(/^\/$/, '/index.html'), item: Load = { path: path.slice(1), asked: Date.now(), from: 0, to: 0, size: 0, status: 200 }; stream.on('error', () => {}); log.push(item);
  const file = files.get(path), data = file?.data;
  await new Promise(r => setTimeout(r, wait)); if (stream.destroyed) return; const tag = data ? `"${Bun.hash(data).toString(16)}"` : '';
  if (!data) { item.status = 404; item.to = Date.now(); stream.respond({ ':status': 404 }); stream.end(); return; } const keep = opt('keep', 'none') === 'none' ? { 'cache-control': 'no-store' } : { 'cache-control': 'no-cache', etag: tag };
  if (headers['if-none-match'] === tag && tag) { item.status = 304; item.to = Date.now(); stream.respond({ ':status': 304, ...keep }); stream.end(); return; }
  stream.respond({ ':status': 200, 'content-type': kinds[path.split('.').pop()!] ?? 'application/octet-stream', 'content-length': data.length, ...(file!.packed ? { 'content-encoding': 'gzip' } : {}), 'content-security-policy': csp, ...keep }); waiting.push({ stream, data, at: 0, item, full: false });
});
await new Promise<void>(r => host.listen(0, '127.0.0.1', r)); const port = (host.address() as { port: number }).port;
const outer = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: () => new Response(`<!doctype html><title>host</title><style>body{margin:0}iframe{border:0;width:100vw;height:100vh;display:block}</style><iframe sandbox="allow-scripts allow-same-origin allow-forms allow-pointer-lock" allow="fullscreen; autoplay; gamepad" src="https://localhost:${port}/"></iframe>`, { headers: { 'content-type': 'text/html' } }) });

// ---- the stopwatch inside the page
const watch = (plan: { stage: string; hurry: boolean }) => {
  navigator.getGamepads = () => []; if (window.top === window) return; try { localStorage.setItem('foc.v1.settings', JSON.stringify({ quality: 'high', asked: true, volumes: { master: 0, engine: 0, effects: 0, voice: 0, music: 0 } })); } catch { /* not allowed here */ }
  const at: Record<string, number> = {}, work: Record<string, number> = {}, spans: Record<string, [number, number][]> = {}, blocked: [number, number][] = [], now = () => performance.now(), L = (window as any).__load = { at, work, spans, blocked, start: performance.timeOrigin, error: '', refused: false };
  const add = (k: string, ms: number) => { work[k] = (work[k] ?? 0) + ms; }, span = (k: string, a: number, b: number) => { (spans[k] ??= []).push([a, b]); };
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) blocked.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true }); } catch { /* not in this browser */ }
  const timed = (o: any, name: string, k: string) => { const f = o[name]; o[name] = function (...a: any[]) { const t = now(); try { return f.apply(this, a); } finally { add(k, now() - t); } }; };
  const GL = WebGL2RenderingContext.prototype; for (const n of ['texSubImage2D', 'texSubImage3D', 'texStorage2D', 'texStorage3D', 'generateMipmap', 'bufferData']) timed(GL, n, 'uploading'); for (const n of ['compileShader', 'linkProgram', 'getProgramParameter', 'getShaderParameter', 'getActiveUniform', 'getUniformLocation', 'useProgram']) timed(GL, n, 'shaders (page)'); timed(GL, 'readPixels', 'reading back'); timed(JSON, 'parse', 'JSON');
  const link = GL.linkProgram, ask = GL.getProgramParameter, begun = new Map<WebGLProgram, number>(); let gl: WebGL2RenderingContext | null = null; GL.linkProgram = function (p) { gl = this; begun.set(p, now()); link.call(this, p); }; const done = (p: WebGLProgram) => { span('compiling', begun.get(p)!, now()); begun.delete(p); }; GL.getProgramParameter = function (p, k) { const r = ask.call(this, p, k); if (r && begun.has(p) && (k === 0x91B1 || k === this.LINK_STATUS)) done(p); return r; };
  setInterval(() => { for (const p of begun.keys()) if (ask.call(gl!, p, 0x91B1)) done(p); }, 50);
  const bitmap = window.createImageBitmap; (window as any).createImageBitmap = async (...a: any[]) => { const t = now(); try { return await (bitmap as any)(...a); } finally { span('decoding', t, now()); } };
  const said = console.error.bind(console); console.error = (...a) => { L.error ||= a.map(String).join(' ').slice(0, 300); said(...a); }; window.addEventListener('error', e => { L.error ||= e.message; });
  const mark = (k: string) => { at[k] ??= now(); }, game = () => (window as any).game, race = () => { at.go = now(); void game().start(plan.stage); };
  const timer = setInterval(() => {
    const s = game()?.state; if (!s) return; if (s.error) L.error ||= s.error;
    if (!at.title && s.screen === 'title' && !document.querySelector('#boot-title') && document.querySelector('.foc-title.is-in')) { mark('title'); setTimeout(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter' })), 0); setTimeout(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Enter', key: 'Enter' })), 60); }
    if (!at.car && document.querySelector('.foc-backdrop.away')) { mark('car'); if (plan.hurry) setTimeout(race, 1000); }
    if (!at.full && at.car && (game().world?.car?.model?.fine ?? true)) mark('full'); if (!at.scenery && !at.go && s.ready) { mark('scenery'); (window as any).requestIdleCallback?.(() => {}); if (!plan.hurry) setTimeout(race, 1500); }
    if (at.go && !at.line && now() - at.go > 2000 && s.screen === 'menu') { L.error ||= 'the stage was refused'; L.refused = true; clearInterval(timer); }
    if (at.go && !at.line && s.ready && s.screen === 'drive' && s.stage?.id === plan.stage && s.phase !== 'menu') { mark('line'); clearInterval(timer); }
  }, 5);
};

type Result = Record<string, number>; interface Found { line: string; visit: number; r: Result; notes: string[] }
const union = (list: [number, number][], to: number, from = 0) => { let sum = 0, end = from; for (const [a, b] of [...list].sort((x, y) => x[0] - y[0])) { const s = Math.max(a, end), e = Math.min(b, to); if (e > s) { sum += e - s; end = e; } } return sum; };
async function visit(page: Page, visitNo: number): Promise<{ r: Result; notes: string[] }> {
  log = []; await page.addInitScript(watch, { stage, hurry: has('hurry') }); const cdp = has('profile') ? await page.context().newCDPSession(page) : null;
  await page.goto(String(outer.url)); const frame = (await (await page.waitForSelector('iframe')).contentFrame())!; let prof: any = null;
  if (cdp) { prof = await page.context().newCDPSession(frame as any).catch(() => cdp); await prof.send('Profiler.enable'); await prof.send('Profiler.setSamplingInterval', { interval: 500 }); await prof.send('Profiler.start'); }
  try { await frame.waitForFunction(() => (window as any).__load?.at.line || (window as any).__load?.refused || (window as any).game?.state.error, null, { timeout: 280000, polling: 100 }); } catch (e) { console.error(String(e).slice(0, 200)); }
  const L = await frame.evaluate(() => (window as any).__load) as { at: Record<string, number>; work: Record<string, number>; spans: Record<string, [number, number][]>; blocked: [number, number][]; start: number; error: string }, { at } = L, r: Result = {}, notes: string[] = [], good = log.filter(x => x.status === 200);
  if (L.error) notes.push('error: ' + L.error); const sum = (to: number, from = 0) => good.filter(x => x.asked - L.start <= to && x.asked - L.start >= from), mb = (l: Load[], to = Infinity) => l.reduce((a, x) => a + (x.to && x.to - L.start <= to ? x.size : 0), 0) / 1e6;
  for (const k of ['title', 'car', 'full', 'scenery']) r[k] = at[k] / 1000; r.drive = (at.line - at.go) / 1000; for (const k of ['title', 'car', 'scenery']) if (at[k]) { r['MB ' + k] = mb(good, at[k]); r['files ' + k] = good.filter(x => x.to && x.to - L.start <= at[k]).length; r['worst block ' + k] = Math.max(0, ...L.blocked.filter(b => b[0] < at[k]).map(b => b[1])) / 1000; r['blocked ' + k] = L.blocked.filter(b => b[0] < at[k]).reduce((a, b) => a + b[1], 0) / 1000; }
  const card = await frame.evaluate(() => (window as any).game?.world?.r?.g?.textureBytes / 1e6); r.card = card; notes.push(`pictures of the game on the graphics card: ${card.toFixed(0)} MB`);
  r['MB drive'] = mb(sum(at.line, at.go)); r['MB all'] = mb(good); const busy = good.filter(x => x.from && x.to).map((x): [number, number] => [x.from - L.start, x.to - L.start]);
  for (const [k, a, b] of [['car', 0, at.car], ['scenery', 0, at.scenery], ['drive', at.go, at.line]] as const) if (b) notes.push(`${k.padEnd(8)} of ${((b - a) / 1000).toFixed(1)} s: line busy ${(union(busy, b, a) / 1000).toFixed(1)}` + Object.entries(L.spans).map(([n, s]) => `, ${n} ${(union(s, b, a) / 1000).toFixed(1)}`).join('') + `, page blocked ${(L.blocked.filter(x => x[0] >= a && x[0] < b).reduce((s, x) => s + x[1], 0) / 1000).toFixed(1)} (worst ${(Math.max(0, ...L.blocked.filter(x => x[0] >= a && x[0] < b).map(x => x[1])) / 1000).toFixed(2)})`);
  notes.push('in the page, whole run: ' + Object.entries(L.work).map(([k, v]) => `${k} ${(v / 1000).toFixed(2)}`).join(', '));
  if (has('files')) for (const [k, a, b] of [['title', 0, at.title], ['car', at.title, at.car], ['scenery', at.car, at.scenery], ['drive', at.go, at.line]] as const) if (b) notes.push(`before ${k}: ` + good.filter(x => x.to - L.start > a && x.to - L.start <= b).sort((x, y) => y.size - x.size).slice(0, 14).map(x => `${x.path.replace('assets/', '')} ${(x.size / 1e6).toFixed(2)}`).join(', '));
  if (prof) { const { profile } = await prof.send('Profiler.stop'); await Bun.write(join(ROOT, `shots/load-${visitNo}.cpuprofile`), JSON.stringify(profile)); notes.push(...hot(profile, (at.car ?? 0), L.start)); }
  return { r, notes };
}
/** the functions the page itself spent its time in */
function hot(p: any, _car: number, _start: number): string[] { const self = new Map<string, number>(), by = new Map(p.nodes.map((n: any) => [n.id, n])); p.samples.forEach((id: number, i: number) => { const n: any = by.get(id), f = n.callFrame, k = `${f.functionName || '(nameless)'} ${f.url.split('/').pop()}:${f.lineNumber + 1}`; self.set(k, (self.get(k) ?? 0) + p.timeDeltas[i] / 1000); }); return [...self].sort((a, b) => b[1] - a[1]).slice(0, 28).map(([k, v]) => `  ${v.toFixed(0).padStart(6)} ms ${k}`); }

const found: Found[] = []; const flags = [`--ignore-certificate-errors-spki-list=${spki}`];
try {
  for (const [mbit, ms] of lines) for (let run = 0; run < runs; run++) {
    rate = mbit * 1e6 / 8 / 1000; wait = ms; const cache = mkdtempSync(join(folder, 'cache-')); process.env.MESA_SHADER_CACHE_DIR = cache;
    for (let v = 1; v <= visits; v++) {
      // the second visit: a new browser over the same folder, as on the next day
      const context = windows ? (await chromium.connectOverCDP('http://127.0.0.1:' + windows)).contexts()[0] // its own one: what a page keeps is still there on the second visit
        : await chromium.launchPersistentContext(join(cache, 'profile'), { executablePath: CHROMIUM, headless: true, viewport: { width: 1600, height: 900 }, args: [...CARD, '--ignore-gpu-blocklist', '--no-sandbox', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-gpu-watchdog', ...flags] });
      const page = await context.newPage(); if (windows) { await page.setViewportSize({ width: 1600, height: 900 }); await (await context.newCDPSession(page)).send('Security.setIgnoreCertificateErrors', { ignore: true }); }
      try { const { r, notes } = await visit(page, v); found.push({ line: `${mbit}/${ms}`, visit: v, r, notes }); if (has('json')) await Bun.write(opt('json', ''), JSON.stringify(found, null, 1)); console.log(`${mbit} Mbit/s ${ms} ms, visit ${v}: ` + ['title', 'car', 'full', 'scenery', 'drive'].map(k => `${k} ${r[k]?.toFixed(1)}`).join('  ') + `  | MB ${['car', 'scenery', 'drive', 'all'].map(k => `${k} ${r['MB ' + k]?.toFixed(1)}`).join(', ')}`); for (const n of notes) console.log('    ' + n); await page.waitForTimeout(400); }
      finally { await (windows ? page : context).close(); waiting.length = 0; }
    }
  }
  console.log('\n| line | visit | title | car | scenery | drive | MB to car | MB to scenery | MB drive | worst block |\n|---|---|---|---|---|---|---|---|---|---|');
  for (const [mbit, ms] of lines) for (let v = 1; v <= visits; v++) { const all = found.filter(f => f.line === `${mbit}/${ms}` && f.visit === v).map(f => f.r), m = (k: string, d = 1) => { const x = median(all.map(r => r[k])); return Number.isFinite(x) ? x.toFixed(d) : '-'; }; console.log(`| ${mbit}/${ms} | ${v} | ${m('title')} | ${m('car')} | ${m('scenery')} | ${m('drive')} | ${m('MB car')} | ${m('MB scenery')} | ${m('MB drive')} | ${m('worst block scenery', 2)} |`); }
} finally { clearInterval(pump); outer.stop(true); host.close(); await discard(folder); }
process.exit(0);
