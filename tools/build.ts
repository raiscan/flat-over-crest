/**
 * The finished game, in two shapes:  bun tools/build.ts [--web] [--offline]   (both by default, into dist/)
 *   dist/web/       index.html + app.js + data.js + assets/  for any web server or a hosted page
 *   dist/offline/   a folder to double-click: "Flat Over Crest.html" + files/ ; the same again as a .zip
 * Models are squeezed (src/gfx/geo.ts) into text packs, fonts sit in data.js, notes about sources become CREDITS.txt.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { MeshoptEncoder } from 'meshoptimizer';
import { parseGLB } from '../src/gfx/glb.ts';
import { packNodes } from '../src/gfx/geo.ts';
import { bundle, ROOT, workerScript } from './bundle.ts';

const args = process.argv.slice(2), both = !args.includes('--web') && !args.includes('--offline'), web = both || args.includes('--web'), offline = both || args.includes('--offline');
const A = join(ROOT, 'assets'), D = join(ROOT, 'dist'), mb = (n: number) => (n / 1e6).toFixed(1) + ' MB', b64 = (b: Uint8Array) => Buffer.from(b).toString('base64');
const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(dir, e.name)) : [relative(A, join(dir, e.name))]).sort();
const put = (file: string, data: string | Uint8Array) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, data); return typeof data === 'string' ? Buffer.byteLength(data) : data.length; };
const t0 = performance.now(), all = walk(A), notes = /(\.(md|txt)|materials-src\.json)$/i;

// models: one pack for all plants, one for all rocks, one per car, one per file of roadside things and animals
await MeshoptEncoder.ready; const packOf = (f: string) => f.startsWith('car/') ? f.replace(/\/[^/]+$/, '/model.json') : f.startsWith('props/') || f.startsWith('animals/') ? f.replace(/\.glb$/, '.json') : f.split('/')[0] + '/models.json';
const packs: Record<string, Record<string, string>> = {}, where: Record<string, string> = {}; let before = 0;
for (const f of all.filter(f => f.endsWith('.glb'))) {
  const raw = readFileSync(join(A, f)), small = deflateRawSync(packNodes(parseGLB(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length) as ArrayBuffer), i => MeshoptEncoder.reorderMesh(i, true, true)), { level: 9 });
  (packs[where[f] = packOf(f)] ??= {})[f] = b64(small); before += raw.length;
}
const texts: Record<string, string> = Object.fromEntries(Object.entries(packs).map(([k, v]) => [k, JSON.stringify(v)])), after = Object.values(texts).reduce((a, t) => a + t.length, 0);
console.log(`models: ${mb(before)} -> ${mb(after)} of text in ${Object.keys(texts).length} packs`);

const fonts = Object.fromEntries(all.filter(f => f.endsWith('.woff2')).map(f => [f, b64(readFileSync(join(A, f)))])), files = all.filter(f => !f.endsWith('.glb') && !f.endsWith('.woff2') && !notes.test(f));
const app = await bundle('src/play.ts', { minify: true, format: 'iife' }), js = (v: unknown) => JSON.stringify(v).replaceAll('</', '<\\/');
const data = `globalThis.__PACKS__=${js(where)};globalThis.__FILES__=${js(fonts)};\n${await workerScript(true)}`;
const about = 'A realistic point-to-point rally driving game that runs in the browser. Pick one of five places, from wet forest gravel to an Arctic night and an Alpine pass, choose a car and drive the stage alone against the clock while a co-driver calls the corners. Stages can also be made at random. Photo-real look with reflections, dust, rain and snow; works with a controller, keyboard or touch. Also known as: rally simulator, stage rally, time trial, 3D driving game.';
const page = readFileSync(join(ROOT, 'src/index.html'), 'utf8').replace('</title>', `</title>\n<meta name="claude:search" content="${about}">`).replace(', viewport-fit=cover', '');
const swap = (html: string, with_: string) => { const a = '<script src="./workers.js"></script>\n<script type="module" src="./app.js"></script>'; if (!html.includes(a)) throw new Error('index.html has changed'); return html.replace(a, () => with_); };
const credits = readFileSync(join(ROOT, 'docs/CREDITS.txt'), 'utf8');

if (web) {
  const W = join(D, 'web'); rmSync(W, { recursive: true, force: true }); let size = 0, count = 0; const add = (n: number) => { size += n; count++; };
  add(put(join(W, 'index.html'), swap(page, '<script src="./data.js"></script>\n<script src="./app.js"></script>'))); add(put(join(W, 'data.js'), data)); add(put(join(W, 'app.js'), app)); add(put(join(W, 'CREDITS.txt'), credits));
  for (const [f, t] of Object.entries(texts)) add(put(join(W, 'assets', f), t));
  for (const f of files) { const to = join(W, 'assets', f); mkdirSync(dirname(to), { recursive: true }); copyFileSync(join(A, f), to); add(statSync(to).size); }
  console.log(`dist/web: ${count} files, ${mb(size)}; app.js ${mb(app.length)}, data.js ${mb(data.length)}`);
}
if (offline) {
  const O = join(D, 'offline', 'Flat Over Crest'); rmSync(join(D, 'offline'), { recursive: true, force: true }); let size = 0, count = 0; const add = (n: number) => { size += n; count++; };
  const script = (path: string, value: string) => add(put(join(O, 'files', path + '.js'), `(globalThis.__FILES__??={})[${JSON.stringify(path)}]=${JSON.stringify(value)};`));
  add(put(join(O, 'Flat Over Crest.html'), swap(page, '<script>globalThis.__DATA__="files/";</script>\n<script src="files/data.js"></script>\n<script src="files/app.js"></script>'))); add(put(join(O, 'files/data.js'), data)); add(put(join(O, 'files/app.js'), app)); add(put(join(O, 'Credits.txt'), credits));
  add(put(join(O, 'Read me.txt'), readFileSync(join(ROOT, 'docs/READ-ME.txt'), 'utf8')));
  for (const [f, t] of Object.entries(texts)) script(f, '=' + t);
  for (const f of files) script(f, f.endsWith('.json') ? '=' + readFileSync(join(A, f), 'utf8') : b64(readFileSync(join(A, f))));
  console.log(`dist/offline: ${count} files, ${mb(size)}`);
  const zip = join(D, 'Flat-Over-Crest.zip'); if (existsSync(zip)) rmSync(zip); const z = Bun.spawnSync(['python3', '-m', 'zipfile', '-c', zip, 'Flat Over Crest'], { cwd: join(D, 'offline') }); if (z.exitCode) throw new Error('zip failed: ' + z.stderr); console.log(`dist/Flat-Over-Crest.zip: ${mb(statSync(zip).size)}`);
}
console.log(`built in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
