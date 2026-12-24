/** Which seeds have everything a road of the island should have: bun art/place_lava/pick.ts <from> <to> [length] [difficulty] */
import { coneAt } from '../../src/stage/lava.ts';
import { makePlan } from '../../src/stage/plan.ts';
import { RUN_UP } from '../../src/stage/route.ts';

const [from, to, length = 2800, difficulty = 0.3] = process.argv.slice(2).map(Number), rows: { score: number; text: string }[] = [];
for (let seed = from; seed < to; seed++) try {
  const plan = makePlan({ id: 'pick', name: 'pick', place: 'lava', look: 'lava_dusk', seed, length, difficulty }), { track: { road: r }, land, burns } = plan, q = plan.sights!, L = Math.floor(r.length), cone = coneAt(land);
  /** how far to the side of straight ahead the volcano stands, degrees */
  const aside = (s: number) => { const i = s + RUN_UP, a = Math.atan2(-(cone.x - r.x[i]), -(cone.z - r.z[i])) - r.psi[i]; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 57.3; };
  const beside = q.runs.reduce((n, o) => n + o.s1 - o.s0, 0) / L, first = q.runs[0]?.s0 ?? 999, last = Math.max(0, ...q.runs.map(o => o.s1)), twin = q.runs.some((a, i) => q.runs.some((b, j) => j > i && a.side !== b.side && Math.min(a.s1, b.s1) - Math.max(a.s0, b.s0) > 60));
  let ahead = 0, bends = 0, climb = 0; for (let s = 0; s < L; s += 10) if (aside(s) < 28) ahead += 10 / L; for (let i = RUN_UP + 1; i < RUN_UP + L; i++) { if (Math.abs(r.k[i]) > 1 / 24 && Math.abs(r.k[i - 1]) <= 1 / 24) bends++; climb += Math.max(0, r.y[i] - r.y[i - 1]); }
  const score = (q.fall ? 3 : 0) + (q.pools.length ? 2 : 0) + Math.min(2, burns.length) + (first < 60 ? 2.5 : 0) + (aside(0) < 22 ? 2.5 : aside(0) < 32 ? 1 : 0) + (last > L - 200 ? 1.5 : 0) + 4 * Math.min(beside, 0.5) + 2 * ahead + (aside(L - 60) < 30 ? 1 : 0);
  rows.push({ score, text: `${String(seed).padStart(4)}  ${score.toFixed(1)}  L ${L}  lava ${q.runs.map(o => `${o.side < 0 ? 'l' : 'r'}${o.s0}-${o.s1}`).join(' ')}${twin ? ' GATE' : ''}  volcano ${aside(0).toFixed(0)}° ahead ${(ahead * 100).toFixed(0)} % end ${aside(L - 60).toFixed(0)}°  fall ${q.fall ? `${q.fall.s} (${(q.fall.wide * 2).toFixed(0)} m)` : '-'}  geyser ${q.pools[0]?.s ?? '-'}  vents ${q.vents.length}  fords ${burns.map(b => b.s).join(' ')}  tight ${bends}  climb ${climb.toFixed(0)}  jumps ${plan.track.jumps.length}` });
} catch (e) { rows.push({ score: -1, text: `${seed} ${String((e as Error).stack ?? e).slice(0, 200)}` }); }
for (const r of rows.sort((a, b) => b.score - a.score)) console.log(r.text);
