/**
 * States that need a real run first: a whole stage driven by the bot (without drawing, so it takes seconds), then the same stage again with
 * the ghost of that run, and a car that misses the bend and lands in the lake.
 *   bun tools/states.ts --stage col-1 --car trophee --out shots/states/a [--lake jarvi-1 --at 0.3 --steer 0.6]
 */
import { mkdirSync } from 'node:fs';
import { launch, MONTAGE, openPage, until } from './browser.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const out = opt('out', 'shots/states/a'), stage = opt('stage', 'col-1'), car = opt('car', 'trophee'), lake = opt('lake', ''), at = Number(opt('at', '0.3')), steer = Number(opt('steer', '0.6')), [w, h] = opt('size', '1600x900').split('x').map(Number), port = opt('port', '5199');
mkdirSync(out.slice(0, out.lastIndexOf('/')), { recursive: true });
const browser = await launch(['--disable-background-timer-throttling']); let failed = false; const files: string[] = [];
try {
  const page = await openPage(browser, 'about:blank', w, h, false);
  await page.addInitScript(s => {
    if (!location.host) return; navigator.getGamepads = () => []; const real = window.requestAnimationFrame.bind(window), queue: FrameRequestCallback[] = [], hold = { on: false, now: 0 };
    window.requestAnimationFrame = cb => hold.on ? queue.push(cb) : real(t => { hold.now = t; if (hold.on) queue.push(cb); else cb(t); });
    (window as any).film = { hold(on: boolean) { hold.on = on; if (!on) for (const cb of queue.splice(0)) real(cb); }, waiting: () => queue.length, step(ms: number) { hold.now += ms; for (const cb of queue.splice(0)) cb(hold.now); } };
    localStorage.setItem('foc.v1.settings', JSON.stringify(s)); Document.prototype.hasFocus = () => true;
  }, { car, metal: 0, rayTracing: true, renderScale: 1 });
  await page.goto(`http://127.0.0.1:${port}/`); await until(page, () => (window as any).game?.state.ready);
  const start = async (id: string) => { await page.evaluate(() => (window as any).film.hold(false)); await page.evaluate(id => { void (window as any).game.start(id); }, id); await page.waitForTimeout(300); await until(page, () => (window as any).game.state.ready && (window as any).game.state.screen === 'drive'); await page.evaluate(() => (window as any).film.hold(true)); await page.waitForFunction(() => (window as any).film.waiting() > 0, null, { polling: 10 }); /* else the first steps would do nothing */ };
  const go = (seconds: number, code = '', blind = false) => page.evaluate(async ([seconds, code, blind]) => {
    const g = (window as any).game, f = (window as any).film, breathe = () => new Promise<void>(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
    if (code) new Function('g', 'w', code as string)(g, g.world); if (blind) g.world.frame = () => {};
    const n = (seconds as number) * (blind ? 20 : 60); for (let i = 0; i < n; i++) { f.step(blind ? 50 : 1000 / 60); if (i % 8 === 7) await breathe(); if (blind && g.state.phase === 'finished') break; }
    if (blind) delete g.world.frame; const s = g.state; return { screen: s.screen, phase: s.phase, s: Math.round(s.car.s), of: Math.round(s.length), clock: Number(g.now().toFixed(2)), kmh: Math.round(s.car.speed * 3.6), ghost: !!s.scene?.ghost, error: s.error };
  }, [seconds, code, blind] as const);
  const shot = async (name: string, info: unknown) => { const f = `${out}-${String(files.length).padStart(2, '0')}.png`; files.push(f); await page.evaluate(() => (window as any).film.step(1000 / 60)); await page.screenshot({ path: f }); Bun.spawnSync(['magick', f, '-gravity', 'south', '-fill', '#fd0', '-undercolor', '#000a', '-pointsize', String(Math.round(w / 56)), '-annotate', '+0+6', ` ${name} `, f]); console.log(name, JSON.stringify(info)); };
  if (stage !== 'none') {
    await start(stage); let r = await go(420, `g.drive('bot'); g.skipCountdown(); g.skipCountdown();`, true); console.log('whole run', JSON.stringify(r)); await go(2); await shot('results of a whole run', r);
    await start(stage); await go(1.4, `g.setCamera('chase'); g.drive({ throttle: 0, brake: 1, steer: 0, handbrake: 1 }); g.skipCountdown(); g.skipCountdown();`); r = await go(3.5, `g.drive('bot');`); await shot('ghost of that run, a little ahead', r); r = await go(9); await shot('ghost, later', r);
    r = await go(60, '', true); await go(1.5, `g.setCamera('chase')`); await shot('ghost, a minute later', r);
  }
  if (lake) { await start(lake); let r = await go(2, `g.setCamera('chase'); g.drive('bot'); g.skipCountdown(); g.skipCountdown(); g.teleport(${at} * g.state.length);`); for (const [name, s] of [['off the road', 1.6], ['into the lake', 1.2], ['in the lake', 0.9], ['later', 1.2], ['back on the road', 1.4]] as const) { r = await go(s, name === 'off the road' ? `g.drive({ throttle: 1, brake: 0, steer: ${steer}, handbrake: 0 });` : ''); await shot(name, r); } }
} catch (e) { failed = true; console.error(String((e as Error).stack ?? e).slice(0, 3000)); } finally { await browser.close(); }
if (files.length) { Bun.spawnSync([...MONTAGE, ...files, '-tile', '2x', '-geometry', '1000x+4+4', '-background', '#222', `${out}.jpg`]); console.log(`${out}.jpg`); }
process.exit(failed ? 1 : 0);
