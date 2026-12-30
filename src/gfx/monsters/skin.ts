import { marks } from './names.ts';
import { Press } from './press.ts';
import type { V } from './kit.ts';

// The upper half is a chart of the two flanks. Below it the grain repeats
// across the width, with a choice of tints from vein to palm.
export const width = 512, height = 256;
export const tattoo = { name: 'helpinghand', x: 72, y: 28, w: 368, h: 72 } as const;
export type Tile = { w: number; h: number; px: Uint8Array; bump: Uint8Array; stain?: (accent: V) => Uint8Array };

export function spread(tile: Tile, flank?: Uint8Array): Tile {
  const px = new Uint8Array(width * height * 4), bump = new Uint8Array(px.length);
  for (let j = 0; j < height; j++) {
    const row = (j % tile.h) * tile.w * 4, end = row + tile.w * 4;
    const colour = (flank && j < tile.h ? flank : tile.px).subarray(row, end);
    const grain = tile.bump.subarray(row, end);
    for (let i = 0; i < width; i += tile.w) {
      const k = 4*(j*width + i);
      px.set(colour, k); bump.set(grain, k);
    }
  }
  if (!flank) return { w: width, h: height, px, bump };
  const { name, w, h } = tattoo, press = new Press();
  marks[name][1](press);
  const ink = press.run(w,h);
  const dyes = new Float32Array(w*h*2);
  for (let j = 1; j < h-1; j++) for (let i = 1; i < w-1; i++) {
    const k = j*w+i, q = k*4, d = ((Math.imul(k ^ k<<13, 15485863) >>> 16) / 65536);
    const alpha = (ink[q+3]*4 + ink[q-1] + ink[q+7] + ink[q+3-4*w] + ink[q+3+4*w]) / 2040;
    const a = alpha * (.89 + .085*d + .019*Math.sin(i*.14+j*.19));
    dyes[2*k] = a;
    dyes[2*k+1] = ink[q] > 78 ? a*.55 : 0;
  }
  const stain = (accent: V) => tattooed(px, dyes, accent);
  return { w: width, h: height, px: stain([.012,.037,.052]), bump, stain };
}

// Only the pigment changes. Roughness, relief and the unprinted skin stay put.
function tattooed(base: Uint8Array, dyes: Float32Array, accent: V) {
  const px = base.slice(), { x, y, w, h } = tattoo;
  const blue = [.115,.208,.298].map((v,i) => v + .30*Math.sqrt(accent[i]));
  const red = [.72,.31,.29];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = (j*w+i)*2, q = ((y+j)*width+x+i)*4;
    const rust = dyes[k+1], a = dyes[k] - rust;
    for (let c = 0; c < 3; c++) px[q+c] = base[q+c]*(1 - a*(1-blue[c]) - rust*(1-red[c]));
  }
  return px;
}
