/**
 * Somebody small has got hold of the keyboard: presses anything at any moment, clicks anywhere, never reads. The game may not break, get stuck or lose a coin.
 *   bun tools/monkey.ts [--port 5199] [--blind] [--minutes 4] [--seed 1] [--hands keyboard|gamepad|touch] [--size 1280x720] [--medals glen-1=gold,…] [--coins 60] [--set '{"quality":"low"}'] [--keep] [--privateer '{"on":true}']
 * --blind needs no graphics card. Whatever goes wrong is told with the last presses before it; the same seed presses the same things. Ends with 1 if something did.
 * --privateer: the career for grown-ups is on, with this save (docs/PRIVATEER.md).
 */
import { launch, launchBlind, noCard } from './browser.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]!; }, blind = args.includes('--blind'), hands = opt('hands', 'keyboard'), [w, h] = opt('size', '1280x720').split('x').map(Number) as [number, number];
let seed = Number(opt('seed', '1')) * 7919 + 17; const rnd = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 2147483648 * n); }, one = <T>(list: readonly T[]): T => list[rnd(list.length)]!;
const medals = Object.fromEntries(opt('medals', '').split(',').filter(Boolean).map(m => m.split('=')).map(([id, medal]) => [id, { best: 200, medal, splits: [70, 140, 200] }]));
const browser = await (blind ? launchBlind() : launch()), context = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: hands === 'touch' }), page = await context.newPage(), did: string[] = [], seen: Record<string, number> = {}, wrong = new Map<string, number>(); let last = 0;
const say = (what: string) => { const n = wrong.get(what) ?? 0; wrong.set(what, n + 1); if (!n) console.log(`WRONG ${what}\n      after ${did.slice(-14).join(' ')}`); };
page.on('pageerror', e => say(String(e.stack ?? e).slice(0, 900))); page.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/GPU stall|GroupMarkerNotSet|favicon|404/.test(t)) say(t.slice(0, 900)); }); page.on('crash', () => say('the page is gone')); page.on('dialog', d => { say('a dialog: ' + d.message()); void d.dismiss(); });
if (blind) await page.addInitScript(noCard);
await page.addInitScript(({ medals, coins, settings, hands, other, privateer }) => {
  if (!location.host) return; Document.prototype.hasFocus = () => true; const g = window as any; g.pad = { index: 0, id: other ? 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)' : 'pad', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], timestamp: 0, buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) }; navigator.getGamepads = () => hands === 'gamepad' ? [g.pad] : [];
  if (localStorage.getItem('foc.v1.settings')) return; if (privateer) localStorage.setItem('foc.v1.privateer', privateer); localStorage.setItem('foc.v1.settings', JSON.stringify({ renderScale: 0.6, volumes: { master: 0, engine: 0, effects: 0, voice: 0, music: 0 }, ...settings })); localStorage.setItem('foc.v1.records', JSON.stringify(medals)); if (coins) localStorage.setItem('foc.v1.purse', JSON.stringify({ coins, cups: {}, things: [], fresh: [] }));
}, { medals, coins: Number(opt('coins', '0')), settings: JSON.parse(opt('set', '{}')), hands, other: Number(opt('seed', '1')) % 2 === 0, privateer: opt('privateer', '') });

interface Now { screen: string; curtain: boolean; ready: boolean; error: string | null; coins: number | null; pages: string[]; length: number }
const now = () => page.evaluate((): Now => { const g = window.game, s = g?.state; let coins: number | null = null; try { coins = JSON.parse(localStorage.getItem('foc.v1.purse')!).coins; } catch { /* none yet */ } return { screen: s?.screen ?? '', curtain: !!document.querySelector('.foc-prize.is-in:not(.open)'), ready: !!s?.ready, error: s?.error ?? null, coins, pages: [...document.querySelectorAll('.foc-screen.is-in')].map(e => e.className.replace(/foc-screen|is-in|foc-/g, '').trim()), length: s?.length ?? 0 }; });
const wait = (ms: number) => page.waitForTimeout(ms);
const KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Enter', 'Enter', 'Escape', 'Space', 'KeyC', 'KeyV', 'KeyR', 'KeyP', 'KeyH', 'KeyB', 'KeyQ', 'KeyE', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyZ', 'KeyX', 'KeyM', 'KeyF', 'Tab', 'Backspace', 'Digit1', 'Digit7'];
const press = async () => {
  if (hands === 'gamepad') { const b = one([0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 7, 8, 9, 12, 12, 13, 13, 14, 15, 14, 15]), ms = one([40, 60, 90, 300]), stick = rnd(4) ? 0 : (rnd(3) - 1); did.push('pad' + b); for (const v of [1, 0]) { await page.evaluate(([b, v, x]) => { const { pad } = window as any; Object.assign(pad.buttons[b!], { pressed: !!v, value: v }); pad.axes[0] = v ? x : 0; }, [b, v, stick]); await wait(v ? ms : 30); } return; }
  if (hands === 'touch' || !rnd(5)) { // a real button half of the time, anywhere else the other half
    const spots = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.foc-screen.is-in button, .foc-screen.is-in .foc-row, .foc-screen.is-in .foc-item, .foc-touch *')].map(e => e.getBoundingClientRect()).filter(r => r.width > 4 && r.height > 4).map(r => [r.x + r.width / 2, r.y + r.height / 2])), at = spots.length && rnd(2) ? one(spots) : [rnd(w), rnd(h)], x = Math.min(w - 1, Math.max(0, at[0]!)), y = Math.min(h - 1, Math.max(0, at[1]!));
    did.push(`${Math.round(x)},${Math.round(y)}`); if (hands === 'touch') await page.touchscreen.tap(x, y); else { await page.mouse.move(x, y, { steps: 2 }); await page.mouse.click(x, y); } return;
  }
  const key = one(KEYS); did.push(key.replace(/^(Arrow|Key|Digit)/, '')); await page.keyboard.press(key, { delay: one([20, 40, 40, 90, 350]) });
};
try {
  await page.goto(opt('url', `http://127.0.0.1:${opt('port', '5199')}/`)); const start = Date.now(), end = start + Number(opt('minutes', '4')) * 60000; let steps = 0, had: number | null = null, before = '', since = Date.now(), driving = 0, curtain = Date.now();
  while (Date.now() < end && ++steps) {
    await press(); if (!rnd(3)) await wait(one([20, 120, 400])); const s = await now(); seen[s.screen] = (seen[s.screen] ?? 0) + 1;
    if (s.error) { say('the game says: ' + s.error); break; }
    if (s.pages.length > 1) { await wait(400); const again = await now(); if (again.pages.length > 1) say(`two pages at once: ${again.pages.join(' and ')}`); }
    if (had !== null && s.coins !== null && s.coins < had && !['shop', 'garage', 'stickers'].includes(s.screen) && !['shop', 'garage', 'stickers'].includes(before)) say(`coins gone: ${had} to ${s.coins} on ${s.screen}`); had = s.coins;
    if (s.screen !== before) { did.push(`[${s.screen}]`); before = s.screen; since = Date.now(); driving = Date.now(); }
    if (s.screen === 'loading' && Date.now() - since > 60000) { say('loading for a minute'); break; }
    if (!s.curtain) curtain = Date.now(); else if (Date.now() - curtain > 20000) { say('a prize stays behind its curtain'); break; }
    if (s.screen === 'drive' && Date.now() - driving > 9000) { driving = Date.now(); if (rnd(3)) { did.push('[to the end]'); await page.evaluate(() => { const g = window.game!; g.drive('bot'); g.skipCountdown(); g.skipCountdown(); g.teleport(g.state.length - 90); }); await wait(3000); } }
    if (opt('privateer', '') && (s.screen === 'menu' || s.screen === 'race') && rnd(3)) { did.push(s.screen === 'menu' ? '[Race]' : '[Career]'); await page.evaluate(() => { [...document.querySelectorAll<HTMLElement>('.foc-screen.is-in .foc-item')].find(e => /Career|Race/.test(e.textContent ?? ''))?.click(); }); }
    if (!rnd(260)) { const [a, b] = one([[w, h], [844, 390], [1024, 768], [w, h]]); did.push(`[window ${a}x${b}]`); await page.setViewportSize({ width: a!, height: b! }); }
    if (Date.now() - last > 30000) { last = Date.now(); console.log(`${((Date.now() - start) / 1000).toFixed(0).padStart(4)} s  ${steps} presses, on ${s.screen}, ${s.coins} coins`); }
  }
  // whoever has had enough must find the way out
  const out: string[] = [], tap = async (key: string, ms = 700) => { await page.keyboard.press(key); await wait(ms); }, focus = (css: string) => page.evaluate(css => document.querySelector(`.foc-screen.is-in ${css}.is-focus`)?.textContent ?? '', css);
  for (let i = 0; i < 24; i++) {
    const { screen } = await now(); out.push(screen); if (screen === 'menu' || screen === 'title') break;
    if (screen === 'pause') { for (let k = 0; k < 9 && !/Leave|go home/i.test(await focus('.foc-item')); k++) await tap('ArrowDown', 120); await tap('Enter'); }
    else if (screen === 'results' || screen === 'prize') { for (let k = 0; k < 9 && !/Menu|Home|service park/.test(await focus('.foc-action')); k++) await tap('ArrowRight', 120); await tap('Enter'); } else await tap('Escape');
  }
  if (!['menu', 'title'].includes(out.at(-1)!)) say(`no way out: ${out.join(' > ')}`);
  console.log(`${steps} presses, pages seen: ${Object.entries(seen).map(([k, n]) => `${k} ${n}`).join(', ')}`);
} catch (e) { say(String((e as Error).stack ?? e).slice(0, 900)); } finally { await page.screenshot({ path: opt('out', 'shots/monkey.jpg'), type: 'jpeg' }).catch(() => {}); await browser.close(); }
console.log(wrong.size ? `${wrong.size} things went wrong` : 'nothing broke'); process.exit(wrong.size ? 1 : 0);
