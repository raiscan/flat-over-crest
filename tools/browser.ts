import { chromium, type Browser, type Page } from 'playwright-core';

/** Headless Chromium on the real graphics card, silent, and blind to the controllers plugged into this machine. */
export async function launch(extra: string[] = []): Promise<Browser> {
  return chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium', headless: true, args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--no-sandbox', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-gpu-watchdog', ...extra] });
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
