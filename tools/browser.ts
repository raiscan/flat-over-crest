import { existsSync, rmSync } from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright-core';

const { env } = process, windows = process.platform === 'win32', there = (...places: string[]) => places.find(f => existsSync(f)) ?? places[0]!;
/** Where the browsers are; CHROMIUM, FIREFOX and ZEN say otherwise. On Windows Edge is always there, and Firefox may come from the Store */
export const CHROMIUM = env.CHROMIUM ?? (windows ? there(`${env['ProgramFiles(x86)']}/Microsoft/Edge/Application/msedge.exe`, `${env.ProgramFiles}/Google/Chrome/Application/chrome.exe`) : '/usr/bin/chromium');
export const FIREFOX = env.FIREFOX ?? (windows ? there(`${env.ProgramFiles}/Mozilla Firefox/firefox.exe`, `${env.LOCALAPPDATA}/Microsoft/WindowsApps/firefox.exe`) : '/usr/bin/firefox');
export const ZEN = env.ZEN ?? (windows ? `${env.ProgramFiles}/Zen Browser/zen.exe` : '/opt/zen-browser-bin/zen-bin');
/** how Chromium talks to the graphics card: on Windows as it does for everybody there, with Direct3D */
export const CARD = windows ? [] : ['--use-angle=vulkan', '--enable-features=Vulkan'];
/** What puts pictures on one sheet. ImageMagick 6, which many a Linux still has, knows no `magick`; on Windows there is no `montage` unless one asks for it */
export const MONTAGE = windows ? ['magick', 'montage'] : ['montage'];

/** Headless Chromium on the real graphics card, silent, and blind to the controllers plugged into this machine. */
export async function launch(extra: string[] = []): Promise<Browser> {
  return chromium.launch({ executablePath: CHROMIUM, headless: true, args: [...CARD, '--ignore-gpu-blocklist', '--no-sandbox', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-gpu-watchdog', ...extra] });
}
/** Throws a browser's folder away. On Windows its last helpers only let go of it a moment after the browser has ended */
export async function discard(folder: string): Promise<void> {
  for (let tries = 0; ; tries++) try { return rmSync(folder, { recursive: true, force: true }); } catch (e) { if (!windows || tries > 60) throw e; await Bun.sleep(100); }
}
/** The same without any graphics card: the game runs, loads and counts, only the picture stays black. For machines that have none, or none to spare. */
export async function launchBlind(extra: string[] = []): Promise<Browser> {
  return chromium.launch({ executablePath: CHROMIUM, headless: true, args: ['--disable-gpu', '--disable-software-rasterizer', '--renderer-process-limit=1', '--no-sandbox', '--mute-audio', '--autoplay-policy=no-user-gesture-required', ...extra] });
}
/** goes into the page before the game does (`page.addInitScript(noCard)`): a WebGL2 that says yes to everything, and pictures that are not worth decoding */
export function noCard(): void {
  const real = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, kind: string, o?: unknown) => unknown, decode = createImageBitmap, nothing = () => null, thing = () => ({}), numbers = new Map<string, number>(); let next = 1 << 20;
  const number = (name: string) => numbers.get(name) ?? (numbers.set(name, ++next), next);
  const known: Record<string, unknown> = {
    getExtension: (n: string) => (n === 'EXT_color_buffer_float' ? {} : null), getParameter: () => 16, isContextLost: () => false, checkFramebufferStatus: () => number('FRAMEBUFFER_COMPLETE'), getError: () => 0,
    getProgramParameter: (_: unknown, k: number) => (k === number('ACTIVE_UNIFORMS') ? 0 : true), getShaderParameter: () => true, getUniformBlockIndex: () => 0, clientWaitSync: () => number('ALREADY_SIGNALED'), getSyncParameter: () => number('SIGNALED'), fenceSync: thing,
  };
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, o?: unknown) {
    if (kind !== 'webgl2') return real.call(this, kind, o);
    return new Proxy({ canvas: this, ...known } as Record<string, unknown>, { get: (all, k: string) => (k in all ? all[k] : (all[k] = /^[A-Z][A-Z0-9_]+$/.test(k) ? number(k) : k.startsWith('create') ? thing : nothing)) });
  } as typeof HTMLCanvasElement.prototype.getContext;
  window.createImageBitmap = (() => decode(new ImageData(64, 64))) as typeof createImageBitmap;
}
export async function openPage(browser: Browser, url: string, width = 1920, height = 1080, waitReady = true): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.addInitScript(() => { navigator.getGamepads = () => []; });
  page.on('console', m => { const t = m.text(); if (m.type() === 'error' || m.type() === 'warning') { if (!t.includes('GPU stall') && !t.includes('GroupMarkerNotSet')) console.error(`[${m.type()}] ${t.slice(0, 3000)}`); } else if (t.startsWith('#')) console.log(t); });
  page.on('pageerror', e => console.error('[page]', String(e.stack ?? e).slice(0, 3000)));
  await page.goto(url);
  if (waitReady) {
    await page.waitForFunction(() => { const s = (window as any).bench?.status; return s?.ready || s?.error; }, null, { timeout: 120000 });
    const err = await page.evaluate(() => (window as any).bench.status.error as string); if (err) throw new Error(err);
  }
  return page;
}

/** waits for something in the page, but gives up at once when a shader or the game itself has broken */
export async function until(page: Page, test: () => unknown, timeout = 60000): Promise<void> {
  const broken = new Promise<never>((_, no) => { page.on('console', m => { const t = m.text(); if (m.type() === 'error' && /shader|link|syntax error/i.test(t) && !/404/.test(t)) no(new Error('shader: ' + t.slice(0, 900))); }); page.on('pageerror', e => no(e)); }); broken.catch(() => {});
  await Promise.race([page.waitForFunction(test as () => boolean, null, { timeout }), broken]); const err = await page.evaluate(() => (window as any).game?.state.error as string | null); if (err) throw new Error(err);
}
