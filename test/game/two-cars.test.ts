/** Playing together: everybody brings their own car, and the other computer shows it as it is. The whole game with its real pages (pair.ts). */
import { expect, test } from 'bun:test';
import { bodyFor } from '../../src/gfx/monsters/rack.ts';
import { TRUCKS, type CarId } from '../../src/contracts.ts';
import { vehicleState } from '../../src/game/pose.ts';
import type { Purse } from '../../src/game/purse.ts';
import { Signal } from '../../src/net/wire.ts';
import { PRICE, WON } from '../../src/shared/prizes.ts';
import { STAGES } from '../../src/stage/index.ts';
import { gas } from '../sim/fixture.ts';
import { page } from '../ui/page.ts';
import { bring, entry, game, heard, height, hosts, key, meet, nap, off_we_go, other, pages, press, root, text, there, until, world } from './pair.ts';


test('from the lobby the garage shows what it shows on the way to a rally, and what is for sale is bought there', async () => {
  await meet(); const ui = pages.at(-1)!, car = () => game.settings({}).car, seen = () => { const row: string[] = []; for (let i = 0; i < 90 && !row.includes(car()); i++) { row.push(car()); key('right'); } return row.sort(); };
  ui.go('menu'); game.settings({ car: 'tarn' }); ui.go('ready'); press('Car'); expect(game.state.screen).toBe('garage'); const alone = seen(); key('back');
  game.settings({ car: 'tarn' }); ui.go('lobby'); press('Car'); expect(game.state.screen).toBe('garage'); expect(seen()).toEqual(alone); expect(alone).not.toContain('pip'); expect(alone.filter(id => WON.has(`car:${id as CarId}`))).toEqual([]);
  const { purse } = hosts.at(-1)!; (purse as Purse).earn(200); for (let i = 0; i < 90 && car() !== 'teatime'; i++) key('right'); expect(purse.has('car:teatime')).toBe(false); key('back'); expect(car()).not.toBe('teatime'); // whoever only looks leaves with one of their own
  press('Car'); for (let i = 0; i < 90 && car() !== 'teatime'; i++) key('right'); const had = purse.coins; root.querySelectorAll('.is-in .foc-row').find(r => r.style.display !== 'none' && r.textContent.startsWith('Buy this'))!.click(); expect(purse.coins).toBe(had - PRICE.get('car:teatime')!); key('back'); await until(() => other.view().others[0]?.car === 'teatime');
  press('Leave'); expect(car()).toBe('teatime'); expect(purse.has('car:teatime')).toBe(true);
}, 20_000);
test('whoever comes in a car of the circuits gets their last rally car, and the circuits keep theirs', async () => {
  await meet(); const ui = pages.at(-1)!; ui.go('menu'); game.settings({ car: 'biscuit', taken: { rally: 'tarn', cross: 'biscuit' } }); ui.go('lobby'); await until(() => other.view().others[0]?.car === 'tarn'); expect(game.settings({}).taken).toEqual({ rally: 'tarn', cross: 'biscuit' });
  // and when that one is not theirs: the first car of all
  ui.go('menu'); game.settings({ car: 'biscuit', taken: { rally: 'lama', cross: 'biscuit' } }); ui.go('lobby'); game.duel!.ready(false); press('Ready'); await until(() => other.view().others[0]?.ready); expect(other.view().others[0]!.car).toBe('vesper'); expect(game.settings({}).taken.cross).toBe('biscuit'); game.settings({ car: 'vesper', taken: { rally: 'vesper', cross: 'biscuit' } });
}, 15_000);
test('the career stays out: no old banger in the lobby', async () => {
  await meet(); const ui = pages.at(-1)!; ui.go('lobby'); press('Car'); const seen = new Set<string>(); for (let i = 0; i < 90 && !seen.has(game.settings({}).car); i++) { seen.add(game.settings({}).car); key('right'); } expect(seen.has('pip')).toBe(false); game.settings({ car: 'vesper' });
}, 15_000);

test('the trucks in the garage: unseen, then Grandad and three with padlock and price, bought there; from the lobby as well', async () => {
  await meet(); const ui = pages.at(-1)!, { purse } = hosts.at(-1)!, own = purse as Purse, car = () => game.settings({}).car, seen = () => { const row = new Set<string>(); for (let i = 0; i < 90 && !row.has(car()); i++) { row.add(car()); key('right'); } return [...row].filter(id => (TRUCKS as readonly string[]).includes(id)); };
  const row = (name: string) => root.querySelectorAll('.is-in .foc-row').find(e => e.style.display !== 'none' && e.textContent.startsWith(name)); own.earn(60); const had = own.coins;
  ui.go('lobby'); press('Car'); expect(seen()).toEqual([]); key('back'); ui.go('garage'); expect(seen()).toEqual([]);
  own.give('grandad'); own.unwrapped('grandad'); ui.go('menu'); ui.go('garage'); expect(seen()).toEqual(['grandad', 'leek', 'millepiedi', 'kitchensink']);
  for (let i = 0; i < 90 && car() !== 'leek'; i++) key('right'); expect(row('Buy this truck')!.textContent).toContain('20 coins'); expect(row('Set up the truck')).toBeUndefined(); row('Buy this truck')!.click(); expect(own.has('car:leek')).toBe(true); expect(own.coins).toBe(had - 20); expect(row('Buy this truck')).toBeUndefined(); expect(row('Set up the truck')).toBeDefined();
  key('right'); expect(car()).toBe('millepiedi'); key('back'); expect(car()).toBe('leek'); // whoever does not buy leaves with the last one of their own
  ui.go('shop'); expect(root.querySelectorAll('.is-in .foc-kit')[0]!.querySelectorAll('.foc-tile').filter(t => t.style.display !== 'none').length).toBe(1); expect(text()).not.toContain('undefined'); // nobody sells an engine for it
  for (const page of ['rwc', 'rxwc'] as const) { ui.go(page); expect(car()).not.toBe('leek'); ui.go('menu'); expect(car()).toBe('leek'); } // it waits outside
  game.settings({ car: 'tarn' }); ui.go('lobby'); press('Car'); expect(seen()).toEqual(['grandad', 'leek', 'millepiedi', 'kitchensink']);
  for (let i = 0; i < 90 && car() !== 'millepiedi'; i++) key('right'); own.earn(60); const then = own.coins; row('Buy this truck')!.click(); expect(own.coins).toBe(then - 30); key('back'); expect(game.state.screen).toBe('lobby'); await until(() => other.view().others[0]?.car === 'millepiedi'); press('Leave'); ui.go('garage'); expect(car()).toBe('millepiedi'); expect(own.has('car:millepiedi')).toBe(true); expect(own.coins).toBe(then - 30);
}, 20_000);

test('the other Plinth brings its own reader, stride and breath to the table', async () => {
  await meet(); other.look({ ...entry, car: 'soletrader', mate: 'gran' });
  await until(() => game.duel!.view().others[0]?.car === 'soletrader');
  await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running');
  const them = vehicleState(); them.pos[2] = -10; them.shed = [.25, 3421.625, .125, -.5];
  await until(() => { other.send(them, performance.now(), 0); return world.scene?.rival?.car.shed?.[1] === 3421.625; });
  const guest = world.scene!.rival!;
  expect(guest.id).toBe('soletrader'); expect(guest.mate).toBe('gran'); expect(guest.car.shed).toEqual(them.shed);
  expect(game.shed.has('soletrader')).toBe(false);
}, 15_000);

test('two Pogos arrive with different bodies. A late change waits for the next race', async () => {
  await meet(); bring('pogo'); pages.at(-1)!.go('lobby');
  const change = (body: string) => {
    const { cars } = game.settings({});
    game.settings({ car: 'pogo', cars: { ...cars, pogo: { ...cars.pogo, body } } });
  };
  change('overbite');
  other.look({ ...entry, car: 'pogo', livery: { ...entry.livery, body: 'pickup' } });
  await until(() => game.duel!.theirs?.livery.body === 'pickup' && other.theirs?.livery.body === 'overbite');
  expect(text()).toContain('TWICE A DAY'); expect(text()).toContain('Pickup');
  await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running');
  expect(world.applied!.cars.pogo.body).toBe('overbite');
  const truck = vehicleState(); truck.pos[2] = -26; truck.wheels[3].steer = -.125;
  await until(() => { other.send(truck, performance.now(), 0); return world.scene?.rival?.car.wheels[3].steer === -.125; });
  expect(world.scene!.rival!.livery.body).toBe('pickup');
  change('pickup'); await nap(40);
  expect(game.settings({}).cars.pogo.body).toBe('pickup'); expect(world.applied!.cars.pogo.body).toBe('overbite');
  expect(other.theirs!.livery.body).toBe('overbite');
  other.out(); key('start'); press('Leave the stage');
  await until(() => other.party!.seats[1]!.entry.livery.body === 'pickup' && other.party!.phase === 'lobby');
  expect(world.applied!.cars.pogo.body).toBe('pickup'); game.settings({ car: 'vesper' });
}, 15_000);

test('only the truck that brought the turbine has it, including the picture from the other seat', async () => {
  const jet = bodyFor('stilts', 'matador')!;
  expect(jet.jet).toBeTrue();
  await meet(); pages.at(-1)!.go('lobby');
  const { cars } = game.settings({});
  game.settings({ car: 'stilts', cars: { ...cars, stilts: { ...cars.stilts, body: 'pickup' } } });
  other.look({ ...entry, car: 'stilts', livery: { ...entry.livery, body: jet.id } });
  await until(() => game.duel!.theirs?.livery.body === jet.id && other.theirs?.livery.body === 'pickup');
  await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running');
  const truck = vehicleState(); truck.pos[2] = -26; truck.shed = [.25, 3, 1, .75];
  await until(() => { other.send(truck, performance.now(), 0); return world.scene?.rival?.car.shed?.[2] === 1; });
  expect(world.scene!.rival!.livery.body).toBe(jet.id);
  expect(world.scene!.rival!.car.shed).toEqual(truck.shed);
  expect(world.applied!.cars.stilts.body).toBe('pickup');
  expect(game.state.car!.shed!.slice(2)).toEqual([0, 0]);
  other.out(); key('start'); press('Leave the stage'); press('Leave');
  game.settings({ car: 'vesper' });
}, 15_000);

test('the crowd crosses the table, the flower stays with the driver', async () => {
  await meet(); pages.at(-1)!.go('lobby'); game.settings({ car: 'stilts' });
  await until(() => other.theirCar === 'stilts' || other.view().others[0]?.car === 'stilts');
  await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running');
  const them = vehicleState(); them.pos[2] = -181; them.pos[1] = height(STAGES[1]!.id);
  await until(() => { other.send(them, performance.now(), Signal.Cheer); return !!world.scene?.rival && heard.crowd === 1; });
  expect(game.shed.roses).toBe(0); expect(root.querySelector('.foc-ole')).toBeFalsy();
  await until(() => { other.send(them, performance.now(), 0); return heard.crowd < 1; });
  const car = game.state.car!;
  game.drive(gas()); car.vel[1] = 5; car.vel[2] = -28;
  await until(() => car.airTime > .08); game.drive({ ...gas(), aero: true });
  await until(() => game.shed.roses === 1);
  expect(root.querySelector('.foc-ole')?.textContent).toBe('OLÉ!');
  await until(() => { other.update(performance.now(), () => 0); return other.rival.signals & Signal.Cheer; });
  game.finish(); await until(() => game.state.screen === 'lobby' && text().includes('One rose.'));
  other.out(); press('Leave');
}, 15_000);

test('a Matador on the other side of the table needs no shed body in its entry', async () => {
  await meet(); pages.at(-1)!.go('lobby');
  other.look({ ...entry, car: 'moonster' });
  await until(() => game.duel!.theirs?.car === 'moonster');
  expect(text()).toContain('Matador');
  await off_we_go(); other.loaded(400); await until(() => game.state.phase === 'running');
  const truck = vehicleState(); truck.pos[2] = -26; truck.shed = [.125, .25, 1, .875];
  truck.wheels[2].steer = truck.wheels[3].steer = -.125;
  await until(() => { other.send(truck, performance.now(), 0); return world.scene?.rival?.car.shed?.[2] === 1; });
  const seen = world.scene!.rival!;
  expect(seen.id).toBe('moonster'); expect(seen.livery.body).toBeUndefined();
  expect(seen.car.shed).toEqual(truck.shed); expect(seen.car.wheels[3].steer).toBe(-.125);
  other.out(); key('start'); press('Leave the stage'); press('Leave');
}, 15_000);
