import { afterAll, beforeAll, expect, test } from 'bun:test';
import { El, close, open, page } from './page.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import type { Ctx } from '../../src/ui/core.ts';
import { MainMenu, RaceMenu } from '../../src/ui/menus.ts';

beforeAll(open); afterAll(close);

const ctx = { settings: () => structuredClone(DEFAULTS), open() {}, look() {}, host: { sound() {}, tracks: [], privateer: { on: false }, rxwc: { roads: [] }, party: null, purse: { coins: 0, cups: {}, fresh: [], has: () => true }, career: { away: null, leave() {} } } } as unknown as Ctx;
const shown = (menu: { el: HTMLElement }) => (menu.el as unknown as El).querySelector('.build')?.textContent;

test('the main menu shows which build this is, and the page behind Race does not', () => {
  const found = page.querySelector, meta = new El('meta'); meta.setAttribute('content', 'd0866477cb721e9444ce5967af4bba2966ce1475 2026-12-31');
  try {
    page.querySelector = (q: string) => q === 'meta[name="foc-build"]' ? meta : null;
    expect(shown(new MainMenu(ctx))).toBe('31 Dec 2026 \u00b7 d086647'); expect(shown(new RaceMenu(ctx))).toBeUndefined();
  } finally { page.querySelector = found; }
  expect(shown(new MainMenu(ctx))).toBe('No build code');
});

test('Race keeps Rally first and Garage is one step up from there', () => {
  const visits: [string, boolean][] = [], here: Ctx = { ...ctx, open(screen, remember = false) { visits.push([screen, remember]); } };
  const menu = new MainMenu(here), race = new RaceMenu(here);
  expect([...menu.el.querySelectorAll('.foc-item .name')].map(el => el.textContent)).not.toContain('Garage');
  menu.nav('ok'); race.nav('ok'); race.nav('up'); race.nav('ok');
  expect(visits).toEqual([['race', false], ['stages', true], ['garage', true]]);
  expect(race.el.querySelector('.is-focus .name')?.textContent).toBe('Garage');
});
