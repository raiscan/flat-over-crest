import { expect, test } from 'bun:test';
import { stageById } from '../../src/stage/index.ts';
import { lap, LAP } from '../../src/stage/lap.ts';
import { makePlan } from '../../src/stage/plan.ts';
import { checkRoad } from './checks.ts';

/** The lap of the island: a road that comes back to where it began */
test('the stretches follow each other without a gap, once round', () => {
  const { stretches, route, bridge } = lap(); expect(route.length).toBe(LAP); expect(stretches.length).toBe(15); expect(stretches[0].s0).toBe(0); expect(stretches.at(-1)!.s1).toBe(LAP);
  for (let i = 1; i < stretches.length; i++) { expect(stretches[i].s0).toBeCloseTo(stretches[i - 1].s1, 6); expect(stretches[i].s1 - stretches[i].s0).toBeGreaterThan(300); }
  const duck = stretches.find(p => p.name === 'Duck Bridge')!; expect(bridge).toBeGreaterThan(duck.s0); expect(bridge).toBeLessThan(duck.s1);
});

test('start and finish are the same piece of road: place, height, direction, width', () => {
  const plan = makePlan(stageById('island-1')!), r = plan.track.road, L = Math.round(r.length); expect(L).toBe(LAP); expect(checkRoad(plan)).toEqual([]);
  for (let s = r.s0 + 1; s < r.s0 + r.count - 1 - L; s += 7) {
    const a = s - r.s0, b = a + L; expect(Math.hypot(r.x[a] - r.x[b], r.z[a] - r.z[b])).toBeLessThan(0.05); expect(Math.abs(r.y[a] - r.y[b])).toBeLessThan(0.02); expect(Math.cos(r.psi[a] - r.psi[b])).toBeGreaterThan(0.99999);
    expect(Math.abs(r.halfL[a] - r.halfL[b])).toBeLessThan(0.02); expect(Math.abs(r.halfR[a] - r.halfR[b])).toBeLessThan(0.02);
  }
  const high = r.y.reduce((m, y) => Math.max(m, y), 0), low = r.y.reduce((m, y) => Math.min(m, y), 1e9); expect(high).toBeGreaterThan(220); expect(low).toBeGreaterThan(2);
}, 60000);
