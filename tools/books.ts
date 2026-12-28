import { fallbackBank } from '../src/audio/engine.ts';
import { ALL_CARS, CO_DRIVERS, PLACES, type PlaceId } from '../src/contracts.ts';
import { makePack } from '../src/shared/letters.ts';

/** Only these recordings may come straight from the asset folder on a home game over HTTP. */
export const engineBanks = new Set(ALL_CARS.map(car => 'audio/' + fallbackBank(car) + '.mp3'));

/** A board already comes with Rory. Four more readers travel together with all their shapes and dyes. */
export const wardrobe = (f: string) => {
  const i = CO_DRIVERS.findIndex(id => f.startsWith('onesies/' + id + '.') || f.startsWith('onesies/' + id + '_'));
  if (i < 1) throw Error('Unknown suit ' + f);
  return 'onesies/' + Math.floor((i - 1) / 4) + '.txt';
};

/** The calls of four places travel in one recording. Every co-driver has a set of these and a hosted page
 * holds 512 files, so a place after the twelfth joins the third recording instead of bringing fourteen more. */
export const tour = (place: string) => place === 'random' ? 'random' : String(Math.min(3, 1 + Math.floor(PLACES.indexOf(place as PlaceId) / 4)));

type Files = Record<string, string | Uint8Array>;
const TOGETHER = 400e3;

/** Small cars need one text and one picture book of their own. Count the shapes as
 * they will travel, including the letters and index. A bigger car still brings its
 * full shape and fine maps later, when the garage is already on screen. */
export function arrange(packs: Record<string, Files>, where: Record<string, string>, seats: Map<string, string>, read: (file: string) => Uint8Array) {
  const small = new Set<string>();
  for (const [name, full] of Object.entries(packs)) {
    if (!/^car\/[^/]+\/full\.txt$/.test(name)) continue;
    const body = name.replace('/full.txt', '/model.txt');
    if (!packs[body]) continue;
    const both = { ...packs[body], ...full };
    if (Object.values(both).reduce((n, b) => n + b.length, 0) > TOGETHER || makePack(both).length > TOGETHER) continue;
    small.add(body); packs[body] = both; delete packs[name];
    for (const f of Object.keys(full)) where[f] = body;
  }
  for (const [f, pack] of seats) {
    const body = pack.replace('/full.txt', '/model.txt');
    if (small.has(body)) seats.set(f, body);
  }

  // Pictures a number of cars share stay apart, even a single cabin picture.
  // Otherwise a big car would have to fetch the smaller one's paint as well.
  for (const [pack, files] of Map.groupBy(seats.keys(), f => seats.get(f)!)) {
    for (const [kind, end] of [['.webp', '.book.webp'], ['.mp3', '.mp3'], ['.jpg', '.jpg']] as const) {
      const same = files.filter(f => f.endsWith(kind));
      if (!same.length) continue;
      if (kind === '.jpg' && small.has(pack) && files.some(f => f.endsWith('.webp'))) continue; // keep any other small maps with the model
      const shared = pack.startsWith('car/shared-') && small.has(same[0].split('/', 2).join('/') + '/model.txt');
      if (same.length > 1 || shared) for (const f of same) seats.set(f, pack.replace(/\.txt$/, end));
      else if (kind !== '.webp' || read(same[0]).length >= 12e3) seats.delete(same[0]);
    }
  }
  return seats;
}
