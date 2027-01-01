/** How much a car adds to the finished game: its models as the build packs them, and those of its pictures that no other car has. bun art/rx/weigh.ts biscuit */
import { readdirSync, readFileSync } from 'node:fs';
import { lightModel, lighter } from '../../tools/lighter.ts';
import { REDRAWN } from '../../tools/levels.ts';
import { makePack } from '../../src/shared/letters.ts';
const A = `${import.meta.dir}/../../assets/`, id = process.argv[2]!, dir = `car/${id}/`, sum = (b: Uint8Array) => new Bun.CryptoHasher('sha256').update(b).digest('hex'), others = new Set<string>();
for (const c of readdirSync(A + 'car')) if (c !== id) for (const f of readdirSync(`${A}car/${c}/tex`)) others.add(sum(readFileSync(`${A}car/${c}/tex/${f}`)));
// As in tools/build.ts, a smaller shape usually travels as a list of corners of the full one.
const car = dir + 'car.glb', proxy = dir + 'car_proxy.glb', levels = [dir + 'car_lod1.glb', dir + 'car_lod2.glb'];
const read = (f: string) => readFileSync(A + f), separate = REDRAWN.test(car);
const models: Record<string, Uint8Array> = { [car]: await lightModel(car, read(car), separate ? [] : levels.map(read)) };
const also: Record<string, [string, number]> = {};
for (const [i, f] of levels.entries()) {
  if (separate) models[f] = await lightModel(f, read(f));
  else also[f] = [car, i + 1];
}
models[proxy] = await lightModel(proxy, read(proxy));
const packed = makePack(models, also).length;
console.log('model pack'.padEnd(16), (packed / 1e3).toFixed(0), 'kB');
const own = readdirSync(`${A}${dir}tex`).map(f => `${dir}tex/${f}`).filter(f => !others.has(sum(readFileSync(A + f)))), light = await lighter(own, read); let pics = 0;
for (const f of new Set([...own.filter(f => !light.gone.has(f)), ...light.files.keys()])) pics += (light.files.get(f) ?? read(f)).length;
console.log('own pictures'.padEnd(16), (pics / 1e3).toFixed(0), 'kB');
const all = packed + pics;
console.log(id, (all / 1e6).toFixed(2), 'MB', all < 1.9e6 ? 'ok, at most 1.9' : 'TOO MUCH, at most 1.9');
