import { expect, test } from 'bun:test';
import type { GroundHit, VehicleState } from '../../src/contracts.ts';
import { updateSpectator } from '../../src/gfx/props/crowd.ts';
import { layOut } from '../../src/gfx/props/layout.ts';
import { Jostle } from '../../src/gfx/props/room.ts';
import { createGround } from '../../src/stage/ground.ts';
import { generateStage, stageById } from '../../src/stage/index.ts';

test('people wait on both sides behind the finish and some at the start, and nothing grows among them', async () => {
  const stage = await generateStage(stageById('glen-1')!), L = stage.road.length, crowds = stage.props.filter(p => p.type === 'crowd'), behind = crowds.filter(p => p.s > L + 8);
  expect(behind.some(p => p.d < 0)).toBeTrue(); expect(behind.some(p => p.d > 0)).toBeTrue(); expect(crowds.some(p => p.s > 8 && p.s < 40)).toBeTrue();
  for (const p of [...behind, ...crowds.filter(q => q.s < 40)]) for (let i = 0; i < p.path!.length; i += 3) {
    const x = p.path![i]!, z = p.path![i + 2]!, near = (a: ArrayLike<number>, step: number, k: number, r: number) => { for (let q = 0; q < a.length; q += step) if ((a[q]! - x) ** 2 + (a[q + k]! - z) ** 2 < r * r) return true; return false; };
    for (const g of stage.scatter) expect(near(g.data, 8, 2, 1.6)).toBeFalse(); expect(near(stage.colliders.circles, 5, 1, 1.6)).toBeFalse();
  }
}, 60000);

test('no car drives anybody in among the people on the steps before the finish of the Mud City', async () => {
  const stage = await generateStage(stageById('medina-1')!), ground = createGround(stage), r = stage.road, hit = {} as GroundHit;
  for (const [aside, hz] of [[-3.5, 60], [-2, 60], [-4.6, 30], [4, 30]] as const) {
    const { people } = layOut(stage, ground), jostle = new Jostle(people), along = (x: number, z: number) => ground.sample(x, z, hit).s;
    const near = people.filter(p => (p.homeX - r.x[3100]!) ** 2 + (p.homeZ - r.z[3100]!) ** 2 < 130 ** 2), up = near.filter(p => p.floor !== undefined && along(p.homeX, p.homeZ) > 3130), down = near.filter(p => p.floor === undefined);
    const car = { pos: [0, 0, 0], vel: [0, 0, 0] } as unknown as VehicleState, at = (s: number) => { const i = Math.floor(s), f = s - i, on = (a: ArrayLike<number>) => a[i]! * (1 - f) + a[i + 1]! * f; return [on(r.x) + aside * Math.cos(r.psi[i]!), on(r.z) - aside * Math.sin(r.psi[i]!)]; };
    let s = 2940 - r.s0, ran = 0, far = 0; [car.pos[0], car.pos[2]] = at(s) as [number, number];
    for (const end = 3150 - r.s0; s < end;) {
      s += 31 / hz; const [x, z] = at(s) as [number, number]; car.vel[0] = (x - car.pos[0]) * hz; car.vel[2] = (z - car.pos[2]) * hz; car.pos[0] = x; car.pos[2] = z;
      for (const p of near) updateSpectator(p, ground, 1 / hz, car);
      jostle.step(ground);
      for (const p of down) if (p.escaping) { ran++; far = Math.max(far, along(p.x, p.z)); }
    }
    expect(up.length).toBeGreaterThan(100); expect(down.length).toBeGreaterThan(200); if (aside < 0) expect(ran).toBeGreaterThan(100);
    expect(far).toBeLessThan(3129); expect(up.filter(p => p.x !== p.homeX || p.y !== p.floor || p.z !== p.homeZ)).toEqual([]);
  }
}, 60000);
