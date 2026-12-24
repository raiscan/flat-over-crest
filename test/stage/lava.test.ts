import { expect, test } from 'bun:test';
import { Hit, Surface, type GroundHit, type StageSpec } from '../../src/contracts.ts';
import { tooHot } from '../../src/game/rescue.ts';
import { createGround, generateStage, EVERY } from '../../src/stage/index.ts';
import { coneAt } from '../../src/stage/lava.ts';
import { makePlan } from '../../src/stage/plan.ts';
import { RUN_UP } from '../../src/stage/route.ts';

const spec = (seed: number): StageSpec => ({ id: 't', name: 't', place: 'lava', look: 'lava_dusk', seed: 400 + seed * 7919, length: 2200 + seed * 310, difficulty: 0.2 + seed * 0.07 });

test('lava runs beside the road and never on it', () => {
  for (let seed = 0; seed < 9; seed++) {
    const { track: { road: r }, sights } = makePlan(spec(seed)); expect(sights!.runs.length).toBeGreaterThan(1); let least = 1e9;
    for (const run of sights!.runs) for (let i = 0; i < run.count; i++) {
      expect(Number.isFinite(run.y[i] + run.half[i])).toBe(true); if (i) expect(run.y[i]).toBeLessThan(run.y[i - 1] + 1e-4);
      for (let m = 0; m < r.count; m += 2) { const dx = run.x[i] - r.x[m], dz = run.z[i] - r.z[m], right = dx * Math.cos(r.psi[m]) - dz * Math.sin(r.psi[m]) > 0; const gap = Math.sqrt(dx * dx + dz * dz) - run.half[i] - (right ? r.halfR : r.halfL)[m]; if (!(gap >= least)) least = gap; }
    }
    expect(least).toBeGreaterThan(4.5); // also false for NaN
  }
}, 120000);

test('what is lava for the eye is lava for the car, the road stays dry but for its fords', async () => {
  const st = await generateStage(spec(3)), g = createGround(st), plan = makePlan(spec(3)), hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: Surface.Gravel, wet: 0, s: 0, d: 0 }, r = st.road;
  for (const run of plan.sights!.runs) for (let i = 8; i < run.count - 8; i += 5) { if (Math.abs(g.sample(run.x[i], run.z[i], hit).y - run.y[i]) > 0.8) throw new Error(`the bed at ${run.s0} is ${(hit.y - run.y[i]).toFixed(2)} off`); if (run.heat[i] > 0.9 && i % 10 === 8) { expect(hit.surface).toBe(Surface.DeepWater); expect(tooHot(st.props, run.x[i], run.z[i])).toBe(true); } }
  for (let i = RUN_UP; i < r.count - 20; i += 3) { g.sample(r.x[i], r.z[i], hit); expect(hit.surface).not.toBe(Surface.DeepWater); expect(tooHot(st.props, r.x[i], r.z[i])).toBe(false); }
  // where columns or boulders stand beside the road there is still room for a wheel that strays
  const { circles, segments } = st.colliders; for (let i = RUN_UP; i < r.count - 20; i += 2) for (let q = 0; q < circles.length; q += 5) if (circles[q + 4] === Hit.Rock) { const dx = circles[q] - r.x[i], dz = circles[q + 1] - r.z[i], right = dx * Math.cos(r.psi[i]) - dz * Math.sin(r.psi[i]) > 0; if (Math.sqrt(dx * dx + dz * dz) - circles[q + 2] - (right ? r.halfR : r.halfL)[i] < 1.2) throw new Error(`a rock stands too close at ${i - RUN_UP}`); } expect(segments.length).toBeGreaterThan(0);
  for (const b of plan.burns) { const i = b.s + RUN_UP; expect(b.ford).toBeDefined(); expect(g.sample(r.x[i], r.z[i], hit).surface).toBe(Surface.Water); expect(Math.abs(hit.y - b.ford!)).toBeLessThan(0.35); }
}, 60000);

test('the two roads of the cup start beside lava, end beside lava, and drive towards the volcano', () => {
  const roads = EVERY.filter(s => s.place === 'lava'); expect(roads.length).toBe(2);
  for (const s of roads) {
    const { track: { road: r }, land, sights } = makePlan(s), runs = sights!.runs, cone = coneAt(land), end = RUN_UP + Math.floor(r.length); expect(runs[0].s0).toBeLessThan(90); expect(Math.max(...runs.map(q => q.s1))).toBeGreaterThan(r.length - 60);
    for (const i of [RUN_UP, end]) { const a = Math.atan2(-(cone.x - r.x[i]), -(cone.z - r.z[i])) - r.psi[i]; expect(Math.cos(a)).toBeGreaterThan(0.94); } // within twenty degrees of straight ahead
  }
}, 60000);
