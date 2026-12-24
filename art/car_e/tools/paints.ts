/** The car in other people's colours, in the garage: bun art/car_e/tools/paints.ts --out shots/lama/paint   (needs the game at --port) */
import { launch, openPage } from '../../../tools/browser.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]!; }, out = opt('out', 'shots/lama/paint'), car = 'lama';
const sets: Record<string, [string, string, string, string]> = { blue: ['#1f56c6', '#f2f0ea', '#f6b80c', 'road'], black: ['#17181b', '#c9281f', '#f2f0ea', 'snow'], pink: ['#e06a9c', '#5c2d78', '#f6b80c', 'gravel'], yellow: ['#f6b80c', '#17181b', '#c9281f', 'team'] };
const browser = await launch(); let failed = false;
try {
  const page = await openPage(browser, 'about:blank', 1280, 720, false); await page.route(/assets\/(ground|flora|plants|rocks|sky|props|animals|cover)\//, () => { /* the garage needs none of it */ });
  await page.addInitScript(car => { if (!location.host) return; localStorage.setItem('foc.v1.purse', JSON.stringify({ coins: 0, cups: {}, things: ['car:' + car], fresh: [] })); localStorage.setItem('foc.v1.settings', JSON.stringify({ car, asked: true, renderScale: 1, volumes: { master: 0, engine: 0, effects: 0, voice: 0, music: 0 } })); Document.prototype.hasFocus = () => true; }, car);
  await page.goto(`http://127.0.0.1:${opt('port', '5204')}/`); await page.waitForFunction(() => (window as any).game?.state.screen === 'title', null, { timeout: 60000 }); await page.waitForTimeout(400);
  for (let i = 0; i < 3 && await page.evaluate(() => (window as any).game.state.screen !== 'menu'); i++) { await page.keyboard.press('Enter', { delay: 40 }); await page.waitForTimeout(700); }
  await page.evaluate(car => (window as any).game.settings({ car }), car); await page.waitForFunction(car => (window as any).game.world?.standing === car, car, { timeout: 60000 }); await page.waitForTimeout(1500);
  for (const [name, [primary, secondary, accent, tyres]] of Object.entries(sets)) {
    await page.evaluate(([car, primary, secondary, accent, tyres]) => { const g = (window as any).game, s = JSON.parse(localStorage.getItem('foc.v1.settings')!), cars = { ...(s.cars ?? {}) }, own = cars[car!] ?? { fit: { springs: 0, gears: 0, engine: 0 } }; cars[car!] = { ...own, paint: { primary, secondary, accent }, plain: primary, fit: { ...own.fit, tyres } }; g.settings({ cars }); }, [car, primary, secondary, accent, tyres]);
    await page.waitForTimeout(2600); await page.screenshot({ path: `${out}-${name}.jpg`, type: 'jpeg', quality: 93 }); console.log(name);
  }
} catch (e) { failed = true; console.error(String((e as Error).stack ?? e).slice(0, 1500)); } finally { await browser.close(); }
process.exit(failed ? 1 : 0);
