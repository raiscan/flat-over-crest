import type { Device, Tex } from './gl.ts';

export interface SheetPace { turn(): Promise<void> }
const strips = new WeakSet<Device>();

/** A whole paint sheet is 64 MB. Try it on the first car while the screen
 * is covered. Where that blocks the page, give the garage and the film
 * a turn between strips. Other drivers take the whole sheet in the background. */
export async function uploadSheet(g: Device, t: Tex, b: ImageBitmap, pace?: SheetPace) {
  if (pace && strips.has(g)) {
    const rows = 256;
    for (let y = 0; y < b.height; y += rows) {
      g.strip(t, b, y, Math.min(rows, b.height - y));
      await pace.turn();
    }
  } else {
    const start = performance.now();
    g.upload(t, b);
    if (performance.now() - start > 6) strips.add(g);
    if (pace) await pace.turn();
  }
}
