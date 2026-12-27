import type { Device, Tex } from './gl.ts';

export interface SheetPace {
  rows: number;
  turn(): Promise<void>;
}

/** A whole paint sheet is 64 MB. Some drivers take it at once in the background.
 * Try one while the screen is covered. Where that blocks, leave time between strips
 * for the next picture. The film and the garage each keep their own clock. */
export async function uploadSheet(g: Device, t: Tex, b: ImageBitmap, pace: SheetPace, live = true) {
  if (pace.rows && live) {
    for (let y = 0; y < b.height; y += pace.rows) {
      g.strip(t, b, y, Math.min(pace.rows, b.height - y));
      await pace.turn();
    }
  } else {
    const start = performance.now();
    g.upload(t, b);
    if (performance.now() - start > 6) pace.rows = 256;
    if (live) await pace.turn();
  }
}
