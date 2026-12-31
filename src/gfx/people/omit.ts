import type { CarId } from '../../contracts.ts';
import { measureCabin } from './seats.ts';
import { take } from '../arms.ts';
import type { Node, Part } from '../glb.ts';

type Kit = 'wax' | 'rally' | 'leather' | 'jersey' | 'gown' | 'chef' | 'tweed' | 'hide' | 'animal';
type Check = 'gold' | 'green' | 'cream' | 'navy' | 'sand';
type Pair = [Kit, Kit, Check?, Check?, [string, string]?];
type CabinSuit = 'overalls' | 'pullover' | 'plain' | 'bright' | 'day' | 'rally';
type Belted = ['belt', CabinSuit, CabinSuit];
type Clothes = Pair | ['hatch', null, Check] | Belted;
const sixties: Belted = ['belt', 'overalls', 'pullover'], plain: Belted = ['belt', 'plain', 'plain'];
const bright: Belted = ['belt', 'bright', 'bright'], day: Belted = ['belt', 'day', 'pullover'], now: Belted = ['belt', 'rally', 'rally'];
/** Driver first. A check means a muffler round the neck. A named scarf joint gives it flying ends too. */
export const clothes: Partial<Record<string, Clothes>> = {
  conker: ['wax', 'rally', 'gold', 'cream'],  settee: ['gown', 'gown'],
  billycan: ['jersey', 'wax', 'sand'],        boilwash: ['leather', 'gown'],
  carousel: ['jersey', 'wax'],                carryon: ['leather', 'jersey'],
  elbows: ['wax', 'jersey', 'sand', 'cream'], fullenglish: ['chef', 'gown'],
  kettle: ['tweed', 'wax', 'green', 'cream'], lighthouse: ['jersey', 'wax', 'sand'],
  longweekend: ['wax', 'tweed', 'gold'],      margherita: ['chef', 'rally'],
  mousetrap: ['jersey', 'rally'],             organetto: ['wax', 'rally', undefined, 'cream'],
  puddle: ['jersey', 'rally'],                secondwind: ['tweed', 'wax', 'green', 'navy'],
  tabby: ['leather', 'jersey'],               teaspoon: ['leather', 'rally', 'navy', 'cream'],
  tembo: ['leather', 'wax', undefined, 'gold'], toaster: ['leather', 'gown'],
  bog: ['wax', 'rally', 'navy', 'navy'],      buspass: ['tweed', 'rally', 'gold', 'cream'],
  candles: ['jersey', 'rally'],               collie: ['wax', 'rally', 'green', 'cream'],
  six: ['jersey', 'rally'],
  sidekick: ['wax', 'wax', 'green', 'cream', ['rider', 'reader']],
  runnerbean: ['tweed', 'rally', undefined, undefined, ['roof', 'reader']],
  royal: ['rally', 'wax', undefined, undefined, ['wheel', 'mate']],
  potato: ['gown', 'gown', undefined, undefined, ['cook', 'guest']],
  soletrader: ['hide', 'hide', undefined, undefined, ['pilot', 'scribe']],
  piggyback: ['rally', 'animal', undefined, undefined, ['driver', 'pig']],
  fishtank: ['hatch', null, 'navy'],
  snowbun: sixties, givre: sixties, biscuit: sixties, bull: sixties, grandad: sixties, greatgrandad: sixties,
  ladybird: plain, chaperone: plain, lama: plain,
  bousculade: bright, bock: bright, dado: bright, flatpack: bright, soprabito: bright, rattlebag: bright, sbuffo: bright,
  dorata: bright, cabbage: bright, foldaway: bright, boxroom: bright, peregrine: bright,
  pip: day, errand: day, dripper: day, feedbag: day, curvy: day, bogey: day, highc: day, citizen: day, turnip: day,
  brolly: day, luggage: day, leek: day, marketday: day, dafter: day, daft: day, millepiedi: day, centopiedi: day,
  kitchensink: day, soupkitchen: day,
  baram: now, blur: now, cattlegrid: now, cricket: now, dressrehearsal: now, fubuki: now, gale: now, halfstep: now,
  hedgefund: now, knucklebone: now, midge: now, oni: now, passe: now, pietrisco: now, quickmarch: now, shortcrust: now,
  tarn: now, teatime: now, tentpeg: now, treeline: now, trophee: now, twostep: now, vesper: now,
  stilts: now, pogo: bright, moonster: now, sixpence: now,
  longstory: now, flipflop: bright, shedload: now, earlyriser: now,
} satisfies Record<CarId, Clothes>;

/** The names and pivots stay with the machine. They feed the same pose table as the head, bars and pegs. */
export const joint = (name: string) => name === 'silk' || name === 'woolly' || /^crew_[a-z]+_(chest|scarf|(arm|sleeve|thigh|shin|boot)_[LR])$/.test(name);

/** The Piggyback's animal parts use the very same materials as the cloth underneath,
 * sometimes in a single primitive. Press appends complete panels. The first vertex of
 * the next one follows the highest number used so far. Identify only the common cuts
 * from art/range/crew.ts by the two ends of each panel in millimetres, at all three levels. */
function animal(name: string, p: Part) {
  const index = p.index, v = p.position, chest = name === 'crew_pig_chest';
  const removed = new Set<number>();
  for (let i = 0; i < index.length;) {
    let lo = Infinity, hi = -Infinity, front = Infinity, edge = index[i];
    const start = i;
    do {
      for (let j = 0; j < 3; j++) {
        const k = index[i++];
        edge = Math.max(edge, k); lo = Math.min(lo, v[3*k+1]); hi = Math.max(hi, v[3*k+1]);
        front = Math.min(front, v[3*k+2]);
      }
    } while (i < index.length && index[i] <= edge);
    const a = Math.round(lo * 1000), b = Math.round(hi * 1000);
    const omit = chest ?
      (a === -89 || a === -73) && b === 43 || a === 43 && b === 514 || a === 491 && b === 563 ||
      a === 466 && b === 535 || a === 66 && b === 470 || a === 65 && b === 487 ||
      p.material === 'metal_bright' && (a === 394 || a === 434) && (b === 394 || b === 434) :
      a === -376 && b === 78 || a === -312 && b === 62 || a === -509 && b === 95 || a === -443 && b === 73;
    if (omit) for (let j = start; j < i; j += 3) removed.add(index[j]);
    else if (chest && front > .12 && a >= 156 && b <= 428 && (p.material === 'wool' || p.material === 'paint')) {
      // Allow space for the shoulder blades behind the number board.
      for (const j of new Set(index.subarray(start, i))) v[3*j+2] += .023;
    }
  }
  return removed.size ? take(p, i => !removed.has(i)) : p;
}

export function undress(nodes: Node[], id: string) {
  const team = clothes[id];
  if (!team) return nodes;
  if (team[0] === 'belt') return measureCabin(nodes, id as CarId);
  // The old neck lining is absent on the packed page. Never sort the already packed and reordered triangles again.
  const raw = id === 'piggyback' && nodes.some(n => n.name === 'crew_pig_chest' && n.parts.some(p => p.material === 'kid'));
  for (const n of nodes) {
    if (!joint(n.name)) continue;
    if (n.name.startsWith('crew_pig_')) {
      if (raw) n.parts = n.parts.map(p => animal(n.name, p)).filter(p => p.index.length);
      continue;
    }
    if (id === 'soletrader' && n.name.includes('_boot_')) continue; // the feet have their own turns and leave extra exposures
    // The speedway shoe carries a steel plate and a strap on its own pivot.
    if (id === 'carousel' && n.name.startsWith('crew_rider_boot_')) n.parts = n.parts.filter(p => p.material !== 'kid');
    else n.parts = [];
  }
  return nodes;
}
