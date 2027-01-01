/** Repeating colour and tangent-space relief for small areas. Each piece in a material shares one tile. */
import type { Node } from '../glb.ts';
import { spread, width, height, type Tile } from './skin.ts';
import { tau } from './kit.ts';
import { Press } from './press.ts';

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

// The same foundry mark as on the rally tyres, cut into a steel mould along with two witness lines,
// the direction arrows and the fine fluting at the shoulder. A half-turn fits on one small tile.
function sidewall(): Tile {
  const p = new Press();
  p.bend = (x, y) => [x + .18 * (14 - y), y];
  p.add('0 0 13 0 13 4 9 4 9 14 4 14 4 4 0 4|11 14 16 0 22 0 26 14 21 14 20.5 11 17 11 16 14/17.5 8 20 8 19 3');
  p.add('27 14 27 0 36 0 Q43 0 40 7 37 8 41 14 35 14 32 9 32 14/32 3 32 6 35 6 Q38 3 35 3|42 14 42 0 47 0 52 7 52 0 56 0 56 14 51 14 46 7 46 14');
  p.print(0xffffff);
  const name = p.run(54, 16), px = new Uint8Array(count * 4), bump = new Uint8Array(px.length), relief = new Float32Array(count);
  for (let j = 0; j < area; j++) for (let i = 0; i < area; i++) {
    const q = j * area + i, k = 4 * q, x = j < 64 ? 127 - i : i, y = j < 64 ? j : 127 - j;
    const grain = (Math.imul(q ^ (q << 9), 15485863) >>> 16) / 65536 - .5;
    const letters = x >= 37 && x < 91 && y >= 13 && y < 29 ? name[4 * ((28 - y) * 54 + x - 37) + 3] / 255 : 0;
    const rib = y === 7 || y === 10 || y === 31 || y === 35;
    const flute = y >= 37 && y < 43 && (x + (y >> 1)) % 4 < 2;
    const mark = Math.abs(x - 64) - Math.abs(y - 21) * .68;
    const arrow = y > 14 && y < 28 && mark > 37 && mark < 50 && (mark - 37) % 7 < 3;
    const pad = letters + (arrow ? .62 : rib ? .39 : flute ? .24 : 0);
    const c = Math.min(255, 148 + 115 * pad + 17 * grain + (y >= 45 || y < 3 ? 32 : 0));
    px[k] = px[k + 1] = c; px[k + 2] = c; px[k + 3] = 255;
    relief[q] = 43 * pad + 7 * grain;
    bump[k + 2] = 251 - 32 * pad; bump[k + 3] = 255;
  }
  for (let q = 0; q < count; q++) {
    bump[q * 4] = 128 + relief[q] - relief[q + (q % area === area - 1 ? 1 - area : 1)];
    bump[q * 4 + 1] = 128 + relief[q] - relief[(q + area) % count];
  }
  return { w: area, h: area, px, bump };
}

// Helping Hand uses two layers, one for the tattooed skin and one for the bandage. Put the mould
// across the left of the second, rotated so the tyre can repeat round it. Leave a gutter for the mips.
const margin = 16;
function bandage(out: Tile, wall: Tile) {
  for (let y = 0; y < height; y++) for (let x = 0; x < area + 2 * margin; x++) {
    const i = 4 * (y * width + x), j = 4 * (Math.min(area - 1, Math.max(0, x - margin)) * area + y % area);
    out.px[i] = out.px[i + 1] = out.px[i + 2] = wall.px[j];
    out.bump[i] = wall.bump[j + 1]; out.bump[i + 1] = wall.bump[j]; out.bump[i + 2] = wall.bump[j + 2];
  }
}

export function tile(name: string): Tile | undefined {
  if (name === 'slick') name = 'crepe';
  if (name === 'tyre') {
    if (!cache.has(name)) cache.set(name, sidewall());
    return cache.get(name);
  }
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
      const a = tau * (x*38 + .22*Math.sin(tau*8*y)), b = tau * (y*23 + .26*Math.sin(tau*9*x));
      h += .13 + .19*Math.cos(a) + .15*Math.sin(b) + .12*Math.sin(tau*5*x+.6*Math.cos(b));
    } else if (name === 'wood') {
      // The grain parts around the knot, with a narrow dark latewood line between growth rings.
      const dx = Math.sin(Math.PI * (x - .37)), dy = Math.sin(Math.PI * (y - .67));
      const knot = Math.exp(-17 * dx * dx - 43 * dy * dy);
      const d = y + .019 * Math.sin(tau * x) * Math.cos(2 * tau * y) + .009 * Math.sin(tau * (x + 3 * y)) + .154 * dy * knot;
      const line = .5 + .5 * Math.sin(18 * tau * d + .7 * Math.cos(3 * tau * d));
      h = .55 + .22 * rnd - .293 * line ** 4 + .127 * Math.sin(33 * tau * d) - .341 * knot ** 4;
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
  if (name === 'crepe') bandage(out, tile('tyre')!);
  cache.set(name, out); return out;
}
export function grain(nodes: Node[], hand = false) {
  for (const n of nodes) for (const p of n.parts) {
    if (hand && p.material === 'tyre' && p.uv) {
      p.material = 'slick';
      for (let i = 0; i < p.uv.length; i += 2) {
        const u = p.uv[i], v = p.uv[i + 1];
        p.uv[i] = (margin + (v || .5) * area) / width;
        p.uv[i + 1] = u * area / height;
      }
      continue;
    }
    if (p.material === 'skin' || !textures.includes(weave(p.material)) || !p.uv) continue; // The hand brings its own grain and tints.
    const f = p.material === 'wood' ? 1.4 : p.material === 'crepe' ? 2 : 3.15;
    for (let j = 0; j < p.position.length; j += 3) {
      const x = p.position[j], y = p.position[j + 1], z = p.position[j + 2], u = j / 3 * 2;
      const cloth = p.material === 'crepe', wood = p.material === 'wood';
      // The loose ends use local coordinates. Keep every fold of cloth to the right of the tyre.
      p.uv[u] = cloth ? .36 * (z + .2 * x) + (n.name === 'shell' ? 0 : .45) : f * (z + .714 * x) * (wood ? .5 : 1);
      p.uv[u + 1] = wood ? f * (y + .012 * z - .039 * x) : f * (y + .142 * z - .11 * x) / (cloth ? 2 : 1);
    }
  }
}
