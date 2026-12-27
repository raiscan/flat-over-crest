/** How much a car adds to the finished game: its models as the build packs them, and those of its pictures that no other car has. bun art/rx/weigh.ts biscuit */
import { readdirSync, readFileSync } from 'node:fs';
import { lightModel, lighter } from '../../tools/lighter.ts';
import { makePack } from '../../src/shared/letters.ts';
const A = `${import.meta.dir}/../../assets/`, id = process.argv[2]!, dir = `car/${id}/`, sum = (b: Uint8Array) => new Bun.CryptoHasher('sha256').update(b).digest('hex'), others = new Set<string>();
for (const c of readdirSync(A + 'car')) if (c !== id) for (const f of readdirSync(`${A}car/${c}/tex`)) others.add(sum(readFileSync(`${A}car/${c}/tex/${f}`)));
let all = 0; for (const f of ['car.glb', 'car_lod1.glb', 'car_lod2.glb', 'car_proxy.glb']) { const n = makePack({ [f]: await lightModel(dir + f, readFileSync(A + dir + f)) }).length; all += n; console.log(f.padEnd(16), (n / 1e3).toFixed(0), 'kB'); }
const own = readdirSync(`${A}${dir}tex`).map(f => `${dir}tex/${f}`).filter(f => !others.has(sum(readFileSync(A + f)))), light = await lighter(own, f => readFileSync(A + f)); let pics = 0;
for (const f of new Set([...own.filter(f => !light.gone.has(f)), ...light.files.keys()])) pics += (light.files.get(f) ?? readFileSync(A + f)).length;
console.log('own pictures'.padEnd(16), (pics / 1e3).toFixed(0), 'kB'); all += pics; console.log(id, (all / 1e6).toFixed(2), 'MB', all < 1.9e6 ? 'ok, at most 1.9' : 'TOO MUCH, at most 1.9');
