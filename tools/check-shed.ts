/**
 * bun tools/check-shed.ts --port 5305 [--out directory] [--card] [--piggyback | --onesies | --soletrader]
 * With tools/dev.ts running on the same port. A fresh profile, no controllers, no sound and, by default, no graphics card.
 */
import { CO_DRIVERS, type CoDriverId } from '../src/contracts.ts';
import type { World } from '../src/gfx/world.ts';
import { mateOf } from '../src/shared/onesies.ts';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { SHED } from '../src/contracts.ts';
import { launch, launchBlind, noCard, until } from './browser.ts';

const args = process.argv.slice(2), value = (name: string) => args.includes(name) ? args[args.indexOf(name) + 1] : undefined;
const out = value('--out'), port = Number(value('--port') ?? '5305'), card = args.includes('--card');
if (out) mkdirSync(out, { recursive: true });
const stone = args.includes('--soletrader'), wardrobe = args.includes('--onesies'), board = wardrobe || args.includes('--piggyback');
const car = stone ? 'soletrader' : board ? 'piggyback' : 'fishtank', event = stone ? 'dash' : board ? 'fly' : 'fire';
const browser = await (card ? launch() : launchBlind()), page = await browser.newPage({ viewport: { width: 1600, height: 900 }, hasTouch: true });
const problems: string[] = []; let picture = 0;
const shot = async (what: string) => {
  if (!out) return;
  await page.waitForTimeout(760);
  const file = join(out, String(++picture).padStart(2, '0') + '-' + what + '.jpg');
  await page.screenshot({ type: 'jpeg', quality: 92, path: file }); console.log(file);
};
const press = (key: string) => page.keyboard.press(key, { delay: 32 });
const book = () => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort().filter(k => !['foc.v1.shed', 'foc.v1.settings'].includes(k)).map(k => [k, localStorage.getItem(k)])));
const active = '.foc-screen.is-in ', click = (target: string) => page.locator(active + target).click({ timeout: 6000 });
const reader = async (who: CoDriverId | 'off', backwards = false) => {
  const t = performance.now();
  await click('.foc-row:has-text("Co-driver") .chev:' + (backwards ? 'first-child' : 'last-child'));
  const [said, seen] = await page.evaluate(async () => {
    const w = window.game!.world as World | null; await w?.carReady(true);
    return [JSON.parse(localStorage.getItem('foc.v1.settings')!).coDriver, w?.car.mate];
  });
  assert.equal(said, who); assert.equal(seen, mateOf(who)); console.log(who, Math.round(performance.now() - t), 'ms including paint');
};
page.on('pageerror', e => problems.push(String(e.stack ?? e)));
page.on('console', m => { if (m.type() === 'error' && !/GPU stall|GroupMarkerNotSet|favicon/.test(m.text())) problems.push(m.text()); });
try {
  if (!card) await page.addInitScript(noCard);
  await page.addInitScript((card: boolean) => {
    navigator.getGamepads = () => []; Document.prototype.hasFocus = () => true;
    if (location.host) localStorage.setItem('foc.v1.settings', JSON.stringify({ quality: card ? 'medium' : 'low', renderScale: .8, asked: true, help: 'strong', coDriver: 'off', volumes: { master: 0, music: 0, engine: 0, voice: 0, effects: 0 } }));
  }, card);
  await page.goto(`http://localhost:${port}/`);
  await until(page, () => window.game?.state.ready && window.game.state.screen === 'title', 90000);
  await press('Enter'); await until(page, () => window.game!.state.screen === 'menu');
  await click('.mine');
  const before = await book();
  await shot('garage'); await click('.foc-shed-door');
  await until(page, () => window.game!.state.screen === 'shed');
  assert.equal(await page.locator(active + '.tile.locked').count(), SHED.length - 1);
  await page.keyboard.type('mop'); assert.equal(await page.evaluate(() => window.game!.state.screen), 'shed');
  const first = stone ? 'soletrader' : 'piggyback';
  await click('[data-car="' + first + '"]'); await shot(stone ? 'slate' : 'under-the-sheet');
  await page.setViewportSize({ width: 844, height: 390 }); await shot('phone');
  if (stone) assert(await page.locator(active + '.tile.locked').evaluateAll(tiles => tiles.every(t =>
    t.querySelector('.foc-ico')!.getBoundingClientRect().bottom <= t.querySelector('b')!.getBoundingClientRect().top)), 'A padlock covers the name of a car');
  await page.setViewportSize(stone ? { width: 1920, height: 1080 } : { width: 3440, height: 1440 }); await shot('wide');
  await page.setViewportSize({ width: 1280, height: 720 });
  if (stone) {
    await click('[data-car="secondwind"]'); await click('.foc-take'); await page.waitForTimeout(1800);
    assert(await page.evaluate(() => window.game!.shed.has('secondwind') && !window.game!.shed.has('soletrader')));
  }
  await page.keyboard.type(stone ? 'toes' : 'oink'); assert(await page.evaluate(([id]) => window.game!.shed.has(id), [first] as const));
  await page.waitForTimeout(1800); await shot(stone ? 'sole-trader' : 'piggyback');
  if (stone) {
    for (const [width, height] of [[1600, 900], [844, 390]]) {
      await page.setViewportSize({ width, height }); await shot('neighbours-' + width);
      const [bike, feet] = await page.locator(active + '.tile').evaluateAll(tiles => ['secondwind', 'soletrader'].map(id => {
        const tile = tiles.find(t => (t as HTMLElement).dataset.car === id)! as HTMLElement;
        return { row: tile.offsetTop, left: tile.offsetLeft, width: tile.offsetWidth };
      }));
      assert(bike.row === feet.row && feet.left > bike.left && feet.left < bike.left + 1.5 * bike.width, 'Leave the two sets of feet side by side');
    }
    await page.setViewportSize({ width: 1280, height: 720 });
  }
  if (!board && !stone) {
    await click('[data-car="fishtank"]');
    await click('.foc-take'); assert(await page.evaluate(() => window.game!.shed.has('fishtank')));
    await page.waitForTimeout(1600); await shot('fish-tank');
  }
  await press('Enter'); await until(page, () => window.game!.state.screen === 'garage');
  assert.equal(await page.evaluate(() => window.game!.settings({}).car), car);
  if (stone) {
    for (const who of CO_DRIVERS) await reader(who);
    await reader('off'); await reader('rory'); await reader('declan'); await reader('veikko'); await reader('gran');
    assert.match(await page.locator(active + '.foc-prompts').innerText(), /run!/i);
    await page.keyboard.down('r');
    await until(page, () => (window.game!.state.garage.car?.shed?.[3] ?? 0) > .9);
    await shot('running'); await page.keyboard.up('r');
    await page.setViewportSize({ width: 844, height: 390 }); await shot('running-phone');
    await page.setViewportSize({ width: 1280, height: 720 });
  }
  if (wardrobe) {
    await until(page, () => window.game!.state.garage.shed?.standing);
    for (const who of CO_DRIVERS) {
      await reader(who);
      if (who === 'gran' || who === 'ravi' || who === 'hamish') {
        await shot(who);
        await page.setViewportSize({ width: 844, height: 390 }); await shot(who + '-phone');
        await page.setViewportSize({ width: 3440, height: 1440 }); await shot(who + '-wide');
        await page.setViewportSize({ width: 1280, height: 720 });
      }
    }
    await reader('off');
    for (const who of CO_DRIVERS.slice(0, 4)) await reader(who);
  }
  await shot('paint'); await page.keyboard.type('zoom'); assert(await page.evaluate(() => window.game!.shed.has('puddle')));
  await page.keyboard.type(stone ? 'toes' : board ? 'oink' : 'blub'); assert.equal(await page.evaluate(() => window.game!.settings({}).car), car);
  await press('Escape');
  await until(page, () => window.game!.state.screen === 'menu');
  await press('Enter'); await until(page, () => window.game!.state.screen === 'race');
  await press('Enter'); await until(page, () => window.game!.state.screen === 'stages');
  await press('Enter');
  await until(page, () => window.game!.state.screen === 'ready'); await shot('ready');
  await press('Enter'); await until(page, () => window.game!.state.screen === 'drive');
  await page.evaluate(() => window.game!.skipCountdown());
  if (wardrobe) {
    await press('Escape'); await click('.foc-item:has-text("Options")'); await click('.foc-tab:has-text("Driving")');
    await reader('arthur'); await press('Escape'); await press('Escape');
    await until(page, () => window.game!.state.screen === 'drive'); await shot('tea');
    await press('Escape'); await click('.foc-item:has-text("Options")'); await click('.foc-tab:has-text("Driving")');
    await reader('gran', true); await press('Escape'); await press('Escape');
    await until(page, () => window.game!.state.screen === 'drive');
  }
  await until(page, () => window.game!.shed.has('potato'), 24000); await shot('nap');
  assert.equal(await page.locator('.foc-trick b').textContent(), stone ? 'Dash' : board ? 'Fly' : 'Fire');
  await page.setViewportSize({ width: 844, height: 390 });
  if (stone && out) await until(page, () => !document.querySelector('.foc-toast.is-in'));
  await page.touchscreen.tap(405, 220); await shot('touch');
  if (wardrobe || stone) {
    const label = page.locator('.hn.trick b'); await label.waitFor({ state: 'visible', timeout: 3000 });
    const hint = await label.boundingBox(), brake = await page.locator('.foc-touch .stop').boundingBox();
    assert(hint && brake && hint.x > 844 / 2 && hint.y + hint.height < brake.y, 'The trick hint covers the reader or the brake');
  }
  if (stone) assert.equal(await page.locator('.foc-face.feet .breath[opacity="1"]').count(), 10);
  await page.locator('.hn.trick').tap({ timeout: 3000 });
  await page.waitForFunction(key => window.game!.shed.counts.has(key), event, { timeout: 5000 });
  assert.equal(await page.locator('.foc-trick b').textContent(), ''); await shot('reload');
  await page.setViewportSize({ width: 1600, height: 900 });
  await press('r'); await press('p'); await until(page, () => window.game!.state.screen === 'photo'); await shot('photo');
  await press('Escape'); await until(page, () => window.game!.state.screen === 'drive');
  await page.evaluate(() => window.game!.drive('bot'));
  await until(page, () => window.game!.state.car!.s > 5); await shot('driving');
  const road = await page.evaluate(() => { const g = window.game!; g.finish(); return g.state.stage!.id; });
  await shot('uncovered');
  if (await page.locator('.foc-uncover.is-in').count()) await press('Escape');
  await until(page, () => !!document.querySelector('.is-in .foc-run')); await shot('finish');
  const result = await page.locator(active + '.foc-run').textContent();
  assert.match(result ?? '', stone ? /New best for the Sole Trader/ : board ? /New best for the Piggyback/ : /New best for the Fish Tank/);
  assert.match(result ?? '', stone ? /Dash/ : board ? /Flight/ : /Fish fired/);
  assert(await page.evaluate(([id, stage]) => window.game!.shed.best(id, stage), [car, road] as const)); assert.deepEqual(await book(), before);
  await page.setViewportSize({ width: 844, height: 390 }); await shot('finish-phone');
  await page.evaluate(() => window.game!.replay()); await until(page, () => window.game!.state.screen === 'replay'); await shot('replay');
  await press('Escape'); await until(page, () => !!document.querySelector('.is-in .foc-run'));
  assert.deepEqual(await book(), before); assert.deepEqual(problems, []);
  console.log('Shed doors, cheats, nap, trick, reset, photo, finish and replay passed. The record book is unchanged.');
} catch (e) {
  console.error(problems, await page.evaluate(() => [window.game?.state.screen, window.game?.state.phase, window.game?.state.error, document.querySelector('.foc-screen.is-in')?.textContent?.slice(0, 240)]).catch(() => null));
  await shot('problem').catch(() => {}); throw e;
} finally { await browser.close(); }
