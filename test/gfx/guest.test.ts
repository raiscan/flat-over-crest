/** The other player's car and the model it stands on: who borrows from whom, and what happens when that goes. The models are stand-ins. */
import { afterEach, expect, spyOn, test } from 'bun:test';
import { CarModel } from '../../src/gfx/carmodel.ts';
import { Guest } from '../../src/gfx/guest.ts';
import { World } from '../../src/gfx/world.ts';

const model = (id: string, of: any = null): any => ({ id, of, gone: false, paint() {}, async dry() {}, dispose() { this.gone = true; }, twin() { return model(id, this); } });
const car = (m: any): any => ({ model: m, adopt(n: any) { this.model?.dispose(); this.model = n; }, reset() {}, update(s: any) { this.drawn = s.car; } });
const look = { id: 'tarn', livery: { primary: '#ffffff', secondary: '#101010', accent: '#ff0000', number: 7, wrap: 'none' }, metal: 0 } as const, scene: any = { rival: { car: {}, events: [], lights: {} }, lights: {}, dt: 0 };
const guest = (own: any): any => Object.assign(Object.create(Guest.prototype), { r: { g: {}, air: { rain: 0 } }, mine: car(own), car: car(null), on: false, look: '', turn: 0, scene: null, wanted: null, coming: false, again: 0 });
const load = spyOn(CarModel, 'load'), warn = spyOn(console, 'warn').mockImplementation(() => {}); afterEach(() => { load.mockReset(); warn.mockClear(); });
const nap = () => Bun.sleep(5);

test('our own car goes while the other one borrows from it: it is not drawn with what is gone, and comes back', async () => {
  const own = model('tarn'), g = guest(own); await g.load(look); expect(g.here).toBe(true); expect(g.car.model.of).toBe(own); g.update(scene); expect(g.car.drawn).toBeTruthy();
  // another car for us, as if out of the garage
  g.mine.model = model('vesper'); own.dispose(); load.mockImplementation(async () => model('tarn')); expect(g.here).toBe(false); g.update(scene); expect(g.car.drawn).toBeNull(); await nap(); expect(g.here).toBe(true); expect(g.car.model.of).toBeNull(); g.update(scene); expect(g.car.drawn).toBeTruthy();
});

test('a car that does not come over the line is asked for again, but not all the time, and not when the race is over', async () => {
  const g = guest(model('vesper')); load.mockImplementation(async () => { throw new Error('no line'); }); await expect(g.load(look)).rejects.toThrow('no line'); expect(g.here).toBe(false);
  for (let i = 0; i < 5; i++) g.update(scene); await nap(); expect(load).toHaveBeenCalledTimes(1);
  g.again = 0; for (let i = 0; i < 5; i++) g.update(scene); await nap(); expect(load).toHaveBeenCalledTimes(2);
  load.mockImplementation(async () => model('tarn')); g.again = 0; g.update(scene); await nap(); expect(g.here).toBe(true);
  await g.load(null); g.again = 0; g.update(scene); await nap(); expect(load).toHaveBeenCalledTimes(3); expect(g.here).toBe(false);
});

test('somebody of the field whose car does not come leaves no gap: the others keep their own cars', async () => {
  const fake = (name: string) => ({ name, look: '', here: false, async load(look: { id: string } | null) { this.here = false; this.look = look?.id ?? ''; if (look?.id === 'broken') throw new Error('no such file'); this.here = !!look; } });
  const world = Object.assign(Object.create(World.prototype), { guests: ['a', 'b', 'c', 'd'].map(fake) }) as { guests: ReturnType<typeof fake>[]; rivals(looks: { id: string }[]): Promise<boolean[]> };
  for (const cars of [['one', 'broken', 'three', 'four'], ['broken', 'two', 'broken', 'four'], ['one', 'two', 'three', 'four'], ['one', 'broken', 'three']]) {
    const there = await world.rivals(cars.map(id => ({ id }))); expect(there).toEqual(cars.map(id => id !== 'broken'));
    const racing = cars.filter((_, i) => there[i]); expect(world.guests.slice(0, racing.length).map(g => g.look)).toEqual(racing); for (const g of world.guests.slice(racing.length)) expect(g.here).toBe(false); // the first of those who race is shown by the first guest, and so on
  }
});

test('two Sole Traders share the wood and stone and keep their own readers', async () => {
  const own = model('soletrader'), g = guest(own), other = { ...look, id: 'soletrader', mate: 'gran' };
  load.mockImplementation(async () => model('soletrader'));
  await g.load(other);
  expect(g.car.model.of).toBe(own); expect(load).not.toHaveBeenCalled();
  let seen = '';
  g.car.update = (_: unknown, who: string) => { seen = who; };
  g.update(scene, { ...scene.rival, ...other }); expect(seen).toBe('gran');
  g.update(scene, { ...scene.rival, ...other, mate: 'declan' }); expect(seen).toBe('declan');
});

test('the camera can see through a passing truck without taking away its shadow', async () => {
  const g = guest(model('tarn')); await g.load(look);
  const view = { ...scene, car: { pos: [0, 0, 0] }, camera: { pos: [0, 3.75, 7] }, flat: 0 };
  const pos = [0, 0, 6], truck = { ...scene.rival, car: { pos } };
  g.update(view, truck); expect(g.car.obstructs).toBeTrue(); expect(g.car.faint).toBeFalse();
  pos[0] = 4; g.update(view, truck); expect(g.car.obstructs).toBeFalse();
  pos[0] = 0; g.update(scene, truck); expect(g.car.obstructs).toBeFalse();
});
