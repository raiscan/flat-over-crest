// The whole game with its real pages, opened by somebody who has won something long ago.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { CAR_SPEC, CARS, GARAGE, type CarId } from '../../src/contracts.ts';
import { begin, errors, host, kept, pages, playHere, press, root, screen, text, until } from '../privateer/play.ts';

playHere();
// as if it were built already
const spec = CAR_SPEC.midge, was = spec.soon, garage = GARAGE as CarId[], shown = [...garage]; beforeAll(() => { spec.soon = undefined; garage.splice(0, garage.length, ...CARS.filter(id => !CAR_SPEC[id].soon)); }); afterAll(() => { spec.soon = was; garage.splice(0, garage.length, ...shown); });

test('platinum on the island from before there were cars with fans: at the next start the Midge waits behind the curtain, once', async () => {
  expect(host.purse.owns('car:midge')).toBe(false); kept.set('foc.v1.records', JSON.stringify({ 'island-1.real': { best: 546, medal: 'gold', platinum: 560, splits: [546] } })); const coins = host.purse.coins;
  await begin(); expect(host.purse.fresh).toEqual(['midge']); expect(host.purse.coins).toBeGreaterThanOrEqual(coins); pages.at(-1)!.go('menu'); expect(screen()).toBe('prize'); expect(text()).toContain('A secret prize'); const curtain = () => root.querySelectorAll('.foc-prize')[0]!.classList.contains('open'); expect(curtain()).toBe(false);
  await until(() => host.purse.fresh.length === 0, 6); expect(curtain()).toBe(true); expect(text()).toContain('Your new car!Midge'); expect(host.getSettings().car).toBe('midge'); press('Garage'); expect(screen()).toBe('garage'); expect(text()).toContain(spec.line);
  await begin(); expect(host.purse.fresh).toEqual([]); expect(host.purse.owns('car:midge')).toBe(true); expect(host.getSettings().car).toBe('midge'); pages.at(-1)!.go('menu'); expect(screen()).toBe('menu'); expect(host.record('island-1')!.platinum).toBe(560); expect(errors).toEqual([]);
}, 20_000);
