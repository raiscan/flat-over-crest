import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, open, put } from './page.ts';
import type { StageSpec } from '../../src/contracts.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import { Shed } from '../../src/game/shed.ts';
import type { Ctx } from '../../src/ui/core.ts';
import { ShedScreen } from '../../src/ui/shed.ts';
import type { NavInput, StartOptions } from '../../src/ui/types.ts';

beforeAll(() => { open(); put({ requestAnimationFrame: () => 1 }); }); afterAll(close);

test('one door in the shed lends a truck and stays shut in a race', () => {
  const settings = structuredClone(DEFAULTS), shed = new Shed(() => { throw new Error('closed'); });
  const starts: [StageSpec, StartOptions][] = [];
  let race = false, bound = false;
  const ctx = { host: { shed, purse: { has: () => false }, sound() {}, startStage(spec: StageSpec, options: StartOptions) { starts.push([spec, options]); } },
    device: 'keyboard', signs: 'letters', settings: () => settings, racing: () => race, bound: () => bound ? 'any' : null, press: (nav: NavInput) => screen.nav(nav) } as unknown as Ctx;
  const screen = new ShedScreen(ctx);
  screen.enter(); screen.refresh();
  const door = screen.el.querySelector<HTMLButtonElement>('.foc-ring-door')!;
  expect(door.hidden).toBeFalse(); expect(door.textContent).toContain('Q'); door.click();
  expect(starts[0][0].arena).toBe('drive'); expect(starts[0][1]).toEqual({ ghost: false, arena: 'pogo' });
  expect(settings.car).toBe(DEFAULTS.car); expect(shed.has('pogo')).toBeFalse();
  screen.leave(); race = true; screen.enter(); expect(door.hidden).toBeTrue(); screen.nav('tabL');
  screen.leave(); race = false; bound = true; screen.enter(); expect(door.hidden).toBeTrue(); screen.nav('tabL');
  expect(starts).toHaveLength(1);
});
