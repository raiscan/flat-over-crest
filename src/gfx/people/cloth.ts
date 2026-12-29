/** Tangent slopes in red and green, yarn and polish in blue and alpha. Every dye uses the same short roll. */
import { tau, unit } from './cut.ts';

export enum Cloth { Cotton, Hide, Wax, Towelling, Silk, Denim, Rubber, Metal, Knit, Tweed, Nylon, HidePile, Skin, Crease, Count }
export const width = 128;
const { cos, sin, abs, floor } = Math;
const random = (j: number) => {
  const x = Math.imul(j ^ 0x75ecc, 1566083941);
  return (Math.imul(x ^ (x >>> 15), 2105791037) >>> 8) / 16777216;
};
const noise = (u: number, v: number, cols: number, rows: number) => {
  const x = floor(u * cols), y = floor(v * rows), a = u * cols - x, b = v * rows - y;
  const p = x & (cols - 1), q = (x + 1) & (cols - 1), l = (y & (rows - 1)) * 193, r = ((y + 1) & (rows - 1)) * 193;
  return ((1 - a) * random(l + p) + a * random(l + q)) * (1 - b) + ((1 - a) * random(r + p) + a * random(r + q)) * b;
};
export function swatches() {
  const n = width * width, pixels = new Uint8Array(4 * n * Cloth.Count), relief = new Float32Array(n);
  for (let z = 0; z < Cloth.Count; z++) {
    for (let i = 0; i < n; i++) {
      const x = i % width, y = floor(i / width), u = x / width, v = y / width, fuzz = random(i + z * 719) - .5;
      const warp = cos(tau * u * 32), weft = cos(tau * v * 32), slant = sin(tau * (u - v) * 8);
      let h = .5 + .14 * fuzz, value = .5, polish = .5;
      if (z === Cloth.Hide) {
        // Fine branching fissures in the grain. It takes a polish on the high spots first.
        const d = noise(u, v, 8, 8) - .5, pit = abs(noise(u + d * .05, v, 16, 32) + d * .34 - .52);
        h += .29 * d - .35 * Math.exp(-pit * 18); polish = 1.75 * h - .2; value = .2 + .83 * h;
      } else if (z === Cloth.Crease) {
        const a = noise(u, v, 4, 4), b = noise(u, v, 8, 4), d = noise(u + .09 * b, v + .16 * a, 4, 16);
        const fold = abs(d + .27 * b + .15 * a - .73);
        h = .31 * a + .31 * b + .38 * d - .19 * Math.exp(-20 * fold);
        value = .21 + .69 * h + .15 * fuzz; polish = d;
      } else if (z === Cloth.Towelling) {
        const loop = cos(tau * (v * 16 + .24 * cos(tau * u * 24))), rib = sin(tau * u * 24);
        h += .18 * loop + .2 * rib + .28 * fuzz; value = .27 + .49 * h + .17 * fuzz;
      } else if (z === Cloth.Tweed) {
        // Alternate the slope every eight threads. Odd lengths of both yarns show on the surface.
        const angle = .5 * (1 - cos(tau * u * 4));
        const bone = cos(tau * (v * 16 + 1.6 * angle)), fleck = noise(u, v, 64, 32) - .5;
        const check = .5 * (cos(tau * u * 2) + cos(tau * v * 2));
        h += .14 * bone + .06 * warp + .075 * weft + .14 * fleck;
        value = .5 + .12 * bone + .51 * fleck + .08 * check + .24 * fuzz;
      } else if (z === Cloth.Nylon) {
        const grid = Math.max(cos(tau * u * 8), cos(tau * v * 8)), cord = grid > .94 ? 1 : 0;
        h = .47 + .05 * warp + .037 * weft + .09 * cord + .04 * fuzz;
        value = .42 + .12 * cord + .045 * slant + .11 * fuzz; polish = .58 + .22 * warp - .25 * cord;
      } else if (z === Cloth.HidePile) {
        const lay = noise(u, v, 8, 8), fibre = noise(u + lay * .1, v, 64, 16) - .5;
        h += .4 * fibre + .36 * (lay - .5);
        value = .52 + fibre * .44 + (lay - .5) * .31 + .34 * fuzz;
      } else if (z === Cloth.Skin) {
        const pore = noise(u, v, 32, 32), vein = noise(u, v, 4, 4);
        h = .5 + .075 * (pore - .5) + .025 * fuzz; value = .51 + .09 * (vein - .5) + .04 * fuzz; polish = .45 + pore * .12;
      } else if (z === Cloth.Knit) {
        const stitch = cos(tau * (u * 16 + .39 * cos(tau * 12 * v))), ribs = cos(tau * (v * 12 + .22 * stitch));
        h += .17 * stitch + .13 * ribs + .083 * fuzz; value = .46 + .15 * stitch + .12 * ribs + .25 * fuzz;
      } else if (z === Cloth.Rubber || z === Cloth.Metal) {
        h += .1 * fuzz; value = .5 + fuzz * .15; polish = .48 + fuzz * .58;
      } else {
        const twill = warp * (.5 + .47 * slant) + weft * (.5 - .47 * slant);
        const wet = noise(u, v, 8, 8) - .5;
        if (z === Cloth.Wax) { h += .081 * twill + .23 * wet; value = .5 + .135 * twill + .19 * wet; polish = .5 + .43 * wet + .4 * fuzz; }
        else if (z === Cloth.Silk) { h = .5 + .056 * warp + .024 * weft + .046 * fuzz; value = .5 + .13 * weft; polish = .54 + .18 * warp; }
        else { h += .2 * twill + .063 * slant; value = .5 + .18 * twill + (z === Cloth.Denim ? .19 : .06) * slant + .08 * fuzz; }
      }
      const o = (z * n + i) * 4; relief[i] = h;
      pixels[o + 2] = Math.round(255 * unit(value)); pixels[o + 3] = Math.round(255 * unit(polish));
    }
    for (let i = 0; i < n; i++) {
      const o = (z * n + i) * 4, first = i & -width;
      pixels[o] = 255 * unit(.5 + relief[first + ((i - 1) & (width - 1))] - relief[first + ((i + 1) & (width - 1))]);
      pixels[o + 1] = 255 * unit(.5 + relief[(i - width) & (n - 1)] - relief[(i + width) & (n - 1)]);
    }
  }
  return pixels;
}
