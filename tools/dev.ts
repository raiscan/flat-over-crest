import { statSync, readdirSync } from 'node:fs';
import { join, normalize } from 'node:path';
import { bundle, gameScripts, workerScript, ROOT } from './bundle.ts';
import { buildOf, stamped } from './stamp.ts';

const port = Number(process.argv[process.argv.indexOf('--port') + 1]) || 5199;

/** newest change anywhere in src, so that nothing is rebuilt needlessly */
function stamp(dir = join(ROOT, 'src')): number {
  let newest = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    newest = Math.max(newest, e.isDirectory() ? stamp(p) : statSync(p).mtimeMs);
  }
  return newest;
}
const cache = new Map<string, { stamp: number; code: Promise<string> }>();
function cached(key: string, make: () => Promise<string>) {
  const now = stamp(), hit = cache.get(key);
  if (hit && hit.stamp === now) return hit.code;
  const code = make(); cache.set(key, { stamp: now, code }); code.catch(() => cache.delete(key));
  return code;
}
let pair: { stamp: number; scripts: ReturnType<typeof gameScripts> } | undefined;
async function game() {
  const now = stamp();
  if (pair?.stamp !== now) pair = { stamp: now, scripts: gameScripts('src/main.ts') };
  return pair.scripts;
}
const js = (code: string) => new Response(code, { headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store' } });

const server = Bun.serve({
  port, hostname: '127.0.0.1', idleTimeout: 120,
  async fetch(request) {
    const path = decodeURIComponent(new URL(request.url).pathname);
    try {
      if (path === '/app.js') return js((await game()).app);
      if (path === '/opening.js') return js((await game()).opening);
      if (path === '/workers.js') return js(await cached('workers', () => workerScript()));
      if (path.startsWith('/part/')) return js(await cached(path, () => bundle(normalize(path.slice(6)))));
      if (path === '/') { const build = buildOf(ROOT); return new Response(stamped(await Bun.file(join(ROOT, 'src/index.html')).text(), build && { ...build, change: build.change || 'live' }), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } }); }
      const file = Bun.file(join(ROOT, normalize(path)));
      if (await file.exists()) return new Response(file, { headers: { 'cache-control': path.startsWith('/assets/') ? 'max-age=60' : 'no-store' } });
    } catch (problem) {
      const text = String((problem as Error)?.message ?? problem); console.error(text);
      return new Response(`document.body.innerText=${JSON.stringify(text)};console.error(${JSON.stringify(text)})`, { status: path.endsWith('.js') || path.startsWith('/part/') ? 200 : 500, headers: { 'content-type': 'text/javascript' } });
    }
    return new Response('not found', { status: 404 });
  },
});
console.log(`http://127.0.0.1:${server.port}`);
