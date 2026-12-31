/**
 * Anybody in the house can send anything to the table, by mistake or for fun. Only what a page of this game would say is let through: the other
 * player's page believes what it is told.
 */
import { CAR_SPEC, CO_DRIVERS, HORN_KINDS, HOUSE_CARS, LOOKS, PLACES, SURFACE_COUNT, TRICKS, TYRES, WRAPS, type SimEvent, type StageSpec } from '../contracts.ts';
import { bodyKey, monster } from '../shared/monsters.ts';
import { isName } from '../shared/names.ts';
import { readBuild } from '../shared/build.ts';
import * as party from './party.ts';
import { properRoad } from './road.ts';
import type { Entry, FromGuest } from './table.ts';

/** what can stand in a garage today */ const SEEN = HOUSE_CARS.filter(id => !CAR_SPEC[id].soon);
type Loose = Record<string, unknown>;
const thing = (x: unknown): x is Loose => typeof x === 'object' && x !== null && !Array.isArray(x);
const number = (x: unknown, from = -1e7, to = 1e7): x is number => typeof x === 'number' && x >= from && x <= to;
const whole = (x: unknown, from: number, to: number) => number(x, from, to) && Number.isInteger(x);
const text = (x: unknown, longest = 120): x is string => typeof x === 'string' && x.length > 0 && x.length <= longest;
const colour = (x: unknown) => typeof x === 'string' && /^#([0-9a-f]{3}){1,2}$/i.test(x);
const one = (list: readonly unknown[], x: unknown) => list.includes(x);
const point = (x: unknown) => Array.isArray(x) && x.length === 3 && x.every(v => number(v));

const entry = (x: unknown): x is Entry => thing(x) && (x.ways === undefined || x.ways === true) && one(SEEN, x.car) && (x.tyres === 'team' || one(TYRES, x.tyres)) && one(HORN_KINDS, x.horn) && whole(x.metal, 0, 2) && (x.real === undefined || typeof x.real === 'boolean') && (x.mate === undefined || one(CO_DRIVERS, x.mate))
  && thing(x.livery) && colour(x.livery.primary) && colour(x.livery.secondary) && colour(x.livery.accent) && whole(x.livery.number, 0, 9999) && one(WRAPS, x.livery.wrap)
  && (x.livery.body === undefined || typeof x.car === 'string' && monster(x.car) && bodyKey(x.livery.body));
const stage = (x: unknown): x is StageSpec => thing(x) && text(x.id) && (x.id.endsWith('-back') ? x.back === true : x.back === undefined) && text(x.name) && one(PLACES, x.place) && one(LOOKS, x.look) && whole(x.seed, 0, 2 ** 32 - 1) && number(x.length, 200, 40000) && number(x.difficulty, 0, 1);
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

export function proper(m: unknown): m is FromGuest | { t: 'bye' } {
  if (!thing(m)) return false;
  switch (m.t) {
    case 'hello': return text(m.key) && entry(m.entry);
    case 'entry': return entry(m.entry);
    case 'stage': return stage(m.spec);
    case 'ready': return typeof m.on === 'boolean';
    case 'loaded': case 'out': return number(m.race);
    case 'done': return number(m.race) && number(m.time, 0);
    case 'event': return number(m.race) && event(m.event);
    case 'ping': return number(m.at, 0, Infinity);
    case 'bye': return true;
    default: return false;
  }
}

// ---- the table that the host's game keeps (party.ts). The host may be a stranger as well: what it says is looked at like everything else
const car = (x: unknown): x is party.Entry => entry(x) && (x as unknown as Loose).ways === undefined && x.real === undefined, build = (x: unknown) => x === '' || typeof x === 'string' && x.length < 80 && readBuild(x) !== null, race = (x: unknown) => whole(x, 0, 1e9);
export function properFromGuest(m: unknown): m is party.FromGuest {
  if (!thing(m)) return false;
  switch (m.t) {
    case 'hello': return text(m.key) && build(m.build) && isName(m.name) && car(m.entry);
    case 'entry': return car(m.entry);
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
const seat = (x: unknown): x is party.Seat | null => x === null || thing(x) && isName(x.name) && car(x.entry) && [x.here, x.ready, x.loaded, x.out].every(b => typeof b === 'boolean') && (x.time === null || number(x.time, 0)) && whole(x.wins, 0, 1e6);
const list = (x: unknown, each: (y: unknown) => boolean): x is unknown[] => Array.isArray(x) && x.length > 0 && x.length <= party.MOST && x.every(each);
export function properFromHost(m: unknown): m is party.ToGuest {
  if (!thing(m)) return false;
  switch (m.t) {
    case 'party': { const p = m.party; return thing(p) && list(p.seats, seat) && whole(m.you, 0, p.seats.length - 1) && p.seats[m.you as number] !== null && (p.road === null || properRoad(p.road)) && typeof p.real === 'boolean' && one(['lobby', 'loading', 'race'], p.phase) && (p.cars === null || list(p.cars, c => c === null || car(c))) && race(p.race) && number(p.go, 0, 1e13); }
    case 'no': return one(['build', 'full'], m.why) && build(m.build);
    case 'event': return race(m.race) && whole(m.from, 0, party.MOST - 1) && event(m.event);
    case 'pong': return number(m.at, 0, 1e13) && number(m.now, 0, 1e13);
    case 'taken': case 'gone': return true;
    default: return false;
  }
}
