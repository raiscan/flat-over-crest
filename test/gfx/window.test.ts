/** Run the real World.apply and Car.choose against two models that we can keep on the lorry. */
import { expect, spyOn, test } from 'bun:test';
import type { CarId } from '../../src/contracts.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import { Car } from '../../src/gfx/car.ts';
import { CarModel } from '../../src/gfx/carmodel.ts';
import { World } from '../../src/gfx/world.ts';

test('going straight back keeps the first car, and even a failed delivery in between cannot obscure a third one', async () => {
  const drying = Promise.withResolvers<void>(), painting = Promise.withResolvers<void>();
  const disposed: CarId[] = [], asked: CarId[] = [];
  const body = (id: CarId): CarModel => ({
    id, parts: [], paint() {}, painted() {},
    async firstCoat() { if (id === 'blur') { painting.resolve(); await drying.promise; } },
    dispose() { disposed.push(id); },
  }) as unknown as CarModel;
  const car = Object.assign(Object.create(Car.prototype), { r: {}, people: { ready: Promise.resolve() }, model: body('vesper'), rig: { restart() {} } });
  const world: World = Object.assign(Object.create(World.prototype), { r: {}, cover: {}, car, resize() {} });
  const choose = (id: CarId) => world.apply({ ...DEFAULTS, car: id });
  const parked = Promise.withResolvers<CarModel>(), broken = Promise.withResolvers<CarModel>();
  const load = spyOn(CarModel, 'load').mockImplementation(async (_, id) => {
    asked.push(id); return id === 'pip' ? parked.promise : id === 'tarn' ? broken.promise : body(id);
  });
  try {
    choose('pip'); const first = world.carReady(); choose('vesper'); parked.resolve(body('pip')); await first;
    expect(world.standing).toBe('vesper'); expect(asked).toEqual(['pip']); expect(disposed).toEqual(['pip']);
    choose('tarn'); choose('errand'); const last = world.carReady(); broken.reject(new Error('the line broke')); await last;
    expect(world.standing).toBe('errand'); expect(asked).toEqual(['pip', 'tarn', 'errand']); expect(disposed).toEqual(['pip', 'vesper']);
    choose('blur'); const painted = world.carReady(); await painting.promise;
    expect(world.standing).toBe('errand');
    choose('tarn'); choose('cabbage'); drying.resolve(); await painted;
    expect(world.standing).toBe('cabbage');
    expect(asked).toEqual(['pip', 'tarn', 'errand', 'blur', 'cabbage']);
    expect(disposed).toEqual(['pip', 'vesper', 'blur', 'errand']);
  } finally { load.mockRestore(); }
});
