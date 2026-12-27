/** Run the real World.apply and Car.choose against two models that we can keep on the lorry. */
import { expect, spyOn, test } from 'bun:test';
import type { CarId } from '../../src/contracts.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import { Car } from '../../src/gfx/car.ts';
import { CarModel } from '../../src/gfx/carmodel.ts';
import { World } from '../../src/gfx/world.ts';

test('going straight back keeps the first car, and even a failed delivery in between cannot obscure a third one', async () => {
  const disposed: CarId[] = [], asked: CarId[] = [];
  const body = (id: CarId): CarModel => ({ id, parts: [], paint() {}, dispose() { disposed.push(id); } }) as unknown as CarModel;
  const car = Object.assign(Object.create(Car.prototype), { r: {}, model: body('vesper'), rig: { restart() {} } });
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
  } finally { load.mockRestore(); }
});
