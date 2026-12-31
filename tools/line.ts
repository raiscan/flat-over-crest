/**
 * Holds a direct line (src/net/line.ts) between two hidden browsers, as two computers at home would, and says whether it does what it should.
 *   agent-run --cores 2 --mem 2G --est 40s --label "a direct line" -- bun tools/line.ts
 * The notes go from page to page by hand: how they travel in the house is tried by test/net/home.test.ts and tools/two.ts.
 */
import { join } from 'node:path';
import { launchBlind } from './browser.ts';
import { ROOT } from './bundle.ts';

const made = await Bun.build({ entrypoints: [join(ROOT, 'src/net/line.ts')], target: 'browser', format: 'esm' }); if (!made.success) throw new Error(made.logs.join('\n'));
const code = await made.outputs[0]!.text(), server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: q => new URL(q.url).pathname === '/line.js' ? new Response(code, { headers: { 'content-type': 'text/javascript' } }) : new Response('<!doctype html><script type="module">import * as line from "/line.js"; window.net = line;</script>', { headers: { 'content-type': 'text/html' } }) });
let wrong = 0; const check = (what: string, right: boolean, more: unknown = '') => { if (!right) wrong++; console.log(`${right ? 'ok   ' : 'WRONG'} ${what}${more === '' ? '' : '  ' + more}`); };
// an address that is not "secure" for a browser, as the second computer's is
const browsers = await Promise.all([0, 1].map(() => launchBlind(['--host-resolver-rules=MAP two.test 127.0.0.1'])));
try {
  const [a, b] = await Promise.all(browsers.map(async x => { const p = await x.newPage(); p.on('pageerror', e => check('the page', false, e)); await p.goto(`http://two.test:${server.port}/`); await p.waitForFunction('window.net'); return p; }));
  await a!.exposeFunction('carry', async (note: string) => { notes.push(note); const back = await b!.evaluate(async note => { const w = window as any, { note: mine, line } = await w.net.direct.answer(note); w.line = line; w.got = { words: [], poses: 0, gone: 0 }; line.hear({ open() {}, word(t: string) { w.got.words.push(t); line.say(t); }, pose(x: ArrayBuffer) { w.got.poses++; line.pose(x); }, gone() { w.got.gone = performance.now(); } }); return mine; }, note); notes.push(back); return back; });
  const notes: string[] = [];
  const opened = await a!.evaluate(() => new Promise<number>(done => { const w = window as any, t = performance.now(); w.got = { words: [], trips: [], gone: 0, poses: 0 }; w.line = w.net.direct.call(w.carry); w.line.hear({ open: () => done(performance.now() - t), word: (t: string) => w.got.words.push(t), pose: (x: ArrayBuffer) => { w.got.poses++; w.got.trips.push(performance.now() - new Float64Array(x, 0, 1)[0]!); }, gone: () => { w.got.gone = performance.now(); done(-1); } }); }));
  check('the line stands', opened > 0 && opened < 2000, `after ${Math.round(opened)} ms`); check('nobody outside is asked: only addresses of this computer', notes.length === 2 && notes.every(n => n.split('\n').filter(l => l.startsWith('a=candidate')).every(l => / typ host/.test(l))), notes.map(n => n.length + ' letters').join(', '));
  const run = (n: number, ms: number) => a!.evaluate(([n, ms]) => new Promise<{ words: string[]; poses: number; trip: number }>(done => { const w = window as any; w.got.words.length = w.got.trips.length = w.got.poses = 0; let i = 0; const x = new ArrayBuffer(340); const beat = setInterval(() => { new Float64Array(x, 0, 1)[0] = performance.now(); w.line.pose(x); w.line.say(String(i)); if (++i === n) { clearInterval(beat); setTimeout(() => done({ words: [...w.got.words], poses: w.got.poses, trip: w.got.trips.sort((p: number, q: number) => p - q)[w.got.trips.length >> 1] }), 800); } }, ms); }), [n, ms] as const);
  const good = await run(300, 16); check('all words there and back, in order', good.words.join() === Array.from({ length: 300 }, (_, i) => i).join()); check('poses there and back', good.poses >= 297, `${good.poses} of 300, ${good.trip.toFixed(1)} ms`);
  for (const p of [a!, b!]) await p.evaluate(() => Object.assign((window as any).net.trouble, { delay: 50, jitter: 10, loss: 0.02 }));
  const bad = await run(200, 16); check('a bad line: the words in order all the same', bad.words.join() === Array.from({ length: 200 }, (_, i) => i).join()); check('and the poses late, some lost', bad.poses < 200 && bad.poses > 170 && bad.trip > 95 && bad.trip < 140, `${bad.poses} of 200, ${bad.trip.toFixed(1)} ms`);
  for (const p of [a!, b!]) await p.evaluate(() => Object.assign((window as any).net.trouble, { delay: 0, jitter: 0, loss: 0 }));
  await b!.evaluate(() => { const t = performance.now(); while (performance.now() - t < 6000); }); await a!.waitForTimeout(300); check('a page that is busy for six seconds is not gone', await a!.evaluate(() => (window as any).got.gone === 0));
  const from = await a!.evaluate(() => performance.now()); await browsers[1]!.close(); await a!.waitForFunction('window.got.gone', null, { timeout: 12000 }).catch(() => {}); const gone = await a!.evaluate(() => (window as any).got.gone as number); check('a computer that is switched off is', gone > 0 && gone - from < 8000, `after ${Math.round(gone - from)} ms`);
} catch (e) { wrong++; console.log('STOPPED:', String((e as Error).stack ?? e).slice(0, 900)); }
finally { for (const x of browsers) await x.close().catch(() => {}); server.stop(true); }
console.log(wrong ? `${wrong} things are wrong` : 'all well'); process.exit(wrong ? 1 : 0);
