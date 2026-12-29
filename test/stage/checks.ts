import { Hit, TILE_N, type GroundHit, type StageData } from '../../src/contracts.ts';
import type { Plan } from '../../src/stage/carve.ts';
import { seaside } from '../../src/stage/coast.ts';
import { PLACE } from '../../src/stage/places.ts';
import { RUN_UP, selfDistance } from '../../src/stage/route.ts';
import { kindsOf, treesOf, woodOf } from '../../src/stage/species.ts';
import { createGround } from '../../src/stage/index.ts';
import { TileIndex } from '../../src/stage/tiles.ts';
import { VOICE_CLIPS } from '../../src/stage/voice.ts';
import { grown } from '../../tools/fineness.ts';

/** Each check returns a list of what is wrong, so that a failure says where. */
export function checkRoad(plan: Pick<Plan, 'spec' | 'track'>): string[] {
  const bad: string[] = [], { spec, track } = plan, r = track.road, P = PLACE[spec.place];
  if (Math.abs(r.length - spec.length) > Math.max(160, spec.length * 0.06)) bad.push(`length ${r.length.toFixed(0)} wanted ${spec.length}`);
  if (-r.s0 < 60) bad.push('run-up too short'); if (r.s0 + r.count - 1 - r.length < 179) bad.push(`run-out ${r.s0 + r.count - 1 - r.length}`);
  let minR = 1e9, grade = 0, bend = 0;
  for (let i = 1; i < r.count - 1; i++) {
    const step = Math.hypot(r.x[i] - r.x[i - 1], r.z[i] - r.z[i - 1]); if (Math.abs(step - 1) > 0.01) bad.push(`step ${step} at ${i}`);
    if (Math.abs(r.psi[i] - r.psi[i - 1]) > 0.15) bad.push(`heading jumps at ${i}`);
    minR = Math.min(minR, 1 / Math.max(1e-9, Math.abs(r.k[i]))); grade = Math.max(grade, Math.abs(r.grade[i]));
    const c = -(r.y[i - 1] - 2 * r.y[i] + r.y[i + 1]) * track.speed[i] ** 2 / 9.81, s = i + r.s0; // share of its weight the car loses here
    if (!track.jumps.some(j => Math.abs(s - j.s) < 90)) bend = Math.max(bend, c);
    if (r.halfL[i] < 2.6 || r.halfR[i] < 2.6 || r.halfL[i] + r.halfR[i] > 15) bad.push(`width at ${i}`);
  }
  if (minR < 8.4) bad.push(`radius ${minR.toFixed(1)}`); if (grade > P.maxGrade + 0.065) bad.push(`grade ${grade.toFixed(3)}`); if (bend > 0.95) bad.push(`leaves the ground at a crest that is not a jump: ${bend.toFixed(2)}`);
  const near = selfDistance(r.x, r.z); if (spec.place !== 'island' /* a lap ends where it began */ && near.d < Math.max(13, P.apart - 3)) bad.push(`road ${near.d.toFixed(1)} m from itself at ${near.i + r.s0} and ${near.j + r.s0}`);
  return bad;
}

export function checkTiles(st: StageData): string[] {
  const bad: string[] = [], N = TILE_N, c = N * N, L = st.terrain.levels, dex = L.map(l => new TileIndex(l));
  for (let q = 0; q < 5; q++) {
    const l = L[q]; if (l.level !== q || !l.count) bad.push(`level ${q} missing`);
    for (const a of [l.height, l.coarse, l.d, l.s]) if (a.length !== l.count * c || a.some(v => !Number.isFinite(v))) bad.push(`level ${q} array`);
    if (l.mask.length !== l.count * c * 4) bad.push('mask size');
    for (let t = 0; t < l.count && bad.length < 20; t++) {
      const o = t * c, ix = l.ix[t], iz = l.iz[t];
      if (q < 4) {
        const px = Math.floor(ix / 4), pz = Math.floor(iz / 4), p = dex[q + 1].find(px, pz); if (p < 0) { bad.push(`tile ${q}:${ix},${iz} has no parent`); continue; }
        const H = L[q + 1].height; // worked out afresh from world positions, not with the generator's own code
        for (let j = 0; j < N; j += 3) for (let i = 0; i < N; i += 3) {
          const x = (ix * 64 + i - 1) / 4 - px * 64 + 1, z = (iz * 64 + j - 1) / 4 - pz * 64 + 1, a = Math.min(65, Math.floor(x)), b = Math.min(65, Math.floor(z)), u = x - a, v = z - b, h = (m: number, n: number) => H[p * c + (b + n) * N + a + m];
          const want = u >= v ? h(0, 0) * (1 - u) + h(1, 0) * (u - v) + h(1, 1) * v : h(0, 0) * (1 - v) + h(0, 1) * (v - u) + h(1, 1) * u;
          if (Math.abs(want - l.coarse[o + j * N + i]) > 2e-3) { bad.push(`coarse ${q}:${ix},${iz} at ${i},${j}: ${want} ${l.coarse[o + j * N + i]}`); j = N; break; }
        }
      }
      const near = (dx: number, dz: number) => dex[q].find(ix + dx, iz + dz);
      const e = near(1, 0), s = near(0, 1); let worst = 0;
      for (let k = 0; k < N; k++) {
        if (e >= 0) for (const m of [0, 1, 2]) worst = Math.max(worst, Math.abs(l.height[o + k * N + 64 + m] - l.height[e * c + k * N + m]));
        if (s >= 0) for (const m of [0, 1, 2]) worst = Math.max(worst, Math.abs(l.height[o + (64 + m) * N + k] - l.height[s * c + m * N + k]));
        if (k < 1 || k > 65) continue; const edge = (dx: number, dz: number, at: number) => { if (near(dx, dz) < 0 && l.height[o + at] !== l.coarse[o + at]) worst = Math.max(worst, 99); };
        edge(-1, 0, k * N + 1); edge(1, 0, k * N + 65); edge(0, -1, N + k); edge(0, 1, 65 * N + k);
      }
      if (worst > 1e-4) bad.push(`edge of ${q}:${ix},${iz} differs by ${worst}`);
    }
  }
  return bad;
}

export function checkThings(st: StageData): string[] {
  const bad: string[] = [], g = createGround(st), r = st.road, hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, wet: 0, s: 0, d: 0 }, woods = treesOf(st.spec.place); let trees = 0, other = 0;
  const beyond = (x: number, z: number) => { let best = 1e9; for (let i = 0; i < r.count; i++) { const dx = x - r.x[i], dz = z - r.z[i], d = dx * dx + dz * dz; if (d < 900) best = Math.min(best, Math.sqrt(d) - (dx * Math.cos(r.psi[i]) - dz * Math.sin(r.psi[i]) < 0 ? r.halfL[i] : r.halfR[i])); } return best; };
  // a plant or stone that is not on its place's list is thrown away while it is still being drawn: src/gfx/world.ts, `expect`
  const listed = new Set(kindsOf(woodOf(st.spec)));
  for (const s of st.scatter) {
    if (!listed.has(s.kind)) bad.push(`${s.kind} is not among the plants and stones of ${st.spec.place}`);
    if (woods.has(s.kind)) trees += s.count; else other += s.count; if (s.data.length !== s.count * 8 || s.data.some(v => !Number.isFinite(v))) bad.push(`${s.kind} data`);
    for (let i = 0; i < s.count; i++) { const x = s.data[i * 8], z = s.data[i * 8 + 2]; g.sample(x, z, hit); if (Math.abs(hit.d) < 12 && beyond(x, z) < 0.55) { bad.push(`${s.kind} on the road at ${hit.s.toFixed(0)}, ${hit.d.toFixed(1)}`); break; } }
  }
  if (trees > 45000) bad.push(`${trees} trees`); if (other > 26500 * Math.max(1, r.length / 9000)) bad.push(`${other} other things`);
  const C = st.colliders; for (let i = 0; i < C.circles.length; i += 5) { const free = beyond(C.circles[i], C.circles[i + 1]) - C.circles[i + 2]; if (free < 0.35) bad.push(`solid thing kind ${C.circles[i + 4]} only ${free.toFixed(2)} m from the road, s ${g.sample(C.circles[i], C.circles[i + 1], hit).s.toFixed(0)}`); }
  for (let i = 0; i < C.segments.length; i += 7) for (const e of [0, 2]) { const free = beyond(C.segments[i + e], C.segments[i + e + 1]) - C.segments[i + 4]; if (free < (C.segments[i + 6] === 8 ? 0.2 : 0.3)) { bad.push(`run kind ${C.segments[i + 6]} only ${free.toFixed(2)} m from the road, s ${g.sample(C.segments[i + e], C.segments[i + e + 1], hit).s.toFixed(0)}`); } }
  for (const p of st.props) { if (p.type === 'crowd' && p.floor === undefined /* who has a floor stands on a roof or a stand, or behind something solid */) for (let i = 0; i < p.path!.length; i += 3) if (beyond(p.path![i], p.path![i + 2]) < 4.2) { bad.push(`spectators ${beyond(p.path![i], p.path![i + 2]).toFixed(1)} m from the road at ${p.s.toFixed(0)}`); break; } if (p.floor === undefined && Math.abs(p.y - g.height(p.x, p.z)) > 0.5 && !/^(beast:lion|balloon|kopje)/.test(p.type) /* these lie on a rock, fly, or are the rock */ && !(p.type === 'parapet' && st.notes.some(n => n.kind === 'bridge' && Math.abs(n.apex - p.s) < 20))) bad.push(`${p.type} floats at ${p.s.toFixed(0)}`); }
  // the ground query must give what the tiles say, and the road must be where road.y says
  for (let i = 0; i < r.count; i += 7) { const h = g.height(r.x[i], r.z[i]), a = g.sample(r.x[i], r.z[i], hit); if (Math.abs(h - r.y[i]) > 0.22) bad.push(`road surface ${(h - r.y[i]).toFixed(2)} from its profile at ${i + r.s0}`); if (Math.abs(a.y - h) > 1e-4 || Math.abs(a.d) > 0.15 || (Math.abs(a.s - (i + r.s0)) + 0.35) % (st.spec.place === 'island' ? r.length : 1e9) /* a lap is there twice over at the line */ > 0.65) bad.push(`ground sample at ${i + r.s0}: d ${a.d} s ${a.s}`); }
  const l = st.terrain.levels[0], sea = seaside(st.spec)?.level ?? -1e9; /* over the sea the ground is the water, not its bed */ for (let q = 0; q < l.height.length; q += 9973) { const t = Math.floor(q / 4489), k = q % 4489, i = k % 67, j = Math.floor(k / 67); if (i < 1 || j < 1 || i > 64 || j > 64) continue; const h = g.height((l.ix[t] * 64 + i - 1) * 0.25, (l.iz[t] * 64 + j - 1) * 0.25); if (Math.abs(h - Math.max(sea, l.height[q])) > 1e-4) bad.push(`ground ${h} tile ${l.height[q]}`); }
  if (st.cameras.length < 12 || st.cameras.length > Math.max(25, st.road.length / 100)) bad.push(`${st.cameras.length} cameras`); bad.push(...checkSizes(st)); return bad.slice(0, 25);
}

/** nothing beside the road stands larger than the build believes when it chooses how many points a picture gets (tools/fineness.ts): it would look soft from the seat */
export function checkSizes(st: StageData): string[] {
  const g = createGround(st), hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, wet: 0, s: 0, d: 0 }, known = grown(st.scatter.map(s => s.kind)), bad: string[] = [];
  for (const { kind, count, data } of st.scatter) { const most = known.get(kind) ?? 1; let worst = most; for (let i = 0; i < count * 8; i += 8) if (data[i + 4] > worst + 1e-3 && Math.abs(g.sample(data[i], data[i + 2], hit).d) < 12) worst = data[i + 4]; if (worst > most) bad.push(`${kind} stands ${worst.toFixed(2)} times its size, the build believes ${most.toFixed(2)}`); }
  return bad;
}

/** "don't cut" is no use where a wall, a barrier or a house runs along the inside of the bend: nobody could */
export function idleCalls(st: StageData): string[] {
  const r = st.road, g = st.colliders.segments, idle: string[] = [];
  for (const n of st.notes) if (n.mods.includes('dontcut')) {
    const side = n.dir === 'L' ? -1 : 1; let walls = 0;
    for (let s = n.apex - 12; s <= n.apex + 12; s += 3) {
      const i = Math.max(0, Math.min(r.count - 1, Math.round(s - r.s0))), d = side * ((side < 0 ? r.halfL[i]! : r.halfR[i]!) + 1.2), x = r.x[i]! + Math.cos(r.psi[i]!) * d, z = r.z[i]! - Math.sin(r.psi[i]!) * d;
      for (let q = 0; q < g.length; q += 7) { if (g[q + 6] !== Hit.Wall && g[q + 6] !== Hit.Barrier && g[q + 6] !== Hit.Building) continue; const dx = g[q + 2]! - g[q]!, dz = g[q + 3]! - g[q + 1]!, t = Math.max(0, Math.min(1, ((x - g[q]!) * dx + (z - g[q + 1]!) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(g[q]! + dx * t - x, g[q + 1]! + dz * t - z) < g[q + 4]! + 1.2) { walls++; break; } }
    }
    if (walls >= 7) idle.push(`"${n.text}" at ${n.apex.toFixed(0)}, and a wall stands there`);
  }
  return idle;
}

export function checkNotes(st: StageData): string[] {
  const bad: string[] = idleCalls(st), n = st.notes, r = st.road; if (n.at(-1)?.kind !== 'finish') bad.push('no finish call');
  for (let i = 0; i < n.length; i++) { if (i && n[i].s < n[i - 1].s) bad.push(`order at ${n[i].s}`); if (n[i].apex < n[i].s) bad.push('apex before start'); if (!n[i].text) bad.push('no text'); for (const v of n[i].voice) if (!VOICE_CLIPS.includes(v)) bad.push(`no clip ${v}`); }
  // nothing slow may go uncalled
  for (let i = RUN_UP + 10; i < RUN_UP + r.length - 10; i++) if (Math.abs(r.k[i]) > 1 / 75) { const s = i + r.s0; if (!n.some(q => q.kind === 'corner' && s >= q.s - 25 && s <= q.apex + (q.apex - q.s) * 1.6 + 45)) { bad.push(`corner at ${s} is not called`); i += 40; } } return bad;
}
