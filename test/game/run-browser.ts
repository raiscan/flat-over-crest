import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { CARD, CHROMIUM, FIREFOX } from '../../tools/browser.ts';
import { bundle } from '../../tools/bundle.ts';

const browserName = Bun.argv[2] ?? 'chromium';
const pictures = Bun.argv.includes('--pictures');
const scratch = process.env.RALLY_GAME_TMP;
if (!scratch || !['chromium', 'firefox'].includes(browserName)) throw new Error('Supply chromium or firefox and a RALLY_GAME_TMP runtime directory');
const source = await bundle('test/game/browser.ts', { sourcemap: true });
const page = await Bun.file('src/index.html').text();
const out = 'shots/game';
if (pictures || Bun.argv.includes('--profile')) await mkdir(out, { recursive: true });
const result = Promise.withResolvers<{ ok: boolean }>();
const server = Bun.serve({
  hostname: '127.0.0.1', port: 0, idleTimeout: 120,
  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === '/favicon.ico') return new Response(null, { status: 204 });
    if (path === '/') return new Response(page, { headers: { 'content-type': 'text/html' } });
    if (path === '/app.js') return new Response(source, { headers: { 'content-type': 'text/javascript' } });
    if (path === '/result') { result.resolve(await request.json()); return new Response(); }
    if (path === '/progress') { console.error(await request.text()); return new Response(); }
    if (pictures && /^\/capture\/[a-z-]+$/.test(path)) {
      await Bun.write(join(out, path.split('/').at(-1) + '.png'), await request.arrayBuffer());
      return new Response();
    }
    return fetch(new URL(path, 'http://127.0.0.1:5199'));
  },
});

const env = { ...process.env, TMPDIR: scratch, PULSE_SERVER: 'unix:' + scratch + '/no-audio.sock' };
let stop = async () => {};
let profileDone: (() => Promise<void>) | undefined;
const timer = setTimeout(() => result.reject(new Error('Timed out waiting for the browser')), 240_000);
try {
  const url = String(server.url) + (pictures ? '?pictures' : '');
  if (browserName === 'chromium') {
    const browser = await chromium.launch({
      headless: true, executablePath: CHROMIUM, env,
      args: [...CARD, '--ignore-gpu-blocklist', '--disable-gpu-watchdog',
        '--no-sandbox', '--mute-audio', '--disable-dev-shm-usage', '--enable-precise-memory-info'],
    });
    stop = () => browser.close();
    const tab = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const cdp = await tab.context().newCDPSession(tab);
    await tab.exposeFunction('testCollect', () => cdp.send('HeapProfiler.collectGarbage'));
    if (Bun.argv.includes('--profile')) {
      await cdp.send('Profiler.enable');
      await cdp.send('Profiler.start');
      profileDone = async () => {
        const { profile } = await cdp.send('Profiler.stop');
        await Bun.write(join(out, 'cpu-profile.json'), JSON.stringify(profile));
        const top = profile.nodes.filter(n => n.hitCount).sort((a, b) => b.hitCount! - a.hitCount!).slice(0, 30);
        console.log('CPU profile', top.map(n => [n.callFrame.functionName, n.callFrame.lineNumber, n.hitCount]));
      };
    }
    tab.on('response', response => { if (response.status() >= 400 && !response.url().endsWith('favicon.ico')) console.error(response.status(), new URL(response.url()).pathname); });
    tab.on('pageerror', error => console.error(error));
    tab.on('console', message => { if (message.type() === 'error') console.error(message.text()); });
    await tab.goto(url);
  } else {
    const profile = join(scratch, 'firefox-game');
    await mkdir(profile);
    await writeFile(join(profile, 'user.js'), [
      'user_pref("media.volume_scale", "0.0");', 'user_pref("webgl.force-enabled", true);',
      'user_pref("privacy.reduceTimerPrecision", false);',
      'user_pref("browser.shell.checkDefaultBrowser", false);', 'user_pref("datareporting.policy.dataSubmissionEnabled", false);',
    ].join('\n'));
    const browser = Bun.spawn([FIREFOX, '-headless', '-no-remote', '-profile', profile, '--mute-audio', '-url', url],
      { env: { ...env, MOZ_HEADLESS: '1', MOZ_HEADLESS_WIDTH: '1280', MOZ_HEADLESS_HEIGHT: '720' }, stdout: 'ignore', stderr: 'inherit' });
    stop = async () => { if (browser.exitCode === null) browser.kill(); await browser.exited; };
  }
  const report = await result.promise;
  console.log(browserName, JSON.stringify(report));
  if (profileDone) await profileDone();
  if (!report.ok) process.exitCode = 1;
} finally {
  clearTimeout(timer);
  await stop();
  server.stop(true);
}
