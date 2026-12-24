/** Walks through the real game's screens like a player with a keyboard and photographs each. bun tools/screens.ts --out shots/ui [--size 1920x1080] [--firefox] [--set '{}'] */
import { launch, openPage } from './browser.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const out = opt('out', 'shots/ui'), [w, h] = opt('size', '1920x1080').split('x').map(Number), settings = { renderScale: 0.8, rayTracing: true, volumes: { master: 0, engine: 0, effects: 0, voice: 0, music: 0 }, ...JSON.parse(opt('set', '{}')) }, only = opt('only', '');
const browser = await launch(); let n = 0, failed = false; const files: string[] = [];
try {
  const page = await openPage(browser, 'about:blank', w, h, false);
  await page.addInitScript(s => { if (!location.host) return; if (!localStorage.getItem('foc.v1.settings')) localStorage.setItem('foc.v1.settings', JSON.stringify(s)); Document.prototype.hasFocus = () => true; }, settings);
  await page.goto(`http://127.0.0.1:${opt('port', '5199')}/`);
  const shot = async (name: string, wait = 700) => { await page.waitForTimeout(wait); if (only && !only.split(',').includes(name)) return; const f = `${out}-${String(n++).padStart(2, '0')}-${name}.jpg`; await page.screenshot({ path: f, type: 'jpeg', quality: 93 }); files.push(f); };
  const key = async (k: string, wait = 350) => { await page.keyboard.press(k); await page.waitForTimeout(wait); };
  const state = () => page.evaluate(() => { const s = (window as any).game?.state; return { screen: s?.screen, phase: s?.phase, ready: s?.ready, error: s?.error }; });
  await page.waitForFunction(() => (window as any).game?.state.ready, null, { timeout: 90000 }); await shot('title', 2500);
  await key('Enter', 900); if ((await state()).screen === 'who') { await shot('who'); await key('Enter', 900); } await shot('menu'); console.log(JSON.stringify(await state()));
  await key('Enter', 900); await shot('stages', 1500); console.log(JSON.stringify(await state())); await key('ArrowDown', 700); await key('ArrowDown', 900); await shot('stages2', 1500); await key('Escape', 700);
  const screens = await page.evaluate(() => [...document.querySelectorAll('#ui *')].filter(e => (e as HTMLElement).offsetParent && e.children.length === 0 && e.textContent!.trim().length > 2).map(e => e.textContent!.trim()).slice(0, 40)); console.log(screens.join(' | '));
  for (let i = 0; i < 6 && !/garage/i.test((await state()).screen ?? ''); i++) { await key('ArrowDown', 200); await key('Enter', 900); const s = (await state()).screen; if (s !== 'garage' && s !== 'menu') await key('Escape', 600); }
  if ((await state()).screen === 'garage') { for (const c of ['vesper', 'tarn', 'trophee', 'dorata']) { await shot('garage-' + c, 2600); await key('ArrowRight', 300); } await key('Escape', 600); }
  for (const want of ['options', 'howto']) { for (let i = 0; i < 7 && (await state()).screen !== want; i++) { await key('ArrowDown', 200); await key('Enter', 900); const s = (await state()).screen; if (s !== want && s !== 'menu') await key('Escape', 700); } if ((await state()).screen === want) { await shot(want, 900); if (want === 'howto') { await key('ArrowRight', 700); await shot('howto2'); } } await key('Escape', 700); }
  await page.evaluate(() => { void (window as any).game.start('glen-1'); }); await shot('loading', 500); await page.waitForFunction(() => (window as any).game.state.screen === 'drive', null, { timeout: 90000 }); await shot('intro', 1200);
  await page.evaluate(() => { (window as any).game.drive('bot'); (window as any).game.skipCountdown(); }); await shot('countdown', 1500); await page.evaluate(() => (window as any).game.skipCountdown()); await shot('hud', 9000); await key('Escape', 500); await shot('pause'); await key('Escape', 500);
  await page.evaluate(() => (window as any).game.teleport(1500)); await shot('hud2', 6000); await page.evaluate(() => (window as any).game.finish()); await shot('results', 3500); console.log(JSON.stringify(await state()));
} catch (e) { failed = true; console.error(String((e as Error).stack ?? e).slice(0, 2500)); } finally { await browser.close(); }
if (files.length > 1) Bun.spawnSync(['magick', 'montage', ...files, '-tile', '3x', '-geometry', '800x+4+4', '-background', '#222', `${out}.jpg`]); console.log(files.length, `${out}.jpg`); process.exit(failed ? 1 : 0);
