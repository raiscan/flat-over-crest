/**
 * Photographs the mock in headless Chromium.   bun art/ui/shoot.ts [--port 5311] [--only title,hud] [--sizes 1920x1080,844x390] [--firefox]
 * Pictures go to art/ui/shots/<scene>[-<bg>]-<width>.png
 */
import { chromium, firefox } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { CHROMIUM } from '../../tools/browser.ts';

const arg = (name: string, fallback: string) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : fallback; };
const port = arg('port', '5311');
const only = arg('only', '').split(',').filter(Boolean);
const sizes = arg('sizes', '1920x1080,2560x1440,844x390').split(',').map(s => s.split('x').map(Number) as [number, number]);
const useFirefox = process.argv.includes('--firefox');
const out = join(import.meta.dir, 'shots');
mkdirSync(out, { recursive: true });

/** scene, extra query, name suffix */
const SHOTS: [string, string, string][] = [
  ['sheet', '', ''], ['title', '', ''], ['title', 'bg=snow', '-snow'], ['menu', 'device=gamepad', ''], ['stages', '', ''], ['random', '', ''], ['garage', 'device=gamepad', ''], ['garage', 'device=gamepad&car=trophee&metal=1', '-trophee'], ['garage', 'device=gamepad&car=dorata', '-dorata'],
  ['options', '', ''], ['options', 'tab=1', '-driving'], ['howto', '', ''], ['controls', '', ''], ['loading', '', ''],
  ['countdown', 't=0', ''], ['hud', 't=7.2', ''], ['hud', 't=7.2&bg=snow', '-snow'], ['hud', 't=31&bg=evening&units=kmh', '-evening'], ['split', 't=79', ''], ['wrong', 't=40&bg=snow', ''],
  ['touch', 't=14&device=touch', ''], ['results', 'device=mouse', '-mouse'], ['stages', 'device=touch', '-touch'], ['pause', 't=52&device=gamepad', ''], ['results', '', ''], ['replay', 'device=gamepad', ''], ['photo', 't=20&bg=evening', ''],
];

const browser = useFirefox
  ? await firefox.launch({ headless: true })
  : await chromium.launch({ executablePath: CHROMIUM, headless: true, args: ['--mute-audio', '--no-sandbox', '--hide-scrollbars'] });
for (const [w, h] of sizes) {
  const phone = h < 500;
  const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, reducedMotion: 'no-preference' });
  await context.addInitScript(() => { Object.defineProperty(navigator, 'getGamepads', { value: () => [], configurable: true }); });
  for (const [scene, extra, suffix] of SHOTS) {
    if (only.length && !only.includes(scene)) continue;
    const page = await context.newPage();
    page.on('pageerror', e => console.error(`  ! ${scene}: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') console.error(`  ! ${scene}: ${m.text()}`); });
    await page.goto(`http://127.0.0.1:${port}/art/ui/mock.html?scene=${scene}${extra ? '&' + extra : ''}`);
    await page.waitForFunction('window.__ready === true', undefined, { timeout: 15000 });
    await page.waitForTimeout(scene === 'title' ? 2600 : 1900);
    const file = join(out, `${scene}${suffix}-${w}${useFirefox ? '-firefox' : ''}.png`);
    await page.screenshot({ path: file });
    console.log(file);
    await page.close();
  }
  await context.close();
}
await browser.close();
