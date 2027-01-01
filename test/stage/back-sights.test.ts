import { expect, test } from 'bun:test';
import { parseGLB } from '../../src/gfx/glb.ts';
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

// Take the corners from the models themselves, including the cottage's shed and the shop awning.
const fronts = new Map<string, number[][]>();
for (const file of ['homes-coast', 'coast']) {
  for (const model of parseGLB(await Bun.file(`assets/props/${file}.glb`).arrayBuffer())) {
    if (!/^(cabin|quayhouse\d|cottage\d)\/0$/.test(model.name)) continue;
    let l = Infinity, r = -Infinity, f = Infinity, b = -Infinity;
    for (const { position: v } of model.parts) for (let i = 0; i < v.length; i += 3) {
      l = Math.min(l, v[i]); r = Math.max(r, v[i]); f = Math.min(f, v[i + 2]); b = Math.max(b, v[i + 2]);
    }
    fronts.set(model.name.slice(0, -2), [[l, f], [r, f], [r, b], [l, b]]);
  }
}

for (const id of ['coast-1-back', 'coast-2-back']) test(id + ' keeps the harbour houses apart and the whale in sight', async () => {
  const stage = await generateStage(stageById(id)!), r = stage.road, ground = createGround(stage), whales = stage.props.filter(p => p.type === 'whale');
  const houses = stage.props.filter(p => fronts.has(p.type)).map(p => {
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    const corners = fronts.get(p.type)!.map(([x, z]) => [p.x + c * x + s * z, p.z - s * x + c * z]);
    return { name: p.type + ' at ' + p.s, corners, axes: [[c, -s], [s, c]] };
  });
  expect(houses.filter(h => h.name.startsWith('quayhouse')).length).toBeGreaterThanOrEqual(4);
  for (const [i, a] of houses.entries()) for (const b of houses.slice(i + 1)) {
    const separate = [...a.axes, ...b.axes].some(([u, v]) => {
      const project = ([x, z]: number[]) => u * x + v * z;
      const first = a.corners.map(project), second = b.corners.map(project);
      return Math.min(...first) > Math.max(...second) || Math.min(...second) > Math.max(...first);
    });
    expect(separate, a.name + ' and ' + b.name).toBeTrue();
  }
  for (const p of whales) {
    const i = Math.round(p.s + 40 - r.s0), x = r.x[i]!, y = r.y[i]! + 1.4, z = r.z[i]!, dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
    expect(d).toBeLessThanOrEqual(270);
    expect(-(dx * Math.sin(r.psi[i]!) + dz * Math.cos(r.psi[i]!)) / d).toBeGreaterThan(.8);
    for (let n = 1; n < 24; n++) { const t = n / 24; expect(ground.height(x + dx * t, z + dz * t)).toBeLessThanOrEqual(y + (p.y + 1.5 - y) * t - .2); }
  }
  expect(whales.length).toBeGreaterThan(0);
}, 60000);
