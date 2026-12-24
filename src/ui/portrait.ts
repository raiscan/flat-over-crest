/** A small picture of the player's own car, taken in the garage: for pages where the car itself is not in sight. */
import { liveryOf, type Settings } from '../contracts.ts';
import { h } from './dom.ts';

const W = 680, H = 426;

/** everything that changes how the car looks */
export const lookOf = (s: Settings): string => JSON.stringify([s.car, s.metal, liveryOf(s)]);

export class Portrait {
  readonly el = h('canvas', 'foc-portrait') as HTMLCanvasElement;
  /** what the car looked like when the picture was taken; '' = none yet */
  look = '';
  constructor() { this.el.width = W; this.el.height = H; }
  /** `box`: where the car is in `source`, 0..1: left, top, right, bottom */
  take(source: HTMLCanvasElement, box: readonly number[], look: string): void {
    const c = this.el.getContext('2d'); if (!c) return;
    // the car with some air round it, in the shape of our picture
    const [x0, y0, x1, y1] = [box[0] * source.width, box[1] * source.height, box[2] * source.width, box[3] * source.height];
    const w = Math.min(source.width, source.height * W / H, Math.max((x1 - x0) * 1.09, (y1 - y0) * 1.28 * W / H)), hgt = w * H / W;
    const left = Math.min(source.width - w, Math.max(0, (x0 + x1 - w) / 2)), top = Math.min(source.height - hgt, Math.max(0, y1 - hgt * 0.90));
    c.imageSmoothingQuality = 'high'; c.drawImage(source, left, top, w, hgt, 0, 0, W, H); this.look = look;
  }
}
