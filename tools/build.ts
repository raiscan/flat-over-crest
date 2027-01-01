/**
 * The finished game, in two shapes:  bun tools/build.ts [--web] [--offline]   (both by default, into dist/)   --mp3: keep the original MP3 frames   --plain: code with its names, for tools/load.ts --profile
 *   dist/web/       index.html + app.js + opening.js + data.js + assets/  for any web server or a hosted page
 *   dist/offline/   a folder to double-click: "Flat Over Crest.html" + files/ ; the same again as a .zip
 * With ffmpeg the build checks the co-driver's recordings and keeps a single copy of calls that several stages use.
 * Models are squeezed (src/gfx/geo.ts); they, and whatever small things are always wanted together, travel in text packs, large pictures alone; fonts sit in data.js, notes about sources become CREDITS.txt.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { bind } from '../src/shared/book.ts';
import { isFine } from '../src/shared/files.ts';
import { makePack, plainOf } from '../src/shared/letters.ts';
import { CIRCUITS, DUST, CO_DRIVERS, PLACES, type PlaceId } from '../src/contracts.ts';
import { commonBanks } from '../src/audio/library.ts';
import { factsOf } from '../src/shared/places.ts';
import { VOICE_WORDS } from '../src/audio/voice.ts';
import { calls, encodeRadio, hasLame, radio, RADIO_RATE, READER_TOP } from './recordings.ts';
import { arrange, tour, wardrobe } from './books.ts';
import { GROUNDS } from '../src/gfx/places.ts';
import { kindsOf } from '../src/stage/species.ts';
import { gameScripts, ROOT, workerScript } from './bundle.ts';
import { REDRAWN } from './levels.ts';
import { buildOf, stamped } from './stamp.ts';
import { crowdSheet, lighter, lightModel, lightText, several } from './lighter.ts';

const args = process.argv.slice(2), both = !args.includes('--web') && !args.includes('--offline'), web = both || args.includes('--web'), offline = both || args.includes('--offline');
const build = buildOf(ROOT); if (!build) console.log('No git here, so this game gets no build code.'); // asked before anything is read: what changes meanwhile is a change
const A = join(ROOT, 'assets'), D = join(ROOT, 'dist'), mb = (n: number) => (n / 1e6).toFixed(1) + ' MB', b64 = (b: Uint8Array) => Buffer.from(b).toString('base64');
const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(dir, e.name)) : [relative(A, join(dir, e.name)).replaceAll('\\', '/')]).sort();
const put = (file: string, data: string | Uint8Array) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, data); return typeof data === 'string' ? Buffer.byteLength(data) : data.length; };
const t0 = performance.now(), notes = /(\.(md|txt)|materials-src\.json)$/i;
const table = (f: string) => JSON.parse(readFileSync(join(A, f), 'utf8'));
/** Leave out only things named in the tables and absent from every stage. Several kinds can
 * share a model or a picture, and a circuit can borrow the ground of another place. */
const stands = new Map<string, Set<PlaceId>>(), known = new Set<string>();
const kinds: [string, string[]][] = [
  ...table('plants/plants.json').variants.map((v: { name: string; file: string; materials: Record<string, Record<string, string>> }): [string, string[]] =>
    [v.name, [v.file, ...Object.values(v.materials).flatMap(t => Object.values(t))].map(f => 'plants/' + f)]),
  ...Object.entries(table('rocks/rocks.json') as Record<string, { file?: string; textures: Record<string, string> }>).flatMap(([name, r]): [string, string[]][] =>
    r.file ? [[name, [r.file, ...Object.values(r.textures)].map(f => 'rocks/' + f)]] : []),
];
for (const [, files] of kinds) for (const f of files) known.add(f);
for (const p of PLACES) {
  const here = new Set(kindsOf(p)), add = (f: string) => stands.set(f, (stands.get(f) ?? new Set()).add(p));
  for (const [k, files] of kinds) if (here.has(k)) files.forEach(add);
  for (const layer of GROUNDS[p].layers) add('ground/' + layer.name);
  const facts = factsOf(p);
  for (const n of [facts?.bed ?? p, facts?.heard?.clip]) if (n) add('audio/' + n + '.mp3');
}
for (const old of ['menu', 'results']) known.add(`audio/${old}.mp3`); // the game plays its own scores there now; these are only kept to compare
const SET = /_(col|nrh|nrm|ra|mat|base|gain)\.(webp|jpg|png)$/;
let all = walk(A).filter(f => /^ground\//.test(f) && SET.test(f) ? stands.has(f.replace(SET, '')) : !known.has(f) || stands.has(f));
const places = (f: string) => [...stands.get(f) ?? []].join('-');

// models: plants and rocks by the places they stand in, one pack per car (its full shape, and behind it lists that say what of it makes the smaller ones), one per file of roadside things and animals
// Keep neighbouring choices in one small pack. The ordinary garage never asks for any of these.
const packOf = (f: string) => f.startsWith('onesies/') ? wardrobe(f) : f.startsWith('car/') ? f.replace(/\/[^/]+$/, '/model.txt') : f.startsWith('props/homes-') ? 'props/homes.txt' : f.startsWith('props/crowd-') ? 'props/crowd.txt' : f.startsWith('props/') || f.startsWith('animals/') ? f.replace(/\.glb$/, '.txt') : f.split('/')[0] + '/models.txt';
const packs: Record<string, Record<string, string | Uint8Array>> = {}, where: Record<string, string> = {}; let before = 0;
const smaller = (f: string): string[] => f.startsWith('car/') && f.endsWith('/car.glb') && !REDRAWN.test(f) ? [1, 2].map(k => f.replace('.glb', `_lod${k}.glb`)).filter(l => all.includes(l)) : [], out: Record<string, Record<string, [string, number]>> = {}; // the second: which models come out of another one, by pack
const people = await crowdSheet(f => readFileSync(join(A, f)));
const shapes = new Map<string, Uint8Array>(), told = new Set(all.flatMap(smaller)); await several(all.filter(f => f.endsWith('.glb') && !told.has(f)).map(f => async () => { const raws = [f, ...smaller(f)].map(l => readFileSync(join(A, l))); before += raws.reduce((a, b) => a + b.length, 0); shapes.set(f, await lightModel(f, raws[0], raws.slice(1), people)); }));
// A stage only brings the plants and rocks that stand there. Small groups travel together. Judge by the source files, so a change in compression cannot move trees between packs.
const woods = new Map<string, string>();
for (const [at, files] of Map.groupBy([...shapes.keys()].filter(f => /^(plants|rocks)\//.test(f)), places)) {
  const own = at && files.reduce((a, f) => a + statSync(join(A, f)).size, 0) >= 1.33e6;
  for (const f of files) woods.set(f, `plants/${own ? at : 'models'}.txt`);
}
for (const f of [...shapes.keys()].sort()) { const pack = where[f] = woods.get(f) ?? packOf(f); (packs[pack] ??= {})[f] = shapes.get(f)!; smaller(f).forEach((l, i) => { where[l] = pack; (out[pack] ??= {})[l] = [f, i + 1]; }); }
// Things that are wanted together travel together. Keep the same grouping as the game grows:
// a change to one car must not make the player fetch every other car again.
const MOST = 512, WHOLE = 256 * 2 ** 20, twins: Record<string, string> = {}, print = (b: string | Uint8Array) => createHash('sha256').update(b).digest('hex').slice(0, 16);
const books: Record<string, Uint8Array> = {}, parts: Record<string, [number, number]> = {};
const useRadio = !args.includes('--mp3') && hasLame(), recorded = new Set<string>(); if (!useRadio && !args.includes('--mp3')) console.warn('ffmpeg without libmp3lame, or none at all: the co-drivers keep their studio recordings, 20 MB more');
for (const f of all.filter(f => /^audio\/voices\/[^/]+\/codriver\.json$/.test(f))) {
  const dir = f.slice(0, -'codriver.json'.length), sheet = table(f), take = (name: string) => readFileSync(join(A, dir + name + '.mp3'));
  // A new player needs only the first voice's list. Keep the rest in small groups.
  const who = CO_DRIVERS.findIndex(id => dir === 'audio/voices/' + id + '/');
  const index = who <= 0 ? dir + 'index.txt' : 'audio/voices/index-' + Math.ceil(who / 4) + '.txt';
  const encoded = useRadio && await radio(sheet, take);
  if (encoded) {
    const entries = packs[where[f] = index] ??= {};
    entries[f] = JSON.stringify(encoded.sheet);
    where[dir + 'radio.json'] = index;
    entries[dir + 'radio.json'] = JSON.stringify(encoded.cuts);
    for (const name of Object.keys(encoded.cuts)) recorded.add(dir + name + '.mp3');
    books[dir + 'radio.mp3'] = encoded.bytes;
    if (sheet[VOICE_WORDS]) { const words = dir + VOICE_WORDS + '.mp3'; recorded.add(words); books[words] = await encodeRadio(take(VOICE_WORDS), RADIO_RATE, READER_TOP); }
    continue;
  }
  const bank = await calls(sheet, take, n => 'calls-' + tour(n.split('-')[1]) + '.mp3');
  if (!bank) { console.warn(dir + 'keeping original recordings (need ffmpeg and 16 kHz mono banks)'); continue; }
  const entries: (typeof packs)[string] = packs[where[f] = index] ??= {};
  entries[f] = JSON.stringify(bank.sheet);
  for (const [n, t] of Object.entries(bank.tracks)) { const path = dir + n + '.mp3'; where[path] = index; entries[path] = JSON.stringify(t); }
  for (const [n, b] of Object.entries(bank.files)) books[dir + n] = b;
}
const first = new Map<string, string>(); for (const f of all) if (/\.(webp|jpg|png)$/.test(f)) {
  const b = readFileSync(join(A, f)); if (b.length < 12e3) continue; const id = print(b), one = first.get(id); if (one) twins[f] = one; else first.set(id, f);
}
const light = await lighter(all.filter(f => !twins[f]), f => readFileSync(join(A, f)), twins, people), read = (f: string): Uint8Array => light.files.get(f) ?? readFileSync(join(A, f)); all = [...new Set([...all.filter(f => !light.gone.has(f)), ...light.files.keys()])].sort();
for (const [f, one] of Object.entries(twins)) twins[f] = light.renamed[one] ?? one; Object.assign(twins, light.renamed); const owners = new Map<string, Set<string>>(); /* of what several have in common */ const owner = (f: string) => f.split('/').slice(0, 2).join('/');
for (const [f, one] of Object.entries(twins)) if (!light.renamed[f]) { const name = light.folds[one]?.[0] ?? one, o = owners.get(name) ?? new Set([owner(name)]); owners.set(name, o.add(owner(f))); }
const families = new Map<string, string>(); /** one pack for all pictures that belong to the same cars, one for the fine ones among them */
const family = (f: string): string | null => { const o = owners.get(f); if (!o || o.size < 2) return null; const key = [...o].sort().join() + isFine(f); if (!families.has(key)) families.set(key, `car/shared-${families.size + 1}${isFine(f) ? '/full' : ''}.txt`); return families.get(key)!; };
const sets: Record<string, number> = {}; for (const f of all) if (SET.test(f)) sets[f.replace(SET, '')] = (sets[f.replace(SET, '')] ?? 0) + read(f).length;
// Name each group after its first member. Ground, plants and rocks can share a book
// when they turn up at exactly the same places, even if another road is added later.
const together = new Map<string, string>();
const byPlace = (f: string, use: string) => {
  if (!together.has(use)) together.set(use, f + '.txt');
  return together.get(use)!;
};
const ride = (f: string): string | null => {
  if (f.startsWith('onesies/')) return wardrobe(f);
  const beside = f.replace(/\.\w+$/, '.txt'), own = packs[beside] && !all.includes(beside);
  const [, car] = /^(car\/[^/]+\/)/.exec(f) ?? [], [, list] = /^(ui\/(?:cars|places))\//.exec(f) ?? [], [, who, call, place] = /^(audio\/voices\/[^/]+\/)(codriver\.json|hello\.mp3|voice-([a-z]+)-\d+\.mp3)$/.exec(f) ?? [];
  if (/^(animals|plants|rocks|sky|ground)\/\1\.json$/.test(f)) return 'scenery.txt';
  if (/^fx\/puff_[ab]\.webp$/.test(f)) return 'fx/puffs.txt';
  if (/^lava\/crust_[ab]\.jpg$/.test(f)) return 'lava/crust.txt';
  if (commonBanks.some(n => f === 'audio/' + n + '.mp3')) return 'audio/road.txt';
  if (f.startsWith('audio/') && places(f)) return byPlace(f.slice(0, -4) + '-sounds', 'sounds-' + places(f));
  if (CIRCUITS.some(p => f === 'ui/stages/' + p + '-1.webp')) return 'ui/circuits.txt';
  if (DUST.some(p => f === 'ui/stages/' + p + '-1.webp')) return 'ui/dust.txt'; // all eight stand on one page
  if (/^ui\/stages\/(strip-\d|topfuel)\.webp$/.test(f)) return 'ui/strips.txt';
  const same = family(f); if (same) return same; if (car) return car + (isFine(f) ? 'full.txt' : 'model.txt'); if (list) return list + '.txt'; if (call) return place ? `${who}calls-${tour(place)}.txt` : `audio/voices/${call === 'hello.mp3' ? 'hello' : 'who'}.txt`; if (own) return beside;
  if (!SET.test(f) || !/^(ground|plants|rocks|animals|sky)\//.test(f)) return null; const set = f.replace(SET, ''), folder = set.split('/')[0];
  const used = places(folder === 'ground' ? set : set + '_col.webp');
  return used ? byPlace(set, used) : set.startsWith('plants/') && sets[set] < 48e3 ? 'plants/models.txt' : set + '.txt';
};
const loose = all.filter(f => !recorded.has(f) && !/\.(glb|woff2)$/.test(f) && !notes.test(f) && !twins[f] && !where[f]);
const seats = arrange(packs, new Map(loose.flatMap(f => { const p = ride(f); return p ? [[f, p] as const] : []; })), read), inside = new Map<string, string[]>();
for (const [f, pack] of seats) { if (all.includes(pack)) throw new Error(`${pack} is a file of its own`); where[f] = pack; if (pack.endsWith('.txt')) (packs[pack] ??= {})[f] = f.endsWith('.json') ? readFileSync(join(A, f), 'utf8') : read(f); else inside.set(pack, [...inside.get(pack) ?? [], f]); }
for (const [name, files] of inside) {
  if (name.endsWith('.webp')) { const b = bind(files.map(read)); books[name] = b.book; files.forEach((f, i) => { parts[f] = b.parts[i]; }); } else { let at = 0; for (const f of files) parts[f] = [at, at += read(f).length]; books[name] = Buffer.concat(files.map(read)); }
}
const plains: Record<string, Uint8Array> = {}; await several(Object.entries(packs).map(([k, v]) => async () => { const b = plainOf(v); if (b.length) plains[k] = await lightText(b); }));
const texts: Record<string, string> = Object.fromEntries(Object.entries(packs).map(([k, v]) => [k, makePack(v, out[k], plains[k])])), after = Object.values(texts).reduce((a, t) => a + t.length, 0);
console.log(`${Object.keys(texts).length} packs, ${mb(after)} of text: models (${mb(before)} before) and ${Object.values(where).filter(p => p.endsWith('.txt')).length - shapes.size} other files; ${Object.keys(books).length} books, ${mb(Object.values(books).reduce((a, b) => a + b.length, 0))}, with ${Object.keys(parts).length} pictures and recordings`);

const fonts = Object.fromEntries(all.filter(f => f.endsWith('.woff2')).map(f => [f, b64(readFileSync(join(A, f)))])), files = loose.filter(f => !where[f]);
const { app, opening } = await gameScripts('src/play.ts', !args.includes('--plain')), js = (v: unknown) => JSON.stringify(v).replaceAll('</', '<\\/');
// The pictures may finish in any order, including on a warm cache.
const ordered = (o: object) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
const data = `globalThis.__PACKS__=${js(where)};globalThis.__PARTS__=${js(parts)};globalThis.__TWINS__=${js(ordered(twins))};globalThis.__FOLDS__=${js(ordered(light.folds))};globalThis.__FILES__=${js(fonts)};\n${await workerScript(true)}`;
/** the hosted page keeps what it has fetched under these: see files.ts */
const prints = Object.fromEntries([...Object.entries(texts).map(([f, t]) => [f, print(t)]), ...Object.entries(books).map(([f, b]) => [f, print(b)]), ...files.map(f => [f, print(read(f))])]);
const about = 'A realistic point-to-point rally driving game that runs in the browser. Pick a place, from wet forest gravel to an Arctic night and an Alpine pass, choose a car and drive the stage against the clock while a co-driver calls the corners. Medals bring coins, cups and new cars. Stages can also be made at random. Photo-real look with reflections, dust, rain and snow; works with a controller, keyboard or touch. Also known as: rally simulator, stage rally, time trial, 3D driving game.';
const page = stamped(readFileSync(join(ROOT, 'src/index.html'), 'utf8').replace('</title>', `</title>\n<meta name="claude:search" content="${about}">`).replace(', viewport-fit=cover', ''), build);
const swap = (html: string, with_: string) => { const a = '<script src="./workers.js"></script>\n<script type="module" src="./app.js"></script>'; if (!html.includes(a)) throw new Error('index.html has changed'); return html.replace(a, () => with_); };
const credits = readFileSync(join(ROOT, 'docs/CREDITS.txt'), 'utf8');

if (web) {
  const W = join(D, 'web'); rmSync(W, { recursive: true, force: true }); let size = 0, count = 0; const add = (n: number) => { size += n; count++; };
  add(put(join(W, 'index.html'), swap(page, '<script src="./data.js"></script>\n<script src="./app.js"></script>'))); add(put(join(W, 'data.js'), `globalThis.__PRINTS__=${js(prints)};${data}`)); add(put(join(W, 'app.js'), app)); add(put(join(W, 'opening.js'), opening)); add(put(join(W, 'CREDITS.txt'), credits));
  for (const [f, t] of [...Object.entries(texts), ...Object.entries(books)]) add(put(join(W, 'assets', f), t));
  for (const f of files) add(put(join(W, 'assets', f), read(f)));
  console.log(`dist/web: ${count} files, ${mb(size)}; app.js ${mb(app.length)}, data.js ${mb(data.length)}`); if (count > MOST || size > WHOLE) { console.error(`too much for a hosted page: ${count} files, at most ${MOST}; ${size} bytes, at most ${WHOLE}`); process.exitCode = 3; /* everything is written and works, only not on a hosted page: tools/lan.ts knows this number */ }
}
if (offline) {
  const O = join(D, 'offline', 'Flat Over Crest'); rmSync(join(D, 'offline'), { recursive: true, force: true }); let size = 0, count = 0; const add = (n: number) => { size += n; count++; };
  const script = (path: string, value: string) => add(put(join(O, 'files', path + '.js'), `(globalThis.__FILES__??={})[${JSON.stringify(path)}]=${JSON.stringify(value)};`));
  add(put(join(O, 'Flat Over Crest.html'), swap(page, '<script>globalThis.__DATA__="files/";</script>\n<script src="files/data.js"></script>\n<script src="files/app.js"></script>'))); add(put(join(O, 'files/data.js'), data)); add(put(join(O, 'files/app.js'), app)); add(put(join(O, 'files/opening.js'), opening)); add(put(join(O, 'Credits.txt'), credits));
  add(put(join(O, 'Read me.txt'), readFileSync(join(ROOT, 'docs/READ-ME.txt'), 'utf8')));
  for (const [f, t] of Object.entries(texts)) script(f, '=' + t); for (const [f, b] of Object.entries(books)) script(f, b64(b));
  for (const f of files) script(f, f.endsWith('.json') ? '=' + readFileSync(join(A, f), 'utf8') : b64(read(f)));
  console.log(`dist/offline: ${count} files, ${mb(size)}`);
  const zip = join(D, 'Flat-Over-Crest.zip'); if (existsSync(zip)) rmSync(zip); const z = Bun.spawnSync(process.platform === 'win32' ? [`${process.env.SystemRoot}/System32/tar.exe`, '-a', '-cf', zip, 'Flat Over Crest'] : ['python3', '-m', 'zipfile', '-c', zip, 'Flat Over Crest'], { cwd: join(D, 'offline') }); if (z.exitCode) throw new Error('zip failed: ' + z.stderr); console.log(`dist/Flat-Over-Crest.zip: ${mb(statSync(zip).size)}`);
}
console.log(`built in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
