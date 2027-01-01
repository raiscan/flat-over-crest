/** Only the garage, only this car, and then straight home (tools/screens.ts walks through every screen).
 *   bun art/car_d/tools/garage.ts --port 5199 --out shots/dorata-cabin/garage.jpg [--car dorata] [--wait 3000] */
import { launch, openPage } from '../../../tools/browser.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const browser = await launch(); let failed = false;
try {
  const page = await openPage(browser, 'about:blank', 1920, 1080, false);
  await page.addInitScript(s => { if (!location.host) return; localStorage.setItem('foc.v1.purse', JSON.stringify({ coins: 0, cups: {}, things: ['car:' + s.car], fresh: [] })); localStorage.setItem('foc.v1.settings', JSON.stringify(s)); Document.prototype.hasFocus = () => true; }, { car: opt('car', 'dorata'), asked: true, renderScale: 1, rayTracing: true, volumes: { master: 0, engine: 0, effects: 0, voice: 0, music: 0 } });
  await page.goto(`http://127.0.0.1:${opt('port', '5199')}/`); await page.waitForFunction(() => (window as any).game?.state.ready, null, { timeout: 60000 });
  const screen = () => page.evaluate(() => (window as any).game.state.screen as string), key = async (k: string, ms: number) => { await page.keyboard.press(k); await page.waitForTimeout(ms); };
  await page.waitForTimeout(800); await key('Enter', 700); if (await screen() === 'who') await key('Enter', 700);
  await page.locator('.foc-screen.is-in .mine').click(); await page.waitForTimeout(500);
  if (await screen() !== 'garage') throw new Error('no garage'); await page.waitForTimeout(Number(opt('wait', '3000'))); await page.screenshot({ path: opt('out', 'shots/dorata-cabin/garage.jpg'), type: 'jpeg', quality: 93 });
} catch (e) { failed = true; console.error(String((e as Error).stack ?? e).slice(0, 1500)); } finally { await browser.close(); }
process.exit(failed ? 1 : 0);
