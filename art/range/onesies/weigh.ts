/** The wardrobe in the hosted game. bun art/range/onesies/weigh.ts gran ... */
import { readdirSync, readFileSync } from 'node:fs';
import { wardrobe } from '../../../tools/books.ts';
import { lightModel } from '../../../tools/lighter.ts';
import { makePack } from '../../../src/shared/letters.ts';

const wanted = Bun.argv.slice(2), path = 'assets/onesies/';
const packs: Record<string, Record<string, string | Uint8Array>> = {};
for (const file of readdirSync(path).filter(n => n.endsWith('.json'))) {
  const id = file.slice(0, -5);
  if (wanted.length && !wanted.includes(id)) continue;
  const entries: Record<string, string | Uint8Array> = { ['onesies/' + file]: readFileSync(path + file, 'utf8') };
  for (const lod of ['', '_lod1', '_lod2']) {
    const f = 'onesies/' + id + lod + '.glb';
    entries[f] = await lightModel(f, readFileSync('assets/' + f));
  }
  Object.assign(packs[wardrobe('onesies/' + file)] ??= {}, entries);
  console.log(id, Buffer.byteLength(makePack(entries)), 'bytes');
}
let total = 0;
for (const [name, files] of Object.entries(packs).sort()) {
  // Match the hosted build. Shapes first, then the small tables of colours.
  const entries = Object.entries(files).sort(([a], [b]) => Number(a.endsWith('.json')) - Number(b.endsWith('.json')) || (a < b ? -1 : 1));
  const size = Buffer.byteLength(makePack(Object.fromEntries(entries)));
  console.log(name, size, 'bytes'); total += size;
}
console.log(total, 'bytes in all');
if (total > 1_200_000 || Object.keys(packs).length > 4) throw Error('The wardrobe does not fit');
