/** A race of two, seen from one of the two computers: the whole game with its real pages (pair.ts), and somebody else who hosts. */
import { expect, test } from 'bun:test';
import { vehicleState } from '../../src/game/pose.ts';
import { mateOf } from '../../src/shared/onesies.ts';
import { STAGES } from '../../src/stage/index.ts';
import { page } from '../ui/page.ts';
import { bring, entry, game, heard, height, hosts, key, meet, nap, off, off_we_go, other, pages, press, root, text, there, until, world } from './pair.ts';

test('whoever waits for the other one can go back, and the page says how', async () => {
  await meet(); await off_we_go(); await until(() => text().includes('Waiting for the other player')); expect(game.state.screen).toBe('loading');
  press('Back'); expect(game.state.screen).toBe('lobby'); await until(() => off === 1); expect(game.duel!.racing).toBe(0);
}, 15_000);

test('a page nobody looks at loads on', async () => {
  await meet(); await off_we_go(); page.hidden = true; other.loaded(400); await until(() => other.called, 3);
  page.hidden = false; await until(() => game.state.phase === 'running');
}, 15_000);

test('the other one leaves while our stage is loading: our car stands on the road that is there now', async () => {
  await meet(); let go = () => {}; world.hold = new Promise(done => { go = done; }); await off_we_go(STAGES[2]); await until(() => world.looks.includes('tarn')); other.out(); await until(() => game.state.screen === 'lobby');
  go(); await nap(150); expect(game.state.stage!.id).toBe(world.stage); await until(() => world.scene?.car); expect(Math.abs(world.scene!.car!.pos[1] - height(world.stage))).toBeLessThan(2);
}, 15_000);

test('the car of the other one comes late: until then it is neither seen nor solid', async () => {
  await meet(); world.broken = true; await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running');
  // it drives right through us
  const ghost = vehicleState(), at = performance.now(), here = [...game.state.car!.pos]; let seen = 0;
  for (let t = 0; t < 0.9; t = (performance.now() - at) / 1000) { ghost.pos[0] = here[0]; ghost.pos[1] = here[1]; ghost.pos[2] = here[2] + 9 - 20 * t; ghost.vel[2] = -20; other.send(ghost, performance.now(), 0); if (world.scene?.rival) seen++; await nap(8); }
  expect(game.duel!.shown).toBe(true); expect(seen).toBe(0); expect(Math.hypot(...game.state.car!.vel)).toBeLessThan(0.5);
  world.there = true; await until(() => { ghost.pos[0] += 0.001; other.send(ghost, performance.now(), 0); return world.scene?.rival; });
}, 20_000);

test('nobody changes cars in the middle of a race, whatever is wiped', async () => {
  await meet(); await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running');
  key('start'); expect(game.state.screen).toBe('pause'); press('Options'); expect(game.state.screen).toBe('options'); press('Game'); expect(text()).toContain('Wipe everything'); expect(text()).not.toContain('Car and paint'); expect(text()).not.toContain('Real cars');
  // what wiping does when the car of this race was won or bought
  game.settings({ car: 'dorata' }); await nap(100); expect(other.party!.seats[1]!.entry.car).toBe('dorata'); expect(other.theirs!.car).toBe('vesper'); expect(game.duel!.theirCar).toBe('tarn');
  game.settings({ car: 'tarn' }); await nap(50); expect(game.duel!.theirs!.livery.primary).toBe('#ffffff'); // and nobody is painted over
  hosts.at(-1)!.resetProgress(); expect(world.driven).toBe('vesper');
  game.settings({ car: 'tarn' }); other.out(); await until(() => other.theirs!.car === 'tarn'); key('back'); press('Leave the stage'); expect(game.state.screen).toBe('lobby'); expect(world.driven).toBeNull();
}, 15_000);

test('a car picked while the start is on its way is for the next race: both computers know the same two', async () => {
  await meet(); bring('fishtank'); pages.at(-1)!.go('lobby'); game.settings({ car: 'vesper' }); const duel = game.duel as any, late: unknown[][] = []; other.pick(STAGES[1]); await until(() => other.view().others[0]?.car === 'vesper' && game.duel!.view().road?.id === STAGES[1].id);
  duel.heard = (...said: unknown[]) => { late.push(said); }; // the line to us stands still
  duel.ready(true); await until(() => other.view().others[0]?.ready); other.ready(true); await until(() => other.racing); game.settings({ car: 'fishtank' });
  delete duel.heard; for (const said of late) duel.heard(...said);
  await until(() => game.state.screen === 'loading'); other.loaded(400); await until(() => game.state.phase === 'running');
  expect(other.theirCar).toBe('vesper'); expect(game.settings({}).car).toBe('vesper'); expect(world.driven ?? world.applied!.car).toBe('vesper');
  game.finish(); await until(() => game.state.screen === 'lobby'); await nap(40); expect(world.driven ?? world.applied!.car).toBe('vesper'); /* the other one still drives, and ours rolls on as it is */ other.done(99); await until(() => other.view().others[0]?.car === 'fishtank' && other.party!.phase === 'lobby'); expect(game.settings({}).car).toBe('fishtank');
  game.duel!.ready(true); other.ready(true); await until(() => game.state.screen === 'loading' && other.racing === 2); other.loaded(400); await until(() => game.state.phase === 'running');
  expect(other.theirCar).toBe('fishtank'); expect(world.driven ?? world.applied!.car).toBe('fishtank');
}, 15_000);

test('the line breaks just as a race starts, and we come back with another car: that one waits as well', async () => {
  await meet(); bring('piggyback'); pages.at(-1)!.go('lobby'); game.settings({ car: 'vesper', real: false }); const duel = game.duel as any; other.pick(STAGES[1]); await until(() => other.view().others[0]?.car === 'vesper' && game.duel!.view().road?.id === STAGES[1].id);
  duel.heard = () => {}; duel.ready(true); await until(() => other.view().others[0]?.ready); other.ready(true); await until(() => other.racing); // it starts, and nobody has told us
  there.cut(); await until(() => duel.view().line === 'calling'); game.settings({ car: 'piggyback', real: true }); delete duel.heard;
  await until(() => game.state.screen === 'loading'); other.loaded(400); await until(() => game.state.phase === 'running');
  expect(other.theirCar).toBe('vesper'); expect(world.driven ?? world.applied!.car).toBe('vesper'); expect(game.duel!.real).toBe(other.real);
  other.out(); key('start'); press('Leave the stage'); expect(game.state.screen).toBe('lobby'); await until(() => other.view().others[0]?.car === 'piggyback'); expect(game.settings({}).car).toBe('piggyback'); game.settings({ car: 'vesper', real: false });
}, 15_000);

test('both computers know whose onesie sits on whose shoulders', async () => {
  await meet(); bring('piggyback'); pages.at(-1)!.go('lobby'); game.settings({ car: 'piggyback', coDriver: 'dai' }); await until(() => other.party!.seats[1]!.entry.mate === 'dai'); game.settings({ coDriver: 'off' }); await until(() => other.party!.seats[1]!.entry.mate === 'rory');
  other.look({ ...entry, car: 'piggyback', mate: 'gran' }); await until(() => game.duel!.view().others[0]?.car === 'piggyback'); await off_we_go(); await until(() => world.mates.at(-1) === 'gran'); other.loaded(400); await until(() => game.state.phase === 'running');
  const them = vehicleState(); await until(() => { them.pos[0] += .001; other.send(them, performance.now(), 0); return world.scene?.rival; }); expect(world.scene!.rival!.mate).toBe('gran'); game.settings({ car: 'vesper', coDriver: 'rory' });
}, 15_000);

test('a co-driver changed during a race of two puts the new onesie on for the next one: the other computer has dressed the old one', async () => {
  await meet(); bring('piggyback'); pages.at(-1)!.go('lobby'); game.settings({ car: 'piggyback', coDriver: 'dai' }); await until(() => other.view().others[0]?.car === 'piggyback' && other.party!.seats[1]!.entry.mate === 'dai');
  const suits = () => [mateOf(world.applied!.coDriver), heard.mate, other.theirs!.mate], face = () => JSON.stringify(root.querySelectorAll('.foc-trick .foc-trick-pic').at(-1)!.kids.map(e => [...e.attrs]));
  await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running'); await nap(40); const dai = face(); expect(suits()).toEqual(['dai', 'dai', 'dai']);
  game.settings({ coDriver: 'gran' }); await nap(60); expect(game.settings({}).coDriver).toBe('gran'); expect(suits()).toEqual(['dai', 'dai', 'dai']); expect(face()).toBe(dai);
  other.out(); key('start'); press('Leave the stage'); await until(() => other.party!.seats[1]!.entry.mate === 'gran' && other.party!.phase === 'lobby' && game.duel!.view().phase === 'lobby'); expect(suits().slice(0, 2)).toEqual(['gran', 'gran']);
  await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running'); await nap(40); expect(suits()).toEqual(['gran', 'gran', 'gran']); expect(face()).not.toBe(dai); game.settings({ car: 'vesper', coDriver: 'rory' });
}, 15_000);

test('a Runner Bean on the other computer can tip the van here without winning us a key', async () => {
  await meet(); other.look({ ...entry, car: 'runnerbean' }); await until(() => game.duel!.view().others[0]?.car === 'runnerbean');
  await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running' && !!world.scene?.parked);
  const bay = world.scene!.parked!.car, pos = [...bay.pos] as [number, number, number], them = vehicleState();
  expect(Math.abs(bay.quat[2])).toBeLessThan(.1); them.pos = [...pos]; them.s = bay.s; them.shed = [1, 0, 0, 0];
  await until(() => { other.send(them, performance.now(), 0); return world.scene?.rival?.id === 'runnerbean'; });
  other.event({ type: 'trick', what: 'tipped', pos, size: .65 });
  await until(() => { other.send(them, performance.now(), 0); return Math.abs(bay.quat[2]) > .65; });
  expect(world.scene!.rival!.id).toBe('runnerbean'); expect(game.shed.has('royal')).toBe(false);
}, 15_000);

test('a Fish Tank races a Couch Potato and sees it bounce, and nobody wins a thing', async () => {
  await meet(); const ui = pages.at(-1)!, host = hosts.at(-1)!;
  ui.go('menu'); game.settings({ car: 'tarn' }); ui.go('lobby');
  const coins = host.purse.coins, before = structuredClone(host.record(STAGES[1]!.id)); game.settings({ car: 'fishtank' }); other.look({ ...entry, car: 'potato' });
  await until(() => other.view().others[0]?.car === 'fishtank' && game.duel!.view().others[0]?.car === 'potato');
  await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running');
  expect(other.theirCar).toBe('fishtank'); expect(game.duel!.theirCar).toBe('potato');
  const sofa = vehicleState(); sofa.shed = [.25, .5, .75, 1]; sofa.pos[2] = -50;
  await until(() => { other.send(sofa, performance.now(), 0); return world.scene?.rival?.car.shed?.[0] === .25; });
  expect(world.scene!.rival!.id).toBe('potato'); expect(world.scene!.rival!.car.shed).toEqual(sofa.shed);
  game.finish(); other.done(42); await until(() => game.state.screen === 'lobby' && other.party?.phase === 'lobby');
  expect(host.purse.coins).toBe(coins); expect(host.record(STAGES[1]!.id)).toEqual(before);
  press('Leave'); expect(game.state.screen).toBe('together'); expect(game.shed.has('fishtank')).toBe(false); expect(game.shed.has('potato')).toBe(false);
}, 15_000);

test('an ordinary car can get a shove from the other player’s tank, so its time cannot count either', async () => {
  await meet(); const ui = pages.at(-1)!, host = hosts.at(-1)!;
  ui.go('menu'); game.settings({ car: 'tarn' }); ui.go('lobby'); game.settings({ car: 'tarn' }); other.look({ ...entry, car: 'fishtank' });
  await until(() => other.view().others[0]?.car === 'tarn' && game.duel!.view().others[0]?.car === 'fishtank');
  const book = () => [host.purse.coins, host.record(STAGES[1]!.id), localStorage.getItem('foc.v1.shed'), localStorage.getItem('foc.ui.tip')];
  const before = structuredClone(book());
  await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running');
  expect(other.theirCar).toBe('tarn'); expect(game.duel!.theirCar).toBe('fishtank');
  game.finish(); other.done(42); await until(() => game.state.screen === 'lobby' && other.party?.phase === 'lobby');
  expect(book()).toEqual(before);
  press('Leave'); expect(game.settings({}).car).toBe('tarn');
}, 15_000);

test('a motorbike on either side is a race like any other: the time counts', async () => {
  for (const [mine, theirs] of [['conker', 'potato'], ['conker', 'puddle'], ['tarn', 'puddle'], ['tarn', 'vesper']] as const) {
    await meet(); const ui = pages.at(-1)!, host = hosts.at(-1)!; host.resetProgress();
    ui.go('menu'); game.settings({ car: 'tarn' }); ui.go('lobby'); game.settings({ car: mine }); other.look({ ...entry, car: theirs });
    await until(() => other.view().others[0]?.car === mine && game.duel!.view().others[0]?.car === theirs);
    await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running');
    game.finish(); other.done(42); await until(() => game.state.screen === 'lobby' && other.party?.phase === 'lobby');
    expect(!!host.record(STAGES[1]!.id), `${mine} against ${theirs}`).toBe(theirs !== 'potato'); press('Leave');
  }
}, 30_000);
