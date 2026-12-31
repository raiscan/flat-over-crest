/**
 * Anybody can send anything over a line, by mistake or for fun, and the host may be a stranger as well. Only what this game would say is let through:
 * the others believe what they are told. No message holds words that reach the screen.
 */
import { CAR_SPEC, CO_DRIVERS, HORN_KINDS, HOUSE_CARS, SURFACE_COUNT, TRICKS, TYRES, WRAPS, type SimEvent } from '../contracts.ts';
import { bodyKey, monster } from '../shared/monsters.ts';
import { isName } from '../shared/names.ts';
import { readBuild } from '../shared/build.ts';
import { MOST, type Entry, type FromGuest, type Seat, type ToGuest } from './party.ts';
import { properRoad } from './road.ts';

/** what can stand in a garage today */ const SEEN = HOUSE_CARS.filter(id => !CAR_SPEC[id].soon);
type Loose = Record<string, unknown>;
const thing = (x: unknown): x is Loose => typeof x === 'object' && x !== null && !Array.isArray(x);
const number = (x: unknown, from = -1e7, to = 1e7): x is number => typeof x === 'number' && x >= from && x <= to;
const whole = (x: unknown, from: number, to: number) => number(x, from, to) && Number.isInteger(x);
const text = (x: unknown, longest = 120): x is string => typeof x === 'string' && x.length > 0 && x.length <= longest;
const colour = (x: unknown) => typeof x === 'string' && /^#([0-9a-f]{3}){1,2}$/i.test(x);
const one = (list: readonly unknown[], x: unknown) => list.includes(x);
const point = (x: unknown) => Array.isArray(x) && x.length === 3 && x.every(v => number(v));

const entry = (x: unknown): x is Entry => thing(x) && one(SEEN, x.car) && (x.tyres === 'team' || one(TYRES, x.tyres)) && one(HORN_KINDS, x.horn) && whole(x.metal, 0, 2) && (x.mate === undefined || one(CO_DRIVERS, x.mate))
  && thing(x.livery) && colour(x.livery.primary) && colour(x.livery.secondary) && colour(x.livery.accent) && whole(x.livery.number, 0, 9999) && one(WRAPS, x.livery.wrap)
  && (x.livery.body === undefined || typeof x.car === 'string' && monster(x.car) && bodyKey(x.livery.body));
function event(x: unknown): x is SimEvent {
  if (!thing(x)) return false;
  switch (x.type) {
    case 'impact': return whole(x.kind, -1, 10) && number(x.speed) && point(x.pos) && point(x.normal);
    case 'land': return number(x.speed);
    case 'splash': return number(x.size) && point(x.pos);
    case 'shift': return whole(x.from, -1, 9) && whole(x.to, -1, 9);
    case 'backfire': case 'flick': return true;
    case 'trick': return one(TRICKS, x.what) && number(x.size, 0, 1) && point(x.pos);
    case 'scrape': return number(x.speed) && point(x.pos) && whole(x.surface, 0, SURFACE_COUNT - 1);
    default: return false;
  }
}

const build = (x: unknown) => x === '' || typeof x === 'string' && x.length < 80 && readBuild(x) !== null, race = (x: unknown) => whole(x, 0, 1e9);
export function properFromGuest(m: unknown): m is FromGuest {
  if (!thing(m)) return false;
  switch (m.t) {
    case 'hello': return text(m.key) && build(m.build) && isName(m.name) && entry(m.entry);
    case 'entry': return entry(m.entry);
    case 'road': return properRoad(m.road);
    case 'real': case 'ready': return typeof m.on === 'boolean';
    case 'loaded': case 'out': return race(m.race);
    case 'done': return race(m.race) && number(m.time, 0);
    case 'event': return race(m.race) && event(m.event);
    case 'ping': return number(m.at, 0, 1e13);
    case 'bye': return true;
    default: return false;
  }
}
const seat = (x: unknown): x is Seat | null => x === null || thing(x) && isName(x.name) && entry(x.entry) && [x.here, x.ready, x.loaded, x.out].every(b => typeof b === 'boolean') && (x.time === null || number(x.time, 0)) && whole(x.wins, 0, 1e6);
const list = (x: unknown, each: (y: unknown) => boolean): x is unknown[] => Array.isArray(x) && x.length > 0 && x.length <= MOST && x.every(each);
/** a race has a car for every seat that is in it, ours too unless we sit it out */
const begun = (seats: (Seat | null)[], cars: unknown, you: number) => Array.isArray(cars) && cars.length === seats.length && (cars[you] !== null || seats[you]!.out);
export function properFromHost(m: unknown): m is ToGuest {
  if (!thing(m)) return false;
  switch (m.t) {
    case 'party': { const p = m.party; return thing(p) && list(p.seats, seat) && whole(m.you, 0, p.seats.length - 1) && p.seats[m.you as number] !== null && (p.phase === 'lobby' || begun(p.seats as (Seat | null)[], p.cars, m.you as number) && p.road !== null) && (p.road === null || properRoad(p.road)) && typeof p.real === 'boolean' && one(['lobby', 'loading', 'race'], p.phase) && (p.cars === null || list(p.cars, c => c === null || entry(c))) && race(p.race) && number(p.go, 0, 1e13); }
    case 'no': return one(['build', 'full'], m.why) && build(m.build);
    case 'event': return race(m.race) && whole(m.from, 0, MOST - 1) && event(m.event);
    case 'pong': return number(m.at, 0, 1e13) && number(m.now, 0, 1e13);
    case 'taken': case 'gone': return true;
    default: return false;
  }
}
