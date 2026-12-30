/** The Saturday paper: cars for sale with two lines from their owners, somebody to haggle with, and a box of second-hand parts. A week's paper is always the same, however often it is opened. */
import { CARS, CAR_SPEC } from '../../contracts.ts';
import { Rng, hash01, hash32, seedFromText } from '../rng.ts';
import { apart, forSale, lineOf, type PrivateCar, odd } from './cars.ts';
import { makerOf, carsOf, type Maker } from './makers.ts';
import { COLOURS, asSold, colourOf, shownIn } from './paint.ts';
import { canHave, FAULT, FAULTS, TROUBLE, type FaultId } from './faults.ts';
import { NOW, mileage, newFit, nameOf, scrap, troubles, usual, worth, type Motor } from './motor.ts';
import { GROUPS, type GroupId } from './parts.ts';

export interface Ad {
  motor: Motor; ask: number;
  /** below this the owner keeps it. Nobody is told */ floor: number;
  owner: string; lines: [string, string];
  /** the car has been on the ramp */ seen?: true;
  /** they have met half-way, and that was it */ firm?: true;
  /** sold, or its owner has hung up */ gone?: 'sold' | 'insulted';
}

const OWNERS = ['Mr Pottle', 'Mrs Whiting', 'Norman', 'Doreen', 'The vicar', 'A farmer', 'Mr Ogilvy', 'Beryl', 'Clive from the garage', 'Auntie Jean', 'Mr Fernsby', 'Young Kevin', 'Mrs Birtwhistle', 'The postman', 'Captain Moss', 'Geoff', 'Mr and Mrs Lamb', 'The dentist'] as const;
/** first lines: for a car that has been looked after, for one that has not, and for one that costs as much as a house */
const TIDY = ['One careful owner. Several others.', 'Only driven to church, and we are not religious.', 'Kept in a dry barn with a deaf dog.', 'Washed every Sunday, also when it rained.', 'The family says it has to go. It does go, too.', 'Bought new by my father. He kept the ribbon.', 'Always started, apart from Tuesdays.', 'Full service history, some of it legible.', 'Garaged. The rest of us live outside.', 'Selling because of twins.'] as const;
const TIRED = ['Runs well downhill.', 'Barn find. We are keeping the barn.', 'Ideal for somebody with a shed and patience.', 'Belonged to the vicar, who had faith.', 'Was fine when I parked it, in spring.', 'Some hens to be moved before collection.', 'Drove it here myself. Took the bus home.', 'Easy project. I have been saying so for six years.', 'More car than you would think at this price. Less than you would hope.', 'Starts first time on the third day.'] as const;
const GRAND = ['Number four of not many.', 'Has been sideways in eleven countries.', 'My accountant would like to meet its next owner.', 'No time-wasters. I waste my own.', 'It was this or the house. It is now the car.', 'Used as intended. Sorry.', 'Comes with a box of cups and one glove.'] as const;
/** and the second one, when there is nothing to confess */
const HONEST = ['Nothing wrong with it. I have looked.', 'Drives as it should. No jokes, sorry.', 'You will find nothing. The last three did not.', 'All it needs is somebody to drive it.', 'Four good tyres and a clear conscience.'] as const;

/** Its owner keeps it in this state: 0 in cotton wool, 1 in a hedge */
export function find(id: PrivateCar, rng: Rng, neglect: number, side?: -1 | 1): Motor {
  return drawCar(id, rng, neglect, side).motor;
}
function drawCar(id: PrivateCar, rng: Rng, neglect: number, side: -1 | 1 = rng.chance(0.5) ? 1 : -1) {
  const { years, humble } = lineOf(id), year = rng.int(years[0], years[1]), paint = asSold(id, rng.pick(COLOURS)[0]);
  const m: Motor = { id, year, miles: Math.round(usual(year) * rng.range(0.45, 0.8 + 0.75 * neglect) / 100) * 100, paint, paid: 0, ills: {}, known: [], side, parts: {}, fitted: [], set: {}, fit: newFit() };
  const many = Math.round(neglect * (humble ? 5 : 4) + rng.range(-0.6, 0.9)), left = FAULTS.filter(f => canHave(id, f));
  for (let i = 0; i < many; i++) { const f = left.splice(rng.int(0, left.length - 1), 1)[0]!; m.ills[f] = f === 'lamp' ? 1 : Math.min(1, Math.round((rng.range(TROUBLE + 0.03, 0.5) + neglect * rng.range(0, 0.48)) * 100) / 100); }
  for (const f of ['tyres', 'dampers', 'discs', 'clutch', 'engine'] as const) if (!m.ills[f] && canHave(id, f)) m.ills[f] = Math.round(rng.range(0.02, 0.2) * 100) / 100;
  // A door used to take the place of a random second line. Keep both draws in step.
  const odd = rng.chance(neglect * 0.3);
  if (odd && !lineOf(id).doorless) m.door = true;
  return { motor: m, odd };
}

const round = (x: number) => (x < 400 ? Math.round(x / 5) * 5 : x < 3000 ? Math.round(x / 25) * 25 : x < 20000 ? Math.round(x / 100) * 100 : Math.round(x / 500) * 500);

/** what may be offered for it, and a guess at what it fetches */
function advert({ motor: m, odd }: ReturnType<typeof drawCar>, rng: Rng, mood: number, taken: Set<string>, draw = lineOf(m.id).price): Ad {
  const fresh = <T extends string>(all: readonly T[]): T => { const left = all.filter(x => !taken.has(x)), x = rng.pick(left.length ? left : all); taken.add(x); return x; };
  const bad = troubles(m), told = bad.length ? rng.pick(bad.slice(0, 3)) : null, dear = draw > 12000, value = worth(m), ask = Math.max(scrap(m.id) + 10, round(value * mood));
  const { said, diesel } = lineOf(m.id), second = told ? fresh(FAULT[told].hints).replace('{side}', m.side < 0 ? 'left' : 'right') : m.door ? 'One door is from another car. It gets on well with the others.' : odd ? 'Plenty of fresh air.' : fresh(HONEST);
  return { motor: m, ask, floor: Math.min(ask, round(Math.max(dealer(m), ask * rng.range(0.72, 0.94)))), owner: fresh(OWNERS), lines: [said && (rng.chance(0.6) || diesel) ? said : fresh(dear && rng.chance(0.7) ? GRAND : bad.length > 1 ? TIRED : TIDY), second] };
}

/** nobody has to begin with more than this */
export const CHEAP = 230;
/** The first edition ran up to the Twostep. Old saves remember a bid by column number.
 * Later cars go in the last space, so nobody buys another car on the strength of it. */
const firstEdition = new Set(CARS.slice(0, CARS.indexOf('twostep') + 1));
// Old books kept the column, not the car. Reproduce that draw, including the
// choice of a grand or an ordinary first line, up to the next Saturday only.
const BEFORE: Partial<Record<PrivateCar, number>> = {
  vesper: 4800, tarn: 6400, trophee: 88000, dorata: 64000, lama: 18500, dado: 4200, bock: 15500, fubuki: 5900, oni: 7900, baram: 16500,
  pip: 420, bull: 2600, bogey: 2100, citizen: 5400, errand: 1450, dripper: 3100, teatime: 6800, twostep: 17500,
  biscuit: 1900, flatpack: 2400, cricket: 7800, turnip: 1250, ladybird: 1650, cabbage: 1750, moonster: 48000, curvy: 2800, passe: 1850, blur: 8700, chaperone: 3200,
};
export const markedDown = (m: Motor) => (BEFORE[m.id] ?? 0) > lineOf(m.id).price;
// Only the last space grew between the village paper, the first dealer and the next four.
// Freeze those lists in draw order. The last preview already wrote the id in every column.
// `garage` is the village paper with today's prices, as it was before there were dealers.
const CROSS: PrivateCar[] = ['biscuit', 'flatpack', 'cricket', 'turnip', 'ladybird', 'cabbage', 'moonster'];
const EXTRA = { village: [], garage: [], first: [...CROSS, 'chaperone'], four: [...CROSS, 'curvy', 'passe', 'blur', 'chaperone'] } satisfies Record<string, PrivateCar[]>;
export type Paper = keyof typeof EXTRA | 'trade' | 'current';
/** `reach`: about as much as the reader could pay. Far dearer cars are rare, but there is always something to dream of */
export function printPaper(seed: number, week: number, reach: number, edition: Paper = 'current', last?: PrivateCar): Ad[] {
  const price = (id: PrivateCar) => edition !== 'current' && edition !== 'garage' ? BEFORE[id] ?? lineOf(id).price : lineOf(id).price;
  const rng = new Rng(hash32(seed, week), 7), stock = forSale(), all = stock.filter(id => firstEdition.has(id)), humble = all.filter(id => lineOf(id).humble), rest = all.filter(id => !lineOf(id).humble), taken = new Set<string>(), ads: Ad[] = [];
  const count = rng.int(4, 6), plenty = Math.max(1200, reach) * 1.6, dream = rng.pick([...rest].sort((a, b) => price(b) - price(a)).slice(0, 4));
  // always a banger that anybody can pay
  let first = advert(drawCar(rng.pick(humble), rng, rng.range(0.45, 1)), rng, rng.range(0.85, 1.2), taken); if (first.ask > CHEAP) { first.ask = CHEAP - rng.int(0, 6) * 5; first.floor = Math.min(first.floor, first.ask); }
  while (dealer(first.motor) > first.floor && first.motor.miles < 4e5) first.motor.miles = Math.round(first.motor.miles * 1.1 / 100) * 100; /* so cheap for a reason, or the dealer would have been there first */ ads.push(first);
  if (week < 3 || rng.chance(0.45)) ads.push(advert(drawCar(rng.pick(humble), rng, rng.range(0, 0.6)), rng, rng.range(0.85, 1.35), taken));
  // a proper car that has stood in a barn for too long: the cheapest way to one, for whoever has more patience than pounds
  if (week > 1 && rng.chance(0.65)) { const id = rng.weighted(rest.filter(q => price(q) < 9000), q => (lineOf(q).often ?? 1) * Math.min(1, plenty / price(q))); ads.push(advert(drawCar(id, rng, rng.range(1, 1.35)), rng, rng.range(0.7, 0.95), taken)); }
  while (ads.length < count) {
    const used = ads.map(a => a.motor.id), id = ads.length === count - 1 && !used.includes(dream) && rng.chance(0.5) ? dream : rng.weighted(rest, id => (lineOf(id).often ?? 1) * Math.min(1, plenty / price(id)) ** 1.3 * (used.includes(id) ? price(id) > 12000 ? 0 : 0.15 : 1));
    ads.push(advert(drawCar(id, rng, rng.range(0, 1) ** 1.3), rng, rng.range(0.82, 1.4), taken, price(id)));
  }
  for (let i = ads.length - 1; i > 0; i--) { const j = rng.int(0, i); [ads[i], ads[j]] = [ads[j]!, ads[i]!]; }
  if (ads.length < 6 && week > 2 && rng.chance(0.6)) {
    const more = edition === 'trade' || edition === 'current' ? stock.filter(id => !firstEdition.has(id) && !apart(id)) : EXTRA[edition];
    if (more.length) {
      // Something out of the ordinary turns up by a draw of its own, and leaves every other column as it was: a bike or a truck now and then, a Gale once in a long while
      const drawn = rng.pick(more), luck = edition === 'current' && !last ? hash01(seed, week, 907) : 1, others = stock.filter(odd), id = luck < 0.02 ? 'gale' : luck < 0.34 ? others[(hash32(seed, week * 7) >>> 0) % others.length]! : last && more.includes(last) ? last : drawn;
      ads.push(advert(drawCar(id, rng, rng.range(0.05, 0.8)), rng, rng.range(0.9, 1.35), taken, price(id)));
    }
  }
  // Two owners of the same model can insist on the same line, or exhaust
  // the hints for a fault. Edit the copy only once all six places are settled.
  const printed = new Set<string>();
  for (const { motor: m, lines } of ads) {
    if (printed.has(lines[0])) {
      const spare = (troubles(m).length > 1 ? TIRED : TIDY).find(s => !taken.has(s))!;
      taken.add(spare); lines[0] = (lineOf(m.id).diesel ? 'Diesel. ' : '') + spare;
    }
    if (printed.has(lines[1])) {
      const fault = troubles(m)[0], subject = fault ? FAULT[fault].thing.toLowerCase() : m.door ? 'odd door' : 'car';
      lines[1] = ['Ask about the ', 'Have a look at the ', 'Bring a friend to see the ', 'Happy to discuss the ', 'I can explain the ']
        .map(start => start + subject + '.').find(s => !printed.has(s))!;
    }
    printed.add(lines[0]); printed.add(lines[1]);
  }
  // Resolve the last two figures after the draw. Saved bids still refer to the same columns and prices.
  if (edition !== 'village' && edition !== 'garage' && edition !== 'first') for (const ad of ads) readClock(ad.motor, seed, week);
  return ads;
}

/** What somebody who knows cars takes to look under this one: a flask of tea, a torch, and this */
export const lookFee = (ask: number): number => Math.min(350, Math.max(12, round(ask * 0.03 + 8)));
/** It has been on the ramp: every fault has a name now, and its owner knows that we know */
export function look(ad: Ad): FaultId[] { const all = troubles(ad.motor), news = all.filter(f => !ad.motor.known.includes(f)); ad.motor.known.push(...news); ad.seen = true; if (news.length) ad.floor = Math.min(ad.floor, round(Math.max(scrap(ad.motor.id), worth(ad.motor)))); return news; }

export type Answer = 'taken' | 'halfway' | 'insulted';
/** One offer, one answer. Afterwards the price is what it is */
export function haggle(ad: Ad, offer: number): Answer {
  if (offer >= ad.floor) { ad.ask = Math.min(ad.ask, offer); ad.firm = true; return 'taken'; }
  if (offer >= ad.floor * 0.8) { ad.ask = Math.max(ad.floor, round((offer + ad.ask) / 2)); ad.firm = true; return 'halfway'; }
  ad.gone = 'insulted'; return 'insulted';
}
export const REPLY: Record<Answer, readonly string[]> = {
  taken: ['Go on, then. Cash.', 'Done. Mind the hens on your way out.', 'You drive a hard bargain. Let us hope you drive better than that.', 'Yes. Quickly, before I look at it again.'],
  halfway: ['Let us meet in the middle, like civilised people.', 'I will come down a bit. You come up a bit.', 'Half-way, and I throw in the air freshener.', 'My last word. I have used up all the others.'],
  insulted: ['I shall pretend this conversation never took place.', 'For that money you can have the ashtray.', 'Good evening.', 'I would sooner give it to the hens.'],
};

/** Three kinds of parts, second-hand: whoever fits one of them this week pays half */
export function printShelf(seed: number, week: number): GroupId[] { const rng = new Rng(hash32(seed, week), 11), left = GROUPS.filter(g => g !== 'extinguisher'), out: GroupId[] = []; for (let i = 0; i < 3; i++) out.push(left.splice(rng.int(0, left.length - 1), 1)[0]!); return out; }

/** Somebody has read our own advertisement. Now and then nobody does */
export interface Caller { who: string; sum: number }
/** for so many weeks after it was bought people ask why it is for sale again, and offer less. Without that one could live on the paper alone, better than by driving */
export const ASKED = 8;
const trust = ({ since }: Motor, week: number): number => (since === undefined ? 1 : 1 - 0.2 * Math.max(0, 1 - (week - since) / ASKED));
// Everybody in the village read the same advert. A buyer will allow for work since,
// and a private buyer might go a tenner over for a car they have known for eight weeks.
// Even with six cars that pays less per week than an empty ice-cream van.
export const GOODWILL = 10;
const bid = (m: Motor, sum: number, extra = 0) => Math.min((m.outlay ?? Infinity) + extra, Math.max(scrap(m.id), round(sum)));
export function caller(m: Motor, seed: number, week: number): Caller | null { const rng = new Rng(hash32(seed, week * 97 + m.miles), 13); return rng.chance(0.8) ? { who: rng.pick(OWNERS), sum: bid(m, worth(m) * rng.range(0.8, 1.06) * trust(m, week), trust(m, week) === 1 ? GOODWILL : 0) } : null; }
/** what the dealer in the village gives for it, now, without looking up */
export function dealer(m: Motor): number { return bid(m, worth(m) * 0.7); }
/** "1984 Wade Pip, brown, 78,000 miles" */
export const headline = (m: Motor): string => `${m.year} ${nameOf(m.id)}, ${colourOf(m.paint)}, ${mileage(m)}`;

function readClock(m: Motor, seed: number, week: number): void {
  const n = hash32(seed ^ m.miles, week + seedFromText(m.id)) >>> 0;
  m.miles += Math.floor(n % 90 / 9) * 10 + n % 9 + 1;
  m.partMile = (n >>> 8) % 1609;
}

/** The forecourt gets its own draw. Looking in the paper, or buying another model, never changes a car here. */
export interface Offer { motor: Motor; price: number; used: boolean; week: number; seed: number }
/** The dealer pays the insurer. The driver is good for the first £250 of any damage. */
export const EXCESS = 250;
export const COVER = { used: 4, new: 8 } as const;
/** Last year’s drawings, right down to the last nut. It keeps the age and equipment of that model. */
export const rebuilt = (id: PrivateCar): boolean => NOW - lineOf(id).years[1] > 10;
export function listPrice(id: PrivateCar): number {
  // A clean start and twice the cover. A works rebuild buys the same thing.
  return Math.ceil(lineOf(id).price * 1.65 / 100) * 100;
}

/** One or two cars on the forecourt. A very small works takes its own car back every week. */
export function forecourt(maker: Maker, seed: number, week: number): PrivateCar[] {
  const all = carsOf(maker).filter(id => !lineOf(id).newOnly), ids = all.filter(id => !apart(id)), rest = all.filter(apart), extra = rest.length ? [rest[(hash32(seed, week * 3 + 1) >>> 0) % rest.length]!] : []; // one bike or truck beside the cars
  if (ids.length < 2) return [...ids, ...extra];
  const r = new Rng(hash32(seed, week), seedFromText(maker.name)), first = r.int(0, ids.length - 1);
  return [...ids.filter((_, i) => i === first || i === (first + 1) % ids.length && (ids.length > 2 || r.chance(0.45))), ...extra];
}

/** A used price includes the ramp and the guarantee. Even mending everything free would leave nothing in it for a trader. */
export function quote(id: PrivateCar, used: boolean, seed: number, week: number, colour = COLOURS[shownIn(id)]![0]): Offer | null {
  const maker = makerOf(id);
  if (!maker || !(used ? forecourt(maker, seed, week) : carsOf(maker)).includes(id)) return null;
  if (!used) {
    const motor: Motor = { id, year: lineOf(id).years[1], paint: asSold(id, colour), miles: 0, paid: 0, ills: {}, known: [], side: 1, parts: {}, fitted: [], set: {}, fit: newFit() };
    return { motor, price: listPrice(id), used, week, seed };
  }
  const r = new Rng(hash32(seed, week), seedFromText(id)), motor = find(id, r, r.range(0.08, 0.48));
  delete motor.door;
  // The foreman will let a dent or a slow change go, but never a leak, a bad brake or a bald tyre.
  for (const f of troubles(motor)) {
    if (motor.ills[f]! < 0.5 && (f === 'body' || f === 'synchros' || f === 'exhaust')) motor.known.push(f);
    else delete motor.ills[f];
  }
  const price = round(Math.max(1.15 * lineOf(id).price, 1.22 * worth({ ...motor, ills: {} })));
  readClock(motor, seed, week);
  return { motor, price, used, week, seed };
}

/** A new mechanical fault is put right at the end of the road. What was on the ticket, knocks, tyres and brakes stay with the buyer. */
export function covered(m: Motor, week: number, f: FaultId, before: number, after: number): boolean {
  return week <= (m.guarantee ?? 0) && before < TROUBLE && after >= TROUBLE &&
    (f === 'engine' || f === 'synchros' || f === 'clutch' || f === 'dampers' || f === 'wiring');
}
