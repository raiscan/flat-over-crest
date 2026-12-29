import { Hit, TILE_CELLS, TILE_N, type Ground, type StageData } from '../../contracts.ts';
import { Rng } from '../../shared/rng.ts';
import { PLACE } from '../../stage/places.ts';
import { hops, trailOf } from './hop.ts';
import { makeAnimal, type Animal } from './mind.ts';
import { restingOn } from './rest.ts';
import { SPECIES, herdsOf, type Herd, type Species } from './species.ts';

/** a family: where it stands and from which part of the road a driver sees it */
export interface Group { x: number; z: number; s: number; names: string; first: number; count: number; /** metres along the road from which it is in clear view, and its distance then */ seen: [number, number][] }
/** an open spot beside the road where birds sit; `ok` = may one stand here? */
export interface Roost { x: number; z: number; s: number; ok: (x: number, z: number) => boolean }
/** how much crowns and trunks hide between two points (absolute heights), 0 = nothing, 1 and more = all */
export type Hides = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => number;
export interface Placed { animals: Animal[]; groups: Group[]; roosts: Roost[]; hides: Hides }

/** things in the way, in squares of 16 m: x, z, radius, height above the ground they hide */
class Things {
  private cells = new Map<number, number[]>(); private static key = (i: number, j: number) => (i + 4096) * 8192 + j + 4096;
  add(x: number, z: number, r: number, top = 0, crown = 0, foot = 0) { const k = Things.key(Math.floor(x / 16), Math.floor(z / 16)), c = this.cells.get(k); if (c) c.push(x, z, r, top, crown, foot); else this.cells.set(k, [x, z, r, top, crown, foot]); }
  /** x, z and radius of everything in the squares round a place */
  round(x: number, z: number, out: number[]) { const i = Math.floor(x / 16), j = Math.floor(z / 16); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const c = this.cells.get(Things.key(i + a, j + b)); if (c) for (let n = 0; n < c.length; n += 6) out.push(c[n], c[n + 1], c[n + 2]); } }
  /** nearest edge of anything solid */
  gap(x: number, z: number, most = 16): number { let g = most; const i = Math.floor(x / 16), j = Math.floor(z / 16); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const c = this.cells.get(Things.key(i + a, j + b)); if (c) for (let n = 0; n < c.length; n += 6) g = Math.min(g, Math.hypot(c[n] - x, c[n + 1] - z) - c[n + 2]); } return g; }
  /** is there a crown or a wall between two points? heights are absolute */
  hides(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): number {
    const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l; let lost = 0, li = 1e9, lj = 1e9;
    for (let t = 0; t <= l + 8; t += 8) {
      const i = Math.floor((x0 + ux * t) / 16), j = Math.floor((z0 + uz * t) / 16); if (i === li && j === lj) continue; li = i; lj = j; const c = this.cells.get(Things.key(i, j)); if (!c) continue;
      for (let n = 0; n < c.length; n += 6) { const w = c[n + 4]; if (!w) continue; const px = c[n] - x0, pz = c[n + 1] - z0, along = px * ux + pz * uz; if (along < 3 || along > l - 2) continue; const off = Math.abs(px * uz - pz * ux), y = y0 + (y1 - y0) * along / l; if (w > 1.2 && c[n + 5] > c[n + 3] - 14 && c[n + 3] - c[n + 5] > 2 && off < c[n + 2] + 0.2 && y < c[n + 3]) { lost += 0.55; if (lost > 1) return lost; } /* a trunk */ if (off > w) continue; if (y < c[n + 3] && y > c[n + 5]) lost += 1 - 0.5 * off / w; if (lost > 1) return lost; }
    }
    return lost;
  }
  /** the nearest crown a giraffe could eat from */
  crown(x: number, z: number, reach: number): [number, number, number] | null { let best: [number, number, number] | null = null, d = reach; const i = Math.floor(x / 16), j = Math.floor(z / 16); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const c = this.cells.get(Things.key(i + a, j + b)); if (c) for (let n = 0; n < c.length; n += 6) if (c[n + 4] > 1.2 && c[n + 3] - c[n + 5] > 1.5) { const q = Math.hypot(c[n] - x, c[n + 1] - z); if (q < d) { d = q; best = [c[n], c[n + 1], c[n + 4]]; } } } return best; }
}

/** wetness, canopy, rock and growth at a place, 0..255, from the finest tile there is */
function masks(stage: StageData) {
  const maps = stage.terrain.levels.map(l => { const m = new Map<number, number>(); for (let i = 0; i < l.count; i++) m.set((l.ix[i] + 4096) * 8192 + l.iz[i] + 4096, i); return m; });
  return (x: number, z: number, out: Uint8Array | number[]) => {
    for (let q = 0; q < stage.terrain.levels.length; q++) { const l = stage.terrain.levels[q], gx = x / l.cell, gz = z / l.cell, ix = Math.floor(gx / TILE_CELLS), iz = Math.floor(gz / TILE_CELLS), t = maps[q].get((ix + 4096) * 8192 + iz + 4096); if (t === undefined) continue;
      const o = (t * TILE_N * TILE_N + (Math.round(gz - iz * TILE_CELLS) + 1) * TILE_N + Math.round(gx - ix * TILE_CELLS) + 1) * 4; for (let k = 0; k < 4; k++) out[k] = l.mask[o + k]; return; }
    out[0] = out[1] = out[2] = out[3] = 0;
  };
}

/** width of a trunk or a stone, height and width of a crown, for scale 1; [0] = stands in nobody's way */
function bulk(kind: string): [number, number, number, number] {
  if (/^olive/.test(kind)) return [0.7, 5.6, 2.6, 1.9]; if (/^(spruce|snow_spruce)/.test(kind)) return [0.8, 18, 2.5, 0.8]; if (/^(scots_pine|larch)/.test(kind)) return [0.7, 16, 2.6, 5]; if (/birch/.test(kind)) return [0.6, 12, 2.0, 2.5]; if (/^dead_tree/.test(kind)) return [0.6, 6, 0.4, 0];
  if (/^acacia/.test(kind)) return kind === 'acacia_03' ? [0.6, 6.3, 2.6, 3.8] : kind === 'acacia_02' ? [0.9, 11.2, 6, 7.4] : [0.75, 8.6, 5.2, 5.4]; if (/^(kopje|redrock)/.test(kind)) return [8, 4, 6, -1]; if (/^gum/.test(kind)) return [0.9, 10, 4.2, 3.4]; if (/^mulga/.test(kind)) return [0.7, 4.6, 2.2, 1.6]; if (/^spinifex/.test(kind)) return [0.7, 0.6, 0.5, 0]; if (/^termite/.test(kind)) return [0.9, 1.6, 0.7, 0];
  if (/^(red)?cliff/.test(kind)) return [6, 7, 5, -3]; if (/^wall/.test(kind)) return [1.4, 1.1, 1, -1]; if (/^boulder/.test(kind)) return [1.5, 1.1, 1.1, -1]; if (/young_spruce|juniper|dwarf_pine|snow_bush/.test(kind)) return [0.9, 1.8, 0.8, 0]; if (/thorn_scrub|agave|fallen_log|exposed|stump/.test(kind)) return [0.7, 1.1, 0.5, 0];
  return [0, 0, 0, 0];
}
/** where the driver is, in metres before a herd, and the metres of road each stands for */
const APPROACH = [[18, 8], [26, 8], [34, 9], [44, 11], [56, 13], [70, 16], [88, 20], [110, 23], [135, 25]] as const;
/** people and what they brought keep the wild away */
const SHY: Record<string, number> = { crowd: 13, marshal: 10, photographer: 11, tent: 16, parked: 9, barn: 15, cabin: 15, flags: 8, start: 12, finish: 12, timber: 7, bale: 4, fence: 3.2, gate: 5, wall: 2, tape: 3, parapet: 2, barrier: 2, sign: 4, arrow_L: 4, arrow_R: 4, split: 5, snowpole: 1.5, bridge: 6, truck: 14, lookout: 12, canoe: 5, 'beast:lion': 15, 'beast:lioness': 15, 'beast:hippo': 8, weavers: 2, balloon0: 0, balloon1: 0, kopje: 0, roadhouse: 20, bowser: 6, tank: 5, windmill: 5, mailbox: 3, 'beast:croc': 14, boomerang: 0 };

/** What an animal has to go round when it runs: the trunks, stones and walls the car would hit, as wide as they are. It steps over low stones and through bushes. */
function solids({ colliders: { circles: c } }: StageData, ground: Ground): Things {
  const out = new Things(), stops: number[] = [Hit.Tree, Hit.Rock, Hit.Wall, Hit.Post, Hit.Building];
  for (let i = 0; i < c.length; i += 5) if (stops.includes(c[i + 4]) && (c[i + 4] !== Hit.Rock || c[i + 3] - ground.height(c[i], c[i + 1]) > 0.35)) out.add(c[i], c[i + 1], c[i + 2]);
  return out;
}

/** The animals of a stage: decided by the stage alone, so that it always has the same ones. */
export function settle(stage: StageData, ground: Ground, known: (name: string) => boolean = () => true): Placed {
  if (stage.spec.practice) return { animals: [], groups: [], roosts: [], hides: () => 0 };
  if (stage.grazing) {
    const { grazing, ...rest } = stage, placed = settle({ ...rest, ...grazing }, ground, known);
    for (const g of placed.groups) { g.s = grazing.road.length - g.s; for (const p of g.seen) p[0] = grazing.road.length - p[0]; g.seen.reverse(); }
    for (const r of placed.roosts) r.s = grazing.road.length - r.s;
    placed.groups.reverse(); return placed;
  }
  const { road, spec } = stage, rng = new Rng(spec.seed, 5150), animals: Animal[] = [], groups: Group[] = [], herds = herdsOf(spec.place).map(h => ({ ...h, who: h.who.filter(w => known(w[0])) })).filter(h => h.who.length), things = new Things(), mask = masks(stage), m = [0, 0, 0, 0];
  for (const g of stage.scatter) { const [r, top, crown, foot] = bulk(g.kind); if (r) for (let i = 0; i < g.count; i++) { const o = i * 8, k = g.data[o + 4], y = g.data[o + 1]; things.add(g.data[o], g.data[o + 2], r * k, y + top * k, crown * k, y + foot * k); } }
  const tame = stage.props.filter(p => p.type in SPECIES && known(p.type)); // a thing called like an animal is one: it stands where the stage has put it
  for (const p of stage.props) if (!(p.type in SPECIES)) { const r = SHY[p.type] ?? 4, tall = p.type === 'barn' || p.type === 'cabin' ? 4 : 0; const low = /^(parapet|barrier|wall)$/.test(p.type) ? 1 : 0; if (p.path) for (let i = 0; i < p.path.length; i += 3) things.add(p.path[i], p.path[i + 2], r, p.path[i + 1] + 0.95, low * 2.5, p.path[i + 1] - 1); things.add(p.x, p.z, r, p.y + tall, tall, p.y); }
  for (const c of stage.cameras) things.add(c.x, c.z, 4);
  // the road in squares, so that a stretch that doubles back is seen as well
  const net = new Map<number, number[]>(), key = (x: number, z: number) => (Math.floor(x / 64) + 2048) * 4096 + Math.floor(z / 64) + 2048; for (let i = 0; i < road.count; i += 4) { const k = key(road.x[i], road.z[i]), c = net.get(k); if (c) c.push(i); else net.set(k, [i]); }
  /** metres from the edge of the nearest piece of road, up to about 64 */
  const fromRoad = (x: number, z: number) => { let d = 64; for (let a = -64; a <= 64; a += 64) for (let b = -64; b <= 64; b += 64) { const c = net.get(key(x + a, z + b)); if (c) for (const i of c) d = Math.min(d, Math.hypot(road.x[i] - x, road.z[i] - z) - Math.max(road.halfL[i], road.halfR[i]) - 0.4); } return d; };
  const at = (s: number) => Math.max(0, Math.min(road.count - 1, Math.round(s - road.s0)));
  const b = stage.terrain.bounds, inside = (x: number, z: number) => x > b.x0 + 60 && x < b.x1 - 60 && z > b.z0 + 60 && z < b.z1 - 60;
  const slopeAt = (x: number, z: number, w: number) => { const gx = ground.height(x + w, z) - ground.height(x - w, z), gz = ground.height(x, z + w) - ground.height(x, z - w); return Math.hypot(gx, gz) / (2 * w); };
  const wet = (x: number, z: number) => { mask(x, z, m); return m[0]; };
  /** may this animal stand here? */
  const good = (k: Species, x: number, z: number, scale = 1) => {
    if (!inside(x, z) || fromRoad(x, z) < k.clear) return false; const w = k.body * scale;
    if (k.feed === 'swim') { for (let i = 0; i < 6; i++) if (wet(x + Math.cos(i * 1.047) * 2.2, z + Math.sin(i * 1.047) * 2.2) < 255) return false; return true; }
    if (things.gap(x, z) < (k.name === 'elephant' ? w * 0.6 : w * 0.8)) return false; mask(x, z, m); if (m[0] > 150 || m[1] > (k.name === 'moose' ? 130 : k.name === 'reindeer' ? 190 : 175) || (m[2] > 150 && k.name !== 'ibex')) return false; if (m[3] < 4 && m[2] < 4 && !PLACE[spec.place].snow && fromRoad(x, z) < 40) return false; // bare worn ground: a side track
    return slopeAt(x, z, w * 0.7) < k.slope;
  };
  /** 0..1: how much of something this tall can be seen from the driver's seat at sample i */
  const sight = (i: number, x: number, y: number, z: number, tall: number) => {
    const ex = road.x[i], ey = road.y[i] + 1.3, ez = road.z[i], l = Math.hypot(x - ex, z - ez); let shown = 0;
    for (const share of [0.5, 0.9]) {
      const ty = y + tall * share; let free = 1;
      // grass stands up to half a metre high, bracken and heather almost a metre: over those the view is clear, through them it is worth less
      for (let t = 5; t < l - 2 && free; t += t < 40 ? 2 : 4) { const u = t / l, over = ey + (ty - ey) * u - ground.height(ex + (x - ex) * u, ez + (z - ez) * u); if (over < Math.min(0.35, 0.05 + (l - t) * 0.03)) free = 0; else if (over < 0.85 && t < l - 7) free = 0.4; }
      if (free) shown += 0.5 * free * Math.max(0, 1 - things.hides(ex, ey, ez, x, ty, z));
    }
    return shown;
  };
  /** how well a place is seen along the stretch of road before it: size in the picture times metres of road, counting only what lies inside the picture behind the car (which is wide, so that only near animals look large) */
  const view = (s: number, x: number, z: number, tall: number, seen: [number, number][] | null) => {
    const y = ground.height(x, z); let sum = 0;
    for (const [back, step] of APPROACH) {
      const i = at(s - back), dx = x - road.x[i], dz = z - road.z[i], l = Math.hypot(dx, dz); if (l < 14 || l > 170) continue; const side = Math.abs(Math.atan2(Math.sin(Math.atan2(-dx, -dz) - road.psi[i]), Math.cos(Math.atan2(-dx, -dz) - road.psi[i]))); if (side > 0.62) continue;
      const clear = sight(i, x, y, z, tall), size = tall / l; sum += clear ** 1.5 * Math.cos(side * 1.7) * size * size / (size + 0.04) * step; if (clear > 0.55 && size > 0.018) seen?.push([road.s0 + i, l]);
    }
    return sum;
  };

  // ---------------------------------------------------------------- which herd where: the stage in equal parts, herds dealt out so that neighbours differ
  const length = road.length, deal: Herd[] = [], left = herds.map(h => h.want * Math.max(0.75, length / 3500)); while (left.some(v => v > 0.5)) { let best = -1; for (let i = 0; i < left.length; i++) if (left[i] > 0.5 && (herds[i] !== deal[deal.length - 1] || left.filter(v => v > 0.5).length === 1) && (best < 0 || left[i] + rng.next() * 0.8 > left[best])) best = i; if (best < 0) break; left[best]--; deal.push(herds[best]); }
  const taken: [number, number, number][] = [];
  if (tame.length) {
    const [{ x, z, s, type }] = tame, seen: [number, number][] = []; for (const p of tame) { const k = SPECIES[p.type], seed = Math.floor(rng.next() * 1e6), spots = [p.x, p.z]; for (let t = 0; t < 14 && spots.length < 6; t++) { const a = rng.range(0, 6.283), r = rng.range(1, 3), px = p.x + Math.cos(a) * r, pz = p.z + Math.sin(a) * r; if (good(k, px, pz) && tame.every(o => o === p || Math.hypot(o.x - px, o.z - pz) > k.body * 1.8 + 0.4)) spots.push(px, pz); } animals.push(makeAnimal(k, seed, p.x, p.z, p.yaw, spots)); }
    view(s + 4, x, z, 1.6, seen); taken.push([x, z, 75]); groups.push({ x, z, s, names: type, first: 0, count: tame.length, seen });
  }
  const candidate = (h: Herd, s: number): [number, number] => {
    const i = at(s), side = rng.chance(0.5) ? 1 : -1, d = side * ((side > 0 ? road.halfR[i] : road.halfL[i]) + h.off[0] + (h.off[1] - h.off[0]) * rng.next() ** 1.7 + 0.6); return [road.x[i] + Math.cos(road.psi[i]) * d, road.z[i] - Math.sin(road.psi[i]) * d];
  };
  // birds on a lake come first and may be anywhere along the stage: there are few lakes in view
  const floating = herds.filter(h => h.kind === 'lake'), dry = deal.filter(h => h.kind !== 'lake'), birds = Math.min(3, deal.length - dry.length), n = dry.length ? Math.max(dry.length, deal.length - 1) : 0; // where only birds live, as on the Moose Loop, nobody stands on the bank
  const opener = herds.find(h => h.opens);
  for (let g = floating.length ? -birds : 0; g < n; g++) {
    const here = g === 0 ? opener : undefined, span = here ? here.opens![1] - here.opens![0] : g < 0 ? length - 90 : (length - 40) / n, s0 = here ? here.opens![0] : g < 0 ? 45 : 45 + g * ((length - 40) / n), first = here ?? (g < 0 ? floating[0] : dry[g % dry.length]), tries = g < 0 ? 420 : 260; let best: { h: Herd; x: number; z: number; s: number; v: number } | null = null;
    for (const h of g < 0 ? [first] : [first, ...herds.filter(q => q !== first && q.kind !== 'lake')]) { // when the herd whose turn it is finds nothing here, another one may
      const k = SPECIES[h.who[0][0]], tall = { giraffe: 4.6, elephant: 2.8, moose: 2.1, stag: 1.9, reindeer: 1.5, cow: 1.5, zebra: 1.6 }[k.name] ?? 1, least = 0.035 * tall ** 1.6;
      for (let i = 0; i < tries; i++) {
        const s = s0 + rng.next() * span, [x, z] = candidate(h, s); if (!good(k, x, z) || taken.some(t => Math.hypot(t[0] - x, t[1] - z) < t[2])) continue;
        let bonus = 1; mask(x, z, m);
        if (h.kind === 'tree') { const c = things.crown(x, z, 9); bonus = c ? 1.35 : 0.9; const y = ground.height(x, z), e = at(s - 70), dx = x - road.x[e], dz = z - road.z[e], l = Math.hypot(dx, dz), up = (y + 3.9 - road.y[e] - 1.3) / l; let sky = true; for (let t = 1.2; t < 5 && sky; t += 0.4) if (ground.height(road.x[e] + dx * t, road.z[e] + dz * t) > road.y[e] + 1.3 + up * l * t) sky = false; if (sky) bonus *= 1.4; } // head and neck against the sky
        else if (h.kind === 'open') bonus = Math.max(0.15, 1.25 - m[1] / (k.name === 'reindeer' ? 160 : 255)); else if (h.kind === 'wood') bonus = (k.name === 'moose' ? 1 : 0.8 + 0.4 * (things.crown(x, z, 14) ? 1 : 0)) * Math.max(0.1, 1.25 - m[1] / (k.name === 'moose' ? 110 : 170)); else if (h.kind === 'rock') bonus = 0.6 + m[2] / 200 + slopeAt(x, z, 2) * 0.8;
        if (k.name === 'moose') { let shore = 0; for (let a = 0; a < 6; a++) if (wet(x + Math.cos(a * 1.047) * 13, z + Math.sin(a * 1.047) * 13) === 255) shore = 1; bonus *= 1 + 1.3 * shore; }
        if (k.name === 'moose' || k.name === 'ibex' || k.name === 'stag') { const e = at(s - 60), dx = x - road.x[e], dz = z - road.z[e], l = Math.hypot(dx, dz); let dark = 0; for (const t of [8, 18, 32]) { mask(x + dx / l * t, z + dz / l * t, m); dark += m[1] / 765; } bonus *= k.name === 'moose' ? Math.max(0.12, 1.5 - 1.3 * dark) : 1.35 - 0.8 * dark; } // a dark coat is lost in front of a dark wood
        const plain = view(s + 4, x, z, tall, null), v = plain < least ? 0 : plain * bonus; if (v > (best?.v ?? 0)) best = { h, x, z, s, v };
      }
      if (best) break;
    }
    if (!best) continue; const { h, x, z, s } = best, firstAnimal = animals.length, list: { k: Species; x: number; z: number }[] = [], heading = rng.range(0, 6.283);
    for (const [name, lo, hi] of h.who) { const k = SPECIES[name]; for (let c = rng.int(lo, hi), again = 0; c > 0 && again < 90; again++) {
      const lead = !list.length, near = name === 'calf' ? list[0] : { x, z }, a = rng.range(0, 6.283), room = name === 'calf' ? 1.9 + 1.3 * rng.next() : h.room * (0.7 + rng.next() * (0.5 + 0.55 * Math.sqrt(list.length + 1)) + again * 0.02), px = lead ? x : near.x + Math.cos(a) * room * (name === 'calf' ? 1 : 1.25), pz = lead ? z : near.z + Math.sin(a) * room;
      if (!good(k, px, pz) || list.some(q => Math.hypot(q.x - px, q.z - pz) < (q.k.body + k.body) * (name === 'calf' ? 0.62 : 0.85) + 0.3)) continue; list.push({ k, x: px, z: pz }); c--; } }
    for (const q of list) {
      const seed = Math.floor(rng.next() * 1e6), spots = [q.x, q.z]; for (let t = 0; t < 14 && spots.length < 8; t++) { const a = rng.range(0, 6.283), r = rng.range(1.5, q.k.name === 'swan' ? 9 : 5.5), px = q.x + Math.cos(a) * r, pz = q.z + Math.sin(a) * r; if (good(q.k, px, pz) && good(q.k, (px + q.x) / 2, (pz + q.z) / 2) && list.every(o => o === q || Math.hypot(o.x - px, o.z - pz) > (o.k.body + q.k.body) * 0.9 + 0.4)) spots.push(px, pz); }
      // most stand across the driver's line of sight, where their shape is plain; giraffes face the crown they eat from
      const e = at(s - 70), across = Math.atan2(-(q.x - road.x[e]), -(q.z - road.z[e])) + (rng.chance(0.5) ? 1 : -1) * Math.PI / 2; let yaw = across + rng.range(-0.75, 0.75); if (rng.chance(0.35)) yaw = heading + rng.range(-0.5, 0.5);
      const c = q.k.feed === 'browse' ? things.crown(q.x, q.z, 8) : null; if (c) yaw = Math.atan2(-(c[0] - q.x), -(c[1] - q.z)) + rng.range(-0.25, 0.25);
      const water = q.k.feed === 'swim' ? ground.height(q.x, q.z) : NaN; animals.push(makeAnimal(q.k, seed, q.x, q.z, yaw, spots, water));
    }
    const seen: [number, number][] = []; view(s + 4, x, z, h.who[0][0] === 'giraffe' ? 4.6 : h.who[0][0] === 'elephant' ? 2.8 : 1.6, seen); taken.push([x, z, 75]);
    groups.push({ x, z, s, names: h.who[0][0], first: firstAnimal, count: animals.length - firstAnimal, seen });
  }
  // whoever hops has a way beside the road for when a car comes; the second mob, and every third after it, goes over to the other side
  groups.forEach((g, i) => { const mob = animals.slice(g.first, g.first + g.count); if (!mob.length || !hops(mob[0]!.kind)) return; const over = i % 3 === 1, clear = (x: number, z: number) => things.gap(x, z) > 0.7, ways = mob.map(a => trailOf(stage, ground, a.x, a.z, g.s, over, (x, z) => good(a.kind, x, z), clear)); mob.forEach((a, m) => { const w = ways[m] ?? (over ? trailOf(stage, ground, a.x, a.z, g.s, false, (x, z) => good(a.kind, x, z), clear) : null); if (w) { a.trail = w.points; a.cross = w.cross; } }); });
  const solid = solids(stage, ground), round = solid.round.bind(solid); for (const a of animals) if (a.kind.feed !== 'swim') a.solid = round;
  animals.push(...restingOn(stage, SPECIES, known));
  // ---------------------------------------------------------------- where birds sit: nearer to the road, between the herds
  const roosts: Roost[] = [], many = Math.round(length / 700), ok = (x: number, z: number) => { if (!inside(x, z) || fromRoad(x, z) < 7.5 || things.gap(x, z) < 0.6) return false; mask(x, z, m); return m[0] < 150 && m[1] < 90 && m[2] < 120 && slopeAt(x, z, 1) < 0.35; };
  for (let g = 0; g < many; g++) { let best: Roost | null = null, most = 0.03; for (let i = 0; i < 60; i++) {
    const s = 120 + (length - 200) * (g + rng.next()) / many, k = at(s), side = rng.chance(0.5) ? 1 : -1, d = side * ((side > 0 ? road.halfR[k] : road.halfL[k]) + 9.5 + 9 * rng.next()), x = road.x[k] + Math.cos(road.psi[k]) * d, z = road.z[k] - Math.sin(road.psi[k]) * d;
    if (!ok(x, z) || animals.some(a => Math.hypot(a.x - x, a.z - z) < 9)) continue; const v = view(s, x, z, 0.8, null); if (v > most) { most = v; best = { x, z, s, ok }; }
  } if (best) roosts.push(best); }
  for (let i = roosts.length - 1; i > 0; i--) { const j = rng.int(0, i), t = roosts[i]; roosts[i] = roosts[j]; roosts[j] = t; }
  groups.sort((p, q) => p.s - q.s); return { animals, groups, roosts, hides: things.hides.bind(things) };
}
