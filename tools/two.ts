/**
 * Two players, two browsers without a window, one table: goes through a whole meeting like two people would, and photographs both sides at the same moment.
 *   agent-run --cores 6 --mem 5G --vram 4G --est 150s --label "two players" -- bun tools/two.ts --out shots/two/glen [--stage glen-2] [--cars vesper,tarn] [--mates gran,hamish] [--cams chase,cockpit] [--quality low]
 *     [--size 960x540] [--delay 11 --jitter 8] [--from http://127.0.0.1:5202] [--plain] [--sound] [--short] [--at 1.5,4,8] [--chrome http://127.0.0.1:9333] [--blind]
 * --mates seats a co-driver beside each of them, or on the shoulders with --cars piggyback,piggyback. A car from the shed brings its key along.
 * --plain opens the page at an address that is not "secure" for the browser, as the second computer does. --short ends after the first pictures of the race.
 * --blind needs no graphics card and one browser for both: everything but the picture of the road. 3.5 GB, and every core there is for the moment in which the roads are made.
 * --sound writes what each side hears to <out>-1.wav and -2.wav. --chrome uses a Chrome that is running already, in pages of its own.
 * Writes <out>.jpg (all pairs, one per line) and prints one line for everything it has checked; ends with 1 when something is wrong.
 */
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright-core';
import { SHED, type CoDriverId } from '../src/contracts.ts';
import { mateOf } from '../src/shared/onesies.ts';
import { launch, launchBlind, noCard, until } from './browser.ts';
import { serve } from './lan.ts';
import { slowLine } from './slow.ts';
const args = process.argv.slice(2), opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; }, has = (n: string) => args.includes('--' + n);
const out = opt('out', 'shots/two/x'), [w, h] = opt('size', '960x540').split('x').map(Number), cars = opt('cars', 'vesper,tarn').split(','), mates = opt('mates', ',').split(','), cams = opt('cams', 'chase,cockpit').split(','), delay = Number(opt('delay', '0')), jitter = Number(opt('jitter', '0')), stage = opt('stage', 'glen-2');
mkdirSync(dirname(out), { recursive: true }); let wrong = 0; const files: string[] = [];
/** the line is cut on purpose at the moment: a browser that complains about that is right */ let dark = false;
const check = (what: string, right: boolean, more: unknown = '') => { if (!right) wrong++; console.log(`${right ? 'ok   ' : 'WRONG'} ${what}${more === '' ? '' : '  ' + more}`); };

/** runs in the page before the game: no controllers, a camera that fires right after a picture has been drawn, an ear in front of the loudspeaker */
const prepare = ({ settings, sound, shed }: { settings: unknown; sound: boolean; shed: string[] }) => {
  if (!location.host) return; navigator.getGamepads = () => []; Document.prototype.hasFocus = () => true; const w = window as any;
  if (!localStorage.getItem('foc.v1.settings')) { localStorage.setItem('foc.v1.settings', JSON.stringify(settings)); localStorage.setItem('foc.v1.purse', JSON.stringify({ coins: 5, cups: [], things: [`car:${(settings as { car: string }).car}`], fresh: [], given: 2026 })); }
  if (shed.length && !localStorage.getItem('foc.v1.shed')) localStorage.setItem('foc.v1.shed', JSON.stringify({ v: 1, cars: shed, knocks: 0, splashes: 0, times: {} }));
  const real = window.requestAnimationFrame.bind(window), film: { at: number; done: (jpg: { at: number; url: string }) => void }[] = []; w.film = film; w.frames = [];
  window.requestAnimationFrame = cb => real(t => { cb(t); w.frames.push(t); if (w.frames.length > 4000) w.frames.splice(0, 2000); while (film.length && film[0].at <= t) film.shift()!.done({ at: t, url: document.querySelector<HTMLCanvasElement>('#view')!.toDataURL('image/jpeg', 0.93) }); });
  w.snap = (at: number) => new Promise(done => film.push({ at, done })); // `at` on this page's own clock
  // the loops of the engines this page makes itself: two alike count once
  const start = AudioBufferSourceNode.prototype.start; w.loops = new Set<string>();
  AudioBufferSourceNode.prototype.start = function (...when) { const b = this.buffer; if (this.loop && b?.numberOfChannels === 2 && b.duration < 1) { const d = b.getChannelData(0); w.loops.add([999, 9999, 19999].map(k => d[k]).join()); } return start.apply(this, when); };
  if (!sound) return; const connect = AudioNode.prototype.connect as any; w.ear = { on: false, rate: 48000, left: [], right: [] };
  (AudioNode.prototype as any).connect = function (to: any, ...rest: any[]) {
    if (to === this.context.destination && !w.ear.node) { const n = w.ear.node = this.context.createScriptProcessor(4096, 2, 2); w.ear.rate = this.context.sampleRate; n.onaudioprocess = (e: AudioProcessingEvent) => { for (const c of [0, 1]) { const d = e.inputBuffer.getChannelData(c); e.outputBuffer.getChannelData(c).set(d); if (w.ear.on) w.ear[c ? 'right' : 'left'].push(d.slice()); } }; connect.call(this, n); connect.call(n, to); return to; }
    return connect.call(this, to, ...rest);
  };
};

if (!has('from') && !existsSync(join(opt('dir', 'dist/web'), 'index.html'))) { console.log(`There is no finished game in ${opt('dir', 'dist/web')}: bun tools/build.ts --web, or --from a running dev server.`); process.exit(2); }
const table = serve({ port: 0, hostname: '127.0.0.1', from: opt('from', ''), dir: opt('dir', 'dist/web') }), lines = [await slowLine({ to: table.server.port!, delay, jitter }), await slowLine({ to: table.server.port!, delay, jitter })];
const flags = ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--host-resolver-rules=MAP two.test 127.0.0.1'], theirs = opt('chrome', ''), blind = has('blind');
const browsers: Browser[] = theirs ? [await chromium.connectOverCDP(theirs)] : blind ? [await launchBlind(flags)] : [await launch(flags), await launch(flags)], pages: Page[] = [], files_: string[][] = [[], []];
const both = async <T>(work: (page: Page, i: number) => Promise<T>) => Promise.all(pages.map(work));
const game = <T>(i: number, work: string) => pages[i].evaluate(`(g => (${work}))(window.game)`) as Promise<T>;
const wait = async (what: string, i: number, test: string, seconds = 60) => { try { await until(pages[i], `(() => { const g = window.game; return !!(${test}); })()` as any, seconds * 1000); return true; } catch (e) { check(`${what} (player ${i + 1})`, false, String((e as Error).message).slice(0, 700)); throw e; } };
/** the whole page of both, as people see it */
const look = async (name: string) => { await both(async (page, i) => { const f = `${out}-${name}-${i + 1}.jpg`; await page.screenshot({ path: f, type: 'jpeg', quality: 92 }); files_[i].push(f); }); files.push(name); };
/** only the scenery, but of the same moment to within one picture: `at` = seconds after the green light */
const film = async (name: string, at: number) => {
  const shots = await both(async (page, i) => { const r = await page.evaluate(async at => { const w = window as any, g = w.game; const s = await w.snap(g.duel.green + at * 1000); return { at: (s.at - g.duel.green) / 1000, url: s.url, s: g.state.car?.s, theirs: g.state.scene.rival?.car.s ?? null, apart: g.state.scene.rival ? Math.hypot(...[0, 1, 2].map(k => g.state.car.pos[k] - g.state.scene.rival.car.pos[k])) : null }; }, at); const f = `${out}-${name}-${i + 1}.jpg`; await Bun.write(f, Buffer.from(r.url.split(',')[1], 'base64')); files_[i].push(f); return r; });
  files.push(name); const [a, b] = shots; check(`${name}: both see the other one`, a.theirs !== null && b.theirs !== null, `${a.at.toFixed(2)} s and ${b.at.toFixed(2)} s; player 1 at ${a.s?.toFixed(1)} m (seen by 2: ${b.theirs?.toFixed(1)}), player 2 at ${b.s?.toFixed(1)} m (seen by 1: ${a.theirs?.toFixed(1)}), ${a.apart?.toFixed(1)} m apart`); return a.apart ?? Infinity;
};
const vram = () => { try { return Math.round(Number(require('node:fs').readFileSync(new Bun.Glob('/sys/class/drm/card*/device/mem_info_vram_used').scanSync({ absolute: true }).next().value as string, 'utf8')) / 1048576); } catch { return NaN; } };
const memory = async (when: string) => { const t = await both((_, i) => game<number>(i, 'Math.round(g.world.r.g.textureBytes / 1048576)')); console.log(`      ${when}: textures ${t.join(' and ')} MB, graphics memory of the whole computer ${vram()} MB`); };
const item = async (i: number, name: string) => { const row = pages[i].locator('.foc-item', { hasText: name }).locator('visible=true').first(); await row.click({ timeout: 8000 }); };
/** the same with the arrow keys and Enter */
const keyTo = async (i: number, name: string) => { for (let n = 0; n < 12; n++) { const here = await pages[i].evaluate(() => [...document.querySelectorAll<HTMLElement>('.foc-item.is-focus .name')].find(e => e.offsetParent)?.textContent); if (here === name) { await pages[i].keyboard.press('Enter'); return; } await pages[i].keyboard.press('ArrowDown'); await pages[i].waitForTimeout(90); } check(`"${name}" is on the page`, false); throw new Error('no ' + name); };
const pace = async (seconds: number) => (await both(page => page.evaluate(s => { const f = (window as any).frames as number[], end = f.at(-1)!, t = f.filter(x => x > end - s * 1000), gaps = t.slice(1).map((x, k) => x - t[k]).sort((a, b) => a - b); return `${(gaps.length / ((t.at(-1)! - t[0]) / 1000)).toFixed(0)} pictures a second, longest wait ${gaps.at(-1)!.toFixed(0)} ms`; }, seconds))).join('; ');

try {
  const before = vram();
  for (let i = 0; i < 2; i++) {
    const context = await browsers[i % browsers.length].newContext({ viewport: { width: w, height: h } }), page = await context.newPage(); pages.push(page);
    page.on('console', m => { const t = m.text(); if (m.type() === 'error' || m.type() === 'warning') if (!/GPU stall|GroupMarkerNotSet|404/.test(t) && !(dark && /WebSocket connection/.test(t))) { if (m.type() === 'error') wrong++; console.log(`[page ${i + 1} ${m.type()}] ${t.slice(0, 1500)}`); } }); page.on('pageerror', e => { wrong++; console.log(`[page ${i + 1}]`, String(e.stack ?? e).slice(0, 1500)); });
    if (blind) await page.addInitScript(noCard);
    await page.addInitScript(prepare, { settings: { car: cars[i], camera: cams[i], quality: opt('quality', 'low'), asked: true, volumes: { master: 0.85, engine: 0.84, effects: 0.8, voice: 0, music: 0 }, ...(mates[i] && { coDriver: mates[i] }), ...JSON.parse(opt('set', '{}')) }, sound: has('sound'), shed: SHED.filter(c => c === cars[i]) });
    await page.goto(`http://${has('plain') ? 'two.test' : '127.0.0.1'}:${lines[i].port}/`); await wait('the game has started', i, 'g && g.state.ready', 120);
  }
  console.log(`      secure page: ${await pages[0].evaluate(() => isSecureContext)}, graphics memory before the browsers ${before} MB`); await memory('in the menu');

  // one with the keyboard, one with the mouse
  await pages[0].waitForTimeout(1500); await pages[0].keyboard.press('Enter'); await pages[0].waitForTimeout(900); if (await game(0, 'g.state.screen') === 'who') { await pages[0].keyboard.press('Enter'); await pages[0].waitForTimeout(900); }
  await keyTo(0, 'Race'); await pages[0].waitForTimeout(600); await keyTo(0, 'Two players'); await wait('sits at the table', 0, "g.state.screen === 'two' && g.duel.view().line === 'on'"); await pages[0].waitForTimeout(700);
  await pages[1].mouse.click(w / 2, h / 2); await pages[1].waitForTimeout(900); if (await game(1, 'g.state.screen') === 'who') { await pages[1].keyboard.press('Enter'); await pages[1].waitForTimeout(900); }
  await look('alone'); await item(1, 'Race'); await pages[1].waitForTimeout(600); await item(1, 'Two players'); for (const i of [0, 1]) await wait('sees the other one', i, 'g.duel.view().other'); check('both sit at the table', true);
  await pages[0].keyboard.press('ArrowRight'); await pages[1].waitForTimeout(700); check('the arrow keys choose a stage on both computers', await game(0, 'g.duel.view().stage?.id') === await game(1, 'g.duel.view().stage?.id'), await game(1, 'g.duel.view().stage?.id'));
  const named = () => both(page => page.locator('.foc-two .road .name').textContent());
  await Promise.all([pages[0].keyboard.press('ArrowRight'), pages[1].keyboard.press('ArrowLeft')]); await pages[0].waitForTimeout(1000); { const [a, b] = await named(); check('both choose in the same moment, and see the same stage after it', a === b, `${a}, ${b}`); }
  await game(0, `g.duel.pick(${JSON.stringify((await import('../src/stage/stages.ts')).stageById(stage))}), 0`); await pages[0].waitForTimeout(700);
  await pages[0].keyboard.press('ArrowUp'); await pages[0].keyboard.press('Enter'); await wait('hears that the other is ready', 1, 'g.duel.view().other.ready'); await pages[1].waitForTimeout(500); await look('ready');
  await item(1, 'Ready'); for (const i of [0, 1]) await wait('is called to the start', i, "g.state.screen === 'drive' && g.duel.called", 120); await memory('two cars at the start');
  for (const i of [0, 1]) if (cars[1 - i] === 'piggyback') { const worn = await game<string>(i, 'g.world.guests[0].car.model.mate'); check(`player ${i + 1} sees what sits on the other one's shoulders`, worn === mateOf(mates[1 - i] as CoDriverId), worn); }
  const greens = await both(page => page.evaluate(() => performance.timeOrigin + (window as any).game.duel.green)); check('the green lights are one moment', Math.abs(greens[0] - greens[1]) < 12, `${Math.abs(greens[0] - greens[1]).toFixed(1)} ms apart`);
  await film('grid', -5.6); await both(async page => page.evaluate(() => { (window as any).game.drive('bot'); (window as any).knocks = 0; const g = (window as any).game, R = g.duel.rival, old = R.hear.bind(R); R.hear = (e: any) => { if (e.type === 'impact') (window as any).knocks++; old(e); }; if ((window as any).ear) (window as any).ear.on = true; }));
  await pages[0].waitForTimeout(3200); await look('lights'); let near = Infinity; for (const at of opt('at', '1.5,4,8').split(',').map(Number)) near = Math.min(near, await film(`race${at}`, at));
  await look('drive'); const knocks = await both(page => page.evaluate(() => (window as any).knocks as number)); /* two alike squeeze each other on the way to the middle of the road; a much quicker one is gone before that */ if (near < 6 || knocks.some(n => n > 0)) check('they touched', knocks.some(n => n > 0), 'knocks heard of the other one: ' + knocks.join(' and ')); else console.log(`      one was gone before they could touch, ${near.toFixed(1)} m apart at least`); console.log('      ' + await pace(6)); await memory('in the race');
  if (has('plain')) for (const i of [0, 1]) { const loops = await pages[i].evaluate(() => (window as any).loops.size as number), all = [...new Set(cars)].length * 16; check(`player ${i + 1} has the loops of ${cars[0] === cars[1] ? 'the engine' : 'both engines'}`, loops >= all, `${loops} of ${all}`); }
  if (has('sound')) for (const i of [0, 1]) {
    const r = await pages[i].evaluate(() => { const e = (window as any).ear, join = (x: Float32Array[]) => { const n = x.reduce((a, b) => a + b.length, 0), o = new Float32Array(n); let k = 0; for (const p of x) { o.set(p, k); k += p.length; } return o; }, l = join(e.left), r = join(e.right), pcm = new Int16Array(l.length * 2); for (let k = 0; k < l.length; k++) { pcm[k * 2] = Math.max(-1, Math.min(1, l[k])) * 32767; pcm[k * 2 + 1] = Math.max(-1, Math.min(1, r[k])) * 32767; } const b = new Uint8Array(pcm.buffer); let t = ''; for (let k = 0; k < b.length; k += 32768) t += String.fromCharCode(...b.subarray(k, k + 32768)); return { rate: e.rate as number, data: btoa(t) }; });
    const pcm = Buffer.from(r.data, 'base64'), head = Buffer.alloc(44); head.write('RIFF', 0); head.writeUInt32LE(36 + pcm.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22); head.writeUInt32LE(r.rate, 24); head.writeUInt32LE(r.rate * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(pcm.length, 40); await Bun.write(`${out}-${i + 1}.wav`, Buffer.concat([head, pcm])); console.log(`      ${out}-${i + 1}.wav, ${(pcm.length / 4 / r.rate).toFixed(1)} s`);
  }

  if (!has('short')) {
    // the second one's line breaks, and comes back
    dark = true; lines[1].cut(); await wait('drives on alone', 0, '!g.state.scene.rival', 8); const was = await game<number>(1, 'g.state.car.s'); await look('broken'); check('the race goes on without the line', await game<number>(1, 'g.state.car.s') > was && await game(1, 'g.state.phase') === 'running'); lines[1].mend();
    for (const i of [0, 1]) await wait('sees the other one again', i, 'g.state.scene.rival', 15); check('the line came back into the same race', true); dark = false; await pages[0].waitForTimeout(600); await look('back');
    // the last metres
    await both((_, i) => game(i, `g.teleport(g.state.length - ${i ? 260 : 170}), 0`)); await wait('is home', 0, "g.state.screen === 'two'", 40); await pages[0].waitForTimeout(500); await look('first-home'); await wait('is home', 1, "g.state.screen === 'two'", 40); await wait('knows who has won', 0, 'g.duel.view().won'); await pages[0].waitForTimeout(900); await look('result');
    const views = await both((_, i) => game<any>(i, 'g.duel.view()')); check('both name the same winner', (views[0].won === 'me') === (views[1].won === 'other') && !!views[0].won, `${views[0].me.time.toFixed(2)} and ${views[1].me.time.toFixed(2)} s`);
    // again, and one goes home early
    await item(0, 'Again'); await keyTo(1, 'Again'); for (const i of [0, 1]) await wait('starts again', i, "g.state.screen === 'drive' && g.duel.called && g.state.phase !== 'finished'", 120); await film('again', 1); await pages[1].keyboard.press('Escape'); await pages[1].waitForTimeout(700); await look('pause');
    check('the other one drives on while one looks at the pause page', await game(0, 'g.state.phase') === 'running'); const rows = await pages[1].locator('.foc-item .name').locator('visible=true').allTextContents(); console.log(`      on the pause page: ${rows.join(', ')}`); await keyTo(1, rows.at(-1)!); await pages[1].waitForTimeout(1200); await look('given-up'); await wait('is back at the table', 1, "g.state.screen === 'two'", 10);
    await game(0, 'g.teleport(g.state.length - 60), 0'); await wait('is home', 0, "g.state.screen === 'two'", 40); await wait('has won', 0, "g.duel.view().won === 'me'", 5); await pages[0].waitForTimeout(700); await look('alone-home');
    await both(async (_, i) => { await keyTo(i, 'Back'); await wait('is back at the races', i, "g.state.screen === 'race'", 5); }); await pages[0].waitForTimeout(400); check('the table is empty again', table.host.table.seats.every(s => !s)); await pages[0].waitForTimeout(2500); await memory('back in the menu');
  }
} catch (e) { wrong++; console.log('STOPPED:', String((e as Error).stack ?? e).slice(0, 1200)); for (const [i, page] of pages.entries()) { await page.screenshot({ path: `${out}-stopped-${i + 1}.jpg`, type: 'jpeg' }).catch(() => {}); console.log(`  player ${i + 1}:`, await page.evaluate(() => { const s = (window as any).game?.state; return JSON.stringify({ screen: s?.screen, phase: s?.phase, error: s?.error, duel: (window as any).game?.duel?.view() }); }).catch(String)); } }
finally { for (const page of pages) await page.context().close().catch(() => {}); if (!theirs) for (const b of browsers) await b.close(); for (const line of lines) line.stop(); table.stop(); }
const cells = files.flatMap((name, k) => [0, 1].flatMap(i => ['-label', `${name}: player ${i + 1}`, files_[i][k]])); if (cells.length) { Bun.spawnSync(['magick', 'montage', ...cells, '-tile', '2x', '-geometry', '900x+4+4', '-background', '#222', '-fill', 'white', '-pointsize', '18', `${out}.jpg`]); console.log(`${out}.jpg`); }
console.log(wrong ? `${wrong} things are wrong` : 'all well'); process.exit(wrong ? 1 : 0);
