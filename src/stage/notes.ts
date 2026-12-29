import { dcos, dsin } from './dmath.ts';
import { Hit, type ColliderData, type NoteMod, type PaceNote, type RoadData } from '../contracts.ts';
import type { Carver } from './carve.ts';
import { LATER, type Later } from './places.ts';
import { naturalSpeed } from './route.ts';
import { DISTANCES, DISTANCE_WORDS } from './voice.ts';

/** in open country: so many metres before it a sign comes up, seven or eight seconds flat out */
const AHEAD = 380;
export interface Bend { s0: number; s1: number; apex: number; dir: 1 | -1; angle: number; radius: number; first: number; last: number; grade: number }

/** corners as a driver sees them: stretches that turn one way, with their tightest radius and total angle */
export function findBends(road: RoadData): Bend[] {
  const out: Bend[] = [], { k, count } = road, on = 0.0016;
  for (let i = 1; i < count; ) {
    if (Math.abs(k[i]) < on) { i++; continue; }
    const dir = k[i] > 0 ? 1 : -1; let a = i, angle = 0, best = 0, at = i, b = i;
    while (b < count && k[b] * dir > on) { angle += Math.abs(k[b]); if (Math.abs(k[b]) > best) { best = Math.abs(k[b]); at = b; } b++; }
    // leave the soft beginning and end of the easing out
    let p = a, q = b - 1; const edge = Math.min(best * 0.22, 0.02); while (p < q && Math.abs(k[p]) < edge) p++; while (q > p && Math.abs(k[q]) < edge) q--;
    const len = q - p + 1, third = Math.max(1, Math.floor(len / 3)); let first = 0, last = 0; for (let m = 0; m < third; m++) { first = Math.max(first, Math.abs(k[p + m + Math.floor(len * 0.08)] ?? 0)); last = Math.max(last, Math.abs(k[q - m - Math.floor(len * 0.08)] ?? 0)); }
    // the middle of the tightest part, not its first metre
    let u = at, w = at; while (u > p && Math.abs(k[u - 1]) > best * 0.97) u--; while (w < q && Math.abs(k[w + 1]) > best * 0.97) w++;
    out.push({ s0: p + road.s0, s1: q + road.s0, apex: Math.round((u + w) / 2) + road.s0, dir, angle, radius: 1 / best, first: 1 / Math.max(1e-4, first), last: 1 / Math.max(1e-4, last), grade: gradeOf(1 / best, angle) }); i = b;
  }
  return out;
}

export function gradeOf(radius: number, angle: number): number {
  if (radius < 17 && angle > 2.2) return 0;
  let g = radius < 17 ? 1 : radius < 29 ? 2 : radius < 47 ? 3 : radius < 78 ? 4 : radius < 135 ? 5 : 6;
  if (angle < 0.35) g += 2; else if (angle < 0.68) g += 1; else if (angle > 2 && g > 2 && g < 6) g -= 1;
  return Math.min(6, g);
}

const WORD = ['', 'one', 'two', 'three', 'four', 'five', 'six'];

export function writeNotes(c: Carver, colliders: ColliderData, bridges: number[], back?: RoadData): PaceNote[] {
  const { track, branches, burns } = c.plan, road = back ?? track.road, L = road.length;
  const speed = back ? naturalSpeed(road.k, road.grade, c.P, Math.round(-road.s0)) : track.speed;
  const jumps = back ? track.jumps.map(j => ({ ...j, s: L - j.s })).reverse() : track.jumps;
  const ditchL = back ? c.ditchR.slice().reverse() : c.ditchL, ditchR = back ? c.ditchL.slice().reverse() : c.ditchR;
  const notes: (PaceNote & { end: number })[] = [], bends = findBends(road).filter(b => b.s0 > 8 && b.s0 < L - 5);
  const ix = (s: number) => Math.max(1, Math.min(road.count - 2, back ? Math.round(s - road.s0) : Math.round(s) - road.s0));
  /** how much of its weight the car loses at s (positive over a crest), as a share of g */
  const lift = (s: number) => { const i = ix(s), v = speed[i]; const a = Math.max(0, i - 4), b = Math.min(road.count - 1, i + 4); return -((road.grade[b] - road.grade[a]) / (b - a)) * v * v / 9.81; };
  const peak = (a: number, b: number, sign: number) => { let m = 0, at = a; for (let s = a; s <= b; s += 2) { const q = lift(s) * sign; if (q > m) { m = q; at = s; } } return { m, at }; };
  const solidInside = (b: Bend) => { // something hard where a wheel would cut
    const p = colliders.circles, g = colliders.segments;
    for (let s = Math.max(Math.round(b.s0) + 4, b.apex - 14); s < Math.min(b.s1 - 2, b.apex + 14); s += 3) { // only near the apex, where one would
      const i = ix(s), side = -b.dir, half = side < 0 ? road.halfL[i] : road.halfR[i], x = road.x[i] + dcos(road.psi[i]) * side * (half + 1.2), z = road.z[i] - dsin(road.psi[i]) * side * (half + 1.2);
      for (let q = 0; q < p.length; q += 5) if ((p[q] - x) ** 2 + (p[q + 1] - z) ** 2 < (p[q + 2] + 1.1) ** 2 && p[q + 4] !== Hit.Bush && p[q + 4] !== Hit.Pole) return true;
      for (let q = 0; q < g.length; q += 7) { if (g[q + 6] === Hit.Fence) continue; const dx = g[q + 2] - g[q], dz = g[q + 3] - g[q + 1], t = Math.max(0, Math.min(1, ((x - g[q]) * dx + (z - g[q + 1]) * dz) / (dx * dx + dz * dz || 1))); if ((g[q] + dx * t - x) ** 2 + (g[q + 1] + dz * t - z) ** 2 < (g[q + 4] + 0.8) ** 2) return true; }
    }
    return false;
  };
  /** a wall, a steel barrier or a house along the inside: nobody can cut there, and nobody has to be told. A bank of snow is something else: one can drive into that */
  const lined = (b: Bend) => {
    const g = colliders.segments; let n = 0, all = 0;
    for (let s = Math.max(b.s0, b.apex - 14); s <= Math.min(b.s1, b.apex + 14); s += 2, all++) {
      const i = ix(s), side = -b.dir, half = (side < 0 ? road.halfL[i] : road.halfR[i]) + 1.2, x = road.x[i] + dcos(road.psi[i]) * side * half, z = road.z[i] - dsin(road.psi[i]) * side * half;
      for (let q = 0; q < g.length; q += 7) { if (g[q + 6] !== Hit.Wall && g[q + 6] !== Hit.Barrier && g[q + 6] !== Hit.Building) continue; const dx = g[q + 2] - g[q], dz = g[q + 3] - g[q + 1], t = Math.max(0, Math.min(1, ((x - g[q]) * dx + (z - g[q + 1]) * dz) / (dx * dx + dz * dz || 1))); if ((g[q] + dx * t - x) ** 2 + (g[q + 1] + dz * t - z) ** 2 < (g[q + 4] + 1.3) ** 2) { n++; break; } }
    }
    return n > all * 0.5;
  };
  const open = !!(LATER[c.plan.spec.place as keyof typeof LATER] as Later | undefined)?.open;
  /** Out in the open one arrives half as fast again as on a road, and the radius says little: what counts is how much of the speed has to go. Flat out is six, and only that. The plan believes in 98 mph at most, and a good car comes with 112: round less than 320 m it has to lift */
  const lifted = (b: Bend): number => { let from = 0; for (let s = b.s0 - 160; s <= b.s0; s += 5) from = Math.max(from, speed[ix(s)]); const left = speed[ix(b.apex)] / from; return Math.min(b.grade, left > 0.94 && (from < 40 || b.radius > 320) ? 6 : left > 0.74 ? 5 : left > 0.56 ? 4 : 3); };
  let quiet = 2; // said at every corner it would mean nothing
  for (const b of bends) {
    const v = speed[ix(b.apex)];
    if (b.angle < 0.13 || (b.angle < 0.24 && b.radius > 260)) continue; // a wiggle: a good co-driver keeps quiet
    const mods: NoteMod[] = [], len = b.s1 - b.s0;
    if (b.grade > 0) {
      if (b.angle > 1.75 || (len > 105 && b.angle > 0.8)) mods.push('long'); else if (b.angle < 0.62 && b.grade <= 4 && len < 34) mods.push('short');
      if (b.last < b.first * 0.74) mods.push('tightens'); else if (b.last > b.first * 1.4) mods.push('opens');
    }
    const up = peak(b.s0 - 14, b.s0 + 14, 1); if (up.m > 0.32 && !jumps.some(j => Math.abs(j.s - up.at) < 35)) mods.push('overcrest');
    const inside = b.dir > 0 ? ditchL : ditchR; let deep = 0, m = 0; for (let s = b.s0 + 3; s < b.s1; s += 3) { deep += inside[ix(s)]; m++; }
    if (b.grade <= 5 && (solidInside(b) || (deep / Math.max(1, m) > 0.5 && b.grade >= 2 && b.grade <= 4)) && !lined(b)) { if (quiet >= 2) { mods.push('dontcut'); quiet = -1; } }
    quiet++;
    notes.push({ s: b.s0, apex: b.apex, end: b.s1, kind: 'corner', dir: b.dir > 0 ? 'L' : 'R', grade: open ? lifted(b) : b.grade, mods, gap: 0, into: false, text: '', voice: [] }); void v;
  }
  for (const j of jumps) notes.push({ s: j.s - 4, apex: j.s, end: j.s + 18, kind: 'jump', mods: [], grade: j.size > 1 ? 1 : 0, gap: 0, into: false, text: '', voice: [] });
  for (const s of back ? bridges.map(s => L - s) : bridges) notes.push({ s: s - 6, apex: s, end: s + 6, kind: 'bridge', mods: [], gap: 0, into: false, text: '', voice: [] });
  for (const b of burns) if (b.ford !== undefined) { const s = back ? L - b.s : b.s; notes.push({ s: s - 5, apex: s, end: s + 5, kind: 'water', mods: [], gap: 0, into: false, text: '', voice: [] }); }
  for (const b of branches) if (open && b.to !== undefined) {
    const s = back ? L - b.to : b.s, side = back ? -b.side : b.side;
    notes.push({ s: s - 110, apex: s, end: s - 80, kind: 'fork', dir: side < 0 ? 'L' : 'R', mods: [], gap: 0, into: false, text: '', voice: [] });
  }
  // crests and dips that stand alone
  for (let s = 30; s < L - 40; ) {
    const q = lift(s); let e = s; if (q > 0.4 || q < -0.62) { const sign = q > 0 ? 1 : -1; while (e < L && lift(e) * sign > 0.24) e += 2; const top = peak(s, e, sign);
      if (!(open && sign < 0) /* a hollow in the open is nothing to call */ && !notes.some(n => top.at > n.s - 24 && top.at < n.end + 12)) notes.push({ s: s - 2, apex: top.at, end: Math.max(e, s + 6), kind: sign > 0 ? 'crest' : 'dip', mods: [], gap: 0, into: false, text: '', voice: [] }); s = e + 8; } else s += 2;
  }
  notes.sort((a, b) => a.s - b.s);
  // rows of the same small thing become one call
  for (let i = notes.length - 1; i > 0; i--) if ((notes[i].kind === 'crest' || notes[i].kind === 'dip') && notes[i - 1].kind === notes[i].kind && notes[i].s - notes[i - 1].end < 45) { notes[i - 1].end = notes[i].end; notes.splice(i, 1); }
  notes.push({ s: L, apex: L, end: L, kind: 'finish', mods: [], gap: 0, into: false, text: '', voice: [] });
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i], next = notes[i + 1], words: string[] = [], v: string[] = [];
    if (n.kind === 'corner') {
      const before = notes[i - 1], arrive = speed[ix(n.s - 45)], through = speed[ix(n.apex)];
      if (n.grade! <= 2 && arrive - through > 13 && (!before || n.s - before.end > 60 || n.mods.includes('overcrest'))) { words.push('caution'); v.push('caution'); }
      const side = n.dir === 'L' ? 'left' : 'right';
      if (n.grade === 0) { words.push(`hairpin ${side}`); v.push(`hairpin${side}`); } else { words.push(`${side} ${WORD[n.grade!]}`); v.push(`${side}${n.grade}`); }
      for (const m of n.mods) { words.push(m === 'dontcut' ? "don't cut" : m === 'overcrest' ? 'over crest' : m); v.push(m); }
    } else if (n.kind === 'jump') { const big = n.grade === 1; words.push(big ? 'big jump' : 'jump'); v.push(big ? 'bigjump' : 'jump'); delete n.grade; }
    else if (n.kind === 'fork') { words.push('caution, fork'); v.push('caution'); } // nobody has said "fork" yet: the picture shows it
    else { words.push(n.kind); v.push(n.kind); for (const m of n.mods) { words.push(m); v.push(m); } }
    if (next) {
      const gap = next.s - n.end; let text = words.join(' ');
      if (gap < 24) { n.into = true; n.gap = Math.max(0, Math.round(gap)); text += ' into'; v.push('into'); }
      else { let best = DISTANCES[0]; for (const d of DISTANCES) if (Math.abs(d - gap) < Math.abs(best - gap)) best = d; n.gap = best; text += `, ${DISTANCE_WORDS[best]}`; v.push(String(best)); }
      n.text = text;
    } else n.text = words.join(' ');
    n.text = n.text[0].toUpperCase() + n.text.slice(1); n.voice = v;
  }
  return notes.map(({ end, ...n }) => (void end, open ? { ...n, from: Math.max(0, n.s - AHEAD) } : n));
}
