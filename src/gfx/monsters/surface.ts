/** Repeating colour and tangent-space relief for small areas. Each piece in a material shares one tile. */
import type { Node } from '../glb.ts';
import { spread, type Tile } from './skin.ts';
import { tau } from './kit.ts';

const area = 128, count = area * area;
export const textures = ['wood', 'fur', 'scales', 'rubber', 'fabric', 'matt', 'privet', 'torch', 'crepe', 'skin'];
const cache = new Map<string, Tile>();
export const tileSize = area;
const weave = (name: string) => name === 'wool' ? 'fur' : name;

/** Long straight lines on the sleeve, circles packed in staggered rows on the cut.
 * The colour of the actual fibre comes from its finish, so every shade shares this tile. */
function bristles() {
  const px = new Uint8Array(count * 4), bump = new Uint8Array(count * 4);
  const hash = (i: number) => {
    const a = Math.imul(i ^ (i << 7), 120647683);
    return (Math.imul(a ^ (a >>> 13), 203819687) >>> 16) / 65536;
  };
  for (let j = 0; j < area; j++) for (let i = 0; i < area; i++) {
    const k = 4 * (j * area + i), grain = hash(i * 137 + j * 3271);
    let c: number, x: number, y = 0;
    if (j < 48) {
      const a = (i + .5) / 4, tooth = Math.floor(a), f = a - tooth;
      const dark = hash(tooth * 1103 + 124);
      c = (.572 + dark * .417) * (.757 + .243 * j / 44) * (.063 + 1.011 * Math.sin(Math.PI * f));
      if (f < .5 && f > .25) c += .125 + .238 * hash(tooth * 991);
      const drift = .271 * Math.sin(.295 * i) + .146 * Math.sin(.64 * i);
      c *= .9 + drift;
      if (j > 39 - 8 * dark) c += .243;
      if (j > 40 && tooth % 3 === 1) c += .105;
      x = .518 * Math.cos(Math.PI * f);
    } else {
      const row = Math.floor(j / 4), col = Math.floor(i / 4 + .5 * (row & 1));
      const n = col + row * 41, r = hash(17 + n * 389);
      const dx = i / 4 + .5 * (row & 1) - col - .228 - .309 * hash(n + 83);
      const dy = j / 4 - row - .216 - .337 * hash(96 * n + 127);
      c = dx * dx + dy * dy < .179 ? .839 + r * .221 - .337 * dy : .33 + .173 * r;
      x = .534 * dx; y = .534 * dy;
    }
    const value = Math.min(255, (c + .053 * (grain - .5)) * 255);
    px[k] = value; px[k + 1] = value * .978; px[k + 2] = value * .956; px[k + 3] = 255;
    bump[k] = 128 + 116 * x; bump[k + 1] = 128 + 116 * y; bump[k + 2] = 245 - 32 * c; bump[k + 3] = 255;
  }
  return { w: area, h: area, px, bump };
}

export function tile(name: string): Tile | undefined {
  // The bundle supplies its own coordinates. Leave it out of the world projection in grain().
  if (name.startsWith('bristle_')) {
    if (!cache.has('bristle')) cache.set('bristle', bristles());
    return cache.get('bristle');
  }
  name = weave(name);
  const found = cache.get(name);
  if (found || !textures.includes(name)) return found;
  const px = new Uint8Array(count * 4), bump = new Uint8Array(count * 4), relief = new Float32Array(count);
  const flank = name === 'skin' ? new Uint8Array(px.length) : undefined;
  for (let j = 0; j < area; j++) for (let i = 0; i < area; i++) {
    const q = j * area + i, x = i / area, y = j / area;
    const rnd = (Math.imul(q ^ (q << 9), 15485863) >>> 16) / 65536 - .5;
    let h = .34 + rnd * .36;
    if (flank) {
      // The long axis crosses the grain. The other runs from the cool of a vein
      // through the back of the hand and the pink of a joint to the pale palm.
      const bend = .019 * Math.sin(tau * (3*x + y)) + .01 * Math.sin(tau * (6*y - 2*x));
      const crease = (a: number) => Math.max(0, Math.cos(tau*a)) ** 8;
      const lines = crease(17*x + 9*y + 6*bend) + .66*crease(13*x - 17*y + 4*bend);
      const pore = Math.max(0, rnd-.32)*4;
      h = .48 - .26*lines + .21*rnd - .38*pore;
      const a = 235 + 26*(h-.42) + 4*Math.sin(tau*(x + 3*y)), flush = Math.exp(-(((y-.63)*6)**2));
      // Carry the same pores through the ink. Here the second coordinate
      // runs down the side of the hand and can no longer choose a tint.
      const blush = 2 + 2*Math.sin(tau*(2*x-y));
      flank[4*q] = a + blush; flank[4*q+1] = flank[4*q+2] = a - blush; flank[4*q+3] = 255;
      px[4*q] = Math.min(255, a - 47*Math.max(0, 1-y*4.5) + 22*flush + 26*Math.max(0, 3*y-2));
      px[4*q+1] = Math.min(255, a - 13*Math.max(0, 1-y*4.5) - 25*flush + 34*Math.max(0, 3*y-2));
      px[4*q+2] = Math.min(255, a + 11*Math.max(0,1-y*4) - 21*flush + 42*Math.max(0, 3*y-2));
      px[4*q+3] = 255; relief[q] = h;
      continue;
    } else if (name === 'crepe') {
      const a = tau * (x*27 + .22*Math.sin(tau*8*y)), b = tau * (y*23 + .26*Math.sin(tau*9*x));
      h += .13 + .19*Math.cos(a) + .15*Math.sin(b) + .12*Math.sin(tau*5*x+.6*Math.cos(b));
    } else if (name === 'wood') {
      const d = y + .021 * Math.sin(tau * x) * Math.cos(2 * tau * y) + .009 * Math.sin(tau * (x + 3 * y));
      h += .16 * Math.sin(15 * tau * d) + .1 * Math.sin(31 * tau * d);
    } else if (name === 'fur') {
      const d = x + .026 * Math.sin(tau * (y + x)) + .013 * Math.cos(tau * 3 * y);
      h += .172 * Math.cos(tau * (d * 43 + y)) + .18 * Math.sin(tau * 27 * d);
    } else if (name === 'scales') {
      const l = y * 8, u = (x * 8 + .5 * (Math.floor(l) % 2)) % 1 - .5;
      h = Math.min(1, Math.max(.02, 1.22 - u * u * 1.6 - (l % 1))) + .1 * rnd;
    } else if (name === 'privet') {
      // Overlapping pairs, a pale vein and the dark fold where a leaf slips under its neighbour.
      const row = y * 6, u = (x * 6 + .5 * (Math.floor(row) % 2)) % 1 - .5, v = row % 1 - .5;
      const spine = Math.abs(v + Math.abs(u) * .62 - .145);
      h = .19 + rnd * .26 + .76 * Math.max(0, 1 - 4 * u * u - 1.75 * spine) + .26 * Math.max(0, 1 - spine * 22);
    } else if (name === 'fabric' || name === 'torch') h += .16 * Math.sin(tau * x * 32) + .16 * Math.cos(tau * y * 32);
    relief[q] = h;
    px[q * 4] = px[q * 4 + 1] = px[q * 4 + 2] = Math.min(255, 163 + 119 * h);
    if (name === 'crepe') {
      const spot = Math.max(0, Math.sin(tau*(x*3-y*2)) + Math.cos(tau*(y*4+x)) + rnd - 1.83);
      px[q*4] *= 1 - .38*spot; px[q*4+1] *= 1 - .55*spot; px[q*4+2] *= 1 - .77*spot;
    }
    px[q * 4 + 3] = 255;
  }
  for (let q = 0; q < count; q++) {
    const h = relief[q], f = name === 'matt' ? 15 : name === 'rubber' ? 45 : 87;
    bump[q * 4] = 128 + f * (h - relief[q + 1 - (q % area === area - 1 ? area : 0)]);
    bump[q * 4 + 1] = 128 + f * (h - relief[(q + area) % count]);
    bump[q * 4 + 2] = 235 - 44 * h; bump[q * 4 + 3] = 255;
  }
  const small = { w: area, h: area, px, bump };
  const out = name === 'skin' || name === 'crepe' ? spread(small, flank) : small;
  cache.set(name, out); return out;
}
export function grain(nodes: Node[]) {
  for (const n of nodes) for (const p of n.parts) {
    if (p.material === 'skin' || !textures.includes(weave(p.material)) || !p.uv) continue; // The hand brings its own grain and tints.
    const f = p.material === 'wood' ? 1.4 : p.material === 'crepe' ? 2 : 3.15;
    for (let j = 0; j < p.position.length; j += 3) {
      const x = p.position[j], y = p.position[j + 1], z = p.position[j + 2], u = j / 3 * 2;
      const cloth = p.material === 'crepe';
      p.uv[u] = f * (z + .714 * x) / (cloth ? 4 : 1); p.uv[u + 1] = f * (y + .142 * z - .11 * x) / (cloth ? 2 : 1);
    }
  }
}
