/** A house without a network: the games in it and the lines between them live in this process, and are as bad as `trouble` (src/net/line.ts) says. */
import { afterEach, beforeEach } from 'bun:test';
import type { SimEvent } from '../../src/contracts.ts';
import { Guest, type GuestState } from '../../src/net/guest.ts';
import type { Game, Home, Sign } from '../../src/net/home.ts';
import { Host } from '../../src/net/host.ts';
import { inside, trouble, type Exchange, type Line } from '../../src/net/line.ts';
import type { Entry, Party } from '../../src/net/party.ts';

export function village() {
  const games = new Map<string, { sign: Sign; knock(note: string): Promise<string> }>(), lookers = new Set<(games: Game[]) => void>(), waiting = new Map<string, Line>(), lines: Line[] = []; let count = 0, shut = false;
  const list = () => [...games].map(([id, g]): Game => ({ id, ...structuredClone(g.sign) })), show = () => { for (const found of lookers) found(list()); };
  return {
    list,
    /** one computer's ear */
    home(): Home {
      const id = `game-${++count}`; let mine: ((games: Game[]) => void) | null = null, open: ((note: string) => Promise<string>) | undefined;
      return {
        look(found) { if (mine) lookers.delete(mine); mine = found && (all => found(all.filter(g => g.id !== id))); if (mine) { lookers.add(mine); queueMicrotask(show); } },
        host(sign, knock) { open = knock ?? open; if (sign) games.set(id, { sign: structuredClone(sign), knock: open! }); else games.delete(id); queueMicrotask(show); },
        async knock(id, note) { await Bun.sleep(5); const game = games.get(id); if (!game || shut) throw new Error('nobody opens'); return game.knock(note); },
      };
    },
    exchange: {
      call(carry) { const [a, b] = inside(true), note = `note ${++count}`; waiting.set(note, b); lines.push(a); carry(note).catch(() => a.close()); return a; },
      answer(note) { const line = waiting.get(note); waiting.delete(note); return line ? Promise.resolve({ note: 'come in', line }) : Promise.reject(new Error('that is no note')); },
    } satisfies Exchange,
    /** every line breaks; `for ever`: and nobody opens any more */
    cut(forEver = false) { shut = forEver; for (const l of lines.splice(0)) l.close(); },
    /** they do again */ mend() { shut = false; },
  };
}
export const until = async (what: () => unknown, ms = 3000) => { const from = performance.now(); while (!what()) { if (performance.now() - from > ms) throw new Error(`after ${ms} ms still not: ${what}`); await Bun.sleep(4); } return performance.now() - from; };

export const BUILD = 'd0866477cb721e9444ce5967af4bba2966ce1475 2026-12-31', OTHER = 'ea560133cb721e9444ce5967af4bba2966ce1475 2026-12-31';
const entry: Entry = { car: 'vesper', livery: { primary: '#fff', secondary: '#000', accent: '#f00', number: 7, wrap: 'none' }, metal: 0, tyres: 'gravel', horn: 'own' }, end: (() => void)[] = [];
/** for a test of meetings: a bad line, and nobody left over */
export const badLine = () => { beforeEach(() => { Object.assign(trouble, { delay: 50, jitter: 10, loss: 0.02 }); }); afterEach(() => { for (const f of end.splice(0)) f(); Object.assign(trouble, { delay: 0, jitter: 0, loss: 0 }); }); };

export function player(ahead: number, patience?: number) {
  const got = { states: [] as GuestState[], party: null as Party | null, you: -1, poses: [] as number[], from: new Set<number>(), events: [] as [number, number, SimEvent][] }, time = () => performance.now() + ahead;
  const guest = new Guest({ state: s => got.states.push(s), party(p, you) { got.party = p; got.you = you; }, pose(b, from) { got.poses.push(new DataView(b).getUint16(6, true)); got.from.add(from); }, event: (race, from, e) => got.events.push([race, from, e]) }, time, patience); end.push(() => guest.close()); return { guest, got, time };
}
export function house(build = BUILD, seats?: number) {
  const v = village(), home = v.home(), me = player(5_000_000), host = new Host({ home, exchange: v.exchange, build, time: me.time, seats, lead: 400 }); end.push(() => host.close()); me.guest.open(() => host.own, () => ({ build, name: 7, entry }));
  const visit = (o: { build?: string; name?: number; ahead?: number; patience?: number } = {}) => { const p = player(o.ahead ?? 0, o.patience), home = v.home(); p.guest.open(() => v.exchange.call(note => home.knock(v.list()[0]?.id ?? 'nobody', note)), () => ({ build: o.build ?? build, name: o.name ?? 9, entry: { ...entry, car: 'dorata' } })); return p; };
  return { v, host, me, visit, there: () => until(() => v.list().length) };
}
export async function race(...all: ReturnType<typeof player>[]) {
  for (const p of all) p.guest.send({ t: 'ready', on: true }); await until(() => all.every(p => p.got.party!.phase === 'loading')); const { race } = all[0]!.got.party!;
  for (const p of all) p.guest.send({ t: 'loaded', race }); await until(() => all.every(p => p.got.party!.phase === 'race')); return race;
}
