import { expect, test } from 'bun:test';
import { createGround, generateStage, stageById } from '../../src/stage/index.ts';

test('the villages keep their flags when the start and finish change ends on the island', async () => {
  const stage = await generateStage(stageById('island-1-back')!);
  const flags = stage.grazing!.props.filter(p => p.type === 'flags'), turned = stage.props.filter(p => p.type === 'flags');
  expect(flags.filter(p => p.n === 3)).toHaveLength(4); expect(flags.some(p => p.n === 1)).toBeTrue();
  for (const [i, p] of flags.entries()) {
    const q = turned[i]!;
    if (p.n === 3) expect(q.s).toBeCloseTo(p.s < 0 ? stage.road.length - 12 : -8);
    else expect(q).toEqual({ ...p, s: stage.road.length - p.s, d: -p.d });
  }
}, 120000);

for (const id of ['coast-1-back', 'coast-2-back']) test(id + ' has a clear view of the whale when it leaps', async () => {
  const stage = await generateStage(stageById(id)!), r = stage.road, ground = createGround(stage), whales = stage.props.filter(p => p.type === 'whale');
  for (const p of whales) {
    const i = Math.round(p.s + 40 - r.s0), x = r.x[i]!, y = r.y[i]! + 1.4, z = r.z[i]!, dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
    expect(d).toBeLessThanOrEqual(270);
    expect(-(dx * Math.sin(r.psi[i]!) + dz * Math.cos(r.psi[i]!)) / d).toBeGreaterThan(.8);
    for (let n = 1; n < 24; n++) { const t = n / 24; expect(ground.height(x + dx * t, z + dz * t)).toBeLessThanOrEqual(y + (p.y + 1.5 - y) * t - .2); }
  }
  expect(whales.length).toBeGreaterThan(0);
}, 60000);
