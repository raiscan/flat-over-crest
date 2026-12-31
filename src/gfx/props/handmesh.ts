import type { Node, Part } from '../glb.ts';
import { bent, GRIPS, Grip, JOINTS, TIPS, type V3 } from './grip.ts';
import { atRest, handSize } from './hands.ts';
import { flagged, horned } from './pose.ts';
import { things } from './things.ts';

/**
 * One right hand for everybody (art/props/people/hand.json), stored twice, for near by and for a little further away, in four skins. Its
 * corners carry their two joints like those of the people (green, blue) and in red how much of them belongs to the forearm. All its
 * grips are worked out once and kept in a small picture, and the shader looks them up there: for every corner a row of places (and how
 * much light gets there), then a row of normals (and the share of the forearm).
 */
const { hypot, max, min, round } = Math;
const SKINS = ['m1', 'm5', 'dark', 'wool'], CUTS = 2;

/** Little balls along the fingers and in the palm, for the shadow between them: joint, place, radius. */
const BALLS: [number, V3, number][] = [];
for (let f = 0; f < 5; f++) for (let k = 0; k < 3; k++) {
  const j = 1 + f * 3 + k, a = JOINTS[j], b = k < 2 ? JOINTS[j + 1] : TIPS[f], r = (f ? f === 4 ? .0075 : .0088 : .0105) - k * .0008;
  for (const t of [.25, .75]) BALLS.push([j, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], r]);
}
for (const x of [-.024, 0, .022]) for (const y of [.035, .068, .095]) BALLS.push([0, [x, y, 0], .015]);

export function gripTable(nodes: ReadonlyMap<string, Node>) {
  const cuts = Array.from({ length: CUTS }, (_, lod) => nodes.get('hand.m1/' + lod)!.parts[0]), width = cuts.reduce((n, c) => n + c.position.length / 3, 0), data = new Float32Array(GRIPS * 2 * width * 4);
  for (let g = 0; g < GRIPS; g++) {
    const m = bent[min(g, Grip.Clasp)], balls = BALLS.map(([j, a, r]) => { const o = j * 12, at = (k: number) => m[o + k * 4] * a[0] + m[o + k * 4 + 1] * a[1] + m[o + k * 4 + 2] * a[2] + m[o + k * 4 + 3]; return [at(0), at(1), at(2), r, j]; });
    let at = g * 2 * width * 4;
    for (const { position: p, normal: q, color } of cuts) for (let i = 0; i < p.length / 3; i++, at += 4) {
      const c = color!, up = at + width * 4, j = (c[4 * i + 1] >> 4) * 12, k = (c[4 * i + 1] & 15) * 12, t = c[4 * i + 2] / 255, x = p[3 * i], y = p[3 * i + 1], z = p[3 * i + 2], a = q[3 * i], b = q[3 * i + 1], d = q[3 * i + 2];
      for (let r = 0; r < 3; r++) {
        const w = (e: number) => m[j + r * 4 + e] * (1 - t) + m[k + r * 4 + e] * t;
        data[at + r] = w(0) * x + w(1) * y + w(2) * z + w(3); data[up + r] = w(0) * a + w(1) * b + w(2) * d;
      }
      const l = 1 / hypot(data[up], data[up + 1], data[up + 2]); data[up] *= l; data[up + 1] *= l; data[up + 2] *= l;
      let dark = 0; const mine = t > .5 ? k / 12 : j / 12;
      for (const [bx, by, bz, r, own] of balls) {
        const dx = bx - data[at], dy = by - data[at + 1], dz = bz - data[at + 2], d2 = dx * dx + dy * dy + dz * dz, face = (dx * data[up] + dy * data[up + 1] + dz * data[up + 2]) / Math.sqrt(d2 + 1e-9);
        if (own !== mine && face > 0) dark += face * r * r / max(r * r, d2);
      }
      data[at + 3] = max(.30, 1 - .62 * dark); data[up + 3] = c[4 * i] / 255;
      if (g === Grip.Pocket && y > 0) { data[at] *= .8; data[at + 1] = min(data[at + 1], .004); data[at + 2] *= .8; }
    }
  }
  return { data, width, height: GRIPS * 2 };
}

/** Both hands of one spectator. Their corners say where they are in that picture, the first of this cut being number `first`. */
function pair(hand: Part, first: number, style: number): Part {
  const n = hand.position.length / 3, position = new Float32Array(6 * n), uv = new Float32Array(4 * n), color = new Uint8Array(8 * n), index = new Uint32Array(hand.index.length * 2), normal = new Float32Array(6 * n);
  for (let side = 0; side < 2; side++) for (let i = 0; i < n; i++) {
    const o = side * n + i, k = first + i, s = side ? 1 : -1, [px, py, pz] = hand.position.subarray(3 * i, 3 * i + 3), [nx, ny, nz] = hand.normal.subarray(3 * i, 3 * i + 3);
    const [x, y, z] = atRest(style, px, py, pz), [a, b, c] = atRest(style, px + nx, py + ny, pz + nz), l = hypot(a - x, b - y, c - z);
    position.set([s * x, y, z], 3 * o); normal.set([s * (a - x) / l, (b - y) / l, (c - z) / l], 3 * o); uv.set(hand.uv!.subarray(2 * i, 2 * i + 2), 2 * o);
    color.set([255, (12 + side) * 16 + (k >> 8), k & 255, hand.color![4 * i + 3]], 4 * o);
  }
  for (let t = 0; t < hand.index.length; t += 3) {
    const [a, b, c] = hand.index.subarray(t, t + 3);
    index.set([a, c, b], t); index.set([a + n, b + n, c + n], hand.index.length + t); // the left one is a mirror image
  }
  return { material: 'hands', position, normal, uv, color, index };
}

/** Everybody gets two hands and whatever they may hold. The three who stand for all others in the distance have hands of their own. */
export function equip(nodes: readonly Node[], gloves: boolean): Node[] {
  const hands = new Map(nodes.filter(n => n.name.startsWith('hand')).map(n => [n.name, n.parts[0]])), first = hands.get('hand.m1/0')!.position.length / 3;
  return nodes.map(n => {
    if (!n.name.startsWith('person')) return n;
    const [style, lod] = n.name.slice(6).split('/').map(Number), size = handSize(style);
    if (lod === CUTS) return { ...n, parts: [...n.parts, ...(style === 16 ? things('board', lod, size) : [...things('flag', lod, size), ...things('camera', lod, size)])] };
    const skin = SKINS[gloves ? style % 3 ? 3 : 2 : style === 8 || style === 14 ? 1 : 0];
    return { ...n, parts: [...n.parts, pair(hands.get(`hand.${skin}/${lod}`)!, lod && first, style), ...things(flagged(style) ? 'flag' : horned(style) ? 'horn' : style >= 18 ? 'camera' : style >= 16 ? 'board' : 'cheer', lod, size)] };
  });
}

/**
 * People keep their skin weights in the vertex colour, which the packed models store byte by byte: red = how open to the sky,
 * green = the two joints (upper and lower half), blue = share of the second one, alpha = what it is made of. On the way to the card all
 * three colours say how open it is. Only a hand has two of them for how large it is, from .75 to 1.25, and whether it wears a glove (material.ts).
 */
export function skinned(part: Part, style: number): [Part, Uint8Array] {
  const size = round((handSize(style) - .75) * 510), from = part.color!, color = new Uint8Array(from.length), extra = new Uint8Array(from.length);
  for (let i = 0; i < from.length; i += 4) {
    const tile = color[i + 3] = from[i + 3]; color[i] = color[i + 1] = color[i + 2] = from[i];
    extra[i] = from[i + 1] >> 4; extra[i + 1] = from[i + 1] & 15; extra[i + 2] = from[i + 2];
    if (extra[i] > 11 && (tile === 64 || tile === 66 || tile === 71)) { color[i + 1] = size; color[i + 2] = tile === 64 ? 0 : 255; }
  }
  return [{ ...part, color }, extra];
}
