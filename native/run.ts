/**
 * The game in a window of its own, with its own line to the graphics card.
 *   bun native/run.ts [--live [--from http://127.0.0.1:5199]] [--framed] [--size 1600x900] [--screen 1] [--free] [--count]
 * It plays the finished game (dist/web) and builds it first when something has changed; --live takes it from a running dev server instead.
 * --framed: an ordinary window, otherwise the whole screen (F11 changes it). --screen: 0 is the first. --free: as many pictures as the card can draw, not only as many as the screen shows. --count: says every two seconds how many that are.
 * For looking for mistakes: --check (names every graphics call that the driver refuses; slow), --slow-menus (they come through memory, as where the driver cannot take them over), --hidden.
 * What it needs from outside (native/package.json) is fetched the first time.
 */
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { serve, upToDate } from '../tools/lan.ts';
import { keep } from '../tools/window.ts';

/** see main.ts */ const AGAIN = 75;
const HERE = import.meta.dir, ROOT = resolve(HERE, '..'), OUT = join(HERE, 'out');
/** where the engine lies, fetched if it is not there yet */
export async function engine(): Promise<string> {
  const at = join(HERE, 'node_modules/electron/dist', process.platform === 'win32' ? 'electron.exe' : 'electron'); if (existsSync(at)) return at; console.log('Fetching what the window needs. This happens once.');
  for (const job of [['bun', 'install'], ['bunx', 'install-electron']]) if (await Bun.spawn(job, { cwd: HERE, stdout: 'inherit', stderr: 'inherit' }).exited) throw new Error(`"${job.join(' ')}" did not work in ${HERE}`); return at;
}
export async function bundled(): Promise<string> {
  for (const [name, entry] of [['main', 'main.ts'], ['page', 'page.ts']] as const) { const made = await Bun.build({ entrypoints: [join(HERE, entry)], target: 'node', format: 'cjs', external: ['electron', 'koffi'], outdir: OUT, naming: `${name}.cjs` }); if (!made.success) throw new Error(made.logs.join('\n')); } return join(OUT, 'main.cjs');
}
/** starts it; what it says goes to `hear` */
export async function start(args: string[], hear: ((line: string) => void) | null = null, env: Record<string, string> = {}) {
  const flag = (n: string) => args.includes('--' + n), opt = (n: string, or = '') => { const i = args.indexOf('--' + n); return i < 0 ? or : args[i + 1]!; }, dir = resolve(ROOT, opt('dir', 'dist/web')); let from = opt('from', 'http://127.0.0.1:5199'), host: ReturnType<typeof serve> | null = null;
  if (!flag('live')) { if (!upToDate(ROOT, dir)) throw new Error('the game could not be built'); host = serve({ port: Number(opt('port', '5202')), dir, hostname: '127.0.0.1', own: true }); from = `http://127.0.0.1:${opt('port', '5202')}`; }
  const [program, main] = [await engine(), await bundled()], size = /^(\d+)x(\d+)$/.exec(opt('size'));
  const wish = { from, home: resolve(opt('profile', join(keep(), 'native'))), framed: flag('framed') || !!size, size: size ? [Number(size[1]), Number(size[2])] : null, free: flag('free'), count: flag('count'), check: flag('check'), slow: flag('slow-menus'), hidden: flag('hidden'), screen: Number(opt('screen', '0')), query: opt('query') };
  const begin = () => {
    const child = Bun.spawn([program, ...(process.platform === 'linux' ? ['--ozone-platform=x11'] : []) /* Wayland gives nobody the number of a window */, main], { stdout: hear ? 'pipe' : 'inherit', stderr: process.env.FOC_TALK ? 'inherit' : 'ignore', env: { ...process.env, ELECTRON_RUN_AS_NODE: undefined, FOC_NATIVE: JSON.stringify(wish), ...env } });
    if (hear) void (async () => { let rest = ''; for await (const part of child.stdout as ReadableStream<Uint8Array>) { const lines = (rest + new TextDecoder().decode(part)).split(/\r?\n/); rest = lines.pop()!; lines.filter(Boolean).forEach(hear); } })();
    return child.exited;
  };
  return { over: (async () => { let code = await begin(); if (code === AGAIN) code = await begin(); host?.stop(); return code; })() };
}
if (import.meta.main) process.exit(await (await start(process.argv.slice(2))).over);
