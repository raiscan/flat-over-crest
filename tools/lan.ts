/**
 * Two players at home: serves the finished game to every computer in the house and keeps the table they meet at.
 *   bun tools/lan.ts [--port 5200] [--dir dist/web] [--build] [--from http://127.0.0.1:5199]
 * It builds the game first when something has changed since the last time. --from takes the files from a running dev server instead.
 * Both players open the address it prints (on this computer http://127.0.0.1:5200 works as well), then "Two players".
 * Only the files of the game are served, only to computers at home, and only two players fit.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { join, normalize, resolve, sep } from 'node:path';
import type { ServerWebSocket } from 'bun';
import { proper } from '../src/net/proper.ts';
import { LEAD, TableHost, TAKEN, type Side } from '../src/net/table.ts';
import { POSE_BYTES } from '../src/net/wire.ts';
import { buildWords } from '../src/shared/build.ts';
import { MADE_OF, buildOf, stampOf } from './stamp.ts';

const TYPES: Record<string, string> = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', txt: 'text/plain; charset=utf-8', md: 'text/plain; charset=utf-8', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', mp3: 'audio/mpeg', woff2: 'font/woff2' };

/** this computer's addresses at home: the ones a router gives out, not those of virtual machines and private networks across the world */
export function addresses(): string[] {
  const list = Object.entries(networkInterfaces()).flatMap(([name, all]) => (all ?? []).filter(a => a.family === 'IPv4' && !a.internal).map(a => ({ name, address: a.address })));
  const home = list.filter(({ name, address }) => /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(address) && !/^(docker|br-|veth|virbr|vmnet|vbox|virtualbox|vmware|tailscale|wg|tun|tap|zt|zerotier|lxc|podman)/i.test(name));
  return (home.length ? home : list).map(a => a.address);
}

/** at home: this computer, and the addresses a router gives out. Private networks across the world (100.64 and up) are not, and some of them pass by the firewall */
export const near = (ip = ''): boolean => /^(::ffff:)?(127|10|192\.168|172\.(1[6-9]|2\d|3[01]))\.|^::1$/i.test(ip);

/** the page learns that there is a table here, and what to type on the other computer; or that it has a window of its own (window.ts) */
const seated = (html: string, port: number | undefined, own = false) => new Response(html.replace(/<head>/i, own ? '<head><meta name="foc-window" content="">' : `<head><meta name="foc-table" content="${addresses().map(a => `http://${a}:${port}`).join(' ')}">`), { headers: { 'content-type': TYPES.html, 'cache-control': 'no-store' } });

interface Guest { side: Side | -1 }
export function serve({ port = 5200, dir = 'dist/web', from = '', hostname = '0.0.0.0', lead = LEAD, own = false } = {}) {
  const root = resolve(dir), sockets: [ServerWebSocket<Guest> | null, ServerWebSocket<Guest> | null] = [null, null], now = () => performance.now();
  const host = new TableHost(now, (side, m) => { sockets[side]?.send(JSON.stringify(m)); }, lead);
  const clock = setInterval(() => host.tick(), 1000);
  const server = Bun.serve<Guest>({
    port, hostname, development: false, // or a mistake would be answered with a page full of our own source
    error() { return new Response('something went wrong', { status: 500 }); },
    async fetch(request, server) {
      if (!near(server.requestIP(request)?.address)) return new Response('only at home', { status: 403 });
      const url = new URL(request.url);
      if (url.pathname === '/table' && !own) {
        // only a page of this very server may sit down
        const from = request.headers.get('origin'); if (from && URL.parse(from)?.host !== request.headers.get('host')) return new Response('no', { status: 403 });
        return server.upgrade(request, { data: { side: -1 } }) ? undefined : new Response('this is where the players meet', { status: 426 });
      }
      if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('no', { status: 405 });
      let path: string; try { path = normalize(decodeURIComponent(url.pathname)); } catch { return new Response('no', { status: 400 }); }
      if (from) { // the live source; bun has unpacked what came, so its length and packing are no longer true
        const got = await fetch(from + url.pathname + url.search); if (got.ok && url.pathname === '/') return seated(await got.text(), server.port);
        return new Response(got.body, { status: got.status, headers: { 'content-type': got.headers.get('content-type') ?? 'application/octet-stream', 'cache-control': 'no-store' } });
      }
      const file = join(root, path === '/' || path === sep ? 'index.html' : path); if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) return new Response('not found', { status: 404 });
      const info = statSync(file), tag = `"${info.size.toString(36)}-${Math.round(info.mtimeMs).toString(36)}"`, headers: Record<string, string> = { 'content-type': TYPES[file.slice(file.lastIndexOf('.') + 1)] ?? 'application/octet-stream', 'cache-control': 'no-cache', etag: tag };
      if (file.endsWith(sep + 'index.html')) return seated(await Bun.file(file).text(), server.port, own);
      if (request.headers.get('if-none-match') === tag) return new Response(null, { status: 304, headers });
      return new Response(Bun.file(file), { headers });
    },
    websocket: {
      maxPayloadLength: 64 * 1024, idleTimeout: 30, perMessageDeflate: false,
      message(socket, data) {
        const side = socket.data.side;
        if (typeof data !== 'string') { if (side >= 0 && data.byteLength === POSE_BYTES) sockets[side ? 0 : 1]?.send(data); return; }
        let m: unknown; try { m = JSON.parse(data); } catch { return; }
        if (!proper(m)) return;
        if (m.t === 'hello') {
          if (side >= 0) return;
          const got = host.enter(m.key, m.entry); if (got < 0) { socket.send('{"t":"full"}'); socket.close(); return; }
          // the same browser again, before the old line was noticed to be dead
          const old = sockets[got as Side]; sockets[got as Side] = socket; socket.data.side = got as Side; if (old && old !== socket) { old.data.side = -1; old.close(TAKEN); }
          host.refresh();
        } else if (side === 0 || side === 1) {
          if (m.t === 'bye') { sockets[side] = null; socket.data.side = -1; host.leave(side); } else host.hear(side, m);
        }
      },
      close(socket) { const side = socket.data.side; if (side === 0 || side === 1) { sockets[side] = null; host.lost(side); } },
    },
  });
  return { server, host, stop() { clearInterval(clock); void server.stop(true); } };
}

/** when anything the game is made of was changed last */
const newest = (path: string): number => { const info = statSync(path); return info.isDirectory() ? Math.max(0, ...readdirSync(path).map(f => newest(join(path, f)))) : info.mtimeMs; };

/** whether the page was made from what lies here now: nothing is newer, and the menu would show the right code. Without git the age has to do */
function fresh(home: string, page: string): boolean {
  if (MADE_OF.some(p => existsSync(join(home, p)) && newest(join(home, p)) > statSync(page).mtimeMs)) return false;
  const now = buildOf(home); return !now || buildWords(stampOf(readFileSync(page, 'utf8'))) === buildWords(now);
}

/** puts the game together when what lies in `dir` was made from something else */
export function upToDate(home: string, dir: string, always = false): boolean {
  const page = join(dir, 'index.html'); if (!always && existsSync(page) && (dir !== join(home, 'dist/web') || fresh(home, page))) return true;
  console.log('One moment, the game is being put together ...');
  const code = Bun.spawnSync(['bun', join(home, 'tools/build.ts'), '--web'], { cwd: home, stdout: 'ignore', stderr: 'inherit' }).exitCode;
  if (!code || code === 3 /* more than a hosted page may hold, which is no matter for a window or a server of one's own */) return true; console.log('That did not work. The lines above say why.'); return false;
}

if (import.meta.main) {
  const word = (name: string, or: string) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : or; }, home = resolve(import.meta.dir, '..'), dir = resolve(home, word('dir', 'dist/web')), from = word('from', '').replace(/\/$/, ''), port = Number(word('port', '5200'));
  if (!from && !upToDate(home, dir, process.argv.includes('--build'))) process.exit(1);
  try { serve({ port, dir, from }); } catch (error) {
    console.log((error as { code?: string }).code === 'EADDRINUSE' ? `Port ${port} is taken. Most likely "Two players" is running already, in another window.` : String(error)); process.exit(1);
  }
  const [first, ...more] = addresses().map(a => `http://${a}:${port}`);
  console.log(`
  FLAT OVER CREST, TWO PLAYERS

  1. On this computer, open       http://127.0.0.1:${port}
  2. On the other computer, open  ${first ?? '(this computer is not connected to a network)'}${more.map(a => `\n                               or ${a}`).join('')}
  3. Both choose "Two players".

  Both computers have to be in the same home network. If the page does not open on the
  other one, the firewall of this computer has to let in port ${port} (TCP).
  Leave this window open while you play. Ctrl+C ends it.
`);
}
