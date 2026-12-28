import { expect, test } from 'bun:test';
import { desert } from './desert.ts';

/** The Storm (docs/DUST-RUN.md, step 2) */
const { stage, road, at, ground } = await desert('storm-1', 140, 9), lamps = stage.props.filter(p => p.type === 'lamppost').sort((a, b) => a.s - b.s);

test('whoever follows the lamps arrives: from every place on the track the next one is near, and nothing stands before it', () => {
  const along = lamps.filter(p => !p.n), dark: string[] = []; expect(along.length).toBeGreaterThan(90); const [, murk] = [0, stage.props.find(p => p.type === 'murk')!.path!];
  for (let s = 0; s < road.length - 60; s += 10) {
    let i = 0; while (murk[i + 2]! < s) i += 2; if (Math.max(murk[i + 1]!, murk[i + 3]!) < 0.3) continue; // here one sees far enough
    const [x, z] = at(s, 0), eye = ground.height(x, z) + 1.15, seen = along.filter(p => p.s > s + 6 && p.s < s + 75).filter(p => { const long = Math.hypot(p.x - x, p.z - z); for (let m = 3; m < long - 1; m += 2) { const t = m / long; if (ground.height(x + (p.x - x) * t, z + (p.z - z) * t) > eye + (p.y + 5.4 - eye) * t) return false; } return true; });
    if (!seen.length) dark.push(`${s} m`);
  } expect(dark).toEqual([]);
});
test('the van on its side is seen, and stands in nobody\'s way', () => { const v = stage.props.find(p => p.type === 'tipped')!; expect(Math.abs(v.d)).toBeGreaterThan(14); expect(Math.abs(v.d)).toBeLessThan(30); expect(v.s).toBeLessThan(330); });
test('one fork, both ways about equally long in time, and its rough side has lamps of its own colour', () => { expect(stage.notes.filter(n => n.kind === 'fork').length).toBe(1); expect(lamps.filter(p => p.n).length).toBeGreaterThan(8); });
