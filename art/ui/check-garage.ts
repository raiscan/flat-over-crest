/**
 * Drives the garage in the mock page with the same nav() calls a controller makes and prints what happened:
 * which rows are there for each car, and what the host was told. Run: bun art/ui/check-garage.ts --port 5311
 * (the dev server must be running: bun tools/dev.ts --port 5311). Exits with 1 when something is not as expected.
 */
import { chromium } from 'playwright-core';
import { CHROMIUM } from '../../tools/browser.ts';

const at = process.argv.indexOf('--port');
const port = at > 0 ? process.argv[at + 1] : '5311';
const browser = await chromium.launch({ executablePath: CHROMIUM, headless: true, args: ['--mute-audio', '--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
await context.addInitScript(() => { Object.defineProperty(navigator, 'getGamepads', { value: () => [], configurable: true }); });
const page = await context.newPage();
const host: string[] = [];
page.on('console', m => { if (m.text().startsWith('[host]')) host.push(m.text()); });
page.on('pageerror', e => { console.error('page error:', e.message); process.exitCode = 1; });
await page.goto(`http://127.0.0.1:${port}/art/ui/mock.html?scene=garage&device=gamepad`);
await page.waitForFunction('window.__ready === true', undefined, { timeout: 15000 });

const nav = (...keys: string[]) => page.evaluate(k => { for (const x of k) (window as unknown as { ui: { nav(i: string): void } }).ui.nav(x); }, keys);
const state = () => page.evaluate(() => {
  const rows = [...document.querySelectorAll<HTMLElement>('.foc-garage .foc-row')];
  return {
    rows: rows.filter(r => r.style.display !== 'none').map(r => r.querySelector('.k')!.textContent),
    focus: rows.find(r => r.classList.contains('is-focus'))?.querySelector('.k')?.textContent ?? null,
    name: document.querySelector('.foc-garage .show .name')?.textContent ?? null,
    gold: !!document.querySelector('.foc-garage .show.gold'),
    metal: document.querySelector('.foc-garage .txt.name')?.textContent ?? null,
  };
});
let bad = 0;
const expect = (what: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${JSON.stringify(got)}${ok ? '' : ' (wanted ' + JSON.stringify(want) + ')'}`);
};

let s = await state();
expect('vesper rows', s.rows, ['Car', 'Scheme', 'Body', 'Stripes', 'Details', 'Start number']);
expect('vesper plate', [s.name, s.gold], ['Vesper', false]);

await nav('right'); s = await state();
expect('tarn plate', [s.name, s.gold], ['Tarn', false]);

await nav('right'); s = await state();
expect('trophee rows', s.rows, ['Car', 'Main metal', 'Start number']);
expect('trophee plate', [s.name, s.gold], ['Trophée', true]);
await nav('down'); s = await state();
expect('down skips the hidden rows', s.focus, 'Main metal');
await nav('right'); s = await state();
expect('metal after one step', s.metal, 'Silver');
await nav('right', 'right'); s = await state();
expect('metal wraps round', s.metal, 'Gold');
await nav('up', 'up'); s = await state();
expect('up from the top wraps to the last row', s.focus, 'Start number');
await nav('down'); s = await state();
expect('and down again to the car', s.focus, 'Car');

await nav('right'); s = await state();
expect('dorata rows', s.rows, ['Car', 'Paint', 'Start number']);
expect('dorata plate', [s.name, s.gold], ['Dorata', true]);
await nav('right'); s = await state();
expect('round to the first car', s.name, 'Vesper');
await nav('left'); s = await state();
expect('and back to the last', s.name, 'Dorata');

const cars = host.filter(l => l.includes('settings')).map(l => l.split(' ')[2]);
expect('cars the host was told, in order', cars.filter((c, i) => c !== cars[i - 1]), ['tarn', 'trophee', 'dorata', 'vesper', 'dorata']);
expect('fanfares for golden cars', host.filter(l => l.includes('medal')).length, 3);
console.log(host.filter(l => l.includes('sound') || l.includes('settings')).slice(0, 6).join('\n'));

await browser.close();
if (bad) { console.error(`${bad} check(s) failed`); process.exit(1); }
console.log('garage: all checks passed');
