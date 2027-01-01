/** The drag strip in the running game, with its own pages. */
import { expect, test } from 'bun:test';
import { STRIPS } from '../../src/shared/strip.ts';
import type { CarId } from '../../src/contracts.ts';
import { against } from '../../src/shared/topfuel.ts';
import { errors, game, host, key, nap, play, playHere, press, screen, text, until, world } from '../privateer/play.ts';

playHere();
async function toTheLine(rival: CarId = 'biscuit') { host.startStage(STRIPS[0]!, { ghost: false, strip: { rival, ahead: true } }); await until(() => screen() === 'drive', 20); return game.strip!; }

test('another gearbox or more help, chosen in the pause, counts in this race and not in the next one', async () => {
  host.setSettings({ ...host.getSettings(), car: 'vesper', help: 'off', autoGears: false }); const race = await toTheLine(); expect(race.mine.rules).toEqual({ strict: true, byHand: true, hold: false });
  key('start'); expect(screen()).toBe('pause'); host.setSettings({ ...host.getSettings(), help: 'strong', autoGears: true }); press('Carry on'); expect(screen()).toBe('drive');
  expect(game.strip).toBe(race); expect(race.mine.rules).toEqual({ strict: false, byHand: false, hold: true }); expect(errors).toEqual([]);
});

test('the film has the start of whoever leaves first in it, and the clock on the screen is still that of the player', async () => {
  host.setSettings({ ...host.getSettings(), car: 'vesper' }); const race = await toTheLine('teaspoon'), them = race.rival!.lane, early = race.mine.green - them.green; expect(early).toBeGreaterThan(3); game.drive('bot'); play.fast = true;
  await until(() => them.away && them.at > 20, 20); expect(race.clock).toBeLessThan(0); expect(game.state.phase).toBe('running'); await until(() => screen() === 'slip', 30); play.fast = false; expect(race.clock).toBeCloseTo(race.now - race.mine.green, 1);
  press('Replay'); expect(screen()).toBe('replay'); expect(race.rival!.tape.duration).toBeGreaterThan(early + 5); await until(() => world.scene!.reel && world.scene!.rival, 2);
  expect(world.scene!.reel!.time).toBeLessThan(1); expect(world.scene!.rival!.car.s - them.from).toBeLessThan(6); expect(Math.abs(world.scene!.car!.speed)).toBeLessThan(.5); game.drive(null);
}, 60000);

test('a won race of a top fuel evening is not driven again out of the pause: it leads to its slip, with the cup on it', async () => {
  for (let round = 0; round < 3; round++) {
    host.startStage(STRIPS[round]!, { ghost: false, strip: { rival: against('flipflop', round), ahead: false, ride: 'flipflop', round } }); await until(() => screen() === 'drive' && game.strip?.rival?.who.car === against('flipflop', round), 20); const race = game.strip!; game.drive('bot'); play.fast = true;
    await until(() => race.over > .3, 30); play.fast = false; game.drive(null); expect(race.winner).toBe(1); expect(screen()).toBe('drive'); expect(host.fuel!.round('flipflop')).toBe((round + 1) % 3);
    key('start'); press('How to drive'); expect(errors).toEqual([]); key('back'); expect(screen()).toBe('pause'); press('Start again'); expect(screen()).toBe('slip'); expect(game.strip).toBe(race); expect(text()).toContain(race.rival!.who.name); if (round === 2) expect(text()).toContain('cup'); host.quit(); await until(() => screen() === 'strips');
  }
  expect(host.fuel!.cup('flipflop')).toBe(3);
}, 60000);

test('nobody parks a van on the runway', async () => {
  host.setSettings({ ...host.getSettings(), car: 'runnerbean' }); await toTheLine(); await nap(60); expect(world.scene!.strip).toBeDefined(); expect(world.scene!.parked ?? null).toBeNull();
});
