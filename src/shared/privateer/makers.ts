/** Who builds the cars: where they are at home, and what is said about them. A car knows its maker by name (`CAR_SPEC`), a maker counts its cars here. */
import { CAR_SPEC, type CarId } from '../../contracts.ts';
import { PRIVATE_CARS, type PrivateCar } from './cars.ts';
import type { LandId } from './world.ts';

export interface Maker {
  /** as it stands in CAR_SPEC */ name: string; /** flag on the map */ home: LandId; /** what the village says */ line: string;
  since: number; ink: string; light: string; /** the same 64 unit cut-out on the enamel badge and on the wall */ sign: string;
  prop: string; seller: string; /** new, second-hand, why the difference, handing over the keys */ says: readonly [string, string, string, string];
}
/** in the order in which they stand on the left of the dealer's page. The last three build one car each, with a fan */
export const MAKERS: readonly Maker[] = [
  { name: 'Wade', home: 'village', line: 'Everybody has had one. Nobody remembers buying it.',
    since: 1908, ink: '#813b28', light: '#ffc86d', sign: 'M8 37 Q19 42 30 26 Q33 23 38 24 Q31 12 41 9 Q46 7 49 12 L58 15 L47 17 L43 15 Q40 16 45 24 Q50 38 34 41 L34 52 H41 V56 H29 V42 Q17 42 8 37 Z M19 48 H24 V52 H9 Z',
    prop: 'tea urn', seller: 'Mavis', says: ['I keep the first receipt. It’s the one you lose.', 'You can tell a lot by the state of the spare.', 'Buy it new and the first scratch is entirely yours.', 'I’ll put the kettle on. You go and show them.'] },
  { name: 'Corran', home: 'glen', line: 'Built in the rain, by people who think rain is normal.',
    since: 1927, ink: '#144f60', light: '#86e3da', sign: 'M6 44 Q11 27 27 17 Q42 7 55 20 Q41 15 37 25 Q34 34 46 34 Q54 34 56 28 Q58 43 40 45 Q22 46 25 29 L13 44 Z M8 50 Q22 45 37 50 Q47 53 56 48 L56 54 Q44 58 32 55 Q17 52 8 56 Z',
    prop: 'oilskin', seller: 'Dougie', says: ['We let the rain in to test the seals.', 'I like to see where the water came out.', 'Same hill home either way. Keep something for tyres.', 'If the burn’s up, come back by the bridge.'] },
  { name: 'Tuppence', home: 'village', line: 'Small cars, for people who thought they were getting a bigger one.',
    since: 1957, ink: '#833330', light: '#ffdba1', sign: 'M8 23 A15 15 0 1 0 38 23 A15 15 0 1 0 8 23Z M15 23a3 3 0 1 0 6 0a3 3 0 1 0 -6 0 M25 23a3 3 0 1 0 6 0a3 3 0 1 0 -6 0 M26 42 Q44 39 42 26 A15 15 0 1 1 26 42Z M35 42a3 3 0 1 0 6 0a3 3 0 1 0 -6 0 M45 42a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
    prop: 'small stool', seller: 'Edie', says: ['Put your good coat on. See if the elbow fits.', 'Someone’s had the best of that seat. Sit down and see.', 'Legroom costs exactly the same in both.', 'The spare key’s in the little envelope.'] },
  { name: 'Twigg', home: 'village', line: 'A shed, two brothers, and a very long bill for welding rods.',
    since: 1973, ink: '#365932', light: '#ccea6e', sign: 'M18 56 L27 36 Q11 32 10 16 Q24 19 29 30 L32 22 Q28 10 40 6 L38 21 L35 29 Q42 20 56 21 Q52 35 32 36 L25 56Z M30 48 Q39 36 51 43 Q40 54 30 48Z',
    prop: 'welding mask', seller: 'Len', says: ['I can tell you who did each weld.', 'I’d sooner see old paint on a joint than new.', 'Most of the difference is hours at the bench.', 'If it rattles, come round the back.'] },
  { name: 'Lambkin', home: 'coast', line: 'Farm machinery. They are aware that it is too fast.',
    since: 1946, ink: '#704424', light: '#ffdf77', sign: 'M7 56 V38 H12 V42 H52 V36 H57 V56 H52 V47 H38 L48 56 H41 L32 48 L23 56 H16 L26 47 H12 V56 Z M10 22 Q5 12 17 17 Q22 8 30 13 Q39 7 44 17 L55 13 L51 20 L56 28 L49 31 L42 24 L39 35 L34 36 L34 28 L24 29 L18 36 L14 34 L17 27 L8 31 L6 28 Z',
    prop: 'straw bales', seller: 'Dot', says: ['I’m counting on you to get it dirty.', 'Mud’s cheap. What it hides can be dear.', 'You don’t get a bigger field with the new one.', 'Mind the gate. It swings both ways.'] },
  { name: 'Folk', home: 'mainland', line: 'Sensible cars, sold by sensible people, driven by everybody else.',
    since: 1932, ink: '#1c5148', light: '#bce9ba', sign: 'M6 29 L30 9 L42 19 V12 H49 V25 L58 32 L54 37 L50 34 V54 H34 V39 H25 V54 H13 V32 L9 35 Z M17 30 L44 30 L30 18 Z',
    prop: 'rubber plant', seller: 'Alf', says: ['I’d have it in green. You’re allowed to disagree.', 'I always look at the pedals before the clock.', 'The old one fits the same shed.', 'I’ve put in a pencil for the logbook.'] },
  { name: 'Hollbach', home: 'mainland', line: 'They measured it twice. Then they measured you.',
    since: 1911, ink: '#293554', light: '#c3d6ff', sign: 'M9 12 H54 V18 H9 Z M13 22 H22 V39 Q19 46 9 48 V41 Q13 40 13 37Z M28 22 H36 V43 Q34 53 20 56 V49 Q28 46 28 40Z M42 22 H51 V40 Q51 45 56 45 V53 Q42 53 42 41Z',
    prop: 'measuring rule', seller: 'Greta', says: ['I like all four tyres to have the same birthday.', 'I keep the figures. You can keep a copy.', 'New buys you the first say in how it’s run in.', 'Two keys. Count them.'] },
  { name: 'Aurelle', home: 'col', line: 'They will ask what you do for a living, and then where you are going to park.',
    since: 1902, ink: '#4c314e', light: '#f6c993', sign: 'M31 36 Q16 18 32 6 Q46 20 31 36Z M27 40 Q7 41 8 20 Q22 23 27 40Z M36 40 Q39 25 56 19 Q56 40 36 40Z M12 46 Q32 40 52 46 Q43 48 34 54 L30 54 Q23 48 12 46Z',
    prop: 'standard lamp', seller: 'Odile', says: ['The light’s kinder over by the window.', 'Would you call that wear, or a rather nice patina?', 'You pay quite a bit to be first in a book.', 'The pen stays here, I’m afraid.'] },
  { name: 'Brenta', home: 'terra', line: 'Wins everything. Rusts a little on the way home.',
    since: 1919, ink: '#822332', light: '#ffd4ba', sign: 'M7 27 Q33 11 57 26 V47 H50 Q49 32 40 34 Q33 34 33 47 H28 Q27 35 20 35 Q13 35 13 47 H7 Z M8 18 Q36 4 56 18 L56 21 Q32 10 8 22Z M9 52 Q15 48 27 52 T55 52 V56 H9 Z',
    prop: 'cup', seller: 'Nino', says: ['Come this side. Look along the bonnet.', 'I’d take a dent over a blister any day.', 'New paint’s dear. Good metal’s dearer.', 'Go on. I want to see it leave.'] },
  { name: 'Saetta', home: 'terra', line: 'The brochure is loud as well.',
    since: 1951, ink: '#842810', light: '#ffa348', sign: 'M10 27 L37 11 L32 20 L57 10 L43 29 Q38 36 30 36 A12 12 0 1 1 10 27 Z M17 29 A6 6 0 1 0 29 29 A6 6 0 1 0 17 29 Z M13 50 L50 38 L34 49 L9 55Z',
    prop: 'loudspeaker', seller: 'Livia', says: ['I leave the radio out of the conversation.', 'I listen to them cold. Anyone can warm one up.', 'You can spend the difference on a very good radio.', 'I’ll tell next door what that was.'] },
  { name: 'Norrbo', home: 'fjell', line: 'Square, because snow is easier to push that way.',
    since: 1924, ink: '#233f56', light: '#a6e6ff', sign: 'M24 7 L11 24 H17 L7 38 H15 L6 48 H22 V56 H28 V48 H40 L32 38 H38 L29 24 H35 Z M45 15 L37 28 H41 L36 35 L45 45 L42 49 H49 V40 H58 L51 29 H55 Z',
    prop: 'skis', seller: 'Stig', says: ['Try the heater, even in July.', 'I’d like to know how many winters, myself.', 'I’d sooner buy a dry old car than a wet new one.', 'There’s a scraper in the door.'] },
  { name: 'Maypole', home: 'jarvi', line: 'No engine, no noise, no smell. They call that progress and will not be argued with.',
    since: 2008, ink: '#1a4656', light: '#8ffacd', sign: 'M29 8 H35 V56 H29Z M25 14 Q23 35 5 35 L8 25 Q16 24 20 14Z M39 14 Q47 20 52 23 L58 37 Q43 35 39 14Z M25 33 L25 42 Q17 48 13 54 L7 45 Z M39 30 Q44 41 55 42 L50 54 Q39 50 39 30Z',
    prop: 'cable reel', seller: 'Tuuli', says: ['It’s the quiet that sells them.', 'Easy to hear a squeak in one of these.', 'I’d put the saving towards a socket by the gate.', 'Mind the lead.'] },
  { name: 'Kitami', home: 'sakura', line: 'Four-wheel drive since before it was needed.',
    since: 1954, ink: '#213f77', light: '#f5d172', sign: 'M5 43 L20 10 L29 30 L24 37 L19 26 L12 43Z M24 43 L42 13 L59 43 H51 L42 26 L32 43 Z M14 56 Q38 49 33 39 Q51 49 32 56Z',
    prop: 'rucksack', seller: 'Sora', says: ['I buy cars for the way back down.', 'We take them up to the mast. It sorts the brakes out.', 'I like the old one. I know it’s been up the hill.', 'The top gate’s open till six.'] },
  { name: 'Tanigawa', home: 'sakura', line: 'Every new one is only a little angrier than the last.',
    since: 1936, ink: '#6e2344', light: '#ffacab', sign: 'M7 12 H25 L20 32 Q19 41 7 46 V38 Q11 36 12 30Z M30 12 H38 L34 32 Q33 45 22 50 L22 42 Q27 38 27 32Z M44 12 H56 L51 35 H40 Z M32 56 Q41 36 58 42 L58 49 Q45 46 41 56Z',
    prop: 'paper lantern', seller: 'Jun', says: ['Want to see it under the big lights?', 'I like a bill with part numbers on it.', 'With the new one you get to keep all the receipts.', 'Give it a mile to warm through.'] },
  { name: 'Honcho', home: 'sakura', line: 'Bolt it together properly, then let it scream.',
    since: 1949, ink: '#5b2630', light: '#ff9e82', sign: 'M28 8 H36 V16 Q53 18 55 27 H9 Q12 18 28 16Z M9 31 H55 L48 39 H16 Z M20 43 H44 L33 56 H31 Z',
    prop: 'metronome', seller: 'Kei', says: ['There’s a nice echo under the railway.', 'Ask for a quiet minute and listen.', 'The second owner gets the same tune for less.', 'Second arch on the left. Try it.'] },
  { name: 'Sorak', home: 'sakura', line: 'Came late to rallying, and has been early ever since.',
    since: 1967, ink: '#3c3b77', light: '#a2ddff', sign: 'M14 18 L36 6 L54 23 L29 41Z M34 13 L31 32 L46 23 Z M25 39 Q30 50 16 45 L12 50 Q33 59 30 41 Z M12 41 L21 50 L9 56 Z',
    prop: 'windsock', seller: 'Min', says: ['The clock over the door’s five minutes fast.', 'I’ve put the dates in order for you.', 'The first mile costs more than the next thousand.', 'Plenty of time. That clock’s fast.'] },
  { name: 'Fairweather', home: 'island', line: 'They weighed every screw, and sent some of them back.',
    since: 2017, ink: '#2f4a58', light: '#ffd76a', sign: 'M18 35 A14 14 0 0 1 46 35 Z M30 6 H34 V16 H30Z M10 14 L13 11 L20 18 L17 21Z M54 14 L51 11 L44 18 L47 21Z M7 41 Q19 34 32 41 T57 41 V46 Q45 53 32 46 T7 46Z M15 54 H49 V58 H15Z',
    prop: 'weather house', seller: 'Gil', says: ['Put your keys down first. We weigh everything.', 'You sit in the middle. Everybody else has to look past you.', 'The old one weighs the same. We checked.', 'It’s meant to stay dry until four.'] },
  { name: 'Thimble', home: 'coast', line: 'One small car, two big fans, and a lawn that will never be the same.',
    since: 2016, ink: '#23262e', light: '#c9f24b', sign: 'M20 46 L24 19 Q32 5 40 19 L44 46Z M15 49 H49 V57 H15Z M27 21h4v4h-4z M34 21h4v4h-4z M26 29h4v4h-4z M34 29h4v4h-4z M25 37h4v4h-4z M35 37h4v4h-4z',
    prop: 'thimble', seller: 'Hettie', says: ['Hold on to your hat. I mean that.', 'Look underneath. That’s where the clever part is.', 'It comes with a very good vacuum cleaner. It is one.', 'Not near the gravel, please. Not again.'] },
  { name: 'Updraught', home: 'lava', line: 'They wanted to build an aeroplane, and forgot to let it take off.',
    since: 2009, ink: '#4a3327', light: '#ffb163', sign: 'M32 5 L47 23 H38 Q37 43 55 57 Q29 54 27 23 H17Z M11 28 L19 38 H15 Q16 49 24 57 Q8 53 7 38 H4Z',
    prop: 'kite', seller: 'Wren', says: ['Please don’t start it indoors. We like the windows.', 'Everything on it is there for a reason. So is the ladder.', 'Somebody was brave before you. That’s what you save on.', 'Breathe out. Then the belt.'] },
  { name: 'Grumbold', home: 'outback', line: 'Two big cylinders and a long straight road.',
    since: 1911, ink: '#3d2a24', light: '#ffa55c', sign: 'M32 6 L58 30 L32 54 L6 30Z M32 17 L19 30 L32 43 L45 30Z M29 24 H35 V36 H29Z',
    prop: 'saddle', seller: 'Marge', says: ['You will hear it before you see it.', 'It shakes because it is happy.', 'He only sold it because of the neighbours.', 'Hold on with your knees.'] },
  { name: 'Plinth', home: 'mainland', line: 'If it does not fit in, they build it bigger.',
    since: 1948, ink: '#33424a', light: '#ffd35c', sign: 'M8 46 H56 V56 H8Z M14 34 H50 V43 H14Z M20 10 H44 V31 H20Z M26 16 V25 H38 V16Z',
    prop: 'packing case', seller: 'Bram', says: ['Mind your head. No, the other way.', 'It will not fit in your garage. We asked.', 'The ladder is included.', 'It has moved a piano. The piano is fine.'] },
];
export const makerOf = (id: CarId): Maker | undefined => MAKERS.find(m => m.name === CAR_SPEC[id].maker);
/** its cars, in the order of the garage */
export const carsOf = (m: Maker): PrivateCar[] => PRIVATE_CARS.filter(id => CAR_SPEC[id].maker === m.name && !CAR_SPEC[id].soon);

/** Enamel with a folded corner. Kept as a path as well, so that the hall can light it from behind. */
export const PLATE = 'M1 1 H63 V53 L53 63 H1 Z';
export function crest(m: Maker): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg', el = document.createElementNS(ns, 'svg');
  el.setAttribute('viewBox', '0 0 64 64'); el.setAttribute('aria-hidden', 'true');
  for (const [d, fill] of [[PLATE, m.ink], [m.sign, m.light]]) {
    const path = document.createElementNS(ns, 'path'); path.setAttribute('d', d); path.setAttribute('fill', fill); path.setAttribute('fill-rule', 'evenodd'); el.appendChild(path);
  }
  return el;
}
