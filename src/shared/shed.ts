import { quad } from './quads.ts';
/**
 * The shed behind the garage: machines nobody asked for. A sofa, a tank, whatever has fewer wheels than a car should have.
 *
 * They are there to be laughed at, so three things hold for all of them. Everybody can have them soon, for some silly deed or by cheating. They go everywhere that one
 * goes for fun: every road, every circuit, against each other from two computers. And no career has heard of them. That is why they are not in CARS (src/contracts.ts).
 *
 * The motorbikes are ridden in earnest as well: they win what a car wins, on rally roads and on circuits. With everything else in here nothing counts: no best time in
 * the book, no medal, no ghost, no coin, no cup. Each machine, bike or not, has its own best times in the shed.
 *
 * What they do on the road is in src/sim/shed/, what moves on them in src/gfx/shed/, their voices in src/audio/shed.ts.
 */
import { BIKES, CAR_SPEC, type CarId, type GarageBike, type ShedCar } from '../contracts.ts';
import { frameOf } from './bikes.ts';
import { monsterFrame } from './monsters.ts';

export const inShed = (id: CarId): id is ShedCar => !!CAR_SPEC[id]?.shed;
/** a motorbike that stands in the garage among the cars and is bought like one */
export const inGarage = (id: CarId): id is GarageBike => (BIKES as readonly CarId[]).includes(id);
/** It has figures, a picture and a voice in the folders called shed: whatever is no car. */
export const special = (id: CarId): id is ShedCar | GarageBike => inShed(id) || inGarage(id);
/** How much larger the shed is drawn round this machine: its beams hang four metres high, and a truck would stand between them. */
export const roomFor = (id: CarId): number => ((CAR_SPEC[id].top ?? 0) > 3.2 ? 1.5 : 1);

/** Motorbikes, in the order in which they came. A ghost knows its bike by the place in this list: put new ones at the end. */
export const MOTORBIKES: readonly (ShedCar | GarageBike)[] = ['puddle', 'margherita', 'sidekick', 'billycan', 'conker', 'mousetrap', 'lighthouse', 'elbows', 'carryon', 'organetto', 'teaspoon', 'longweekend', 'fullenglish', 'boilwash', 'kettle', 'toaster', 'settee', 'tembo', 'tabby', 'carousel', 'candles', 'bog', 'six', 'collie', 'buspass'];
export const motorbike = (id: CarId): boolean => (MOTORBIKES as readonly CarId[]).includes(id);
/** Nobody keeps the score. */
export const forFun = (id: CarId): boolean => inShed(id) && !motorbike(id);

export const DEEDS = { tipped: 'royal', nap: 'potato', knocks: 'fishtank', splashes: 'puddle', finish: 'margherita', late: 'longweekend', breakfast: 'fullenglish', whirl: 'boilwash', rain: 'kettle', jump: 'sidekick', toots: 'piggyback', flat: 'dafter', field: 'marketday', slow: 'greatgrandad', backwards: 'centopiedi', supper: 'soupkitchen', coast: 'secondwind',
  both: 'soletrader', rounding: 'collie', stops: 'buspass', bale: 'stilts', landings: 'pogo', sixth: 'sixpence' } as const;
export type Deed = keyof typeof DEEDS;
export const JUMP = 10, KNOCKS = 30, SPLASHES = 5, TOOTS = 10;
/** the trucks: so fast, never faster than that (m/s), so many seconds on the grass and metres backwards */ export const FLAT = 50, SLOW = 13.9, FIELD = 10, BACKWARDS = 50;
export const stickers = (id: CarId) => !frameOf(id) && !quad(id) && id !== 'piggyback' && !monsterFrame(id);

/** A word on the button and the name of the event sent by the machine. A pizza counts only when it gets there. */
export const TRICK: Record<ShedCar, { word: string; event: string; one: string; plural: string }> = {
  runnerbean: { word: 'Mop', event: 'mop', one: 'Swish of the mop', plural: 'Swishes of the mop' },
  royal: { word: 'Lean', event: 'tip', one: 'Time on its side', plural: 'Times on its side' },
  potato: { word: 'Bounce', event: 'bounce', one: 'Bounce', plural: 'Bounces' },
  fishtank: { word: 'Fire', event: 'fire', one: 'Fish fired', plural: 'Fish fired' },
  puddle: { word: 'Wheelie', event: 'wheelie', one: 'Wheelie', plural: 'Wheelies' },
  margherita: { word: 'Pizza', event: 'delivered', one: 'Pizza delivered', plural: 'Pizzas delivered' },
  longweekend: { word: 'Recline', event: 'notch', one: 'Notch further back', plural: 'Notches further back' },
  fullenglish: { word: 'Sizzle', event: 'sizzle', one: 'Sizzle', plural: 'Sizzles' },
  boilwash: { word: 'Spin', event: 'spin', one: 'Spin cycle', plural: 'Spin cycles' },
  kettle: { word: 'Whistle', event: 'whistle', one: 'Whistle', plural: 'Whistles' },
  piggyback: { word: 'Fly', event: 'fly', one: 'Flight', plural: 'Flights' },
  sidekick: { word: 'Push', event: 'push', one: 'Push', plural: 'Pushes' },
  dafter: { word: 'Steam', event: 'steam', one: 'Shirt ironed', plural: 'Shirts ironed' },
  marketday: { word: 'Leeks', event: 'toss', one: 'Bunch of leeks', plural: 'Bunches of leeks' },
  greatgrandad: { word: 'Cap', event: 'cap', one: 'Tip of the cap', plural: 'Tips of the cap' },
  centopiedi: { word: 'Wave', event: 'wave', one: 'Wave', plural: 'Waves' },
  buspass: { word: 'Hare', event: 'hare', one: 'Hare', plural: 'Hares' },
  collie: { word: 'Fetch', event: 'fetch', one: 'Good dog', plural: 'Good dogs' },
  secondwind: { word: 'Parp', event: 'parp', one: 'Parp', plural: 'Parps' },
  soupkitchen: { word: 'Dinner', event: 'dinner', one: 'Call to dinner', plural: 'Calls to dinner' },
  soletrader: { word: 'Dash', event: 'dash', one: 'Dash', plural: 'Dashes' },
  stilts: { word: 'Hop', event: 'jack', one: 'Hop', plural: 'Hops' },
  pogo: { word: 'Rear up', event: 'rearup', one: 'Wheelie', plural: 'Wheelies' },
  sixpence: { word: 'Crab', event: 'crab', one: 'Side step', plural: 'Side steps' },
};
