/**
 * One way to get at the game's own files, whether they sit beside the page on a web server or are packed inside a single
 * offline HTML file. Paths are relative to the project's asset folder, for example `audio/engine.mp3`.
 */
import type { Node } from '../gfx/glb.ts';
import { assemble, page } from './book.ts';
import { openPack, type Pack } from './letters.ts';
import { unpack, type Task } from './unpack.ts';

declare global {
  /** offline build only: path -> base64 text */
  // eslint-disable-next-line no-var
  var __FILES__: Record<string, string> | undefined;
  /** offline build only: folder with one small script per file, each of which puts its file into __FILES__ */
  // eslint-disable-next-line no-var
  var __DATA__: string | undefined;
  /** finished builds: model, picture, table or sound -> the pack it is in */
  // eslint-disable-next-line no-var
  var __PACKS__: Record<string, string> | undefined;
  /** finished builds: picture or recording -> from where to where it goes in its pack, where that is a book of pictures or one long recording (book.ts) */
  // eslint-disable-next-line no-var
  var __PARTS__: Record<string, [number, number]> | undefined;
  /** finished builds: file -> another one with the same content; only that one is there */
  // eslint-disable-next-line no-var
  var __TWINS__: Record<string, string> | undefined;
  /** finished builds: picture of numbers -> where its channels lie in a grey one (gfx/folded.ts); only that one is there */
  // eslint-disable-next-line no-var
  var __FOLDS__: Record<string, Fold> | undefined;
  /** finished builds: file -> fingerprint of what is in it (first 16 hex digits of SHA-256) */
  // eslint-disable-next-line no-var
  var __PRINTS__: Record<string, string> | undefined;
  /** worker name -> bundled code, put in by the build */
  // eslint-disable-next-line no-var
  var __WORKERS__: Record<string, string> | undefined;
}

/** x, y, width, height of a channel in the grey picture; or one number for the whole picture; or null: it follows from the other two, as in a bump map */
export type Cell = [number, number, number, number] | number | null;
/** the grey picture, width and height of what comes out of it, its channels */
export type Fold = [string, number, number, Cell, Cell, Cell];

let base = 'assets/';
export function setFileBase(url: string) { base = url; }

export function base64ToBytes(text: string): Uint8Array<ArrayBuffer> {
  const f = (Uint8Array as unknown as { fromBase64?: (s: string) => Uint8Array<ArrayBuffer> }).fromBase64;
  if (f) return f(text);
  const raw = atob(text), out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** a page opened from a folder may not read files, but it may run scripts: so there every file is a script */
const underway = new Map<string, Promise<string>>();
function runScript(path: string): Promise<string> {
  let job = underway.get(path);
  if (!job) {
    job = new Promise<string>((done, fail) => {
      const s = document.createElement('script'), files = (globalThis.__FILES__ ??= {});
      s.src = globalThis.__DATA__ + encodeURI(path) + '.js'; s.onerror = () => { s.remove(); fail(new Error(`${path} is missing`)); };
      s.onload = () => { s.remove(); const t = files[path]; delete files[path]; if (t === undefined) fail(new Error(`${path} is empty`)); else done(t); };
      document.head.append(s);
    }).finally(() => underway.delete(path));
    underway.set(path, job);
  }
  return job;
}
/** a leading = marks plain text, everything else is base64 */
const unwrap = (t: string): ArrayBuffer => t[0] === '=' ? new TextEncoder().encode(t.slice(1)).buffer : base64ToBytes(t).buffer;

/** a line that goes quiet for this long is hung up and dialled again; a slow one that still brings something is left alone */
const QUIET = 20000;
async function bring(url: string, rank: number, stop: AbortSignal): Promise<ArrayBuffer> {
  const line = new AbortController(); stop.addEventListener('abort', () => line.abort(stop.reason)); let timer: ReturnType<typeof setTimeout>;
  // the second, short wait is for a page that was itself busy for so long: what came in meanwhile is handed over first
  const listen = () => { clearTimeout(timer); timer = setTimeout(() => { timer = setTimeout(() => line.abort(new Error(`${url} went quiet`)), 1500); }, QUIET); };
  listen();
  try {
    const reply = await fetch(url, { signal: line.signal, priority: rank === RANK.now ? 'high' : 'low' }); if (!reply.ok) throw new Error(`${url}: ${reply.status}`); if (!reply.body) return await reply.arrayBuffer();
    const parts: Uint8Array[] = []; let size = 0; listen();
    for (const from = reply.body.getReader(); ;) { const { done, value } = await from.read(); if (done) break; parts.push(value); size += value.length; listen(); }
    if (parts.length === 1 && parts[0].byteLength === parts[0].buffer.byteLength) return parts[0].buffer as ArrayBuffer;
    const all = new Uint8Array(size); let at = 0; for (const p of parts) { all.set(p, at); at += p.length; } return all.buffer;
  } finally { clearTimeout(timer!); }
}

// ---------------------------------------------------------------------------------------------- who goes first
/** What the screen is waiting for; sounds and the finer parts of the car; what the stage needs; things that may be wanted later. The lowest number goes first. */
export const RANK = { now: 0, soon: 1, stage: 2, later: 3 } as const;
/** So many files of a rank may be under way: enough to fill the line, few enough to be overtaken soon. While something of `now` is under way nothing else sets off: it would only take a share of the line. */
const MOST = [12, 6, 8, 2];
const rankOf = (path: string): number => /^(car|onesies|ui)\//.test(path) ? RANK.now : path.startsWith('audio/') ? RANK.soon : RANK.stage;
/** the reason why a file never came: another stage was chosen */
export class Overtaken extends Error { constructor(path: string) { super(`${path} is no longer needed`); } }
/** how often another stage was chosen */ let turns = 0;
/**
 * For something several stages use and that is still on its way (`job`): it may have been asked for by a stage given up since, and then it fails with that one, perhaps a good while later.
 * Whoever asked after the change of mind has not been overtaken and gets a new one (`again`).
 */
export async function sharing<T>(job: Promise<T>, again: () => Promise<T>): Promise<T> { const mine = turns; try { return await job; } catch (e) { if (e instanceof Overtaken && mine === turns) return again(); throw e; } }
interface Job { path: string; rank: number; bytes: Promise<ArrayBuffer>; done(b: ArrayBuffer): void; fail(e: unknown): void; line: AbortController | null }
const jobs = new Map<string, Job>(); let busy = 0;

const ask = (j: Job): void => { j.bytes = new Promise<ArrayBuffer>((done, fail) => { j.done = done; j.fail = fail; }); };
function order(path: string, rank: number): Promise<ArrayBuffer> {
  const same = jobs.get(path); if (same) { same.rank = Math.min(same.rank, rank); return same.bytes; }
  const job = { path, rank, line: null } as unknown as Job; ask(job); jobs.set(path, job);
  if (rank < RANK.later) for (const j of jobs.values()) if (j.rank === RANK.later) j.line?.abort(); // it starts again when there is room
  queueMicrotask(next); return job.bytes;
}
function next(): void {
  for (;;) {
    let best: Job | null = null, urgent = false, soon = 0;
    for (const j of jobs.values()) {
      if (!j.line) { if (!best || j.rank < best.rank) best = j; }
      else if (j.rank === RANK.now) urgent = true;
      else if (j.rank === RANK.soon) soon++;
    }
    // A few large sound banks used to be many small files. Do not let scenery fill all
    // the places while the car's fine detail is still to come. Overlap the last bank.
    if (!best || busy >= MOST[best.rank] || urgent && best.rank !== RANK.now || soon > 1 && best.rank >= RANK.stage) return;
    void carry(best, best.line = new AbortController());
  }
}
async function carry(j: Job, line: AbortController): Promise<void> {
  busy++;
  try { const b = await insist(base + j.path, j.rank, line.signal); if (jobs.get(j.path) === j) jobs.delete(j.path); j.done(b); keep(j.path, b); }
  catch (problem) { if (jobs.get(j.path) === j) { if (line.signal.aborted) j.line = null; else { jobs.delete(j.path); j.fail(problem); } } }
  finally { busy--; next(); }
}
async function insist(url: string, rank: number, stop: AbortSignal): Promise<ArrayBuffer> {
  for (let attempt = 0; ; attempt++) {
    try { return await bring(url, rank, stop); }
    catch (problem) { if (attempt >= 2 || stop.aborted) throw problem; await new Promise(done => setTimeout(done, 400 * (attempt + 1))); if (stop.aborted) throw problem; }
  }
}
/**
 * A hosted page gives every version of the game an address of its own, and after an update nothing is served at the old one, not even the page itself.
 * Whoever has it open can go on with what is here already, but nothing new will come.
 */
export async function replaced(): Promise<boolean> {
  if (!globalThis.__PRINTS__) return false;
  try { return [403, 404, 410].includes((await fetch(document.baseURI, { cache: 'no-store' })).status); } catch { return false; /* no line at all is something else */ }
}
/** Another stage has been chosen: whatever the one before still waits for is given up, except what the new one needs as well (`wanted`), which it now asks for. */
export function overtake(wanted: string[]): void {
  turns++; const still = new Set(carriers(wanted)); for (const p of [...ahead.keys()]) if (rankOf(p) === RANK.stage && !still.has(p)) ahead.delete(p);
  for (const j of [...jobs.values()]) {
    if (j.rank !== RANK.stage) continue; const gone = new Overtaken(j.path); j.fail(gone);
    if (still.has(j.path)) { ask(j); hold(j.path, j.bytes); } else { jobs.delete(j.path); j.line?.abort(); }
  }
  expect(wanted);
}

/** what has to be brought to have every file whose path begins like this; only a finished build knows */
export const listing = (start: string): string[] => carriers([globalThis.__PRINTS__, globalThis.__PACKS__, globalThis.__TWINS__, globalThis.__FOLDS__].flatMap(t => Object.keys(t ?? {})).filter(p => p.startsWith(start)));
/** files asked for before anybody needs them: whoever wants one first gets it, and it is not kept twice */
const ahead = new Map<string, Promise<ArrayBuffer>>();
const hold = (path: string, bytes: Promise<ArrayBuffer>): void => { ahead.set(path, bytes); bytes.catch(() => { if (ahead.get(path) === bytes) ahead.delete(path); }); };
export function expect(paths: string[], rank?: number): void { if (!globalThis.__DATA__) for (const p of carriers(paths)) if (!ahead.has(p) && !packs.has(p)) hold(p, near(p, rank ?? rankOf(p))); }
/** everything is loaded: of these files nobody will ask for what is still waiting here */
export function forget(paths: string[]): void { for (const p of carriers(paths)) ahead.delete(p); }

// ---------------------------------------------------------------------------------------------- what travels together
/**
 * Finished builds keep what is always wanted together in packs: a car, the pictures of one surface, one co-driver's calls for some places. Pictures are pages of one WebP, JPEGs and recordings stand one after the other in one JPEG or MP3 (book.ts), everything else is a text (letters.ts).
 * Every file of its own would cost a round trip, and a hosted page may only have 512. A pack is let go when nobody has taken anything out of it for `OPEN` ms: it is larger than what comes out of it.
 * What several cars have in common is there once, under the name of the first (`real`).
 */
const twin = (path: string): string => globalThis.__TWINS__?.[path] ?? path;
export const foldOf = (path: string): Fold | undefined => globalThis.__FOLDS__?.[twin(path)];
const real = (path: string): string => foldOf(path)?.[0] ?? twin(path);
interface Open { all: Promise<Pack>; timer?: ReturnType<typeof setTimeout>; /** its plain text, if that came squeezed */ plain?: Promise<Uint8Array<ArrayBuffer>>; /** models that come several out of one, by where that begins */ shapes?: Map<number, Shapes> }
interface Shapes { all: Promise<Node[][]>; given: Set<number> }
const OPEN = 10000, packs = new Map<string, Open>(), packOf = (path: string): string | undefined => globalThis.__PACKS__?.[path];
/** what has to be brought to have these files */
function carriers(paths: string[]): string[] { return globalThis.__PACKS__ ? [...new Set(paths.map(real).map(p => packOf(p) ?? p))] : paths; }
/** a file out of its pack; null if it travels alone. A pack that is on its way may have been asked for by a stage given up since */
async function fromPack(path: string, model: boolean): Promise<Uint8Array<ArrayBuffer> | Node[] | null> {
  const name = packOf(path); if (!name) return null; const known = packs.get(name); if (known) return sharing(takeOut(known, name, path, model), () => fromPack(path, model));
  const p: Open = { all: fetchBytes(name).then(b => name.endsWith('.txt') ? openPack(b) : { bytes: new Uint8Array(b), list: globalThis.__PARTS__ ?? {} }) }; packs.set(name, p); return takeOut(p, name, path, model);
}
const close = (name: string, p: Open): void => { if (packs.get(name) === p) packs.delete(name); };
/** a pack that never came or came damaged is not kept: whoever asks next gets a new one */
async function takeOut(p: Open, name: string, path: string, model: boolean): Promise<Uint8Array<ArrayBuffer> | Node[]> { try { return await find(p, name, path, model); } catch (problem) { close(name, p); throw problem; } }
async function find(p: Open, name: string, path: string, model: boolean): Promise<Uint8Array<ArrayBuffer> | Node[]> {
  const { bytes, list } = await p.all, at = list[path], piece = (from: Uint8Array<ArrayBuffer>, [a, b]: readonly [number, number, ...unknown[]]) => { if (b > from.length) throw new Error(`${name} came cut short`); return from.subarray(a, b); }; clearTimeout(p.timer); p.timer = setTimeout(() => close(name, p), OPEN); if (!at) throw new Error(`${path} is not in its pack`);
  if (name.endsWith('.webp')) return page(piece(bytes, at));
  const [from, , size, which] = at, make = () => help({ text: piece(bytes, at).slice(), size: size!, model });
  if (size === undefined) {
    const all = name.endsWith('.txt') ? list[''] : undefined, plain = piece(all ? await (p.plain ??= help({ text: piece(bytes, all).slice(), size: all[2]!, model: false, plain: true }) as Promise<Uint8Array<ArrayBuffer>>) : bytes, at).slice();
    // A recording listed as plain text in the co-driver's index is a cutting list. The sound itself travels as MP3.
    if (!name.endsWith('.txt') || !path.endsWith('.mp3')) return plain; const dir = path.slice(0, path.lastIndexOf('/') + 1);
    return assemble(JSON.parse(new TextDecoder().decode(plain)), file => fetchBytes(dir + file));
  }
  if (!model) return make() as Promise<Uint8Array<ArrayBuffer>>;
  if (which === undefined) return (await make() as Node[][])[0];
  // made together, and each given away once: whoever takes one changes it
  const known = p.shapes?.get(from), s = known && !known.given.has(which) ? known : { all: make() as Promise<Node[][]>, given: new Set<number>() }; (p.shapes ??= new Map()).set(from, s); s.given.add(which);
  const shapes = await s.all, mine = shapes[which]; if (!mine) throw new Error(`${path} is not among its shapes`); shapes[which] = []; return mine;
}
/** a packed model; null while developing, where models are files of their own */
export const fetchModel = (path: string): Promise<Node[] | null> => fromPack(path, true) as Promise<Node[] | null>;

/** two helpers unpack side by side; whatever a helper cannot do the page does itself */
interface Helper { worker: Worker; jobs: Map<number, { done(x: Uint8Array<ArrayBuffer> | Node[][]): void; fail(e: unknown): void }> }
let helpers: Helper[] | null = null, count = 0;
function help(t: Omit<Task, 'id'>): Promise<Uint8Array<ArrayBuffer> | Node[][]> {
  helpers ??= [0, 1].flatMap(() => {
    const worker = spawnWorker('shared'); if (!worker) return []; const h: Helper = { worker, jobs: new Map() };
    worker.onmessage = (e: MessageEvent<{ id: number; result?: Uint8Array<ArrayBuffer> | Node[][]; error?: string }>) => { const j = h.jobs.get(e.data.id); h.jobs.delete(e.data.id); if (e.data.result) j?.done(e.data.result); else j?.fail(new Error(e.data.error)); };
    worker.onerror = () => { helpers = helpers!.filter(x => x !== h); for (const j of h.jobs.values()) j.fail(new Error('a helper is gone')); h.jobs.clear(); }; return [h];
  });
  const h = helpers.reduce<Helper | null>((a, b) => a && a.jobs.size <= b.jobs.size ? a : b, null); if (!h) return unpack(t);
  return new Promise<Uint8Array<ArrayBuffer> | Node[][]>((done, fail) => { const id = ++count; h.jobs.set(id, { done, fail }); h.worker.postMessage({ id, ...t }); }).catch(() => unpack(t)); // the text was copied, not given away: it is still here
}
/** which of a car's files are only seen from close by: they come after the others */
export const isFine = (f: string): boolean => /\/full\.(txt|jpg|book\.webp)$/.test(f) || /_nrm\.(jpg|webp)$/.test(f) && !f.includes('/paint_nrm.');

// ---------------------------------------------------------------------------------------------- what came on an earlier visit
/** Our own shelf, by path and fingerprint: a new version of the game only fetches what has changed, and nothing old is ever taken for new. Null where the page may not keep anything. */
const SHELF = 'flat-over-crest', label = (path: string) => `${base}${path}?${globalThis.__PRINTS__![path]}`;
let shelf: Promise<{ box: Cache; has: Set<string> } | null> | null = null;
const openShelf = () => shelf ??= (async () => {
  if (!globalThis.__PRINTS__) return null;
  try { if (!crypto.subtle) return null; const box = await caches.open(SHELF); return { box, has: new Set((await box.keys()).map(q => q.url)) }; } catch { return null; /* in some frames the very word `caches` is forbidden */ }
})();
const full = (path: string) => new URL(label(path), document.baseURI).href;
async function near(path: string, rank: number): Promise<ArrayBuffer> {
  const s = await openShelf();
  if (s && globalThis.__PRINTS__![path] && s.has.has(full(path))) try { const b = await (await s.box.match(label(path)))?.arrayBuffer(); if (b?.byteLength) return b; } catch { /* then over the line */ }
  return order(path, rank);
}
/** is it here already? then there is no need to bring it ahead of time */
async function here(path: string): Promise<boolean> { const s = await openShelf(); return !!s && !!globalThis.__PRINTS__![path] && s.has.has(full(path)); }
function keep(path: string, bytes: ArrayBuffer): void {
  const print = globalThis.__PRINTS__?.[path]; if (!print) return;
  void openShelf().then(async s => {
    if (!s) return; const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)); // the server may already have a newer version than this page
    if ([...hash.subarray(0, 8)].map(v => v.toString(16).padStart(2, '0')).join('') !== print) return; await s.box.put(label(path), new Response(bytes)); s.has.add(full(path));
  }).catch(() => { /* no room: then not */ });
}
/** throws away what belongs to an older version */
export async function tidy(): Promise<void> { const s = await openShelf(); if (!s) return; const good = new Set(Object.keys(globalThis.__PRINTS__!).map(full)); for (const url of s.has) if (!good.has(url)) { s.has.delete(url); await s.box.delete(url).catch(() => false); } }

export async function fetchBytes(path: string, rank: number = rankOf(path)): Promise<ArrayBuffer> {
  path = real(path);
  const packed = globalThis.__FILES__?.[path];
  if (packed !== undefined) return unwrap(packed);
  if (packOf(path)) return (await fromPack(path, false) as Uint8Array<ArrayBuffer>).buffer;
  if (globalThis.__DATA__) return unwrap(await runScript(path));
  const early = ahead.get(path); if (early) { ahead.delete(path); return early; }
  return near(path, rank);
}
/** only brings a file nearer, for later; once is enough */
export async function fetchAhead(path: string): Promise<void> {
  const [p] = carriers([path]);
  if (globalThis.__DATA__ || brought.has(p) || packs.has(p) || await here(p)) return;
  // The stage may already have fetched this file, even before it reaches the shelf.
  await (ahead.get(p) ?? order(p, RANK.later)); brought.add(p);
}
const brought = new Set<string>();
/** may things be brought that perhaps nobody will ask for? Only where they can be kept, and not on a line that is paid by the megabyte */
export const plenty = async (): Promise<boolean> => !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData && !!await openShelf();
export async function fetchText(path: string): Promise<string> { return new TextDecoder().decode(await fetchBytes(path)); }
export async function fetchJSON<T = unknown>(path: string): Promise<T> { return JSON.parse(await fetchText(path)) as T; }

const MIME: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
/** Low picture quality is also for cards with little memory: every picture then comes at half its size at most. Set before anything is loaded, stays until the page is left. */
export const room = { small: false };
/** by how much this picture is made smaller */
export const shrink = (path: string, width: number, height: number): number => room.small ? Math.min(1, (/^(sky|props|car)\//.test(path) ? 2048 : 1024) / Math.max(width, height)) : 1;
/** at its full size, whatever the quality */
export const fetchWhole = (path: string): Promise<ImageBitmap> => decode(path, false);
/** decoded picture, exactly as stored (no colour conversion, no premultiplied alpha), first row at the top */
export async function fetchImage(path: string, flipY = false): Promise<ImageBitmap> {
  if (foldOf(path)) throw new Error(`${path} is folded: ask gfx/folded.ts for it`);
  const whole = await decode(path, flipY), k = shrink(path, whole.width, whole.height); if (k === 1) return whole;
  const half = await createImageBitmap(whole, { colorSpaceConversion: 'none', premultiplyAlpha: 'none', resizeWidth: Math.round(whole.width * k), resizeHeight: Math.round(whole.height * k), resizeQuality: 'medium' }); whole.close(); return half;
}
/** Several large pictures can now arrive in the same book. Keep fetching in parallel but
 * leave room for uploading a finished picture before we unpack many more beside it. */
let spaces = 3;
const waiting: (() => void)[] = [];
async function bitmap(bytes: ArrayBuffer, type: string, options: ImageBitmapOptions): Promise<ImageBitmap> {
  if (spaces) spaces--; else await new Promise<void>(done => waiting.push(done));
  try { return await createImageBitmap(new Blob([bytes], { type }), options); }
  finally { const next = waiting.shift(); if (next) next(); else spaces++; }
}
async function decode(path: string, flipY: boolean): Promise<ImageBitmap> {
  const file = real(path), type = MIME[file.slice(file.lastIndexOf('.') + 1)] ?? 'application/octet-stream', plain: ImageBitmapOptions = { colorSpaceConversion: 'none', premultiplyAlpha: 'none', imageOrientation: flipY ? 'flipY' : 'none' };
  try { return await bitmap(await fetchBytes(path), type, plain); }
  catch (problem) { // a page that may show its pictures but not read them; what is in a pack has no address of its own, and what nobody needs any more is not fetched another way
    if (problem instanceof Overtaken || packOf(file) || globalThis.__DATA__ || typeof Image === 'undefined') throw problem;
    const img = new Image(); img.src = base + file; await img.decode().catch(() => { throw problem; }); return createImageBitmap(img, plain);
  }
}

/** All of them or none: if one fails, `undo` gets those that did come, so that nothing is left lying about. */
export async function together<T extends unknown[]>(jobs: [...{ [K in keyof T]: Promise<T[K]> }], undo: (x: T[number]) => void): Promise<T> {
  const all = await Promise.allSettled(jobs as Promise<T[number]>[]), bad = all.find(j => j.status === 'rejected'), came = all.flatMap(j => j.status === 'fulfilled' ? [j.value] : []);
  if (bad) { came.forEach(undo); throw bad.reason; } return came as T;
}
/** a decoded picture holds megabytes until it is closed */
export const shut = (x: unknown): void => { (x as { close?(): void } | null)?.close?.(); };

/** Starts a bundled worker (`src/<name>/worker.ts`). Returns null where there are no workers, so callers do the work themselves. */
export function spawnWorker(name: string): Worker | null {
  const code = globalThis.__WORKERS__?.[name];
  if (!code || typeof Worker === 'undefined') return null;
  try {
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
    const w = new Worker(url); setTimeout(() => URL.revokeObjectURL(url), 10000);
    return w;
  } catch { return null; }
}
