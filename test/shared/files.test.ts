import { afterAll, beforeAll, expect as check, test } from 'bun:test';
import { createHash } from 'node:crypto';

/** a line that answers when we say so */
interface Call { path: string; answer(text: string): void; broken(): void; hungUp: boolean }
let calls: Call[] = []; const kept = new Map<string, Response>(), g = globalThis as any, before = { fetch: g.fetch, caches: g.caches, document: g.document };
const print = (t: string) => createHash('sha256').update(t).digest('hex').slice(0, 16), rest = () => new Promise(r => setTimeout(r, 5)), text = (b: ArrayBuffer) => new TextDecoder().decode(b);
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
  const stage = files.fetchBytes('sky/stage.jpg'), car = files.fetchBytes('car/x/model.json'); await rest();
  check(asked()).toEqual(['car/x/model.json']); // the later one has been hung up, the stage waits
  find('car/x/model.json').answer('car'); check(text(await car)).toBe('car'); await rest(); check(asked()).toContain('sky/stage.jpg');
  find('sky/stage.jpg').answer('stage'); await stage; await rest(); find('sky/later.jpg').answer('later'); check(await later).toBe('came');
});

test('another stage overtakes: the first is given up, what both need is not fetched twice', async () => {
  calls = []; const only = late(files.fetchBytes('sky/a.jpg')), both = late(files.fetchBytes('sky/b.jpg')); await rest(); check(asked()).toEqual(['sky/a.jpg', 'sky/b.jpg']);
  files.overtake(['sky/b.jpg', 'sky/c.jpg']); check(await only).toBe('Overtaken'); check(await both).toBe('Overtaken'); await rest(); check(asked()).toEqual(['sky/a.jpg', 'sky/b.jpg', 'sky/c.jpg'].slice(1));
  const b = files.fetchBytes('sky/b.jpg'); find('sky/b.jpg').answer('b'); check(text(await b)).toBe('b'); check(calls.filter(c => c.path === 'sky/b.jpg').length).toBe(1);
  const c = files.fetchBytes('sky/c.jpg'); find('sky/c.jpg').answer('c'); await c;
});

test('given up between two tries: the old try does not come back and does not harm the new one', async () => {
  calls = []; const first = late(files.fetchBytes('sky/a.jpg')); await rest(); find('sky/a.jpg').broken(); await rest();
  files.overtake([]); check(await first).toBe('Overtaken'); const again = files.fetchBytes('sky/a.jpg'); await rest(); check(calls.length).toBe(2);
  await new Promise(r => setTimeout(r, 500)); check(calls.length).toBe(2); find('sky/a.jpg').answer('a'); check(text(await again)).toBe('a');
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
  calls = []; files.expect(['sky/early.jpg']); await rest(); find('sky/early.jpg').answer('early'); await rest(); check(text(await files.fetchBytes('sky/early.jpg'))).toBe('early'); check(calls.length).toBe(1);
  const second = files.fetchBytes('sky/early.jpg'); await rest(); check(calls.length).toBe(2); find('sky/early.jpg').answer('x'); await second;
  files.expect(['sky/spare.jpg']); await rest(); find('sky/spare.jpg').answer('1'); await rest(); files.forget(['sky/spare.jpg']); const asks = files.fetchBytes('sky/spare.jpg'); await rest(); check(calls.length).toBe(4); find('sky/spare.jpg').answer('2'); check(text(await asks)).toBe('2');
});

test('small files ride in a pack: it is fetched once, and whoever expects one of them gets the pack brought', async () => {
  calls = []; g.__PACKS__ = { 'car/x/a.glb': 'car/x/model.json', 'car/x/tex/small.webp': 'car/x/model.json', 'car/x/tex/table.json': 'car/x/model.json' };
  try {
    files.expect(['car/x/tex/small.webp', 'car/x/tex/big.webp']); await rest(); check(asked()).toEqual(['car/x/model.json', 'car/x/tex/big.webp']);
    const small = files.fetchBytes('car/x/tex/small.webp'), table = files.fetchJSON<{ gold: number }>('car/x/tex/table.json'), model = files.fromPack('car/x/a.glb'), big = files.fetchBytes('car/x/tex/big.webp');
    find('car/x/model.json').answer(JSON.stringify({ 'car/x/a.glb': 'QUJD', 'car/x/tex/small.webp': btoa('pixels'), 'car/x/tex/table.json': '={"gold": 3}' })); find('car/x/tex/big.webp').answer('large');
    check(text(await small)).toBe('pixels'); check(await table).toEqual({ gold: 3 }); check(await model).toBe('QUJD'); check(text(await big)).toBe('large'); check(calls.length).toBe(2);
    files.expect(['car/x/tex/small.webp']); await files.fetchAhead('car/x/a.glb'); check(text(await files.fetchBytes('car/x/tex/small.webp'))).toBe('pixels'); check(calls.length).toBe(2); // open already
    check(await files.fromPack('car/x/tex/big.webp')).toBeNull();
  } finally { delete g.__PACKS__; }
});

test('what two cars have in common is there once: both find it, it is brought once and belongs to the files of both', async () => {
  calls = []; g.__PACKS__ = { 'car/a/a.glb': 'car/a/model.json', 'car/b/b.glb': 'car/b/model.json' }; g.__TWINS__ = { 'car/b/tex/seat.webp': 'car/a/tex/seat.webp' }; g.__PRINTS__['car/a/tex/seat.webp'] = 'x';
  try {
    check(files.listing('car/a/').sort()).toEqual(['car/a/model.json', 'car/a/tex/seat.webp']); check(files.listing('car/b/').sort()).toEqual(['car/a/tex/seat.webp', 'car/b/model.json']);
    files.expect(['car/b/tex/seat.webp']); const seat = files.fetchBytes('car/b/tex/seat.webp'); await rest(); check(asked()).toEqual(['car/a/tex/seat.webp']); find('car/a/tex/seat.webp').answer('cloth'); check(text(await seat)).toBe('cloth');
    files.expect(['car/b/tex/seat.webp']); await rest(); find('car/a/tex/seat.webp').answer('cloth'); await rest(); files.forget(['car/b/tex/seat.webp']); const again = files.fetchBytes('car/a/tex/seat.webp'); await rest(); check(calls.length).toBe(3); find('car/a/tex/seat.webp').answer('cloth'); await again;
  } finally { delete g.__PACKS__; delete g.__TWINS__; delete g.__PRINTS__['car/a/tex/seat.webp']; }
});

test('the pictures of one sky come as one: found by any of their names, brought ahead once, let go when nobody takes anything for a while', async () => {
  calls = []; g.__PACKS__ = { 'sky/eve_base.jpg': 'sky/eve.json', 'sky/eve_gain.jpg': 'sky/eve.json' }; g.__PRINTS__['sky/eve.json'] = 'x'; const real = g.setTimeout, late: (() => void)[] = [];
  g.setTimeout = (f: () => void, ms: number) => ms === 10000 ? late.push(f) : real(f, ms);
  try {
    check(files.listing('sky/eve_')).toEqual(['sky/eve.json']); check(files.listing('sky/eve')).toEqual(['sky/eve.json']); check(files.listing('sky/noon_')).toEqual([]);
    const pack = JSON.stringify({ 'sky/eve_base.jpg': btoa('base'), 'sky/eve_gain.jpg': btoa('gain') }), first = files.fetchAhead('sky/eve_base.jpg'); await rest(); find('sky/eve.json').answer(pack); await first; await files.fetchAhead('sky/eve_gain.jpg'); check(calls.length).toBe(1);
    const both = Promise.all([files.fetchBytes('sky/eve_base.jpg'), files.fetchBytes('sky/eve_gain.jpg')]); await rest(); check(calls.length).toBe(2); find('sky/eve.json').answer(pack); check((await both).map(text)).toEqual(['base', 'gain']);
    check(text(await files.fetchBytes('sky/eve_gain.jpg'))).toBe('gain'); check(calls.length).toBe(2); late.at(-1)!();
    const again = files.fetchBytes('sky/eve_base.jpg'); await rest(); check(calls.length).toBe(3); find('sky/eve.json').answer(pack); check(text(await again)).toBe('base');
  } finally { g.setTimeout = real; delete g.__PACKS__; delete g.__PRINTS__['sky/eve.json']; }
});

test('a pack that did not come is asked for again, and what is not in it is named', async () => {
  calls = []; g.__PACKS__ = { 'plants/tex/leaf.webp': 'plants/models.json', 'plants/tex/lost.webp': 'plants/models.json' };
  try {
    const first = late(files.fetchBytes('plants/tex/leaf.webp')); await rest(); files.overtake(['plants/tex/leaf.webp']); check(await first).toBe('Overtaken'); await rest();
    const again = files.fetchBytes('plants/tex/leaf.webp'), lost = files.fetchBytes('plants/tex/lost.webp').then(() => 'came', e => String(e)); find('plants/models.json').answer(JSON.stringify({ 'plants/tex/leaf.webp': btoa('leaf') }));
    check(text(await again)).toBe('leaf'); check(await lost).toContain('plants/tex/lost.webp is not in its pack'); check(calls.length).toBe(1);
  } finally { delete g.__PACKS__; }
});
