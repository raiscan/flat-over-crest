/**
 * Film strips of the moving parts, to judge the motion from stills.   bun art/ui/film.ts --out <folder> [--port 5311]
 * Writes title-*.png (the title building up), notes-*.png (the pace-note strip changing over), menu-*.png (focus moving).
 */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { CHROMIUM } from '../../tools/browser.ts';
const arg = (name: string, fallback: string) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : fallback; };
const port = arg('port', '5311'), out = arg('out', join(import.meta.dir, 'shots', 'film'));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: CHROMIUM, headless: true, args: ['--mute-audio', '--no-sandbox', '--hide-scrollbars'] });
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
await context.addInitScript(() => { Object.defineProperty(navigator, 'getGamepads', { value: () => [], configurable: true }); });
const base = `http://127.0.0.1:${port}/art/ui/mock.html`;

let page = await context.newPage();
await page.goto(base + '?scene=title');
await page.waitForFunction('window.__ready === true');
for (let i = 0; i < 8; i++) { await page.screenshot({ path: join(out, `title-${i}.png`), clip: { x: 360, y: 280, width: 1200, height: 320 } }); await page.waitForTimeout(170); }
await page.close();

page = await context.newPage();
await page.goto(base + '?scene=hud');
await page.waitForFunction('window.__ready === true');
await page.waitForTimeout(8500);
for (let i = 0; i < 10; i++) { await page.screenshot({ path: join(out, `notes-${i}.png`), clip: { x: 560, y: 0, width: 800, height: 340 } }); await page.waitForTimeout(110); }
await page.close();

page = await context.newPage();
await page.goto(base + '?scene=menu');
await page.waitForFunction('window.__ready === true');
await page.waitForTimeout(1500);
await page.keyboard.press('ArrowDown');
for (let i = 0; i < 5; i++) { await page.screenshot({ path: join(out, `menu-${i}.png`), clip: { x: 60, y: 250, width: 760, height: 520 } }); await page.waitForTimeout(60); }
await page.close();
await browser.close();
console.log(out);
