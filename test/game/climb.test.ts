import { expect, test } from 'bun:test';
import { CameraRig, DRIVE_CAMERAS, newCamera } from '../../src/game/camera.ts';
import { HILLS, solo } from '../../src/shared/climb.ts';
import { HillBike } from '../../src/sim/climb.ts';
import { createGround, generateStage } from '../../src/stage/index.ts';

test('one saddle, two wheels', () => {
  expect(solo('conker')).toBe(true); expect(solo('puddle')).toBe(true);
  expect(solo('vesper')).toBe(false); expect(solo('piggyback')).toBe(false);
  expect(solo('toString')).toBe(false);
});

test('see the crest from the start and look up the bank from every seat', async () => {
  for (const hill of HILLS) {
    const stage = await generateStage(hill), ground = createGround(stage);
    const bike = new HillBike(stage, ground, 'conker'), camera = newCamera(), rig = new CameraRig(stage, ground, camera);
    rig.setCar(bike.id);
    const look = (s: number, mode: typeof DRIVE_CAMERAS[number]) => {
      bike.place(s); rig.cut(); rig.update(bike.state, mode, false, 0, 1 / 60);
      const [x, y, z] = camera.pos;
      expect(y).toBeGreaterThan(ground.height(x, z) + .1);
      return -Math.asin(camera.back[1]);
    };
    const up = look(0, 'chase');
    expect(up).toBeGreaterThan(.12);
    expect(up + camera.fov / 2).toBeGreaterThan(Math.atan2(hill.rise, hill.length));
    for (const view of DRIVE_CAMERAS) expect(look(.65 * hill.length, view), view).toBeGreaterThan(.35);
  }
});
