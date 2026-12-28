import { expect, test } from 'bun:test';
import { Surface } from '../../src/contracts.ts';
import { VAN } from '../../src/game/passer.ts';
import { desert } from './desert.ts';

/** The Big Nothing (docs/DUST-RUN.md, step 2) */
const { stage, road, at, ground, hit } = await desert('salt-1', 300, 5);

test('nowhere more than ten seconds with nothing to do or to look at', () => {
  const things = [0, road.length, ...stage.notes.map(n => n.s), ...stage.props.filter(p => ['ship', 'passer'].includes(p.type)).map(p => p.s)], { circles } = stage.colliders; // a stone or an island by the way, a bend, a jump, a pole
  for (let i = 0; i < circles.length; i += 5) { if (circles[i + 2]! < 0.1) continue; /* the posts are always there */ let best = 0, near = 1e9; for (let s = 0; s < road.length; s += 5) { const [x, z] = at(s, 0), m = Math.hypot(x - circles[i]!, z - circles[i + 1]!); if (m < near) { near = m; best = s; } } if (near < 160) things.push(best); }
  for (let s = 0; s < road.length; s += 20) for (let d = -100; d <= 100; d += 10) { const [x, z] = at(s, d); if (ground.sample(x, z, hit).surface === Surface.Water) { things.push(s); break; } } // brine
  things.sort((a, b) => a - b); const gaps = things.slice(1).map((s, i) => [things[i]!, s - things[i]!] as const).sort((a, b) => b[1] - a[1]); console.log('longest stretches: ' + gaps.slice(0, 3).map(([s, m]) => `${m.toFixed(0)} m from ${s.toFixed(0)}`).join(', ')); expect(gaps[0]![1]).toBeLessThan(520);
});
test('where the huge van comes past there is room for it beside somebody who keeps to the track', () => {
  const p = stage.props.find(p => p.type === 'passer')!, side = Math.sign(p.d); expect(p).toBeDefined(); const { circles } = stage.colliders; let steepest = 0;
  for (let s = p.s - 280; s < p.s + 1500; s += 2) { const [x, z] = at(s, side * 5.8), [u, w] = at(s + 4, side * 5.8); steepest = Math.max(steepest, Math.abs(ground.height(x, z) - ground.height(u, w)) / 4); for (let i = 0; i < circles.length; i += 5) expect(Math.hypot(circles[i]! - x, circles[i + 1]! - z) - circles[i + 2]!).toBeGreaterThan(VAN.wide + 1); }
  expect(steepest).toBeLessThan(0.12); for (let s = p.s; s < p.s + 1200; s += 10) expect(Math.abs(road.k[Math.round(s - road.s0)]!)).toBeLessThan(1 / 1000);
});
