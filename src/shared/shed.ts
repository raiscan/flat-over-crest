/**
 * The shed behind the garage: things with an engine that nobody asked for. A sofa, a tank, whatever has fewer wheels than a car should have.
 *
 * They are there to be laughed at, so three things hold for all of them. Everybody can have them soon, for some silly deed or by cheating. They go everywhere that one
 * goes for fun: every road, every circuit, against each other from two computers. And nothing they do counts: no best time, no medal, no ghost, no coin, no cup, and no
 * career has heard of them. That is why they are not in CARS (src/contracts.ts), which all of that goes by.
 *
 * What they do on the road is in src/sim/shed/, what moves on them in src/gfx/shed/, their voices in src/audio/shed.ts.
 */
import { CAR_SPEC, type CarId, type ShedCar } from '../contracts.ts';
import { frameOf } from './bikes.ts';

export const inShed = (id: CarId): id is ShedCar => !!CAR_SPEC[id]?.shed;

export const DEEDS = { tipped: 'royal', nap: 'potato', knocks: 'fishtank', splashes: 'puddle', finish: 'margherita', desert: 'billycan', fall: 'conker', stunt: 'mousetrap', jump: 'sidekick', toots: 'piggyback' } as const;
export type Deed = keyof typeof DEEDS;
export const JUMP = 10, KNOCKS = 30, SPLASHES = 5, TOOTS = 10;
export const stickers = (id: CarId) => !frameOf(id) && id !== 'piggyback';

/** A word on the button and the name of the event sent by the machine. A pizza counts only when it gets there. */
export const TRICK: Record<ShedCar, { word: string; event: string; one: string; plural: string }> = {
  runnerbean: { word: 'Mop', event: 'mop', one: 'Swish of the mop', plural: 'Swishes of the mop' },
  royal: { word: 'Lean', event: 'tip', one: 'Time on its side', plural: 'Times on its side' },
  potato: { word: 'Bounce', event: 'bounce', one: 'Bounce', plural: 'Bounces' },
  fishtank: { word: 'Fire', event: 'fire', one: 'Fish fired', plural: 'Fish fired' },
  puddle: { word: 'Wheelie', event: 'wheelie', one: 'Wheelie', plural: 'Wheelies' },
  margherita: { word: 'Pizza', event: 'delivered', one: 'Pizza delivered', plural: 'Pizzas delivered' },
  billycan: { word: 'Brew', event: 'brew', one: 'Cup of tea', plural: 'Cups of tea' },
  conker: { word: 'Bonk', event: 'bonk', one: 'Bonk', plural: 'Bonks' },
  mousetrap: { word: 'Snap', event: 'snap', one: 'Snap', plural: 'Snaps' },
  piggyback: { word: 'Fly', event: 'fly', one: 'Flight', plural: 'Flights' },
  sidekick: { word: 'Push', event: 'push', one: 'Push', plural: 'Pushes' },
};
