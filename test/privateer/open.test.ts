import { expect, test } from 'bun:test';
import { readMotor } from '../../src/game/privateer.ts';
import { offered } from '../../src/shared/privateer/specials.ts';
import { FULL } from '../../src/shared/privateer/parts.ts';
import { bench, tuned } from '../../src/sim/workshop.ts';

test('the little three pulls early and keeps its five gears and rear axle as it gets quicker', () => {
  const road = readMotor({ id: 'knucklebone' })!, works = { ...road, parts: FULL };
  for (const car of [road, works]) {
    const { chassis, drive } = tuned(car);
    expect(drive.speeds).toHaveLength(6);
    expect(drive.rearShare).toBe(1);
    expect(drive.boostFull).toBeLessThan(drive.limit / 2);
    expect(chassis.cg).toBeLessThan(.42);
    expect(chassis.mass).toBeLessThan(640);
  }
  expect(offered('knucklebone', 'seam')).toBe(false);
  expect(Math.max(...tuned(road).drive.torque)).toBeWithin(115, 117);
  expect(bench(works).sprint).toBeLessThan(.8 * bench(road).sprint);
});
