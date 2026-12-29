import { expect, test } from 'bun:test';
import { CameraRig, newCamera } from '../../src/game/camera.ts';
import { DUNE_GATES, spine } from '../../src/shared/ascent.ts';
import { CLIMBERS, HILLS } from '../../src/shared/climb.ts';
import { HillBike } from '../../src/sim/climb.ts';
import { createGround, generateStage } from '../../src/stage/index.ts';
import { trial } from '../../tools/climb.ts';

test('see each crossing from the start and at least a second and a half before the front tyre gets there', async () => {
  const hill = HILLS[0], stage = await generateStage(hill), ground = createGround(stage);
  const visible = (c: ReturnType<typeof newCamera>, x: number, s: number) => {
    const [u, v, w] = c.pos, dx = x - u, dy = ground.height(x, -s) + 2 - v, dz = -s - w;
    const dot = (d: number[]) => d[0] * dx + d[1] * dy + d[2] * dz;
    const span = -dot(c.back) * Math.tan(.5 * c.fov);
    if (Math.abs(dot(c.up)) > span * .96 || Math.abs(dot(c.right)) > span * 1.6) return false;
    for (let i = 1; i < 100; i++) {
      const f = i / 100;
      if (v + f * dy <= ground.height(u + f * dx, w + f * dz)) return false;
    }
    return true;
  };
  for (const id of CLIMBERS) {
    const bike = new HillBike(stage, ground, id), camera = newCamera(), rig = new CameraRig(stage, ground, camera);
    rig.setCar(id); rig.update(bike.state, 'chase', false, 0, 1 / 20);
    const gate = structuredClone(camera), views = [gate];
    let next = 0;
    trial(bike, 'exact', 'medium', 0, 0, () => {
      const c = bike.state;
      rig.update(c, 'chase', false, 0, 1 / 20);
      views.push(structuredClone(camera));
      if (next >= DUNE_GATES.length || -c.wheels[0].pz < DUNE_GATES[next][0]) return;
      const [s, width] = DUNE_GATES[next++], lane = Math.round((c.d - spine(s)) / (.27 * s));
      for (const side of [-1, 1]) {
        const x = spine(s, lane) + side * width;
        expect(visible(gate, x, s), id + ' at the gate').toBeTrue();
        expect(visible(views.at(-32)!, x, s), id + ' approaching ' + s).toBeTrue();
      }
    });
    expect(next, id).toBe(DUNE_GATES.length);
  }
});
