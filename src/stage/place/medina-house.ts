import type { Rng } from '../../shared/rng.ts';
import { OPENINGS, type Body, type Earth, type Hole, type Opening, type Paint, type Point, type Town } from './earth.ts';

/** what the houses of one part of the town have in common */
export interface Quarter {
  earths: readonly Earth[]; paints: readonly Paint[]; cloths: readonly Paint[]; /** how many floors: the more often one stands here, the more often it comes */ floors: readonly number[]; edges: readonly Edge[];
  /** how often a house is washed with lime up to the height of a hand, and whether blue; how often it has lime round its windows */ lime: number; framed: number; blue?: boolean; /** how often the ground floor is a shop, and what it sells */ shops: number; sells: readonly ('shop' | 'shop_pots' | 'shop_cloth')[]; /** how often relief runs round the top */ bands: number; /** how much hangs, stands and grows about, 0..1 */ life: number; /** 0..1: how often plants hang over a wall */ green: number;
}
export type Edge = 'plain' | 'step' | 'round' | 'horns';
/** somebody who looks out: a place to stand, looking along yaw; `many`: how many of them, at most */
export interface Watcher { x: number; n: number; y: number; yaw: number; many?: number }
/** a door, a shop or a gate: before it nothing may stand */
export interface Door { x: number; n: number; yaw: number; what: Opening; foot: number }
export interface Plan { /** the line of the house along the street, from left to right for whoever stands before it */ front: readonly Point[]; deep: number; floors?: number; /** what it has to have */ must?: readonly ('shop' | 'gate' | 'carved' | 'bay' | 'tower' | 'stairs' | 'setback' | 'balcony' | 'awning' | 'twin' | 'blank')[]; edge?: Edge; earth?: Earth; paint?: Paint; /** how much room there is before it: nothing may stand out farther than that, metres */ room: number; /** the line of its back, if neighbours have to meet it: as many points as the front */ rear?: readonly Point[]; watch?: Watcher[] }

const long = (a: Point, b: Point) => Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2);
/** a line pushed to its left (away from the street) */
export function back(line: readonly Point[], by: number): Point[] {
  return line.map((p, i) => { const a = line[Math.max(0, i - 1)]!, b = line[Math.min(line.length - 1, i + 1)]!, l = long(a, b) || 1; return [p[0] - (b[1] - a[1]) / l * by, p[1] + (b[0] - a[0]) / l * by]; });
}
/** the piece of a line from one metre to another */
export function part(line: readonly Point[], from: number, to: number): Point[] {
  const out: Point[] = []; let s = 0; for (let i = 0; i + 1 < line.length; i++) { const a = line[i]!, b = line[i + 1]!, l = long(a, b), at = (t: number): Point => [a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l]; if (!out.length && from < s + l) out.push(at(Math.max(0, from - s))); if (out.length && to <= s + l + 1e-6) { out.push(at(to - s)); return out; } if (out.length) out.push(b); s += l; } return out;
}
export const metres = (line: readonly Point[]): number => line.reduce((a, p, i) => a + (i ? long(line[i - 1]!, p) : 0), 0);

export class Builder {
  readonly doors: Door[] = [];
  constructor(readonly t: Town, readonly rng: Rng) {}

  /** one body with everything in and on its front. `floors`: where each begins, above its foot */
  private wall(front: readonly Point[], deep: number, o: Omit<Body, 'corners' | 'holes' | 'high'> & { high: number }, q: Quarter, look: { paint: Paint; edge: Edge; room: number; floors: readonly { base: number; want: readonly Opening[] }[]; beams?: readonly number[]; rear?: readonly Point[] }): { body: Body; low: number; at(u: number, up: number, out?: number): { x: number; n: number; yaw: number }; free(u: number, half: number, floor: number): boolean; taken: [number, number, number][] } {
    const { t, rng } = this, rear = [...(look.rear ?? back(front, deep))], sides: { from: number; l: number }[] = []; let s = 0; for (let i = 0; i + 1 < front.length; i++) { const l = long(front[i]!, front[i + 1]!); sides.push({ from: s, l }); s += l; } const L = s, holes: Hole[] = [], taken: [number, number, number][] = [];
    const free = (u: number, half: number, floor: number) => u - half > 0.05 && u + half < L - 0.05 && taken.every(([a, b, f]) => f !== floor || u + half < a || u - half > b);
    look.floors.forEach(({ base, want }, f) => { for (const what of want) { const [w, h] = OPENINGS[what]; for (let go = 0; go < 14; go++) { const side = rng.int(0, sides.length - 1), { from, l } = sides[side]!, margin = w / 2 + 0.42; if (l < 2 * margin) continue; const at = rng.range(margin, l - margin), u = from + at; if (!free(u, w / 2 + 0.22, f)) continue;
      const up = /^(door|gate|shop)/.test(what) ? base : base + (f ? rng.range(0.72, 0.95) : rng.range(1.35, 1.75)) + (what === 'vent' ? 0.3 : what === 'win_small' ? 0.35 : 0); if (up + h > o.high - (o.rim ?? 0.75) - 0.12 || (look.beams ?? []).some(v => v > up - 0.1 && v < up + h + 0.12)) break; taken.push([u - w / 2 - 0.22, u + w / 2 + 0.22, f]); holes.push({ side, at, up, what, paint: look.paint }); break; } } });
    const body: Body = { ...o, corners: [...front, ...rear.reverse()], holes, joined: o.joined ?? true }, low = t.body(body), at = (u: number, up: number, out = 0) => { const v = Math.max(0, Math.min(L - 1e-3, u)); let i = 0; while (i < sides.length - 1 && v > sides[i]!.from + sides[i]!.l) i++; return t.on(body, low, i, v - sides[i]!.from, up, out); };
    for (const h of holes) if (/^(door|gate|shop)/.test(h.what) && h.up < 1) { const a = t.on(body, low, h.side, h.at, 0.5); this.doors.push({ ...a, what: h.what, foot: low }); }
    const top = low + o.high, earth = o.earth; // the edge of the roof
    if (look.edge === 'step' || look.edge === 'round') { const every = look.edge === 'step' ? 1.45 : 1.02, m = Math.max(2, Math.round(L / every)); for (let i = 0; i < m; i++) { const p = at(0.52 + (i + 0.5) / m * (L - 1.04), o.high, -0.17); t.piece('merlon_' + look.edge, p.x, p.n, top - 0.04, p.yaw, { earth, wide: Math.min(1.1, (L - 1.04) / m / (look.edge === 'step' ? 1.12 : 0.98)), high: rng.range(0.92, 1.08) }); } }
    if (look.edge === 'horns') for (const u of [0.38, L - 0.38]) { const p = at(u, o.high, -0.2); t.piece('horn', p.x, p.n, top - 0.05, p.yaw + rng.range(-0.5, 0.5), { earth, size: rng.range(0.85, 1.15) }); }
    for (const v of look.beams ?? []) { const m = Math.max(1, Math.round(L / 3.3)); for (let i = 0; i < m; i++) { const p = at((i + 0.5) / m * L, v); t.piece('beams', p.x, p.n, low + v, p.yaw, { wide: L / m / 3.3, long: Math.min(1, look.room / 0.8) }); } }
    if (rng.chance(0.6) && o.high > 3) for (let i = 0, m = Math.max(1, Math.round(L / 5)); i < m; i++) { const p = at((i + rng.range(0.25, 0.75)) / m * L, o.high - (o.rim ?? 0.75)); t.piece('spout', p.x, p.n, low + o.high - (o.rim ?? 0.75) - 0.08, p.yaw); }
    return { body, low, at, free, taken };
  }

  /** a whole house */
  house(p: Plan, q: Quarter): void {
    const { t, rng } = this, must = new Set(p.must ?? []), L = metres(p.front), earth = p.earth ?? rng.pick(q.earths), paint = p.paint ?? rng.pick(q.paints), cloth = rng.pick(q.cloths), floors = p.floors ?? rng.pick(q.floors), edge = p.edge ?? rng.pick(q.edges), hand = rng.chance(0.4) ? 1 as const : 0 as const, seed = () => rng.next(), framed = rng.chance(q.framed);
    const f1 = rng.range(3.1, 3.55), f2 = rng.range(2.95, 3.2), lime = rng.chance(q.lime) ? q.blue ? rng.range(2.3, 4.4) : rng.range(0.7, 1.7) : 0, room = p.room;
    // a yard: only a wall, with a gate in it and green behind it
    if (must.has('gate')) {
      const high = rng.range(4.7, 5.4), w = this.wall(p.front, 0.6, { high, earth, seed: seed(), rim: 0, lean: 0.03, hand, lime, framed, blue: q.blue }, q, { paint, edge: edge === 'horns' ? 'step' : edge, room, floors: [{ base: 0, want: L > 7 ? ['gate_big', 'win_small'] : ['gate_big'] }] });
      for (let u = 1.6; u < L - 1.4; u += rng.range(2.6, 4)) if (rng.chance(q.green)) { const a = w.at(u, high, 0.02); t.piece('bougain', a.x, a.n, w.low + high + 0.02, a.yaw, { paint: rng.pick(['pink', 'pink', 'orange', 'purple', 'cream'] as const), size: rng.range(0.9, 1.25) }); } if (rng.chance(0.7)) { const a = w.at(rng.range(1.5, L - 1.5), 0, -3.4); t.piece(rng.pick(['palm_a', 'palm_b']), a.x, a.n, null, rng.range(0, 6.28), { size: rng.range(0.8, 1.05) }); } return;
    }
    // where a tower stands at one end the house itself is shorter
    const tower = must.has('tower') && L > 5.6, towerWide = tower ? rng.range(2.7, 3.3) : 0, left = rng.chance(0.5), main = tower ? left ? part(p.front, towerWide - 0.25, L) : part(p.front, 0, L - towerWide + 0.25) : p.front, M = metres(main), setback = must.has('setback') || !must.has('blank') && floors > 1 && M > 5 && rng.chance(0.45), below = setback ? floors - 1 : floors;
    const bases = Array.from({ length: below }, (_, i) => i ? f1 + (i - 1) * f2 : 0), high = f1 + (below - 1) * f2 + 0.8, shop = !must.has('blank') && (must.has('shop') || M > 4.6 && rng.chance(q.shops)), doors: Opening[] = must.has('blank') ? [] : [must.has('carved') ? 'door_carved' : rng.pick(['door_plank', 'door_plank', 'door_open', 'door_carved'])], small: Opening[] = ['win_small', 'vent', 'win_small'], upper: Opening[] = [rng.pick(['win_shutter', 'win_grille', 'win_twin'] as const), rng.pick(['win_shutter', 'win_closed', 'win_grille'] as const)];
    const want = (i: number): Opening[] => i ? [...(must.has('twin') || M > 7 && rng.chance(0.3) ? ['win_twin' as const] : []), ...Array.from({ length: Math.max(1, Math.round(M / 2.7)) }, (_, k) => rng.chance(0.2) ? 'win_small' as const : upper[k % 2]!)] : [...(shop ? [rng.pick(q.sells)] : []), ...doors, ...Array.from({ length: Math.round(M / 4.4) }, () => rng.pick(small))];
    const b = this.wall(main, p.deep, { high, earth, seed: seed(), rim: 0.8, hand, lime, framed, blue: q.blue, swell: rng.range(0.06, 0.16), lean: rng.range(0.028, 0.05), band: rng.chance(q.bands) && below > 1 ? [rng.int(0, 3), high - 0.35] : undefined }, q, { paint, edge, room, floors: bases.map((base, i) => ({ base, want: want(i) })), beams: below > 1 && rng.chance(0.6) ? [f1 - 0.12] : rng.chance(0.35) ? [high - 0.98] : [], rear: tower ? undefined : p.rear }), roof = b.low + high - 0.8;
    // a room or two on the roof, back from the edge
    if (setback) { const from = rng.chance(0.4) ? 0.15 : rng.range(0.5, Math.max(0.6, M * 0.35)), to = rng.chance(0.4) ? M - 0.15 : M - rng.range(0.5, Math.max(0.6, M * 0.3)), line = part(back(main, rng.range(1.5, Math.min(2.8, p.deep - 3))), from, to); if (metres(line) > 2.2) { const e2 = rng.chance(0.75) ? earth : rng.pick(q.earths), h = 2.75 + 0.7; this.wall(line, Math.max(2.5, p.deep - 3.2), { high: h, foot: roof - 0.05, earth: e2, seed: seed(), rim: 0.6, hand, framed, joined: false, solid: false, lean: 0.035, swell: 0.05 }, q, { paint, edge: rng.pick(q.edges), room: 9, floors: [{ base: 0.05, want: ['door_plank', ...upper.slice(0, metres(line) > 4.4 ? 2 : 1)] }] }); } }
    if (tower) { const line = back(left ? part(p.front, 0, towerWide) : part(p.front, L - towerWide, L), -Math.min(0.35, Math.max(0, room - 1.5) * 0.3)), h = f1 + (floors - 1) * f2 + rng.range(2.3, 3.4), w = this.wall(line, towerWide * 1.05, { high: h, earth, seed: seed(), rim: 0.7, hand, framed, lean: 0.055, swell: 0.2, joined: true, band: [rng.int(0, 3), h - 0.30] }, q, { paint, edge: rng.chance(0.6) ? 'step' : 'horns', room, floors: [{ base: 0, want: ['win_small'] }, { base: f1, want: ['win_grille'] }, ...(h > 8 ? [{ base: f1 + f2, want: ['win_small' as const] }] : [])], beams: [h - 1.15] }); void w; }
    // what hangs out over the street: a bay of wood, a balcony. Nothing lower than three metres, and nothing farther out than there is room
    if (below > 1 && room > 0.95) for (const [what, w, up] of [['bay', 2.4, 0.35], ['balcony', 3, 0]] as const) { if (!(must.has(what) || rng.chance(what === 'bay' ? 0.16 : 0.10) && !must.size)) continue; for (let go = 0; go < 16; go++) { const u = rng.range(w / 2 + 0.3, M - w / 2 - 0.3); if (M < w + 0.7 || !b.free(u, w / 2, 1) && go < 15) continue; if (!b.free(u, w / 2, 1)) break; b.taken.push([u - w / 2, u + w / 2, 1]); const a = b.at(u, f1 + up + 1); t.piece(what, a.x, a.n, b.low + f1 + up, a.yaw, { paint }); if (what === 'balcony' && p.watch) p.watch.push({ x: a.x, n: a.n, y: b.low + f1, yaw: a.yaw }); break; } }
    // life
    if (!q.life && !must.has('awning')) return; const doorAt = b.body.holes!.filter(h => /^(door|shop)/.test(h.what)).map(h => ({ ...h, u: h.at + (h.side ? metres(main.slice(0, h.side + 1)) : 0) }));
    for (const h of doorAt) { const [w, tall] = OPENINGS[h.what]; if (h.what.startsWith('shop') || must.has('awning')) { if (room > 2.8) { const a = b.at(h.u, 2.95); t.piece('awning', a.x, a.n, b.low + 2.95, a.yaw, { paint: cloth, wide: rng.range(0.98, 1.12) }); } else { const a = b.at(h.u, 2.9); t.piece('awning_short', a.x, a.n, b.low + 2.9, a.yaw, { paint: cloth, long: Math.min(1, room / 1.2) }); } }
      else if (rng.chance(0.55 * q.life)) { const e = rng.chance(0.5) ? 1 : -1, a = b.at(h.u + e * (w / 2 + 0.30), tall + 0.15); t.piece('lamp_wall', a.x, a.n, b.low + tall + 0.15, a.yaw); } }
    if (below > 1 && rng.chance(0.4 * q.life)) { for (let go = 0; go < 6; go++) { const u = rng.range(1.2, M - 1.2); if (!b.free(u, 0.7, below - 1)) continue; const a = b.at(u, high - 1.5, 0.12); t.piece(rng.pick(['rug_a', 'rug_b', 'rug_c']), a.x, a.n, b.low + high + 0.03, a.yaw); break; } }
    if (rng.chance(q.green * 0.5)) { const a = b.at(rng.range(1.4, Math.max(1.5, M - 1.4)), high, 0.02); t.piece('bougain', a.x, a.n, b.low + high + 0.02, a.yaw, { paint: rng.pick(['pink', 'pink', 'orange', 'purple'] as const), size: rng.range(0.9, 1.3) }); }
    for (let u = rng.range(0.5, 2.5); u < M - 0.5; u += rng.range(1.2, 4.5) / Math.max(0.25, q.life)) this.clutter(b, u, room, q);
    if (rng.chance(0.3 * q.life)) { const a = b.at(rng.range(0.6, M - 0.6), high, -0.16); t.piece(rng.pick(['cat_lies', 'cat_sits', 'dove', 'dove']), a.x, a.n, b.low + high + 0.02, a.yaw + rng.range(-0.8, 0.8)); }
    if (!setback && rng.chance(0.3 * q.life) && p.deep > 4) { const a = b.at(M / 2, high, -rng.range(2, 3.4)); t.piece('washing', a.x, a.n, roof, a.yaw + rng.range(-0.3, 0.3), { size: Math.min(1.1, M / 4.6) }); }
    if (p.watch && !setback && below < 3 && rng.chance(0.4 * q.life)) { const a = b.at(rng.range(1, M - 1), high, -0.65); p.watch.push({ x: a.x, n: a.n, y: roof, yaw: a.yaw }); }
  }
  /** something small at the foot of a wall, where no door is; as much of it as there is room */
  clutter(b: { at(u: number, up: number, out?: number): { x: number; n: number; yaw: number }; free(u: number, half: number, floor: number): boolean }, u: number, room: number, q: Quarter): void {
    const { t, rng } = this; if (room < 0.8 || !b.free(u, 0.55, 0)) return; const [what, out, half] = rng.pick([['jar', 0.62, 0.45], ['jars', 0.72, 0.9], ['plant', 0.45, 0.35], ['plant', 0.45, 0.35], ['baskets', 0.7, 0.85], ['sacks', 0.68, 0.9], ['pots', 0.62, 0.8], ['bicycle', 0.36, 1], ['crate', 0.6, 0.5], ['rug_pile', 0.85, 1.2], ['cat_sits', 0.4, 0.3], ['cat_lies', 0.35, 0.3]] as const); if (room < out + (out > 0.5 ? 1.5 : 0.8) || !b.free(u, half, 0)) return;
    const a = b.at(u, 0, out); t.piece(what, a.x, a.n, null, a.yaw + (what === 'bicycle' ? 0 : rng.range(-0.35, 0.35)), { paint: rng.pick(q.cloths) }); if (out > 0.5) t.solid(a.x, a.n, 0.36, 0.7);
  }
  /** A tower of several bodies, one on the other, each a little narrower: how wide the lowest is, and how high they are, from below. What looks out of it: windows on all four sides, rows of beams, relief under every edge */
  tower(x: number, n: number, yaw: number, wide: number, tiers: readonly number[], o: { earth: Earth; paint: Paint; edge: Edge; framed?: boolean; beams?: boolean; foot?: number; step?: number; solid?: boolean; windows?: readonly Opening[]; bands?: readonly number[] }): number {
    const { t, rng } = this; let foot = o.foot, w = wide, top = 0; tiers.forEach((high, i) => {
      const c = (a: number, b: number): Point => { const [X, N] = t.turned(x, n, yaw, a * w / 2, b * w / 2); return [X, N]; }, corners = [c(1, 1), c(-1, 1), c(-1, -1), c(1, -1)], last = i === tiers.length - 1, slope = 0.045, holes: Hole[] = []; const wins = o.windows ?? ['win_small', 'win_grille'];
      for (let side = 0; side < 4; side++) for (let v = i ? 1.1 : 3; v < high - 2.4; v += 3.3) { const what = wins[(i + (v > 4 ? 1 : 0)) % wins.length]!, two = w > 7 && what !== 'win_twin'; for (const u of two ? [0.3, 0.7] : [0.5]) holes.push({ side, at: w * u, up: v, what, paint: o.paint }); }
      const body: Body = { corners, high, foot, earth: o.earth, seed: rng.next(), lean: slope, swell: i ? 0.03 : 0.25, rim: 0.7, framed: o.framed, joined: false, solid: o.solid ?? i === 0, holes, band: o.bands ? [o.bands[i % o.bands.length]!, high - 0.3] : undefined }, low = t.body(body); top = low + high;
      for (let side = 0; side < 4; side++) { const m = Math.max(2, Math.round(w / 1.35)); if (o.edge !== 'plain' && o.edge !== 'horns') for (let q = 0; q < m; q++) { const p = t.on(body, low, side, w * (q + 0.5) / m, high, -0.17); if (last || q === 0 || q === m - 1) t.piece('merlon_' + o.edge, p.x, p.n, top - 0.04, p.yaw, { earth: o.earth, wide: Math.min(1.15, w / m / 1.08) }); } else { const p = t.on(body, low, side, 0.35, high, -0.25); t.piece('horn', p.x, p.n, top - 0.05, p.yaw, { earth: o.earth, size: 1.15 }); }
        if (o.beams) for (const v of i || high > 7 ? [high - 1.35] : []) for (let q = 0, b = Math.max(1, Math.round(w / 3.3)); q < b; q++) { const p = t.on(body, low, side, w * (q + 0.5) / b, v); t.piece('beams', p.x, p.n, low + v, p.yaw, { wide: w / b / 3.4 }); } }
      foot = top - 0.75; w -= 2 * slope * high + (o.step ?? 1.0);
    }); return top;
  }
  /** a pillar of mud that leans against a wall */
  buttress(at: { x: number; n: number; yaw: number }, foot: number, high: number, earth: Earth, seed: number): void {
    const c = (a: number, b_: number): Point => { const [x, n] = this.t.turned(at.x, at.n, at.yaw, a, b_); return [x, n]; }, w = 0.42; this.t.body({ corners: [c(w, 0.75), c(-w, 0.75), c(-w, -0.4), c(w, -0.4)], high, foot, earth, seed, lean: 0.75 / high * 0.92, swell: 0.1, rim: 0, round: 0.16, joined: false });
  }
}
