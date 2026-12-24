/**
 * One way to get at the game's own files, whether they sit beside the page on a web server or are packed inside a single
 * offline HTML file. Paths are relative to the project's asset folder, for example `audio/engine.mp3`.
 */
declare global {
  /** offline build only: path -> base64 text */
  // eslint-disable-next-line no-var
  var __FILES__: Record<string, string> | undefined;
  /** offline build only: folder with one small script per file, each of which puts its file into __FILES__ */
  // eslint-disable-next-line no-var
  var __DATA__: string | undefined;
  /** finished builds: model file -> the pack it is in */
  // eslint-disable-next-line no-var
  var __PACKS__: Record<string, string> | undefined;
  /** worker name -> bundled code, put in by the build */
  // eslint-disable-next-line no-var
  var __WORKERS__: Record<string, string> | undefined;
}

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
async function bring(url: string): Promise<ArrayBuffer> {
  const line = new AbortController(); let timer: ReturnType<typeof setTimeout>;
  // the second, short wait is for a page that was itself busy for so long: what came in meanwhile is handed over first
  const listen = () => { clearTimeout(timer); timer = setTimeout(() => { timer = setTimeout(() => line.abort(new Error(`${url} went quiet`)), 1500); }, QUIET); };
  listen();
  try {
    const reply = await fetch(url, { signal: line.signal }); if (!reply.ok) throw new Error(`${url}: ${reply.status}`); if (!reply.body) return await reply.arrayBuffer();
    const parts: Uint8Array[] = []; let size = 0; listen();
    for (const from = reply.body.getReader(); ;) { const { done, value } = await from.read(); if (done) break; parts.push(value); size += value.length; listen(); }
    if (parts.length === 1 && parts[0].byteLength === parts[0].buffer.byteLength) return parts[0].buffer as ArrayBuffer;
    const all = new Uint8Array(size); let at = 0; for (const p of parts) { all.set(p, at); at += p.length; } return all.buffer;
  } finally { clearTimeout(timer!); }
}

export async function fetchBytes(path: string): Promise<ArrayBuffer> {
  const packed = globalThis.__FILES__?.[path];
  if (packed !== undefined) return unwrap(packed);
  if (globalThis.__DATA__) return unwrap(await runScript(path));
  for (let attempt = 0; ; attempt++) {
    try { return await bring(base + path); }
    catch (problem) {
      if (attempt >= 2) throw problem;
      await new Promise(done => setTimeout(done, 400 * (attempt + 1)));
    }
  }
}
export async function fetchText(path: string): Promise<string> { return new TextDecoder().decode(await fetchBytes(path)); }
export async function fetchJSON<T = unknown>(path: string): Promise<T> { return JSON.parse(await fetchText(path)) as T; }

const MIME: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
/** Low picture quality is also for cards with little memory: every picture then comes at half its size at most. Set before anything is loaded, stays until the page is left. */
export const room = { small: false };
/** decoded picture, exactly as stored (no colour conversion, no premultiplied alpha), first row at the top */
export async function fetchImage(path: string, flipY = false): Promise<ImageBitmap> {
  const whole = await decode(path, flipY), k = (/^(sky|props|car)\//.test(path) ? 2048 : 1024) / Math.max(whole.width, whole.height); if (!room.small || k >= 1) return whole;
  const half = await createImageBitmap(whole, { colorSpaceConversion: 'none', premultiplyAlpha: 'none', resizeWidth: Math.round(whole.width * k), resizeHeight: Math.round(whole.height * k), resizeQuality: 'medium' }); whole.close(); return half;
}
async function decode(path: string, flipY: boolean): Promise<ImageBitmap> {
  const type = MIME[path.slice(path.lastIndexOf('.') + 1)] ?? 'application/octet-stream', plain: ImageBitmapOptions = { colorSpaceConversion: 'none', premultiplyAlpha: 'none', imageOrientation: flipY ? 'flipY' : 'none' };
  try { return await createImageBitmap(new Blob([await fetchBytes(path)], { type }), plain); }
  catch (problem) { // a page that may show its pictures but not read them
    if (globalThis.__DATA__ || typeof Image === 'undefined') throw problem;
    const img = new Image(); img.src = base + path; await img.decode().catch(() => { throw problem; }); return createImageBitmap(img, plain);
  }
}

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
