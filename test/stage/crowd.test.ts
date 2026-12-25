import { expect, test } from 'bun:test';
import { generateStage, stageById } from '../../src/stage/index.ts';

test('people wait on both sides behind the finish and some at the start, and nothing grows among them', async () => {
  const stage = await generateStage(stageById('glen-1')!), L = stage.road.length, crowds = stage.props.filter(p => p.type === 'crowd'), behind = crowds.filter(p => p.s > L + 8);
  expect(behind.some(p => p.d < 0)).toBeTrue(); expect(behind.some(p => p.d > 0)).toBeTrue(); expect(crowds.some(p => p.s > 8 && p.s < 40)).toBeTrue();
  for (const p of [...behind, ...crowds.filter(q => q.s < 40)]) for (let i = 0; i < p.path!.length; i += 3) {
    const x = p.path![i]!, z = p.path![i + 2]!, near = (a: ArrayLike<number>, step: number, k: number, r: number) => { for (let q = 0; q < a.length; q += step) if ((a[q]! - x) ** 2 + (a[q + k]! - z) ** 2 < r * r) return true; return false; };
    for (const g of stage.scatter) expect(near(g.data, 8, 2, 1.6)).toBeFalse(); expect(near(stage.colliders.circles, 5, 1, 1.6)).toBeFalse();
  }
}, 60000);
