/**
 * Pictures as light as they get without anybody seeing it, made while building; what is in assets/ stays as it is.
 * Maps of numbers (bumps, height, roughness, shade) are three pictures in one, and JPEG keeps all three at full size although one of them follows from the others and some change slowly.
 * So their channels are laid out side by side in one grey WebP, the slow ones at half the size, and the graphics card puts them together again (src/gfx/folded.ts). Masks in PNG become WebP without loss, other JPEGs only get better code tables.
 * Needs ImageMagick with WebP (and jpegtran); without them, or where nothing is gained, the original travels. What has been made once lies in cache/build/, by what it was made of.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { constants as Z, deflateRawSync } from 'node:zlib';
import { MeshoptEncoder } from 'meshoptimizer';
import { packNodes, unpackNodes } from '../src/gfx/geo.ts';
import { parseGLB } from '../src/gfx/glb.ts';
import { undress } from '../src/gfx/people/omit.ts';
import { cast } from '../src/gfx/props/faces.ts';
import { portraits } from './portraits.ts';
import { GROUND_POINTS } from '../src/gfx/roads.ts';
import { sizeOfWebP } from '../src/shared/book.ts';
import { sizesOf } from '../src/shared/lzma.ts';
import { LZMA } from '../src/shared/unpack.ts';
import type { Cell, Fold } from '../src/shared/files.ts';
import { ROOT } from './bundle.ts';
import { grounds, needed, skies } from './fineness.ts';
import { AIRS, GROUNDS } from '../src/gfx/places.ts';
import { budget, choose } from './levels.ts';

const STORE = join(ROOT, 'cache/build'), hash = (...files: string[]) => { const h = createHash('sha256'); for (const f of files) h.update(readFileSync(join(ROOT, f), 'utf8').replaceAll('\r', '')); return h.digest('hex'); }, RECIPE = hash('tools/lighter.ts', 'src/gfx/geo.ts', 'src/gfx/turns.ts'), SMALLER = hash('tools/levels.ts', 'src/gfx/levels.ts');
/** the same work is only done once: what `make` gave for these words and bytes, as long as the recipes stay the same; nothing = nothing gained */
export async function once(words: unknown, from: Uint8Array[], make: () => Promise<Uint8Array> | Uint8Array): Promise<Uint8Array> {
  const h = createHash('sha256').update(JSON.stringify([RECIPE, words])); for (const b of from) h.update(b); const file = join(STORE, h.digest('hex').slice(0, 32)); if (existsSync(file)) return readFileSync(file);
  const out = await make(); mkdirSync(STORE, { recursive: true }); writeFileSync(`${file}.${process.pid}`, out); renameSync(`${file}.${process.pid}`, file); return out;
}
/** four at a time, for others work on this computer too; or JOBS=2 */
const AT_ONCE = Number(process.env.JOBS) || 4;
export async function several(jobs: (() => Promise<void>)[]): Promise<void> { const left = jobs.splice(0); await Promise.all(Array.from({ length: AT_ONCE }, async () => { for (let j; j = left.shift();) await j(); })); }
async function run(command: string[], input: Uint8Array): Promise<Uint8Array> {
  const p = Bun.spawn(command, { stdin: 'pipe', stdout: 'pipe', stderr: 'pipe' }), out = new Response(p.stdout).arrayBuffer(), said = new Response(p.stderr).text(); p.stdin.write(input); await p.stdin.end();
  if (await p.exited) throw new Error(`${command[0]}: ${(await said).slice(0, 300)}`); return new Uint8Array(await out);
}
const magick = (...args: string[]) => ['magick', '-limit', 'thread', '1', ...args], plain = ['-define', 'webp:method=6', '-define', 'webp:sns-strength=50', '-define', 'webp:filter-strength=0'], even = ['-define', 'webp:sns-strength=25'], seams = ['-define', 'webp:filter-strength=60'], exact = ['-define', 'webp:lossless=true', '-define', 'webp:exact=true', '-define', 'webp:method=6', '-quality', '100', 'webp:-'];
/** width and height from the head of a JPEG */
export function sizeOf(b: Uint8Array): [number, number] { for (let i = 2; i < b.length;) { const m = b[i + 1], n = b[i + 2] << 8 | b[i + 3]; if (m >= 0xc0 && m <= 0xc3) return [b[i + 7] << 8 | b[i + 8], b[i + 5] << 8 | b[i + 6]]; i += 2 + n; } throw new Error('not a JPEG'); }

/** width and height, whichever it is */
const sizeOfAny = (f: string, b: Uint8Array): [number, number] => f.endsWith('.webp') ? sizeOfWebP(b) : sizeOf(b);
/** as large as it may be, `most` points along its longer side, and what ImageMagick has to do for that */
export const fit = ([w, h]: [number, number], most = Infinity): [number, number, string[]] => { const k = Math.min(1, most / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k); return [W, H, k < 1 ? ['-filter', 'Lanczos', '-resize', `${W}x${H}!`] : []]; };
/** The same for a colour: in linear light, or bright grains would get darker, and with what is see-through on its own, or the colour round a leaf would turn black and show as a rim */
const thinner = (smaller: string[]): string[] => smaller.length ? ['(', '-clone', '0', '-alpha', 'off', '-colorspace', 'RGB', ...smaller, '-colorspace', 'sRGB', ')', '(', '-clone', '0', '-alpha', 'extract', ...smaller, ')', '-delete', '0', '-compose', 'CopyAlpha', '-composite'] : [];

/** which pictures go into one, and how well they are kept (WebP's quality): as well as they need it, see `enough`, but never worse than `least` and never better than `most` */
interface Sheet { files: string[]; least: number; most: number; tiles?: number }
export function sheets(all: string[]): Sheet[] {
  return all.flatMap((f): Sheet[] => {
    if (/^ground\/.*_nrh\.jpg$/.test(f)) { const ra = f.replace('_nrh', '_ra'); return [{ files: all.includes(ra) ? [f, ra] : [f], least: 40, most: 88, tiles: 0.36 }]; }
    if (/^(plants|rocks|animals)\/.*_(nrm|mat)\.jpg$/.test(f)) return [{ files: [f], least: 40, most: f.endsWith('_mat.jpg') ? 60 : 88 }]; // how rough and how shaded a leaf is shows less than its bumps
    if (/^(props\/\w+_nr|lava\/crust_a)\.jpg$/.test(f)) return [{ files: [f], least: 40, most: 60 }];
    return /^car\/.*_nrm\.jpg$/.test(f) ? [f.endsWith('/paint_nrm.jpg') ? { files: [f], least: 92, most: 92 } : { files: [f], least: 40, most: 60 }] : []; // the paint mirrors: every dent in its shape would show; cloth, rubber and plastic do not. One that comes as WebP is not touched: its blue and its opacity may say something else
  });
}
/**
 * Is a relief kept well enough? What is lost of it (as a part of how strong it is) may be a good quarter over all, in 19 of 20 tiles the part `tiles`, and its finest grain has to be there still: a soft road shows a loss that
 * nobody finds in rough gravel, and soft spots between stones turn into little squares first. The tiles only count for the ground, which lies large under the wheels in low light. So asphalt and packed snow come out at 80 and more,
 * loose stones at 40. Every second point in every second line is enough to tell.
 */
export function enough(grey: Uint8Array, got: Uint8Array, W: number, cells: [number, number, number, number][], tiles: number): boolean {
  const T = 32; return cells.every(([x0, y0, w, h]) => { let N = 0, M = 0, MM = 0, off = 0, was = 0, is = 0; const lost: number[] = [];
    for (let ty = y0; ty + 2 < y0 + h; ty += T) for (let tx = x0; tx + 2 < x0 + w; tx += T) { let n = 0, m = 0, mm = 0, d = 0;
      for (let y = ty, bottom = Math.min(ty + T, y0 + h) - 1; y < bottom; y += 2) for (let i = y * W + tx, end = y * W + Math.min(tx + T, x0 + w) - 1; i < end; i += 2) { const a = grey[i], b = got[i]; n++; m += a; mm += a * a; d += (a - b) ** 2; was += (a - grey[i + 1]) ** 2 + (a - grey[i + W]) ** 2; is += (b - got[i + 1]) ** 2 + (b - got[i + W]) ** 2; }
      N += n; M += m; MM += mm; off += d; lost.push(Math.sqrt(d / n) / Math.max(3, Math.sqrt(Math.max(0, mm / n - (m / n) ** 2)))); }
    const strong = Math.sqrt(Math.max(0, MM / N - (M / N) ** 2)); return Math.sqrt(off / N) <= 0.28 * Math.max(3, strong) && (strong < 3 || is >= was * 0.94 ** 2) && lost.sort((a, b) => a - b)[Math.floor(lost.length * 0.95)] <= tiles; });
}
/**
 * The same for colours (red, green, blue, opacity): the loss beside the difference from one point to the next. At three tenths nothing shows three times enlarged; at four, the finest grain starts to go.
 * `tint` = how many shades the colour of small squares may stray, brightness apart: on grey tar a greenish spot shows sooner than a missing grain. And the greyer and more even the whole, the sooner: larger squares
 * may stray by half of what the picture's own colour varies between them.
 */
export function alike(was: Uint8Array, is: Uint8Array, W: number, tint = Infinity): boolean {
  const light = (p: Uint8Array, i: number) => p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11, row = W * 4; let off = 0, grain = 0, n = 0;
  for (let y = row; y < was.length - row; y += row * 2) for (let i = y, end = y + row - 8; i < end; i += 8) { if (was[i + 3] < 8) continue; const a = light(was, i); n++; off += (a - light(is, i)) ** 2; grain += ((a - light(was, i + 4)) ** 2 + (a - light(was, i + row)) ** 2) / 2; }
  if (n && Math.sqrt(off / n) > 0.3 * Math.max(3, Math.sqrt(grain / n))) return false; if (tint === Infinity) return true;
  const [near] = stray(was, is, W, 8), [far, own] = stray(was, is, W, 32); return near <= tint && far <= Math.max(0.2, own / 2);
}
/** how far the colour of squares of `S` points strays, and how much it varies from one of them to the next in the picture itself: shades, brightness apart, root mean square */
function stray(was: Uint8Array, is: Uint8Array, W: number, S: number): [number, number] {
  const row = W * 4, H = was.length / row; let n = 0, off = 0, u = 0, v = 0, own = 0;
  for (let ty = 0; ty + S <= H; ty += S) for (let tx = 0; tx + S <= W; tx += S) {
    let r = 0, g = 0, b = 0, R = 0, G = 0, B = 0, m = 0;
    for (let y = ty; y < ty + S; y++) for (let i = y * row + tx * 4, end = i + S * 4; i < end; i += 4) { if (was[i + 3] < 8) continue; m++; R += was[i]; G += was[i + 1]; B += was[i + 2]; r += is[i] - was[i]; g += is[i + 1] - was[i + 1]; b += is[i + 2] - was[i + 2]; }
    if (!m) continue; const l = r * 0.3 + g * 0.59 + b * 0.11, L = R * 0.3 + G * 0.59 + B * 0.11, U = (B - L) * 0.56 / m, V = (R - L) * 0.71 / m; n++; off += (((b - l) * 0.56) ** 2 + ((r - l) * 0.71) ** 2) / m ** 2; u += U; v += V; own += U * U + V * V;
  }
  return n ? [Math.sqrt(off / n), Math.sqrt(Math.max(0, own / n - (u / n) ** 2 - (v / n) ** 2))] : [0, 0];
}
/** is more than a tenth of what one sees only partly there (red, green, blue, opacity)? With fewer steps worn paint would look like a map with contour lines */
export function fades(p: Uint8Array): boolean { let some = 0, part = 0; for (let i = 3; i < p.length; i += 4) if (p[i]) { some++; if (p[i] > 11 && p[i] < 244) part++; } return part > some / 10; }
/** The qualities to choose from, in small steps: a picture weighs over a third more at 88 than at 82, and half of those that need more than 80 are content with 82 to 86 */
const LADDER = Array.from({ length: 25 }, (_, i) => 40 + i * 2);
/** the lowest of these qualities that is good enough; the best where none is */
export async function lowest(least: number, good: (quality: number) => Promise<boolean>, most = 88): Promise<number> { let lo = LADDER.indexOf(least), hi = LADDER.indexOf(most); while (lo < hi) { const mid = (lo + hi) >> 1; if (await good(LADDER[mid])) hi = mid; else lo = mid + 1; } return LADDER[lo]; }
/** As light as is still good enough. The search looks at quick encodings; what travels is packed with more care, and now and then that falls just short where the quick one had passed: then it goes up until that is good enough, too */
export async function lightest(least: number, pack: (quality: number, ...how: string[]) => Promise<Uint8Array>, good: (picture: Uint8Array) => Promise<boolean>, most = 88): Promise<Uint8Array> {
  for (let q = await lowest(least, async q => good(await pack(q, '-define', 'webp:method=4')), most); ; q += 2) { const w = await pack(q); if (q >= most || await good(w)) return w; }
}
/** a channel at half the size */
function half(p: Uint8Array, w: number, h: number): Uint8Array { const W = w >> 1, H = h >> 1, out = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * 2 * w + x * 2; out[y * W + x] = p[i] + p[i + 1] + p[i + w] + p[i + w + 1] + 2 >> 2; } return out; }

/** channels as they are laid out: which are worth keeping, how large, and where */
export function fold(name: string, pictures: { kind: string; w: number; h: number; rgb: Uint8Array }[]): { folds: Fold[]; w: number; h: number; grey: Uint8Array } {
  const cells: { p: Uint8Array; w: number; h: number; at: [number, number, number, number] }[] = [], folds = pictures.map(({ kind, w, h, rgb }): Fold => {
    const n = w * h, ch = [0, 1, 2].map(k => { const p = new Uint8Array(n); for (let i = 0; i < n; i++) p[i] = rgb[i * 3 + k]; return p; }), bumps = kind === 'nrm'; let far = 0;
    if (bumps) for (let i = 0; i < n; i += 7) { const x = ch[0][i] / 127.5 - 1, y = ch[1][i] / 127.5 - 1; far += (Math.sqrt(Math.max(0, 1 - x * x - y * y)) * 127.5 + 127.5 - ch[2][i]) ** 2; } const follows = bumps && Math.sqrt(far / (n / 7)) < 8;
    const slow = (k: number) => w >= 512 && (kind === 'ra' || kind === 'nrh' && k === 2), small = kind === 'ra' && slow(0);
    return [name, small ? w >> 1 : w, small ? h >> 1 : h, ...ch.map((p, k): Cell => {
      if (k === 2 && follows) return null; let lo = 255, hi = 0; for (let i = 0; i < n; i++) { if (p[i] < lo) lo = p[i]; if (p[i] > hi) hi = p[i]; } if (hi - lo < 4 && cells.length) return Math.round((lo + hi) / 2) / 255;
      const at: [number, number, number, number] = [0, 0, slow(k) ? w >> 1 : w, slow(k) ? h >> 1 : h]; cells.push({ p: slow(k) ? half(p, w, h) : p, w: at[2], h: at[3], at }); return at;
    }) as [Cell, Cell, Cell]];
  });
  // two large ones in a row, small ones below: never wider than two pictures, so that every card can take it
  const W = Math.max(...cells.map(c => c.w)) * Math.min(2, cells.length); let x = 0, y = 0, row = 0; for (const c of [...cells].sort((a, b) => b.w - a.w)) { if (x + c.w > W) { x = 0; y += row; row = 0; } c.at[0] = x; c.at[1] = y; x += c.w; row = Math.max(row, c.h); }
  const H = y + row, grey = new Uint8Array(W * H); for (const c of cells) for (let r = 0; r < c.h; r++) grey.set(c.p.subarray(r * c.w, (r + 1) * c.w), (c.at[1] + r) * W + c.at[0]); return { folds, w: W, h: H, grey };
}

let worksWebP: Promise<boolean> | undefined;
const writesWebP = () => worksWebP ??= Bun.which('magick') ? run(magick('-size', '16x16', '-depth', '8', 'gray:-', 'webp:-'), new Uint8Array(256)).then(b => b.length > 20, () => false) : Promise.resolve(false);
const LOOKS = ['wet', 'warm', 'snow'] as const;
const CROWD = hash('src/gfx/props/faces.ts', 'src/gfx/props/pose.ts', 'src/gfx/arms.ts', 'tools/portraits.ts');

/** A hat in any one season may move the rest of the picture. The picture and
 * all three sets of coordinates therefore have one key, or all stay as they came. */
export async function crowdSheet(read: (name: string) => Buffer) {
  if (!await writesWebP()) return;
  const models = new Map<string, ReturnType<typeof cast>>(), key = createHash('sha256').update(CROWD);
  for (const look of LOOKS) {
    const file = 'props/crowd-' + look + '.glb', bytes = read(file);
    key.update(bytes);
    models.set(file, cast(parseGLB(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) as ArrayBuffer), look));
  }
  const size = sizeOfWebP(read('props/people.webp'));
  const atlas = portraits([...models.values()].flat(), ...size);
  if (atlas) return { ...atlas, models, key: key.update(size.join('x')).digest('hex') };
}
type CrowdSheet = Awaited<ReturnType<typeof crowdSheet>>;

export interface Lighter { /** new content, by name */ files: Map<string, Uint8Array>; /** no longer needed */ gone: Set<string>; folds: Record<string, Fold>; /** old name -> new one */ renamed: Record<string, string> }
/** `same`: files left out of `all` because there is another one just like them, and which */
export async function lighter(all: string[], read: (f: string) => Uint8Array, same: Record<string, string> = {}, people?: CrowdSheet): Promise<Lighter> {
  const out: Lighter = { files: new Map(), gone: new Set(), folds: {}, renamed: {} }, jobs: (() => Promise<void>)[] = [], tidy = Bun.which('jpegtran');
  const works = await writesWebP(); if (!works) console.log('no ImageMagick that can write WebP: bump maps and masks travel as they are, which makes the page some 60 MB heavier');
  // no picture is finer than somebody can see: grounds, plants, stones, animals and night skies have as many points as they need where they are
  const soil = grounds(Object.values(GROUNDS)), night = skies(Object.values(AIRS)), fine = needed([...all, ...Object.keys(same)], read, f => sizeOfAny(f, read(f)), same);
  const most = (f: string) => { const [, folder, name] = /^(\w+)\/(?:.*\/)?(.*?)(?:_[a-z]+)?\.\w+$/.exec(f) ?? []; return folder === 'ground' ? soil.get(name) ?? GROUND_POINTS : folder === 'sky' ? night.get(name) : fine.get(f); };
  const put = (name: string, b: Uint8Array) => { if (all.includes(name) || out.files.has(name)) throw new Error(`${name} is there already`); out.files.set(name, b); }, taken = new Set<string>();
  /** it travels as WebP from now on */ const swap = (f: string, b: Uint8Array) => { const name = f.replace(/\.\w+$/, '.webp'); taken.add(f); if (name === f) { out.files.set(f, b); return; } put(name, b); out.gone.add(f); out.renamed[f] = name; };
  if (works) for (const s of sheets(all)) {
    const name = s.files[0].replace(/\.jpg$/, '.webp'); s.files.forEach(f => taken.add(f)); jobs.push(async () => {
      const raw = s.files.map(read), whole = await once(['sheet', s.least, s.most, s.tiles ?? 0, s.files.map(most), s.files.map(f => /_(\w+)\.jpg$/.exec(f)![1])], raw, async () => {
        const pictures = await Promise.all(raw.map(async (b, i) => { const [w, h, smaller] = fit(sizeOf(b), most(s.files[i])); return { kind: /_([a-z]+)\.jpg$/.exec(s.files[i])![1], w, h, rgb: await run(magick('jpg:-', ...smaller, '-depth', '8', 'rgb:-'), b) }; })), f = fold('', pictures);
        const at = (q: number, ...how: string[]) => run(magick('-size', `${f.w}x${f.h}`, '-depth', '8', 'gray:-', '-quality', String(q), ...plain, ...how, 'webp:-'), f.grey);
        /* of a relief its bumps count, elsewhere everything */ const relief = f.folds.flatMap((d, i) => pictures[i].kind === 'ra' ? [] : d.slice(3, /^nr[mh]$/.test(pictures[i].kind) ? 5 : 6).filter(Array.isArray)) as [number, number, number, number][];
        const webp = s.least < s.most ? await lightest(s.least, at, async w => enough(f.grey, await run(magick('webp:-', '-colorspace', 'gray', '-depth', '8', 'gray:-'), w), f.w, relief, s.tiles ?? Infinity), s.most) : await at(s.least);
        if (webp.length > raw.reduce((a, b) => a + b.length, 0)) return new Uint8Array(0); const head = new TextEncoder().encode(JSON.stringify(f.folds) + '\n'), both = new Uint8Array(head.length + webp.length); both.set(head); both.set(webp, head.length); return both;
      }); if (!whole.length) { s.files.forEach(f => taken.delete(f)); return; }
      const line = whole.indexOf(10) + 1, folds = JSON.parse(new TextDecoder().decode(whole.subarray(0, line))) as Fold[]; put(name, whole.subarray(line)); s.files.forEach((f, i) => { out.gone.add(f); out.folds[f] = [name, ...folds[i].slice(1)] as Fold; });
    });
  }
  if (works) for (const f of all) if (/^car\/.*\.png$/.test(f)) jobs.push(async () => { const b = read(f), small = await once('mask', [b], async () => { const w = await run(magick('png:-', ...exact), b); return w.length < b.length ? w : new Uint8Array(0); }); if (small.length) swap(f, small); });
  // Colours on and in a car: as good as their grain needs it, and never below 72, for there are dials and letters among them. What is printed on the paint is mostly air and letters: how thick it lies needs few steps, unless it is worn or fades away
  if (works) for (const f of all) if (/^car\/.*\.(webp|jpg)$/.test(f) && !/\/(livery_mask|digits|[^/]*_nrm\.)/.test(f)) jobs.push(async () => {
    const b = read(f), type = f.endsWith('.jpg') ? 'jpg:-' : 'webp:-', print = f.endsWith('/livery_decals.webp'), small = await once(['colours', print], [b], async () => {
      const raw = (p: Uint8Array, type = 'webp:-') => run(magick(type, '-depth', '8', 'rgba:-'), p), was = await raw(b, type), few = print && !fades(was);
      const at = (q: number, ...how: string[]) => run(magick(type, '-quality', String(q), ...plain, ...(print ? [] : even), ...how, '-define', `webp:exact=${!print}`, '-define', `webp:alpha-quality=${few ? 60 : 100}`, 'webp:-'), b), w = print ? await at(72) : await lightest(72, at, async w => alike(was, await raw(w), sizeOfAny(f, b)[0])); return w.length < b.length * 0.9 ? w : new Uint8Array(0);
    });
    if (small.length) swap(f, small);
  });
  // Colours of the landscape: as good as their grain needs it; small ones are often smooth, would show steps, and give little. Below 50 white snow gets a tint, which `alike` does not see.
  // WebP takes from rough spots what it gives to smooth ones: with half as much of that as usual (`even`) the smooth ones hardly change, and all together gets a little lighter.
  // A leaf is cut out where its opacity falls below a threshold that trembles by more than a sixteenth (`hole` in src/gfx/flora.ts), so sixteen steps are enough: made smaller it would have 256, and its outline would weigh more than its colour
  if (works) for (const f of all) if (/^(ground|plants|rocks|animals)\/.*_col\.webp$|^props\/\w+\.webp$/.test(f)) jobs.push(async () => {
    // leaves and fur are dappled, so only roads, stones and walls are watched for a wrong tint; and as every packing costs them a little, they stay as they came unless that saves a fifth
    const atlas = f === 'props/people.webp' ? people : undefined;
    const b = read(f); if (!atlas && b.length < 100e3) return; const steps = f.startsWith('plants/') ? 70 : 100, dappled = /^(plants|animals)\//.test(f), small = await once(['grain', most(f), steps, dappled, ...atlas ? [atlas.key] : []], [b], async () => {
      const [W, , smaller] = fit(sizeOfWebP(b), most(f)), first = thinner(smaller), raw = (p: Uint8Array, ...how: string[]) => run(magick('webp:-', ...how, '-depth', '8', 'rgba:-'), p);
      const was = atlas ? atlas.move(await raw(b)) : await raw(b, ...first);
      const input = atlas ? ['-size', `${atlas.width}x${atlas.height}`, '-depth', '8', 'rgba:-'] : ['webp:-', ...first];
      const at = (q: number, ...how: string[]) => run(magick(...input, '-quality', String(q), ...plain, ...even, ...how, '-define', 'webp:exact=true', '-define', `webp:alpha-quality=${steps}`, '-define', 'webp:alpha-filtering=2', 'webp:-'), atlas ? was : b);
      const w = await lightest(50, at, async w => alike(was, await raw(w), atlas?.width ?? W, dappled ? Infinity : 1.4)); return atlas || w.length < b.length * (dappled ? 0.9 : 0.8) ? w : new Uint8Array(0);
    }); if (small.length) out.files.set(f, small);
  });
  // The photographs in the menus: nobody drives up to them. Dust and northern lights are smooth, so here WebP may blur the seams between its squares, which would take the grain off a road
  if (works) for (const f of all) if (/^ui\/.*\.webp$/.test(f)) jobs.push(async () => { const b = read(f), small = await once('photograph', [b], async () => { const w = await run(magick('webp:-', '-quality', '65', ...plain, ...seams, 'webp:-'), b); return w.length < b.length * 0.9 ? w : new Uint8Array(0); }); if (small.length) out.files.set(f, small); });
  // Skies: at 75 their clouds stay when WebP may blur the seams between its squares, and a step of one shade drowns in the grain of the finished picture (without that blur the softest clouds turn into squares below 85). The gains are exponents, not colours: they are kept better and made smaller as they are.
  // A night with so few points is drawn eight times as large as on paper, so it is kept best of all
  if (works) for (const f of all) if (/^sky\/.*_(base|gain)\.jpg$/.test(f)) jobs.push(async () => {
    const b = read(f), small = await once(['sky', most(f)], [b], async () => { const [, , smaller] = fit(sizeOf(b), most(f)), gain = f.endsWith('_gain.jpg'), w = await run(magick('jpg:-', ...(gain ? smaller : thinner(smaller)), '-quality', smaller.length ? '97' : gain ? '92' : '75', ...plain, ...gain || smaller.length ? [] : seams, 'webp:-'), b); return w.length < b.length ? w : new Uint8Array(0); });
    if (small.length) swap(f, small);
  });
  await several(jobs);
  if (tidy) { for (const f of all) if (f.endsWith('.jpg') && !taken.has(f)) jobs.push(async () => { const b = read(f), small = await once('tables', [b], async () => { const t = await run(['jpegtran', '-copy', 'none', '-optimize'], b); return t.length < b.length ? t : new Uint8Array(0); }); if (small.length) out.files.set(f, small); }); await several(jobs); }
  return out;
}

// ---------------------------------------------------------------------------------------------- models
await MeshoptEncoder.ready;
/** how finely the corners stand (m) and point (bits a direction), and how many shades their colours have: a tenth of a millimetre for the car one walks round, whose shut lines lie so close to the paint that they break up otherwise, half a one for leaves, stones and people; the last shape of a car is seen from 50 m. Colours of other models are often numbers with a meaning and stay as they are */
const fineness = (f: string): [number, number, number] => f.endsWith('/car.glb') ? [1e-4, 11, 95] : f.endsWith('/car_lod2.glb') ? [1e-3, 9, 95] : f.endsWith('/car_lod1.glb') ? [3e-4, 10, 95] : f.startsWith('car/') ? [2e-4, 10, 255] : /^(plants|rocks|props\/crowd)/.test(f) ? [5e-4, 9, 255] : [2.5e-4, 9, 255];
/** the program that packs LZMA2, which is a tenth lighter than deflate for models and which src/shared/lzma.ts unpacks: 7-Zip or xz, whichever is there */
const PACKER = Bun.which('7z') ? ['7z', 'a', '-txz', '-an', '-si', '-so', '-mx=9', '-m0=lzma2:d=16m:lc=0:lp=0:pb=0:fb=273:mc=2000', 'x'] : Bun.which('xz') ? ['xz', '-c', '-T1', '--lzma2=preset=9e,dict=16MiB,lc=0,lp=0,pb=0,nice=273,mf=bt4,depth=2000'] : null;
if (!PACKER) console.log('neither 7z nor xz here: models are packed with deflate, which makes the page some 7 MB heavier');
/** an .xz file is that and a frame round it: 12 bytes, a head that says how long it is, and what comes after the end */
const unframed = (x: Uint8Array): Uint8Array => { const b = x.subarray(12 + (x[12] + 1) * 4), out = new Uint8Array(sizesOf(b).end + 1); out[0] = LZMA; out.set(b.subarray(0, out.length - 1), 1); return out; };
/** two ways of deflating, sometimes one is better, sometimes the other */
const squeeze = async (b: Uint8Array) => {
  const all = [Z.Z_DEFAULT_STRATEGY, Z.Z_FILTERED].map((strategy): Uint8Array => deflateRawSync(b, { level: 9, memLevel: 9, strategy })); if (PACKER) all.push(unframed(await run(PACKER, b)));
  return all.reduce((a, b) => b.length < a.length ? b : a);
};
/** the plain text of a pack, squeezed the same way */
export const lightText = (b: Uint8Array): Promise<Uint8Array> => once(['text', PACKER], [b], () => squeeze(b));
/** Only paint has chips (the blue channel). A bare material never reads its picture coordinates.
 * The gloves have already left their measurements on the wheel. */
export function carLayers(nodes: ReturnType<typeof parseGLB>, pictures: string[]): void {
  for (const n of nodes) for (const p of n.parts) {
    if (p.material === 'paint') continue;
    if (!pictures.includes(p.material)) p.uv = null;
    if (p.color) for (let i = 2; i < p.color.length; i += 4) p.color[i] = 0;
  }
}

const CREW = hash('src/gfx/people/omit.ts', 'src/gfx/people/seats.ts', 'src/gfx/arms.ts');

/** `smaller`: the smaller shapes of this car. They only say how many triangles each part may have, and come out of the full one (levels.ts) */
export function lightModel(f: string, raw: Buffer, smaller: Buffer[] = [], people?: CrowdSheet): Promise<Uint8Array> {
  const pictures = f.startsWith('car/') ? Object.entries(JSON.parse(readFileSync(join(ROOT, 'assets', dirname(f), 'tex/materials.json'), 'utf8')) as Record<string, { textures?: object }>)
    .filter(([, m]) => Object.keys(m.textures ?? {}).length).map(([name]) => name) : null;
  const crowd = f.startsWith('props/crowd-');
  const pairs = f.endsWith('/car.glb') || /^(props|animals|plants|rocks)\//.test(f);
  const car = /^car\/([^/]+)\/car(?:_lod[12])?\.glb$/.exec(f)?.[1] ?? (f.startsWith('onesies/') ? 'piggyback' : undefined);
  return once(['model', fineness(f), PACKER, pictures, pairs, ...crowd ? [people?.key ?? CROWD] : [], ...car ? [CREW, car] : [], ...smaller.length ? [SMALLER] : []], [raw, ...smaller], async () => {
    const parse = (b: Buffer) => {
      const ns = parseGLB(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer);
      return car ? undress(ns, car) : crowd ? cast(ns, f.endsWith('-warm.glb') ? 'warm' : f.endsWith('-snow.glb') ? 'snow' : 'wet') : ns;
    }, nodes = people?.models.get(f) ?? parse(raw);
    if (pictures) carLayers(nodes, pictures);
    const pack = (mirror: boolean) => packNodes(nodes, i => MeshoptEncoder.reorderMesh(i, true, true), ...fineness(f), mirror);
    const shape = pack(false);
    const behind = smaller.length ? choose(unpackNodes(shape), smaller.map(b => budget(parse(b)))).behind : (full: Uint8Array) => full;
    const plain = await squeeze(behind(shape));
    if (!pairs) return plain;
    // Scenery keeps all its shapes, even where the far one was drawn anew. Equal corners can still be shared across them.
    // Neither order nor numbers change, so both versions of a car take the same lists.
    const paired = await squeeze(behind(pack(true)));
    return paired.length < plain.length ? paired : plain;
  });
}
