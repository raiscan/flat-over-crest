/** Two players, and one of them leaves, loses the line or gives up; and who chooses the road. */
import { expect, test } from 'bun:test';
import { Duel } from '../../src/game/duel.ts';
import { trouble } from '../../src/net/line.ts';
import { STAGES, otherWay, randomStage } from '../../src/stage/stages.ts';
import { LENGTH, Player, players, until } from './player.ts';
import { BUILD, village } from './pretend.ts';

test('the host leaves in the middle of a race: the guest still gets home, and both can meet again', async () => {
  const house = village(), a = new Player(house, 'dorata', 0.9, 5000), b = new Player(house, 'dorata', 0.8, 0) /* a page's clock is never below nought */; a.other = b; b.other = a; players.push(a, b);
  a.host(); await b.join(house); expect(b.duel.theirs!.livery.primary).toBe('#101010'); // two cars alike: the other one is painted the other way round
  a.duel.ready(true); b.duel.ready(true); await until(() => a.running && b.running && b.ticks > 60);
  a.duel.leave(); a.running = false; await until(() => b.duel.view().line === 'left'); expect(b.duel.shown).toBe(false); const was = b.ticks, green = b.duel.until(); await Bun.sleep(200); expect(b.ticks).toBeGreaterThan(was); expect(b.duel.until()).toBeLessThan(green - 0.15); expect(b.log.offs).toBe(0);
  b.time = 21; b.duel.done(21); expect(b.duel.view().me!.time).toBe(21); expect(b.duel.view().won).toBeNull(); b.duel.leave(); expect(b.duel.view()).toMatchObject({ line: 'off', me: null, others: [], road: null });
  b.running = false; b.host(); await a.join(house); a.duel.ready(true); b.duel.ready(true); await until(() => a.log.starts === 2 && b.log.starts === 2); await until(() => a.running && b.running && a.duel.shown && b.duel.shown); expect(a.duel.racing).toBe(1); expect(a.duel.lane).toBeGreaterThan(0);
}, 30_000);
test('the host leaves before the lights: there is no race', async () => {
  const house = village(), a = new Player(house, 'vesper', 0.9, 0), b = new Player(house, 'tarn', 0.8, 0); a.other = b; b.other = a; players.push(a, b); b.load = () => { b.log.starts++; }; a.host(); await b.join(house);
  a.duel.ready(true); b.duel.ready(true); await until(() => b.log.starts); a.duel.leave(); await until(() => b.log.offs === 1); expect(b.duel.racing).toBe(0); expect(b.duel.view().line).toBe('left');
}, 15_000);

test('a line that breaks while loading: the start is the same moment for both, however long the page has been open', async () => {
  Object.assign(trouble, { delay: 4, jitter: 4 }); const house = village(), a = new Player(house, 'vesper', 0.9, 0), b = new Player(house, 'tarn', 0.2, 300_000), apart: number[] = []; a.other = b; b.other = a; players.push(a, b);
  a.host(); await b.join(house); await Bun.sleep(300);
  // the second one has the stage and loses the line; the first one has it a moment later; then the second one is back
  let first = () => {}; a.load = () => { a.log.starts++; a.ticks = 0; first = () => a.duel.loaded(LENGTH); };
  a.duel.ready(true); b.duel.ready(true); await until(() => a.duel.party!.seats[1]!.loaded); house.cut(); await until(() => b.duel.view().line === 'calling'); first();
  await until(() => a.duel.called && b.duel.called, 3); for (let i = 0; i < 300 && a.duel.until() > -0.5; i++) { apart.push(Math.abs(a.duel.until() - b.duel.until())); await Bun.sleep(8); }
  expect(apart.length).toBeGreaterThan(20); expect(Math.max(...apart)).toBeLessThan(0.02); expect(b.log.offs).toBe(0);
}, 20_000);

test('giving up is final, also when the table says something before it has heard of it', async () => {
  Object.assign(trouble, { delay: 40 }); const house = village(), a = new Player(house, 'vesper', 0.9, 0), b = new Player(house, 'tarn', 0.2, 0); a.other = b; b.other = a; players.push(a, b); let starts = 0; a.load = () => {}; b.load = () => { starts++; };
  a.host(); await b.join(house); a.duel.ready(true); b.duel.ready(true); await until(() => starts === 1);
  a.duel.loaded(LENGTH); b.duel.out(); await Bun.sleep(250); expect(starts).toBe(1); expect(b.log.offs).toBe(0); expect(a.log.offs).toBe(1);
  a.duel.ready(true); b.duel.ready(true); await until(() => starts === 2); // the next race is a new one
}, 10_000);

test('only the host chooses the road, and random ones travel as well; another build is not even called', async () => {
  const house = village(), a = new Player(house, 'vesper', 0.9, 0), b = new Player(house, 'tarn', 0.2, 0); a.other = b; b.other = a; players.push(a, b); a.host(); await b.join(house); expect(a.duel.view().road!.id).toBe(STAGES[0]!.id); expect(a.duel.view()).toMatchObject({ hosting: true, seats: 2 }); expect(b.duel.view().hosting).toBe(false);
  b.duel.pick(STAGES[4]!); a.duel.pick(otherWay(STAGES[2]!)); await until(() => b.duel.view().road!.back); expect(b.duel.view().road).toEqual(otherWay(STAGES[2]!)); const wild = randomStage('muddy fox 12', undefined, 5000, 0.3); a.duel.pick(wild); await until(() => b.duel.view().road!.id === wild.id); expect(b.duel.view().road).toEqual(wild);
  a.duel.look({ ...a.entry(1), car: 'lama' }, true); await until(() => b.duel.view().real); expect(b.duel.view().others[0]!.car).toBe('lama');
  const c = new Duel({ start() {}, off() {}, changed() {} }, { home: house.home(), exchange: house.exchange, build: BUILD.replace('d0866477', 'ea560133') }); c.watch(true); await until(() => c.view().games.length); expect(c.view().games[0]).toMatchObject({ players: 2, seats: 2, same: false, build: BUILD, driving: false, road: wild.name });
  c.join(c.view().games[0]!.id, a.entry(3)); expect(c.view()).toMatchObject({ line: 'build', theirBuild: BUILD, me: null }); c.leave(); expect(c.view().line).toBe('off'); c.watch(false);
}, 10_000);
