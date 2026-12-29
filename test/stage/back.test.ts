import { expect, test } from 'bun:test';
import { Hit, type GroundHit } from '../../src/contracts.ts';
import { createGround, generateStage, otherWay, stageById, STAGES, VOICE_CLIPS } from '../../src/stage/index.ts';
import { findBends } from '../../src/stage/notes.ts';
import { referenceTime } from '../../src/sim/index.ts';

for (const id of ['glen-1', 'col-1']) test(id + ' from the other end', async () => {
  const spec = otherWay(stageById(id)!);
  expect(stageById(spec.id)).toEqual(spec);
  expect(STAGES).not.toContainEqual(spec);
  const stage = await generateStage(spec), r = stage.road, L = r.length, ground = createGround(stage), old = stage.grazing!.road;
  expect(r.s0 + r.count - 1).toBeCloseTo(L - old.s0, 6);
  for (let i = 0; i < r.count; i += 7) {
    const j = r.count - 1 - i;
    expect([r.x[i], r.y[i], r.z[i], r.halfL[i], r.halfR[i], r.surface[i]]).toEqual([old.x[j], old.y[j], old.z[j], old.halfR[j], old.halfL[j], old.surface[j]]);
    expect([r.bank[i], r.grade[i], r.k[i]]).toEqual([-old.bank[j]!, -old.grade[j]!, -old.k[j]!]);
    expect(r.psi[i]! - old.psi[j]!).toBeCloseTo(Math.PI, 5);
    if (i + r.s0 < 2 || i + r.s0 > L - 2) continue;
    const h = ground.sample(r.x[i]! + Math.cos(r.psi[i]!), r.z[i]! - Math.sin(r.psi[i]!), {} as GroundHit);
    expect(h.s).toBeCloseTo(i + r.s0, 1); expect(h.d).toBeCloseTo(1, 1);
  }
  const arch = (type: string) => stage.props.find(p => p.type === type)!;
  expect(arch('start').s).toBe(0); expect(arch('finish').s).toBe(L);
  expect(stage.splits).toEqual(stage.splits.slice().sort((a, b) => a - b));
  expect(stage.notes.at(-1)?.s).toBe(L);
  for (const note of stage.notes) for (const key of note.voice) expect(VOICE_CLIPS).toContain(key);
  const bends = findBends(old).filter(b => b.grade === 0);
  if (id === 'col-1') expect(bends.length).toBeGreaterThan(0);
  for (const b of bends) expect(stage.notes.some(n => n.grade === 0 && Math.abs(n.apex - L + b.apex) < 2 && n.dir === (b.dir > 0 ? 'R' : 'L'))).toBeTrue();
  const c = stage.colliders.circles;
  for (const p of stage.props.filter(p => p.type.startsWith('arrow'))) {
    const i = Math.round(p.s - r.s0);
    expect(Math.cos(p.yaw - r.psi[i]!)).toBeLessThan(-.9);
    expect(p.type).toBe(p.d > 0 ? 'arrow_L' : 'arrow_R');
    expect(c.some((x, j) => j % 5 === 0 && c[j + 4] === Hit.Post && x === Math.fround(p.x) && c[j + 1] === Math.fround(p.z))).toBeTrue();
  }
  expect(referenceTime(stage, ground, .8)).toBeFinite();
}, 60000);
