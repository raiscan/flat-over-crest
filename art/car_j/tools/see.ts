/**
 * The car in the real game, given to the player first: driving, from every side, from inside, crashed.
 *   bun art/car_j/tools/see.ts --out shots/baram/c --stages glen-1,jarvi-2 [--only chase,cockpit] [--port 5204] [--at 0.3] [--set '{}']
 */
import { mkdirSync } from 'node:fs';
import { launch, openPage, until } from '../../../tools/browser.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]!; };
const out = opt('out', 'shots/baram/see'), car = opt('car', 'baram'), [w, h] = opt('size', '1600x900').split('x').map(Number) as [number, number], at = Number(opt('at', '0.3')), only = opt('only', '').split(',').filter(Boolean), file = (n: string) => `${out}-${n}.jpg`;
const photo = (pan: number, tilt: number, far: number, focal = 40) => `g.photo([${pan},${tilt},${far}],{focal:${focal},aperture:8});`;
const steps: [string, string, number][] = [
  ['chase', `g.photo(null); g.drive('bot'); g.skipCountdown(); g.skipCountdown(); g.teleport(${at} * g.state.length); g.setCamera('chase');`, 2.5], ['cockpit', `g.setCamera('cockpit');`, .8], ['bonnet', `g.setCamera('bonnet');`, .5],
  ['rear', `g.setCamera('chase');` + photo(.55, .16, 6, 50), .3], ['side', photo(1.571, .06, 6.5, 50), .2], ['front', photo(3.75, .12, 6, 50), .2], ['top', photo(3.5, .75, 6, 45), .2], ['deck', photo(.25, .5, 3.2, 70), .2], ['nose', photo(3.6, .22, 3.6, 60), .2], ['tail', photo(6.1, .1, 3.8, 50), .2], ['back', photo(.1, .42, 4.2, 85), .3],
  ['crash', `g.photo(null); g.setCamera('chase'); g.drive({ throttle: 1, brake: 0, steer: ${opt('steer', '0.55')}, handbrake: 0 });`, Number(opt('crash', '3.4'))], ['crashfront', photo(3.7, .2, 5.8), .3], ['crashrear', photo(.6, .2, 5.8), .3],
  ['loose', `for (const c of Object.values(g.world)) if (c && c.loose instanceof Map) for (const n of ['bonnet','bootlid','bumper_F','bumper_R','wing','mirror_L','mirror_R','door_FL','door_FR','door_RL','door_RR']) c.loose.set(n, 1);` + photo(3.75, .25, 5.4), .3], ['looserear', photo(.6, .25, 5.4), .3],
];
mkdirSync(out.slice(0, out.lastIndexOf('/')), { recursive: true }); const browser = await launch(['--disable-background-timer-throttling']); let failed = false;
try {
  const page = await openPage(browser, 'about:blank', w, h, false);
  await page.addInitScript(({ s, car }) => {
    if (!location.host) return; navigator.getGamepads = () => []; const real = window.requestAnimationFrame.bind(window), queue: FrameRequestCallback[] = [], hold = { on: false, now: 0 };
    window.requestAnimationFrame = cb => hold.on ? queue.push(cb) : real(t => { hold.now = Math.max(hold.now, t); if (hold.on) queue.push(cb); else cb(hold.now); });
    (window as any).film = { hold(on: boolean) { hold.on = on; if (!on) for (const cb of queue.splice(0)) window.requestAnimationFrame(cb); }, waiting: () => queue.length, step(ms: number) { hold.now += ms; for (const cb of queue.splice(0)) cb(hold.now); } };
    localStorage.setItem('foc.v1.purse', JSON.stringify({ coins: 0, cups: {}, things: ['car:' + car], fresh: [] })); localStorage.setItem('foc.v1.settings', JSON.stringify(s)); Document.prototype.hasFocus = () => true;
  }, { car, s: { car, rayTracing: true, renderScale: Number(opt('scale', '1')), volumes: { master: 0, engine: 0, effects: 0, voice: 0, music: 0 }, ...JSON.parse(opt('set', '{}')) } });
  await page.route(/\/app\.js/, async route => { const reply = await route.fetch(), text = await reply.text(), at = text.search(new RegExp(`^  ${car}: \\{`, 'm')), end = text.indexOf('\n', at); if (at < 0) throw new Error('no such car'); await route.fulfill({ response: reply, body: text.slice(0, at) + text.slice(at, end).replace(/,? soon: (true|!0)/, '') + text.slice(end) }); }); // as if it were finished: in this page only
  await page.goto(`http://127.0.0.1:${opt('port', '5204')}/`); await until(page, () => (window as any).game?.state.ready);
  await page.evaluate(car => (window as any).game.settings({ car }), car);
  if (args.includes('--garage')) {
    await page.waitForTimeout(400); for (let i = 0; i < 3 && await page.evaluate(() => (window as any).game.state.screen !== 'menu'); i++) { await page.keyboard.press('Enter', { delay: 40 }); await page.waitForTimeout(700); }
    await page.waitForFunction(car => (window as any).game.world?.standing === car, car, { timeout: 60000 }); await page.waitForTimeout(2500); await page.screenshot({ path: file('menu'), type: 'jpeg', quality: 93 });
    for (let i = 0; i < 6 && !(await page.evaluate(() => document.querySelector('.foc-screen.is-in .foc-item.is-focus .name')?.textContent ?? '')).startsWith('Garage'); i++) { await page.keyboard.press('ArrowDown', { delay: 40 }); await page.waitForTimeout(200); }
    await page.keyboard.press('Enter', { delay: 40 }); await page.waitForTimeout(2500); await page.screenshot({ path: file('garage'), type: 'jpeg', quality: 93 }); console.log('garage', await page.evaluate(() => [(window as any).game.state.screen, (window as any).game.world.standing].join(' ')));
  }
  for (const id of opt('stages', 'glen-1').split(',').filter(Boolean)) {
    await page.evaluate(id => { (window as any).film.hold(false); void (window as any).game.start(id); }, id); await page.waitForTimeout(300); await until(page, () => (window as any).game.state.ready && (window as any).game.state.screen === 'drive');
    await page.evaluate(() => (window as any).film.hold(true)); await page.waitForFunction(() => (window as any).film.waiting() > 0, null, { polling: 10 });
    for (const [name, code, seconds] of steps) {
      if (only.length && name !== 'chase' && !only.includes(name)) continue;
      const got = await page.evaluate(async ([code, seconds]) => {
        const g = (window as any).game, f = (window as any).film, breathe = () => new Promise<void>(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
        new Function('g', code as string)(g); for (let i = 0; i < (seconds as number) * 60; i++) { f.step(1000 / 60); if (i % 8 === 7) await breathe(); }
        f.step(1000 / 60); const blob = await new Promise<Blob>(r => document.querySelector<HTMLCanvasElement>('#view')!.toBlob(b => r(b!), 'image/jpeg', .94)), bytes = new Uint8Array(await blob.arrayBuffer()); let t = ''; for (let i = 0; i < bytes.length; i += 32768) t += String.fromCharCode(...bytes.subarray(i, i + 32768));
        return { data: btoa(t), car: g.world?.standing ?? g.state.car?.id, error: g.state.error, kmh: Math.round(g.state.car.speed * 3.6) };
      }, [code, seconds] as const);
      if (got.error) throw new Error(got.error); await Bun.write(file(`${id}-${name}`), Buffer.from(got.data, 'base64')); console.log(id, name, got.car, got.kmh, 'km/h');
    }
  }
} catch (e) { failed = true; console.error(String((e as Error).stack ?? e).slice(0, 2500)); } finally { await browser.close(); }
process.exit(failed ? 1 : 0);
