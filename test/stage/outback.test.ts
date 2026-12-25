import { describe, expect, test } from 'bun:test';
import { Surface, type GroundHit, type StageSpec } from '../../src/contracts.ts';
import { createGround, generateStage } from '../../src/stage/index.ts';
import { makePlan } from '../../src/stage/plan.ts';

/** What only the red land has: a creek without water, holes full of dust, crocodiles, and one boomerang. */
const spec = (seed: number, difficulty: number): StageSpec => ({ id: 't', name: 't', place: 'outback', look: 'outback_low', seed, length: 3400, difficulty }), hit = (): GroundHit => ({ y: 0, nx: 0, ny: 1, nz: 0, surface: 0, wet: 0, s: 0, d: 0 });

describe('the red land', () => {
  test('easy roads cross a dry creek, harder ones drive through water', () => { for (const [d, dry] of [[0.25, true], [0.6, undefined]] as const) { const ford = makePlan(spec(7, d)).pools.find(p => p.ford); expect(ford).toBeDefined(); expect(ford!.dry).toBe(dry as true); } }, 60000);
  for (const d of [0.25, 0.6]) test(`what stands beside a road of ${d}`, async () => {
    const st = await generateStage(spec(7, d)), g = createGround(st), r = st.road, h = hit(), beyond = (x: number, z: number) => { let e = 1e9; for (let i = 0; i < r.count; i++) e = Math.min(e, Math.hypot(r.x[i]! - x, r.z[i]! - z) - Math.max(r.halfL[i]!, r.halfR[i]!)); return e; };
    // in a dry creek nothing is wet
    if (d < 0.4) { const ford = makePlan(spec(7, d)).pools.find(p => p.ford)!; for (let i = 0; i < ford.count; i++) { g.sample(ford.x[i]!, ford.z[i]!, h); expect(h.wet).toBeLessThan(0.5); } }
    // dust as fine as flour lies on straight pieces only, and the car feels it
    let soft = 0; for (let i = 0; i < r.count; i++) if (r.surface[i] === Surface.Sand) { soft++; expect(Math.abs(r.k[i]!)).toBeLessThan(0.02); } expect(soft).toBeGreaterThan(30); expect(soft).toBeLessThan(200);
    const crocs = st.props.filter(p => p.type === 'beast:croc'); expect(crocs.length).toBeGreaterThan(2); for (const p of crocs) expect(beyond(p.x, p.z)).toBeGreaterThan(9.5);
    expect(st.props.filter(p => p.type === 'boomerang').length).toBeLessThan(2); expect(st.props.filter(p => p.type === 'roadhouse').length).toBeLessThan(2); for (const p of st.props) if (/^(roadhouse|tank|windmill)$/.test(p.type)) expect(beyond(p.x, p.z)).toBeGreaterThan(8);
  }, 90000);
});
