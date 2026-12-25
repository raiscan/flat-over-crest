import { expect, test } from 'bun:test';
import { pieces } from '../../src/gfx/things.ts';
import { generateStage, stageById } from '../../src/stage/index.ts';

test('the stone walls of Hanamori follow the hillside: no step where two pieces meet', async () => {
  const stage = await generateStage(stageById('sakura-1')!), walls = stage.props.filter(p => p.type === 'own:bank_wall'), all = pieces(stage).get('bank_wall')!;
  expect(walls.length).toBeGreaterThan(50); for (const p of walls) { expect(p.tall!.length * 3).toBe(p.path!.length); for (const h of p.tall!) expect(h >= 0.6 && h <= 2.35).toBeTrue(); }
  /** the upper edge of a piece at one of its ends */
  const top = (o: (typeof all)[number], x: number) => { const a = x * o.sx, b = 0.24 * o.sz; return [o.x + a * Math.cos(o.yaw) + b * Math.sin(o.yaw), o.y + 1.1 * o.sy + x * o.rise, o.z + b * Math.cos(o.yaw) - a * Math.sin(o.yaw)] as const; };
  let joints = 0; for (let i = 0; i + 1 < all.length; i++) { const a = top(all[i]!, 0.5), b = top(all[i + 1]!, -0.5); if (Math.hypot(a[0] - b[0], a[2] - b[2]) > 0.6) continue; joints++; expect(Math.abs(a[1] - b[1])).toBeLessThan(0.02); }
  expect(joints).toBeGreaterThan(900);
}, 60000);
