/** A car with a crew cannot arrive in two pieces, even when the models beat the clothes. */
import { expect, spyOn, test } from 'bun:test';
import { CAR_SPEC, type SceneFrame } from '../../src/contracts.ts';
import { newCamera } from '../../src/game/camera.ts';
import { vehicleState } from '../../src/game/pose.ts';
import { Car } from '../../src/gfx/car.ts';
import { CarModel } from '../../src/gfx/carmodel.ts';
import { Guest } from '../../src/gfx/guest.ts';
import { Renderer } from '../../src/gfx/renderer.ts';
import * as files from '../../src/shared/files.ts';
import { plugIn, unplug } from './fakecard.ts';

test('a late worker holds back the Piggyback and a visiting Settee until both crews can be drawn', async () => {
  let ended = 0;
  const worker = { terminate() { ended++; } } as unknown as Worker;
  const spawn = spyOn(files, 'spawnWorker').mockImplementation(name => name === 'people' ? worker : null);
  const r = new Renderer(plugIn()), owner = new Car(r), rival = new Guest(r, owner);
  const look = { ...CAR_SPEC.settee.works, number: 21, wrap: 'none' } as const;
  const bring = spyOn(CarModel.prototype as unknown as { bring(): Promise<CarModel> }, 'bring');
  try {
    await owner.choose('vesper'); await owner.ready(true);
    expect(owner.model?.id).toBe('vesper');
    expect(typeof worker.onerror).toBe('function');
    bring.mockClear();
    let garage = false, visitor = false;
    const change = owner.choose('piggyback', 'rory').then(() => { garage = true; });
    const load = rival.load({ id: 'settee', livery: look, metal: 0 }).then(() => { visitor = true; });
    // Both whole models have come in. Keep the worker back beyond that point.
    const models = await Promise.all(bring.mock.results.map(r => r.value as Promise<CarModel>));
    expect(models.map(m => m.id).sort()).toEqual(['piggyback', 'settee']);
    await Promise.all(models.map(m => m.whole));
    expect([owner.model?.id, garage, rival.here, visitor]).toEqual(['vesper', false, false, false]);
    // The worker dies. The same drawing is made locally and used for both cars.
    worker.onerror!.call(worker, {} as ErrorEvent);
    await Promise.all([change, load, owner.ready()]);
    expect(ended).toBe(1);
    expect([owner.model?.id, garage, rival.here, visitor]).toEqual(['piggyback', true, true, true]);
    const car = vehicleState(), scene: SceneFrame = { dt: 1/60, car, camera: newCamera(), ghost: null, pillion: true,
      lights: { head: false, brake: false, reverse: false }, horn: false, events: [], lens: null, exposure: 0, filter: 'none', doors: false, tyres: 'gravel', ringed: false };
    car.shed = [0,0,0,0]; scene.camera.mode = 'chase';
    const draw = spyOn(r.g, 'draw');
    for (const who of [owner, rival.car]) {
      draw.mockClear();
      scene.shed = who === owner ? { id: 'piggyback', standing: true, shown() {} } : undefined;
      const picture = () => { who.update(scene); who.collect('main', 0, { pos: [0,1.5,4], planes: new Float64Array(), planeCount: 0 }); who.draw('g', 0); };
      if (who === owner) who.asNew(picture); else picture();
      expect(draw.mock.calls.filter(c => c[0].index === 2).length).toBe(who === owner ? 4 : 6);
    }
    draw.mockRestore();
  } finally {
    spawn.mockRestore(); bring.mockRestore(); await rival.load(null); owner.adopt(null); unplug();
  }
}, 15000);

test('a small card only carries the original Bus Pass helmets', async () => {
  const r = new Renderer(plugIn()), was = files.room.small;
  try {
    for (const small of [true, false]) {
      files.room.small = small;
      const m = await CarModel.load(r.g, 'buspass'); await m.whole;
      expect(m.fine).toBe(true);
      expect(!!m.lods[0].helmets).toBe(!small);
      m.dispose();
    }
  } finally { files.room.small = was; unplug(); }
});
