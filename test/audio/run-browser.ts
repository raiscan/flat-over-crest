import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Subprocess } from 'bun';
import { chromium } from 'playwright-core';
import { CHROMIUM, FIREFOX } from '../../tools/browser.ts';
import { callsOf } from '../../tools/calls';
import type { CarId } from '../../src/contracts';
import { minute } from './audition';

const browser = Bun.argv[2] ?? 'chromium';
if (browser !== 'chromium' && browser !== 'firefox') throw new Error('Expected chromium or firefox');
const chrome = browser === 'chromium';
const engines = Bun.argv.includes('--engines');
/** --calls glen-1:vesper,some words:tarn   the first half minute of calls of these stages, fixed or random, in these cars */
const wanted = Bun.argv.includes('--calls') ? Bun.argv[Bun.argv.indexOf('--calls') + 1].split(',').map(one => one.split(':')) : [];
const scripts = (await callsOf(wanted.map(([stage]) => [stage]))).map((said, i) => ({ ...said, car: wanted[i][1] ?? 'vesper' }));
/** --audition bock,oni [--short] [--sampled]: see audition.ts. --garage bock,oni [--sampled]: revved on the spot. --drive bock,oni [--sampled]: a minute on a stage */
const solo = Math.max(...['--audition', '--garage', '--drive'].map(flag => Bun.argv.indexOf(flag)));
const query = solo > 0 ? `?${Bun.argv[solo].slice(2)}=${Bun.argv[solo + 1] ?? ''}${Bun.argv.includes('--short') ? '&short' : ''}${Bun.argv.includes('--sampled') ? '&sampled' : ''}` : scripts.length ? '?calls' : Bun.argv.includes('--voices') ? '?voices' : engines ? (chrome ? '?engines&export' : '?engines') : chrome ? '?demo' : '';
const profileRoot = process.env.RALLY_AUDIO_PROFILE;
if (!profileRoot) throw new Error('Set RALLY_AUDIO_PROFILE to this task’s runtime directory');
const captureDir = process.env.RALLY_AUDIO_CAPTURES ?? "cache/audio";
const index = `<!doctype html><meta charset="utf-8"><button>Enable sound</button><pre>Rendering</pre><script type="module" src="/test.js"></script>`;
const bundle = await Bun.build({
  entrypoints: ['test/audio/browser.ts'], target: 'browser', minify: true,
});
if (!bundle.success) throw new Error(String(bundle.logs));
const script = await bundle.outputs[0].text();
let resolve: (result: { ok: boolean } & Record<string, unknown>) => void;
const result = new Promise<{ ok: boolean } & Record<string, unknown>>(done => { resolve = done; });
const isolated = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};
const server = Bun.serve({
  hostname: '127.0.0.1', port: 0, maxRequestBodySize: 40_000_000, idleTimeout: 120, // a minute on a stage takes a while to drive
  async fetch(req) {
    const { pathname } = new URL(req.url);
    if (!chrome && (pathname === '/' || pathname === '/test.js' || pathname === '/result')) console.log('Firefox HTTP', pathname);
    if (pathname === '/progress' && req.method === 'POST') {
      console.log(browser, await req.text());
      return new Response();
    }
    if (pathname === '/') return new Response(index, { headers: { ...isolated, 'Content-Type': 'text/html' } });
    if (pathname === '/test.js') return new Response(script, { headers: { ...isolated, 'Content-Type': 'text/javascript' } });
    if (pathname === '/calls') return Response.json(scripts);
    if (/^\/drive\/[a-z]+$/.test(pathname)) return Response.json(await minute(pathname.split('/')[2] as CarId));
    if (pathname === '/result' && req.method === 'POST') {
      resolve(await req.json());
      return new Response();
    }
    if (/^\/capture\/(demo|world|(audition|garage|drive)-[a-z-]+|voice-[a-z]+-[a-z]+|calls-[a-z0-9-]+|engine-[a-z]+-(sampled|live))$/.test(pathname)) {
      if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
      await Bun.write(`${captureDir}/${pathname.split('/').at(-1)}.f32`, await req.arrayBuffer());
      return new Response();
    }
    if (/^\/assets\/audio\/[a-z0-9-]+\.(mp3|json)$/.test(pathname)) {
      return new Response(Bun.file(pathname.slice(1)), { headers: { 'Cross-Origin-Resource-Policy': 'same-origin' } });
    }
    return new Response('Not found', { status: 404 });
  },
});
let firefox: Subprocess | undefined;
const instances = new Set<{ close(): Promise<void> }>();
const deadline = setTimeout(() => resolve({ ok: false, reason: 'Browser timed out' }), 110_000);
try {
  if (chrome) {
    const browser = await chromium.launch({
      headless: true,
      executablePath: CHROMIUM,
      args: ['--mute-audio', '--disable-dev-shm-usage'],
      env: { ...process.env, TMPDIR: profileRoot, PULSE_SERVER: `unix:${profileRoot}/no-audio.sock` },
    });
    instances.add(browser);
    const page = await browser.newPage();
    page.on('pageerror', error => console.error(error));
    await page.goto(`${server.url}${query}`);
    await page.getByRole('button').click();
    await page.waitForFunction(() => document.documentElement.dataset.live !== undefined);
    const live = await page.locator('html').getAttribute('data-live');
    if (live !== 'ok') throw new Error(`Gesture unlock failed: ${live}`);
  } else {
    const profile = join(profileRoot, 'firefox-check');
    await mkdir(profile, { recursive: true });
    await writeFile(join(profile, 'user.js'), [
      'user_pref("media.volume_scale", "0.0");',
      'user_pref("browser.shell.checkDefaultBrowser", false);',
      'user_pref("datareporting.policy.dataSubmissionEnabled", false);',
    ].join('\n'));
    firefox = Bun.spawn([
      FIREFOX, '-headless', '-no-remote', '-profile', profile, '--mute-audio', '-url', `${server.url}${query}`,
    ], {
      stdout: 'ignore', stderr: 'inherit',
      env: { ...process.env, MOZ_HEADLESS: '1', PULSE_SERVER: `unix:${profileRoot}/no-audio.sock` },
    });
  }
  const report = await result;
  console.log(browser, JSON.stringify(report));
  if (!report.ok) process.exitCode = 1;
} finally {
  clearTimeout(deadline);
  await Promise.all(Array.from(instances, instance => instance.close()));
  if (firefox && firefox.exitCode === null) {
    firefox.kill();
    await firefox.exited;
  }
  server.stop(true);
}
