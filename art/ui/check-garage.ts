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
    metal: rows.find(r => r.classList.contains('is-focus'))?.querySelector('.name')?.textContent ?? null,
    screen: (window as unknown as { ui: { screen: string } }).ui.screen,
  };
});
let bad = 0;
const expect = (what: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${JSON.stringify(got)}${ok ? '' : ' (wanted ' + JSON.stringify(want) + ')'}`);
};

let s = await state();
expect('from the title through Race to Garage', s.screen, 'garage');
expect('vesper rows', s.rows, ['For', 'Car', 'Set up the car', 'Stickers', 'Paint', 'Body', 'Stripes', 'Details', 'Start number']);
expect('vesper plate', [s.name, s.gold], ['Vesper', false]);

await nav('right'); s = await state();
expect('tarn plate', [s.name, s.gold], ['Tarn', false]);

// At the far end of the rally row, beyond all the cars on sale.
await nav('left', 'left', 'left'); s = await state();
expect('trophee rows', s.rows, ['For', 'Car', 'Set up the car', 'Stickers', 'Main metal', 'Start number']);
expect('trophee plate', [s.name, s.gold], ['Trophée', true]);
await nav('down', 'down', 'down'); s = await state();
expect('down skips the hidden rows', s.focus, 'Main metal');
await nav('right'); s = await state();
expect('metal after one step', s.metal, 'Silver');
await nav('right', 'right'); s = await state();
expect('metal wraps round', s.metal, 'Gold');
await nav('up', 'up', 'up', 'up', 'up'); s = await state();
expect('up from the top wraps to the last row', s.focus, 'Start number');
await nav('down', 'down'); s = await state();
expect('and down again to the car', s.focus, 'Car');

await nav('right'); s = await state();
expect('dorata rows', s.rows, ['For', 'Car', 'Set up the car', 'Stickers', 'Paint', 'Doors', 'Start number']);
expect('dorata plate', [s.name, s.gold], ['Dorata', true]);
await nav('right'); s = await state();
expect('round to the first car', s.name, 'Vesper');
await nav('left'); s = await state();
expect('and back to the last', s.name, 'Dorata');

const cars = host.filter(l => l.includes('settings')).map(l => l.split(' ')[2]);
expect('cars the host was told, in order', cars.filter((c, i) => c !== cars[i - 1]), ['tarn', 'vesper', 'dorata', 'trophee', 'dorata', 'vesper', 'dorata']);
expect('fanfares for golden cars', host.filter(l => l.includes('medal')).length, 4);
await nav('back');
expect('Back to Race', (await state()).screen, 'race');
const race = page.locator('.foc-menu.is-in');
expect('Race remembers Garage', await race.locator('.is-focus .name').textContent(), 'Garage');
const rows = await race.locator('.foc-item .name').allTextContents();
const steps = rows.indexOf('Garage') - rows.indexOf('Hill climb');
if (steps <= 0 || !rows.includes('Hill climb')) throw new Error('No Hill climb above Garage');
await nav(...Array(steps).fill('up'), 'ok');
expect('Hill climb', (await state()).screen, 'hills');
await nav('ok');
expect('a hill opens Ready', (await state()).screen, 'ready');
await nav('back', 'back');
expect('Back through Hill climb to Race', (await state()).screen, 'race');
console.log(host.filter(l => l.includes('sound') || l.includes('settings')).slice(0, 6).join('\n'));

await browser.close();
if (bad) { console.error(`${bad} check(s) failed`); process.exit(1); }
console.log('garage: all checks passed');
