import { expect, test } from 'bun:test';
import { CameraRig, newCamera } from '../../src/game/camera.ts';
import { DUNE_GATES, GAP, SILL, SLAB_GATES, spine, STEP_BOARDS } from '../../src/shared/ascent.ts';
import { CLIMBERS, HILLS, room, shelf } from '../../src/shared/climb.ts';
import { HillBike } from '../../src/sim/climb.ts';
import { createGround, generateStage } from '../../src/stage/index.ts';
import { trial } from '../../tools/climb.ts';

for (const hill of HILLS) test(hill.name + ' shows each crossing at the gate and a second and a half before the front tyre reaches it', async () => {
  const stage = await generateStage(hill), ground = createGround(stage);
  const visible = (c: ReturnType<typeof newCamera>, x: number, s: number, height: number) => {
    const [u, v, w] = c.pos, dx = x - u, dy = ground.height(x, -s) + height - v, dz = -s - w;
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
    const gate = structuredClone(camera), views = [gate], sand = hill.hill === 'sand';
    const marks = sand ? DUNE_GATES.map(([s, w]) => [s, 0, w]) : hill.hill === 'rock' ?
      SLAB_GATES.map(s => [s, shelf(s), room(s) - .12]) : hill.hill === 'cheese' ? [[SILL - 1.4, 0, 4.8]] : [GAP[0], STEP_BOARDS, GAP[1], GAP[2]];
    let next = 0;
    trial(bike, 'exact', 'medium', 0, 0, () => {
      const c = bike.state;
      rig.update(c, 'chase', false, 0, 1 / 20);
      views.push(structuredClone(camera));
      if (next >= marks.length || -c.wheels[0].pz < marks[next][0]) return;
      const [s, at, width] = marks[next++], middle = sand ? spine(s, Math.round((c.d - spine(s)) / (.27 * s))) : at;
      const height = hill.hill === 'grass' && s !== STEP_BOARDS[0] ? 2.7 : hill.hill === 'rock' && s !== SLAB_GATES[1] ? 2.55 : 2;
      for (const side of [-1, 1]) {
        const x = middle + side * width;
        expect(visible(gate, x, s, height), id + ' at the gate').toBeTrue();
        expect(visible(views.at(-32)!, x, s, height), id + ' approaching ' + s).toBeTrue();
      }
    });
    expect(next, id).toBe(marks.length);
  }
});
