/** The table that the host's own game keeps: who sits there, when a race starts and who has won it. No line and no clock but the test's own. */
import { describe, expect, test } from 'bun:test';
import { otherWay, STAGES } from '../../src/stage/stages.ts';
import { roadOf } from '../../src/net/atlas.ts';
import { properFromGuest, properFromHost } from '../../src/net/proper.ts';
import { first, LEAD, PartyHost, PATIENCE, SEATS, SLOWEST, type Entry, type FromGuest, type Hello, type Party, type ToGuest } from '../../src/net/party.ts';
import { NAMES } from '../../src/shared/names.ts';

const BUILD = 'd0866477cb721e9444ce5967af4bba2966ce1475 2026-12-31', entry: Entry = { car: 'vesper', livery: { primary: '#fff', secondary: '#000', accent: '#f00', number: 7, wrap: 'none' }, metal: 0, tyres: 'gravel', horn: 'own' };
const hello = (key: string, more: Partial<Hello> = {}): Hello => ({ t: 'hello', key, build: BUILD, name: key.charCodeAt(0), entry, ...more });
function table(seats = 2, guests = seats - 1) {
  let time = 1000; const heard: [number, ToGuest][] = [], host = new PartyHost(() => time, (seat, m) => heard.push([seat, structuredClone(m)]), BUILD, seats), p = host.party;
  for (let i = 0; i <= guests; i++) host.enter(hello('abcdefgh'[i]!));
  const all = (m: FromGuest) => p.seats.forEach((s, i) => { if (s) host.hear(i, m); });
  return { host, p, heard, all, pick: (n = 0) => host.hear(0, { t: 'road', road: { stage: n, back: false } }), ready: () => all({ t: 'ready', on: true }), loaded: () => all({ t: 'loaded', race: p.race }), pass(ms: number) { time += ms; host.tick(); }, get time() { return time; } };
}

test('two places are open for now', () => { expect(SEATS).toBe(2); });

describe.each([2, 5])('a table for %d', seats => {
  test('all sit down, one more does not, and everybody sees everybody', () => {
    const { host, heard, p } = table(seats, 0); for (let i = 1; i < seats; i++) expect(host.enter(hello('abcde'[i]!, { entry: { ...entry, car: 'dorata' } }))).toBe(i); expect(host.enter(hello('x'))).toBe('full');
    for (let i = 0; i < seats; i++) { const last = heard.filter(([seat, m]) => seat === i && m.t === 'party').at(-1)![1] as { you: number; party: Party }; expect(last.you).toBe(i); expect(last.party.seats.map(s => s!.entry.car)).toEqual(['vesper', ...Array(seats - 1).fill('dorata')]); expect(last.party).toEqual(p); }
  });
  test('a race: all ready, all loaded, one clock, one winner', () => {
    const t = table(seats), { host, p } = t; t.ready(); expect(p.phase).toBe('lobby'); // no road yet
    t.pick(); expect(p.seats.map(s => s!.ready)).toEqual([true, ...Array(seats - 1).fill(false)]); // a new road asks the others again
    t.ready(); expect(p.phase).toBe('loading'); expect(p.race).toBe(1);
    host.hear(0, { t: 'loaded', race: 0 }); expect(p.seats[0]!.loaded).toBe(false); // an answer to an older race
    for (let i = 0; i < seats; i++) { expect(p.phase).toBe('loading'); host.hear(i, { t: 'loaded', race: 1 }); } expect(p.phase).toBe('race'); expect(p.go).toBe(t.time + LEAD);
    for (let i = seats - 1; i >= 0; i--) { expect(first(p)).toBeNull(); expect(p.phase).toBe('race'); host.hear(i, { t: 'done', race: 1, time: 100 + i }); }
    expect(p.phase).toBe('lobby'); expect(first(p)).toBe(0); expect(p.seats.map(s => s!.wins)).toEqual([1, ...Array(seats - 1).fill(0)]);
    t.ready(); expect(p.race).toBe(2); expect(p.seats.every(s => s!.time === null && !s!.out)).toBe(true); // the same road again
  });
  test('the same time is a dead heat, and nobody home is no winner', () => {
    const t = table(seats), { host, p } = t; t.pick(); t.ready(); t.loaded(); t.all({ t: 'done', race: 1, time: 90 }); expect(p.phase).toBe('lobby'); expect(first(p)).toBeNull(); expect(p.seats.every(s => s!.wins === 0)).toBe(true);
    t.ready(); t.loaded(); t.all({ t: 'out', race: 2 }); expect(p.phase).toBe('lobby'); expect(first(p)).toBeNull(); void host;
  });
  test('the cars of a race and whether they are real ones are settled when it starts', () => {
    const t = table(seats), { host, p } = t, last = seats - 1; expect(p.cars).toBeNull(); t.pick(1); t.ready(); expect(p.phase).toBe('loading');
    host.lost(last); expect(host.enter(hello('abcde'[last]!, { entry: { ...entry, car: 'piggyback' } }))).toBe(last); host.hear(0, { t: 'entry', entry: { ...entry, car: 'royal' } }); host.hear(0, { t: 'real', on: true });
    expect(p.seats[last]!.entry.car).toBe('piggyback'); expect(p.cars!.map(c => c!.car)).toEqual(Array(seats).fill('vesper')); expect(p.real).toBe(false);
    t.all({ t: 'out', race: 1 }); expect(p.phase).toBe('lobby'); expect(p.real).toBe(true); t.ready(); expect(p.cars![0]!.car).toBe('royal'); expect(p.cars![last]!.car).toBe('piggyback');
  });
  test('giving up and lost lines never leave anybody waiting', () => {
    const t = table(seats), { host, p } = t, last = seats - 1, key = 'abcde'[last]!; t.pick(1); t.ready(); for (let i = 1; i < seats; i++) host.hear(i, { t: 'out', race: 1 }); expect(p.phase).toBe('lobby'); // while loading, and only one is left: back for all
    t.ready(); t.loaded(); host.lost(last); expect(p.phase).toBe('race'); expect(host.enter(hello(key))).toBe(last); expect(p.seats[last]!.here).toBe(true); // a short break: the old seat
    host.lost(last); t.pass(PATIENCE + 1); expect(p.seats[last]).toBeNull(); expect(p.phase).toBe('race');
    for (let i = 0; i < last; i++) host.hear(i, { t: 'done', race: 2, time: 90 + i }); expect(p.phase).toBe('lobby'); expect(first(p)).toBe(0); expect(p.seats[0]!.wins).toBe(1);
    expect(host.enter(hello('z'))).toBe(last); expect(p.seats.every(s => s!.wins === 0)).toBe(true); // somebody new: all start at nil
  });
  test('nobody waits for ever for a computer that does not get its road ready', () => {
    const t = table(seats), { host, p } = t; t.pick(1); t.ready(); t.pass(200_000); expect(p.phase).toBe('loading'); // all are still at it: old computers
    host.hear(0, { t: 'loaded', race: 1 }); t.pass(SLOWEST - 1000); expect(p.phase).toBe('loading'); t.pass(1001); expect(p.phase).toBe('lobby');
    t.ready(); expect(p.phase).toBe('loading'); t.pass(50_000); expect(p.phase).toBe('loading'); // and the next one has its own time
  });
  test('the host leaves: everybody else hears it', () => {
    const t = table(seats); t.heard.length = 0; t.host.leave(0); expect(t.heard).toEqual(Array.from({ length: seats - 1 }, (_, i) => [i + 1, { t: 'gone' }]));
  });
});

test('whoever comes during a race is in the next one', () => {
  const t = table(5, 1), { host, p } = t; t.pick(); t.ready(); t.loaded(); expect(host.enter(hello('x'))).toBe(2); expect(p.phase).toBe('race'); expect(p.seats[2]!.out).toBe(true); expect(p.cars![2]).toBeNull();
  host.hear(2, { t: 'done', race: 1, time: 1 }); expect(p.seats[2]!.time).toBeNull(); host.hear(0, { t: 'done', race: 1, time: 80 }); host.hear(1, { t: 'done', race: 1, time: 81 }); expect(p.phase).toBe('lobby'); expect(first(p)).toBe(0);
  t.ready(); expect(p.cars!.length).toBe(5); expect(p.seats[2]!.out).toBe(false);
});
test('two of three get their road ready: they drive, the third one sits it out', () => {
  const t = table(5, 2), { host, p } = t; t.pick(); t.ready(); host.hear(0, { t: 'loaded', race: 1 }); host.hear(1, { t: 'loaded', race: 1 }); t.pass(SLOWEST + 1); expect(p.phase).toBe('race'); expect(p.seats.map(s => s?.out)).toEqual([false, false, true, undefined, undefined]);
});
test('whoever sits down after a race was not in it, on whichever chair', () => {
  const t = table(); t.pick(); t.ready(); t.loaded(); t.all({ t: 'done', race: 1, time: 60 }); expect(t.p.phase).toBe('lobby'); expect(t.p.cars!.map(c => !!c)).toEqual([true, true]);
  t.host.leave(1); expect(t.host.enter(hello('c'))).toBe(1); expect(t.p.cars!.map(c => !!c)).toEqual([true, false]); expect(t.p.seats[1]!.out).toBe(true);
});
test('only the same build sits down', () => {
  const { host } = table(2, 0); for (const build of ['', BUILD + ' live', BUILD.replace('d0', 'e0'), BUILD.replace('31', '30')]) expect(host.enter(hello('b', { build }))).toBe('build'); expect(host.enter(hello('b'))).toBe(1);
  const none = new PartyHost(() => 0, () => {}, ''); expect(none.enter(hello('a', { build: '' }))).toBe('build'); // without a code nobody can tell
});
test('only the host picks the road and real cars', () => {
  const t = table(), { host, p } = t; host.hear(1, { t: 'road', road: { stage: 3, back: false } }); host.hear(1, { t: 'real', on: true }); expect(p.road).toBeNull(); expect(p.real).toBe(false);
  host.hear(0, { t: 'road', road: roadOf(otherWay(STAGES[4]!)) }); host.hear(0, { t: 'real', on: true }); expect(p.road).toEqual({ stage: 4, back: true }); expect(p.real).toBe(true);
  t.ready(); host.hear(0, { t: 'road', road: { stage: 1, back: false } }); expect(p.road).toEqual({ stage: 4, back: true }); // not while they are on their way
});
test('two of the same name: the newcomer gets the next free one', () => {
  const { host, p } = table(5, 0); host.enter(hello('b', { name: p.seats[0]!.name })); host.enter(hello('c', { name: p.seats[0]!.name })); expect(p.seats.slice(0, 3).map(s => s!.name - p.seats[0]!.name)).toEqual([0, 1, 2]);
  const end = new PartyHost(() => 0, () => {}, BUILD); end.enter(hello('a', { name: NAMES - 1 })); end.enter(hello('b', { name: NAMES - 1 })); expect(end.party.seats[1]!.name).toBe(0);
});
test('a race needs two', () => { const t = table(2, 0); t.pick(); t.ready(); expect(t.p.phase).toBe('lobby'); expect(t.host.enter(hello('b'))).toBe(1); t.host.hear(1, { t: 'ready', on: true }); expect(t.p.phase).toBe('loading'); });
test('the host never loses the seat, whatever the line says', () => { const t = table(); t.host.lost(0); t.pass(PATIENCE * 3); expect(t.p.seats[0]!.here).toBe(true); });

test('what a guest may say', () => {
  for (const m of [hello('a'), { t: 'entry', entry: { ...entry, mate: 'gran' } }, { t: 'ready', on: true }, { t: 'road', road: { stage: 0, back: true } }, { t: 'real', on: false }, { t: 'loaded', race: 3 }, { t: 'done', race: 3, time: 61.5 }, { t: 'out', race: 3 }, { t: 'event', race: 3, event: { type: 'land', speed: 3 } }, { t: 'ping', at: 5.5 }, { t: 'bye' }]) expect(properFromGuest(m)).toBe(true);
  for (const m of [null, 'bye', {}, { t: 'party' }, hello('a', { name: NAMES }), hello('a', { build: 'words' }), hello(''), hello('k'.repeat(121)), { t: 'entry', entry: { ...entry, car: 'nothing' } }, { t: 'entry', entry: { ...entry, mate: 'granny' } }, { t: 'entry', entry: { ...entry, livery: { ...entry.livery, primary: 'red' } } }, { t: 'road', road: { stage: 0, back: true, name: 'words' } }, { t: 'done', race: 1, time: -1 }, { t: 'done', race: 1, time: null }, { t: 'event', race: 1, event: { type: 'words' } }]) expect(properFromGuest(m)).toBe(false);
});
test('a car that no garage holds is not let in', () => {
  for (const bad of [null, {}, { ...entry, car: 'tractor' }, { ...entry, car: 1 }, { ...entry, livery: { primary: 'red' } }, { ...entry, horn: 7 }, { ...entry, tyres: 'square' }, { ...entry, metal: 3 }, { ...entry, mate: 'off' }, ...['cheese', 7, null, undefined, '__proto__', ['poo']].map(wrap => ({ ...entry, livery: { ...entry.livery, wrap } }))]) expect(properFromGuest({ t: 'entry', entry: bad }), JSON.stringify(bad)).toBe(false);
  expect(properFromGuest({ t: 'entry', entry: { ...entry, car: 'baram', tyres: 'team', horn: 'duck', livery: { ...entry.livery, wrap: 'poo' } } })).toBe(true);
});
test('no message from the host is believed unseen', () => {
  const t = table(5, 2); t.pick(); t.ready(); const party = structuredClone(t.p), full = { t: 'party', you: 1, party }; expect(properFromHost(full)).toBe(true); for (const [, m] of t.heard) expect(properFromHost(JSON.parse(JSON.stringify(m)))).toBe(true);
  for (const m of [{ t: 'no', why: 'build', build: BUILD }, { t: 'no', why: 'full', build: '' }, { t: 'event', race: 1, from: 0, event: { type: 'land', speed: 3 } }, { t: 'pong', at: 1, now: 2 }, { t: 'taken' }, { t: 'gone' }]) expect(properFromHost(m)).toBe(true);
  const seat = party.seats[0]!, bent = (change: object) => ({ ...full, party: { ...party, ...change } }), bad = (change: object) => bent({ seats: [{ ...seat, ...change }, ...party.seats.slice(1)] });
  for (const m of [null, { t: 'hello' }, { ...full, you: 5 }, { ...full, you: -1 }, { ...full, you: 3 } /* an empty place */, bent({ seats: Array(11).fill(seat) }), bent({ seats: [] }), bent({ seats: 'words' }), bent({ phase: 'party' }), bent({ go: Infinity }), bent({ go: null }), bent({ race: 1.5 }), bent({ real: 'yes' }), bent({ road: { stage: 0, back: false, name: 'words' } }), bent({ cars: [entry, { ...entry, car: 'nothing' }] }), bent({ cars: Array(11).fill(null) }),
    /* a race without a road, or without our car */ bent({ road: null }), bent({ cars: null }), bent({ cars: [] }), bent({ cars: party.cars!.slice(1) }), bent({ cars: party.cars!.map((c, i) => i === 1 ? null : c) }),
    bad({ name: NAMES }), bad({ name: 'Rude Words' }), bad({ entry: { ...entry, car: 'nothing' } }), bad({ time: 'soon' }), bad({ wins: -1 }), bad({ here: 1 }), { t: 'no', why: 'words', build: '' }, { t: 'no', why: 'build', build: 'words' }, { t: 'event', race: 1, from: 10, event: { type: 'land', speed: 3 } }, { t: 'pong', at: 1, now: null }]) expect(properFromHost(m)).toBe(false);
});
