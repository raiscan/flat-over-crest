/** The wardrobe in the hosted game. bun art/range/onesies/weigh.ts gran ... */
import { readdirSync, readFileSync } from 'node:fs';
import { lightModel } from '../../../tools/lighter.ts';
import { makePack } from '../../../src/shared/letters.ts';

const wanted = Bun.argv.slice(2), path = 'assets/onesies/';
let total = 0;
for (const file of readdirSync(path).filter(n => n.endsWith('.json'))) {
  const id = file.slice(0, -5);
  if (wanted.length && !wanted.includes(id)) continue;
  const entries: Record<string, string | Uint8Array> = { ['onesies/' + file]: readFileSync(path + file, 'utf8') };
  for (const lod of ['', '_lod1', '_lod2']) {
    const f = 'onesies/' + id + lod + '.glb';
    entries[f] = await lightModel(f, readFileSync('assets/' + f));
  }
  const size = makePack(entries).length;
  console.log(id, size, 'bytes'); total += size;
}
console.log(total, 'bytes in all');
