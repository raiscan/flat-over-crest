import { expect, test } from 'bun:test';
import { Surface, type GroundHit } from '../../src/contracts.ts';
import { settle } from '../../src/gfx/animals/place.ts';
import { layOut } from '../../src/gfx/props/layout.ts';
import { HILLS } from '../../src/shared/climb.ts';
import { createGround, generateStage } from '../../src/stage/index.ts';

const hill = HILLS.find(h => h.hill === 'cheese')!, stage = await generateStage(hill), ground = createGround(stage);

test('five ways up from a flat green to one brow, with a gully and a rib', () => {
  for (const x of [-11, -6, 0, 6, 11]) {
    expect(ground.height(x, 12)).toBe(0);
    expect(ground.height(x, -24)).toBe(0);
    expect(ground.height(x, -hill.length)).toBeCloseTo(hill.rise, 4);
    expect(ground.height(x, -hill.length - 8)).toBeCloseTo(hill.rise, 4);
  }
  const rib = ground.height(6, -58), hollow = ground.height(-6, -58);
  expect(rib - hollow).toBeGreaterThan(2);
  expect(ground.height(-11, -65) - .5 * (ground.height(-11, -63) + ground.height(-11, -67))).toBeGreaterThan(.34);
});

test('the five lines are grass all the way up, even in the wet hollows', () => {
  const sample: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, s: 0, d: 0, surface: Surface.Grass, wet: 0 };
  const patches = new Set<number>();
  for (let x = -15; x <= 15; x += .5) for (let s = 0; s <= hill.length; s++) {
    patches.add(ground.sample(x, -s, sample).surface);
  }
  expect([...patches]).toEqual([Surface.Grass]);
  expect(ground.sample(-6, -60, sample).wet).toBeGreaterThan(ground.sample(6, -60, sample).wet);
});

test('leave the whole width clear down to the catchers', () => {
  const team = stage.props.filter(p => p.type === 'catcher');
  expect(team.length).toBeGreaterThan(12);
  expect(team.every(p => p.z > 12)).toBeTrue();
  for (const p of stage.props) {
    if (p.type === 'bunting') {
      expect(Math.abs(p.x) + p.n! / 2).toBeGreaterThan(hill.width);
    } else if (p.type === 'flags' || p.type === 'cow' || p.type === 'crowd' || p.type === 'tape') {
      expect(Math.abs(p.x)).toBeGreaterThan(hill.width);
    }
  }
});

test('there is a grazing cow outside the course and no furniture in her place', () => {
  const cow = stage.props.find(p => p.type === 'cow')!;
  expect(Math.abs(cow.x)).toBeGreaterThan(hill.width);
  expect(layOut(stage, ground).props.some(p => p.model === 'cow')).toBeFalse();
  expect(settle(stage, ground).animals.some(a => a.kind.name === 'cow' && a.x === cow.x && a.z === cow.z)).toBeTrue();
});
