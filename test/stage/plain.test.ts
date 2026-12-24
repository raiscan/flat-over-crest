import { describe, expect, test } from 'bun:test';
import { Surface, type GroundHit, type StageData, type StageSpec } from '../../src/contracts.ts';
import { rest, restingOn } from '../../src/gfx/animals/rest.ts';
import { SPECIES } from '../../src/gfx/animals/species.ts';
import { STAGES, createGround, generateStage } from '../../src/stage/index.ts';
import { makePlan } from '../../src/stage/plan.ts';

/** What only the plains have: standing water, a river to drive through, animals that stay where they are. */
const spec = (seed: number, difficulty: number): StageSpec => ({ id: 't', name: 't', place: 'savanna', look: 'savanna_gold', seed, length: 3000, difficulty });
const hit = (): GroundHit => ({ y: 0, nx: 0, ny: 1, nz: 0, surface: 0, wet: 0, s: 0, d: 0 });
const beyond = (st: StageData, x: number, z: number) => { const r = st.road; let e = 1e9; for (let i = 0; i < r.count; i++) e = Math.min(e, Math.hypot(r.x[i] - x, r.z[i] - z) - Math.max(r.halfL[i], r.halfR[i])); return e; };

describe('the plains', () => {
  test('the other places have no standing water of this kind', () => { for (const s of STAGES.filter(s => s.place !== 'savanna').slice(0, 10)) expect(makePlan(s).pools).toEqual([]); }, 120000);

  for (const seed of [3, 8, 21]) test(`river and waterhole of seed ${seed}`, async () => {
    const plan = makePlan(spec(seed, 0.6)), st = await generateStage(spec(seed, 0.6)), g = createGround(st), h = hit(), r = st.road, ford = plan.pools.find(p => p.ford), hole = plan.pools.find(p => !p.ford);
    expect(ford).toBeDefined(); expect(hole).toBeDefined();
    // from edge to edge the road lies under a hand of water, and nowhere on it is it deep
    const i = Math.round(ford!.s - r.s0); let wet = 0, all = 0;
    for (let q = -40; q <= 40; q++) for (const d of [-0.85, -0.4, 0, 0.4, 0.85]) { const k = i + q, o = d * (d < 0 ? r.halfL[k] : r.halfR[k]); g.sample(r.x[k] + Math.cos(r.psi[k]) * o, r.z[k] - Math.sin(r.psi[k]) * o, h); expect(h.surface).not.toBe(Surface.DeepWater); if (Math.abs(q) <= 5) { all++; if (h.surface === Surface.Water) wet++; } }
    expect(wet / all).toBeGreaterThan(0.95);
    // the car is not thrown out of it: the road runs down to the water and up again without a kink
    for (let k = i - 90; k < i + 90; k++) expect(Math.abs(r.y[k - 1] - 2 * r.y[k] + r.y[k + 1])).toBeLessThan(0.02);
    // the waterhole stays beside the road
    for (let p = 0; p < hole!.count; p++) expect(beyond(st, hole!.x[p], hole!.z[p]) - hole!.half[p]).toBeGreaterThan(3);
  }, 60000);

  test('lions lie on rock out of reach, hippos lie in deep water', async () => {
    let lions = 0, hippos = 0;
    for (const seed of [3, 8]) {
      const st = await generateStage(spec(seed, 0.6)), g = createGround(st), h = hit();
      for (const p of st.props) {
        if (p.type === 'beast:hippo') { hippos++; g.sample(p.x, p.z, h); expect(h.surface).toBe(Surface.DeepWater); expect(Math.abs(h.y - p.y)).toBeLessThan(0.02); expect(beyond(st, p.x, p.z)).toBeGreaterThan(9); }
        if (p.type.startsWith('beast:lion')) { lions++; expect(p.y - g.height(p.x, p.z)).toBeGreaterThan(0.9); expect(beyond(st, p.x, p.z)).toBeGreaterThan(8); }
      }
    }
    expect(lions).toBeGreaterThan(2); expect(hippos).toBeGreaterThan(4);
  }, 60000);

  test('a hippo is under water before a car can be there', () => {
    const st = { props: [{ type: 'beast:hippo', x: 0, y: 5, z: 0, yaw: 0, s: 0, d: 0, seed: 11 }] } as unknown as StageData, [a] = restingOn(st, SPECIES, () => true);
    for (let z = 60; z > 3; z -= 0.5) rest(a, 1 / 60, { pos: [0, 5, z], vel: [0, 0, -30] } as never, false); // thirty metres a second
    expect(a.y - 1.5 * a.fright + 1.5 * a.scale).toBeLessThan(5); for (let i = 0; i < 60 * 30; i++) rest(a, 1 / 60, null, false); expect(a.fright).toBeLessThan(0.02);
  });
});
