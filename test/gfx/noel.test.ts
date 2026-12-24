import { beforeAll, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { Surface, type GroundHit, type StageData } from '../../src/contracts.ts';
import { parseGLB } from '../../src/gfx/glb.ts';
import { hang } from '../../src/gfx/noel/lights.ts';
import { SORTS } from '../../src/gfx/noel/things.ts';
import { createGround, generateStage, randomStage, stageById } from '../../src/stage/index.ts';

let stages: StageData[] = []; const night = (st: StageData) => st.spec.look === 'noel_night'; const read = (f: string) => readFileSync(new URL('../../assets/' + f, import.meta.url)), of = (st: StageData, type: string) => st.props.filter(p => p.type === type);
beforeAll(async () => { stages = await Promise.all([stageById('noel-1')!, stageById('noel-2')!, randomStage('holly', 'noel', 2600, 0.5)].map(s => generateStage(s))); }, 60000);

test('every tree with lights is a tree that stands there', () => {
  const strings = JSON.parse(read('noel/strings.json').toString()) as Record<string, { bulbs: number[] }>;
  for (const st of stages) {
    const trees = new Set(st.scatter.filter(g => strings[g.kind]).flatMap(g => Array.from({ length: g.count }, (_, i) => `${Math.round(g.data[i * 8] * 4)},${Math.round(g.data[i * 8 + 2] * 4)}`)));
    const lit = of(st, 'lit'); expect(lit.length).toBeGreaterThan(40); expect(lit.filter(p => !trees.has(`${Math.round(p.x * 4)},${Math.round(p.z * 4)}`))).toEqual([]);
  }
});

test('whatever is put down has a model, in three sizes', () => {
  const b = read('props/noel.glb'), names = new Set(parseGLB(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer).map(n => n.name));
  for (const m of ['santa', 'baubles', 'deer', 'hat0', 'hat1', 'hat2']) for (const l of [0, 1, 2]) expect(names.has(`${m}/${l}`)).toBe(true); expect(names.has('chunk0/0') && names.has('chunk1/0')).toBe(true);
  for (const st of stages) for (const p of st.props) { const k = SORTS[p.type]; if (k) for (const l of [0, 1, 2]) expect(names.has(`${k.model(p)}/${l}`)).toBe(true); }
});

test('the village is there, with its tree, its people and its lights over the street', () => {
  for (const st of stages) {
    expect(of(st, 'sleigh').filter(p => p.n).length).toBe(1); // he is only in one place at a time
    for (const [type, least] of [['house', 7], ['star', 1], ['stall', 1], ['garland', 6], ['lantern', 20], ['snowman', 10], ['gift', 10], ...(night(st) ? [] : [['church', 1], ['cane', 30], ['reindeer', 4]] as const)] as const) expect([type, of(st, type).length >= least]).toEqual([type, true]);
    const r = st.road; for (const g of of(st, 'garland')) { const i = Math.round(g.s - r.s0), low = Math.min(...hang(g.path!, 0.5).map(p => p[1])); expect(low - r.y[i]).toBeGreaterThan(3.2); }
    expect(st.props.length).toBeLessThan(900);
  }
});

test('the sleigh in the sky stays over the trees and leaves no gap', () => {
  for (const st of stages) for (const c of of(st, 'crossing')) { const p = c.path!; for (let i = 3; i < p.length; i += 3) { const d = Math.hypot(p[i] - p[i - 3], p[i + 2] - p[i - 1]); expect(d).toBeLessThan(24); expect(d).toBeGreaterThan(2); } for (let i = 0; i < p.length; i += 3) expect(p[i + 1] - c.y).toBeGreaterThan(8); }
});

test('the quiet night has its lake with lanterns on the ice, its stag and its chapel, and always a lantern in sight', () => {
  const st = stages[1], ground = createGround(st), hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: Surface.Snow, wet: 0, s: 0, d: 0 }, on = (p: { x: number; z: number }) => ground.sample(p.x, p.z, hit).surface === Surface.Ice; expect(night(st)).toBe(true);
  expect(of(st, 'chapel').length).toBe(1); expect(of(st, 'stag').length).toBe(1); expect(of(st, 'hind').length).toBeGreaterThan(1); expect(of(st, 'lantern').filter(on).length).toBeGreaterThan(11); expect(of(st, 'lit').filter(on).length).toBeGreaterThan(0); expect(of(st, 'lit').every(p => !p.n)).toBe(true);
  const at = [...of(st, 'lantern'), ...of(st, 'lit')].map(p => p.s).sort((a, b) => a - b); let gap = 0; for (let i = 1; i < at.length; i++) gap = Math.max(gap, at[i] - at[i - 1]); expect(gap).toBeLessThan(60);
});
