import { afterAll, beforeAll, expect as check, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { bind } from '../../src/shared/book.ts';
import { packNodes } from '../../src/gfx/geo.ts';
import type { Node } from '../../src/gfx/glb.ts';
import { levels } from '../../src/gfx/levels.ts';
import { fromLetters, makePack, openPack, plainOf, toLetters } from '../../src/shared/letters.ts';
import { deflateRawSync } from 'node:zlib';

/** a line that answers when we say so */
interface Call { path: string; answer(text: string): void; broken(): void; hungUp: boolean }
let calls: Call[] = []; const kept = new Map<string, Response>(), g = globalThis as any, before = { fetch: g.fetch, caches: g.caches, document: g.document };
const print = (t: string) => createHash('sha256').update(t).digest('hex').slice(0, 16), rest = () => new Promise(r => setTimeout(r, 5)), text = (b: ArrayBuffer) => new TextDecoder().decode(b), bytes = (t: string) => new TextEncoder().encode(t);
const asked = () => calls.filter(c => !c.hungUp).map(c => c.path), find = (p: string) => calls.findLast(c => c.path === p && !c.hungUp)!;
const late = (p: Promise<unknown>) => p.then(() => 'came', e => (e as Error).constructor.name);
let files: typeof import('../../src/shared/files.ts');

beforeAll(async () => {
  g.document = { baseURI: 'https://game.test/' };
  g.__PRINTS__ = { 'sky/kept.jpg': print('kept'), 'sky/changed.jpg': print('new'), 'sky/a.jpg': 'x', 'sky/b.jpg': 'x' };
  g.caches = { open: async () => ({ keys: async () => [...kept.keys()].map(url => ({ url })), match: async (u: string) => kept.get(new URL(u, g.document.baseURI).href)?.clone(), put: async (u: string, r: Response) => { kept.set(new URL(u, g.document.baseURI).href, r); }, delete: async (u: string) => kept.delete(u) }) };
  g.fetch = (url: string, o: { signal: AbortSignal }) => new Promise((done, fail) => {
    const call: Call = { path: url.replace('assets/', ''), answer: t => done(new Response(t)), broken: () => fail(new Error('line broke')), hungUp: false }; calls.push(call);
    o.signal.addEventListener('abort', () => { call.hungUp = true; fail(o.signal.reason); });
  });
  kept.set('https://game.test/assets/sky/old.jpg?0123', new Response('old'));
  const own = '../../src/shared/files.ts?own'; files = await import(own); // a copy for this test alone: whether files can be kept is only asked once
});
afterAll(() => { Object.assign(g, before); delete g.__PRINTS__; });

test('the car goes first, and what may be wanted later makes room and comes back', async () => {
  calls = []; const later = late(files.fetchAhead('sky/later.jpg')); await rest(); check(asked()).toEqual(['sky/later.jpg']);
  const stage = files.fetchBytes('sky/stage.jpg'), car = files.fetchBytes('car/x/model.txt'); await rest();
  check(asked()).toEqual(['car/x/model.txt']); // the later one has been hung up, the stage waits
  find('car/x/model.txt').answer('car'); check(text(await car)).toBe('car'); await rest(); check(asked()).toContain('sky/stage.jpg');
  find('sky/stage.jpg').answer('stage'); await stage; await rest(); find('sky/later.jpg').answer('later'); check(await later).toBe('came');
});

test('sound banks leave room for the car’s fine detail, and the scenery overlaps the last file', async () => {
  calls = [];
  const banks = ['audio/road.mp3', 'audio/menu.mp3'], stage = files.fetchBytes('ground/track.webp'), sounds = banks.map(f => files.fetchBytes(f));
  await rest(); check(asked()).toEqual(banks);
  const path = 'car/x/full.txt', fine = files.fetchBytes(path, files.RANK.soon);
  await rest(); check(asked()).toEqual([...banks, path]);
  for (const f of banks) find(f).answer('bank');
  await Promise.all(sounds); await rest(); check(asked()).toEqual([...banks, path, 'ground/track.webp']);
  find(path).answer('car'); find('ground/track.webp').answer('gravel'); await Promise.all([fine, stage]);
});

test('another stage overtakes: the first is given up, what both need is not fetched twice', async () => {
  calls = []; const only = late(files.fetchBytes('sky/a.jpg')), both = late(files.fetchBytes('sky/b.jpg')); await rest(); check(asked()).toEqual(['sky/a.jpg', 'sky/b.jpg']);
  files.overtake(['sky/b.jpg', 'sky/c.jpg']); check(await only).toBe('Overtaken'); check(await both).toBe('Overtaken'); await rest(); check(asked()).toEqual(['sky/a.jpg', 'sky/b.jpg', 'sky/c.jpg'].slice(1));
  const b = files.fetchBytes('sky/b.jpg'); find('sky/b.jpg').answer('b'); check(text(await b)).toBe('b'); check(calls.filter(c => c.path === 'sky/b.jpg').length).toBe(1);
  const c = files.fetchBytes('sky/c.jpg'); find('sky/c.jpg').answer('c'); await c;
  calls = []; const car = ['car/x/model.txt', 'onesies/0.txt'].map(f => files.fetchBytes(f)); await rest(); files.overtake([]); for (const f of asked()) find(f).answer('on'); check((await Promise.all(car)).map(text)).toEqual(['on', 'on']); // the co-driver on somebody's shoulders comes with the car
});

test('given up between two tries: the old try does not come back and does not harm the new one', async () => {
  calls = []; const first = late(files.fetchBytes('sky/a.jpg')); await rest(); find('sky/a.jpg').broken(); await rest();
  files.overtake([]); check(await first).toBe('Overtaken'); const again = files.fetchBytes('sky/a.jpg'); await rest(); check(calls.length).toBe(2);
  await new Promise(r => setTimeout(r, 500)); check(calls.length).toBe(2); find('sky/a.jpg').answer('a'); check(text(await again)).toBe('a');
});

test('pictures come down together, but a failed decode gives its place to another one', async () => {
  calls = []; const had = [g.Image, g.createImageBitmap], gate = Promise.withResolvers<void>();
  let askedFor = 0, decoding = 0, most = 0;
  g.Image = undefined;
  g.createImageBitmap = async () => {
    const n = ++askedFor; most = Math.max(most, ++decoding);
    await gate.promise; decoding--;
    if (n === 1) throw new Error('scratch on the picture');
    return { width: 8, height: 8 };
  };
  try {
    const photos = Array.from({ length: 7 }, (_, i) => 'plants/test-' + i + '.webp');
    const all = Promise.all(photos.map(f => late(files.fetchImage(f)))); await rest();
    check(asked()).toEqual(photos); for (const f of photos) find(f).answer('picture');
    await rest(); check(decoding).toBeGreaterThan(1); check(decoding).toBeLessThan(photos.length);
    gate.resolve(); const results = await all;
    check(results.filter(r => r === 'came').length).toBe(photos.length - 1);
    check(most).toBeLessThan(photos.length);
  } finally { gate.resolve(); [g.Image, g.createImageBitmap] = had; }
});

test('a picture nobody needs any more is not fetched another way, and one out of a pack has no other way', async () => {
  calls = []; const shown: string[] = [], had = [g.Image, g.createImageBitmap]; g.Image = class { src = ''; async decode() { shown.push(this.src); } }; g.createImageBitmap = async (x: unknown) => ({ width: 8, height: 8, of: x }); g.__PACKS__ = { 'plants/tex/leaf.webp': 'plants/tex/leaf.json' };
  try {
    const alone = late(files.fetchImage('sky/a.jpg')), packed = late(files.fetchImage('plants/tex/leaf.webp')); await rest(); files.overtake([]); check([await alone, await packed]).toEqual(['Overtaken', 'Overtaken']); check(shown).toEqual([]);
    const broken = async (p: Promise<unknown>, on: string) => { for (const wait of [5, 450, 850]) { await new Promise(r => setTimeout(r, wait)); find(on).broken(); } return p; };
    const [a, b] = await Promise.all([broken(late(files.fetchImage('sky/a.jpg')), 'sky/a.jpg'), broken(late(files.fetchImage('plants/tex/leaf.webp')), 'plants/tex/leaf.json')]); check([a, b]).toEqual(['came', 'Error']); check(shown).toEqual(['assets/sky/a.jpg']);
  } finally { [g.Image, g.createImageBitmap] = had; delete g.__PACKS__; }
});

test('whoever asks after a change of mind does not fail with what was given up before', async () => {
  let fail!: (e: Error) => void; const job = new Promise<string>((_, no) => { fail = no; }), again = async () => 'a new one';
  const before = files.sharing(job, again).catch(e => (e as Error).constructor.name); files.overtake([]); const after = files.sharing(job, again); fail(new files.Overtaken('plants/tex/leaf.webp')); check([await before, await after]).toEqual(['Overtaken', 'a new one']);
  const other = files.sharing(Promise.reject(new Error('broken')), again).catch(e => String(e)); check(await other).toBe('Error: broken');
});

test('a broken line is tried again', async () => {
  calls = []; const f = files.fetchBytes('sky/broken.jpg'); await rest(); find('sky/broken.jpg').broken(); await new Promise(r => setTimeout(r, 450)); check(calls.length).toBe(2); find('sky/broken.jpg').answer('ok'); check(text(await f)).toBe('ok');
});

test('kept for the next visit only if it is what this version expects; old versions go', async () => {
  calls = []; const good = files.fetchBytes('sky/kept.jpg'), newer = files.fetchBytes('sky/changed.jpg'); await rest(); find('sky/kept.jpg').answer('kept'); find('sky/changed.jpg').answer('newer still'); await good; await newer; await rest();
  check(text(await files.fetchBytes('sky/kept.jpg'))).toBe('kept'); check(calls.length).toBe(2); // the second time from the shelf
  const once = files.fetchBytes('sky/changed.jpg'); await rest(); check(calls.length).toBe(3); find('sky/changed.jpg').answer('new'); await once; await rest();
  await files.tidy(); check([...kept.keys()].map(k => k.replace(/.*assets\//, '').replace(/\?.*/, '')).sort()).toEqual(['sky/changed.jpg', 'sky/kept.jpg']);
});

test('expected files are handed over once and not kept', async () => {
  calls = []; files.expect(['sky/early.jpg']); await rest(); find('sky/early.jpg').answer('early'); await rest();
  await files.fetchAhead('sky/early.jpg'); // still waiting to be taken, even before the shelf has a copy
  check(text(await files.fetchBytes('sky/early.jpg'))).toBe('early'); check(calls.length).toBe(1);
  const second = files.fetchBytes('sky/early.jpg'); await rest(); check(calls.length).toBe(2); find('sky/early.jpg').answer('x'); await second;
  files.expect(['sky/spare.jpg']); await rest(); find('sky/spare.jpg').answer('1'); await rest(); files.forget(['sky/spare.jpg']); const asks = files.fetchBytes('sky/spare.jpg'); await rest(); check(calls.length).toBe(4); find('sky/spare.jpg').answer('2'); check(text(await asks)).toBe('2');
});

test('small files ride in a pack: it is fetched once, and whoever expects one of them gets the pack brought', async () => {
  calls = []; g.__PACKS__ = { 'car/x/a.glb': 'car/x/model.txt', 'car/x/tex/small.webp': 'car/x/model.txt', 'car/x/tex/table.json': 'car/x/model.txt' };
  try {
    files.expect(['car/x/tex/small.webp', 'car/x/tex/big.webp']); await rest(); check(asked()).toEqual(['car/x/model.txt', 'car/x/tex/big.webp']);
    const small = files.fetchBytes('car/x/tex/small.webp'), table = files.fetchJSON<{ gold: number }>('car/x/tex/table.json'), model = files.fetchBytes('car/x/a.glb'), big = files.fetchBytes('car/x/tex/big.webp');
    find('car/x/model.txt').answer(makePack({ 'car/x/a.glb': bytes('ABC'), 'car/x/tex/small.webp': bytes('pixels'), 'car/x/tex/table.json': '{"gold": 3, "with": "é"}' })); find('car/x/tex/big.webp').answer('large');
    check(text(await small)).toBe('pixels'); check(await table).toEqual({ gold: 3, with: 'é' } as never); check(text(await model)).toBe('ABC'); check(text(await big)).toBe('large'); check(calls.length).toBe(2);
    files.expect(['car/x/tex/small.webp']); await files.fetchAhead('car/x/a.glb'); check(text(await files.fetchBytes('car/x/tex/small.webp'))).toBe('pixels'); check(calls.length).toBe(2); // open already
    check(await files.fetchModel('car/x/tex/big.webp')).toBeNull();
  } finally { delete g.__PACKS__; }
});

test('the plain text of a pack comes squeezed as one where that is lighter, cutting lists too', async () => {
  const dir = 'audio/voices/w/', index = dir + 'index.txt', table = JSON.stringify(Array.from({ length: 40 }, (_, i) => ({ name: 'é' + i % 5, gold: 3 })));
  const inside = { [dir + 'a.json']: table, [dir + 'x.glb']: bytes('ABC'), [dir + 'b.json']: '{"last": "é"}', [dir + 'home.mp3']: JSON.stringify([['one.mp3', 1, 3]]) }, pack = makePack(inside, {}, deflateRawSync(plainOf(inside)));
  check(pack.length).toBeLessThan(makePack(inside).length / 3); check(openPack(bytes(pack).buffer).list[dir + 'a.json']).toEqual([0, bytes(table).length]);
  check(openPack(bytes(makePack({ a: '{}' }, {}, deflateRawSync(bytes('{}')))).buffer).list).toEqual({ a: [0, 2] }); // too little to squeeze
  calls = []; g.__PACKS__ = Object.fromEntries(Object.keys(inside).map(f => [f, index]));
  try {
    const all = Promise.all([files.fetchJSON(dir + 'a.json'), files.fetchJSON(dir + 'b.json'), files.fetchBytes(dir + 'x.glb'), files.fetchBytes(dir + 'home.mp3')]); await rest(); check(asked()).toEqual([index]); find(index).answer(pack);
    while (!find(dir + 'one.mp3')) await rest(); find(dir + 'one.mp3').answer('abcd');
    const [a, b, model, sound] = await all; check(a).toEqual(JSON.parse(table)); check(b).toEqual({ last: 'é' }); check(text(model)).toBe('ABC'); check(text(sound)).toBe('bc'); check(calls.length).toBe(2);
  } finally { delete g.__PACKS__; }
});

test('the shapes of a car come out of one, each is given away once, and a second car of the same kind gets its own', async () => {
  const square: Node = { name: 'door', translation: [0, 0, 0], rotation: [0, 0, 0, 1], parent: -1, parts: [{ material: 'paint', position: Float32Array.of(0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0), normal: Float32Array.of(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1), uv: null, color: null, index: Uint32Array.of(0, 1, 2, 0, 2, 3) }] };
  const l = levels(), one = l.add([square], [Uint32Array.of(0, 1, 2)]); l.add(one, [new Uint32Array(0)]); const all = deflateRawSync(l.behind(packNodes([square]))), start = 'car/s/car', names = ['.glb', '_lod1.glb', '_lod2.glb'].map(e => start + e), count = (n: Node[] | null) => n!.map(m => m.parts.map(p => p.index.length / 3));
  calls = []; g.__PACKS__ = Object.fromEntries(names.map(n => [n, 'car/s/model.txt'])); const pack = makePack({ [names[0]]: all }, { [names[1]]: [names[0], 1], [names[2]]: [names[0], 2] });
  try {
    const first = Promise.all([names[1], names[2]].map(files.fetchModel)); await rest(); check(asked()).toEqual(['car/s/model.txt']); find('car/s/model.txt').answer(pack); const [middle, small] = await first; check([middle, small].map(count)).toEqual([[[1]], [[]]]);
    const full = await files.fetchModel(names[0]), again = await files.fetchModel(names[1]), both = await Promise.all([files.fetchModel(names[0]), files.fetchModel(names[0])]); check([full, again, ...both].map(count)).toEqual([[[2]], [[1]], [[2]], [[2]]]); check(calls.length).toBe(1);
    check(new Set([full, ...both].map(n => n![0].parts[0].position)).size).toBe(3); check(again![0].parts[0].position).not.toBe(middle![0].parts[0].position);
  } finally { delete g.__PACKS__; }
});

test('pages of a book of pictures and pieces of a long recording come from one fetch each', async () => {
  const picture = (last: number) => Uint8Array.from([...bytes('RIFF'), 24, 0, 0, 0, ...bytes('WEBPVP8 '), 12, 0, 0, 0, 0, 0, 0, 0x9d, 1, 0x2a, 16, 0, 16, 0, 0, last]), { book, parts } = bind([picture(1), picture(2)]);
  calls = []; g.__PACKS__ = { 'car/x/tex/a.webp': 'car/x/model.book.webp', 'car/x/tex/b.webp': 'car/x/model.book.webp', 'audio/v/col-1.mp3': 'audio/v/col.mp3', 'audio/v/col-2.mp3': 'audio/v/col.mp3' }; g.__PARTS__ = { 'car/x/tex/a.webp': parts[0], 'car/x/tex/b.webp': parts[1], 'audio/v/col-1.mp3': [0, 5], 'audio/v/col-2.mp3': [5, 8] };
  try {
    const both = Promise.all(['car/x/tex/a.webp', 'car/x/tex/b.webp'].map(p => files.fetchBytes(p))); await rest(); check(asked()).toEqual(['car/x/model.book.webp']); find('car/x/model.book.webp').answer(book as unknown as string); check((await both).map(b => new Uint8Array(b))).toEqual([picture(1), picture(2)]);
    const said = Promise.all(['audio/v/col-1.mp3', 'audio/v/col-2.mp3'].map(p => files.fetchBytes(p))); await rest(); find('audio/v/col.mp3').answer('firstnew'); check((await said).map(text)).toEqual(['first', 'new']); check(calls.length).toBe(2);
  } finally { delete g.__PACKS__; delete g.__PARTS__; }
});

test('what two cars have in common is there once: both find it, it is brought once and belongs to the files of both', async () => {
  calls = []; g.__PACKS__ = { 'car/a/a.glb': 'car/a/model.txt', 'car/b/b.glb': 'car/b/model.txt' }; g.__TWINS__ = { 'car/b/tex/seat.webp': 'car/a/tex/seat.webp' }; g.__PRINTS__['car/a/tex/seat.webp'] = 'x';
  try {
    check(files.listing('car/a/').sort()).toEqual(['car/a/model.txt', 'car/a/tex/seat.webp']); check(files.listing('car/b/').sort()).toEqual(['car/a/tex/seat.webp', 'car/b/model.txt']);
    files.expect(['car/b/tex/seat.webp']); const seat = files.fetchBytes('car/b/tex/seat.webp'); await rest(); check(asked()).toEqual(['car/a/tex/seat.webp']); find('car/a/tex/seat.webp').answer('cloth'); check(text(await seat)).toBe('cloth');
    files.expect(['car/b/tex/seat.webp']); await rest(); find('car/a/tex/seat.webp').answer('cloth'); await rest(); files.forget(['car/b/tex/seat.webp']); const again = files.fetchBytes('car/a/tex/seat.webp'); await rest(); check(calls.length).toBe(3); find('car/a/tex/seat.webp').answer('cloth'); await again;
  } finally { delete g.__PACKS__; delete g.__TWINS__; delete g.__PRINTS__['car/a/tex/seat.webp']; }
});

test('the pictures of one sky come as one: found by any of their names, brought ahead once, let go when nobody takes anything for a while', async () => {
  calls = []; g.__PACKS__ = { 'sky/eve_base.jpg': 'sky/eve.txt', 'sky/eve_gain.jpg': 'sky/eve.txt' }; g.__PRINTS__['sky/eve.txt'] = 'x'; const real = g.setTimeout, late: (() => void)[] = [];
  g.setTimeout = (f: () => void, ms: number) => ms === 10000 ? late.push(f) : real(f, ms);
  try {
    check(files.listing('sky/eve_')).toEqual(['sky/eve.txt']); check(files.listing('sky/eve')).toEqual(['sky/eve.txt']); check(files.listing('sky/noon_')).toEqual([]);
    const pack = makePack({ 'sky/eve_base.jpg': bytes('base'), 'sky/eve_gain.jpg': bytes('gain') }), first = files.fetchAhead('sky/eve_base.jpg'); await rest(); find('sky/eve.txt').answer(pack); await first; await files.fetchAhead('sky/eve_gain.jpg'); check(calls.length).toBe(1);
    const both = Promise.all([files.fetchBytes('sky/eve_base.jpg'), files.fetchBytes('sky/eve_gain.jpg')]); await rest(); check(calls.length).toBe(2); find('sky/eve.txt').answer(pack); check((await both).map(text)).toEqual(['base', 'gain']);
    check(text(await files.fetchBytes('sky/eve_gain.jpg'))).toBe('gain'); check(calls.length).toBe(2); late.at(-1)!();
    const again = files.fetchBytes('sky/eve_base.jpg'); await rest(); check(calls.length).toBe(3); find('sky/eve.txt').answer(pack); check(text(await again)).toBe('base');
  } finally { g.setTimeout = real; delete g.__PACKS__; delete g.__PRINTS__['sky/eve.txt']; }
});

test('a pack that did not come is asked for again, and what is not in it is named', async () => {
  calls = []; g.__PACKS__ = { 'plants/tex/leaf.webp': 'plants/models.txt', 'plants/tex/lost.webp': 'plants/models.txt' };
  try {
    const first = late(files.fetchBytes('plants/tex/leaf.webp')); await rest(); files.overtake(['plants/tex/leaf.webp']); check(await first).toBe('Overtaken'); await rest();
    const again = files.fetchBytes('plants/tex/leaf.webp'), lost = files.fetchBytes('plants/tex/lost.webp').then(() => 'came', e => String(e)); find('plants/models.txt').answer(makePack({ 'plants/tex/leaf.webp': bytes('leaf') }));
    check(text(await again)).toBe('leaf'); check(await lost).toContain('plants/tex/lost.webp is not in its pack'); check(calls.length).toBe(1);
    // the new road asks in the very moment the old one is given up, when the pack does not know it yet
    calls = []; g.__PACKS__ = { 'rocks/tex/a.webp': 'rocks/models.txt' }; const old = late(files.fetchBytes('rocks/tex/a.webp')); await rest(); files.overtake([]); const now = files.fetchBytes('rocks/tex/a.webp'); check(await old).toBe('Overtaken'); await rest(); find('rocks/models.txt').answer(makePack({ 'rocks/tex/a.webp': bytes('stone') })); check(text(await now)).toBe('stone');
  } finally { delete g.__PACKS__; }
});

test('a pack that came cut short says so and is not kept: whoever asks next gets a new one', async () => {
  const inside = { 'car/y/a.json': JSON.stringify(Array.from({ length: 300 }, (_, i) => i)), 'car/y/b.bin': bytes('gearbox') }, whole = makePack(inside, {}, deflateRawSync(plainOf(inside))), paths = Object.keys(inside);
  calls = []; g.__PACKS__ = Object.fromEntries(paths.map(p => [p, 'car/y/model.txt']));
  try {
    const short = Promise.all(paths.map(p => files.fetchBytes(p).then(() => 'came', String))); await rest(); find('car/y/model.txt').answer(whole.slice(0, whole.indexOf('\n') + 9)); for (const said of await short) check(said).toContain('came cut short');
    const again = Promise.all(paths.map(p => files.fetchBytes(p))); await rest(); check(calls.length).toBe(2); find('car/y/model.txt').answer(whole); check((await again).map(text)).toEqual([inside['car/y/a.json'], 'gearbox']);
  } finally { delete g.__PACKS__; }
});

test('bytes as letters: nothing is lost, whatever the length, and every letter is one a text file may hold', () => {
  for (const n of [0, 1, 2, 12, 13, 14, 255, 4099]) {
    const b = Uint8Array.from({ length: n }, (_, i) => n === 255 ? 255 : (i * 7919 + n) >> 3 & 255), t = toLetters(b); check(t.length).toBe(Math.ceil(n * 8 / 13) * 2); check(fromLetters(t, n)).toEqual(b as never); if (n) check(() => fromLetters(t.subarray(2), n)).toThrow('missing');
    check([...t].every(c => c > 32 && c < 127 && !'"\\<'.includes(String.fromCharCode(c)))).toBe(true);
  }
  const { bytes: all, list } = openPack(bytes(makePack({ a: 'plain – text\n', b: Uint8Array.of(1, 2, 3), c: '' })).buffer); check(text(all.slice(...list.a.slice(0, 2) as [number, number]).buffer)).toBe('plain – text\n'); check([...fromLetters(all.subarray(list.b[0], list.b[1]), list.b[2]!)]).toEqual([1, 2, 3]); check(list.c[0]).toBe(list.c[1]);
});

test('one stage asks once for each recording and hears the calls in order, even when the second arrives first', async () => {
  const index = 'audio/voices/v/index.txt', dir = 'audio/voices/v/', stage = dir + 'voice-home-1.mp3', broken = dir + 'voice-home-2.mp3';
  calls = []; g.__PACKS__ = { [stage]: index, [broken]: index };
  try {
    const sound = files.fetchBytes(stage); await rest();
    find(index).answer(makePack({ [stage]: JSON.stringify([['one.mp3', 2, 4, 0, 1], ['two.mp3', 1, 3], ['one.mp3', 0, 2]]), [broken]: JSON.stringify([['three.mp3', 0, 4]]) }));
    await rest(); check(asked().sort()).toEqual([index, dir + 'one.mp3', dir + 'two.mp3']);
    find(dir + 'two.mp3').answer('xyz'); find(dir + 'one.mp3').answer('abcd');
    check(text(await sound)).toBe('cdayzab');
    const bad = late(files.fetchBytes(broken)); await rest(); find(dir + 'three.mp3').answer('abc');
    check(await bad).toBe('Error');
  } finally { delete g.__PACKS__; }
});

test('a page whose version is no longer served knows it, and a broken line or a missing file is not taken for that', async () => {
  const { fetch, __PRINTS__ } = g, asked: unknown[] = []; let answer = () => Promise.resolve(new Response('the page'));
  g.fetch = (url: string, o: RequestInit) => { asked.push([url, o.cache]); return answer(); };
  try {
    check(await files.replaced()).toBe(false); check(asked).toEqual([['https://game.test/', 'no-store']]);
    for (const status of [403, 404, 410]) { answer = async () => new Response('', { status }); check(await files.replaced()).toBe(true); }
    answer = async () => new Response('', { status: 503 }); check(await files.replaced()).toBe(false);
    answer = () => Promise.reject(new Error('no line')); check(await files.replaced()).toBe(false);
    delete g.__PRINTS__; asked.length = 0; check(await files.replaced()).toBe(false); check(asked).toEqual([]); // while developing there are no versions
  } finally { Object.assign(g, { fetch, __PRINTS__ }); }
});
