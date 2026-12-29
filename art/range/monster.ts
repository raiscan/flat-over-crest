/** A proof sheet in the same light and camera as the rest of the range. Driving poses use the very same rig as the game. */
import { type CarId, type Vec3 as V } from '../../src/contracts.ts';
import { prizeTravel, monsterFrame, TRAVEL } from '../../src/shared/monsters.ts';
import { assemble } from '../../src/gfx/monsters/coach.ts';
import { paper } from '../../src/gfx/monsters/sign.ts';
import { readBody } from '../../tools/monster-check.ts';

export async function proof(id: CarId, lod: number, file: string, number: number) {
  if (!monsterFrame(id)) return;
  const truck = assemble(id, lod, file ? await readBody(file) : undefined);
  const { mask, decals } = truck.signs.print(number);
  return { ...truck, mask: { w: paper, h: paper, px: mask }, decals: { w: paper, h: paper, px: decals } };
}
type Test = { steer?: number; rear?: number; spin?: number; travel?: number; back?: number; lift?: number; pitch?: number; roll?: number;
  trick?: number; speed?: number; time?: number; air?: number; throttle?: number; hit?: number; push?: V; paint?: string[] };
export function position(id: CarId, name: string): Test {
  if (!monsterFrame(id)) return {};
  const { droop, bump, lock, rear } = id === 'moonster' ? prizeTravel : TRAVEL[id];
  switch (name) {
    case '': case 'rest': return {};
    case 'lock': return { steer: lock, rear: -rear };
    case 'crab': return { steer: rear, rear };
    case 'bump': return { steer: lock, rear: -rear, travel: bump, back: bump, lift: -bump, push: [4, 23, -2], time: .19 };
    case 'droop': return { steer: -.52 * lock, rear, travel: -droop, back: -droop, lift: droop + .38, pitch: .108, air: .42, time: .4, speed: 22 };
    case 'horn': return { trick: .34, steer: rear, rear, throttle: 1, speed: 14, spin: 1.94, time: .34 };
    case 'drive': return { trick: .28, steer: .19, rear: -.06, speed: 28, throttle: 1, spin: .73, push: [4, -5, 2], time: .8 };
    case 'hang': case 'lost': return { hit: name === 'hang' ? 11 : 24, push: [2, 5, -7], time: .44 };
    case 'lemon': return { paint: ['#f6bd31', '#253b57', '#f2eac7'] };
    case 'cherry': return { paint: ['#a32241', '#ffdfac', '#18b4a4'] };
    default: throw Error('Unknown pose ' + name);
  }
}
export const checks = ['three', 'side', 'front', 'back', 'top', 'seat', 'below', 'three', 'side', 'three', 'back', 'three'];
export const poses = ['rest', 'rest', 'rest', 'rest', 'rest', 'rest', 'lock', 'bump', 'droop', 'lemon', 'cherry', 'drive'];
