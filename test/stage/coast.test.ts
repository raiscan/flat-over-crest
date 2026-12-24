import { expect, test } from 'bun:test';
import { Surface, type GroundHit, type RoadData, type StageSpec, type VehicleState } from '../../src/contracts.ts';
import { Rescue } from '../../src/game/rescue.ts';
import { traceSwell, Waters } from '../../src/gfx/sea/shore.ts';
import { coastOf, seaside } from '../../src/stage/coast.ts';
import { stageById } from '../../src/stage/index.ts';

/** the two roads of the coast and a few seeds, without building a stage: only the line where the land ends */
const specs: StageSpec[] = [stageById('coast-1')!, stageById('coast-2')!, ...[3, 12, 29].map(i => ({ id: `seed-coast-${i}`, name: 'Seed', place: 'coast' as const, look: 'coast_sun' as const, seed: 1000 + i * 7919, length: 2000 + ((i * 613) % 2500), difficulty: 0.5 }))];
/** the smooth land before it is cut off, much as the generator makes it */
const hill = (c: ReturnType<typeof coastOf>, x: number, z: number) => c.lift(x, z) + 6;

test('only the coast has a sea', () => { expect(seaside(stageById('glen-1')!)).toBeNull(); expect(seaside(specs[0])).not.toBeNull(); });

test('the same stage has the same shore, whoever asks for it and in whatever order', () => {
  for (const spec of specs) {
    const a = coastOf(spec), b = coastOf({ ...spec }); expect(a).not.toBe(b);
    const spots = Array.from({ length: 400 }, (_, i) => [Math.sin(i * 12.9) * 2400, Math.sin(i * 78.2 + 1) * 2400]), one = spots.map(([x, z]) => a.edge(x, z)), two = [...spots].reverse().map(([x, z]) => b.edge(x, z)).reverse(); expect(two).toEqual(one);
  }
});

test('the land behind the shore stays as it is, the sea is deep, and nothing jumps between', () => {
  for (const spec of specs) {
    const c = coastOf(spec); let worst = 0, where = '';
    for (let u = -0.45 * spec.length; u < 0.45 * spec.length; u += 83) {
      let last = NaN, lastH = 0; for (let w = 260; w > -640; w -= 0.25) {
        const p = c.place(u, w), h = hill(c, p.x, p.z), y = c.cut(p.x, p.z, h), e = c.inland; if (!Number.isFinite(y)) throw new Error(`${spec.id}: no height at ${u}, ${w}`);
        if (e > 170 && y !== h) throw new Error(`${spec.id}: the hill was changed ${e} m from the sea`); if (e < -330 && y > c.level - 9) throw new Error(`${spec.id}: shallow far out, ${y} m at ${u}, ${w}`);
        const step = Math.abs(y - last) - Math.abs(h - lastH); if (step > worst) { worst = step; where = `${spec.id} u ${u.toFixed(0)} w ${w} edge ${e.toFixed(1)} height ${last.toFixed(1)} -> ${y.toFixed(1)}`; } last = y; lastH = h;
      }
    }
    if (worst > 6) throw new Error(`a wall of ${worst.toFixed(1)} m within a hand's breadth: ${where}`);
  }
});

test('the lighthouse stands on high land and the harbour lies on sand', () => { for (const spec of specs) { const c = coastOf(spec); expect(c.edge(c.light.x, c.light.z)).toBeGreaterThan(12); expect(c.lift(c.light.x, c.light.z)).toBeGreaterThan(25); expect(c.harbour.sand).toBe(1); expect(c.harbour.high).toBeLessThan(0.35); } });

test('a beach begins below its road: the hill above the road stays whole', () => {
  for (const spec of specs) {
    const c = coastOf({ ...spec }), n = 1600, x = new Float32Array(n), z = new Float32Array(n), at: number[] = [], s = [0, 0, 0];
    for (let i = 0; i < n; i++) { const u = i * 0.5 - 400; let w = c.shore(u, s)[0]; for (let k = 0; k < 40; k++) { const p = c.place(u, w); w += (34 - c.rough(p.x, p.z)) * 0.5; } const p = c.place(u, w); x[i] = p.x; z[i] = p.z; at.push(w); } // a road 34 m from the water all the way
    const before = c.cut(x[800], z[800], 30); c.follow({ count: n, x, z } as unknown as RoadData); let sand = 0;
    for (let i = 60; i < n - 60; i += 7) for (const [out, whole] of [[3, true], [12, true], [40, true], [90, true], [-40, false]] as const) { const p = c.place(i * 0.5 - 400, at[i] + out), y = c.cut(p.x, p.z, 30); if (whole && c.inland > 17 && y !== 30) throw new Error(`${spec.id}: ${out} m above the road the hill was cut from 30 to ${y}, before ${before}`); if (!whole && c.sand > 0.5) sand++; }
    if (c.turns.some(t => t.sand === 1 && Math.abs(t.u) < 250)) expect(sand).toBeGreaterThan(5);
  }
});

test('water is drawn wherever there is sea', () => {
  for (const spec of specs.slice(0, 3)) { const c = coastOf(spec), w = new Waters(c); for (let i = 0; i < 6000; i++) { const x = Math.sin(i * 3.7) * 3000, z = Math.sin(i * 9.1 + 2) * 3000; if (c.edge(x, z) > 0) continue; for (const size of [32, 256, 2048]) if (!w.wet(Math.floor(x / size) * size, Math.floor(z / size) * size, size)) throw new Error(`${spec.id}: no water at ${x}, ${z} in squares of ${size} m`); } }
});

test('the swell finds its way to every shore', () => {
  for (const spec of specs.slice(0, 2)) {
    const m = traceSwell(coastOf(spec), 2560, 160, 2 * Math.PI / 105); let sea = 0, calm = 0;
    for (let o = 0; o < m.n * m.n; o++) { const [way, open, off] = m.data.subarray(o * 4); if (!Number.isFinite(way) || off > 0 && Math.abs(way) > 3000) throw new Error(`${spec.id}: the swell arrives ${way} m late, ${off} m from the shore`); expect(open).toBeGreaterThan(0.1); expect(open).toBeLessThanOrEqual(1.001); if (off > 60) { sea++; if (open < 0.5) calm++; } }
    expect(sea).toBeGreaterThan(m.n * m.n * 0.2); expect(calm / sea).toBeLessThan(0.45); // most of the sea is open sea
  }
});

test('whoever comes over the edge is caught in the air, and whoever jumps on the road is left alone', () => {
  const n = 40, f = (v = 0) => new Float32Array(n).fill(v), road = { count: n, s0: 0, x: f(), y: f(30), z: f(), psi: f(), halfL: f(3), halfR: f(3) } as unknown as RoadData, none = { steer: 0, throttle: 1, brake: 0, handbrake: 0, shiftUp: false, shiftDown: false }, dt = 1 / 120;
  const ground = { height: () => 0, sample: (_x: number, _z: number, o: GroundHit) => { o.surface = Surface.DeepWater; return o; }, over: (x: number) => x > 6 };
  const fly = (d: number, y0: number, fall: boolean) => { const car = { pos: [d, y0, 0], vel: [10, 0, 0], s: 10, d, gear: 3, airTime: 0, upsideDown: false } as unknown as VehicleState, r = new Rescue(); for (let t = 0; t < 1.6; t += dt) { car.airTime += dt; if (fall) car.pos[1] = y0 - 4.9 * t * t; const help = r.step(car, none, road, ground, dt); if (help !== 'no') return [t, y0 - car.pos[1]] as const; } return null; };
  const caught = fly(9, 30, true)!; expect(caught[0]).toBeLessThan(1.3); expect(caught[1]).toBeLessThan(8); expect(fly(1, 34, true)).toBeNull(); expect(fly(9, 30, false)?.[0] ?? 9).toBeGreaterThan(1.3); // beside the road and not falling: he may still save himself
});
