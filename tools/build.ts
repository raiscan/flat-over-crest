/**
 * The finished game, in two shapes:  bun tools/build.ts [--web] [--offline]   (both by default, into dist/)   --plain: code with its names, for tools/load.ts --profile
 *   dist/web/       index.html + app.js + data.js + assets/  for any web server or a hosted page
 *   dist/offline/   a folder to double-click: "Flat Over Crest.html" + files/ ; the same again as a .zip
 * Models are squeezed (src/gfx/geo.ts); they, and whatever small things are always wanted together, travel in text packs, large pictures alone; fonts sit in data.js, notes about sources become CREDITS.txt.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { bind } from '../src/shared/book.ts';
import { isFine } from '../src/shared/files.ts';
import { makePack } from '../src/shared/letters.ts';
import { PLACES, type PlaceId } from '../src/contracts.ts';
import { GROUNDS } from '../src/gfx/places.ts';
import { kindsOf } from '../src/stage/species.ts';
import { bundle, ROOT, workerScript } from './bundle.ts';
import { lighter, lightModel, several } from './lighter.ts';

const args = process.argv.slice(2), both = !args.includes('--web') && !args.includes('--offline'), web = both || args.includes('--web'), offline = both || args.includes('--offline');
const A = join(ROOT, 'assets'), D = join(ROOT, 'dist'), mb = (n: number) => (n / 1e6).toFixed(1) + ' MB', b64 = (b: Uint8Array) => Buffer.from(b).toString('base64');
const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(dir, e.name)) : [relative(A, join(dir, e.name)).replaceAll('\\', '/')]).sort();
const put = (file: string, data: string | Uint8Array) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, data); return typeof data === 'string' ? Buffer.byteLength(data) : data.length; };
const t0 = performance.now(), notes = /(\.(md|txt)|materials-src\.json)$/i, trodden = new Set(Object.values(GROUNDS).flatMap(g => g.layers.map(l => l.name)));
let all = walk(A); const idle = all.filter(f => /^ground\/.*_(col|nrh|ra)\./.test(f) && !trodden.has(f.slice(7).replace(/_[a-z]+\.\w+$/, ''))); all = all.filter(f => !idle.includes(f)); if (idle.length) console.log(`left out, no road has them: ${idle.map(f => f.slice(7)).join(', ')}`);

// models: plants and rocks by the places they stand in, two packs per car (what the garage shows at once, and the full shape), one per file of roadside things and animals
const packOf = (f: string) => f.startsWith('car/') ? f.replace(/\/[^/]+$/, f.endsWith('/car.glb') ? '/full.txt' : '/model.txt') : f.startsWith('props/homes-') ? 'props/homes.txt' : f.startsWith('props/') || f.startsWith('animals/') ? f.replace(/\.glb$/, '.txt') : f.split('/')[0] + '/models.txt';
const packs: Record<string, Record<string, string | Uint8Array>> = {}, where: Record<string, string> = {}; let before = 0;
const shapes = new Map<string, Uint8Array>(); await several(all.filter(f => f.endsWith('.glb')).map(f => async () => { const raw = readFileSync(join(A, f)); before += raw.length; shapes.set(f, await lightModel(f, raw)); }));
// a stage only brings the plants and rocks that stand there; what would make a very small pack comes with every stage, and so does what stands nowhere yet
const table = (f: string) => JSON.parse(readFileSync(join(A, f), 'utf8')), kinds: [string, string][] = [...(table('plants/plants.json').variants as { name: string; file: string }[]).map((v): [string, string] => [v.name, 'plants/' + v.file]), ...Object.entries(table('rocks/rocks.json') as Record<string, { file?: string }>).flatMap(([n, r]): [string, string][] => r.file ? [[n, 'rocks/' + r.file]] : [])], stands = new Map<string, Set<string>>();
for (const p of PLACES) { const here = new Set(kindsOf(p)); for (const [n, f] of kinds) if (here.has(n)) stands.set(f, (stands.get(f) ?? new Set()).add(p)); }
const woods = new Map<string, string>(); for (const [at, files] of Map.groupBy([...shapes.keys()].filter(f => /^(plants|rocks)\//.test(f)), f => [...stands.get(f) ?? []].join('-'))) for (const f of files) woods.set(f, `plants/${at && files.reduce((a, f) => a + shapes.get(f)!.length, 0) >= 180e3 ? at : 'models'}.txt`);
for (const f of [...shapes.keys()].sort()) (packs[where[f] = woods.get(f) ?? packOf(f)] ??= {})[f] = shapes.get(f)!;
// A hosted page may have MOST files and weigh WHOLE bytes and no more, and each file costs a round trip. A large JPEG travels as it is, because as text it would weigh a quarter more: how large it has to be depends on how many files there are, so that some room (ROOM) stays for what is still to come.
// Things that are always wanted together travel together, pictures as the pages of one WebP, JPEGs as one JPEG, recordings as one MP3, the rest as text, which such pages send compressed: the two halves of a car; the pictures of one surface, plant, rock, animal or sky (the smallest plants all in one);
// what one co-driver calls at TOUR places in a row; how all of them greet, and what each has recorded; the small photographs of a list. What is there twice is there once; small pictures that the same cars have in common travel together
const MOST = 512, ROOM = 480, WHOLE = 256 * 2 ** 20, TOUR = 4, twins: Record<string, string> = {}, print = (b: string | Uint8Array) => createHash('sha256').update(b).digest('hex').slice(0, 16);
const first = new Map<string, string>(); for (const f of all) if (/\.(webp|jpg|png)$/.test(f)) {
  const b = readFileSync(join(A, f)); if (b.length < 12e3) continue; const id = print(b), one = first.get(id); if (one) twins[f] = one; else first.set(id, f);
}
const light = await lighter(all.filter(f => !twins[f]), f => readFileSync(join(A, f))), read = (f: string): Uint8Array => light.files.get(f) ?? readFileSync(join(A, f)); all = [...new Set([...all.filter(f => !light.gone.has(f)), ...light.files.keys()])].sort();
for (const [f, one] of Object.entries(twins)) twins[f] = light.renamed[one] ?? one; Object.assign(twins, light.renamed); const owners = new Map<string, Set<string>>(); /* of what several have in common */ const owner = (f: string) => f.split('/').slice(0, 2).join('/');
for (const [f, one] of Object.entries(twins)) if (!light.renamed[f]) { const name = light.folds[one]?.[0] ?? one, o = owners.get(name) ?? new Set([owner(name)]); owners.set(name, o.add(owner(f))); }
const families = new Map<string, string>(); /** one pack for all pictures that belong to the same cars, one for the fine ones among them */
const family = (f: string): string | null => { const o = owners.get(f); if (!o || o.size < 2) return null; const key = [...o].sort().join() + isFine(f); if (!families.has(key)) families.set(key, `car/shared-${families.size + 1}${isFine(f) ? '/full' : ''}.txt`); return families.get(key)!; };
const SET = /_(col|nrh|nrm|ra|mat|base|gain)\.(webp|jpg|png)$/, sets: Record<string, number> = {}; for (const f of all) if (SET.test(f)) sets[f.replace(SET, '')] = (sets[f.replace(SET, '')] ?? 0) + read(f).length;
const ride = (f: string, large: number): string | null => {
  if (/\.(jpg|png)$/.test(f) && read(f).length >= large) return null; const beside = f.replace(/\.\w+$/, '.txt'), own = packs[beside] && !all.includes(beside);
  const [, car] = /^(car\/[^/]+\/)/.exec(f) ?? [], [, list] = /^(ui\/(?:cars|places))\//.exec(f) ?? [], [, who, call, place] = /^(audio\/voices\/[^/]+\/)(codriver\.json|hello\.mp3|voice-([a-z]+)-\d+\.mp3)$/.exec(f) ?? [];
  const same = family(f); if (same) return same; if (car) return car + (isFine(f) ? 'full.txt' : 'model.txt'); if (list) return list + '.txt'; if (call) return place ? `${who}calls-${1 + Math.floor(PLACES.indexOf(place as PlaceId) / TOUR)}.txt` : `audio/voices/${call === 'hello.mp3' ? 'hello' : 'who'}.txt`; if (own) return beside;
  if (!SET.test(f) || !/^(ground|plants|rocks|animals|sky)\//.test(f)) return null; const set = f.replace(SET, ''); return set.startsWith('plants/') && sets[set] < 48e3 ? 'plants/models.txt' : set + '.txt';
};
const loose = all.filter(f => !/\.(glb|woff2)$/.test(f) && !notes.test(f) && !twins[f]), start = new Set(Object.values(where)); let seats = new Map<string, string>(), large = 40e3;
/** several pictures of a pack become the pages of a book, several recordings or JPEGs one after the other one file; a single picture travels as it is */
const sorted = (seats: Map<string, string>) => {
  const groups = Map.groupBy(seats.keys(), f => seats.get(f)!); for (const [pack, files] of groups) for (const [kind, end] of [['.webp', '.book.webp'], ['.mp3', '.mp3'], ['.jpg', '.jpg']] as const) {
    const same = files.filter(f => f.endsWith(kind)); if (same.length > 1) for (const f of same) seats.set(f, pack.replace(/\.txt$/, end)); else if (kind === '.webp' && same.length && read(same[0]).length >= 12e3 || kind === '.jpg' && same.length === 1 && files.length === 1 && !packs[pack]) seats.delete(same[0]);
  } return seats;
};
for (; ; large += 20e3) { seats = sorted(new Map(loose.flatMap(f => { const p = ride(f, large); return p ? [[f, p] as const] : []; }))); if (4 + loose.length - seats.size + new Set([...start, ...seats.values()]).size <= ROOM || large > 1e6) break; }
const books: Record<string, Uint8Array> = {}, parts: Record<string, [number, number]> = {}, inside = new Map<string, string[]>();
for (const [f, pack] of seats) { if (all.includes(pack)) throw new Error(`${pack} is a file of its own`); where[f] = pack; if (pack.endsWith('.txt')) (packs[pack] ??= {})[f] = f.endsWith('.json') ? readFileSync(join(A, f), 'utf8') : read(f); else inside.set(pack, [...inside.get(pack) ?? [], f]); }
for (const [name, files] of inside) {
  if (name.endsWith('.webp')) { const b = bind(files.map(read)); books[name] = b.book; files.forEach((f, i) => { parts[f] = b.parts[i]; }); } else { let at = 0; for (const f of files) parts[f] = [at, at += read(f).length]; books[name] = Buffer.concat(files.map(read)); }
}
const texts: Record<string, string> = Object.fromEntries(Object.entries(packs).map(([k, v]) => [k, makePack(v)])), after = Object.values(texts).reduce((a, t) => a + t.length, 0);
console.log(`${Object.keys(texts).length} packs, ${mb(after)} of text: models (${mb(before)} before) and ${Object.values(where).filter(p => p.endsWith('.txt')).length - shapes.size} other files; ${Object.keys(books).length} books, ${mb(Object.values(books).reduce((a, b) => a + b.length, 0))}, with ${Object.keys(parts).length} pictures and recordings; JPEGs of ${(large / 1e3).toFixed(0)} kB and more travel alone`);

const fonts = Object.fromEntries(all.filter(f => f.endsWith('.woff2')).map(f => [f, b64(readFileSync(join(A, f)))])), files = loose.filter(f => !where[f]);
const app = await bundle('src/play.ts', { minify: !args.includes('--plain'), format: 'iife' }), js = (v: unknown) => JSON.stringify(v).replaceAll('</', '<\\/');
const data = `globalThis.__PACKS__=${js(where)};globalThis.__PARTS__=${js(parts)};globalThis.__TWINS__=${js(twins)};globalThis.__FOLDS__=${js(light.folds)};globalThis.__FILES__=${js(fonts)};\n${await workerScript(true)}`;
/** the hosted page keeps what it has fetched under these: see files.ts */
const prints = Object.fromEntries([...Object.entries(texts).map(([f, t]) => [f, print(t)]), ...Object.entries(books).map(([f, b]) => [f, print(b)]), ...files.map(f => [f, print(read(f))])]);
const about = 'A realistic point-to-point rally driving game that runs in the browser. Pick a place, from wet forest gravel to an Arctic night and an Alpine pass, choose a car and drive the stage against the clock while a co-driver calls the corners. Medals bring coins, cups and new cars. Stages can also be made at random. Photo-real look with reflections, dust, rain and snow; works with a controller, keyboard or touch. Also known as: rally simulator, stage rally, time trial, 3D driving game.';
const page = readFileSync(join(ROOT, 'src/index.html'), 'utf8').replace('</title>', `</title>\n<meta name="claude:search" content="${about}">`).replace(', viewport-fit=cover', '');
const swap = (html: string, with_: string) => { const a = '<script src="./workers.js"></script>\n<script type="module" src="./app.js"></script>'; if (!html.includes(a)) throw new Error('index.html has changed'); return html.replace(a, () => with_); };
const credits = readFileSync(join(ROOT, 'docs/CREDITS.txt'), 'utf8');

if (web) {
  const W = join(D, 'web'); rmSync(W, { recursive: true, force: true }); let size = 0, count = 0; const add = (n: number) => { size += n; count++; };
  add(put(join(W, 'index.html'), swap(page, '<script src="./data.js"></script>\n<script src="./app.js"></script>'))); add(put(join(W, 'data.js'), `globalThis.__PRINTS__=${js(prints)};${data}`)); add(put(join(W, 'app.js'), app)); add(put(join(W, 'CREDITS.txt'), credits));
  for (const [f, t] of [...Object.entries(texts), ...Object.entries(books)]) add(put(join(W, 'assets', f), t));
  for (const f of files) add(put(join(W, 'assets', f), read(f)));
  console.log(`dist/web: ${count} files, ${mb(size)}; app.js ${mb(app.length)}, data.js ${mb(data.length)}`); if (count > MOST || size > WHOLE) { console.error(`too much for a hosted page: ${count} files, at most ${MOST}; ${size} bytes, at most ${WHOLE}`); process.exitCode = 1; }
}
if (offline) {
  const O = join(D, 'offline', 'Flat Over Crest'); rmSync(join(D, 'offline'), { recursive: true, force: true }); let size = 0, count = 0; const add = (n: number) => { size += n; count++; };
  const script = (path: string, value: string) => add(put(join(O, 'files', path + '.js'), `(globalThis.__FILES__??={})[${JSON.stringify(path)}]=${JSON.stringify(value)};`));
  add(put(join(O, 'Flat Over Crest.html'), swap(page, '<script>globalThis.__DATA__="files/";</script>\n<script src="files/data.js"></script>\n<script src="files/app.js"></script>'))); add(put(join(O, 'files/data.js'), data)); add(put(join(O, 'files/app.js'), app)); add(put(join(O, 'Credits.txt'), credits));
  add(put(join(O, 'Read me.txt'), readFileSync(join(ROOT, 'docs/READ-ME.txt'), 'utf8')));
  for (const [f, t] of Object.entries(texts)) script(f, '=' + t); for (const [f, b] of Object.entries(books)) script(f, b64(b));
  for (const f of files) script(f, f.endsWith('.json') ? '=' + readFileSync(join(A, f), 'utf8') : b64(read(f)));
  console.log(`dist/offline: ${count} files, ${mb(size)}`);
  const zip = join(D, 'Flat-Over-Crest.zip'); if (existsSync(zip)) rmSync(zip); const z = Bun.spawnSync(process.platform === 'win32' ? [`${process.env.SystemRoot}/System32/tar.exe`, '-a', '-cf', zip, 'Flat Over Crest'] : ['python3', '-m', 'zipfile', '-c', zip, 'Flat Over Crest'], { cwd: join(D, 'offline') }); if (z.exitCode) throw new Error('zip failed: ' + z.stderr); console.log(`dist/Flat-Over-Crest.zip: ${mb(statSync(zip).size)}`);
}
console.log(`built in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
