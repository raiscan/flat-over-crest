/** The two pages of playing together, with a pretended house behind them: their words, and what their rows do. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { close, El, open, put } from './page.ts';
import { Purse } from '../../src/game/purse.ts';
import { DEFAULTS } from '../../src/game/records.ts';
import { STAGES, TRACKS } from '../../src/stage/index.ts';
import type { PartyGame, PartySide, PartyUI, PartyView } from '../../src/ui/types.ts';
import { createUI, type NavInput, type UIHost } from '../../src/ui/index.ts';

beforeAll(() => { open(); put({ requestAnimationFrame: () => 1 }); }); afterAll(close);
const BUILD = 'd0866477cb721e9444ce5967af4bba2966ce1475 2026-12-31', side = (more: Partial<PartySide> = {}): PartySide => ({ name: 'Muddy Badger', me: true, host: true, car: 'vesper', here: true, ready: false, time: null, out: false, wins: 0, ...more });
const them = (more: Partial<PartySide> = {}) => side({ name: 'Brave Kettle', me: false, host: false, car: 'tarn', ...more }), found = (id: string, more: Partial<PartyGame> = {}): PartyGame => ({ id, name: `Game ${id}`, road: 'Loch Rannoch', players: 1, seats: 2, build: BUILD, same: true, driving: false, ...more });
function game(view: Partial<PartyView> | null = {}) {
  const now: PartyView = { line: 'off', hosting: false, me: null, others: [], seats: 2, road: null, real: false, phase: 'lobby', won: null, name: 'Muddy Badger', build: BUILD, theirBuild: '', games: [], ...view }, did: string[] = [];
  const party = view && { view: () => now, look: on => did.push(`look ${on}`), newName: () => did.push('name'), host: () => did.push('host'), join: id => did.push(`join ${id}`), leave: () => did.push('leave'), ready: on => did.push(`ready ${on}`), pick: s => did.push(`pick ${s.id}`), rest() {} } as PartyUI;
  const root = new El('div'), purse = new Purse(STAGES, () => null, () => { throw new Error('closed'); }); let settings = structuredClone(DEFAULTS);
  const host = { party, stages: STAGES, tracks: TRACKS, purse, career: { away: null, begun: false, leave() {} }, privateer: { on: false, leave() {} }, dust: { on: null, best: {}, arrived: {}, roads: [], roadsOpen: false }, rwc: { won: 0, roads: [] }, rxwc: { won: 0, roads: [] },
    getSettings: () => settings, setSettings: (s: typeof settings) => { settings = s; }, record: () => null, preview: () => new Promise(() => {}), sound() {}, firstGesture() {}, screenChanged() {} } as unknown as UIHost;
  const ui = createUI(root as unknown as HTMLElement, host); ui.scenery(null); const names = () => root.querySelectorAll('.is-in .foc-item').map(e => e.querySelector('.name')!.textContent);
  return { ui, did, now, names, set(more: Partial<PartyView>) { Object.assign(now, more); ui.partyChanged(); }, text: () => root.querySelectorAll('.is-in').map(e => e.textContent).join(' '), says: () => root.querySelector('.is-in .foc-blurb')!.textContent, focus: () => root.querySelectorAll('.is-in .foc-item').find(e => e.classList.contains('is-focus'))!.querySelector('.name')!.textContent, press: (...keys: NavInput[]) => { for (const k of keys) ui.nav(k, 'keyboard'); return ui.screen; }, car: () => settings.car };
}
/** walks down to a row and presses it */
const choose = (g: ReturnType<typeof game>, name: string) => { for (let i = 0; i < 12 && g.focus() !== name; i++) g.press('down'); expect(g.focus()).toBe(name); return g.press('ok'); };

test('without a house to hear there is no such row in the race menu, and with one there is', () => {
  for (const [view, there] of [[null, false], [{}, true]] as const) { const g = game(view); g.ui.go('race'); expect(g.names().includes('Play together')).toBe(there); expect(g.names()).not.toContain('Two players'); if (there) { for (let i = 0; i < 12 && g.focus() !== 'Play together'; i++) g.press('down'); expect(g.says()).toBe('Race a friend at home.'); expect(g.press('ok')).toBe('together'); expect(g.did).toEqual(['look true']); expect(g.press('back')).toBe('race'); expect(g.did.at(-1)).toBe('look false'); } g.ui.dispose(); }
});
test('the list: what each row says, and that the finger stays on its game while others come and go', () => {
  const g = game(); g.ui.go('together'); expect(g.text()).toContain('Looking for games at home \u2026'); expect(g.focus()).toBe('Host a race'); expect(g.says()).toStartWith('Friends at home can join.'); g.set({ games: [found('b', { driving: true }), found('c', { same: false })] }); expect(g.text()).not.toContain('Looking for games'); expect(g.names()).toEqual(['Host a race', 'Game b', 'Game c', 'New name', 'Back']); expect(g.focus()).toBe('Host a race');
  g.press('down'); expect(g.says()).toBe('Loch Rannoch  \u00b7  They\u2019re driving'); g.press('down'); expect(g.says()).toBe('They play another version of the game.'); g.set({ games: [found('a'), ...g.now.games] }); expect(g.focus()).toBe('Game c'); g.press('up', 'up'); expect(g.says()).toBe('Loch Rannoch  \u00b7  1 of 2 players');
  g.set({ games: [] }); expect(g.focus()).toBe('Host a race'); /* never on one of our own rows by accident */ g.press('down'); expect(g.focus()).toBe('New name'); expect(g.says()).toBe('You are Muddy Badger.'); g.press('ok'); expect(g.did.at(-1)).toBe('name'); g.set({ name: 'Lucky Teapot' }); expect([g.focus(), g.says()]).toEqual(['New name', 'You are Lucky Teapot.']);
  g.set({ games: Array.from({ length: 12 }, (_, i) => found(String(i))) }); expect(g.names().length).toBeLessThan(10); expect(g.focus()).toBe('New name'); g.press('up'); expect(g.press('ok')).toBe('lobby'); expect(g.did.filter(x => x.startsWith('join'))).toEqual(['join 4']); g.ui.dispose();
});
test('a copy that does not know its own build cannot play, and says why', () => {
  const g = game({ build: '', games: [found('a', { same: false })] }), why = 'This copy has no build code, so it can\u2019t play together.'; g.ui.go('together'); expect(g.text()).toContain(why); g.press('ok'); expect(g.ui.screen).toBe('together'); expect(g.did).not.toContain('host'); g.press('down', 'ok'); expect(g.ui.screen).toBe('together'); expect(g.did.some(x => x.startsWith('join'))).toBe(false); g.ui.dispose();
});
test('the lobby of a host and of a guest', () => {
  const g = game({ line: 'on', hosting: true, me: side(), road: STAGES[0]! }); g.ui.go('lobby'); expect(g.names()).toEqual(['Ready', 'Road', 'Random road', 'Car', 'Leave']); expect(g.text()).toContain('Waiting for a friend. On the other computer, choose Play together.'); expect(g.text()).toContain('Nobody yet'); g.press('ok'); expect(g.did.some(x => x.startsWith('ready'))).toBe(false);
  g.set({ others: [them({ ready: true })] }); expect(g.text()).toContain('Brave Kettle is ready!'); g.press('right'); expect(g.did.at(-1)).toBe(`pick ${STAGES[1]!.id}`); choose(g, 'Ready'); expect(g.did.at(-1)).toBe('ready true'); g.set({ me: side({ ready: true }), others: [them()] }); expect(g.names()[0]).toBe('Wait'); expect(g.text()).toContain('Waiting for Brave Kettle \u2026'); choose(g, 'Wait'); expect(g.did.at(-1)).toBe('ready false');
  g.set({ hosting: false, me: side({ host: false }), others: [them({ host: true })] }); expect(g.names()).toEqual(['Ready', 'Car', 'Leave']); const before = g.did.length; g.press('left', 'right', 'way'); expect(g.did.length).toBe(before); expect(choose(g, 'Leave')).toBe('together'); expect(g.did).toContain('leave'); g.ui.dispose();
});
test('what the lobby says after a race, and to whoever comes in the middle of one', () => {
  const g = game({ line: 'on', me: side({ time: 61.2, wins: 1 }), others: [them({ time: 63.5 })], road: STAGES[0]!, won: side() }); g.ui.go('lobby'); expect(g.text()).toContain('You win!'); expect(g.text()).toContain('By 2.3 seconds'); expect(g.names()[0]).toBe('Again');
  g.set({ me: side({ time: 63.5 }), others: [them({ time: 61.2, wins: 1 })], won: them() }); expect(g.text()).toContain('Brave Kettle wins!'); g.set({ others: [them({ time: 63.5 })], won: null }); expect(g.text()).toContain('Both win!'); expect(g.text()).toContain('Exactly the same time!'); g.set({ others: [them({ out: true, stopped: true })] }); expect(g.text()).toContain('Brave Kettle stopped.');
  // they have gone, and somebody else comes who was not in that race
  g.set({ others: [] }); expect(g.text()).toContain('You are home!'); expect(g.text()).toContain('Waiting for a friend.'); g.set({ others: [them({ out: true })] }); expect(g.text()).not.toContain('stopped'); g.set({ others: [them({ out: true, ready: true })] }); expect(g.text()).toContain('Brave Kettle is ready!');
  g.set({ phase: 'race', me: side({ out: true }), others: [them({ host: true })] }); expect(g.text()).toContain('They\u2019re still driving. You\u2019re in the next one.'); const had = g.did.length; g.press('ok'); expect(g.did.length).toBe(had);
  g.set({ line: 'full', me: null, others: [], phase: 'lobby' }); expect(g.text()).toContain('Both places are taken.'); g.set({ line: 'left' }); expect(g.text()).toContain('The host has left.'); expect(g.names()).toEqual(['Leave']); g.set({ line: 'silent' }); expect(g.text()).toContain('Can\u2019t connect'); expect(g.text()).toContain('Ask a grown-up to check the firewall.'); expect(g.text()).not.toContain('has left'); expect(g.names()).toEqual(['Leave']); g.set({ line: 'calling' }); expect(g.text()).toContain('Looking for the other computer \u2026'); g.ui.dispose();
});
test('two builds of the same day: both codes, and nobody is called older', () => {
  const g = game({ line: 'build', theirBuild: BUILD.replace('d0866477', 'ea560133') }); g.ui.go('lobby'); expect(g.text()).toContain('You can\u2019t join yet'); expect(g.text()).toContain('ea56013'); expect(g.text()).toContain('d086647'); expect(g.text()).toContain('Update both games, then try again.'); expect(g.names()).toEqual(['Leave']); g.set({ theirBuild: '' }); expect(g.text()).toContain('Update both games'); g.ui.dispose();
});
