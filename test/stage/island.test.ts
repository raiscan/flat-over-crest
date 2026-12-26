import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { Hit, Surface, type GroundHit } from '../../src/contracts.ts';
import { createGround, generateStage, stageById } from '../../src/stage/index.ts';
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

/** how far a model goes to the side below a height, at scale 1: its finest shape, as it lies in the file */
function reachBelow(file: string): (height: number) => number {
  const b = readFileSync(file), n = b.readUInt32LE(12), d = JSON.parse(b.subarray(20, 20 + n).toString()), bin = 28 + n, node = d.nodes.find((q: any) => q.mesh !== undefined), k = node.scale ?? [1, 1, 1], o = node.translation ?? [0, 0, 0], all: [number, number][] = [];
  for (const p of d.meshes[node.mesh].primitives) { const a = d.accessors[p.attributes.POSITION], v = d.bufferViews[a.bufferView], step = v.byteStride ?? 12; expect(a.componentType).toBe(5126); for (let i = 0; i < a.count; i++) { const at = bin + (v.byteOffset ?? 0) + (a.byteOffset ?? 0) + i * step, x = b.readFloatLE(at) * k[0] + o[0], y = b.readFloatLE(at + 4) * k[1] + o[1], z = b.readFloatLE(at + 8) * k[2] + o[2]; all.push([y, Math.hypot(x, z)]); } }
  all.sort((p, q) => p[0] - q[0]); let most = 0; for (const p of all) p[1] = most = Math.max(most, p[1]); return h => { let lo = 0, hi = all.length; while (lo < hi) { const m = (lo + hi) >> 1; if (all[m]![0] < h) lo = m + 1; else hi = m; } return lo ? all[lo - 1]![1] : 0; };
}

test('no leaf reaches into a wall, nothing grows on gravel, and houses stand on it', async () => {
  const st = await generateStage(stageById('island-1')!), g = createGround(st), hit = {} as GroundHit, seg = st.colliders.segments, cells = new Map<string, number[]>(), plants = JSON.parse(readFileSync('assets/plants/plants.json', 'utf8')).variants as { name: string; file: string }[];
  for (let i = 0; i < seg.length; i += 7) if (seg[i + 6] === Hit.Wall) for (let a = Math.floor((Math.min(seg[i]!, seg[i + 2]!) - 5) / 8); a <= Math.floor((Math.max(seg[i]!, seg[i + 2]!) + 5) / 8); a++) for (let b = Math.floor((Math.min(seg[i + 1]!, seg[i + 3]!) - 5) / 8); b <= Math.floor((Math.max(seg[i + 1]!, seg[i + 3]!) + 5) / 8); b++) { const k = a + ',' + b; (cells.get(k) ?? cells.set(k, []).get(k)!).push(i); }
  const inWall: string[] = [], onGravel: string[] = []; let near = 0;
  for (const s of st.scatter) {
    if (/^wall/.test(s.kind)) continue; const entry = plants.find(p => p.name === s.kind), reach = entry ? reachBelow('assets/plants/' + entry.file) : null;
    for (let i = 0; i < s.count; i++) {
      const x = s.data[i * 8]!, z = s.data[i * 8 + 2]!, k = s.data[i * 8 + 4]!, list = cells.get(Math.floor(x / 8) + ',' + Math.floor(z / 8)); let far = 9;
      for (const q of list ?? []) { const dx = seg[q + 2]! - seg[q]!, dz = seg[q + 3]! - seg[q + 1]!, t = Math.max(0, Math.min(1, ((x - seg[q]!) * dx + (z - seg[q + 1]!) * dz) / (dx * dx + dz * dz || 1))); far = Math.min(far, Math.hypot(x - seg[q]! - t * dx, z - seg[q + 1]! - t * dz)); }
      if (far < 6) { near++; if (reach && far < 0.38 + reach(1.45 / k) * k) inWall.push(`${s.kind} x${k.toFixed(2)} at ${g.sample(x, z, hit).s.toFixed(0)}, ${far.toFixed(2)} m`); }
      if (list && g.sample(x, z, hit).surface === Surface.Gravel) onGravel.push(`${s.kind} at ${hit.s.toFixed(0)}`);
    }
  }
  console.log(`${near} plants stand within six metres of a wall`); expect(inWall.slice(0, 12)).toEqual([]); expect(onGravel.slice(0, 12)).toEqual([]); expect(near).toBeGreaterThan(1500);
  // half way between the front of a house and the road, and behind its back
  const houses = st.props.filter(p => /^(quayhouse|cottage|cabin)/.test(p.type)); let stony = 0; for (const h of houses) { const side = Math.sign(h.d), i = Math.round(h.s - st.road.s0), half = side < 0 ? st.road.halfL[i]! : st.road.halfR[i]!, d = side * (half + 0.9), x = st.road.x[i]! + Math.cos(st.road.psi[i]!) * d, z = st.road.z[i]! - Math.sin(st.road.psi[i]!) * d; const q = g.sample(x, z, hit).surface; if (q === Surface.Gravel || q === Surface.Tarmac) stony++; }
  expect(houses.length).toBeGreaterThan(150); expect(stony / houses.length).toBeGreaterThan(0.95);
}, 180000);
