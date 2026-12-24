/**
 * Goes through the whole game as somebody with a keyboard or a controller would - every page of the menus, garage, shop, a stage, its result, a prize - and photographs each page.
 *   bun tools/screens.ts --out shots/ui [--size 1920x1080] [--only garage-vesper,shop] [--set '{"quality":"low"}'] [--medals glen-1=gold,glen-2=silver] [--coins 40] [--stage glen-1]
 *     [--port 5199 | --url http://127.0.0.1:5278/] [--hands gamepad] [--chrome http://127.0.0.1:9333] [--blind]
 * --only visits just the pages it needs for these pictures; `--only present` finds the box that stands in front of the menu at Christmas, which our tools otherwise never see.
 * --medals pretends an earlier visit. --chrome uses a Chrome that is running already, in a page of its own.
 * --blind needs no graphics card: the whole journey, with black where the cars and the scenery would be.
 * Ends with 1 when a page did not come up, the coins do not add up, or the page complained.
 */
import { chromium } from 'playwright-core';
import type { NavInput } from '../src/ui/types.ts';
import { launch, launchBlind, noCard } from './browser.ts';
import { WRAPS } from '../src/contracts.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]!; };
const out = opt('out', 'shots/ui'), [w, h] = opt('size', '1920x1080').split('x').map(Number), only = opt('only', '').split(',').filter(Boolean), url = opt('url', `http://127.0.0.1:${opt('port', '5199')}/`), pad = opt('hands', 'keyboard') === 'gamepad', running = opt('chrome', ''), blind = args.includes('--blind');
const medals = Object.fromEntries(opt('medals', '').split(',').filter(Boolean).map(m => m.split('=')).map(([id, medal]) => [id, { best: 200, medal, splits: [70, 140, 200] }])), settings = { renderScale: 0.8, rayTracing: true, volumes: { master: 0, engine: 0, effects: 0, voice: 0, music: 0 }, ...JSON.parse(opt('set', '{}')) };
const browser = running ? await chromium.connectOverCDP(running) : blind ? await launchBlind() : await launch(), context = await browser.newContext({ viewport: { width: w!, height: h! } }), page = await context.newPage(), t0 = Date.now(), files: string[] = []; let wrong = 0;
const say = (what: string) => { wrong++; console.log('WRONG', what); }, heard = new Set<string>();
page.on('pageerror', e => say(String(e.stack ?? e).slice(0, 1500))); page.on('console', m => { const t = m.text(); if (m.type() !== 'error' && m.type() !== 'warning' || /GPU stall|GroupMarkerNotSet|favicon/.test(t) || heard.has(t)) return; heard.add(t); if (m.type() === 'error') say(t.slice(0, 1500)); else console.log('[warning]', t.slice(0, 300)); });
if (blind) await page.addInitScript(noCard); if (only.includes('present')) await page.addInitScript(() => { Object.defineProperty(navigator, 'webdriver', { get: () => false }); });
await page.addInitScript(({ settings, medals, coins, pad }) => {
  if (!location.host) return; const w = window as any; Document.prototype.hasFocus = () => true; w.pad = { index: 0, id: 'pad', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], timestamp: 0, buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) }; navigator.getGamepads = () => pad ? [w.pad] : [];
  if (localStorage.getItem('foc.v1.settings')) return; localStorage.setItem('foc.v1.settings', JSON.stringify(settings)); localStorage.setItem('foc.v1.records', JSON.stringify(medals)); if (coins) localStorage.setItem('foc.v1.purse', JSON.stringify({ coins: Number(coins), cups: {}, things: [], fresh: [] }));
}, { settings, medals, coins: opt('coins', ''), pad });

// ---------------------------------------------------------------------------------------------- hands and eyes
const wait = (ms: number) => page.waitForTimeout(ms), KEY: Record<NavInput, string> = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', ok: 'Enter', back: 'Escape', start: 'Escape', tabL: 'KeyQ', tabR: 'KeyE' }, BUTTON: Record<NavInput, number> = { up: 12, down: 13, left: 14, right: 15, ok: 0, back: 1, start: 9, tabL: 4, tabR: 5 };
const press = async (nav: NavInput, times = 1) => { for (; times--; await wait(150)) if (pad) for (const down of [1, 0]) { await page.evaluate(([b, v]) => { Object.assign((window as any).pad.buttons[b!], { pressed: !!v, value: v }); }, [BUTTON[nav], down]); await wait(70); } else await page.keyboard.press(KEY[nav], { delay: 40 }); };
const state = () => page.evaluate(() => { const g = window.game, s = g?.state; let coins: number | null = null; try { coins = JSON.parse(localStorage.getItem('foc.v1.purse')!).coins; } catch { /* none yet */ } return { screen: s?.screen, phase: s?.phase, ready: s?.ready, car: g?.world?.standing, coins, fps: Math.round(g?.world?.stats.fps ?? 0), error: s?.error }; });
const text = (css: string) => page.evaluate(css => document.querySelector(`.foc-screen.is-in ${css}`)?.textContent ?? '', css);
const until = async (what: string, test: string, seconds = 60) => { for (const end = Date.now() + seconds * 1000; Date.now() < end; await wait(60)) { if (await page.evaluate(`(g => !!(${test}))(window.game)`).catch(() => false)) return; const { error } = await state(); if (error) throw new Error(error); } throw new Error(`waited in vain for ${what}: ${JSON.stringify(await state())}`); };
const on = (screen: string, seconds = 8) => until(`the page "${screen}"`, `g?.state.screen === '${screen}'`, seconds);
const wants = (...names: string[]) => !only.length || only.some(o => names.some(n => o === n || o.startsWith(n + '-')));
const shot = async (name: string, ms = 700) => { if (only.length && !only.includes(name)) return; await wait(ms); const f = `${out}-${String(files.length).padStart(2, '0')}-${name}.jpg`; await page.screenshot({ path: f, type: 'jpeg', quality: 93 }); files.push(f); console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6), name.padEnd(16), JSON.stringify(await state())); };
/** moves on until the thing in focus begins with these words */
const find = async (css: string, name: string, way: NavInput) => { for (let i = 0; i < 18; i++) { if ((await text(css)).trim().startsWith(name)) return; await press(way); } throw new Error(`"${name}" is not on the page ${(await state()).screen}`); };
const choose = async (name: string) => { await find('.foc-item.is-focus .name', name, 'down'); await press('ok'); await wait(500); }, next = async (name: string) => { await find('.foc-action.is-focus', name, 'right'); await press('ok'); await wait(500); }, row = (name: string) => find('.foc-row.is-focus', name, 'down');
const home = async () => { await press('back'); await on('menu'); await wait(300); };
/** a cup has been won: its car waits in front of the menu */
const prizes = async () => { // cars that were won and the Christmas present come one after the other, in whatever order
  for (let n = 0, gifts = 0;;) {
    await until('the menu', "['menu', 'prize', 'present'].includes(g?.state.screen)", 20); const now = await state(), { screen } = now, coins = now.coins ?? 0; if (screen === 'menu') return;
    if (screen === 'present') { await shot('present', 900); await press('ok'); await shot('present-open', 900); await wait(1600); const has = (await state()).coins ?? 0; if (has !== coins + 25) say(`a present of 25 coins: ${coins} before, ${has} after`); if (gifts++) say('the present came twice'); await press('ok'); await wait(400); continue; }
    await shot('curtain', 500); await until('the curtain', "document.querySelector('.foc-prize.open')", 30); await shot(n++ ? `prize-${n}` : 'prize', 2200); await wait(1200); await next(/Next prize/.test(await text('.foc-actions')) ? 'Next prize' : 'Menu'); await wait(400);
  }
};

// ---------------------------------------------------------------------------------------------- the visits
try {
  await page.goto(url); await on('title', 90); console.log('title after', Date.now() - t0, 'ms'); await shot('title', 2500);
  await press('ok'); await wait(700); if ((await state()).screen === 'who') { await shot('who'); await press('ok'); await wait(600); }
  await until('the garage', "document.querySelector('.foc-backdrop.away')", 60); console.log('garage after', Date.now() - t0, 'ms'); await prizes(); await shot('menu', 900);
  if (wants('cups')) { await choose('Cups'); await on('cups'); await shot('cups'); await press('right', 2); await shot('cups-2'); await home(); }
  if (wants('shop')) {
    await choose('Shop'); await on('shop'); await shot('shop'); const had = (await state()).coins ?? 0; await press('right'); await press('ok'); const has = (await state()).coins ?? 0; if (has !== (had >= 5 ? had - 5 : had)) say(`a strong engine for 5 coins: ${had} before, ${has} after`); await shot('shop-engine');
    await press('down'); await press('right'); await press('ok'); await shot('shop-horn'); await press('down'); await press('right'); await shot('shop-gold', 1500); await home();
  }
  if (wants('garage', 'setup', 'stickers')) {
    await choose('Garage'); await on('garage');
    if (wants('setup')) { await row('Set up the car'); await press('ok'); await on('setup'); for (const name of ['setup', 'setup-gravel', 'setup-road', 'setup-snow']) { await shot(name, 1600); await press('right'); } await press('down'); await press('left'); await shot('setup-soft', 1300); await press('right', 2); await shot('setup-hard', 1300); await press('down'); await press('left'); await shot('setup-bends', 1300); await press('back'); await on('garage'); }
    if (wants('stickers')) { // every set shows itself; one is bought, or refused, and the last one, tried only, is gone again at the door
      const wrap = () => page.evaluate(() => { const x = window.game!.settings({}); return x.cars[x.car].wrap; }), dear = 'tartan', cost = 5; await row('Stickers'); await press('ok'); await on('stickers'); for (const id of WRAPS) { if (await wrap() !== id) say(`${id} is not on the car`); await shot(id === 'none' ? 'stickers' : `stickers-${id}`, 1500); await press('right'); }
      for (let i = 0; i < WRAPS.indexOf(dear); i++) await press('right'); const had = (await state()).coins ?? 0; await press('ok'); await shot('stickers-buy'); const has = (await state()).coins ?? 0; if (has !== (had >= cost ? had - cost : had)) say(`${dear} for ${cost} coins: ${had} before, ${has} after`);
      await press('left'); await press('back'); await on('garage'); if (await wrap() !== (had >= cost ? dear : 'none')) say(`the car leaves with ${await wrap()}`); await row('Stickers'); await press('ok'); await on('stickers'); while (await wrap() !== 'none') await press('left'); await press('back'); await on('garage');
    }
    if (wants('garage')) { await row('Car'); const many = await page.evaluate(() => document.querySelectorAll('.foc-screen.is-in .foc-mark').length); for (let i = 0; i < many; i++) { const id = await page.evaluate(() => window.game!.settings({}).car); if (wants(`garage-${id}`)) await until(`the ${id}`, `g.world.standing === '${id}'`, 60); await shot(`garage-${id}`, 2600); await press('right'); } }
    await home();
  }
  if (wants('random')) { await choose('Random stage'); await on('random'); await shot('random', 1200); await home(); }
  if (wants('options')) { await choose('Options'); await on('options'); for (const name of ['options', 'options-driving', 'options-sound', 'options-game']) { await shot(name); await press('tabR'); } await home(); }
  if (wants('help')) { // every kind of driving help: one of them is changed, and the level is the player's own
    const level = () => page.evaluate(() => { const s = window.game!.settings({}); return `${s.help} ${s.aids.jumps}`; });
    await choose('Options'); await on('options'); await press('tabR'); await row('Every kind of help'); await press('ok'); await on('help'); await shot('help'); await press('right'); await shot('help-extra'); await press('left', 2); await shot('help-medium'); await row('Jumps'); await press('right', 5); if (await level() !== 'custom 4') say(`jumps with full help gives "${await level()}"`);
    await shot('help-custom'); await row('Driving help'); await press('left', 3); if (!(await level()).startsWith('strong')) say(`three levels under custom is "${await level()}"`); await press('back'); await on('options'); await press('tabL'); await home();
  }
  if (wants('pad')) { // the page about the controller, with none, with one from another maker, and in the middle of its lesson
    const hold = (id: string | null, down: number[] = [], axes = [0, 0, 0, 0]) => page.evaluate(([id, down, axes]) => { const w = window as any; w.pad.id = id ?? 'pad'; w.pad.axes = axes; w.pad.buttons.forEach((b: any, i: number) => { b.value = down.includes(i) ? i === 7 ? 0.7 : 1 : 0; b.pressed = b.value > 0; }); navigator.getGamepads = () => id ? [w.pad] : []; }, [id, down, axes] as const), other = 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', key = async (code: string, times = 1) => { for (; times--; await wait(150)) await page.keyboard.press(code, { delay: 40 }); };
    await choose('Options'); await on('options'); await press('tabL'); await row('Controller'); await press('ok'); await on('pad'); if (!pad) await shot('pad-none');
    await hold(other); await wait(200); await hold(other, [2, 5, 7], [-0.6, 0, 0, 0]); await shot('pad'); await hold(other); await wait(200); await key('ArrowUp'); await key('ArrowDown'); await row('Show it to the game'); await key('Enter'); await until('the lesson', "document.querySelector('.foc-pad.teaching')"); await shot('pad-lesson', 900);
    await hold(other, [], [-1, 0, 0, 0]); await shot('pad-heard', 500); await hold(other); await wait(500); if (await text('.word') !== 'Steer right') say(`after the first lesson the page asks for "${await text('.word')}"`); await key('Escape'); if (await page.evaluate(() => !!localStorage.getItem('foc.v1.pads'))) say('a lesson that was stopped has been remembered');
    await hold(pad ? 'pad' : null); await wait(200); await key('Escape'); await on('options'); await press('tabR'); await home();
  }
  if (wants('howto')) { await choose('How to drive'); await on('howto'); await shot('howto'); await press('right'); await shot('howto-2'); await home(); }
  if (wants('two') && await page.evaluate(() => [...document.querySelectorAll('.foc-item')].some(e => /Two players/.test(e.textContent!)))) { await choose('Two players'); await on('two'); await shot('two', 1200); await home(); }
  if (wants('stages')) { await until('the scenery', 'g.state.ready', 120); await choose('Rally'); await on('stages'); await shot('stages', 1500); await press('down', 2); await shot('stages-2', 1500); await home(); }
  if (wants('ready')) { // before every road: the car, what it has on, how much help. Whoever is happy with everything presses once more and is off
    const at = () => text('.foc-card4.is-focus b'), back = async () => { await press('back'); await wait(500); }, look = async (word: string, to: string) => { for (let i = 0; i < 4 && await at() !== word; i++) await press('right'); await press('ok'); await on(to); await shot(`ready-${to}`, 1200); await back(); await on('ready'); if (await at() !== 'Go!') say(`back from ${to} "${await at()}" is chosen, not Go!`); };
    await until('the scenery', 'g.state.ready', 120); await choose('Rally'); await on('stages'); await press('down'); await press('ok'); await on('ready'); await shot('ready', 1800); const name = await text('.col .name'); if (await at() !== 'Go!') say(`"${await at()}" is chosen when the page comes up`);
    await look('Car', 'garage'); await look('Set up', 'setup'); await look('Help', 'help'); await press('ok'); await on('drive', 120); const where = await page.evaluate(() => window.game!.state.stage?.name); if (where !== name) say(`Go! for ${name} sets off for ${where}`);
    for (let i = 0; i < 5 && (await state()).screen !== 'pause'; i++) { await press('start'); await wait(600); } await on('pause'); await choose('Leave the stage'); // the first press only skips the fly-by
    await until('the menu', "g.state.screen !== 'pause' && g.state.screen !== 'drive'", 20); for (let i = 0; i < 4 && (await state()).screen !== 'menu'; i++) await back(); await on('menu'); await wait(300);
  }
  if (wants('loading', 'intro', 'countdown', 'hud', 'pause', 'results')) {
    const game = (work: string) => page.evaluate(`(g => { ${work} })(window.game)`); await game(`void g.start('${opt('stage', 'glen-1')}')`); await shot('loading', 500); await on('drive', 120); await shot('intro', 1200);
    await game("g.drive('bot'); g.skipCountdown()"); await shot('countdown', 1500); await game('g.skipCountdown()'); await shot('hud', 9000); await press('start'); await on('pause'); await shot('pause'); await choose('Carry on'); await on('drive'); await game('g.teleport(1500)'); await shot('hud-2', 6000);
    const had = (await state()).coins ?? 0; await game('g.finish()'); await on('results'); await shot('results', 5200); const has = (await state()).coins ?? 0, falling = await page.evaluate(() => document.querySelectorAll('.foc-screen.is-in .pay .foc-coin').length); console.log(`       coins: ${had} before, ${has} after, ${falling} seen falling`); if (has <= had || !falling) say('the run has brought nothing');
    await next((await text('.foc-actions')).includes('Your prize!') ? 'Your prize!' : 'Menu'); await prizes(); await shot('menu-after', 1200);
  }
  await press('back'); await on('title'); await press('ok'); await on('menu');
} catch (e) { say(String((e as Error).stack ?? e).slice(0, 1500)); await page.screenshot({ path: `${out}-stuck.jpg`, type: 'jpeg' }).catch(() => {}); } finally { await context.close().catch(() => {}); if (!running) await browser.close(); }
if (files.length > 1) Bun.spawnSync(['magick', 'montage', ...files, '-tile', '3x', '-geometry', '800x+4+4', '-background', '#222', `${out}.jpg`]);
console.log(files.length, `${out}.jpg`, wrong ? `${wrong} things are wrong` : 'all well'); process.exit(wrong ? 1 : 0);
