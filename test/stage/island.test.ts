import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { Hit, Surface, type GroundHit } from '../../src/contracts.ts';
import { coastOf } from '../../src/stage/coast.ts';
import { createGround, generateStage, stageById } from '../../src/stage/index.ts';
import { lap, LAP } from '../../src/stage/lap.ts';
import { makePlan } from '../../src/stage/plan.ts';
import { createBot, createVehicle } from '../../src/sim/index.ts';
import { tuningFor } from '../../src/sim/tuning.ts';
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

test('no leaf reaches into a wall, nothing grows on gravel or in the sea, houses stand on gravel, and no call makes no sense', async () => {
  const st = await generateStage(stageById('island-1')!), g = createGround(st), hit = {} as GroundHit, seg = st.colliders.segments, cells = new Map<string, number[]>(), plants = JSON.parse(readFileSync('assets/plants/plants.json', 'utf8')).variants as { name: string; file: string }[];
  for (let i = 0; i < seg.length; i += 7) if (seg[i + 6] === Hit.Wall) for (let a = Math.floor((Math.min(seg[i]!, seg[i + 2]!) - 5) / 8); a <= Math.floor((Math.max(seg[i]!, seg[i + 2]!) + 5) / 8); a++) for (let b = Math.floor((Math.min(seg[i + 1]!, seg[i + 3]!) - 5) / 8); b <= Math.floor((Math.max(seg[i + 1]!, seg[i + 3]!) + 5) / 8); b++) { const k = a + ',' + b; (cells.get(k) ?? cells.set(k, []).get(k)!).push(i); }
  const inWall: string[] = [], onGravel: string[] = []; let near = 0;
  for (const s of st.scatter) {
    if (/^wall/.test(s.kind)) continue; const entry = plants.find(p => p.name === s.kind), reach = entry ? reachBelow('assets/plants/' + entry.file) : null;
    for (let i = 0; i < s.count; i++) {
      const x = s.data[i * 8]!, z = s.data[i * 8 + 2]!, k = s.data[i * 8 + 4]!, list = cells.get(Math.floor(x / 8) + ',' + Math.floor(z / 8)); let far = 9;
      for (const q of list ?? []) { const dx = seg[q + 2]! - seg[q]!, dz = seg[q + 3]! - seg[q + 1]!, t = Math.max(0, Math.min(1, ((x - seg[q]!) * dx + (z - seg[q + 1]!) * dz) / (dx * dx + dz * dz || 1))); far = Math.min(far, Math.hypot(x - seg[q]! - t * dx, z - seg[q + 1]! - t * dz) - seg[q + 4]!); } // a gate is thinner than a wall
      if (far < 6) { near++; if (reach && far < 0.08 + reach(1.45 / k) * k) inWall.push(`${s.kind} x${k.toFixed(2)} at ${g.sample(x, z, hit).s.toFixed(0)}, ${far.toFixed(2)} m`); }
      if (list && g.sample(x, z, hit).surface === Surface.Gravel) onGravel.push(`${s.kind} at ${hit.s.toFixed(0)}`);
    }
  }
  console.log(`${near} plants stand within six metres of a wall`); expect(inWall.slice(0, 12)).toEqual([]); expect(onGravel.slice(0, 12)).toEqual([]); expect(near).toBeGreaterThan(1500);
  // half way between the front of a house and the road, and behind its back
  const houses = st.props.filter(p => /^(quayhouse|cottage|cabin|terrace|pub)/.test(p.type)); let stony = 0; for (const h of houses) { const side = Math.sign(h.d), i = Math.round(h.s - st.road.s0), half = side < 0 ? st.road.halfL[i]! : st.road.halfR[i]!, d = side * (half + 0.9), x = st.road.x[i]! + Math.cos(st.road.psi[i]!) * d, z = st.road.z[i]! - Math.sin(st.road.psi[i]!) * d; const q = g.sample(x, z, hit).surface; if (q === Surface.Gravel || q === Surface.Tarmac) stony++; }
  expect(houses.length).toBeGreaterThan(150); expect(stony / houses.length).toBeGreaterThan(0.95);
  // nothing but boats and stones stands in the sea or where it washes over the sand
  const coast = coastOf(st.spec), wet: string[] = [], look = (x: number, z: number, what: string) => { if (g.height(x, z) < coast.level + 1.1) wet.push(`${what} at ${g.sample(x, z, hit).s.toFixed(0)}, ${hit.d.toFixed(0)} m to the side`); };
  for (const s of st.scatter) if (!/^(boulder|rock|stone)/.test(s.kind)) for (let i = 0; i < s.count; i++) look(s.data[i * 8]!, s.data[i * 8 + 2]!, s.kind);
  for (const p of st.props) if (!/^(sailer|trawler|fisher|rowboat|upturned)/.test(p.type)) for (let i = 0; i < Math.max(3, p.path?.length ?? 0); i += 3) look(p.path?.[i] ?? p.x, p.path?.[i + 2] ?? p.z, p.type); expect(wet.slice(0, 12)).toEqual([]);
  // the co-driver says "don't cut" only where somebody could: not where a wall runs along the inside of the bend
  const r = st.road, idle: string[] = []; for (const n of st.notes) if (n.mods.includes('dontcut')) { const side = n.dir === 'L' ? -1 : 1; let walls = 0; for (let s = n.apex - 12; s <= n.apex + 12; s += 3) { const i = Math.round(s - r.s0), d = side * ((side < 0 ? r.halfL[i]! : r.halfR[i]!) + 1), x = r.x[i]! + Math.cos(r.psi[i]!) * d, z = r.z[i]! - Math.sin(r.psi[i]!) * d; for (let q = 0; q < seg.length; q += 7) if (seg[q + 6] === Hit.Wall && Math.hypot((seg[q]! + seg[q + 2]!) / 2 - x, (seg[q + 1]! + seg[q + 3]!) / 2 - z) < 2) { walls++; break; } } if (walls > 5) idle.push(`${n.text} at ${n.apex.toFixed(0)}`); }
  expect(idle).toEqual([]);
}, 180000);

/** every opening in the walls with every other one up to half a kilometre on: straight across the grass at 110 km/h, 0.4 s lost getting out and in, against one of the quickest cars on the road */
test('nobody wins time outside the walls', async () => {
  const st = await generateStage(stageById('island-1')!), r = st.road, g = createGround(st), hit = {} as GroundHit, seg = st.colliders.segments, fit = { tyres: 'road', springs: 1, gears: 1, engine: 0 } as const, as = tuningFor('dorata', fit), tuning = { ...as, driver: { ...as.driver, sprint: 60 } };
  const v = createVehicle(st, g, 'dorata', tuning), bot = createBot(st, 1, 'dorata', tuning), when: number[] = []; v.setAutoGears(true); v.place(0); for (let t = 0; v.state.s < LAP && t < 900; t += 1 / 120) { v.step(1 / 120, bot.control(v.state, 1 / 120), []); while (when.length <= v.state.s) when.push(t); } expect(when.length).toBeGreaterThan(LAP - 5);
  const cells = new Map<string, number[]>(); for (let i = 0; i < seg.length; i += 7) for (let a = Math.floor((Math.min(seg[i]!, seg[i + 2]!) - 2) / 10); a <= Math.floor((Math.max(seg[i]!, seg[i + 2]!) + 2) / 10); a++) for (let b = Math.floor((Math.min(seg[i + 1]!, seg[i + 3]!) - 2) / 10); b <= Math.floor((Math.max(seg[i + 1]!, seg[i + 3]!) + 2) / 10); b++) { const k = a + ',' + b; (cells.get(k) ?? cells.set(k, []).get(k)!).push(i); }
  const blocked = (x: number, z: number) => (cells.get(Math.floor(x / 10) + ',' + Math.floor(z / 10)) ?? []).some(i => { const dx = seg[i + 2]! - seg[i]!, dz = seg[i + 3]! - seg[i + 1]!, t = Math.max(0, Math.min(1, ((x - seg[i]!) * dx + (z - seg[i + 1]!) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - seg[i]! - t * dx, z - seg[i + 1]! - t * dz) < seg[i + 4]! + 0.9; });
  const beside = (s: number, side: number, e: number) => { const i = Math.round(s - r.s0), d = side * ((side < 0 ? r.halfL[i]! : r.halfR[i]!) + e); return [r.x[i]! + Math.cos(r.psi[i]!) * d, r.z[i]! - Math.sin(r.psi[i]!) * d] as const; }, won: string[] = []; let gaps = 0;
  for (const side of [-1, 1]) {
    const open: number[] = []; for (let s = 0; s < LAP - 4; s += 2) { let ok = true; for (let e = 0; e <= 3.4 && ok; e += 0.4) ok = !blocked(...beside(s, side, e)); if (ok) open.push(s); } gaps += open.length;
    for (const a of open) for (const b of open) { if (b - a < 24 || b - a > 500) continue; const A = beside(a, side, 1.5), B = beside(b, side, 1.5), far = Math.hypot(A[0] - B[0], A[1] - B[1]), gain = when[b]! - when[a]! - far / 30.5 - 0.4; if (gain < 0.3) continue;
      let ok = true; for (let q = 0; q <= far && ok; q += 1.2) { const x = A[0] + ((B[0] - A[0]) * q) / far, z = A[1] + ((B[1] - A[1]) * q) / far; g.sample(x, z, hit); ok = !blocked(x, z) && hit.surface !== Surface.Water && hit.ny >= 0.8; } if (ok) won.push(`${a} to ${b}: ${gain.toFixed(1)} s`); }
  }
  expect(gaps).toBeGreaterThan(100); expect(won.slice(0, 8)).toEqual([]);
}, 180000);
