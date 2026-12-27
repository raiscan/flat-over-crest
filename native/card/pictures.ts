/**
 * Pictures in ordinary memory. A browser keeps the dots of an ImageBitmap to itself, and copying them out by way of a canvas spoils everything that is half see-through.
 * So in this program `createImageBitmap` gives a `Picture` for whatever the game reads from its files, decoded beside the page; the engine's own still does the rest.
 */
import { Picture } from './gl.ts';

type Decoded = { image: { displayWidth: number; displayHeight: number; allocationSize(o: object): number; copyTo(to: Uint8Array, o: object): Promise<unknown>; close(): void } };
declare const ImageDecoder: { new (o: { data: ArrayBuffer; type: string; colorSpaceConversion: 'none'; preferAnimation: false }): { decode(): Promise<Decoded>; close(): void } };

async function decode(file: Blob): Promise<Picture> {
  const d = new ImageDecoder({ data: await file.arrayBuffer(), type: file.type, colorSpaceConversion: 'none', preferAnimation: false });
  try { const { image } = await d.decode(), form = { format: 'RGBA' }, dots = new Uint8Array(image.allocationSize(form)), p = new Picture(image.displayWidth, image.displayHeight, dots); await image.copyTo(dots, form); image.close(); return p; } finally { d.close(); }
}
const cut = (p: Picture, x: number, y: number, w: number, h: number): Picture => { const d = new Uint8Array(w * h * 4); for (let j = 0; j < h; j++) d.set(p.data!.subarray(((y + j) * p.width + x) * 4, ((y + j) * p.width + x + w) * 4), j * w * 4); return new Picture(w, h, d); };
const upsideDown = (p: Picture): Picture => { const row = p.width * 4, d = new Uint8Array(p.data!.length); for (let y = 0; y < p.height; y++) d.set(p.data!.subarray(y * row, (y + 1) * row), (p.height - 1 - y) * row); return new Picture(p.width, p.height, d); };
/** smaller: each new dot is the mean of the old ones it covers */
function small(p: Picture, w: number, h: number): Picture {
  const d = new Uint8Array(w * h * 4), a = p.data!; for (let y = 0; y < h; y++) { const y0 = Math.floor(y * p.height / h), y1 = Math.max(y0 + 1, Math.floor((y + 1) * p.height / h)); for (let x = 0; x < w; x++) { const x0 = Math.floor(x * p.width / w), x1 = Math.max(x0 + 1, Math.floor((x + 1) * p.width / w)), n = (x1 - x0) * (y1 - y0);
    for (let c = 0; c < 4; c++) { let s = n >> 1; for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) s += a[(j * p.width + i) * 4 + c]!; d[(y * w + x) * 4 + c] = s / n; } } } return new Picture(w, h, d);
}
export function install(page: Record<string, any>): void {
  const own = page.createImageBitmap.bind(page) as (...a: unknown[]) => Promise<ImageBitmap>, canvas = (p: Picture): OffscreenCanvas => { const c = new OffscreenCanvas(p.width, p.height); c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(p.data! as Uint8Array<ArrayBuffer>), p.width, p.height), 0, 0); return c; };
  /** what comes from a canvas has been through one already */
  const drawn = (b: ImageBitmap): Picture => { const c = new OffscreenCanvas(b.width, b.height).getContext('2d', { willReadFrequently: true })!; c.drawImage(b, 0, 0); const d = c.getImageData(0, 0, b.width, b.height).data; b.close(); return new Picture(b.width || c.canvas.width, b.height || c.canvas.height, new Uint8Array(d.buffer)); };
  page.ImageBitmap = Picture;
  // the other way to such a picture: a canvas gives its own away
  const give = page.OffscreenCanvas.prototype.transferToImageBitmap; page.OffscreenCanvas.prototype.transferToImageBitmap = function () { return drawn(give.call(this)); };
  page.createImageBitmap = async (from: unknown, ...r: any[]): Promise<unknown> => {
    let p = from instanceof Picture ? from : from instanceof Blob && /^image\/(jpeg|png|webp)$/.test(from.type) ? await decode(from) : drawn(await own(from)); if (typeof r[0] === 'number') { p = cut(p, r[0], r[1], r[2], r[3]); r = r.slice(4); } const o = (r[0] ?? {}) as ImageBitmapOptions;
    if (o.imageOrientation === 'flipY') p = upsideDown(p); const w = o.resizeWidth ?? p.width, h = o.resizeHeight ?? p.height; if (w !== p.width || h !== p.height) p = small(p, w, h); return p === from ? new Picture(p.width, p.height, p.data!.slice()) : p;
  };
  for (const Kind of [page.CanvasRenderingContext2D, page.OffscreenCanvasRenderingContext2D]) { const draw = Kind.prototype.drawImage; Kind.prototype.drawImage = function (i: unknown, ...a: unknown[]) { return draw.call(this, i instanceof Picture ? canvas(i) : i, ...a); }; }
}
